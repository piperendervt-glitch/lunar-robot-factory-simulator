import assert from 'node:assert/strict'
import {eddyLoss,motor,earthMotor,gearbox,emission,amplifier,controllers,
 radiationLife,positionCommand} from '../src/drives.mjs'
import {machineInterval,machineTick} from '../src/machine-duty.mjs'
import {bill,defaultDesign,replication} from '../src/machines.mjs'
import {driveRecipes,testStand} from '../src/drive-shop.mjs'
const close=(a,b,tol=1e-8)=>assert.ok(Math.abs(a-b)<=tol,a+' ≠ '+b)

// 1.1 T, 1.2 mm, 100 Hz: π² × .132² × (4/7800) / (6 × 5e-7)
// = 29.3962371085 W. Half the gauge or frequency quarters the loss.
for(const [mm,hz,W] of [[1.2,100,29.3962371085],[.6,100,7.3490592771],
 [1.2,50,7.3490592771],[2.4,100,117.584948434]]){
 close(eddyLoss(1.1,mm/1000,hz),W)
}

// 3 × 100 × .006/2 = .9 W per A². One 20 m phase, 6.173 mm²
// cross section, R = .1296 Ω. Iron losses scale from 24 + 29.3962371 W
// at I² = 576. Subtract 18 or 42 W drag. At half load (.5 × 500.4
// + 18)/.9 = 298 A². Equilibrium is checked by direct substitution
// of T into (T−300) + .12 σ(T⁴−300⁴). At those temperatures the
// insulation lasts 2000 × 2^((370−T)/10) = 106945, 12095, 1800,
// 913 h. Add the failure rates of the 1500 / 150 h bearings.
for(const [bearing,load,A2,shaft,winding,heat,T,rad,hours] of [
 ['earth',0,20,0,2.592,22.44603601,312.59273159,9.85330442,1479.25218],
 ['earth',.5,298,250.2,38.6208,84.24593656,344.03628448,40.20965208,1334.50131],
 ['earth',1,576,500.4,74.6496,146.04583711,371.52293452,74.52290259,818.10697],
 ['slide',1,576,476.4,74.6496,170.04583711,381.31129226,88.73454485,128.83581]
]){
 const m=motor(bearing,load)
 close(m.kg,6.5);close(m.current**2,A2);close(m.output,shaft)
 close(m.copper,winding);close(m.heat,heat);close(m.temperature,T)
 close(m.radiation,rad);close(m.conduction,T-300)
 close(m.heat,m.drag+m.copper+m.eddy+m.hysteresis)
 close(m.input,m.radiation+m.conduction+shaft)
 close(m.efficiency,shaft/(shaft+heat));close(m.hours,hours,1e-5)
 assert.ok(m.kg>earthMotor.kg&&m.efficiency<earthMotor.efficiency&&m.hours<earthMotor.hours)
}

// Two meshes: .78², .912², .952², .976². 120 µm allowance over
// 500 mm² → 60 mm³, times 2 GPa gives 120 J. Sliding work = 66 W.
// 120 / (66 × 3600) = .0005050505 h; divide by k for each contact.
for(const [kind,eta,hours] of [
 ['bare',.6084,.505050505],['mixed',.831744,50.505050505],
 ['coated',.906304,252.525252525],['solid',.952576,1010.101010101]
]){
 const g=gearbox(kind)
 close(g.kg,4);close(g.precision,80);close(g.efficiency,eta);close(g.hours,hours)
}

// Multiply .85 × area(mm²) × .01 by T² and the Boltzmann factor.
// For 1260/1120/875 K the arguments are −19.341/−21.758/−21.220.
for(const [T,area,phi,uA] of [[1260,16,2.1,860.299538],[1120,2.4,2.1,9.088289],[875,2.4,1.6,9.507184]]){
 close(emission(T,area,phi)*1e6,uA,1e-6)
}
// ℓ = ln(2/.30π)/π = .23949 mm. µ = 10.43871, coefficient
// 22.430 µA/V^1.5. At 50 V add 4.789864 to the grid potential,
// take x√x, then differentiate for gm. Voltage gain = (gm × 100 kΩ)
// / (1 + gm × 100 kΩ / µ). Heater and plate source share a 90% supply.
for(const [grid,uA,uS,gain,input] of [
 [-3,53.70979,45.01162,3.145029,6.420469],[-1.5,133.84136,61.02442,3.851099,6.426591],
 [0,235.13007,73.63364,4.317700,6.436370]
]){
 const a=amplifier(grid)
 close(a.mu,10.43871,1e-6);close(a.current*1e6,uA,1e-5);close(a.gm*1e6,uS,1e-5)
 close(a.gain,gain,1e-6);close(a.input,input,1e-6)
 close(a.input*.9,a.heater+50*a.current+a.output)
 close(a.hours,5835.542693,1e-6)
}
close(amplifier(-8).gain,0)
close(amplifier(0,120).gain,0)

