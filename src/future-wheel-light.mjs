import * as T from 'three'
import {shutter} from './optical-scale.mjs'
import {SUN_RADIUS} from './physics.mjs'

// The road mask ends 25 m behind the beam centre. Enclose each
// spinning tyre about its axle (including the motor cap), extrude it
// towards the road, and allow for the solar disc and the depth probes.
// Reject only if a single frustum plane excludes the entire extrusion.
export function wheelWindow(direction){
 const clip=new T.Matrix4(),frustum=new T.Frustum(),hub=new T.Vector3()
 const casting=[]
 return (view,wheels,centre)=>{
  if(!view?.isPerspectiveCamera)return wheels
  view.updateMatrixWorld()
  frustum.setFromProjectionMatrix(clip.multiplyMatrices(view.projectionMatrix,view.matrixWorldInverse))
  casting.length=0
  for(const wheel of wheels){
   hub.setFromMatrixPosition(wheel.matrixWorld)
   const g=wheel.geometry
   if(!g.boundingSphere)g.computeBoundingSphere()
   const r=g.boundingSphere.radius+g.boundingSphere.center.length()
   const far=25+hub.dot(direction)-centre.dot(direction)+r
   const pad=r+far*Math.tan(SUN_RADIUS)+Math.SQRT2*.012
   if(frustum.planes.every(p=>p.distanceToPoint(hub)+pad>=Math.min(0,far*p.normal.dot(direction))))
    casting.push(wheel)
  }
  return casting
 }
}

// Midpoints of eight equal parts of the physical exposure. A fork
// carries the steering and suspension. The wheel turns about fork Y
// before its fixed axle tilt, as in car.roll(). Never pose the car here.
export function phaseTurn(i,speed,radius){
 return ((i+.5)/8-.5)*speed*shutter/radius
}

// One draw, two RGBA attachments. Each of the eight instanced poses
// writes one channel. MAX takes the union of every strand, tread and
// wheel along a ray, so seeing two wheels cannot count a phase twice.
// The nonzero value also records the front depth in the 8 m frustum.
export function wheelLight(width,height){
 const target=new T.WebGLRenderTarget(width,height,{count:2,depthBuffer:false,
  minFilter:T.NearestFilter,magFilter:T.NearestFilter})
 const scene=new T.Scene(),oldColour=new T.Color()
 const material=new T.ShaderMaterial({
  glslVersion:T.GLSL3,depthTest:false,depthWrite:false,toneMapped:false,
  transparent:true,side:T.DoubleSide,forceSinglePass:true,
  blending:T.CustomBlending,blendEquation:T.MaxEquation,blendSrc:T.OneFactor,blendDst:T.OneFactor,
  vertexShader:`
   flat out int phase;
   void main(){
    phase=gl_InstanceID&7;
    gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
   }`,
  fragmentShader:`
   flat in int phase;
   layout(location=0) out vec4 early;
   layout(location=1) out vec4 late;
   void main(){
    vec4 hit=vec4(0.);
    hit[phase&3]=1.-gl_FragCoord.z;
    early=phase<4?hit:vec4(0.);
    late=phase<4?vec4(0.):hit;
   }`
 })
 const base=new T.Matrix4(),pose=new T.Matrix4()
 let copies
 return (renderer,camera,wheels,centre,speed)=>{
  if(!copies){
   copies=new T.InstancedMesh(wheels[0].geometry,material,4*8)
   copies.frustumCulled=false
   scene.add(copies)
  }
  copies.geometry=wheels[0].geometry
  copies.count=0
  for(const o of wheels){
   base.copy(o.parent.matrixWorld)
   const e=base.elements
   e[12]-=centre.x;e[13]-=centre.y;e[14]-=centre.z
   for(let i=0;i<8;i++){
    pose.makeRotationY(phaseTurn(i,speed,o.userData.rollingRadius))
    pose.multiply(o.matrix).premultiply(base)
    copies.setMatrixAt(copies.count++,pose)
   }
  }
  copies.instanceMatrix.needsUpdate=true
  const alpha=renderer.getClearAlpha()
  renderer.getClearColor(oldColour)
  try{
   renderer.setClearColor(0,0)
   renderer.setRenderTarget(target)
   renderer.render(scene,camera)
  }finally{renderer.setClearColor(oldColour,alpha)}
  return target.textures
 }
}
