import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {plan} from '../src/future-plan.mjs'
import {chamber,plateWidth,printedSkin} from '../src/future-print.mjs'
import {printDepth} from '../src/future-print-spec.mjs'
import {geometry,group} from '../src/mesh.mjs'
import {drain} from '../src/future-bond.mjs'

// H-01 measures 30 m / 11 on the straight wall and 8 pi / 9 on
// the developed cap. Recover the pitch from the actual flank points.
const equal=(a,b,e=1e-6)=>assert.ok(Math.abs(a-b)<e,[a,b])
const cases={hall:plan.hall,store:plan.store,home:plan.homes[0],farm:plan.greenhouses[0],hub:chamber}
for(const [kind,p] of Object.entries(cases)){
 const {radius:r,length:l,wall:w}=p,end=l/2-r
 const rows=new Map(),tints=new Set()
 let area=0,lift=0
 const radial=([x,y,z])=>Math.hypot(x,Math.max(0,Math.abs(y)-end),Math.max(0,z-w))-r+.15
 function face(a,b,c,tone){
  tints.add(tone)
  const size=new Vector3(...b).sub(new Vector3(...a)).cross(new Vector3(...c).sub(new Vector3(...a))).length()/2
  area+=size
  lift+=size*(radial(a)+radial(b)+radial(c))/3
  for(const [x,y,z,lip,u] of [a,b,c]){
   if(lip!==9.5||z<=0||z>=w)continue
   const cap=y>end+1e-6
   if(!cap&&(p.hub||Math.abs(y)>=end-1e-6||x<0))continue
   if(!rows.has(z))rows.set(z,[new Set(),new Set()])
   rows.get(z)[+cap].add(u)
  }
 }
 const runs=printedSkin({face},{...p,opening:null})
 assert.ok(tints.size>runs&&[...tints].every(v=>Math.abs(v-.105)<=.105*.06))
 const heights=[...rows.keys()].sort((a,b)=>a-b)
 for(let i=2;i<heights.length;i++)equal(heights[i]-heights[i-2],2)
 for(const cap of [false,true]){
  if(!cap&&p.hub)continue
  const pitch=cap?8*Math.PI/9:30/11
  equal(plateWidth(p,cap),pitch)
  let samples=0
  for(const pair of rows.values()){
   const x=[...pair[+cap]].sort((a,b)=>a-b)
   for(let i=1;i<x.length;i++){
    equal(x[i]-x[i-1],pitch)
    samples++
   }
  }
  assert.ok(samples>0)
 }
 if(!p.hub)equal(lift/area,printDepth[kind]/3,.004)
 console.log('PASS fixed printer pitch',kind,runs,'plates, mean lift (m)',p.hub?'low crown':lift/area)
}

// Test the housing and the entire strap, including the standoffs
// between the roof and the cable. They stay outside the pressure skin.
for(const [p,yaw,foot] of [[plan.hall,1.13,.96],[plan.homes[0],-.6,.49],[plan.store,Math.PI/2,.29]]){
 const {wall:h,radius:r,thickness:t}=p
 const vertices=geometry(()=>group([0,0,0],yaw,()=>drain(p)))
 let minZ=Infinity,maxZ=-Infinity
 for(let i=0;i<vertices.length;i+=6){
  const x=vertices[i],y=vertices[i+1],z=vertices[i+2]
  const d=Math.hypot(x,y,Math.max(0,z-h))
  assert.ok(d>r-t&&d<r+foot+.36)
  minZ=Math.min(minZ,z)
  maxZ=Math.max(maxZ,z)
 }
 equal(minZ,0)
 if(p.store)assert.ok(maxZ<h&&maxZ>h-.1)
 else assert.ok(maxZ>=r+h)
}
console.log('PASS inspection cover and crown bonding clearance')
