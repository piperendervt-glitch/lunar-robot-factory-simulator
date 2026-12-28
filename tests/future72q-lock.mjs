import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {DataUtils,LinearFilter,Float32BufferAttribute} from 'three'
import {inflateSync} from 'node:zlib'
import {SENSOR,printAim} from '../src/exposure.mjs'
import {lockDirect,lockAtlas,changeover} from '../src/future-lock-atlas.mjs'
import {diffusers,halfDoor,travel} from '../src/future-airlock-spec.mjs'
import {liveOptics,whiteNits} from '../src/future-lock-fixtures.mjs'

const asset=type=>readFileSync(new URL('../src/tex/lock.'+type,import.meta.url))
const payload=asset('bin'),audit=JSON.parse(asset('json'))
assert.equal(createHash('sha256').update(payload).digest('hex'),audit.sha256)
assert.equal(liveOptics.length,3)
const escape=inflateSync(readFileSync(new URL('../src/tex/lock-escape.bin',import.meta.url)))
assert.ok(escape.some(q=>q<32)&&escape.some(q=>q===255))
assert.ok(liveOptics.every(({s})=>s===-1))
assert.deepEqual(liveOptics.map(({x})=>x).sort((a,b)=>a-b),[-8,0,8])
assert.ok(Math.abs(Math.PI*whiteNits*diffusers.length*.073-8000)<1e-6)
const step=.75
const direct=readFileSync(new URL('../src/tex/lock-direct.bin',import.meta.url))
assert.equal(createHash('sha256').update(direct).digest('hex'),audit.directSHA256)
const panels=lockDirect(direct)
const {width:w,height:h,data:codes}=panels.image
assert.deepEqual([w,h,codes.length],[1024,1200,4*1024*1200])
assert.equal(panels.magFilter,LinearFilter)
assert.equal(panels.minFilter,LinearFilter)
for(const pitch of [20/w,3.881*4.4/864,6.4/336])assert.ok(pitch>=.015&&pitch<=.02)
// Integrate the decoded channels independently over barrel and deck,
// comparing with receiver quadrature and forward photons at each fixture.
assert.equal(audit.charts.length,2)
for(const [chart,{forward,reverse}] of audit.charts.entries()){
 const [first,end,area]=chart?[864,h,20*6.4]:[0,864,20*4.4*3.881]
 for(let i=0;i<liveOptics.length;i++){
  let sum=0
  for(let p=first*w*4+i;p<end*w*4;p+=4)sum+=codes[p]
  const measured=step*sum*area/(w*(end-first))
  assert.ok(measured>0)
  assert.ok(Math.abs(measured/reverse[i]-1)<.01)
  assert.ok(Math.abs(measured/forward[i]-1)<.02)
 }
}
// At the clear centreline of the deck each fixture subtends a small
// angle. Collapsing its area to the centre gives E = flux*cos(a)*cos(b)
// / (pi*r^2), within 2% for 1.38 m strips more than 5 m away.
for(const [i,{at:[x,y,z],normal:[,ny,nz]}] of liveOptics.entries()){
 const centre=Math.floor((x+10)*w/20),row=864+336/2
 let sum=0
 for(let u=-2;u<=2;u++)for(let v=-2;v<=2;v++)sum+=codes[i+4*(centre+u+w*(row+v))]
 const expected=16000/Math.PI*z*(-y*ny-z*nz)/(y*y+z*z)**2
 assert.ok(Math.abs(step*sum/25/expected-1)<.02)
}
const label=new Float32BufferAttribute([3,1,4,0],4),frontLux=new Float32BufferAttribute([5],1)
const display=changeover({root:{getObjectByName:()=>({children:[{geometry:{attributes:{label,frontLux}}}]})},update(){}})
for(const [time,x] of [[6.85,1],[6.99,0],[7,0],[7.04,0],[7.15,1],[6,1]]){
 display.update(null,{time})
 assert.equal(label.getZ(0),4*x)
 assert.equal(frontLux.getX(0),5*x)
}
const map=lockAtlas(payload)
const {width,height,depth,data}=map.image
assert.deepEqual([width,height,depth],[512,712,5])
assert.equal(map.minFilter,LinearFilter)
assert.equal(map.magFilter,LinearFilter)
for(const pitch of [20/width,3.881*4.4/432,6.4/168])assert.ok(pitch>=.02&&pitch<=.04)
const lux=(x,y,k=0)=>{
 const p=4*(x+width*(y+height*k))
 let E=[.2126,.7152,.0722].reduce((sum,w,i)=>sum+w*DataUtils.fromHalfFloat(data[p+i]),0)*136000/SENSOR
 // A single 4 cm texel covers 2 by 2 direct samples. Grid cells
 // below the two charts hold probes, with no panel first leg.
 if(y<600)for(let i=0;i<2;i++)for(let j=0;j<2;j++){
  const q=4*(2*x+i+w*(2*y+j))
  E+=(codes[q]+codes[q+1]+codes[q+2])*step/4
 }
 return E
}
function patch(x,y,k){
 let sum=0
 for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++)sum+=lux(Math.floor(x)+i,Math.floor(y)+j,k)
 return sum/25
}
// Average 5 x 5 texels under the central strip and in the shadow
// where the dry-end rib at x=-8 meets the crown service tray.
const strip=liveOptics.find(({x})=>x===0).at
const deck=patch((strip[0]+10)*width/20,516+strip[1]*168/6.4,0)
const corner=patch((-8+10)*width/20,432*(.5+.25/4.4),0)
assert.ok(corner>0&&deck/corner>=30,[deck,corner])

// The lamp run and each aperture run are independent. Only the latter
// scale with the width visible through the sliding leaves.
assert.equal(audit.lumens.length,depth)
let last=0,maxError=0
for(const [k,{source,absorbed,escaped}] of audit.lumens.entries()){
 assert.ok(source>0&&absorbed>0&&escaped>=0)
 maxError=Math.max(maxError,Math.abs(source-absorbed-escaped)/source)
 if(k){
  const relativeWidth=Math.min(halfDoor,k*travel/4)/halfDoor
  assert.ok(Math.abs(source/audit.lumens.at(-1).source-relativeWidth)<.001)
 }
 const floor=patch(width/2,516,k)
 assert.ok(floor>last)
 last=floor
 // Incoming flux in a single cell at (0.25,0.25,2.25), six cardinal faces.
 const faces=Array.from({length:6},(_,i)=>lux(20+i*40,600+2*16+8,k))
 assert.ok(faces.every(v=>Number.isFinite(v)&&v>0))
 assert.ok(Math.max(...faces)>Math.min(...faces)*1.4)
}
assert.ok(maxError<.02,maxError)
map.dispose()
panels.dispose()
console.log('PASS baked lock, deck and corner lux',deck,corner,'ratio',deck/corner,'max flux error',maxError)

// A two-stop highlight should not pin a dark field at maximum gain.
const dim=2**printAim(14,12,48)
assert.ok(dim<512&&dim>256)
assert.ok(2**printAim(14,6,24)>dim)
assert.equal(printAim(7,15,3000),7)
