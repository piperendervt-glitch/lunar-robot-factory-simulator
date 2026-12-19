import assert from 'node:assert/strict'
import {CABLE,wire,thickness,doseRate,survival,radiatorKw,reactorOutput,reelRadius} from '../src/reactor.mjs'

const close=(a,b,tol=1e-10)=>assert.ok(Math.abs(a-b)<=tol,`${a} vs ${b}`)
// 10 mm² aluminium each way. 2 × 28.2e−9 Ω m / (10 × 1e−6 m²)
// gives 0.00564 Ω per route metre. Two conductors weigh 54 g/m and
// the dielectric and armour add 46 g/m. At 10 kW / 2000 V, I = 5 A.
for(const [metres,kg,R,loss] of [
 [100,10,.564,.0141], // 25 × 0.564 = 14.1 W
 [500,50,2.82,.0705], // 25 × 2.82 = 70.5 W
 [600,60,3.384,.0846] // 25 × 3.384 = 84.6 W
]){
 const cable=wire(metres)
 close(cable.kg,kg);close(cable.ohms,R);close(cable.amps,5)
 close(cable.loss,loss);close(cable.net,10-loss)
}
// Halving the diameter quarters area, quadrupling resistance.
// Doubling diameter gives 4× the area. Fixed insulation here.
close(wire(500,2000,CABLE.diameter/2).ohms,11.28)
close(wire(500,1000).loss,.282) // 10² × 2.82 Ω = 282 W
close(wire(500,500).net,8.872) // 20² × 2.82 Ω = 1128 W
close(wire(500,500,CABLE.diameter*2).net,9.718) // 20² × .705 Ω = 282 W
// Reel with 5 cm hub. Wound cross-section is proportional to stored length.
close(reelRadius(600),.05) // bare hub
close(reelRadius(300),.15) // .0025+.04/2=.0225
close(reelRadius(487.5),.10) // .0025+.04×3/16=.01
// m=1500 × 0.8 × π × (R² - 0.3²). Choose 0.35, 0.4, 0.5 m outer radii.
close(thickness(39*Math.PI),.05) // .0325 × 1200
close(thickness(84*Math.PI),.1) // .07 × 1200
close(thickness(192*Math.PI),.2) // .16 × 1200
// 10 Gy/h at 1 m. Every 0.125 m of shielding halves dose.
close(doseRate(10),.1) // 10/100
close(doseRate(500),.00004) // 10/250000
close(doseRate(100,.125),.0005) // 10/10000/2
close(doseRate(500,.25),.00001) // 40 µGy/h / 4
close(doseRate(100,.25,5),.000125) // 1 mGy/h / 4 / 2
// Exponential degradation scale 100 Gy. e^−ln(2)=1/2 and e^−2ln(2)=1/4.
close(survival(0),1)
close(survival(100*Math.LN2),.5)
close(survival(200*Math.LN2),.25)
// 16 m² × 0.9 × 5.670374e−8 × 450⁴ = 33482.991 W out.
// Ground at 200 K returns 8 × .9 × .95 × σ × 200⁴ = 620.566 W.
// Normal sunlight adds 8 × 0.1 × 1361 = 1088.8 W to one face.
close(radiatorKw(0,{vis:0}),33.482991,1e-6)
close(radiatorKw(200,{vis:0}),32.862426,1e-6)
close(radiatorKw(200,{vis:1,y:1}),31.773626,1e-6)
// At 300 K the return is 3141.614 W. Net 29252.58 W permits only
// 9750.86 W at 25% conversion, even with both wings deployed.
const live={x:0,y:-500,ready:true,running:true,length:500,volt:2000,shield:0}
const hot=reactorOutput(live,{vis:1,y:1},300)
close(hot.kw,9.75086,1e-5)
close(hot.rate,39.0034e-6,1e-10)
console.log('PASS cable section, resistive heating, soil shield, irradiation and waste heat')
