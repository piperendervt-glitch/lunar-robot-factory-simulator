// Nameplate values in W, kg, K, m and operating hours. See MODEL.md for
// material assumptions, uncertainty and the two local triode design studies.
import {SIGMA,clamp} from './physics.mjs'

export const earthMotor={kg:2.5,input:500/.9,output:500,efficiency:.9,hours:10000}
// Classical thin-sheet eddy loss. B is peak induction, d is sheet gauge
// (m), f the tooth-passing frequency, rho electrical resistivity in ohm m.
export const eddyLoss=(B,d,f,kg=4,rho=5e-7)=>
 Math.PI**2*(B*d*f)**2*(kg/7800)/(6*rho)

// The fabrication record carries only process conditions. These magnetic
// properties are latent until the player sends a coupon to the tester.
export function magneticProperties({si,mm,strain,crack}){
 const offset=Math.abs(si-3.2)
 const rho=(2.4+.55*si+1.3*strain)*1e-7
 const hc=29+5*offset+17*strain+30*crack
 const squareness=clamp(.90-.20*strain-.02*offset-.4*crack)
 const coupling=clamp(.8+.25*squareness-.35*crack,.6,1)
 const loss=eddyLoss(1.1,mm*.001,100,1,rho)+6*hc/40
 return {rho,hc,squareness,coupling,loss}
}

// 6/4 switched reluctance machine. One of three equal phases on at a
// time. At constant shaft speed, useful torque is taken after bearing drag.
function operatingPoint(bearing,load,lot){
 const steel=lot?magneticProperties(lot):null
 const slide=bearing==='slide',drag=slide?42:18
 const frequency=4*1500/60
 const rated=3*frequency*.5*.006*24**2*(steel?.coupling??1)
 const output=(rated-drag)*clamp(load),fraction=(output+drag)/rated
 const current=24*Math.sqrt(fraction)
 const resistance=4e-8*60**2*2700/3 // one phase, 1 kg Al across all three
 const copper=current**2*resistance // conventional I²R loss name, Al winding
 const eddy=eddyLoss(1.1*Math.sqrt(fraction),lot?lot.mm*.001:.0012,frequency,4,steel?.rho)
 const hysteresis=4*6*fraction*(steel?steel.hc/40:1)
 const heat=drag+copper+eddy+hysteresis,input=heat+output
 // Steady heat flows to a 300 K mounting plate and radiation enclosure.
 // Bracket with the conduction-only solution (1 W/K). No convection.
 const radiated=T=>.8*.15*SIGMA*(T**4-300**4)
 let lo=300,hi=300+heat
 for(let i=0;i<42;i++){
  const T=(lo+hi)/2
  if(radiated(T)+T-300<heat)lo=T
  else hi=T
 }
 const temperature=hi,radiation=radiated(hi),conduction=hi-300
 const insulation=2000*2**((370-temperature)/10)
 const hours=1/(1/(slide?150:1500)+1/insulation)
 return {kg:4+1+.5+.5+.5,input,output,efficiency:output/input,current,drag,copper,eddy,hysteresis,
  heat,radiation,conduction,temperature,hours}
}
const rated={earth:operatingPoint('earth',1),slide:operatingPoint('slide',1)}
export const motor=(bearing='earth',load=1,lot)=>!lot&&load===1?rated[bearing]:operatingPoint(bearing,load,lot)

// Two meshes. The first number sets frictional work, the second is the
// dimensionless Archard wear coefficient including adhesive transfer.
const contacts={bare:[.55,1e-3],mixed:[.22,1e-5],coated:[.12,2e-6],solid:[.06,5e-7]}
export function gearbox(surface='bare'){
 const [mu,k]=contacts[surface]
 const precision=80 // micrometres consumed by initial tooth error
 const volume=(200-precision)*1e-6*.0005
 const hours=2e9*volume/(k*220*.3*3600)
 return {kg:4,precision,efficiency:(1-.4*mu)**2,hours}
}

// Open triodes. Richardson-Dushman bound after the 85% grid opening.
// Use area in mm² and effective work function in eV. Current in A.
export const emission=(kelvin,area,phi)=>.85*area*1e-6*1e4*kelvin**2*
 Math.exp(-phi/(8.617333262e-5*kelvin))
