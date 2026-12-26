import * as T from 'three'
import {catalogue,skyMatrix,ZERO_FLUX} from './stars.mjs'
import {surfaceBrightness} from './galaxy.mjs'
import {MOON,localDirection,START_HOUR} from './physics.mjs'
import {optics,SENSOR} from './exposure.mjs'

// First angular moment of the upper hemisphere at touchdown. The zenith
// stays within half a degree of the lunar pole. Rotate the result with
// the sky, independently of how many point sources are drawn.
export function stellarMoment(stars,up){
 const sum=new T.Vector3()
 for(const {dir:[x,y,z],flux} of stars)if(x*up[0]+y*up[1]+z*up[2]>0){
  sum.x+=x*flux;sum.y+=y*flux;sum.z+=z*flux
 }
 return sum.multiplyScalar(ZERO_FLUX)
}
export function skyIrradiance(z,photo){
 // Unresolved diffuse light plus resolved point sources. Compensate
 // the eye display for loss of deep shadows at its 21-stop limit.
 return (Math.PI*surfaceBrightness(24)+Math.max(0,z))*(photo?1:16)
}
export const hemisphereGain=cosine=>2/(1+cosine)

// Orient the opening's inertial frame from its solar ray and lunar pole.
// At the terrain handoff these are the same two axes as skyMatrix(0).
export function flightMatrix(sun,axis){
 function basis(s,n){
  const x=new T.Vector3().crossVectors(s,n).normalize()
  return new T.Matrix3().setFromMatrix4(new T.Matrix4().makeBasis(x,n.clone().cross(x),n))
 }
 const local=basis(new T.Vector3(...localDirection(START_HOUR,-MOON.tilt)),new T.Vector3(0,Math.cos(MOON.lat),Math.sin(MOON.lat)))
 return basis(sun,axis).multiply(local.transpose()).multiply(new T.Matrix3().set(...skyMatrix(0)))
}

// Rasterize the catalogue once per view. The ray shader samples this image
// *behind* both planets, before atmospheric extinction or local occlusion.
export function starField(){
 const pos=[],power=[],stars=catalogue().sort((a,b)=>a.mag-b.mag)
 const moment=stellarMoment(stars,skyMatrix(0).slice(-3))
 for(const {dir,flux,rgb} of stars){
  pos.push(...dir)
  power.push(...rgb.map(x=>x*flux))
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 g.setAttribute('power',new T.Float32BufferAttribute(power,3))
 const uniforms={rotation:{value:new T.Matrix3()},sigma:{value:1},peak:{value:1}}
 const points=new T.Points(g,new T.ShaderMaterial({
  uniforms,depthTest:false,depthWrite:false,blending:T.AdditiveBlending,transparent:true,
  vertexShader:`
   uniform mat3 rotation;
   uniform float sigma,peak;
   attribute vec3 power;
   varying vec3 brightness;
   void main(){
    vec3 d=mat3(viewMatrix)*rotation*position;
    vec4 p=projectionMatrix*vec4(d,0.);
    gl_Position=vec4(p.xy,0.,p.w);
    gl_PointSize=ceil(8.*sigma);
    // The pinhole projection covers cos³(theta)/f² steradians per pixel.
    brightness=power*peak/pow(max(.1,-d.z),3.);
   }`,
  fragmentShader:`
   uniform float sigma;
   varying vec3 brightness;
   void main(){
    vec2 q=(gl_PointCoord-.5)*ceil(8.*sigma)/sigma;
    gl_FragColor=vec4(min(vec3(60000.),brightness*exp(-.5*dot(q,q))),1.);
   }`
 }))
 points.frustumCulled=false
 const map=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,depthBuffer:false,minFilter:T.NearestFilter,magFilter:T.NearestFilter})
 const sky={uStars:{value:map.texture},uEquator:{value:new T.Matrix3()},uSize:{value:new T.Vector2()},uGalaxy:{value:true}}
 function draw(renderer,camera,rotation,{stars=9096,galaxy=true}={},viewport){
  sky.uGalaxy.value=galaxy
  g.setDrawRange(0,stars)
  // The sky pass samples this texture at gl_FragCoord in the HDR
  // buffer. Size it to that eye buffer before the headset resolve.
  const scale=viewport?.sceneScale??1
  const size=viewport?sky.uSize.value.set(Math.round(viewport.width*scale),Math.round(viewport.height*scale)):renderer.getDrawingBufferSize(sky.uSize.value)
  const {sigma,peak}=optics(size.y,camera.fov)
  uniforms.sigma.value=sigma
  uniforms.peak.value=peak*SENSOR
  uniforms.rotation.value.copy(rotation)
  sky.uEquator.value.copy(rotation).transpose()
  map.setSize(size.x,size.y)
  renderer.setRenderTarget(map)
  renderer.render(points,camera)
  renderer.setRenderTarget(null)
  return peak
 }
 return {sky,draw,moment}
}
