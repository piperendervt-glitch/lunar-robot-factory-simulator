import {E_SINTER,E_ASSEMBLE} from './physics.mjs'
import {motor,controllers,amplifier,positionCommand} from './drives.mjs'
import {bill,gearIds,componentMass,machineNames,rackIds,role} from './machines.mjs'
import {PACK,EFF} from './realism.mjs'
import {steelRecipes,steelQuote,fitCores} from './steel.mjs'
import {elementRecipes,elementQuote,acceptElement,elementStand,fitElement} from './elements.mjs'
import {switchRecipes,switchQuote,acceptSwitch} from './switchboard.mjs'

const job=(en,ja,input,steps,output,tools=[])=>({en,ja,input,steps,output,machines:['mre','lathe',...tools]})
const op=(stage,kw,J,heat=0)=>({stage,kw,J,heat,chemical:0})
const cut=kg=>op('cut',1.5,kg*.45e6)
const assemble=kg=>op('mount',1,kg*E_ASSEMBLE)
const fire=kg=>op('sinter',2,kg*E_SINTER,.66)
const run=(stage,W,s)=>op(stage,W/1000,W*s)

function engine(slide){
 const m=motor(slide?'slide':'earth')
 return job(slide?'SR motor · plain':'SR motor · rolling',slide?'リラクタンス機・滑り軸受':'リラクタンス機・転がり軸受',
  {laminations:1,winding:1,...(slide?{titanium:.4,lubricant:1}:{bearing:1})},
  [assemble(m.kg),run('spin',m.input,60)])
}
function gears(i){
 const add=[{},{titanium:.5},{finishKit:1},{lubricant:1}][i]
 const iron=[4.4,3.9,4.3,4.3][i]
 return job('Gears · '+['bare Fe','Fe / Ti','passivated','solid film'][i],
  '減速機・'+['無処理の鉄同士','鉄とチタン','表面処理','固体潤滑'][i],
  {iron,mold:1,...add},[op('cast',2,iron*.35e6,.5),cut(4.4),assemble(1)],
  {[gearIds[i]]:1,spent:2,chips:.4})
}
const tube=amplifier()
function rack(type){
 const a=controllers[type],standard=type==='standard',c=type==='C'
 const id=rackIds[type]
 // The qualified coupon is the first single tube on the standard rack.
 // Low-power layouts use different cathodes. Their coupon stays on the stand.
 const coupon=standard?componentMass.triode:0
 const plate=standard?5:2,aluminium=standard?2:1,titanium=standard?1:.5,insulators=standard?6:3
 const feed=a.kg+a.rejectKg-coupon-plate-aluminium-titanium-insulators-a.coatingKg
 const input={plate,aluminium,titanium,insulators,feed,...(standard?{triode:1}:{}),...(c?{cathode:1}:{})}
 const output={[id]:1,residue:a.rejectKg+(c?.01-a.coatingKg:0)}
 return {...job('Open triode rack · '+type,'開放三極管制御架・'+(standard?'標準':type),input,
  [fire(feed),cut(plate+titanium),assemble(a.kg),{...op('warm',a.warmJ/a.warmup/1000,a.warmJ),stand:a.peak/1000},
   {...run('control',a.input+motor().input,120),stand:a.input/1000}],output,['glassworks','extruder']),rack:type}
}
export const driveRecipes={
 ...steelRecipes,...elementRecipes,...switchRecipes,
 winding:job('Al winding · glass / ceramic','アルミ巻線・繊維と焼結絶縁',{aluminium:1,fiber:.5,feed:.5},
  [fire(.5),op('extrude',3,1e6,.6),op('wind',1,1.6e6)],undefined,['extruder']),
 motor:engine(false),motorSlide:engine(true),
 ...Object.fromEntries(gearIds.map((id,i)=>[id,gears(i)])),
 hardware:job('Links, screws & springs','リンク・ねじ・ばね',{rod:2.2},[cut(2.2)],{hardware:1,chips:.2}),
 insulators:job('Cut glass insulators','ガラス碍子材の切出し',{darkGlass:1},[cut(15)],{insulators:15}),
 triode:job('Open triode · gain test','開放三極管・増幅試験',
  {titanium:.0005,plate:.001,insulators:.001,feed:componentMass.triode-.0025},
  [fire(componentMass.triode-.0025),cut(.01),assemble(.05),run('amplify',tube.input,60)]),
 ...Object.fromEntries(Object.entries(rackIds).map(([k,id])=>[id,rack(k)])),
 ...Object.fromEntries(Object.entries(machineNames).map(([id,names])=>[id,{
  ...job(...names,{},[]),machine:true
 }]))
}

