import assert from 'node:assert/strict'
import {bill,calibrate,readPosition,division} from '../src/machines.mjs'
import {driveWatts,newRelay,controlled,branchAmps} from '../src/switchboard.mjs'
import {machineSpeed} from '../src/machine-duty.mjs'

const close=(a,b,tol=1e-8)=>assert.ok(Math.abs(a-b)<tol,a+' ≠ '+b)
// 4 mm at 300 K: 4 × (1+.04i) + .1i. Resolving 0.1 mV
// gives exactly the test gain for these three reference irons.
for(const [iron,error,zero,volts] of [[-1,-.26,-.005,.187],[.5,.13,.0025,.2065],[1,.26,.005,.213]]){
 const m=bill('lBuilder',{sensor:'lvdtChip'})
 m.iron=iron
 close(readPosition(m,300).mm,error)
 close(machineSpeed(m,300),m.speed*4/(4+Math.abs(error)))
 calibrate(m,300,0)
 close(m.calibration.axes[0].zero,zero);close(m.calibration.volts,volts)
 close(m.calibration.axes[0].iron,iron);close(machineSpeed(m,300),m.speed)
 // T+50 K: −.1 + .05 mm. T-100 K: +.20 − .1 mm.
 close(readPosition(m,350).mm,-.05);close(readPosition(m,200).mm,.1)
}
// With the input held at 2 mm, double the signed voltage directly.
for(const [iron,stroke] of [[-1,3.64],[.5,4.18],[1,4.36]]){
 const m=bill('lBuilder',{control:'direct',sensor:'lvdtChip'})
 m.iron=iron
 close(readPosition(m).strokeError,stroke-4)
 close(machineSpeed(m),m.speed*4/(4+Math.abs(stroke-4)))
}
// Half a kW at 48 V, or 24 A RMS at full duty on the spin stand.
for(const [current,charge,motor] of [[.025,31.25/48,6],[.05,125/48,12],[.1,500/48,24]]){
 for(const [target,amps] of [['charge',charge],['motor',motor]]){
  const p=controlled({regulator:{part:'inverter',current,target}},target,.5)
  close(branchAmps({...p,fraction:1}),amps)
  close(branchAmps({...p,fraction:.25}),amps*(target==='charge'?.25:.5))
 }
}
// Fixed mass 210 kg. Exclude seals .5 kg and gear lubricant .2 kg.
// Encoder pair 1 kg, then .1 kg of common chips, finally no encoder import.
for(const [sensor,precision,local] of [['earth',13.05,196.25],['lvdtChip',12.15,197.15],['lvdtTube',12.05,197.25]]){
 const m=bill('lRover',{sensor})
 const summary=division({rovers:[{machine:m}],metal:{builders:{}},cells:[]})
 close(summary.precision,precision);close(summary.local,local)
 close(summary.ratio,local/precision)
}
// 267 mA, 16 ms at 1.698 Ω, plus magnetic work 0.000223 I².
// One stroke per 1/30 s interval, zero holding power.
const r=newRelay('relayFe',1)
close(driveWatts({relay:r},300),0)
r.closed=true
close(driveWatts({relay:r},300),300)
r.pending='reset'
close(driveWatts({relay:r},300),30*.267**2*(.016*1.698+.000223))
for(const [target,current,kw,out,bias] of [['furnace',.08,8,5.12,.128],['charge',.05,.5,.125,.05],['motor',.025,.64,.04,.0125]]){
 const p=controlled({regulator:{part:'inverter',current,target}},target,kw)
 close(p.out,out);close(p.kw,(out/.94+bias/1000)/.92);close(p.kw-p.loss,out)
}
console.log('PASS gauge calibration, re-indexing, precision share and switched load budgets')
