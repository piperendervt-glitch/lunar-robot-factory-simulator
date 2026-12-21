import assert from 'node:assert/strict'
import {createSurface,surfaceCommand,advanceSurface,forces,surfacePower,products,illumination,
 heatRequired} from '../src/ryugu-surface.mjs'
import {bill} from '../src/machines.mjs'
import {realism,PACK} from '../src/realism.mjs'
const day=86400,start=405*day
const craft=options=>createSurface({time:start,mass:400,fuel:2,seed:31,
 machine:bill('lBuilder'),realism:realism('realistic'),...options})
const wait=(s,dt)=>advanceSurface(s,s.t+dt)
const send=(s,action,dt=0)=>{
 assert.equal(surfaceCommand(s,action),true,action+' rejected in '+s.phase)
 wait(s,dt)
}
const near=(x,y,e=1e-7)=>assert.ok(Math.abs(x-y)<e,x+' vs '+y)
function balance(s){
 const kg=Object.values(s.pits).reduce((sum,v)=>sum+v,0)
 near(kg,s.raw+s.residue+s.cargo+s.scattered+s.vented)
 near(s.mass,400-s.spent+s.raw+s.residue+s.cargo)
 near(s.battery+s.electricJ+s.rejectedJ,s.solarJ+PACK*3.6e6,.002)
 near(s.heaterJ-s.leakJ,(s.inside-293)*91800,.0001)
 near(s.heatJ,s.lostJ+s.sensibleJ+s.chemicalJ+s.removedJ,.0001)
}
for(const preset of ['intro','standard','realistic']){
 const s=craft({time:0,realism:realism(preset)})
 Object.assign(s,{phase:'fixed',z:0,fixed:true})
 wait(s,300)
 assert.ok(s.heaterJ>0&&s.solarJ===0)
 near(s.electricJ,33*300+s.heaterJ)
 near(4320000-s.battery,s.electricJ/.95)
 balance(s)
 // The 10 J latch release needs more than 10 J in the cells.
 s.battery=10
 assert.equal(surfaceCommand(s,'release'),false)
 assert.ok(s.fixed);near(s.battery,10)
 const h=s.heaterJ,delivered=s.electricJ
 wait(s,300)
 assert.ok(s.blackout&&!s.failure)
 near(s.battery,0);near(s.electricJ-delivered,9.5)
 assert.ok(s.heaterJ>h&&s.heaterJ-h<9.5&&s.inside<293)
}
for(const pv of [.045,.3]){
 const s=craft({time:start+5000,assumptions:{pv,aging:1}})
 const before=s.battery=2e6
 advanceSurface(s,s.t+1,true)
 const net=s.solarJ-s.electricJ
 assert.ok(pv===.045?net>0&&net<500:net>500)
 near(s.battery-before,Math.min(net,500)*.9)
 near(net,s.battery-before+s.rejectedJ)
}
const soft=s=>{
 send(s,'touch',500);near(s.z,10)
 wait(s,500);assert.equal(s.phase,'landed');assert.equal(s.z,0)
}
{
 const s=craft()
 assert.ok(illumination(s).flux>0&&surfacePower(s).beam>0&&forces(s).pressure>0)
 assert.equal(surfaceCommand(s,'grip'),false)
 assert.equal(surfaceCommand(s,'drive'),false)
 wait(s,1200)
 assert.equal(s.z,20);assert.ok(s.fuel<2&&s.fuel>0)
 near(s.spent+s.fuel,2)
 send(s,'slam',20)
 // The downhill component and rebound now follow the same ballistic
 // trajectory as a jump. Confirm escape outside the 570 m boundary.
 assert.ok(s.flight?.escape&&s.vz>.36&&s.vy<0)
 wait(s,200)
 assert.equal(s.failure,'escape');assert.equal(s.phase,'lost')
 assert.ok(s.vz>.36&&!surfaceCommand(s,'touch'))
 balance(s)
}
{
 const s=craft({fuel:0})
 wait(s,60);assert.equal(s.phase,'hop')
 assert.ok(s.z<20&&s.vz<0)
 wait(s,5000);assert.equal(s.phase,'landed')
 assert.equal(s.spent,0)
}
for(const gear of [true,false]){
 const s=craft({gear})
 soft(s)
 if(!gear){
  assert.equal(surfaceCommand(s,'grip'),false)
  assert.equal(surfaceCommand(s,'hop'),false)
 }
 assert.ok(forces(s).hold<forces(s).reaction)
 send(s,'mine',2)
 assert.equal(s.phase,'hop');assert.ok(s.z>0)
 assert.equal(s.raw,0);assert.equal(s.scattered,0)
 // The stroke acts along the normal. Sliding now finishes after 659.57 s.
 wait(s,660);assert.equal(s.phase,'landed')
 balance(s)
}
{
 const s=craft()
 soft(s)
 send(s,'hop',500)
 assert.ok(s.z>5&&s.x>0&&s.phase==='hop')
 assert.equal(surfaceCommand(s,'grip'),false)
 wait(s,1500)
 assert.ok(Math.abs(s.x-18.3077)<.001&&s.phase==='landed')
 balance(s)
}
{
 const s=craft({time:0})
 soft(s);send(s,'grip',119);assert.ok(!s.fixed)
 wait(s,1);assert.ok(s.fixed)
 assert.ok(forces(s).hold>forces(s).reaction)
 assert.equal(surfaceCommand(s,'heat'),false)
 send(s,'mine',500);near(s.raw,9);near(s.scattered,1)
 assert.equal(surfaceCommand(s,'heat'),false)
 wait(s,500);near(s.raw,18);near(s.scattered,2)
 assert.equal(surfaceCommand(s,'mine'),false)
 send(s,'heat',1500)
 assert.equal(s.water,0)
 assert.equal(s.heatJ,0) // night, no beam or electrical surplus
 assert.equal(s.phase,'heat')
 const resumed=JSON.parse(JSON.stringify(s))
 wait(s,day)
 for(let i=0;i<500;i++)wait(resumed,17.5)
 advanceSurface(resumed,s.t)
 assert.deepEqual(resumed,s)
 assert.equal(s.phase,'fixed')
 for(const [k,v] of Object.entries(products(18)))near(s[k],v)
 near(s.removedJ,heatRequired(18));assert.ok(s.lostJ>0)
 balance(s)
 const late=structuredClone(s)
 advanceSurface(late,627*day)
 assert.equal(late.phase,'fixed',late.failure)
 assert.ok(late.dose>s.dose&&late.trackerWear>s.trackerWear&&late.damage>s.damage)
 assert.equal(late.cargo,s.cargo);balance(late)
 // A limited patch, identical on a revisit, different across the meridian.
 const {available,enqueue}=await import('../src/ryugu-surface.mjs')
 const {jumps}=await import('../src/ryugu-world.mjs')
 const {kg,key}=available(s)
 near(kg,83.57118337511956-20)
 const poor=structuredClone(s)
 poor.pits[key]+=kg-2
 send(poor,'mine',1000);near(poor.raw,1.8);near(available(poor).kg,0)
 send(poor,'heat',day)
 assert.equal(surfaceCommand(poor,'mine'),false)
 for(const [siteOffset,allowed] of [[0,false],[10,true],[560,false]]){
  const next=craft({siteOffset,pits:structuredClone(poor.pits)})
  soft(next)
  advanceSurface(next,next.t+7,true)
  assert.equal(next.t,next.at)
  assert.equal(surfaceCommand(next,'mine'),allowed)
 }
 send(s,'mine',1000);send(s,'heat',day)
 send(s,'release')
 const [arc]=jumps(s,{lat:0,lon:1.65},s.t,{mass:s.mass})
 enqueue(s,[{action:'hop',...arc.velocity}])
 wait(s,2000)
 send(s,'grip',120)
 for(let i=0;i<2;i++){send(s,'mine',1000);send(s,'heat',day)}
 near(s.cargo,5)
 near(s.vented,products(72).cargo-5)
 near(s.carbon,5*products(1).carbon/products(1).cargo)
 assert.ok(s.vented>0);balance(s)
}
{
 const s=craft({time:0,mirror:false})
 soft(s);send(s,'grip',120);send(s,'mine',1000);send(s,'heat',day)
 assert.equal(s.phase,'heat');assert.ok(s.heatJ>0&&s.water===0)
 assert.equal(surfacePower(s).beam,0)
 balance(s)
 wait(s,2*day)
 assert.ok(s.water>0);balance(s)
}
// Reproduce the field power comparison in docs/ryugu-surface.md. The
// higher base of #691 changes the shadow interval. The work lasts through darkness in both cases. A regulator cannot use
// cell charge to make up missing process heat.
for(const [mirror,seconds,input,remaining] of [
 [true,14140,13737189.61266321,1083.279034969298],
 [false,176510,16816149.186293755,205.8077757415202]
]){
 const s=craft({time:0,mirror})
 soft(s);send(s,'grip',120);send(s,'mine',1000)
 send(s,'heat',seconds-10)
 assert.equal(s.phase,'heat')
 wait(s,10)
 assert.equal(s.phase,'fixed')
 near(s.heatJ,input,.001);near(s.battery/3600,remaining)
 near(s.carbon,.19818);near(s.removedJ,13590000)
 assert.ok(s.inside>293);balance(s)
 wait(s,300)
 assert.ok(s.inside>293);balance(s)
 wait(s,120*day);assert.ok(s.heaterJ>0);balance(s)
}
for(const [failure,patch] of [['battery',{battery:1,pvDose:1e5}],['drive',{gearWear:1}],['chip',{dose:10}],
 ['tracker',{cycles:500}]]){
 const s=craft()
 soft(s);Object.assign(s,patch)
 send(s,'grip',120)
 if(failure==='battery')assert.ok(s.blackout&&s.results.at(-1).reason==='battery')
 else{assert.equal(s.phase,'failed');assert.equal(s.failure,failure)}
 assert.equal(surfaceCommand(s,'mine'),false)
}
console.log('PASS Ryugu hover, contact, anchoring, depletion, closed mass and heat, restart and failure')