const poison=11777.71162,burnout=50000
const erosion=kelvin=>15047.2037*Math.sqrt(kelvin/1260)
const standardHeat=5.775448276
// Variable bias for the test stand. Resistive small-signal gain magnitude
// with the specified DC plate voltage, including the tube's own impedance.
export function amplifier(grid=0,plate=50,load=100000){
 const kelvin=1260,limit=emission(kelvin,16,2.10)
 const ell=2*Math.log(2/(Math.PI*.30))/(2*Math.PI),mu=2.5/ell
 const h=1+4*ell/(3*.9)+ell/2.5
 const K=.85*2.333952e-6*16/.9**2/h**1.5
 const x=Math.max(0,grid+plate/mu)
 const current=Math.min(limit,K*x**1.5)
 const gm=current<limit?1.5*K*Math.sqrt(x):0
 const gain=gm*load/(1+gm*load/mu)
 const output=current**2*load,heater=standardHeat
 const input=(heater+current*plate+output)/.9
 const hours=1/(1/poison+1/erosion(kelvin)+1/burnout)
 return {gain,mu,gm,current,limit,input,heater,output,kelvin,hours}
}

// IN, SHL, OUT. The sensor supplies a signed integer. An out-of-range
// error wraps in the four-bit register just as in the research program.
export const positionCommand=error=>(((error<<1)+8)&15)-8

// Per-package heater input and ramp data at the study's 390 K support
// temperature. B and C share a heater between two independent faces.
function rack(kg,kelvin,single,pair,warmup,rampWh){
 const dual=!!pair,bao=kelvin===875
 const gates=93+191,elements=93+191*2,active=elements-(dual?70:0)
 const pairs=dual?237:0,singles=elements-2*pairs,units=singles+pairs
 const hotPairs=dual?202:0,hot=singles+hotPairs
 const heater=singles*single+hotPairs*pair,all=singles*single+pairs*pair
 const logic=gates*(.0165*(dual?.6**2/6:1)+.0005)
 const input=(heater+logic+2)/.9,peak=1.5*all/.9
 const warmJ=rampWh?rampWh*3600:peak*warmup
 const ips=dual?15.96500471:74.03349275
 const width=dual?.85:2,height=dual?.7:1.8,depth=dual?.1:.08
 const panelK=((input/(width*height)+100)/(.9*SIGMA))**.25
 const hours=1/(elements/poison+active/erosion(kelvin)+hot/burnout)
 const made=Math.ceil(singles/(dual?.491:.3901)),paired=Math.ceil(pairs/.2448)
 const singleKg=(dual?4.433734826:4.529966826)*.001,pairKg=.004626214149
 const rejectKg=(made-singles)*singleKg+(paired-pairs)*pairKg
 const perFace=bao?.3e-6:0
 return {kg,elements,gates,units,hot,heater,input,peak,warmup,warmJ,ips,hz:ips/3,
  kelvin,panelK,width,height,depth,hours,dose:10000,trials:made+paired,rejectKg,
  fittedKg:elements*perFace,coatingKg:(made+paired*2)*perFace,
  limit:emission(kelvin,dual?2.4:16,bao?1.60:2.10)}
}
export const controllers={
 standard:rack(26.43528332,1260,standardHeat,0,20),
 B:rack(8.369768524,1120,.7148722894,.9353419198,46.71628393,4.437630815),
 C:rack(8.369768524,875,.3307934116,.4106844964,68.83661113,2.915742695),
 chip:{kg:.05,input:.5,peak:.5,warmup:0,warmJ:0,heater:0,ips:1e6,hz:1e6/3,
  units:0,hot:0,trials:0,elements:0,gates:0,kelvin:0,width:.1,height:.05,depth:.01,
  hours:20000,dose:100,rejectKg:0,fittedKg:0,coatingKg:0}
}
// Dose-limited life only. It does not postpone a tube change or renew
// an irradiated driver, sensor or the base computer.
export const radiationLife=(type,gyPerHour)=>controllers[type].dose/gyPerHour
