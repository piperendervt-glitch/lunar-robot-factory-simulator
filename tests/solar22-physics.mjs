import assert from 'node:assert/strict'
import {init} from '../src/sim.mjs'
import {lunarPanel,pvEfficiency,rates} from '../src/power.mjs'
import {mirrorBeam,interception,opticalClear} from '../src/solar.mjs'
import {pvAmbient} from '../src/reliability.mjs'

const close=(x,y)=>assert.ok(Math.abs(x-y)<1e-9,x+' != '+y)
// 6 × 1361 × .045 = 367.47 W. The tracker keeps 8 W. At 200 V,
// 359.47 W means 1.79735 A and 1.128 × 1.79735² = 3.64397 W loss.
const wing={k:'pv',x:3,y:0,z:1,h:1,id:3}
for(const [vis,gross,loss,net] of [
 [1,.36747,.00364396680138,.35582603319862],
 [.5,.183735,.000870894684345,.174864105315655],
 [.25,.0918675,.00019835196308625,.083669148036914]
]){
 const q=lunarPanel({cells:[wing]},wing,{x:0,y:0,z:1,vis})
 close(q.gross,gross);close(q.loss,loss);close(q.drive,.008);close(q.net,net)
 close(q.incident,q.reflected+q.heat+q.drive+q.loss+q.net)
}
// D = 25 ln 2 or N = 500 ln 2 each halves the active fraction.
for(const [d,n,eta] of [[0,0,.045],[25*Math.LN2,0,.0225],[0,500*Math.LN2,.0225],
 [25*Math.LN2,500*Math.LN2,.01125]])close(pvEfficiency(d,n),eta)
for(const [dust,clear] of [[[],1],[[0,Math.LN2],.75],[[Math.LN2,Math.log(4)],.375]])
 close(opticalClear(dust),clear)
// Two radiating faces, 6 m² each. 6818.61/12 + 2 = 570.2175 W/m².
for(const [heat,T] of [[0,78.05912368631],[3.409305,269.95971285557],[6.81861,320.75712189873]])
 close(pvAmbient(heat),T)
// At 30°, 45°, 60° incidence, apply cos(i) to 5.444 kW. 82% specular.
const face={k:'reflector',x:2,y:0,h:.3,z:.51}
for(const [x,incident,absorbed,kw] of [
 [-.5,4.7146422982,.8486356137,3.8660066845],
 [0,3.8494893168,.6929080770,3.1565812398],
 [.5,2.722,.48996,2.23204]
]){
 const beam=mirrorBeam({cells:[face]},face,{x,y:0,z:Math.sqrt(1-x*x),vis:1})
 close(beam.incident,incident);close(beam.absorbed,absorbed);close(beam.kw,kw)
 close(beam.spill,0);close(beam.incident,beam.reflected+beam.absorbed)
}
// Uniform spot radius 0.3761264 + 0.01265375 × range. Fraction is
// .64 m² / (π r²), bounded by unity. Half the area halves the subtotal.
for(const [d,a,f] of [[1,.64,1],[10,.64,.806260145384],[50,.64,.200174685382],
 [50,.32,.100087342691],[100,.64,.075604738690]])close(interception(d,a),f)
// One blanket saves .4 × .03 × σ × 5 × (293^4 – T^4) W.
const w=init()
w.cells[0].k='insulation'
for(const [T,saved] of [[78.06,24.948245202606],[150,23.352190561902],[200,19.631007624402]]){
 const r=rates(w,w.sun,T)
 close(r.insulated,saved)
 close(r.loads.find(l=>l.kind==='heater').kw*1000,saved*1.5)
}
console.log('PASS polar mirror aperture, interception, insulation, thin-film ageing and cable heat')
