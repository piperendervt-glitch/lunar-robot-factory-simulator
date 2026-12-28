// Three throats and their jets. The field of the tour and the giant ships
// of the base share the same volume, in metres from the foot circle.
import * as T from 'three'
import {cyl as C} from './mesh.mjs'
import {SENSOR} from './exposure.mjs'
import {ENGINES} from './cargo-lander.mjs'
const {PI}=Math
const put=(parent,name,o)=>{o.name=name;parent.add(o);return o}
export function exhaust(parent,mesh){
 const engines=put(parent,'engines',new T.Group())
 const glow=new T.MeshBasicMaterial({color:new T.Color(1,.945,.86).multiplyScalar(.47*SENSOR)})
 const spots=put(engines,'throats',mesh(()=>{
  for(const [x,y,z] of ENGINES)C(x,y,z+.05,.67,.09,'f2f0e6')
 },false))
 spots.material=glow
 spots.castShadow=false
 const jet=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,
  vertexShader:`varying vec3 nozzle,sight;
   void main(){
    vec4 p=modelViewMatrix*vec4(position,1.);
    nozzle=position;
    sight=-p.xyz*mat3(modelViewMatrix);
    gl_Position=projectionMatrix*p;
   }`,
  fragmentShader:`varying vec3 nozzle,sight;
   void main(){
    // The cone only bounds the volume. Use the closest point of the
    // sight line to the exhaust axis, in metres from the throat.
    vec3 v=normalize(sight);
    vec3 q=nozzle-v*dot(nozzle.xy,v.xy)/max(.0001,dot(v.xy,v.xy));
    float h=max(0.,-q.z),d2=dot(q.xy,q.xy);
    // A narrow luminous core and a much fainter expanding skirt.
    // Cooling and dilution suppress the light far down the axis.
    float r=.33+.086*h,s=.84+.38*h;
    float core=.036*exp(-d2/(r*r)-.206*h)/(r*r);
    float skirt=.0038*exp(-d2/(s*s)-.255*h)/(s*s);
    float tail=(1.-smoothstep(14.,23.,h))*(1.-smoothstep(0.,.37,q.z));
    gl_FragColor=vec4(vec3(1.,.971,.926)*${SENSOR.toFixed(1)},(core+skirt)*tail);
   }`})
 // A closed volume with front faces only evaluates each line of sight
 // once, even when the observer sees the nozzle nearly end-on.
 const plume=new T.CylinderGeometry(1.1,16,24,32).rotateX(PI/2).translate(0,0,-12)
 for(const nozzle of ENGINES){
  const stream=put(engines,'exhaust',new T.Mesh(plume,jet))
  stream.position.fromArray(nozzle)
 }
 return engines
}
