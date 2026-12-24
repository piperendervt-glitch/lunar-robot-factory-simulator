// Prebuilt test stand. NOT a campaign from the first delivery.
// All transfer, processing and flight times below use the normal solver.
import assert from 'node:assert/strict'
import {mkdirSync,writeFileSync} from 'node:fs'
import {init,advanceTicks,command,restorePower,ground} from '../src/sim.mjs'
import {simulate} from '../src/sim-batch.mjs'
import {bill} from '../src/machines.mjs'
import {hydroPlan} from '../src/port-physics.mjs'
import {pilot,segmentBill} from '../src/driver-work.mjs'
import {driverSurvey} from '../src/driver-physics.mjs'
import {jumps,nearby,deposit} from '../src/ryugu-world.mjs'
import {DAY} from '../src/ryugu-orbit.mjs'
import {launchQuote} from '../src/ryugu.mjs'
import {initEarth} from '../src/earth.mjs'

export const plan={day:19,days:386,route:'lander',g:90,brace:true,gear:true,mirror:true,reserve:35}
export const back={day:1032,days:440}
// Commissioning rigs. "true" retains the unsafe bearing of request 39.
// "rated" and "compact" include surveyed earthworks and anchors.
const profiles={
 rated:{x:12,y:-18,az:28,pitch:1,follow:true,rc:9000,levelAt:3800,fillHeight:100,supports:5},
 compact:{x:12,y:-18,az:20,pitch:-5,follow:true,rc:9000,levelAt:0,fillHeight:20,supports:17,
  length:1400,bucket:95,banks:30}
}
export function fixture(preset='intro',rail=false){
 const w=init({tier:'heavy',realism:{preset},items:{reactor:1,battery:1,rover:1,...rail?{builder:1,rails:1}:{},cable:1,earthCooler:1,
  surveyPack:1,rockClaw:1,samplePod:1,processor:1,launchBrace:rail==='compact'?4:1}})
 if(w.realism.remote)w.fission={x:-300,y:-400,length:510,volt:2000,shield:0,ready:true,running:true,
  line:[{x:-2.7,y:-2.38,length:0},{x:-300,y:-400,length:510}],modules:8}
 w.port.cryo={hydrogen:40,oxygen:320,kwh:0,coldKwh:0,heat:0,ventH:0,ventO:0,made:360,shadow:false,on:false}
 if(!rail){
  const site={x:-4,y:-15,tier:'small',hydro:true}
  w.landers.push({...site,items:{},left:0})
  const {oxygen,hydrogen}=hydroPlan(0,w.economy)
  w.port.own={...site,ready:true,oxygen,hydrogen,required:oxygen}
 }else{
  const d=w.driver={...pilot,az:45,length:4200,banks:8,bucket:25,storage:'capacitor',...profiles[rail],
   local:0,energy:0,loss:0,heat:0,hot:0,shots:0,shipments:[],cargo:{},customers:{},received:0,lost:0,fees:0,casks:[]}
  d.z0=ground(d.x,d.y,w)
  const q=driverSurvey(w,d,d.length)
  assert.ok(q.ok)
  d.sections=q.segments.map((s,i)=>({...segmentBill(s,d,i===0),commissioned:0}))
 }
 w.ryuguRobot=bill('lBuilder')
 Object.assign(w.metal.stock,{pv:1,reflector:1,lBuilder:1})
 initEarth(w)
 return w
}
export function runCampaign(preset,route='lander',batches=1){
 const dir=(process.env.RYUGU_LOG||'logs/ryugu40')+'/',shots=preset==='intro'&&route==='lander'&&batches===1
 mkdirSync(dir,{recursive:true})
 let w=fixture(preset,route==='driver'?'rated':false)
 const begin=performance.now(),funds=w.credits
 const save=name=>{if(shots)writeFileSync(dir+name+'.json',JSON.stringify(w))}
 const log=(...args)=>console.log(preset,(w.t/DAY).toFixed(6),((performance.now()-begin)/1000).toFixed(1)+'s',...args)
 const wait=(seconds,test)=>advanceTicks(w,Math.round(seconds*30),undefined,test)
 const go=t=>wait(t-w.t)
 const cmd=(...args)=>assert.equal(command(w,'ryugu',args),'')
 const phase=()=>w.ryuguReport?.mission.surface?.phase
 const at=(p,n=DAY)=>{
  wait(n,()=>phase()===p&&!w.ryuguReport.pending||w.ryugu?.phase==='lost')
  log(p,phase(),w.ryugu?.phase,w.ryugu?.failure,w.ryuguReport?.mission.reject,w.credits)
  assert.equal(phase(),p)
 }
 const o={...plan,route}
 const q=launchQuote(w,o)
 log('quote',q.err,q.mass,q.fuel,q.upper?.fee)
 assert.equal(q.err,'')
 save('plan')
 cmd('launch',o)
 wait(DAY,()=>!!w.ryugu)
 assert.ok(w.ryugu,JSON.stringify(w.history.slice(-3)))
 go(q.start+5)
 log('lift',w.ryugu.lift,w.port.work?.phase,w.driver?.shot?.phase,w.ryugu.failure,w.ryugu.warm)
 go(q.out.start+1200)
 log('out',w.ryugu.phase,w.credits)
 assert.equal(w.ryugu.phase,'out')
 save('launch')
 go(q.out.end-1)
 save('approach')
 at('hover')
 save('hover')
 go(q.out.end+15400)
 const send=(...orders)=>cmd('plan',{orders})
 const robot=()=>w.ryuguReport.mission.surface
 send({action:'touch',speed:.02});at('descent');wait(780);save('touch')
 at('landed');save('landed')
 const grip=()=>{
  const b=nearby(robot())[0]
  log('rock',b?.id,'lat/lon',robot().lat,robot().lon,deposit(robot()))
  send({action:'grip',id:b.id});at('fixed')
 }
 grip();save('fixed')
 for(let i=0;i<batches;i++){
  if(i===2){
   send({action:'release'});at('landed')
   const [arc]=jumps(robot(),{lat:0,lon:1.65},w.t,{mass:robot().mass})
   log('jump',arc.seconds,arc.miss)
   send({action:'hop',...arc.velocity});at('hop');at('landed');grip()
  }
  send({action:'open'},{action:'mine',kg:20});at('mine');wait(60);save('mine');at('fixed')
  send({action:'seal'},{action:'heat',temperature:900,seconds:172800,watts:0});at('heat');wait(3600);save('heat');at('fixed',2*DAY)
 }
 save('water')
 const s=w.ryugu.surface
 log('yield',s.cargo,s.water,s.carbon,s.nitrogen,s.sulfur)
 const b={...back}
 cmd('return',b)
 wait(DAY,()=>!!w.ryuguReport.mission.back||w.ryuguReport.mission.reject)
 log('booked',w.ryuguReport.mission.back?.start,w.ryuguReport.mission.reject)
 if(!w.ryugu.back){
  assert.equal(w.ryuguReport.mission.reject,'lox')
  writeFileSync(dir+preset+'-'+route+'-'+batches+'-rejected.json',JSON.stringify({preset,route,batches,day:w.t/DAY,
   mass:q.mass,fuel:q.fuel,upper:q.upper,initial:funds,credits:w.credits,s,reject:w.ryuguReport.mission.reject},null,2))
  cmd('return',{...b,kg:2.7})
  wait(DAY,()=>!!w.ryuguReport.mission.back)
  assert.ok(w.ryugu.back)
 }
 const fresh=shots?structuredClone(w):null
 w=restorePower(JSON.parse(JSON.stringify(w)))
 go(b.day*DAY+3600)
 if(fresh){
  // Same 626+ days without a save, through actual fast-forward batches.
  while(fresh.t<w.t){
   const ticks=Math.min(86400*30*91,Math.round((w.t-fresh.t)*30))
   const result=simulate(fresh,{ticks,speed:1000000,steer:[0,0],expedition:true})
   assert.ok(result.used||result.reason)
  }
  for(const k of ['ryugu','ryuguLog','ryuguReport','credits','store','temp','sun','accounts'])
   assert.deepEqual(JSON.parse(JSON.stringify(fresh[k])),JSON.parse(JSON.stringify(w[k])),k)
  log('deterministic through year warp + reload')
 }
 const m=w.ryugu
 log('depart',m.phase,m.failure,m.surface.failure,m.surface.dose,m.surface.trackerWear,w.credits)
 assert.equal(m.phase,'back')
 save('return')
 for(const key of ['ryLaunch','ryArrival','ryGrip','ryWater','ryReturn'])assert.ok(w.accounts.paid[key],key)
 const record={preset,route,batches,launch:m.start/DAY,transfer:m.out.start/DAY,arrive:m.out.end/DAY,
  return:m.back.start/DAY,home:m.back.end/DAY,mass:m.mass,ascent:m.ascent,moonFuel:m.fuel,upper:m.upper,
  out:m.out.dv,injection:m.injection,arrival:m.out.arrival,back:m.back.dv,capture:m.back.capture,descent:m.back.descent,
  reserve:m.reserve,podFuel:m.spent,burns:m.burns,sample:m.sample,initial:funds,credits:w.credits,paid:w.accounts.paid}
 const filename=dir+preset+'-'+route+'-'+batches+'.json'
 writeFileSync(filename,JSON.stringify(record,null,2))
 go(m.back.end)
 save('home')
 log('home',m.phase,m.failure,w.ryuguLog.landings)
 record.landed=w.ryuguLog.landings
 writeFileSync(filename,JSON.stringify(record,null,2))
 assert.equal(m.phase,'home')
 assert.ok(m.podFuel<1e-9)
}
if(process.argv[1]?.endsWith('ryugu-campaign.mjs'))runCampaign(process.argv[2]||'intro',process.argv[3],Number(process.argv[4]||1))
