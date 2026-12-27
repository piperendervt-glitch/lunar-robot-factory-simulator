import assert from 'node:assert/strict'
import {pack} from '../src/assemblies.mjs'
import {excavationFinish} from '../src/future-digger.mjs'
import {wheel} from '../src/heavy-geometry.mjs'
import {withDetail} from '../src/mesh.mjs'

// At one quarter of the way from steel 3 to tread 16 the old GPU
// interpolation selected stock 6 (white enamel) on an unpainted spoke.
const sample=(a,b,t)=>Math.floor(a*(1-t)+b*t+.5)&31
assert.equal(sample(67,80,.25),6)
for(const level of [0,1,2]){
 const g=withDetail(()=>pack(()=>wheel(level)))
 assert.equal(g.index,null)
 const {position:p,finish:f}=g.attributes
 for(let i=0;i<p.count;i++)f.setX(i,f.getX(i)|64)
 const ref=g.clone(),a=ref.attributes
 let crossed=0
 for(let i=0;i<p.count;i+=3){
  let outer=0
  for(let j=i;j<i+3;j++)if(Math.hypot(p.getX(j),p.getY(j))>=.47){
   a.color.setXYZ(j,.025,.024,.022)
   a.surf.setXY(j,.6,.78)
   outer++
  }
  if(outer>0&&outer<3)crossed++
  if(outer)for(let j=i;j<i+3;j++)a.finish.setX(j,64|16)
 }
 // Eight side triangles on each rectangular spoke or stiffener.
 assert.equal(crossed,[0,8*8,12*2*2*8][level])
 excavationFinish(g,'wheel')
 for(const [name,attr] of Object.entries(a))
  assert.deepEqual(g.attributes[name].array,attr.array,name)
 for(let i=0;i<p.count;i+=3){
  assert.equal(f.getX(i),f.getX(i+1))
  assert.equal(f.getX(i),f.getX(i+2))
 }
 ref.dispose()
 g.dispose()
}
console.log('PASS excavator spoke material IDs and continuous surface attributes')
