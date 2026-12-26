import {ground} from '../src/terrain.mjs'
import {natural} from '../src/future-relief.mjs'
import {futureGround,plan} from '../src/future-plan.mjs'

// Centre of each 1 m² cell, grouped in local 20 m squares for dispatch.
// Keep excavation and embankment separate even within the same square.
export function earthSurvey(){
 const size=20,quarries=new Map(),sites=new Map()
 let cut=0,fill=0
 const roads=plan.roads.slice(1).flat()
 const left=Math.min(-800,...roads.map(p=>p.x-125))
 const right=Math.max(1250,...roads.map(p=>p.x+125))
 for(let i=Math.floor(left);i<right;i++)for(let j=-2650;j<780;j++){
  const x=i+.5,y=j+.5,raw=ground(x,y),z=natural(x,y,raw)
  const dz=futureGround(x,y,raw)-z
  if(!dz)continue
  const bins=dz<0?quarries:sites
  const a=Math.floor(x/size),b=Math.floor(y/size),key=a+4096*b
  if(!bins.has(key))bins.set(key,{a,b,x:0,y:0,z:0,v:0})
  const p=bins.get(key),v=Math.abs(dz)
  p.x+=x*v;p.y+=y*v;p.z+=(z+.5*dz)*v;p.v+=v
  if(dz<0)cut+=v
  else fill+=v
 }
 for(const map of [quarries,sites])for(const p of map.values()){
  p.x/=p.v;p.y/=p.v;p.z/=p.v
 }
 // Assign loads in increasing order of grid distance. This gives a
 // feasible allocation of volume, not a shortest-path routing result.
 const buckets=[]
 for(const a of quarries.values())for(const b of sites.values()){
  const k=(a.a-b.a)**2+(a.b-b.b)**2
  ;(buckets[k]??=[]).push(a,b)
 }
 let work=0,moved=0,beyond=0
 for(const pairs of buckets){
  if(!pairs)continue
  for(let i=0;i<pairs.length;i+=2){
   const a=pairs[i],b=pairs[i+1],v=Math.min(a.v,b.v)
   if(!v)continue
   const d=1.2*Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)+size
   work+=v*d;moved+=v
   if(d>300)beyond+=v
   a.v-=v;b.v-=v
  }
 }
 return {cut,fill,moved,tonnes:1.5*Math.max(cut,fill),distance:work/moved,beyond:beyond/moved}
}
