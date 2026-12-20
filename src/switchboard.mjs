// The dock arm bolts each unit into a pre-wired socket. Removed units
// keep their mass and wear in the dock scrap pile.
import {elementMass,elementEarth} from './elements.mjs'
import {relaySpec,magAmp} from './element-physics.mjs'

const mount=(kind,part,en,ja)=>({en,ja,switchboard:kind,part,machines:['mre'],
 input:{[part]:1},steps:[{stage:'mount',kw:.5,J:30000,heat:0,chemical:0}],output:{}})
export const switchRecipes={
 fitHeater:mount('thermostat','relayFe','Wire heater through lunar contacts','保温に接続・月で作った接点'),
 fitFe:mount('interlock','relayFe','Wire iron contacts','炉に接続・月で作った接点'),
 fitEarth:mount('interlock','relayEarth','Wire Earth contacts','炉に接続・耐凝着接点'),
 fitInverter:mount('regulator','inverter','Connect inverter','母線に接続・インバータ'),
 fitRotary:mount('regulator','rotary','Connect rotary set','母線に接続・回転変流機')
}
export function switchQuote(w,id){
 const {part,switchboard}=switchRecipes[id]
 const pair=part==='rotary'?w.metal.rotaryPairs?.[0]:null
 const old=w.metal[switchboard]
 const busy=old&&(switchboard==='regulator'?old.target!=='off':!old.failure&&(old.closed||old.pending))
 return {serial:w.seed^((w.metal.serial||0)+1),...(pair?{pair}:{}),err:busy?'busy':''}
}
export const newRelay=(part,serial)=>({part,serial,closed:false,count:0,J:0,pending:'',failure:'',armed:false})
export function acceptSwitch(m,j){
 const {part,switchboard:key}=switchRecipes[j.id],old=m[key]
 if(old)m.switchScrap=(m.switchScrap||0)+elementMass[old.part]
 m.serial=(m.serial||0)+1
 m[key]=key!=='regulator'?newRelay(part,j.serial):{part,target:'off',current:.08,...(j.pair?{pair:j.pair}:{})}
}
export const installedLocal=m=>m?.interlock||m?.regulator||m?.thermostat?[m.interlock,m.regulator,m.thermostat].reduce((n,r)=>n+(r?elementMass[r.part]-elementEarth[r.part]:0),0):0
export const lockedOpen=m=>!!(m?.relay?.failure&&!m.relay.closed)
export function driveWatts(m,watts){
 const r=m?.relay
 return r?.pending?30*relaySpec(r.part,r.serial).joules:r&&!r.closed?0:watts
}
export function relayCommand(r,key){
 if(!r)return 'missing'
 if(r.failure)return 'failed'
 if(key==='arm'||key==='disarm'){r.armed=key==='arm';return ''}
 if(!['set','reset','cycle','hold'].includes(key))return 'invalid'
 r.cycle=key==='cycle'
 r.pending=r.cycle?(r.closed?'reset':'set'):key==='hold'||(key==='set')===r.closed?'':key
 return ''
}
export function switchCommand(w,key,value){
 const m=w.metal,a=m.regulator
 if(key==='heater'){
  if(m.job?.id==='fitHeater')return 'busy'
  return ['set','reset'].includes(value)?relayCommand(m.thermostat,value):'invalid'
 }
 if(switchRecipes[m.job?.id]?.switchboard===(key==='relay'?'interlock':'regulator'))return 'busy'
 if(key==='relay')return relayCommand(m.interlock,value)
 if(!a)return 'missing'
 if(key==='target'&&['off','furnace','charge','motor'].includes(value))a.target=value
 else if(key==='current'&&Number.isFinite(value)&&value>=0&&value<=.1)a.current=value
 else return 'invalid'
 return ''
}
// A pulse only works with a full bus window. A brownout dissipates its
// delivered fraction but cannot accumulate separated pulses into a stroke.
export function pulse(r,fraction,command){
 const spec=relaySpec(r.part,r.serial)
 r.J+=spec.joules*fraction
 if(fraction<1)return false
 r.count++
 if(r.count>=spec.jamAt||r.count>=spec.life){
  r.failure=r.count>=spec.jamAt?'stuck':'worn'
  r.cycle=false;r.pending=''
  return false
 }
 r.closed=command==='set'
 r.pending=r.cycle?(r.closed?'reset':'set'):''
 return true
}
// A player-wired normally open trip contact senses an overload on the
// heater branch. No radio packet or CPU clock drives the reset winding.
export function relayLoad(m,load){
 const r=m.interlock
 if(!r)return
 return load('trip','trip',!r.failure&&r.pending?relaySpec(r.part,r.serial).joules*.03:0)
}
export function controlled(m,target,kw){
 const a=m.regulator
 if(!kw||a?.target!==target)return null
 const p=magAmp(kw*1000,{source:a.part,current:a.current,pair:a.pair})
 return {target,request:kw,kw:p.input/1000,out:p.output/1000,loss:p.loss/1000}
}
// Mean charger input at an assumed 48 V, RMS over complete 24 A phase
// pulses on the spin stand. The duty includes any grid curtailment.
export function branchAmps(p){
 if(p.target==='charge')return p.out*p.fraction*1000/48
 if(p.target==='motor')return 24*Math.sqrt(p.out*p.fraction/p.request)
 return null
}
export function switchInterval(w,s,until){
 const {coil,regulated,hot}=s.rates
 if(w.metal.thermostat?.pending){
  const branch=s.rates.loads.find(l=>l.id==='holdCoil')
  if(branch?.kw&&branch.fraction)until(1/30)
 }
 if(coil?.kw)s.coilJ=w.metal.interlock.J
 if(coil?.kw?coil.fraction===1:hot>4&&!w.metal.interlock?.pending&&w.metal.interlock?.armed&&!w.metal.interlock.failure)until(1/30)
 if(regulated){
  s.converter=w.metal.converter||{J:0,heat:0,work:0}
  if(regulated.target==='furnace'&&hot>0&&w.metal.regulator.current<.1&&!w.metal.regulated)until(1/30)
 }
}
export function switchStep(w,s,dt,end){
 const {coil,regulated,hot}=s.rates,m=w.metal
 if(end&&m.thermostat?.pending){
  const branch=s.rates.loads.find(l=>l.id==='holdCoil')
  if(branch?.kw&&branch.fraction){
   const relay=m.thermostat={...m.thermostat}
   pulse(relay,branch.fraction,relay.pending)
  }
 }
 if(regulated){
  const a=s.converter,k=1000*dt*regulated.fraction
  m.converter={J:a.J+regulated.kw*k,heat:a.heat+regulated.loss*k,work:a.work+regulated.out*k}
  if(end&&regulated.target==='furnace'&&hot>0&&m.regulator.current<.1)m.regulated=true
 }
 if(end&&!coil?.kw&&hot>4&&m.interlock?.closed&&m.interlock.armed&&!m.interlock.failure)
  m.interlock={...m.interlock,pending:'trip'}
 if(coil?.kw&&coil.fraction<1){
  m.interlock={...m.interlock,J:s.coilJ+dt*1000*coil.kw*coil.fraction}
 }else if(end&&coil?.kw){
  const r=m.interlock={...m.interlock}
  const trip=r.closed&&r.armed&&hot>4
  if(trip||r.pending){
   if(pulse(r,coil.fraction,trip?'reset':r.pending)&&trip){
    r.cycle=false;r.pending=''
    m.tripped={t:w.t,kw:hot,count:r.count}
   }
  }
 }
}
