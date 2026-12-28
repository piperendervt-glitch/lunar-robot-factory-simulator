// Fusion on the Moon in three works. The laboratory follows today's
// experiments and only uses power. The power plant is a hypothesis: the
// small D-³He device of Galea et al. 2023 (doi 10.1007/s10894-023-00342-2),
// working as its authors calculate. No device on Earth had made net
// electricity by December 2026. The mill bakes helium-3 out of soil.
import {SOIL,clamp} from './physics.mjs'
import {draw} from './incidents.mjs'

const MU=4e-7*Math.PI,EV=1.602176634e-19,AVOGADRO=6.02214076e23,YEAR=365.25*86400
export const LAB={range:100,cooling:12,charging:3,cooldown:86400,
 // One shot: heating of up to 300 kW for 1 s, through amplifiers of 90 %.
 field:[.5,1.5],heat:[50,300],density:[.2,5],seconds:1,efficiency:.9,
 // Assumed plasma: 16 cm radius, three times as long. Confinement is the
 // open question. 70 ms at 1.5 T and 1e20 per m³ is our assumption.
 volume:4/3*Math.PI*.16**2*.48,tau:.07,ions:.7}
export const PLANT={fusion:2000,heat:790,net:570,waste:1430,cable:.97,range:1000,slack:1.05,
 // Assumed: a battery of its own for the first ten minutes of heating.
 battery:150,start:600,startKW:880,charging:25,kg:[20000,45000],
 // Assumed: 1 % of the power leaves in neutrons of D-D side reactions,
 // and fast neutrons fall to 1/e in 25 cm of soil.
 neutrons:.01,neutronMeV:2.45,sievert:4e-10,relax:.25,vault:{r:2,length:8},berm:4.5,
 deuterium:1000,helium:200}
export const MILL={range:100,tonnes:4.5,oven:55,cold:10,ppb:4,
 // 80 % of the soil is fine enough, and 85 % of its gas comes out at 700 °C.
 yield:.8*.85,bottle:100,buffer:60000,deuterium:70}
export const fusionKinds=['fusionLab','heliumMill','fusionPlant']
const isFusion=t=>fusionKinds.includes(t.kind)
export const assumed=w=>!!w.hypothesis

// D + ³He → ⁴He + p gives 18.353 MeV. Grams a second at a power in kW.
const reactions=kw=>kw*1000/(18.353e6*EV)/AVOGADRO
export const heliumRate=kw=>reactions(kw)*3.01603
export const deuteriumRate=kw=>reactions(kw)*2.0141
export const heliumYear=heliumRate(PLANT.fusion)*YEAR
// Grams of ³He in the gas from soil, and the soil for a mass of it.
export const heliumFrom=(kg,ppb=MILL.ppb)=>kg*ppb*1e-9*MILL.yield*1000
export const millKwh=(MILL.oven+MILL.cold)/MILL.tonnes/1000

// The vault stands in a bin of iron panels that a bucket elevator fills
// level. Its thinnest side counts: soil above the roof, up to 4.5 m.
const {r:VR,length:VL}=PLANT.vault
export const BIN={x:-12,length:VL+2*PLANT.berm,width:2*(VR+PLANT.berm),height:VR+PLANT.berm}
export const bermKg=(BIN.length*BIN.width*BIN.height-Math.PI/2*VR*VR*VL)*SOIL.rho
export const bermLevel=kg=>BIN.height*clamp(kg/bermKg)
export const bermDepth=kg=>Math.max(0,bermLevel(kg)-VR)
// Sv/h of neutrons at a distance, through the heap. The gammas are left out.
export function neutronRate(distance,depth,kw=PLANT.fusion){
 const each=kw*1000*PLANT.neutrons/(PLANT.neutronMeV*1e6*EV)
 return each/(4*Math.PI*Math.max(3,distance)**2*1e4)*PLANT.sievert*3600*Math.exp(-depth/PLANT.relax)
}
export function fusionDose(w,p){
 let rate=0
 if(assumed(w))for(const t of w.heavy||[])if(t.kind==='fusionPlant'&&t.ready&&t.core==='on')
  rate+=neutronRate(Math.hypot(p.x-t.x+12,p.y-t.y),bermDepth(t.berm))
 return rate
}

