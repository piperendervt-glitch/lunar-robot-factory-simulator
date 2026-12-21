// One set of electrical equations for production, qualification and the
// separate experiment notebook. This module has no dependency on the UI,
// a world singleton, the machine catalogue or an experimental override.
import {E_ASSEMBLE,E_SINTER,clamp} from './physics.mjs'
import {controllers,amplifier,motor,positionCommand} from './drives.mjs'
import {coreCommand,corePulse,lvdt,resolver,relayPulse,relaySpec,magAmp} from './element-physics.mjs'
import {elementVitamins} from './element-vitamins.mjs'
export {coreCommand,corePulse,lvdt,resolver,relayPulse,relaySpec,magAmp,pickup} from './element-physics.mjs'

export const elementOptions={
 sensor:['earth','lvdtChip','lvdtTube','lvdtMag'],
 contact:['none','relayFe','relayEarth']
}
export const coreIds={core:'rackCore',coreTube:'rackCoreTube',coreFe:'rackCoreFe',coreFeTube:'rackCoreFeTube'}
const tubes=amplifier(),chip=controllers.chip
const kg={...Object.fromEntries(Object.entries(elementVitamins).map(([k,v])=>[k,v[0]])),
 chip:chip.kg,driver:1,motor:6.5,sensor:.5}
const mass=parts=>Object.entries(parts).reduce((s,[k,n])=>s+(kg[k]??1)*n,0)
const step=(stage,kw,J,heat=0)=>({stage,kw,J,heat,chemical:0})
const trial=(stage,W,seconds)=>({...step(stage,W/1000,W*seconds),stand:W/1000})
const countRejects=n=>Math.ceil(n/.3901)-n
function circuit(n,auxiliary){
 const heater=tubes.heater*n,input=auxiliary+tubes.input*n
 const warmup=n?20:0,peak=n?heater*1.5/.9:input
 return {elements:n,units:n,heater,input,warmup,peak,warmJ:warmup*peak,
  hours:n?tubes.hours/n:chip.hours,dose:n?controllers.standard.dose:chip.dose,
  trials:n+countRejects(n),rejectKg:countRejects(n)*.004529966826}
}
export const pickups={
 lvdtChip:circuit(0,chip.input+.25),
 lvdtTube:circuit(16,.25),
 lvdtMag:circuit(0,chip.input+.25+1.5)
}
const parts={
 lvdtChip:{rod:.2,aluminium:.08,fiber:.04,feed:.08,chip:1},
 lvdtTube:{rod:.2,aluminium:.18,fiber:.04,plate:.6,titanium:.08,insulators:1,feed:.8},
 lvdtMag:{rod:.4,aluminium:.12,fiber:.08,feed:.15,chip:1},
 relayFe:{rod:.06,aluminium:.02,fiber:.01,feed:.02},
 relayEarth:{rod:.05,aluminium:.02,fiber:.01,feed:.02,contactKit:1},
 inverter:{inverterKit:1,rod:5,aluminium:2,fiber:.5,feed:.5},
 rotary:{motor:2,driver:2,rod:5,aluminium:2,fiber:.5,feed:.5}
}
const names={
 lvdtChip:['LVDT + resolver · chip','差動変圧器＋角度検出・地球基板'],
 lvdtTube:['LVDT + resolver · triodes','差動変圧器＋角度検出・三極管'],
 lvdtMag:['LVDT + resolver · magnetic gain','差動変圧器＋角度検出・磁気増幅'],
 relayFe:['Latching relay · Fe contacts','保持型継電器・月で作った鉄接点'],
 relayEarth:['Latching relay · imported contacts','保持型継電器・地球製接点'],
 inverter:['Saturable reactor · inverter','磁気増幅器・地球製インバータ'],
 rotary:['Saturable reactor · motor-generator','磁気増幅器・月で作った回転変流機']
}

// Two polarities per bit. A single open triode cannot drive 44 mA.
// Six banks of 56 output tubes plus 48 for clock, guard, sensing and hold.
const corePower=(pulse,hz,tube)=>6*hz*(tube?100*.044*pulse.seconds:pulse.joules)/.9
function coreCard(local,tube){
 const material=local?{coreStrip:.024}:{ferrite:1}
 const input=tube?{plate:4,titanium:.8,aluminium:2,insulators:5,fiber:.15,feed:10.05,...material}:
  {chip:1,plate:.15,aluminium:.08,fiber:.04,feed:.18,...material}
 const pulse=corePulse({ferrite:!local}),hz=pulse.grade==='integral'?5:10
 const electronics=circuit(tube?384:0,tube?2:chip.input)
 const watts=electronics.input+corePower(pulse,hz,tube)
 return {...electronics,aux:electronics.input,input:watts,peak:tube?electronics.peak:watts,
  local,tube,hz,kg:mass(input),parts:input,fittedKg:(local?0:kg.ferrite)+(tube?0:kg.chip)}
}
export const coreControllers={
 core:coreCard(false,false),coreTube:coreCard(false,true),
 coreFe:coreCard(true,false),coreFeTube:coreCard(true,true),
 direct:{kg:0,input:0,heater:0,warmup:0,warmJ:0,peak:0,hz:400,hours:1e12,dose:1e12}
}
for(const [key,id] of Object.entries(coreIds)){
 const {parts:input,local,tube}=coreControllers[key]
 parts[id]=input
 names[id]=['3-bit '+(local?'Fe–Si':'ferrite')+' · '+(tube?'triodes':'chip'),
  '磁気コア架・'+(local?'月で製造 Fe–Si':'フェライト')+'＋'+(tube?'三極管':'地球基板')]
}
export const elementMass=Object.fromEntries(Object.entries(parts).map(([key,p])=>[key,mass(p)]))
const imported=p=>Object.fromEntries(Object.entries(p).filter(([k])=>kg[k]&&k!=='motor'))
export const elementEarth=Object.fromEntries(Object.entries(parts).map(([key,p])=>
 [key,mass(imported(p))+(p.motor||0)*.5]))

