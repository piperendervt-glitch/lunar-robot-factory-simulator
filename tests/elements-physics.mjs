import assert from 'node:assert/strict'
import {lvdt,resolver,relaySpec,relayPulse,corePulse,magAmp,alignment,coreControllers} from '../src/elements.mjs'
import {coreBlank,testCoupon} from '../src/steel.mjs'
import {bill} from '../src/machines.mjs'
import {machineInterval,machineTick} from '../src/machine-duty.mjs'
const close=(x,y,e=1e-9)=>assert.ok(Math.abs(x-y)<e,x+' vs '+y)

// 5 × (200/400) × 0.02 = 0.05 V/mm. At 400 K, +1 lot,
// gain = 1 + .04 − .05 = .99 and zero shift = .1 + .1 = .2.
for(const [mm,params,volts,linear] of [
 [-5,{},-.25,true],[0,{},0,true],[2,{},.1,true],[8,{},.25,false],
 [-1,{hz:200},-.025,true],[3,{secondary:100},.075,true],
 [4,{iron:1,temperature:400},.208,true],
 [4,{iron:-1,temperature:300},.187,true],
 [4,{iron:-1,temperature:300,calibration:-1},.2,true]
]){
 const a=lvdt(mm,params)
 close(a.volts,volts);close(a.error,volts*20-mm);assert.equal(a.linear,linear)
}
// Quadrature secondaries give 2.5 times (sin,cos). 5π/2 wraps but
// remains the same mechanical angle as π/2.
for(const [angle,sin,cos] of [[0,0,2.5],[Math.PI/6,1.25,2.16506350946],
 [-Math.PI/3,-2.16506350946,1.25],[5*Math.PI/2,2.5,0]]){
 const r=resolver(angle)
 close(r.sin,sin);close(r.cos,cos);close(r.error,0)
}
// At ΔT = 80 × iron the gain is exactly one, leaving only phase error.
// 0.15 rad/mm × (.1 + .08) mm × iron.
for(const [iron,temperature,error] of [[.5,340,.0135],[1,380,.027],[-1,220,-.027]])
 close(resolver(-Math.PI/2,{iron,temperature}).error,error)

// V² t / R. Two coils are never powered simultaneously.
for(const [volts,ms,ohms,A,mJ] of [[5,16,200,.025,2],[3,12,300,.01,.36],[4,5,800,.005,.1]]){
 const pulse=relayPulse({volts,ms,ohms})
 close(pulse.amps,A);close(pulse.joules*1000,mJ)
 close(relayPulse({volts:5,resetVolts:volts,reset:true,ms,ohms}).joules*1000,mJ)
}
// 267 mA squared × (.016 × 1.698 + .000223) = 1.952677 mJ.
// Life and energy at 5/s, 1/min and 1/h for a million operations.
const latch=relaySpec('relayEarth',1)
close(latch.joules,.001952676999);close(latch.response,.005704)
for(const [perHour,hours,joules] of [[18000,55.555555556,35.148185982],
 [60,16666.666666667,.11716061994],[1,1000000,.001952676999]]){
 close(latch.life/perHour,hours);close(latch.joules*perHour,joules)
}
// The geometric waiting time from the same U shortens when adhesion
// increases. Integer boundaries include the failed transition.
for(const [serial,fe,contact] of [[1,26106,5221248],[2,18661,3732154],[3,1704,340680]]){
 assert.equal(relaySpec('relayFe',serial).jamAt,fe)
 assert.equal(relaySpec('relayEarth',serial).jamAt,contact)
}

