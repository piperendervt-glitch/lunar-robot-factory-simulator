// Parts, not computed spacecraft, cross the command boundary. The Moon
// receives whole packs. Unfitted modules stay on its deck. Direct Earth
// orders buy only the fitted parts, all made on Earth.
import {townCargo} from './town-cargo.mjs'
import {componentMass} from './machines.mjs'
import {metalMass} from './metallurgy.mjs'
import {PACK_WH_KG} from './rover.mjs'
import {specs,ROVER,PLANT} from './power.mjs'

export const craftChoices={
 pack:[.6,1.2,2.4,5.42],panels:[1,2,3,4],mirrors:[0,1,2,3,4],
 bag:[9,18,36,72,144],oven:[9,18,36,72],pod:[2.5,5,10],pods:[1,2,3,4],
 radio:[.5,1,2],legs:[true,false],heater:[true,false],wheels:[false,true]
}
// Reproduce with node tests/ryugu-search41.mjs. The examples never change
// the launcher, the selected epochs, or the commands for actual field work.
export function craftDraft(example='efficient'){
 const craft={pack:.6,panels:1,mirrors:1,bag:9,oven:9,pod:2.5,pods:1,
  radio:.5,legs:true,heater:false,wheels:false,attitude:.5,cuts:4}
 let gear=true,reserve=47
 if(example==='light'||example==='wheels'){
  Object.assign(craft,{mirrors:0,legs:false,wheels:example==='wheels',cuts:1})
  gear=false;reserve=0
 }else if(example==='heavy'){
  Object.assign(craft,{bag:144,oven:36,pod:10,pods:4,cuts:15})
  reserve=750
 }
 return {craft,gear,reserve,mirror:!!craft.mirrors}
}
export function validCraft(o){
 const c=o?.craft
 return !!c&&typeof o.gear==='boolean'&&Number.isFinite(o.reserve)&&o.reserve>=0&&o.reserve<=2000&&
  Object.entries(craftChoices).every(([key,values])=>values.includes(c[key]))&&
  Number.isFinite(c.attitude)&&c.attitude>=0&&c.attitude<=100&&Number.isInteger(c.cuts)&&c.cuts>=1&&c.cuts<=128
}
// Older launch orders carry a single checkbox. New orders specify how
// many 12 kg Earth cradles share the inertial load of the mounted gear.
export function launchBraces(o){
 if(o.route!=='driver')return 0
 const n=o.braces??Number(!!o.brace)
 return Number.isSafeInteger(n)&&n>=0&&Number.isSafeInteger(30+90*n)?n:NaN
}
export function craftLoad(o){
 if(!validCraft(o))return {err:'invalid'}
 const c=o.craft,earth=o.route==='earth',braces=launchBraces(o)
 if(!Number.isFinite(braces))return {err:'invalid'}
 const {gear,reserve}=o,{panels,mirrors,radio,legs,heater,pack,bag,oven,wheels,attitude,pods}=c
 const base=wheels?'lRover':'lBuilder',pod=pods*c.pod,podDry=pod/5*townCargo.samplePod[0]
 const modules={
  avionics:3,pack:pack*1000/PACK_WH_KG,legs:3*Number(legs),heater:2*Number(heater),radio:2*radio,
  bag:2*bag/18,bin:2*bag/18,oven:4*oven/18
 }
 const survey=Object.values(modules).reduce((a,b)=>a+b,0)
 const parts={surveyPack:Math.ceil(Math.max(pack/1.2,bag/18,oven/18,radio)),samplePod:Math.ceil(pod/5),processor:1}
 if(gear)parts.rockClaw=1
 if(braces)parts.launchBrace=braces
 const payload={
  ...modules,pod:podDry,processor:townCargo.processor[0],claw:gear?townCargo.rockClaw[0]:0,
  brace:braces*townCargo.launchBrace[0]
 }
 const frame={base:earth?(wheels?ROVER.mass:PLANT.carriage):componentMass[base],
  panels:panels*(earth?specs.solar.mass:metalMass.pv),mirrors:mirrors*(earth?specs.mirror.mass:metalMass.reflector)}
 const structural=frame.base+frame.panels+frame.mirrors
 const imports=survey+podDry+payload.processor+payload.claw+payload.brace+(earth?structural:0)
 const local=earth?0:structural,mass=imports+local+reserve+attitude
 const leftover=earth?0:parts.surveyPack*townCargo.surveyPack[0]-survey+parts.samplePod*townCargo.samplePod[0]-podDry
 const kit={launchMass:mass,pack:pack*3.6e6,panel:panels*specs.pv.area,claw:gear,legs,mirror:mirrors,
  reach:4,bag,oven,bin:80*bag/18,pod,podDry,podCount:pods,tank:attitude,radio,heater,
  bodyKg:frame.base+survey,wheels,earth}
 return {base,gear,mirror:!!mirrors,reserve,imports,local,mass,parts,kit,craft:{...c},attitude,leftover,
  components:{...frame,...payload,reserve,attitude},survey}
}

// Same per-kg pricing approach as roverCargo. No launch charge here.
export function craftCost(w,o){
 const q=craftLoad({...o,route:'earth'})
 if(q.err)return NaN
 const {prices:p}=w.economy,c=q.craft
 return (c.wheels?p.rover:p.builder)+c.panels*p.solar+c.mirrors*p.mirror+
  q.survey/townCargo.surveyPack[0]*p.surveyPack+q.kit.podDry/townCargo.samplePod[0]*p.samplePod+
  p.processor+(o.gear?p.rockClaw:0)
}
