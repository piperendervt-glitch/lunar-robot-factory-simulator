import assert from 'node:assert/strict'
import {plan,futureGround} from '../src/future-plan.mjs'
import {lunarSky} from '../src/future-sky.mjs'
import {sunGrid,apronFlux} from '../src/future-sun-grid.mjs'
import {lockSources,lockVolume,lockRows} from '../src/future-lock-light.mjs'
import {penumbra} from '../src/shadows.mjs'

const sun=lunarSky(plan.utc)
const grid=sunGrid(futureGround,sun,plan),apron=apronFlux(grid,plan.airlock)
const near=(a,b,t=1e-6)=>assert.ok(Math.abs(a-b)<t,[a,b])
assert.ok(apron>.01&&apron<.03)
const lock={sun,apron}
assert.deepEqual(lockSources(lock,0),[])
for(const f of [.25,.5,1]){
 const sources=lockSources(lock,f),w=Math.min(4.7,4.86*f)
 const door=sources.filter(p=>p[3]===-1)
 near(door.reduce((s,p)=>s+p[7],0),w*2.27*apron)
 let area=0
 for(const [x,y,z,nx,ny,nz,a,flux] of sources){
  if(nx===-1)continue
  const t=(9.727-x)/sun.x
  assert.ok(t>0&&Math.abs(y+t*sun.y)<w/2)
  assert.ok(z+t*sun.z<=4.54)
  if(nz!==1){
   near(Math.hypot(y,z-2.24),3.78)
   near(a*.45*(ny*sun.y+nz*sun.z),flux)
   area+=a
  }
  // Incident power is the aperture cell projected onto the solar beam.
  near(flux/(nz===1?.3:.45),4.54*w*sun.x/144)
 }
 if(f===1)assert.ok(area>19&&area<22)
}
near(penumbra(6),.0555,.001)
near(penumbra(10),.0925,.002)
const row=76
function bake(spec){
 const data=new Float32Array(row*lockRows*16*4)
 for(const _ of lockVolume(data,row,lockRows,0,spec)){}
 return (stage,x,y,z,c)=>data[4*(x+10+row*(9*stage+y+4+lockRows*z))+c]
}
const lit=bake(lock),dark=bake({sun:{x:0,y:0,z:-1},apron:0})
for(const [x,y,z,c] of [[0,0,0,2],[4,-3,2,1],[1,0,6,154]]){
 const lamps=lit(0,x,y,z,c)
 assert.ok(lamps>0)
 near(lamps,dark(4,x,y,z,c))
 for(let i=1;i<=4;i++)assert.ok(lit(i,x,y,z,c)>lit(i-1,x,y,z,c))
}
const gain=x=>lit(4,x,0,0,2)-lit(0,x,0,0,2)
assert.ok(gain(7)>gain(4)&&gain(4)>gain(0)&&gain(0)>gain(-6))
grid.dispose()
console.log('PASS lock aperture, projected flux, penumbra and bounced light',apron)
