import assert from 'node:assert/strict'
import * as T from 'three'
import {geometry} from '../src/mesh.mjs'
import {newWorm,carPoses,breakCar,wormEnd} from '../src/worm.mjs'
import {newPillar} from '../src/pillar.mjs'
import {WORM} from '../src/mapping-spec.mjs'
import {mappingPose,local,gait} from '../src/mapping-pose.mjs'
import {mappingView} from '../src/mapping-view.mjs'
import * as W from '../src/worm-shapes.mjs'
import * as P from '../src/pillar-shapes.mjs'
import {inspect} from '../src/selection.mjs'
import {Parts,Placement} from '../src/ray-scene.mjs'

const {abs,cos,sin,hypot,PI}=Math
const check=(a,b,d=.003)=>assert.ok(abs(a-b)<=d,a+' vs '+b+' ±'+d)
const distance=(p,q)=>hypot(p[0]-q[0],p[1]-q[1],p[2]-q[2])
const same=(a,b,d=.002)=>check(distance(a,b),0,d)
const flat=()=>0,slope=(x,y)=>.2*x-.065*y,bumpy=(x,y)=>.018*sin(5*x)*cos(4*y)
const world=(t,p)=>({t:0,terrain:{estimated:true},mapping:{worms:t?[t]:[],pillars:p?[p]:[],left:[]}})
function bounds(draw,include=()=>true){
 const a=geometry(draw),box=new T.Box3()
 for(let i=0;i<a.length;i+=6){
  const x=a[i],y=a[i+1],z=a[i+2]
  if(include(x,y,z))box.expandByPoint(new T.Vector3(x,y,z))
 }
 assert.ok(!box.isEmpty())
 const {x,y,z}=box.getSize(new T.Vector3())
 return {x,y,z,min:box.min,max:box.max}
}
function size(fn,x,y,z){
 const b=bounds(fn)
 check(b.x,x)
 check(b.y,y)
 check(b.z,z)
 return b
}
for(const head of [false,true]){
 const b=size(()=>W.blanket(0,head),head?.56:.25,head?.30:.24,.17)
 check(b.min.z,.09)
 check(b.max.z,.26)
}
size(()=>W.wheel(0),.26,.08,.26)
size(()=>W.wheel(0,true),.4,.12,.4)
size(()=>W.spike(0),.022,.022,.35)
check(bounds(()=>W.spike(0),(x,y,z)=>z<.28).x,.006)
const cone=bounds(()=>W.cone(0))
check(cone.x,.08)
check(bounds(()=>W.cone(0),x=>x===0).z,.075)
check(bounds(()=>W.cone(0),x=>x>.079).z,.045)
check(bounds(()=>W.socket(0),(x,y,z)=>x>=0&&z<.075).y,.15)
size(()=>W.hose(0),.55,.075,.075)
size(()=>P.column(0,false),.24,.24,1.15)
size(()=>P.column(0,true),.20,.20,1.52)
size(()=>P.waist(0),.34,.34,.24)
size(()=>P.lantern(0),.36,.36,.22)
check(bounds(()=>P.aerial(0)).z,.35)
const low=size(()=>P.panel(0,false),.014,.28,1)
const high=size(()=>P.panel(0,true),.014,.28,1)
check(high.min.x-low.max.x,.015,.0001)
assert.ok(high.min.z>low.max.z)
assert.ok(high.min.z-1.05<low.max.z)
check(high.z*high.y+low.z*low.y,.56)

function verify(cars,h){
 for(const [i,p] of cars.entries()){
  for(const {p:q,side,steer} of p.wheels){
   const foot=q.map((x,j)=>x-.13*p.Z[j])
   check(foot[2],h(foot[0],foot[1]),.005)
   const inside=(p.head?.25:.18)-.04*cos(steer)-.13*abs(sin(steer))
   assert.ok(inside>=(p.head?.15:.12)-.001)
   assert.ok(inside>=(p.head?.11:.10)+.011-.001)
   assert.ok(side===1||side===-1)
  }
  for(const q of p.spikes)check(q[2]-h(q[0],q[1]),.13*p.up-.1,.003)
  if(!p.lift){
   const q=local(p,0,0,.09)
   check(q[2],h(q[0],q[1]),.01)
  }
  if(!p.hose)continue
  same(p.hose[0],local(p,.125,0,.175))
  const nose=p.hose.at(-1).map((x,j)=>x+.08*p.cone[j])
  if(!p.free)same(nose,local(cars[p.to??i-1],-.125,0,.175))
  let d=.08
  for(const [j,q] of p.hose.entries()){
   if(j)d+=distance(q,p.hose[j-1])
   assert.ok(q[2]>=h(q[0],q[1])+.0375)
   for(const other of [p,cars[i-1]])for(const {p:a} of other?.wheels||[]){
    assert.ok(distance(a,q)>.13+.0375-.001)
   }
  }
  assert.ok(d>=.40&&d<=.70,'hose '+d)
 }
}
