import assert from 'node:assert/strict'
import {tourPrint} from '../src/sensor.mjs'

const y=l=>255*tourPrint(l)
for(let i=0;i<=4096;i++){
 const l=i/4096,x=Math.sqrt(l),z=.85*x
 assert.ok(Math.abs(y(l)-255*z*(z+.044)/((z+.010)*(1+x)))<1e-10)
}
const h=1e-6
assert.ok(Math.abs((y(1+h)-2*y(1)+y(1-h))/h)<.0001)
for(const [l,a,b] of [[2,138,142],[4,163,169],[8,187,193],[16,206,212],[64,228,234],[1e9,240,245]]){
 assert.ok(y(l)>=a&&y(l)<=b)
}
// The linear-light slope must keep falling, even through the brightest
// half-float samples at the tour's exposure ceiling.
let last=Infinity
for(let i=0;i<15*2048;i++){
 const l=2**(i/2048),end=2**((i+1)/2048),slope=(y(end)-y(l))/(end-l)
 assert.ok(slope>0&&slope<=last)
 last=slope
}
console.log('PASS unchanged toe, tangent, daylight levels and concavity')
