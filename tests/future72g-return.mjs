import assert from 'node:assert/strict'
import {plan} from '../src/future-plan.mjs'
import {sunGrid} from '../src/future-sun-grid.mjs'
import {apronLight,footprint} from '../src/future-apron-light.mjs'
import {reflectors} from '../src/future-reflectors.mjs'

// One sunlit slope sample 40 m east of a horizontal receiver, beyond
// the original survey. Average rise 1/4. At zero solar elevation the
// 16 x 16 m footprint presents exactly 64 square metres to the Sun.
const empty={lamps:[],terraces:[],homes:[],greenhouses:[],hall:{x:500,y:-1900,z:0,width:4,length:4,height:1}}
const survey=sunGrid(x=>Math.max(0,3+(x-1008)/4),{x:-1,y:0,z:0},empty)
const slope={patches:[],shaded:(x,y)=>x!==1008||y!==-1888}
const {x,y,step,w,h}=footprint
const k=(968-x)/step+w*(-1888-y)/step
const measured=apronLight(survey,empty,slope)[k]
const normal=Math.hypot(.25,1),area=256*normal,d2=40**2+3**2
const expected=136000*.151*64*3*(10-3)/normal/(d2*(Math.PI*d2+area))
assert.ok(Math.abs(measured-expected)<1e-5)
const screen={x:988,y:-1888,z:0,width:12,length:8,height:6}
assert.equal(apronLight(survey,{...empty,hall:screen},slope)[k],0)
assert.equal(apronLight(survey,empty,{patches:[],shaded:()=>true})[k],0)
survey.dispose()
for(const p of plan.route){
 assert.ok(x+step<=p.x&&p.x<=x+step*(w-2))
 assert.ok(y+step<=p.y&&p.y<=y+step*(h-2))
}

const patches=reflectors(plan.car)
assert.ok(patches.length<=40*6) // trailing row at headset resolution
for(const {position:[a,b,c,A],normal:[u,v,t,rho]} of patches){
 assert.ok(Math.hypot(a,b)<3&&c>plan.car.sink&&A>0)
 assert.ok(Math.abs(Math.hypot(u,v,t)-1)<1e-10&&rho>0&&rho<=1)
}
// A tread underside 0.661 x 0.24 m sees a full lower hemisphere.
// Its projected solid angle, divided by pi at 1 m, equals the ratio
// r²/(1+r²) for the equivalent disk of radius sqrt(A/pi).
const lower=patches.filter(p=>p.normal[2]===-1)
assert.equal(lower.length,4)
for(const {position:[,,,A],normal:[,,,rho]} of lower){
 const flux=1000*rho*A/(Math.PI+A)
 assert.ok(Math.abs(flux-12.739)<.005)
}
console.log('PASS soil return beyond the apron, lx',measured,'hand',expected,'moving patches',patches.length)
