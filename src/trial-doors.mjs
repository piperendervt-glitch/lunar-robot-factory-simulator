// The doors a visitor may use, and the lit sleeves on their rails. Places
// are metres of the base. Every room but the glasshouse is a world of its
// own, drawn alone, and is changed for the base while the visor is black.
import * as T from 'three'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import {plan} from './future-plan.mjs'
import {control} from './future-control.mjs'
import {SENSOR} from './exposure.mjs'

const down=-Math.PI/2,up=Math.PI/2
// The round hatches of homes and tower share one frame, front to -y.
const hatch=(room,x,y,z,name)=>({room,name,rails:[-.86,.86].map(s=>[x+s,y-6.47,z+1.25,1]),out:{x,y:y-8.7,z,yaw:down}})
const homes=[0,3,4,5,6,9,10].map(i=>{const h=plan.homes[i];return hatch('home',h.x,h.y-h.length/2,h.z,['Home '+(i+1),(i+1)+' 号棟（住まい）'])})
export const worksDoor={x:451,y:-2050,z:-203}
const works={room:'works',name:['Oxygen plant','酸素の工場'],rails:[-1.32,1.32].map(s=>[worksDoor.x+s,worksDoor.y-.62,worksDoor.z+1.22,2]),
 out:{x:worksDoor.x,y:worksDoor.y-2.2,z:worksDoor.z,yaw:down}}
const domes=plan.domes.map((d,i)=>({room:'dome',name:['Glasshouse '+(i+1),'温室 '+(i+1)],dome:i,rails:[-1.56,1.56].map(s=>[d.x+s,d.y-16.62,d.z+1.22,2]),
 out:{x:d.x,y:d.y-18.4,z:d.z,yaw:down},in:{x:d.x,y:d.y-10.9,z:d.z,yaw:up},back:[-.95,.95].map(s=>[d.x+s,d.y-11.62,d.z+1.22,2])}))
export const doors=[...homes,hatch('control',control.x,control.y,control.z,['Control room','管制室']),works,...domes]
export const doorReach=1.9
export const nearDoor=(x,y,z)=>{
 let best=null,far=doorReach
 for(const d of doors)for(const r of d.rails){const q=Math.hypot(r[0]-x,r[1]-y);if(q<far&&Math.abs(r[2]-z)<2.6){far=q;best=d}}
 return best
}
const colour=new T.Color(.30,.94,.86)
// cd/m², with the slow swell of the tender's own grips.
export const sleeve=(time,cd)=>new T.Color().copy(colour).multiplyScalar(SENSOR*cd*(.72+.28*Math.sin(time*2.6))*Math.PI/136000)
export function sleeves(rails,length=.62,r=.046){
 const parts=rails.map(([x,y,z,axis])=>{
  const g=new T.CapsuleGeometry(r,length,6,18)
  if(axis===2)g.rotateX(Math.PI/2)
  return g.translate(x,y,z)
 })
 return new T.Mesh(mergeGeometries(parts),new T.MeshBasicMaterial({color:0xffffff,toneMapped:false}))
}
export function litDoors(){
 // About one origin near the homes, for the sake of 32 bit positions.
 const o=[600,-2000,-190],root=new T.Group()
 root.name='lit-doors';root.position.set(...o)
 const m=sleeves(doors.flatMap(d=>[...d.rails,...(d.back||[])]).map(([x,y,z,a])=>[x-o[0],y-o[1],z-o[2],a]))
 root.add(m)
 return {root,update(time,on){root.visible=on;m.material.color.copy(sleeve(time,6000))}}
}
