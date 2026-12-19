import assert from 'node:assert/strict'
import {ATLAS,SITES,elevation,farSlope} from '../src/lola.mjs'
import {ICE_BASIN,NEAR_ICE,ground,iceGrade} from '../src/terrain.mjs'
import {init,plan,target} from '../src/sim.mjs'
import {REACTOR,CABLE} from '../src/reactor.mjs'
import {freightField} from '../src/apron.mjs'

assert.equal(SITES.length,3)
for(const s of SITES){
 assert.ok(s.light>.5&&s.earth>.5&&s.grade<.2)
 assert.ok(s.dark>0&&s.dark<8766)
 assert.ok(s.ice.margin>0&&s.route.grade<.2)
 assert.ok(s.route.distance>=Math.hypot(s.ice.x,s.ice.y))
}
assert.equal(SITES[0].ice,ICE_BASIN)
assert.equal(ATLAS.light.length,ATLAS.n**2)
assert.ok(ATLAS.psr.some(Boolean)&&ATLAS.psr.some(v=>!v))
for(let i=0;i<ATLAS.light.length;i++){
 assert.ok(ATLAS.light[i]>=0&&ATLAS.light[i]<=1)
 assert.ok(ATLAS.dark[i]>=0&&ATLAS.dark[i]<=8766)
 if(ATLAS.psr[i]){
  assert.equal(ATLAS.light[i],0)
  assert.equal(ATLAS.dark[i],8766)
 }
}
const at=(x,y)=>Math.round((ATLAS.n-1)/2-y/ATLAS.step)*ATLAS.n+Math.round((ATLAS.n-1)/2+x/ATLAS.step)
assert.ok(ATLAS.light[at(0,0)]>0&&ATLAS.psr[at(ICE_BASIN.x,ICE_BASIN.y)])
// No new terrace under a remote site. Only the explicitly modelled
// microcrater is deeper than the DEM. Do not infer ore from every shadow.
for(const {x,y} of [ICE_BASIN,REACTOR,freightField])assert.equal(ground(x,y),elevation(x,y))
assert.ok(ground(NEAR_ICE.x,NEAR_ICE.y)<elevation(NEAR_ICE.x,NEAR_ICE.y)-1)
assert.equal(iceGrade(ICE_BASIN.x+5,ICE_BASIN.y),0)
assert.equal(iceGrade(NEAR_ICE.x+3,NEAR_ICE.y),0)
for(let i=0;i<720;i++){
 assert.ok(farSlope(0,0,5,i)<=farSlope(0,0,0,i))
 if(i%2)assert.ok(Math.abs(2*farSlope(0,0,2,i)-farSlope(0,0,2,i-1)-farSlope(0,0,2,(i+1)%720))<1e-12)
}
const w=init()
for(const q of [ICE_BASIN,NEAR_ICE,freightField,{x:REACTOR.x,y:REACTOR.y+1.5}]){
 let p=w.rovers[0],length=0
 const path=plan(w,p,q)
 assert.ok(path?.length)
 for(const r of path){
  const d=Math.hypot(r.x-p.x,r.y-p.y),n=Math.ceil(d/.5)
  const height=i=>ground(p.x+(r.x-p.x)*i/n,p.y+(r.y-p.y)*i/n,w)
  for(let i=1;i<=n;i++){
   const dz=height(i)-height(i-1)
   assert.ok(Math.abs(dz)<=.2*d/n)
   length+=Math.hypot(d/n,dz)
  }
  p=r
 }
 assert.ok(Math.hypot(p.x-q.x,p.y-q.y)<.01)
 if(q.x===REACTOR.x)assert.ok(length+CABLE.slack<CABLE.length)
}
for(const [kind,site] of [['ice',ICE_BASIN],['nearIce',NEAR_ICE]]){
 const w=init()
 assert.ok(target(w,0,kind))
 assert.equal(w.rovers[0].goal.x,site.x)
 assert.equal(w.rovers[0].goal.y,site.y)
}
console.log('PASS LOLA candidates, cold traps and graded routes to ice, cargo and fission')