// INV 93 + NOR 191 = 284 gates and 93 + 382 = 475 elements.
// Standard: 475 × 5.775448276 W. B/C: one single plus 202 active
// pairs, .714872 + 202 × .935342 and .330793 + 202 × .410684 W.
// Add 4.828 / .42316 W logic and 2 W transient, divide by .90.
// Warm all 475 or 1 + 237 at 150%, with logic off. Divide by the
// radiator area 3.60 / .595 m², add 100 W/m² and take the fourth
// root after dividing by .9 σ. Hours = 1 / (475/11777.712 +
// hot faces / (15047.204,14186.640,12539.336) + hot heaters/50000).
for(const [k,units,hot,heater,input,peak,K,hours,hz,litres,J] of [
 ['standard',475,475,2743.337931,3055.739923,4572.229885,369.259792,12.285353,24.677831,288,91444.5977],
 ['B',238,203,189.653940,213.419000,370.651512,307.904225,13.710199,5.321668,59.5,15975.4709],
 ['C',238,203,83.289062,95.235802,162.771698,267.180592,13.039718,5.321668,59.5,10496.6737]
]){
 const p=controllers[k]
 close(p.gates,284);close(p.elements,475);close(p.units,units);close(p.hot,hot)
 close(p.heater,heater,1e-6);close(p.input,input,1e-6);close(p.peak,peak,1e-6)
 close(p.panelK,K,1e-6);close(p.hours,hours,1e-6);close(p.hz,hz,1e-6)
 close(p.width*p.height*p.depth*1000,litres);close(p.warmJ,J,1e-4)
 assert.ok(p.warmJ<=p.peak*p.warmup&&p.limit>(k==='standard'?47e-6:4.7e-6))
 assert.ok(p.ips<controllers.chip.ips&&p.kg>controllers.chip.kg&&p.input>controllers.chip.input)
}

// ceil(475/.3901) = 1218 → 743 rejects of 4.529966826 g.
// ceil(1/.491) + ceil(237/.2448) = 3 + 969 → 2 × 4.433735 g +
// 732 × 4.626214 g. C uses .30 mg per coated face, 1941 → 475.
for(const [key,n,kg,coating,fitted] of [
 ['standard',1218,3.365765352,0,0],['B',972,3.395256227,0,0],
 ['C',972,3.395256227,.0005823,.0001425]
]){
 const p=controllers[key]
 close(p.trials,n);close(p.rejectKg,kg);close(p.coatingKg,coating);close(p.fittedKg,fitted)
}
// 100 Gy or 10000 Gy divided by the dose per hour. At 13 µGy/h
// the ratio is still 100, while the first tube change is much earlier.
for(const [gy,h] of [[13e-6,7692307.692307692],[.01,10000],[.1,1000]]){
 close(radiationLife('chip',gy),h,1e-5)
 close(radiationLife('B',gy),100*h,1e-5)
 assert.ok(controllers.B.hours<h)
}
// Double modulo 16, sign bit worth −8. +4 overflows into −8.
for(const [e,out] of [[-4,-8],[-3,-6],[0,0],[3,6],[4,-8]])close(positionCommand(e),out)

// Standard feed = 26.43528332 + 3.365765352 − 14 − .004529967.
// B = 8.369768524 + 3.395256227 − 6.5. C uses .0005823 kg of
// BaO; the other .0094177 kg of the 10 g pack joins the residue.
// Dynamometer: 120 s × (646.445837 + rack W). Error 2 → command 4;
// 120p seconds × 24.6778309 or 5.3216682 Hz, whole commands only.
// Multiply by 4/8 and divide by the update frequency for shaft turns.
for(const [id,feed,residue,inputKg,J,p,commands,turns] of [
 ['rackStandard',15.796518705,3.365765352,29.801048672,444262.29127,.25,740,14.993214],
 ['rackB',5.265024751,3.395256227,11.765024751,103183.78046,.50,319,29.9718045],
 ['rackC',5.264442451,3.404673927,11.774442451,89001.79668,1,638,59.943609]
]){
 const r=driveRecipes[id],c=controllers[r.rack]
 const kg=Object.entries(r.input).reduce((s,[k,n])=>s+n*({cathode:.01,triode:.004529966826}[k]||1),0)
 close(r.input.feed,feed);close(r.output.residue,residue)
 close(kg,inputKg);close(kg,c.kg+residue)
 const warm=r.steps.find(s=>s.stage==='warm')
 close(warm.J/(warm.kw*1000),c.warmup)
 close(r.steps.find(s=>s.stage==='control').J,J,1e-5)
 const job={id,p}
 testStand(job)
 close(job.commands,commands);close(job.turns,turns)
}

