// The doors a visitor may use, and the lit sleeves on their rails. Places
// are metres of the base. Every room but the glasshouse is a world of its
// own, drawn alone, and is changed for the base while the visor is black.
import * as T from 'three'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import {annexRooms} from './annex-room.mjs'
import {plan} from './future-plan.mjs'
import {control} from './future-control.mjs'
import {SENSOR} from './exposure.mjs'

const down=-Math.PI/2
// The round hatches of homes and tower share one frame, front to -y.
const hatch=(room,x,y,z,name)=>({room,name,rails:[-.86,.86].map(s=>[x+s,y-6.47,z+1.25,1]),out:{x,y:y-8.7,z,yaw:down}})
const homes=[0,3,4,5,6,9,10].map(i=>{const h=plan.homes[i];return {...hatch('home',h.x,h.y-h.length/2,h.z,['Home '+(i+1),(i+1)+' 号棟（住まい）']),stop:'H'+(i+1)}})
export const worksDoor={x:454,y:-2050,z:-203}
const works={room:'works',name:['Oxygen plant','酸素の工場'],rails:[-1.32,1.32].map(s=>[worksDoor.x+s,worksDoor.y-.62,worksDoor.z+1.22,2]),
 out:{x:worksDoor.x,y:worksDoor.y-2.2,z:worksDoor.z,yaw:down}}
const domes=plan.domes.map((d,i)=>({room:'dome',stop:'G'+(i+9),name:['Greenhouse '+(i+9),'温室 '+(i+9)],dome:i,rails:[-1.56,1.56].map(s=>[d.x+s,d.y-16.62,d.z+1.22,2]),
 out:{x:d.x,y:d.y-18.4,z:d.z,yaw:down},back:[-.98,.98].map(s=>[d.x+s,d.y-11.59,d.z+1.225,2])}))
export const doors=[...homes,hatch('control',control.x,control.y,control.z,['Control room','管制室']),works,...domes]
export const doorReach=1.9
export const nearDoor=(x,y,z,list=doors)=>{
 let best=null,far=doorReach
 for(const d of list)for(const r of d.rails){const q=Math.hypot(r[0]-x,r[1]-y);if(q<far&&Math.abs(r[2]-z)<2.6){far=q;best=d}}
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
// A lamp box like the numbers of the docks: white letters 4 800 cd/m²
// through a diffuser, blue enamel glass round them.
export function board(x,y,z,text,w,h){
 const c=document.createElement('canvas');c.width=1024;c.height=Math.round(1024*h/w)
 const g=c.getContext('2d'),k=c.height
 g.fillStyle='#0a3f86';g.fillRect(0,0,c.width,k)
 g.strokeStyle='#d8dcd8';g.lineWidth=k*.035;g.strokeRect(k*.06,k*.06,c.width-k*.12,k*.88)
 g.fillStyle='#fff';g.textAlign='center';g.textBaseline='middle';g.font='bold '+k*.56+'px Arial,sans-serif'
 g.fillText(text,c.width/2,k*.54,c.width-k*.5)
 const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=8
 const q=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map,toneMapped:false}))
 q.material.color.setScalar(SENSOR*900*Math.PI/136000)
 q.rotation.x=Math.PI/2;q.position.set(x,y,z)
 return q
}
export function litDoors(){
 // About one origin near the homes, for the sake of 32 bit positions.
 const o=[600,-2000,-190],root=new T.Group()
 root.name='lit-doors';root.position.set(...o)
 const annex=annexRooms(root,o,board,sleeves)
 const m=sleeves(doors.flatMap(d=>d.rails).map(([x,y,z,a])=>[x-o[0],y-o[1],z-o[2],a]))
 root.add(m)
 if(typeof document!=='undefined')root.add(board(worksDoor.x-o[0],worksDoor.y-.383-o[1],worksDoor.z+3.92-o[2],'OXYGEN PLANT',2.7,.5))
 return {root,update(time,on){root.visible=on;m.material.color.copy(sleeve(time,6000));annex.material.color.copy(sleeve(time,580))}}
}
