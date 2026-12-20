import assert from 'node:assert/strict'
import {membrane,airMass,gasPressure,gasLoss,leakRate,replenish,roomHeat,roomWatts,heatRejection,
 saturation,humidity,operatingRisk,mixShare} from '../src/habitat-physics.mjs'
import {habitatDose} from '../src/habitat.mjs'

const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-9,a+' ≠ '+b)

// Cylinder half cut, 2rLp = 2LT. T = 100×1, 70×.9, 34.45×.8.
// Dividing kN/m by wall thickness in mm gives MPa directly.
for(const [p,r,mm,T,stress] of [[100,1,2,100,50],[70,.9,1.5,63,42],[34.45,.8,.4,27.56,68.9]]){
 const q=membrane(p,r,mm)
 close(q.hoop,T);close(q.axial,T/2);close(q.stress,stress)
}

// Chose V so that pV/(8.314 T) is .5, .25 and 1 kmol.
// nO2 × 32 kg/kmol, nN2 × 28 kg/kmol. Reverse from partial pressures.
for(const [p,V,T,f,o,n] of [
 [100,12.471,300,.21,3.36,11.06],
 [70,8.314,280,.30,2.4,4.9],
 [34,83.14,340,1,32,0]
]){
 const q=airMass(p,V,T,f)
 close(q.o,o);close(q.n,n)
 close(gasPressure({o,n,volume:V,kelvin:T,co2:0,vapour:0}),p)
}

// One, two and three half-lives. Of 8 kg, 4, 2 and 1 kg remain.
// Refill limited in turn by the set point, the stock and the pump.
for(const [s,loss,stock,flow,added] of [[1,4,8,8,4],[2,6,3,8,3],[3,7,8,2,2]]){
 close(gasLoss(8,s,Math.LN2),loss)
 close(replenish(8-loss,8,stock,flow),added)
}
close(leakRate()*86400,.002)
close(leakRate(true)-leakRate(),.003)
close(leakRate(false,true)-leakRate(),.25)

// At C/U × ln 2 the room is halfway to terrain + W/U.
// 1 g/s LOX takes 420 W, 30 W rejected at the manifold. At 20 mg/s
// the humidifier absorbs 50 W, the condenser returns the same amount.
close(roomWatts(0,.92,0,450,.06,.0012,60),420)
close(roomWatts(150,.10,300,0,0,-.0012,60),0)
close(roomWatts(100,.07,0,0,.00006,0,60),169.58)
// 300→100 K, 230→330 K and 320→240 K.
close(roomHeat(300,100,0,75000*Math.LN2),200)
close(roomHeat(230,130,240,75000*Math.LN2),280)
close(roomHeat(320,300,-72,75000*Math.LN2),280)
// .9 × sigma × area, times (1, 16−.5 and 0) × 10^8 K^4.
close(heatRejection(100,0,1),5.1033366)
close(heatRejection(200,100,2),5.1033366*31)
close(heatRejection(100,200,1),0)
// 293 K, 17.3 g per m³ saturated. Dry, half and fully saturated.
for(const [v,g,rh] of [[1,0,0],[2,17.3,.5],[4,69.2,1]]){
 close(saturation(v,293),v*.0173)
 close(humidity({vapour:g/1000,volume:v,kelvin:293}),rh)
}
// At fixed V/T per bay the shared gas divides 1:2:1.
for(const [v,t,f] of [[1,200,.25],[3,300,.5],[1.5,300,.25]])close(mixShare(v,t,.02),f)
// Fire index: same total pressure, O2 ×1, ×2, ×3. Reducing N2
// reduces the decompression proxy and the operator's exit allowance.
for(const [o2,fire,n] of [[.21,1,80.04675],[.42,4,58.7685],[.63,9,37.49025]]){
 const risk=operatingRisk({kpa:101.325,o2})
 close(risk.fire,fire);close(risk.minutes,8+2*n);close(risk.decompression,n/34.45)
}
// 0, 1, 2 half-layers of GCR and 0, 4, 8 half-layers of solar particles.
for(const [m,u,flare] of [[0,13,30000],[.5,6.5,1875],[1,3.25,117.1875]]){
 close(habitatDose({},null,m)*1e6,u);close(habitatDose({},null,m,true)*1e6,u+flare)
}
console.log('PASS membrane, gas mass and pressure, leakage, refill, heat, humidity, mixing, egress indices and dose')
