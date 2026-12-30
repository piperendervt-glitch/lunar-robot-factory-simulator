// node tests/vr-terrain-quality.mjs
// Compare the two triangulations on identical survey posts, independent
// of pixel scale, view direction, lighting and graphics hardware.
import assert from 'node:assert/strict'
import {N,terrainMesh,ringHeight} from '../src/ground-grid.mjs'
import {futureGround,plan} from '../src/future-plan.mjs'
import {descentAt} from '../src/arrival-path.mjs'
import {rideState} from '../src/future-ride.mjs'

const {xy}=terrainMesh(true)
const radius=i=>Math.max(Math.abs(xy[2*i]),Math.abs(xy[2*i+1]))
const rows=new Array(768)
for(let i=N*N;i<xy.length/2;){
 const low=radius(i)
 let next=i+1
 while(next<xy.length/2&&radius(next)===low)next++
 if(next===xy.length/2)break
 const high=radius(next)
 rows.fill({low,high,base:i,count:next-i},low,high)
 i=next
}
// Use the former inner-right to outer-left diagonal on all four
// sides. Both meshes have the same fan at the 2:1 transition.
const drawn=(p,x,y)=>ringHeight(p,null,x,y,NaN,true)
function original(p,x,y){
 const r=Math.max(Math.abs(x),Math.abs(y))
 const {low,high,base,count}=rows[Math.floor(r)]
 if(high===240)return drawn(p,x,y)
 const side=y===r?0:x===r?1:y===-r?2:3
 const u=(1+[x,-y,-x,y][side]/r)*count/8
 const left=base+side*count/4+Math.floor(u),right=base+(left-base+1)%count
 const s=u-Math.floor(u),t=(r-low)/(high-low)
 const a=p.getZ(left+count),b=p.getZ(right)
 const along=s*r/low
 if(along+t<=1)return p.getZ(left)*(1-along-t)+b*along+a*t
 const back=(1-s)*r/high
 return a*back+b*(1-t)+p.getZ(right+count)*(t-back)
}
// Same float32 posts as the tour survey, evaluated lazily.
function survey(x,y){
 const cache=new Float32Array(xy.length/2).fill(NaN)
 return {getZ(i){
  if(Number.isNaN(cache[i]))cache[i]=futureGround(x+xy[2*i],y+xy[2*i+1])
  return cache[i]
 }}
}
const ride=rideState(plan.car)
ride.advance(9)
ride.sit()
const arrival=[0,20,40,60,80,100,120].map(descentAt)
const visit=[plan.airlock,...[20,30,30,30,30,30].map(dt=>{
 const [x,y]=ride.advance(dt).rear
 return {x,y}
})]
let seed=123456789
const random=()=>(seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296
const results=new Map()
// Equal samples per square side, radius uniform within each band.
// For a 10 m eastward grid handoff keep only points on both meshes.
for(const [route,sites] of Object.entries({arrival,visit}))for(const site of sites){
 const ox=10*Math.round(site.x/10),oy=10*Math.round(site.y/10)
 const p=survey(ox,oy),q=survey(ox+10,oy)
 for(const [lo,hi] of [[50,80],[80,156],[156,240],[240,600],[600,768]]){
  const band=route+' '+lo+'-'+hi+' m'
  if(!results.has(band))results.set(band,[[],[],[],[]])
  const [before,after,shiftBefore,shiftAfter]=results.get(band)
  for(let k=0;k<3000;k++){
   const r=lo+(hi-lo)*random(),u=(2*random()-1)*r
   const [x,y]=[[u,r],[r,-u],[-u,-r],[-r,u]][k%4]
   const z=futureGround(ox+x,oy+y)
   const a=original(p,x,y),b=drawn(p,x,y)
   before.push(Math.abs(a-z))
   after.push(Math.abs(b-z))
   const moved=Math.max(Math.abs(x-10),Math.abs(y))
   if(moved>=50&&moved<768){
    shiftBefore.push(Math.abs(a-original(q,x-10,y)))
    shiftAfter.push(Math.abs(b-drawn(q,x-10,y)))
   }
  }
 }
}
const rms=a=>Math.sqrt(a.reduce((sum,v)=>sum+v*v,0)/a.length)
const p95=a=>a.sort((a,b)=>a-b)[Math.floor(a.length*.95)]
console.log('mm, before -> after, height error and absolute change at handoff')
for(const [band,samples] of results)for(const metric of [rms,p95]){
 const [a,b,c,d]=samples.map(metric)
 const mm=m=>(m*1000).toFixed(2)
 console.log(band,metric.name,mm(a),'->',mm(b),mm(c),'->',mm(d))
 assert.ok(b<a&&d<c,band+' '+metric.name)
}