function cardAt(control,sample){
 const c=coreControllers[control]
 if(!sample||!coreIds[control])return c
 const hz=sample.grade==='integral'?5:10
 return {...c,hz,input:c.aux+corePower(sample,hz,c.tube)}
}
const sensorFor=d=>d.sensor??(d.control==='direct'?'lvdtChip':'earth')
// Consumed assemblies are identified by stock key. The mass rows split
// them back into locally manufactured parts and imported internals.
export function elementBill(design,n=1,sample){
 const {control,contact='none'}=design,sensor=sensorFor(design)
 const input={[sensor==='earth'?'sensor':sensor]:n}
 if(contact!=='none')input[contact]=1
 if(coreIds[control])input[coreIds[control]]=1
 const rows=[]
 for(const [key,count] of Object.entries(input)){
  if(key==='sensor'){rows.push({key,kg:count*kg.sensor,local:false});continue}
  rows.push({key,kg:(elementMass[key]-elementEarth[key])*count,local:true})
  for(const [k,q] of Object.entries(imported(parts[key])))
   rows.push({key:k,kg:kg[k]*q*count,local:false})
 }
 const p=pickups[sensor],c=cardAt(control,sample)
 return {input,rows,watts:(p?.input||0)*n+(c?.input||0),
  warmJ:(p?.warmJ||0)*n+(c?.warmJ||0),heater:(p?.heater||0)*n+(c?.heater||0),
  hours:Math.min((p?.hours??1e12)/n,c?.hours??1e12),dose:Math.min(p?.dose??1e12,c?.dose??1e12)}
}

// Same 120 s braked test, input +2, output +4, eight command units per
// turn as in drive-shop. Bench substitutions only affect this call.
export function alignment(control='core',{sensor,relay,amp,core,error=2,seconds=120}={}){
 const memory=!!coreIds[control]
 const pulse=memory?corePulse({ferrite:!coreControllers[control].local,...core}):null
 const card=cardAt(control,pulse)??controllers[control],hz=card.hz
 const reading=sensor?lvdt(error,sensor):{mm:error,linear:true,error:0}
 const code=Math.round(reading.mm)
 const result=memory?coreCommand(code,undefined,pulse.grade):
  {ok:true,output:control==='direct'?reading.mm*2:positionCommand(code)}
 const set=relay&&relayPulse(relay),reset=relay&&relayPulse({...relay,reset:true})
 const delay=set?.seconds||0
 const ok=reading.linear&&result.ok&&(!relay||relay.volts<=5&&relay.resetVolts<=5)
 // Recover exact command boundaries after the kW → J → progress round trip.
 const commands=ok?Math.floor(Math.max(0,seconds-delay)*hz+1e-9):0
 const drive=amp&&magAmp(motor().input,amp)
 const output=commands?result.output:0
 const turns=commands*output/(8*hz)*(drive?.ratio??1)
 const watts=card.input+(set?(set.joules+reset.joules)/120:0)
 return {commands,turns,output,ok,hz,watts,delay,loss:drive?.loss||0,error:reading.error,
  bits:result.bits??null,grade:pulse?.grade??null}
}

