import assert from 'node:assert/strict'
import {deposits,wornImpact} from '../src/future-road.mjs'
import {packedSole,soleStrip,soleRange} from '../src/future-dressing.mjs'
import {plan,rideAt} from '../src/future-plan.mjs'
import {rideState} from '../src/future-ride.mjs'
import {updateTracks} from '../src/future-tracks.mjs'
import {recentTracks} from '../src/wheel-marks.mjs'
import {poolWeight} from '../src/future-sun-grid.mjs'

// Old and fresh hollows, minor diameter 8 m. Include the highest
// possible rim and the shortened radius on a slumped flank.
for(const [age,depth,width] of [[0,.4,.53],[1,.84,.32]]){
 const pit=wornImpact(5,.8,age)
 assert.ok(Math.abs(pit.depth-depth)<1e-9)
 assert.ok(Math.abs(pit.width-width)<1e-9)
 assert.ok(pit.depth*(1+.14+.19)*(1+.13+.055+.049)/8<.2)
}

// A 4 mm pixel spans 1/7.875 of the rubber pitch. Recover the signed
// height from the very bytes the renderer uses, independently of the
// pressure-only map used on the other terrain.
const w=96,bytes=new Uint8Array(4*w*800)
soleStrip(bytes,w,16,true)
const index=(foot,i,j)=>4*(w*(16+128*foot+j)+16+i)
const z=(foot,i,j)=>(bytes[index(foot,i,j)+2]-128)*.020/127
assert.equal(soleRange,.020)
for(let n=0;n<6;n++){
 const load={roll:.61*Math.cos(2.3*n),lean:.67*Math.sin(1.75*n),phase:n*2.39}
 const row=Array.from({length:128},(_,j)=>z(n,39,j))
 const heel=Math.min(...row.slice(32,50)),toe=Math.min(...row.slice(78,96))
 assert.ok(heel<toe&&heel>=-.020&&toe<=-.010)
 assert.ok(Math.max(...row)>.0003&&Math.max(...row)<.005)
 assert.equal(z(n,39,5),0)
 assert.ok(z(n,56,58)>z(n,56,79))
 const mm=(i,j)=>packedSole((j-63.5)*.004,(i-39.5)*.004,n+1,load)
 for(let j=22;j<106;j+=3){
  const h=(4*mm(39,j)+mm(38,j)+mm(40,j)+mm(39,j-1)+mm(39,j+1))/8
  assert.ok(Math.abs(h-z(n,39,j))<=.010/127)
 }
}

const piles=deposits()
assert.deepEqual(piles,deposits())
const bySize=[.075,.15,.30].map(d=>piles.filter(p=>p.diameter>=d&&p.diameter<2*d).length)
assert.ok(Math.abs(bySize[0]/bySize[1]-4.75683)<.02)
const regions=Array(16).fill(0)
for(const p of piles)regions[Math.floor(p.x/96)+4*Math.floor(p.y/96)]++
assert.ok(Math.max(...regions)>2*Math.min(...regions))

// Seeking to 43 s after arrival writes thousands of remote contacts
// in a single frame. Check that both local rows survive a second trim.
const site={terrain:{trackRev:0,pressure:{}}}
for(const mark of [1,4]){
 const ride=rideState(plan.car,mark)
 updateTracks(site,ride.advance(mark===4?43:0))
 if(mark===4){
  const q=rideAt(plan.length),c=Math.cos(q.yaw),d=Math.sin(q.yaw)
  for(const dt of [0,50]){
   updateTracks(site,ride.advance(dt))
   const {marks}=recentTracks.get(site.terrain.pressure)
   assert.ok(marks.length<=12288)
   for(const s of [-1,1]){
    const row=marks.filter(p=>{
     const u=(p.x-q.x)*c+(p.y-q.y)*d,v=(p.y-q.y)*c-(p.x-q.x)*d
     return Math.abs(v-s*1.075)<.15&&u>-6&&u<-3
    })
    assert.ok(row.length>=26,[s,dt,row.length,marks.length].join(' '))
   }
  }
 }
}
// 210 s, horizontal position 8 m behind the vehicle along the beam.
// At r=10.434 m, (1-r/20)^2 (1+2r/20) / (1+.00085 r²).
const lux=5000*poolWeight(Math.hypot(740.441847-732,-2158.132352+2152))
assert.ok(Math.abs(lux-2139.34)<.01)
console.log('PASS packed boots, local tyre history, deposits, old hollows, streetlight',{bySize,lux})