export function driveQuote(w,id,r){
 const m=w.metal,stock=m.stock
 if(r.switchboard)return switchQuote(w,id)
 if(r.element)return elementQuote(w,id)
 if(r.steel)return steelQuote(m,id)
 if(id==='motor'||id==='motorSlide'){
  const blank=m.steelLots?.laminations?.[0]??null
  const power=motor(id==='motorSlide'?'slide':'earth',1,blank).input
  return {blank,steps:[r.steps[0],run('spin',power,60)]}
 }
 if(r.rack){
  const motorId=stock.motor?'motor':stock.motorSlide?'motorSlide':null
  const err=stock[id]?'slots':!motorId||!m.amplified?'metal':''
  const power=motor(motorId==='motorSlide'?'slide':'earth',1,m.steelLots?.[motorId]?.[0]).input
  const a=controllers[r.rack]
  const steps=r.steps.map(s=>s.stage==='control'?{...run('control',a.input+power,120),stand:s.stand}:s)
  return {err,motorId,steps}
 }
 if(id==='winding')return {err:w.cells?.some(c=>role(c.k)==='coil')?'':'missing'}
 if(!r.machine)return {}
 const machine=bill(id,m.design),{input,mass}=machine
 const part=input.motor?'motor':'motorSlide'
 fitCores(machine,(m.steelLots?.[part]||[]).slice(0,input[part]))
 fitElement(machine,m)
 if(machine.relay)machine.relay.serial=w.seed^Math.round(w.t*30)
 const steps=[fire(input.feed),assemble(mass)]
 let err=''
 if(id==='lRover'){
  if(!w.free)err='lock'
  else if(w.assembly||w.progress||m.ready)err='busy'
  else if(w.rovers.length+(w.order?.items.rover||0)+w.landers.reduce((n,l)=>n+(l.items.rover||0),0)>=9)err='slots'
  if(w.realism.battery)steps.push({...op('service',.5,PACK*3.6e6/EFF),charge:EFF})
 }
 if(id==='lBuilder'){
  if(!w.equipment.rails)err='missing'
  else if(w.jobs.length||w.maintenance?.active||w.pilot?.kind==='builder')err='busy'
  else if(m.ready||w.ryuguHold!==true&&[0,1].every(i=>m.builders[i]?.wear<1)||w.lost.length||w.order?.items.builder||w.landers.some(l=>l.items.builder)||
   w.unpacked.builder||w.rovers.some(r=>r.freight?.builder))err='slots'
 }
 return {machine,input,steps,err:machine.invalid?'invalid':err}
}

export function acceptDrive(m,j){
 if(driveRecipes[j.id].switchboard)return acceptSwitch(m,j)
 if(driveRecipes[j.id].element)return acceptElement(m,j)
 if(j.id==='motor'||j.id==='motorSlide')m.spun=true
 if(j.id==='triode')m.amplified=tube.gain>1
 if(j.motorId&&j.commands>0&&j.turns>0)m.controlled=true
 if(!j.machine)return
 const machine=j.machine
 m.proven={...m.proven,[j.id]:machine.local}
 if(j.id==='lRover'||j.id==='lBuilder')m.ready=machine
 else{
  m.returns={...m.returns,[j.id]:[...(m.returns?.[j.id]||[]),{machine}]}
 }
}
// Execute the photographed four-bit sequence on a braked dynamometer.
// Each input sample is a signed 1/8-turn position error, not a route plan.
export function testStand(j){
 if(driveRecipes[j.id].element)return elementStand(j)
 const a=controllers[driveRecipes[j.id].rack]
 j.commands=Math.floor(j.p*120*a.hz)
 const signal=positionCommand(2)
 j.turns=j.commands*signal/(8*a.hz)
}
