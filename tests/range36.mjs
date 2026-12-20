// Offline experiments, not an operator. Start from real landings. Only
// the tower and freight trials use checkpoints from the two intro runs.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {init,restorePower,command,advanceTicks,plan,rates,ROVER} from '../src/sim.mjs'
import {fieldLaunch} from '../src/field.mjs'
import {presets} from '../src/manifest.mjs'
import {regionPlaces} from '../src/region.mjs'
import {groundObservation} from '../src/atlas-route.mjs'
import {towerQuote,towerYear} from '../src/ridge.mjs'
import {townQuote} from '../src/town.mjs'
import {lineQuote} from '../src/line-build.mjs'
import {docked,PACK} from '../src/realism.mjs'
import {ICE_BASIN} from '../src/terrain.mjs'

const start=(preset='intro',battery)=>fieldLaunch(init({...presets.standard,realism:{preset,battery}}))
const order=(w,cmd,args,i=0)=>assert.equal(command(w,cmd,args,i),'')
const drive=(w,{x,y})=>order(w,'target',[0,'point',null,{x,y}])
const wait=(w,sec,done)=>advanceTicks(w,Math.round(30*sec),undefined,done)
const log=(name,row)=>console.log(name,JSON.stringify(row))
const reading=w=>{
 const {x,y,kwh,load,ice}=w.rovers[0]
 return {sec:w.t,x,y,packKWh:kwh??null,load,ice:ice||0,feed:w.feed,baseKWh:w.store,usedKWh:w.kwh}
}
function firstLoad(w,seconds){
 const r=w.rovers[0]
 let minimum=r.kwh??null
 const until=done=>wait(w,seconds-w.t,()=>{
  if(r.kwh!=null)minimum=Math.min(minimum,r.kwh)
  return done()
 })
 order(w,'operate',[0,'cut'])
 until(()=>r.load===ROVER.cap&&!r.operation&&!r.lift&&!r.w&&!r.v)
 const result={minimum,full:w.t<seconds?w.t:null}
 if(result.full){
  order(w,'operate',[0,'unload'])
  until(()=>w.raw>199.999&&!r.tipping)
  if(w.t<seconds){
   result.unload=w.t
   order(w,'configure',['sieve',1,'all'],null)
   until(()=>false)
  }
 }
 assert.equal(w.t,seconds)
 return {...result,minimum,...reading(w)}
}

