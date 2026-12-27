import assert from 'node:assert/strict'
import {fineBank,fanBounds,pocket} from '../src/future-scatter.mjs'
import {travel,rideCar,traffic,speed,rideDuration} from '../src/future-ride.mjs'

const near=(a,b,d=1e-8)=>assert.ok(Math.abs(a-b)<d,a+' vs '+b)
for(const s of [242,279,395,495,613,780]){
 const t=2+.24*s
 near(rideCar(t).s,s)
 near(traffic(t).lead.s-s,18)
 near(traffic(t-4.32).lead.s,s)
}
// Hand calculation: v=6 m/s, g=1.624, 22 mm release height.
// At 4 s: 24 - 12.992 + 0.022 = 11.030 m above level ground.
near(fanBounds(4,0).height*2,11.03)
near(fanBounds(4,.28).height*2,10.75)
near(fanBounds(1,0).height*2,5.21)
assert.ok(!fanBounds(0,0)&&!fanBounds(7.4,0))
near(18/speed,4.32)
// A quarter second covers 25/24 m, less than the minimum spacing
// 2.4 * .46 = 1.104 m. Check the same crossings at 24 Hz.
const crossings=hz=>{
 const list=[]
 for(let k=1;k<=hz*24;k++){
  const q=pocket((k-1)*speed/hz,k*speed/hz)
  if(q)list.push(q)
 }
 return list
}
const plumes=crossings(4)
assert.deepEqual(plumes,crossings(24))
assert.ok(plumes.length>=41&&plumes.length<=42)
assert.deepEqual([...new Set(plumes.map(q=>q.up))].sort(),[4,5,6])
for(const q of plumes){
 const flight=2*q.up/1.624
 near(2*fanBounds(flight,0,q.up).height,.022)
 assert.ok(q.width>0&&q.spread>0&&q.amount>0&&q.amount<=1)
}
near(fanBounds(2,0,5,.45,.36).across,1.17)
assert.ok(rideDuration()<245)
// A common longitudinal material distribution. Measure the lengths
// from distance rather than assuming a prescribed number of plumes.
const banks=[]
let from=null,empty=0
for(let i=0;i<30000;i++){
 const t=i*.01,s=travel(t),load=fineBank(s)
 assert.ok(load>=0&&load<=1)
 if(load===0&&t<240)empty++
 if(t<rideDuration()&&load>.5)from??=t
 else if(from!=null){banks.push([from,t]);from=null}
}
assert.ok(empty>1000)
assert.ok(banks.filter(([a,b])=>b-a>=5&&b-a<=15).length>=6)
// Verify the normalization independently, by summing the chord
// lengths in annuli of a unit sphere and integrating over directions.
let area=0,phase=0
for(let i=0;i<10000;i++){
 const r=(i+.5)/10000,z=Math.sqrt(1-r*r)
 area+=2*Math.PI*r*(2*z**3-2*z**3/3)*z**6/10000
 const mu=2*r-1
 phase+=(.68+.32*(1-.66**2)/(1+.66**2-1.32*mu)**1.5)/10000
}
near(area,8*Math.PI/33)
near(phase,1,1e-6)
console.log('PASS wheel spray bounds, gap, emitting banks, normalised chord and phase',
 {banks:banks.map(q=>q.map(x=>Number(x.toFixed(2)))),empty:empty/100,area,phase})