// H = 4.4 / .07539822 = 58.35681 A/m. ΔΦ = 1.6 × 12.8 µWb.
// At 18.35681 A/m excess, β = .02222222, .060 and .240,
// t = 1.6β/(H−40). 20ΔΦ/t is the pulse voltage. E = 4.4ΔΦ
// + (.044)² × 6.366198 × t. The ferrite case uses .6 T and 60 turns.
for(const [params,flux,ms,mV,area,microJ] of [
 [{mm:.2,rho:1.5e-7},20.48,1.93691337,211.47047962,.4096,113.984378],
 [{mm:.6},20.48,5.22966611,78.32239986,.4096,154.567419],
 [{mm:1.2},20.48,20.91866443,19.58059996,.4096,347.933677],
 [{ferrite:true},7.68,1,460.8,.4608,46.116959]
]){
 const a=corePulse(params)
 close(a.flux*1e6,flux);close(a.seconds*1000,ms,1e-7);close(a.volts*1000,mV,1e-7)
 close(a.integral,area);close(a.joules*1e6,microJ,1e-6)
}
// 6 reversals per step × 10/5 Hz. Ferrite: 46.117 µJ, steel:
// 347.934 µJ. Current-sink banks draw 4.4 W for each reversal.
for(const [k,W] of [['core',.503074464],['coreFe',.511597789],
 ['coreTube',2473.859581776],['coreFeTube',2476.634319226]])
 close(coreControllers[k].input,W)

// Bias 20 Ω, power ratio (I/.1)², load / .94 before conversion.
// At 50 mA, (2000/.94 + .05)/.92 = 2312.727798 W. Rotary
// output limited to 350 W and nominal pair efficiency = .60.
for(const [source,current,output,bias,input] of [
 ['inverter',0,0,0,0],['inverter',.05,2000,.05,2312.727798335],
 ['inverter',.1,8000,.2,9250.91119334],['rotary',.1,350,.2,620.90070922],
 ['rotary',.05,87.5,.05,155.225177305]
]){
 const a=magAmp(8000,{source,current})
 close(a.output,output);close(a.bias,bias);close(a.input,input)
 close(a.conversion+a.reactor+a.bias,a.loss);close(a.output+a.loss,a.input)
}

// 120 s at input +2 → +4. floor(120f) completed commands.
for(const [key,count,revs] of [['standard',2961,59.993117102],['B',638,59.943608999],
 ['C',638,59.943608999],['core',1200,60],['coreFe',600,60]]){
 const a=alignment(key)
 close(a.commands,count);close(a.turns,revs);close(a.output,4)
}
// MODEL.md, Fe = 14%. Low-Si alloy has .09 kg Si in 5.97 kg
// and the ordinary billet .60 in 7.74. Keep the measured waveform.
for(const [route,si,hz,chip,tube] of [
 ['rollCore',9/5.97,10,.507988518,2474.198014843],
 ['blendCore',7.2/5.97+12/7.74,5,.505326875,2474.369968087]
]){
 const core=testCoupon(coreBlank(route,si))
 for(const [control,W] of [['coreFe',chip],['coreFeTube',tube]]){
  const a=alignment(control,{core})
  close(a.watts,W);close(a.hz,hz);close(a.turns,60)
 }
}
// One effective powered hour and 0.1 Gy per head. Two sensors age at
// 2/20000 or 2×16/5835.542693 per hour. Their co-located dose is the
// same, not doubled. The separate board does not age with their tubes.
for(const [sensor,control,head,board] of [
 ['lvdtChip','core',.0011,.00105],
 ['lvdtMag','direct',.0011,0],
 ['lvdtTube','chip',32/5835.542693+.00001,.00105],
 ['lvdtTube','coreTube',32/5835.542693+.00001,384/5835.542693+.00001]
]){
 const machine=bill('lRover',{sensor,control})
 machine.warm=machine.warmJ
 const w={metal:{proven:{lRover:machine.local}},realism:{life:true},cells:[],rovers:[{machine,goal:{}}]}
 const s={rates:{lights:{rovers:[{supply:1}]}},dose:{coreRate:.1}}
 machineInterval(w,s,()=>{})
 w.coreDose=.1
 machineTick(w,s,3600,true)
 close(machine.sensorWear,head);close(machine.controlWear||0,board)
 close(machine.sensorDose,.1);close(machine.dose,.1)
}
console.log('PASS differential coils, quadrature, relay pulses, magnetic reversal and AC power balance')