const controls=Object.fromEntries(Object.entries(coreIds).map(([control,id])=>[id,control]))
function process(id,p){
 const [en,ja]=names[id],c=pickups[id]||coreControllers[controls[id]]
 const waste=c?.rejectKg||0,input={...p}
 // Replicate the standard tube trial yield. Feed all rejected packages
 // separately to the returns bin, including their metals and insulators.
 if(waste){
  input.titanium+=waste*.1
  input.plate+=waste*.25
  input.insulators+=waste*.25
  input.feed+=waste*.4
 }
 const output={[id]:1,...waste?{residue:waste}:{}}
 const steps=[
  step('sinter',2,input.feed*E_SINTER,.66),
  step('cut',1.5,((input.plate||0)+(input.rod||0)+(input.titanium||0))*.45e6),
  step('extrude',3,input.aluminium*1e6,.6),
  step('wind',1,input.aluminium*1.6e6),
  step('mount',1,(elementMass[id]+waste)*E_ASSEMBLE)
 ]
 if(c?.warmJ)steps.push(trial('warm',c.peak,c.warmup))
 if(pickups[id])steps.push(trial('service',c.input,60))
 return {en,ja,input,output,machines:['mre','lathe','extruder','glassworks'],steps,element:true}
}
export const elementRecipes=Object.fromEntries(Object.entries(parts).map(([k,p])=>[k,process(k,p)]))
export function elementQuote(w,id){
 const m=w.metal,{stock}=m,r=elementRecipes[id],control=controls[id]
 const c=coreControllers[control]||pickups[id]
 let err=w.cells?.some(c=>(w.independent||!c.factory)&&(c.k==='coil'||c.k==='lCoil'))?'':'missing'
 if(c?.heater&&!m.amplified)err||='metal'
 if(pickups[id]){
  const serial=(m.pickupCount||0)+1
  const seed=Math.imul((w.seed??0)^serial,0x9e3779b1)
  const iron=((seed>>>0)+.5)/2147483648-1
  return {err,iron,serial}
 }
 if(id==='rotary'){
  const [shaft,generator]=[0,1].map(i=>motor('earth',1,m.steelLots?.motor?.[i]))
  const efficiency=shaft.efficiency*generator.efficiency
  const limit=Math.min(350,.94*(Math.min(shaft.output,generator.output)*generator.efficiency-.2))
  return {err,pair:{efficiency,limit}}
 }
 if(!control)return {err}
 const sample=c.local?m.steelTest:null
 if(c.local&&(!sample||sample.grade==='fail'))err||='impure'
 const motorId=stock.motor?'motor':stock.motorSlide?'motorSlide':null
 if(!motorId)err||='metal'
 if(stock[id])err||='slots'
 const point=motor(motorId==='motorSlide'?'slide':'earth',1,m.steelLots?.[motorId]?.[0])
 const card=cardAt(control,sample),power=point.input+card.input
 const steps=[...r.steps,{...trial('control',power,120),stand:card.input/1000}]
 return {err,motorId,sample,steps}
}

// Fit is used for a preview too. The FIFO only advances after a successful
// stock reservation. Two independent axes retain separate serial numbers.
export function fitElement(machine,m){
 const key=sensorFor(machine.design),control=machine.design.control
 if(pickups[key])replaceElement(machine,key,(m.pickups?.[key]||[]).slice(0,machine.input[key]))
 const sample=m.coreRacks?.[control]?.[0]
 if(sample)replaceElement(machine,coreIds[control],[sample])
 return machine
}
function itemBin(key){
 if(pickups[key])return ['pickups',key]
 if(controls[key])return ['coreRacks',controls[key]]
}
export function takeElement(m,key,count){
 const bin=itemBin(key)
 if(!bin)return null
 const [group,name]=bin,items=m[group]?.[name]||[]
 m[group]={...m[group],[name]:items.slice(count)}
 return items.slice(0,count)
}
export function returnElement(m,key,items){
 const [group,name]=itemBin(key)
 m[group]={...m[group],[name]:[...items,...m[group]?.[name]||[]]}
}
export function replaceElement(machine,key,items){
 if(pickups[key]){
  machine.pickups=items
  machine.iron=items[0]?.iron??0
 }else if(controls[key]&&items.length){
  const control=controls[key]
  machine.watts+=cardAt(control,items[0]).input-cardAt(control,machine.core).input
  machine.core=items[0]
 }
}
export function reserveElements(m,j){
 for(const [key,n] of Object.entries(j.input))takeElement(m,key,n)
 if(j.input.rotary)m.rotaryPairs=(m.rotaryPairs||[]).slice(j.input.rotary)
}
export function elementStand(j){
 const a=alignment(controls[j.id],{core:j.sample,seconds:j.p*120})
 j.commands=a.commands
 j.turns=a.turns
 j.bits=a.bits
 j.signal=a.output
}
export function acceptElement(m,j){
 const id=j.id,control=controls[id]
 if(id==='rotary')m.rotaryPairs=[...(m.rotaryPairs||[]),j.pair]
 if(pickups[id]){
  const {iron,serial}=j,sample={iron,serial}
  m.pickupCount=serial
  m.pickups={...m.pickups,[id]:[...(m.pickups?.[id]||[]),sample]}
  const linear=lvdt(4,sample),rotary=resolver(Math.PI/4,sample)
  m.pickupTest=m.elementTest={id,serial,...linear,rotary}
  if(linear.linear&&linear.volts>0&&rotary.sin>0&&rotary.cos>0)m.sensed=true
 }
 if(control){
  const result=alignment(control,{core:j.sample})
  m.elementTest={id,...result}
  if(j.motorId&&j.commands>0&&j.signal===4&&j.turns===60&&result.ok)m.coreAligned=true
  if(j.sample)m.coreRacks={...m.coreRacks,[control]:[...(m.coreRacks?.[control]||[]),j.sample]}
 }
}
