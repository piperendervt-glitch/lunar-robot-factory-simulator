import assert from 'node:assert/strict'
import {advanceTicks,command,init,request,remove,step} from '../src/sim.mjs'
import {sky,heater,equilibrium,SOIL,terrainLight} from '../src/physics.mjs'
import {addSoil,ground,NEAR_ICE} from '../src/terrain.mjs'
import {mirrorBeam} from '../src/solar.mjs'
import {configure,lunarPanel,rates,winterOutlook,unroll} from '../src/power.mjs'
import {cleanDust} from '../src/reliability.mjs'
import {reactorInterval,reactorTick} from '../src/reactor.mjs'

const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-9,a+' != '+b)
const copy=w=>JSON.parse(JSON.stringify(w))
// Laboratory installation. The manufacturing and freight tests exercise
// the other side of the dock inventory. Use real rail travel and power.
const fixture=init({tier:'heavy',items:{reactor:1,battery:1,furnace:1,builder:1,rails:1,starter:1,feed:120},
 realism:{wear:true,radiation:true,charged:true,meteor:true}})
function build(w,k=''){
 assert.equal(request(w,w.cells.at(-1).id,0,.6,k),'')
 if(k){
  assert.equal(unroll(w.jobs[0]),12)
  assert.equal(unroll({...w.jobs[0],salvage:1}),12)
 }
 advanceTicks(w,240000,undefined,()=>!w.jobs.length)
 assert.ok(!w.tip&&!w.lost.length&&!w.jobs.length)
 assert.equal(w.cells.at(-1).k,k)
}
for(let i=0;i<3;i++)build(fixture)
function install(k){
 const w=copy(fixture)
 w.metal.stock[k]=1
 build(w,k)
 return w
}
function replay(w){
 const single=copy(w),split=copy(w)
 const ticks=4001
 for(let i=0;i<ticks;i++)step(single)
 advanceTicks(split,751)
 const resumed=copy(split)
 advanceTicks(resumed,ticks-751)
 advanceTicks(w,ticks)
 assert.deepEqual(copy(single),copy(w))
 assert.deepEqual(copy(resumed),copy(w))
}
{
 // Custom remote reactor with space weather and wear disabled.
 const w=init({tier:'heavy',items:{reactor:1,starter:1},realism:{remote:true}})
 const c=w.cells[0]
 c.k='pv';c.pvDose=.01
 assert.equal(w.health,undefined)
 const s={rates:{...rates(w),fission:{rate:.00004}}}
 reactorInterval(w,s)
 reactorTick(w,s,900)
 close(c.pvDose,.01001)
 reactorTick(w,s,3600)
 close(c.pvDose,.01004)
}
{
 const w=install('pv'),c=w.cells.at(-1),id='cell'+c.id
 const r=rates(w),panel=r.pv[c.id]
 assert.ok(r.lunar>.35)
 close(r.lunar,panel.net)
 close(r.gen,10+panel.net)
 assert.equal(command(w,'lunarOnly',[true]),'')
 close(rates(w).gen,panel.net)
 replay(w)
 assert.ok(w.lunarKwh>0&&c.pvDose>0&&w.health[id].parts.tracker.used>0)
 const dose=c.pvDose
 configure(w,id,1,'off')
 assert.equal(rates(w).gen,0)
 advanceTicks(w,3600)
 assert.ok(c.pvDose>dose&&c.pvCycles>0)
 configure(w,id,1,'all')
 assert.ok(lunarPanel(w,c).efficiency<panel.efficiency)
 const clear=rates(w).lunar
 c.plantDust=Array(8).fill(Math.LN2)
 const dusty=rates(w).lunar
 assert.ok(dusty<clear/2)
 const before=c.pvDose
 assert.ok(cleanDust(w,id))
 assert.equal(c.pvDose,before)
 assert.ok(rates(w).lunar>dusty&&rates(w).lunar<clear)
 w.health[id].failed='tracker'
 assert.equal(rates(w).gen,0)
 w.health[id].failed=''
 assert.equal(rates(w,sky(1500000)).lunar,0)
 const stow=copy(w),used=stow.health[id].parts.tracker.used
 assert.equal(remove(stow,c.id),'')
 advanceTicks(stow,9000,undefined,()=>stow.jobs[0]?.phase==='lock'&&stow.jobs[0].q>=6)
 assert.equal(stow.cells.at(-1).k,'pv')
 assert.equal(rates(stow).lunar,0)
 advanceTicks(stow,9000,undefined,()=>!stow.jobs.length)
 assert.equal(stow.metal.stock.pv,1)
 build(stow,'pv')
 assert.ok(stow.cells.at(-1).pvDose>=before)
 assert.ok(stow.health[id].parts.tracker.used>=used)
 // Ten minutes in the ridge penumbra deposit charged dust on all probes.
 const dawn=copy(w)
 dawn.t=1750000;dawn.sun=sky(dawn.t,undefined,dawn);dawn.span=null
 assert.ok(dawn.sun.vis>0&&dawn.sun.vis<1)
 const old=dawn.cells.at(-1).plantDust[0]
 advanceTicks(dawn,18000)
 assert.ok(dawn.exposure.charged>0)
 close(dawn.cells.at(-1).plantDust[0]-old,dawn.exposure.charged)
 const {x,y}=w.sun
 addSoil(w,c.x+x*4,c.y+y*4,5000,.45)
 assert.equal(rates(w).lunar,0)
}
{
 const w=install('reflector'),c=w.cells.at(-1),id='cell'+c.id
 const heat=rates(w).received
 assert.ok(heat>0)
 assert.equal(request(w,0,2,.6),'')
 const burning=rates(w)
 close(burning.direct,heat*.6)
 close(burning.print,8)
 close(burning.loads.find(l=>l.id==='furnace').kw,8-heat*.6)
 w.health.furnace.failed='lining'
 close(rates(w).direct,0)
 w.health.furnace.failed=''
 assert.equal(command(w,'aim',[c.id,'ice']),'')
 const ice=rates(w),q=ice.optics[c.id]
 close(ice.received,0);close(ice.direct,0);close(ice.iceBeam,q.kw)
 close(q.incident,q.absorbed+q.reflected)
 close(q.reflected,q.spill+q.kw)
 assert.ok(ice.iceBeam>0&&q.spill>0)
 // Equal priority and half a tick's demand in storage give half duty.
 const shed=copy(w)
 shed.lunarOnly=true;shed.store=ice.draw/(2*30*3600)
 const half=rates(shed)
 close(half.tracking[c.id],.5)
 close(half.iceBeam,ice.iceBeam/2)
 close(half.iceHeat,half.iceBeam*.88)
 const {x,y}=NEAR_ICE,z=ground(x,y,w)
 assert.equal(terrainLight(w.sun,x,y,z,w),0)
 const m=mirrorBeam(w,c)
 // The close 19.8 m crater is within line of sight of this mirror.
 assert.ok(m.distance>22&&m.distance<25)
 const cold=copy(w)
 const rover=init().rovers[0]
 cold.rovers.push({...rover,x,y,dig:1,lights:{head:false,work:false}})
 close(rates(cold).lights.rovers[0].speed,.5+.5*ice.iceBeam*1000/(4*1361))
 configure(cold,id,1,'off')
 close(rates(cold).lights.rovers[0].speed,.5)
 configure(w,id,1,'off')
 assert.equal(rates(w).iceBeam,0)
 configure(w,id,1,'all')
 replay(w)
 assert.ok(w.iceKwh>0)
 c.plantDust=Array(8).fill(Math.LN2)
 const dusty=rates(w).iceBeam
 assert.ok(cleanDust(w,id))
 assert.ok(rates(w).iceBeam>dusty)
 // A berm across the reflected path blocks the outgoing rays alone.
 const before=mirrorBeam(w,c)
 addSoil(w,(x+c.x)/2,(y+c.y)/2,35000,2)
 const after=mirrorBeam(w,c)
 assert.ok(before.kw>0&&after.reflected>0)
 close(after.spill,after.reflected);close(after.kw,0)
 close(rates(w).iceBeam,0)
}
{
 const w=init(),a=copy(w),night=winterOutlook(w)
 assert.deepEqual(copy(w),a)
 assert.equal(night.darkHours,515)
 close(night.need,night.darkHours*(1+heater(equilibrium(SOIL.deep))/1000))
 close(night.shortfall,night.need-w.store)
 configure(w,'base',1,'day')
 close(night.need-winterOutlook(w).need,night.darkHours)
 w.cells[0].k='insulation'
 close(winterOutlook(w).need,.6*(night.need-night.darkHours))
 w.cells.push({...w.cells[0],id:4,x:1,k:'block',kelvin:300})
 const hot=copy(w)
 assert.ok(winterOutlook(w).heatSaved>0)
 assert.deepEqual(copy(w),hot)
 configure(w,'heater',1,'off')
 assert.equal(winterOutlook(w).need,0)
}
console.log('PASS lunar PV dispatch, degradation, ice ray, kiln credit, winter reserves, replay and resume')
