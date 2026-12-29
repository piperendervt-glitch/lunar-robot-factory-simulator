// A moving receiver outside the old building mask must see the same
// illuminated patch as the road. All units here are metres and lux.
import assert from 'node:assert/strict'
import {DataUtils,Mesh,PlaneGeometry,Float32BufferAttribute} from 'three'
import {SENSOR} from '../src/exposure.mjs'
import {sunGrid} from '../src/future-sun-grid.mjs'
import {apronLight,footprint,shoulderHeight} from '../src/future-apron-light.mjs'
import {wallVolume,storeReturn} from '../src/future-wall-light.mjs'
import {terminalLight,terminalGrid} from '../src/future-terminal-light.mjs'

const close=(a,b,tol=1e-4)=>assert.ok(Math.abs(a-b)<tol,[a,b])
const plan={terraces:[],lamps:[],homes:[],greenhouses:[],
 hall:{x:600,y:-2040,z:-192,width:12,length:8,height:9}}
const table=sunGrid(()=>-192,{x:0,y:-1,z:0},plan)
const {x,y,step,w,h}=footprint
const i=15,j=47,k=i+j*w,X=x+i*step,Y=y+j*step
const patch={x:X,y:Y+80,z:-172,nx:0,ny:-1,nz:0,area:144,flux:37}
const sky={patches:[patch],shaded:()=>false}
const grid=apronLight(table,plan,sky)
const volume=wallVolume(plan,sky.patches,table)
const {width,height,depth,data}=volume.image
const existing=data.slice(0,data.length/2)
storeReturn(volume,grid)
assert.deepEqual(data.subarray(0,existing.length),existing)
const decode=(i,j,l,c)=>DataUtils.fromHalfFloat(data[4*(i+width*(j+height*l))+c])*136000/SENSOR
for(const layer of [0,1]){
 const z=20-layer*shoulderHeight,d=80*80+z*z
 const gain=136000*patch.flux*80/(d*(Math.PI*d+patch.area))
 const at=6*(k+layer*w*h),expected=[0,80*gain,z*gain,0,0,0]
 for(let c=0;c<6;c++){
  close(grid.axes[at+c],expected[c])
  // The boundary row is shared by the two 8 m survey strips.
  const l=depth/2+1+layer+(c>=3?2:0)
  close(decode(i,j,l,c%3),expected[c],.25)
  close(decode(i,0,l+4,c%3),expected[c],.25)
 }
 if(!layer){
  close(grid[k],z*gain)
  assert.ok(.6*grid.axes[at+2]>.1345*grid[k])
 }
}
// No hidden floor or constant light. An intervening roof screens
// both the road and a standing wearer, as does a turned-away wall.
const roof={x:X,y:Y+40,z:-192,width:12,length:12,height:20}
for(const dark of [apronLight(table,{...plan,hall:roof},sky),
 apronLight(table,plan,{...sky,patches:[{...patch,ny:1}]}),
 apronLight(table,plan,{...sky,patches:[]})]){
 assert.equal(dark[k],0)
 for(const q of [k,k+w*h])assert.ok(dark.axes.subarray(6*q,6*q+6).every(t=>t===0))
}
volume.dispose()
table.dispose()

// Above-horizon sunlit soil contributes on the rising side alone.
const hill=sunGrid(x=>Math.max(0,3+(x-1008)/4),{x:-1,y:0,z:0},plan)
const soil=apronLight(hill,plan,{patches:[],shaded:(a,b)=>a!==1008||b!==-1888})
const edge=(968-x)/step+w*(-1888-y)/step
close(soil.axes[6*edge+2],soil[edge])
close(soil.axes[6*edge],soil[edge]*40/3)
assert.equal(soil.axes[6*edge+3],0)
hill.dispose()

// A rotated white wall in the separate terminal grid. No light from
// the painted face after sunset. The temporary projection must leave
// the original vertex coordinates and plate transform intact.
const light={x:0,y:-1,z:0},plain=sunGrid(()=>-100,light,plan)
const g=new PlaneGeometry(6,6).toNonIndexed()
g.setAttribute('color',new Float32BufferAttribute(new Float32Array(18).fill(.6),3))
const source=new Mesh(g)
source.castShadow=true
source.rotation.x=Math.PI/2
source.position.set(terminalGrid.x+12,terminalGrid.y+12,-96.5)
const original=g.attributes.position.array.slice()
const pad=terminalLight(plain,light,source),cell=12+terminalGrid.w*6
assert.ok(pad[cell]>0)
close(pad[cell],pad.axes[6*cell+2])
assert.ok(pad.axes[6*cell+1]>pad[cell])
source.visible=false
assert.deepEqual(terminalLight(plain,light,source),pad)
assert.equal(terminalLight(plain,{...light,lit:0},source)[cell],0)
assert.deepEqual(original,g.attributes.position.array)
plain.dispose()
g.dispose()
source.material.dispose()
console.log('PASS P6b directional return, wall, soil, height, occlusion and terminal',grid[k],pad[cell])
