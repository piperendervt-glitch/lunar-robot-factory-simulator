// The visitors' course: surveyed soil as far as the works, then paved
// streets up to the lookout. It never uses the same ground twice.
import assert from 'node:assert/strict'
import {plan,trailStations,rideAt} from '../src/future-plan.mjs'
import {cubicElevation as h} from '../src/lola.mjs'
import {growthSites,lookout} from '../src/future-growth.mjs'
const {abs,atan2,hypot,PI,sin,cos,min,max}=Math
const wrap=a=>atan2(sin(a),cos(a))
let last
for(let i=1;i<trailStations.length;i++){
 const [a,b]=trailStations[i-1],[x,y]=trailStations[i],d=hypot(x-a,y-b),yaw=atan2(y-b,x-a)
 assert.ok(d>=6.9&&d<=26,'station spacing '+d)
 if(last!==undefined)assert.ok(abs(wrap(yaw-last))<=.62,'bend at station '+i)
 assert.ok(abs(h(x,y)-h(a,b))/d<.17||x<720||i<5,'survey grade '+[x,y])
 last=yaw
}
const {route,track}=plan,end=route.at(-1),joint=track.at(-1)
assert.equal(route.slice(0,track.length).at(-1),joint)
assert.ok(track.at(-1).s>360&&track.at(-1).s<420)
assert.ok(end.s>1000&&end.s<1150)
// Chainage is the distance in plan, and the heading follows the line.
let steepest=0,tightest=Infinity
for(let i=1;i<route.length;i++){
 const p=route[i-1],q=route[i],d=hypot(q.x-p.x,q.y-p.y)
 assert.ok(abs(d-(q.s-p.s))<.012,'chainage at '+q.s)
 if(d<.05)continue
 const bend=abs(wrap(q.yaw-p.yaw))
 assert.ok(bend<.14,'heading at '+q.s)
 if(bend>.01)tightest=min(tightest,d/bend)
 if(q.s>12)steepest=max(steepest,abs(q.z-p.z)/d)
}
assert.ok(tightest>6.5,'tightest bend '+tightest)
assert.ok(steepest<Math.tan(10*PI/180),'steepest grade '+steepest)
// The complaint that started this course: no ground is driven twice, and
// nowhere does it come back past the same place in the other direction.
let nearest=Infinity
for(let a=0;a<end.s;a+=2)for(let b=a+70;b<end.s;b+=2){
 const p=rideAt(a),q=rideAt(b)
 nearest=min(nearest,hypot(p.x-q.x,p.y-q.y))
}
assert.ok(nearest>20,'the course meets itself at '+nearest)
// Sites in the order in which the base grew, close beside the road and on
// the passenger's side.
const by=growthSites.map(p=>{
 let best={d:Infinity}
 for(let s=track.at(-1).s;s<=end.s;s++){
  const q=rideAt(s),d=hypot(p.x-q.x,p.y-q.y)
  if(d<best.d)best={d,s,side:sin(atan2(p.y-q.y,p.x-q.x)-q.yaw)}
 }
 return best
})
assert.equal(by.length,6)
for(const [i,p] of by.entries()){
 if(i)assert.ok(p.s>by[i-1].s,'order of the sites')
 assert.ok(p.d<=30.5&&p.side<-.9,'site '+(i+1)+' at '+p.d)
}
assert.ok(by[0].d<20,'first lander at '+by[0].d)
// The stop on the hill: above every site, facing along the edge.
assert.ok(abs(end.x-lookout.east)<1e-6&&abs(end.y-lookout.end)<1e-6&&abs(wrap(end.yaw-PI/2))<1e-6)
for(const p of growthSites)assert.ok(end.z-p.z>10,'height over the sites')
console.log('PASS course',{metres:end.s,soil:joint.s,nearest,steepest,tightest,sites:by.map(p=>+p.d.toFixed(1))})
