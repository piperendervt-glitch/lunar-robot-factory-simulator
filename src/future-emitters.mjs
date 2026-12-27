// A luminous panel is a solid in the existing meshes. Divide its
// directional intensity by its apparent area, including the projected
// edges of the diffuser. The guide lobes share the same power supply.
import * as T from 'three'
import {box} from './mesh.mjs'
import {SENSOR} from './exposure.mjs'
import {efficiency} from './future-task-lights.mjs'

const {cos,PI}=Math
export function cosineBeam([,,,x,y,z,kw,n]){
 return {axis:[x,y,z],peak:efficiency*kw*(n+1)/(2*PI),n}
}
export function coneBeam(axis,lumens,angle,penumbra){
 const outer=cos(angle),inner=cos((1-penumbra)*angle)
 return {axis,peak:lumens/(PI*(2-outer-inner)),outer,inner}
}
export function guideBeam(axis,n){
 // Position indicators on the existing 100 W, 100 lm/W circuit.
 return {axis,n,peak:100*100*(n+1)/(2*PI)}
}
export function diffuser(axis,lumens,tint){
 return {axis,n:1,peak:lumens/PI,tint}
}
// Track the workpiece without moving the boom or the glass.
export function aimPanel(mesh,j,axis){
 const beam=mesh.geometry.attributes.beam
 const scale=1/Math.hypot(...axis)
 for(let i=j*36;i<(j+1)*36;i++)beam.setXYZ(i,axis[0]*scale,axis[1]*scale,axis[2]*scale)
 beam.needsUpdate=true
}

function glass(){
 return new T.ShaderMaterial({
  vertexColors:true,
  vertexShader:`
   attribute vec3 centre,faceX,faceY,faceZ,otherGuide;
   attribute vec4 beam,guide;
   attribute vec2 peak;
   varying vec3 light;
   void main(){
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    if(beam.w==0.){light=color;return;}
    vec3 eye=normalize((cameraPosition-(modelMatrix*vec4(centre,1.)).xyz)*mat3(modelMatrix));
    float area=abs(dot(eye,faceX))+abs(dot(eye,faceY))+abs(dot(eye,faceZ));
    float u=max(0.,dot(eye,beam.xyz));
    // A negative exponent stores -cos(outer) for a Three spot.
    float cd=beam.w<0.?peak.x*smoothstep(-beam.w,guide.w,u):peak.x*pow(u,beam.w);
    if(peak.y>0.)cd+=peak.y*(pow(max(0.,dot(eye,guide.xyz)),guide.w)
     +pow(max(0.,dot(eye,otherGuide)),guide.w));
    light=color*(cd*${SENSOR/136000}/area);
   }`,
  fragmentShader:`varying vec3 light;
   // Tag opaque diffusers for light integration before development.
   void main(){gl_FragColor=vec4(min(light,vec3(65504.)),.625);}`
 })
}

// The packer exports six disjoint rectangular faces per unchamfered
// box. Read the transformed axes once, in the same local frame as the
// photometric survey. No new triangles, draws or per-frame CPU work.
export function panels(kit,name,tint,draw,append){
 const heads=[]
 function panel(x,y,z,w,d,h,beam,guide,other){
  box(x,y,z,w,d,h,'ffffff')
  heads.push({w,d,h,beam,guide,other})
 }
 const mesh=kit.mesh(()=>{draw(panel);append?.draw()},false)
 const g=mesh.geometry,{position,normal,color}=g.attributes
 const make=(name,size=3)=>{
  const a=new T.BufferAttribute(new Float32Array(position.count*size),size)
  g.setAttribute(name,a)
  return a
 }
 const centre=make('centre'),faceX=make('faceX'),faceY=make('faceY'),faceZ=make('faceZ')
 const beam=make('beam',4),guide=make('guide',4),otherGuide=make('otherGuide'),peak=make('peak',2)
 const c=new T.Color()
 const dir=a=>new T.Vector3(...a).normalize()
 const axis=(i,area)=>new T.Vector3().fromBufferAttribute(normal,i).multiplyScalar(area)
 for(const [j,{w,d,h,beam:b,guide:s,other:t}] of heads.entries()){
  const i=36*j
  c.setHex(b.tint??tint)
  c.multiplyScalar(1/(.2126*c.r+.7152*c.g+.0722*c.b))
  // Opposite corners on the top and bottom.
  const p=new T.Vector3().fromBufferAttribute(position,i).lerp(
   new T.Vector3().fromBufferAttribute(position,i+7),.5)
  const X=axis(i+18,d*h),Y=axis(i+24,w*h),Z=axis(i,w*d)
  const u=dir(b.axis),v=s?dir(s.axis):new T.Vector3(),r=t?dir(t.axis):new T.Vector3()
  for(let k=i;k<i+36;k++){
   centre.setXYZ(k,p.x,p.y,p.z)
   faceX.setXYZ(k,X.x,X.y,X.z)
   faceY.setXYZ(k,Y.x,Y.y,Y.z)
   faceZ.setXYZ(k,Z.x,Z.y,Z.z)
   color.setXYZ(k,c.r,c.g,c.b)
   beam.setXYZW(k,u.x,u.y,u.z,b.n??-b.outer)
   guide.setXYZW(k,v.x,v.y,v.z,b.inner??s?.n??1)
   otherGuide.setXYZ(k,r.x,r.y,r.z)
   peak.setXY(k,b.peak,s?.peak??0)
  }
 }
 if(append)for(let i=heads.length*36;i<position.count;i++){
  const k=append.nits*SENSOR/136000
  color.setXYZ(i,color.getX(i)*k,color.getY(i)*k,color.getZ(i)*k)
 }
 mesh.name=name
 mesh.material=glass()
 mesh.castShadow=mesh.receiveShadow=false
 return mesh
}