// Earth mass (kg) counted once at final assembly:
// rover   2 × (.5 + .1 + 1 + .5) + .05 + .5 + 8 + 1 = 13.75
// builder .1 + 1 + .5 + .5 + 1 = 3.10
// MRE     .5 + .1 + .0001425 + 1 + .5 + .5 + 6 + 8 = 16.6001425
// Subtract from 210, 78, 215 for local kg. Divide Earth counterparts
// of 180, 60, 190 kg by Earth kg. Multiply motor and gear efficiencies:
// .774079 × .952576, .736953 × .831744, .774079 × .906304. Apply .8
// and a further .92 where a triode rack commands the drive.
for(const [id,bearing,surface,control,feed,earth,local,share,ratio,eta,speed,h] of [
 ['lRover','earth','solid','chip',166.45,13.75,196.25,.93452381,13.09090909,.737368861,.589895089,818.10697],
 ['lBuilder','slide','mixed','B',54.130231476,3.1,74.9,.96025641,19.35483871,.61295598,.451135601,13.71020],
 ['lMre','earth','coated','C',178.130231476,16.6001425,198.3998575,.922790035,11.445684879,.701550688,.516341306,13.03972]
]){
 const b=bill(id,{bearing,surface,control})
 close(b.input.feed,feed);close(b.mass,earth+local)
 close(b.earth,earth);close(b.local,local);close(b.share,share);close(b.leverage,ratio)
 close(b.efficiency,eta);close(b.speed,speed);close(b.hours,h,1e-5)
}

// 210 + 78 + 56 + 100 + 110 + 215 + 90 + 195 + 174 = 1228 kg.
// Cumulative local kg 196.25, 271.15, 469.5498575. At 3 elapsed days
// the extra live capacity .25, .50 or .75 projects to 12, 6 or 4 days.
// A failed unit contributes zero. Once observed, use the elapsed days
// at the crossing even if a unit subsequently fails or is taken down.
const proven={}
for(const [id,local,p,additional,days] of [
 ['lRover',196.25,.1598127036,.25,12],['lBuilder',74.9,.2208061889,.50,6],
 ['lMre',198.3998575,.3823695908,.75,4]
]){
 proven[id]=local
 const w={t:4*86400,metal:{proven,firstCharge:86400},equipment:{mre:1},cells:[
  {k:'lMre',machine:{speed:.5,wear:1}},{k:'lMre',machine:{speed:additional,wear:0}}
 ]}
 const r=replication(w)
 close(r.mass,1228);close(r.closure,p);close(r.capacity,1+additional)
 close(r.days,days);assert.equal(r.measured,false)
 w.metal.doubled=(1+days)*86400
 w.t+=15*86400
 close(replication(w).days,days);assert.equal(replication(w).measured,true)
}

// A COLD B controller needs 15975.470934 J at 213.419 W. Full, half
// and quarter supply give 74.855, 149.710 and 299.420 s. For a 30 s
// sample add 30f/(3600 × 13.7102) + .03/10000 to board wear. At a
// second station: 30f/(3600 × .5050505) untreated gear life and
// 30f/(3600 × 20000) + .03/100 on silicon. Use only the larger wear.
for(const [fraction,seconds,J,B,gear,chip] of [
 [1,74.854961,6402.570003,.000610820015,.0165,.000300416667],
 [.5,149.709922,3201.2850015,.000306910008,.00825,.000300208333],
 [.25,299.419844,1600.64250075,.000154955004,.004125,.000300104167]
]){
 const a=bill('lLathe',{...defaultDesign,control:'B'})
 const b=bill('lLathe',{...defaultDesign,surface:'bare'})
 const w={rovers:[],cells:[{id:5,machine:a},{id:9,machine:b}],metal:{proven:{lLathe:a.local}},
  realism:{wear:true,life:true},coreDose:.5}
 const s={rates:{loads:w.cells.map(c=>({id:'cell'+c.id,kw:1.5+c.machine.watts/1000,fraction}))},
  dose:{coreRate:3.6}}
 let end=Infinity
 machineInterval(w,s,t=>{end=Math.min(t,end)})
 close(end,seconds,1e-6)
 w.coreDose=.53
 machineTick(w,s,30,false)
 close(a.warm,J,1e-6);close(a.dose,.03);close(a.wear,B,1e-10);close(a.used,0)
 close(b.used,30*fraction/3600);close(b.wear,gear);close(b.controlWear,chip,1e-10)
}
// 60 kg at 5.4 MJ/kg is 90 kWh. At 7.16313 kW, output is
// 7.16313 / 1.5 = 4.77542 kg/h. Include pauses in elapsed time.
import {batchRate,singleRate} from '../src/metallurgy.mjs'
close(singleRate,4.77541983,1e-7)
for(const [seconds,rate] of [[21600,10],[43200,5],[54000,4]])close(batchRate(seconds),rate)
console.log('PASS motor work, iron losses, vacuum cooling, adhesive wear, emission and triode rack accounts')
