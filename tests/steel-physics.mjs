import assert from 'node:assert/strict'
import {splitCharge} from '../src/metallurgy.mjs'
import {coreBlank,testCoupon,steelQuote} from '../src/steel.mjs'
import {motor} from '../src/drives.mjs'

const near=(a,b,t=1e-7)=>assert.ok(Math.abs(a-b)<t,a+' vs '+b)

// 60 kg * Fe% * .70 -> 5.04 / 5.88 / 6.72 kg. Si is .09 kg in
// each batch, oxygen (2 Fe + 8 Si)/7 kg, rest stays in the slag bin.
for(const [fe,ironFe,iron,oxygen,slag] of [
 [12,5.04,5.13,1.542857143,53.327142857],
 [14,5.88,5.97,1.782857143,52.247142857],
 [16,6.72,6.81,2.022857143,51.167142857]
]){
 const q=splitCharge(60,fe,5,false,true)
 near(q.ironFe,ironFe);near(q.iron,iron);near(q.oxygen,oxygen);near(q.slag,slag)
 near(q.iron+q.oxygen+q.slag,60)
}

// (+) excess Si above 3.2% = 0, 0, 4.8, 4.8. Reject fractions c
// .025, .04, .045+.011*4.8, .035+.006*4.8. Gauge d0*(1+c).
// e.g. casting: Hc = 29+5*4.8+17*.20+30*.0978 = 59.334 A/m,
// Br/Bs = .90−.040−.096−.03912 = .72488. At 100 Hz iron loss per
// kg = π²(110 d[m])²/(6ρ × 7800) + 6 Hc/40. Rated conversion
// 518.4 × coupling, subtract 18 W friction for the shaft. Input
// = that conversion plus 74.6496 W in the winding and 4 kg × loss.
for(const [route,si,c,mm,rho,hc,sq,coupling,loss,output,input,integral] of [
 ['rollCore',2,.025,.3075,3.682,38.13,.838,1,6.37480838,500.4,618.54883350,.429056],
 ['blendCore',3.2,.04,.6032,4.524,34.96,.828,.993,7.29629285,496.7712,618.60597140,.423936],
 ['chillCore',8,.0978,1.0978,7.06,59.334,.72488,.94699,13.25603123,472.919616,618.59334091,0],
 ['laminations',8,.0638,.74466,7.996,70.554,.59448,.92629,12.35273023,462.188736,604.24925693,0]
]){
 const blank=coreBlank(route,si),sample=testCoupon(blank)
 near(blank.crack,c);near(blank.mm,mm)
 near(sample.rho*1e7,rho);near(sample.hc,hc);near(sample.squareness,sq)
 near(sample.coupling,coupling);near(sample.loss,loss);near(sample.integral,integral)
 const m=motor('earth',1,blank)
 near(m.output,output);near(m.input,input);near(m.input-m.output,m.radiation+m.conduction)
 near(m.eddy+m.hysteresis,4*loss)
}

// 4.4/(1-c) kg, 80% low-Si billet and 20% bath. At 8% Si in the
// bath, a 1/2/3% billet yields 2.4/3.2/4.0% Si, c=.04/.04/.184.
for(const [lowSi,si,kg] of [[1,2.4,4.58333333],[2,3.2,4.58333333],[3,4,5.39215686]]){
 const m={stock:{iron:5},alloySi:.4,steelSi:{lowSi}}
 const q=steelQuote(m,'blendCore')
 near(q.blank.si,si);near(q.input.lowSi,.8*kg);near(q.input.iron,.2*kg)
 near(q.output.chips,kg-4)
}
console.log('PASS selective electrolysis, blending, cracks, magnetic properties, Fe–Si motor input and shaft power')
