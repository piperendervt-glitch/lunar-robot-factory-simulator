// Actual packed vertices of the cladding seen by the tour, including
// the narrow strips exposed by setbacks between neighbouring buildings.
import assert from 'node:assert/strict'
import {pack} from '../src/assemblies.mjs'
import {plan,futureGround} from '../src/future-plan.mjs'
import {returnSpans,returnStock} from '../src/future-returns.mjs'
import {envelope} from '../src/future-terraces.mjs'
import {profileEdges} from '../src/future-cladding.mjs'

const rows=plan.terraces.map(envelope),spans=returnSpans(plan.terraces)
const {abs,min,max,round}=Math
for(const q of rows){
 const list=spans.filter(s=>s.q.x===q.x&&s.q.tier===q.tier)
 const back=list.filter(s=>!s.side)
 assert.equal(back.length,1)
 assert.equal(back[0].y,q.y+q.length/2)
 assert.ok(back[0].width>=q.width-.11)
 if(q.tier===1)assert.deepEqual(list.map(s=>s.side),[0,-1,1])
}
// West plant and upper hangar, seen from the road behind the works.
// The east side begins beyond the baffles and the neighbour's corner.
for(const x of [375,441])assert.ok(spans.some(s=>s.q.x===x&&s.side===1&&s.width>9))
const water=spans.find(s=>s.q.x===471&&!s.side)
assert.equal(water.y,-1943)
let faces=0,clearance=Infinity,deep=0,low=0
const ground=new Map()
for(const s of spans){
 const {q,side,height:h}=s
 const g=pack(()=>returnStock([s],futureGround))
 profileEdges(g,plan.terraces)
 const {position:p,normal:n,surf,datum,panelEdge}=g.attributes
 const relief=new Set()
 let reach=0,facing=0
 faces+=p.count/3
 for(const v of [p,n,surf,datum,panelEdge])assert.ok(v.array.every(Number.isFinite))
 if(side){
  const from=s.y-s.width/2,to=s.y+s.width/2
  assert.ok(from>q.y-q.length/2+(q.hangar?10:.3))
  assert.ok(to<q.y+q.length/2)
  for(const other of rows)if(other.tier===q.tier&&other.x-side*other.width/2===s.x){
   assert.ok(to<=other.y-other.length/2||from>=other.y+other.length/2||s.z>other.z+other.height)
  }
 }
 function check(x,y,z){
  const d=side?side*(x-s.x):y-s.y
  reach=max(reach,d)
  assert.ok(d>-.08&&d<1.12)
  assert.ok(z>=s.z-.001&&z<=s.z+h+.001)
  // No added geometry over the visitor entrances, shutter tracks or
  // suspended handling floor. The deepest shoe remains above head height.
  assert.ok(y>=q.y-q.length/2+(q.hangar?10:.27))
  if(d>.20){
   const key=round(x*20)*100000+round(y*20)
   if(!ground.has(key))ground.set(key,futureGround(x,y))
   clearance=min(clearance,z-ground.get(key))
  }else low=max(low,d)
 }
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
  assert.ok(abs(n.getX(i)**2+n.getY(i)**2+n.getZ(i)**2-1)<1e-5)
  check(x,y,z)
  if((side?side*n.getX(i):n.getY(i))>.9){
   relief.add(round(1000*(side?side*(x-s.x):y-s.y)))
   facing++
  }
  if(i%3===2)check((x+p.getX(i-1)+p.getX(i-2))/3,(y+p.getY(i-1)+p.getY(i-2))/3,
   (z+p.getZ(i-1)+p.getZ(i-2))/3)
 }
 assert.ok(facing>=24&&relief.size>=5,[q.x,side,facing,relief.size])
 if(h>=20)assert.ok(reach>=.95)
 if(reach>.2)deep++
 g.dispose()
}
assert.ok(clearance>2.45&&deep>rows.length)
console.log('PASS terrace returns, profile stock, party walls, door and walking clearance',
 {spans:spans.length,faces,low,deep,clearance})
