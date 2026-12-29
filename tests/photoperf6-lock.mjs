import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {DataUtils,Mesh,MeshStandardMaterial,NearestFilter,LinearFilter,PerspectiveCamera,Scene} from 'three'
import {prepareView} from '../src/prepare-view.mjs'
import {airlock} from '../src/future-airlock.mjs'
import {pack} from '../src/assemblies.mjs'
import {withDetail} from '../src/mesh.mjs'
import {plan} from '../src/future-plan.mjs'
import {fixtureMaps} from '../src/future-lock-fixed.mjs'
import {diffusers} from '../src/future-airlock-spec.mjs'
import {lockShader} from '../src/future-lock-light.mjs'
import {packFinish} from '../src/scan-assets.mjs'

const bytes=readFileSync(new URL('../src/tex/lock-paths.bin',import.meta.url))
const {stripWeights,fixtureShade,aisleShade}=fixtureMaps(bytes)
assert.equal(stripWeights.minFilter,LinearFilter)
assert.equal(fixtureShade.magFilter,NearestFilter)
assert.equal(aisleShade.magFilter,NearestFilter)
const {data,width,height}=stripWeights.image
// Check the inverse-square and projected-area factors in the same units
// as the original eight midpoint samples. Includes both ends of each row.
for(const y of [0,1,87,418,height-1])for(const x of [0,8,137,955,width-1]){
 const dx=20**(x/(width-1))-1,r=.1*(81**(y/(height-1))-1)
 for(let i=0;i<4;i++){
  const v=DataUtils.fromHalfFloat(data[(y*width+x)*4+i])
  const d=(dx+(i-1.5)*diffusers.length/4)**2+r*r
  const ratio=v**4*Math.max(.000001,d*(d+diffusers.length*.073/(4*Math.PI)))
  assert.ok(Math.abs(ratio-1)<.0021)
 }
}
const at=(x,y,z)=>fixtureShade.image.data[x+400*(y+160*z)]
assert.equal(at(200,80,30),21,'all three ceiling lights clear in the centre')
for(const [i,col] of [40,200,360].entries())for(const dx of [-2,1])
 assert.equal((at(col+dx,8,76)>>(2*i))&3,2,'narrow shadow at rib and lamp station')
for(const [texture,count] of [[fixtureShade,3],[aisleShade,5]]){
 const codes=new Uint8Array(4),pixels=texture.image.data
 for(let i=0;i<pixels.length;){
  let v=pixels[i++]
  if(count===5)v+=256*pixels[i++]
  for(let k=0;k<count;k++){codes[v&3]=1;v>>=2}
  assert.equal(v,0)
 }
 assert.deepEqual([...codes],[1,1,1,0])
}
const room=airlock(plan.airlock,{mesh(fn,fine=true){return new Mesh(fine?withDetail(()=>pack(fn)):pack(fn),new MeshStandardMaterial())}})
const [shell,deck,a,b]=room.root.children
for(const o of [shell,deck,a,b]){
 const {lockChart,position}=o.geometry.attributes
 assert.equal(position.count,lockChart.count)
 const ids=new Set()
 for(let i=0;i<lockChart.count;i+=3){
  ids.add(lockChart.getX(i))
  assert.equal(lockChart.getX(i),lockChart.getX(i+1))
  assert.equal(lockChart.getX(i),lockChart.getX(i+2))
 }
 assert.deepEqual(ids,new Set(o===shell?[1,2,4]:o===deck?[1,3,4]:[0]))
}
room.open(.7)
assert.ok(a.position.y<0&&b.position.y>0)
const depth=shell.userData.depthPrograms()[0]
assert.equal(depth.geometry,shell.geometry)
assert.equal(depth.material.colorWrite,false)
assert.equal(depth.material.depthWrite,true)
const A=Uint8Array.of(5,7,11,255,13,17,19,255),B=Uint8Array.of(23,29,31,255,37,41,43,255)
packFinish(A,B)
assert.deepEqual([...A],[5,7,11,23,13,17,19,37])
assert.deepEqual([...B],[23,29,31,255,37,41,43,255])
assert.doesNotMatch(lockShader(),/fixtureShade|stripWeights/)
assert.match(lockShader(true),/mapped\?moving:visible\[i\]/)
// Check first-batch order without a WebGL context. Reuse the real
// surfaces and give the walker and a short pass distinct sentinels.
function firstBatch(isPresenting){
 const queue=[],programs=[]
 const renderer={
  xr:{isPresenting},info:{programs},getRenderTarget(){},setRenderTarget(){},
  properties:{get:()=>({currentProgram:{}})},
  compile(batch){batch.traverse(o=>{queue.push(o);programs.push({})})}
 }
 const walker={material:{userData:{head:{}}}},short={material:{}}
 const job=prepareView(renderer,true)
 job.collect(new Scene(),new PerspectiveCamera(),null,[shell,deck,walker,...Array.from({length:6},()=>({...short}))])
 const run=job.submit()
 run.next()
 run.return()
 assert.equal(queue.length,5)
 return queue
}
const warm=firstBatch(true)
assert.ok(warm.includes(shell)&&warm.includes(deck))
assert.ok(warm[2].material.userData.head)
assert.ok(firstBatch(false).every(o=>!o.geometry&&!o.material.userData))
console.log('Airlock receiver charts, transfer, visibility, paired stock and depth OK')