// One shot of the laboratory in hydrogen. The heat that stays, the heat
// that leaks and the pressure the field can hold give the temperature.
// luck spreads the confinement. Returns keV, s, 1/m³ and W.
export function shotResult({field,heat,density},luck=.5){
 const n=density*1e20,taken=n/(n+5e19),h=.6+.7*luck
 const tau=LAB.tau*h*(field/1.5)**1.5*density**.6
 const limit=field**2/(2*MU),kept=heat*1000*taken*tau/(1.5*LAB.volume)
 const beta=Math.min(1,kept/limit),sum=Math.min(kept,limit)/(n*EV*1000)
 const ion=sum*LAB.ions
 return {ion,electron:sum-ion,tau,density:n,beta,lost:kept>limit,triple:n*ion*tau,fusion:0,input:heat*LAB.seconds/LAB.efficiency/3600}
}
export const shotEnergy=p=>p.heat*LAB.seconds/LAB.efficiency/3600
export function initializeFusion(t){
 if(t.kind==='fusionLab')return Object.assign(t,{on:false,cold:0,charge:0,shots:0,last:null,best:null,used:0,kw:0})
 if(t.kind==='heliumMill')return Object.assign(t,{on:false,soil:0,done:0,helium:0,used:0,kw:0})
 return Object.assign(t,{core:'cold',charge:0,start:0,helium:PLANT.helium,deuterium:PLANT.deuterium,berm:0,ran:0,made:0,used:0,net:0})
}
export const fusionUnits=(w,kind)=>(w.heavy||[]).filter(t=>t.ready&&(kind?t.kind===kind:isFusion(t)))
const spare=t=>t.helium>1e-9&&t.deuterium>1e-9
export function fusionCommand(w,t,p){
 if(p.work==='assume'){
  if(typeof p.on!=='boolean')return 'invalid'
  w.hypothesis=p.on
  if(!p.on)for(const q of fusionUnits(w,'fusionPlant'))if(q.core!=='cold'){q.core='cold';q.start=0;q.net=0}
  w.rev++
  return ''
 }
 if(!t)return 'missing'
 if(t.kind==='fusionPlant'){
  if(p.work==='ignite'){
   if(!assumed(w))return 'assume'
   if(t.core!=='cold')return 'busy'
   if(!spare(t))return 'helium'
   t.core='charging';t.start=0
   return ''
  }
  if(p.work==='douse'){
   if(t.core==='cold')return 'missing'
   t.core='cold';t.start=0;t.net=0
   return ''
  }
  return 'invalid'
 }
 if(p.work==='power'){
  if(typeof p.on!=='boolean')return 'invalid'
  t.on=p.on
  return ''
 }
 if(t.kind==='fusionLab'&&p.work==='shot'){
  const within=k=>Number.isFinite(p[k])&&p[k]>=LAB[k][0]&&p[k]<=LAB[k][1]
  if(!within('field')||!within('heat')||!within('density'))return 'range'
  if(t.cold<1)return 'cooling'
  const need=shotEnergy(p)
  if(t.charge<need-1e-9)return 'bank'
  t.charge=Math.max(0,t.charge-need)
  const r=shotResult(p,draw(w.seed,'lab'+t.id,t.shots))
  t.shots++
  t.last={field:p.field,heat:p.heat,density:p.density,t:w.t,ion:r.ion,tau:r.tau,beta:r.beta,lost:r.lost,triple:r.triple}
  if(!t.best||r.ion>t.best.ion)t.best=t.last
  w.rev++
  return ''
 }
 return 'invalid'
}
// Mean power of the plant at the base, and what the works ask of the base.
const full=LAB.heat[1]*LAB.seconds/LAB.efficiency/3600
export const fusionPower=w=>fusionUnits(w,'fusionPlant').map(t=>({id:t.id,kw:assumed(w)&&t.core==='on'&&spare(t)?PLANT.net*PLANT.cable:0}))
export function fusionLoads(w,load){
 for(const t of fusionUnits(w)){
  if(t.kind==='fusionLab')load('fusionLab'+t.id,'fusionLab',t.on?LAB.cooling+(t.charge<full-1e-9?LAB.charging:0):0)
  else if(t.kind==='heliumMill')load('heliumMill'+t.id,'heliumMill',t.on&&t.soil>1e-6?MILL.oven+MILL.cold:0)
  else load('fusionPlant'+t.id,'fusionPlant',assumed(w)&&t.core==='charging'?PLANT.charging:0)
 }
}
export function fusionInterval(w,s,until){
 for(const t of fusionUnits(w)){
  const l=s.rates.loads.find(l=>l.id===t.kind+t.id),kw=l?l.kw*l.fraction:0
  const a={id:t.id,kw,used:t.used,on:t.on,core:t.core}
  if(t.kind==='fusionLab'){
   if(!t.on&&!t.cold&&!t.charge)continue
   const cool=Math.min(kw,LAB.cooling),lead=kw-cool
   // Without its coolers the magnet warms up as fast as it cooled down.
   a.dCold=(t.on?cool/LAB.cooling*2-1:-1)/LAB.cooldown;a.dCharge=lead/3600;a.cold=t.cold;a.charge=t.charge
   if(a.dCold>0&&t.cold<1)until((1-t.cold)/a.dCold)
   if(a.dCold<0&&t.cold>0)until(-t.cold/a.dCold)
   if(a.dCharge)until((full-t.charge)/a.dCharge)
  }else if(t.kind==='heliumMill'){
   a.rate=kw/(millKwh*3600);a.soil=t.soil;a.done=t.done;a.helium=t.helium
   if(a.rate)until(t.soil/a.rate)
  }else{
   if(t.core==='cold')continue
   Object.assign(a,{charge:t.charge,start:t.start,helium:t.helium,deuterium:t.deuterium,ran:t.ran,made:t.made,net:s.rates.fusion?.find(q=>q.id===t.id)?.kw||0})
   if(t.core==='charging'&&kw)until((PLANT.battery-t.charge)*3600/kw)
   else if(t.core==='heating')until((1-t.start)*PLANT.start)
   else if(t.core==='on')until(Math.min(t.helium/heliumRate(PLANT.fusion),t.deuterium/deuteriumRate(PLANT.fusion)))
  }
  ;(s.fusion??=[]).push(a)
 }
}
export function fusionStep(w,s,dt,end,event){
 for(const a of s.fusion){
  const t=w.heavy.find(t=>t.id===a.id)
  t.used=a.used+a.kw*dt/3600;t.kw=a.kw
  if(t.kind==='fusionLab'){
   t.cold=clamp(a.cold+a.dCold*dt);t.charge=Math.min(full,a.charge+a.dCharge*dt)
   if(end&&t.cold>1-1e-9)t.cold=1
  }else if(t.kind==='heliumMill'){
   const kg=Math.min(a.soil,a.rate*dt)
   t.soil=a.soil-kg;t.done=a.done+kg;t.helium=a.helium+heliumFrom(kg)
  }else if(a.core==='charging'){
   t.charge=Math.min(PLANT.battery,a.charge+a.kw*dt/3600)
   if(end&&t.charge>=PLANT.battery-1e-6){t.core='heating';t.start=0}
  }else if(a.core==='heating'){
   t.start=Math.min(1,a.start+dt/PLANT.start)
   t.charge=Math.max(0,a.charge-PLANT.startKW*dt/3600)
   if(end&&t.start>1-1e-9){t.core='on';t.start=1;w.rev++;event?.(w,'fusionOn')}
  }else if(a.core==='on'){
   t.net=a.net;t.ran=a.ran+dt;t.made=a.made+a.net*dt/3600
   t.helium=Math.max(0,a.helium-heliumRate(PLANT.fusion)*dt);t.deuterium=Math.max(0,a.deuterium-deuteriumRate(PLANT.fusion)*dt)
   // The plant refills its own starting battery while it runs.
   t.charge=Math.min(PLANT.battery,a.charge+PLANT.charging*dt/3600)
   if(end&&(t.helium<1e-9||t.deuterium<1e-9)){for(const k of ['helium','deuterium'])if(t[k]<1e-9)t[k]=0;t.core='cold';t.start=0;t.net=0;w.rev++;event?.(w,'fusionOut')}
  }
 }
}
// Soil that an excavator tips out: ore for the mill, cover for the vault.
export const soilRoom=t=>t.kind==='heliumMill'?Infinity:Math.max(0,bermKg-t.berm)
export function takeSoil(t,kg){
 const n=Math.min(kg,t.kind==='heliumMill'?Math.max(0,MILL.buffer-t.soil):soilRoom(t))
 if(t.kind==='heliumMill')t.soil+=n;else t.berm+=n
 return n
}
// Results of the world's devices, as read in December 2026. claim marks
// what only the company itself has published.
export const RECORDS=[
 {id:'NIF',name:['NIF, laser, USA','NIF（レーザー・米国）'],date:'2025-04-07',text:['8.6 MJ from 2.08 MJ of laser light. The far larger power drawn by the building is not counted.','レーザー光2.08 MJから8.6 MJ。施設が使ったずっと大きな電力は数えていません。'],url:'https://lasers.llnl.gov/science/achieving-fusion-ignition'},
 {id:'JET',name:['JET, tokamak, Europe','JET（トカマク・欧州）'],date:'2023-10',text:['69 MJ in 5 s, with more heating than that put in.','5秒で69 MJ。加熱に入れた分より少ない量です。'],url:'https://world-nuclear.org/information-library/current-and-future-generation/nuclear-fusion-power'},
 {id:'ITER',name:['ITER, under construction','ITER（建設中）'],date:'2039',text:['Deuterium and tritium planned for 2039. It will not make electricity.','重水素と三重水素の運転は2039年の予定。発電はしません。'],url:'https://world-nuclear.org/information-library/current-and-future-generation/nuclear-fusion-power'},
 {id:'Polaris',name:['Polaris, Helion','Polaris（Helion社）'],date:'2026-02-13',claim:true,ion:13,text:['150 million °C. No net electricity.','1億5千万℃。正味の電力はありません。'],url:'https://www.helionenergy.com/newsroom/helion-achieves-new-fusion-energy-milestones'},
 {id:'PFRC-2',name:['PFRC-2, Princeton','PFRC-2（プリンストン）'],date:'2023',ion:.1,text:['The small device this plant would grow from. Electrons of about 100 eV.','この発電炉のもとになる小さな装置。電子の温度は約100 eVです。'],url:'https://doi.org/10.1007/s10894-023-00342-2'}
]
