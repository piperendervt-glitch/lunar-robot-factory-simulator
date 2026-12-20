import assert from 'node:assert/strict'
import {wheel} from '../src/physics.mjs'
import {roadFactor} from '../src/terrain.mjs'
import {roadSoil,roadPreference} from '../src/traverse.mjs'

const close=(a,b,tol=1e-10)=>assert.ok(Math.abs(a-b)<tol,a+' ≠ '+b)
// 0.005 per completed passage. A blade pass retains its legacy 2x
// modulus. On paving, k = 8 k0, K = .009 m and the cost credit is .25.
for(const [passes,kc,kphi] of [[1,1407,824100],[4,1428,836400],[8,1456,852800]]){
 const q=roadSoil(roadFactor({terrain:{passes:{0:passes}}},0,0))
 close(q.kc,kc);close(q.kphi,kphi,1e-8)
}
// With Bekker n=1 and 8x k, z'/z = 8^(-2/3) = 1/4.
// L'/L = 1/2, Rc'/Rc = 8 / 16 = 1/2 for each load.
const l={kind:'road',points:[{x:0,y:0,s:0},{x:10,y:0,s:10}],built:6}
const w={lines:[l]},f=roadFactor(w,1,0),soil=roadSoil(f)
close(soil.kc,11200);close(soil.kphi,6560000);close(soil.K,.009)
for(const load of [50,100,150]){
 const before=wheel(load,.1,.32,.144),after=wheel(load,.1,.32,.144,soil)
 close(after.z,before.z/4);close(after.L,before.L/2);close(after.Rc,before.Rc/2)
}
for(const [x,y,p] of [[0,.8,.25],[6,-.8,.25],[6.01,0,0],[4,.81,0],[-.01,0,0]])close(roadPreference(w,x,y),p)
console.log('PASS repeated traffic, pavement resistance and laid lane boundaries')