const folder=process.env.PASS31_DIR||'logs/range36/pass'
if(process.argv.includes('--ice')){
 // The standard preset sends each ground-control command after the
 // light-time delay. Wait for reception before testing for arrival.
 for(const preset of ['intro','standard'])for(const battery of [false,true]){
  const w=start(preset,battery),r=w.rovers[0],site=ICE_BASIN
  drive(w,site)
  wait(w,6000,()=>!r.goal&&!w.uplink?.length||r.stalled)
  assert.ok(!r.stalled&&!r.goal&&Math.hypot(site.x-r.x,site.y-r.y)<.08)
  const arrival=w.t
  order(w,'operate',[0,'cut'])
  wait(w,12000,()=>!w.uplink?.length&&!r.operation&&!r.lift&&!r.w&&!r.v)
  const found=reading(w)
  log('sample',{preset,battery,arrival,found})
  assert.equal(r.load,ROVER.cap)
  assert.ok(r.ice>0)
  order(w,'operate',[0,'unload'])
  wait(w,12000,()=>!r.load&&!r.tipping||r.stalled)
  const home=reading(w)
  log('returned',{home,hopper:w.raw,ice:w.ice,stalled:r.stalled})
  assert.ok(docked(r)&&Math.abs(w.raw+w.ice-found.load)<1e-6&&Math.abs(w.ice-found.ice)<1e-6)
  if(battery){
   wait(w,12000,()=>r.kwh===PACK)
   log('recharged',reading(w))
   assert.equal(r.kwh,PACK)
  }
 }
}else if(process.argv.includes('--tower')){
 // An independent branch. Use the metal plant and existing inventory
 // of the through run at the point before its first solar tower.
 const w=restorePower(JSON.parse(readFileSync(folder+'/intro/towerParts.json','utf8')))
 const [a,,b]=w.rovers
 const {x,y}=regionPlaces(w,en=>en).find(p=>p.icon==='sun')
 const site={x,y,height:1,extra:5}
 drive(w,{x:-7,y:-2.5})
 wait(w,600,()=>!a.goal&&!b.load&&!b.goal&&!b.waitDock&&!b.installing)
 assert.ok(!a.goal&&!b.load&&!b.goal&&!b.waitDock&&!b.installing)
 order(w,'target',[2,'point',null,{x:-5,y:-6}],2)
 wait(w,600,()=>!b.goal)
 assert.ok(!b.stalled&&!b.goal)
 for(const id of ['deep','cable','cable']){
  order(w,'metal',[id],null)
  wait(w,500000,()=>!w.metal.job)
  assert.equal(w.metal.last,id)
 }
 const q=towerQuote(w,site,plan)
 log('proposal',{t:w.t,site,quote:q})
 assert.equal(q.err,'')
 order(w,'tower',[site])
 wait(w,5000,()=>!a.service||a.stalled)
 const t=w.winter.towers.at(-1)
 log('installation',{t:w.t,phase:t.phase,length:t.length,pv:rates(w).pv[t.id],returned:docked(a)})
 assert.ok(!a.service&&!a.stalled&&t.ready&&docked(a)&&t.length<=q.metres)
 for(let h=0;h<24*30&&!rates(w).pv[t.id].net;h++)wait(w,3600)
 log('sunlight',{t:w.t,pv:rates(w).pv[t.id]})
 assert.ok(rates(w).pv[t.id].net>0)
}else if(!process.argv.includes('--freight')){
 for(const preset of ['intro','standard','realistic']){
  for(const battery of preset==='realistic'?[true]:[false,true]){
   const w=start(preset,battery),v=start(preset,battery)
   log('dig',{preset,battery,...firstLoad(w,1800)})
   drive(v,{x:0,y:-12500})
   wait(v,1800)
   assert.equal(v.t,1800)
   assert.ok(v.rovers[0].y<-100)
   log('drive',{preset,battery,...reading(v)})
  }
 }
 const places=regionPlaces(start(),en=>en)
 for(const p of places.filter(p=>['ice','sun','pin'].includes(p.icon))){
  const w=start(),r=w.rovers[0],{x,y,name}=p
  const obs=groundObservation(w,p,true)
  const build=kind=>townQuote(w,{kind,x,y}).err
  const base=build('base'),bore=build('probe')
  const road=lineQuote(w,'road',[{x,y},{x:x+2,y}]).err
  const tower={x,y,height:1,extra:6}
  const quote=towerQuote(w,tower,plan)
  const year=p.icon==='sun'?towerYear(w,tower):undefined
  drive(w,p)
  wait(w,1200,()=>!r.goal||r.stalled)
  assert.ok(!r.goal&&!r.stalled&&Math.hypot(x-r.x,y-r.y)<.08,name)
  const arrival=w.t
  order(w,'operate',[0,'cut'])
  wait(w,60,()=>r.load>=25)
  log('place',{name,x,y,obs,base,road,bore,quote,year,arrival,cut:reading(w)})
  if(p.icon==='ice')assert.ok(r.ice>0)
 }
 const w=start(),site={kind:'base',x:0,y:200}
 firstLoad(w,1800)
 const q=townQuote(w,site)
 assert.equal(q.err,'')
 order(w,'town',[site],null)
 let carried=0
 wait(w,12000,()=>{
  carried=Math.max(carried,w.rovers[0].load)
  return !w.lineWork||w.rovers[0].stalled
 })
 log('build',{site,materials:q.parts,builder:q.who,builderKg:q.builderKg,carried,returned:docked(w.rovers[0]),phase:w.lineWork?.phase,...reading(w)})
 assert.ok(!w.lineWork&&docked(w.rovers[0])&&carried===q.kg+q.builderKg)
 assert.ok(w.buildings.some(b=>!b.broken&&b.kind===site.kind&&b.x===site.x&&b.y===site.y))
}else{
 const load=name=>restorePower(JSON.parse(readFileSync(folder+'/intro-battery/'+name+'.json','utf8')))
 const stuck=load('blocked')
 assert.equal(stuck.rovers[2].kwh,0)
 log('stopped',{day:stuck.t/86400,paid:Object.keys(stuck.accounts.paid).length,freight:stuck.rovers[2].load})
 for(const move of [false,true]){
  const w=load('parts'),a=w.rovers[0],b=w.rovers[2],start=w.t
  assert.ok(docked(a)&&b.waitDock&&b.kwh>0)
  const initial=b.kwh
  if(move)drive(w,{x:-7,y:-2.5})
  wait(w,86400,()=>!b.kwh||(!b.load&&!b.installing&&!b.recharging&&docked(b)))
  log('freight',{move,initial,elapsed:w.t-start,x:b.x,y:b.y,kwh:b.kwh,load:b.load,waiting:!!b.waitDock})
  assert.ok(move?b.kwh>0&&!b.load&&docked(b):!b.kwh&&b.load&&b.waitDock)
 }
}
