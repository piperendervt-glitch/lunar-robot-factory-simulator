// The rooms of the visit: a boot can get from the door to everywhere it is
// meant to go, and never through a wall.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {readRoom,roomGround} from '../src/room-view.mjs'
const step=.1,body=.27,rise=.32
export function reach(room){
 const g=roomGround(room),{door}=room,seen=new Map(),key=(i,j,z)=>i+','+j+','+Math.round(z/.4)
 const z0=g.support(door.x,door.y,0)
 assert.ok(z0!=null&&!g.solid(door.x,door.y,z0,body),'one can stand inside the door')
 const list=[[0,0,z0]];seen.set(key(0,0,z0),z0)
 for(let k=0;k<list.length;k++){
  const [i,j,z]=list[k]
  for(const [a,b] of [[1,0],[-1,0],[0,1],[0,-1]]){
   const x=door.x+(i+a)*step,y=door.y+(j+b)*step,h=g.support(x,y,z)
   if(h==null||h-z>rise||z-h>.6||g.solid(x,y,h,body))continue
   const q=key(i+a,j+b,h)
   if(seen.has(q))continue
   seen.set(q,h);list.push([i+a,j+b,h])
  }
 }
 return list.map(([i,j,z])=>[door.x+i*step,door.y+j*step,z])
}
const wanted={
 home:[[0,-9,0],[0,8,0]],control:[[-6,-3.9,0],[6.6,-3.9,0],[-6.5,3,0],[6.4,2.5,0]],dome:[[0,8,0],[8,0,0],[-7,0,0],[0,-4.5,0],[8.4,8.4,0]],works:[[9,-5.8,0],[-9,-4.8,0],[-6,-1.3,2.1],[7,-1.3,2.1]]}
if(process.argv[1]?.endsWith('trial-rooms.mjs')||!process.argv[2])for(const [name,list] of Object.entries(wanted)){
 const room=await readRoom(readFileSync(new URL('../src/rooms/'+name+'.bin',import.meta.url)))
 const at=reach(room),lo=at.filter(p=>p[2]<.6).length*step*step,hi=at.filter(p=>p[2]>1.6).length*step*step
 if(process.env.SHOW)console.log(name,'floor',lo.toFixed(1),'m², above',hi.toFixed(1),'m²',Math.min(...at.map(p=>p[0])).toFixed(1),Math.max(...at.map(p=>p[0])).toFixed(1),Math.min(...at.map(p=>p[1])).toFixed(1),Math.max(...at.map(p=>p[1])).toFixed(1))
 for(const [x,y,z] of list){
  const d=Math.min(...at.map(p=>Math.hypot(p[0]-x,p[1]-y,2*(p[2]-z))))
  if(process.env.SHOW)console.log(' ',x,y,z,'nearest',d.toFixed(2))
  else assert.ok(d<.8,name+' '+[x,y,z]+' is '+d.toFixed(2)+' m away')
 }
 if(name==='home')assert.ok(hi>60,'the upper floor is open')
 const g=room.grip,near=Math.min(...at.map(p=>Math.hypot(p[0]-g[0],p[1]-g[1])))
 assert.ok(near<.75,'the lit rail is within reach')
}
