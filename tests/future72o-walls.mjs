import assert from 'node:assert/strict'
import {plan} from '../src/future-plan.mjs'
import {printStock,printedSkin} from '../src/future-print.mjs'

const near=(v,w,e=1e-5)=>assert.ok(Math.abs(v-w)<e,[v,w])
// One full plate has vertices at the half-integer crossings of the
// two tool paths. The integer crossings are inside, not filled joints.
for(const p of [plan.store,plan.hall,plan.homes[0]]){
 const stock={...p,opening:null},batches=new Set(),far=new Set()
 let runs=0
 printedSkin({face(a,b,c,tone){
  batches.add(tone)
  if(a[3]!==10||a[2]<=0||b[2]>=p.wall||b[3]!==9||c[3]!==9.5||b[9]-a[9]!==1)return
  for(const sign of [-1,1]){
   const path=u=>u[8]+sign*u[9]
   near(Math.abs(path(a)-Math.round(path(a))),.5)
   near(Math.abs(path(c)-Math.round(path(c))),.5)
   const middle=(path(a)+path(b))/2
   near(middle,Math.round(middle))
  }
  runs++
 }},stock)
 printedSkin({face(a,b,c,tone){far.add(tone)}},stock,true)
 assert.ok(runs>10&&batches.size>100)
 assert.deepEqual(far,batches)
 const tints=Array.from(batches,t=>1-2*(t-.1008)/.0084)
 const red=tints.map(t=>t*printStock.tint[0])
 assert.ok(Math.min(...red)<-.03&&Math.max(...red)>.03)
 console.log('PASS packed edges and stable firing batches',p.length,runs,batches.size)
}
const [r,g,b]=printStock.tint
near(.2126*r+.7152*.988*g+.0722*.973*b,0,1e-10)
// Straight run = 30/11 m horizontally and 2 m vertically. Convert
// the 4.8% full width perpendicular to the diagonal on the flat sheet.
near(printStock.packedWidth/Math.hypot(11/30,.5),.077416,.0001)
near(2*Math.PI*printStock.rippleHeight/printStock.ripplePitch,.07853982)
