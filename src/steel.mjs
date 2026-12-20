// Si is elemental wt%. Bulk bins carry mass-weighted assays, individual
// blanks and motors retain the condition of their own batch in FIFO order.
import {E_SINTER,clamp} from './physics.mjs'
import {motor,magneticProperties,gearbox} from './drives.mjs'
import {corePulse} from './element-physics.mjs'

// Residual strain is a dimensionless process assumption, not a measured
// elongation. For powder the gauge is an equivalent eddy-current path.
const routes={
 rollCore:[.30,.14,.025,.27],
 blendCore:[.58,.28,.040,.18],
 chillCore:[1.00,.20,.045,.011],
 laminations:[.70,.92,.035,.006]
}
export function coreBlank(route,si){
 const [gauge,strain,base,slope]=routes[route]
 const crack=clamp(base+slope*Math.max(0,si-3.2))
 const mm=gauge*(1+crack)
 return {route,si,mm,strain,crack}
}
export function testCoupon(blank){
 const material={...blank,...magneticProperties(blank)}
 const pulse=corePulse(material)
 return {...material,...pulse}
}
const bathSi=m=>m.stock.iron?100*m.alloySi/m.stock.iron:0
const step=(stage,kw,J,heat=0)=>({stage,kw,J,heat,chemical:0})
const route=(en,ja,tools)=>({en,ja,machines:['mre','lathe',...tools],input:{},steel:true})
export const steelRecipes={
 rollCore:route('Roll low-Si sheets','低 Si 鋳塊を圧延',['extruder']),
 blendCore:route('Blend and warm roll','低 Si と溶湯を混合・温間圧延',['extruder']),
 chillCore:route('Chill-cast sections','急冷鋳造・分割鉄心',[]),
 laminations:route('Press and sinter powder','厚板を粉砕・粉末焼結',['extruder']),
 steelTest:route('Test B–H loop and loss','材料試験・磁気履歴と損失',['tester'])
}
export function steelQuote(m,id){
 if(id==='steelTest'){
  const blank=m.steelLots?.laminations?.[0]??null
  // The quote reserves a coupon, not its result. No magnetic data or
  // pass/fail output can be inferred from the public production forecast.
  return {err:m.stock.coreStrip>1e-10?'slots':!blank?'metal':'',blank,
   input:{laminations:1},output:{coreStrip:.024,chips:3.976},
   steps:[step('cut',1.5,4*.45e6),step('service',.12,120*180)]}
 }
 const powder=id==='laminations',mix=id==='blendCore',chill=id==='chillCore'
 const low=m.steelSi?.lowSi??0
 const si=powder?m.steelSi?.plate:chill?bathSi(m):mix?.8*low+.2*bathSi(m):low
 // Unlabelled stock (e.g. a reference fixture) can drive a reference
 // motor, but can never yield a qualified memory strip.
 const blank=si==null?null:coreBlank(id,si)
 const crack=blank?.crack??0
 const kg=4.4/(1-Math.min(.95,crack))
 const input=powder?{plate:kg}:chill?{iron:kg,mold:1}:mix?{lowSi:.8*kg,iron:.2*kg,mold:1}:{lowSi:kg}
 const steps=[]
 if(chill||mix)steps.push(step('cast',2,kg*(.35e6+(mix?.8*1.8e6:0)),.5))
 if(powder)steps.push(step('cut',1.5,kg*.45e6),step('sinter',2,kg*E_SINTER,.66))
 else if(chill)steps.push(step('sinter',2,kg*.9e6,.66))
 else steps.push(step('extrude',3,kg*1e6,.6))
 steps.push(step('cut',1.5,kg*.45e6))
 const output={laminations:1,chips:kg-4,...(input.mold?{spent:2}:{})}
 return {input,steps,output,blank,err:crack>=.95?'impure':''}
}

const bins=['ingot','rod','plate','wire','chips']
export function reserveSteel(m,j){
 for(const k of ['laminations','motor','motorSlide'])if(j.input[k])takeCores(m,k,j.input[k])
 // Preserve the composition of swarf and stock through machining and
 // remelting. Other fabrication waste is not put into the Fe–Si bin.
 if(j.blank)j.si=j.blank.si
 else if(j.input.iron)j.si=bathSi(m)
 else{
  const key=bins.find(k=>j.input[k])
  if(key&&m.steelSi?.[key]!=null)j.si=m.steelSi[key]
 }
}
export function acceptSteel(m,j){
 if(j.id==='steelTest'){
  m.steelTest=testCoupon(j.blank)
  if(m.steelTest.grade==='fail')j.output={chips:4}
 }
 for(const key of ['laminations','motor','motorSlide'])if(j.output[key]){
  m.steelLots={...m.steelLots,[key]:[...m.steelLots?.[key]||[],j.blank??null]}
 }
 if(j.si==null)return
 for(const k of bins)if(j.output[k]){
  const old=m.stock[k],added=j.output[k]
  m.steelSi={...m.steelSi,[k]:(old*(m.steelSi?.[k]??0)+added*j.si)/(old+added)}
 }
}
export function takeCores(m,key,count){
 const list=m.steelLots?.[key]||[]
 m.steelLots={...m.steelLots,[key]:list.slice(count)}
 return Array.from({length:count},(_,i)=>list[i]??null)
}
export function returnCores(m,key,cores){
 m.steelLots={...m.steelLots,[key]:[...cores,...m.steelLots?.[key]||[]]}
}

// At common speed, equal throttle, the two shafts share the electrical
// input. Changing one set of motors does not alter the electronic design.
export function fitCores(machine,cores){
 if(!cores.length)return machine
 const {bearing,surface}=machine.design
 const points=cores.map(lot=>motor(bearing,1,lot))
 const sum=k=>points.reduce((a,b)=>a+b[k],0)
 const eta=sum('output')/sum('input')*gearbox(surface).efficiency
 machine.speed*=eta/machine.efficiency
 machine.efficiency=eta
 machine.motorCores=cores
 machine.motorHours=Math.min(...points.map(a=>a.hours))
 machine.hours=Math.min(machine.motorHours,gearbox(surface).hours,machine.controlHours)
 return machine
}
