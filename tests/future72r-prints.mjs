import assert from 'node:assert/strict'
import {printing,pressureMap,trackRange} from '../src/track-surface.mjs'
import {pressureChanges} from '../src/sim-bridge.mjs'
import {terrainState,pressed} from '../src/terrain.mjs'
import {updateTracks} from '../src/future-tracks.mjs'
import {suspension} from '../src/future-suspension.mjs'

const gpu=new Map()
let patched=0,area=0,total=0
let target,n=0
const gl={UNPACK_ROW_LENGTH:1,HALF_FLOAT:2,UNSIGNED_BYTE:3,
 pixelStorei(key,v){if(key===1)n=v},
 texSubImage2D(_,level,x,y,w,h,format,type,data,offset){
 assert.equal(offset,y*n+x)
 assert.equal(target.image.width,n)
 assert.equal(target.image.data,data)
 assert.equal(type,data.BYTES_PER_ELEMENT===2?2:3)
 assert.ok(x>=0&&y>=0&&x+w<=n&&y+h<=n)
 const image=gpu.get(target).bytes
 for(let j=offset;j<offset+h*n;j+=n)image.set(data.subarray(j,j+w),j)
 area+=w*h
 total+=n*n
 patched++
}}
const renderer={getContext:()=>gl,state:{activeTexture(){},bindTexture(_,t){target=t}},
 properties:{get:t=>({__webglTexture:t,__version:gpu.get(t)?.version})}}
const a=printing(renderer),b=pressureMap(trackRange,renderer)
const shader={uniforms:{}},site={terrain:terrainState()}
a.bind(shader)
for(const d of [32,32.12,32.44,32.51,33.68,33.88,34,34.2,34.34,34.5,33.9]){
 const car=suspension(d)
 updateTracks(site,{car})
 const t=site.terrain
 for(let i=-50;i<=50;i++)for(let j=-16;j<=16;j++){
  const x=car.x+i*.088,y=car.y+j*.087
  assert.equal(site.wheelCover(x,y),pressed(site,x,y)>500)
 }
 a.update(t.pressure,car,2,site)
 b.update(t,0,0,pressureChanges.get(t.pressure))
 assert.equal(n,0)
 for(const tex of [shader.uniforms.uPrint.value,b.texture]){
  const {data}=tex.image
  if(gpu.get(tex)?.version!==tex.version)gpu.set(tex,{bytes:data.slice(),version:tex.version})
  assert.deepEqual(gpu.get(tex).bytes,data)
 }
}
assert.ok(patched>4&&area<total/2)
console.log('PASS 72r partial tyre and pressure uploads agree with full maps',patched,area,total)
