import assert from 'node:assert/strict'
import {podMass} from '../src/ryugu-pickup.mjs'
import {sampleSpecies} from '../src/ryugu-surface.mjs'

// By hand, 12 g of C carry 32 g of O in CO2, 14 g N carry 3 g H
// in NH3, and 32 g S carry 2 g H in H2S. Water is already H2O.
// 0.100 + 0.044 + 0.017 + 0.034 = 0.195 kg. 4 + 0.195 = 4.195.
// 0.250 + 0.220 + 0.034 + 0.102 = 0.606 kg. 8 + 0.606 = 8.606.
// 1.000 + 1.100 + 0.170 + 0.170 = 2.440 kg. 64 + 2.440 = 66.440.
for(const [podDry,water,carbon,nitrogen,sulfur,dioxide,ammonia,sulfide,total] of [
 [4,.1,.012,.014,.032,.044,.017,.034,4.195],
 [8,.25,.060,.028,.096,.220,.034,.102,8.606],
 [64,1,.300,.140,.160,1.100,.170,.170,66.44]
]){
 const p=sampleSpecies({water,carbon,nitrogen,sulfur})
 const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-12,a+' vs '+b)
 near(p.water,water);near(p.co2,dioxide);near(p.nh3,ammonia);near(p.h2s,sulfide)
 const cargo=p.water+p.co2+p.nh3+p.h2s
 near(podMass({podDry,cargo}),total)
}
console.log('PASS 41 sealed shell, individual compounds and gross mass')
