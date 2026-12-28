import assert from 'node:assert/strict'
import * as T from 'three'
import {pack} from '../src/assemblies.mjs'
import {plan} from '../src/future-plan.mjs'
import {signLayout,stationSigns} from '../src/future-signs.mjs'

const board=signLayout(plan).find(q=>q.key==='board')
const metal=new T.MeshStandardMaterial()
const kit={metal,boardMetal:new T.MeshBasicMaterial({side:T.DoubleSide}),
 mesh(draw){return new T.Mesh(pack(draw),metal)}}
function cabinet(){
 const previous=globalThis.document,ctx=new Proxy({},{get:()=>()=>{}})
 globalThis.document={createElement:()=>({getContext:()=>ctx})}
 try{
  const {root}=stationSigns(plan,kit,{capabilities:{getMaxAnisotropy:()=>1}})
  return root.getObjectByName('board').children.find(o=>o.material===kit.boardMetal)
 }finally{
  if(previous===undefined)delete globalThis.document
  else globalThis.document=previous
 }
}
const stock=cabinet(),g=stock.geometry
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+' / '+b)
const ray=new T.Raycaster()
function depth(y,z){
 ray.set(new T.Vector3(-1,y,z),new T.Vector3(1,0,0))
 return -ray.intersectObject(stock)[0].point.x
}
// Both fastener rows bear on the two uprights, right over the posts.
for(const {u} of board.feet){
 near(depth(u,.1),.192)
 const weld=depth(u+.058,.002)
 assert.ok(weld>.132&&weld<.136)
 for(const z of [-.35,.35]){
  near(depth(u,z),.283)
  near(depth(u+.034,z),.26)
  near(depth(u+.1,z),.252)
 }
}
// The A has straight sloping sides and a bridge in the crossbar.
// Sample along the whole diagonal, not just at seven text rows.
for(let i=0;i<60;i++){
 const z=(i-30)*.0035,y=.198+.0525-z*.065/.228
 near(depth(y-.002,z),.136)
 near(depth(y+.002,z),.139)
}
near(depth(.198,-.041),.139)
near(depth(.210,-.041),.136)
// The zero has two circular ends with narrow supporting bridges.
for(const s of [-1,1])for(let j=0;j<18;j++){
 const a=.2+j*.07
 for(const r of [.072,.076])near(depth(s*r*Math.cos(a),.04+r*Math.sin(a)),r<.074?.136:.139)
}
near(depth(0,.09),.139)
near(depth(-.198,0),.136)
near(depth(-.224,0),.139)
// The conduit has a terminal, two pairs of clips and a cable gland.
near(depth(1.24,.055),.230)
near(depth(1.24,-.051),.201)
for(const z of [-.15,-.457])near(depth(1.24,z),.194)
for(const y of [.87,.32])near(depth(y,-.528),.194)
near(depth(0,-.528),.211)
const {position:p,normal:n,weather,dust}=g.attributes
let upper=0,lower=0,flange=0,high=0
for(let i=0;i<p.count;i++){
 const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
 assert.ok(Math.abs(x)<.36&&Math.abs(y)<2.06)
 near(new T.Vector3().fromBufferAttribute(n,i).length(),1)
 if(n.getX(i)<-.99&&Math.abs(x+.124)<1e-6){
  if(z<-.5)lower+=dust.getX(i)
  if(z>.5)upper+=dust.getX(i)
 }
 if(n.getZ(i)>.99&&x<-.191&&dust.getX(i)>.3)flange++
 if(weather.getX(i)>.2)high++
}
assert.ok(upper>0&&lower>upper&&flange>0&&high>0)
console.log('PASS timetable rear stiffeners, welds, bolt heads, recessed assembly number and dust')
