import assert from 'node:assert/strict'
import * as T from 'three'
import {geometry} from '../src/mesh.mjs'
import {newWorm,carPoses,breakCar,wormEnd} from '../src/worm.mjs'
import {newPillar} from '../src/pillar.mjs'
import {WORM} from '../src/mapping-spec.mjs'
import {mappingPose,local,gait} from '../src/mapping-pose.mjs'
import {mappingView} from '../src/mapping-view.mjs'
import {feedGeometry,feedView} from '../src/feed-view.mjs'
import * as W from '../src/worm-shapes.mjs'
import * as P from '../src/pillar-shapes.mjs'
import {inspect} from '../src/selection.mjs'
import {Parts,Placement} from '../src/ray-scene.mjs'

const {abs,cos,sin,hypot,PI}=Math
const check=(a,b,d=.003)=>assert.ok(abs(a-b)<=d,a+' vs '+b+' ±'+d)
const distance=(p,q)=>hypot(p[0]-q[0],p[1]-q[1],p[2]-q[2])
const same=(a,b,d=.002)=>check(distance(a,b),0,d)
const flat=()=>0,slope=(x,y)=>.2*x-.065*y,bumpy=(x,y)=>.018*sin(5*x)*cos(4*y)
const world=(t,p)=>({t:0,terrain:{estimated:true},mapping:{tiles:{},worms:t?[t]:[],pillars:p?[p]:[],left:[]}})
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

const worm=newWorm(1,0,0),tower=newPillar(2,0,3)
const w=world(worm,tower)
for(const h of [flat,slope,bumpy]){
 verify(mappingPose(w,h).cars,h)
 worm.leg={from:{x:-.12,y:0},x:1.88,y:0,walk:true,seconds:500}
 verify(mappingPose(w,h).cars,h)
 worm.leg=null
}
for(let t=0;t<49;t+=1/60){
 let moving=0
 for(let i=0;i<10;i++){
  const a=gait(t,i,10),b=gait(t+1/60,i,10)
  assert.ok(abs(a.step)<.075)
  check(a.step,b.step,.02)
  if(a.up>0)moving++
 }
 assert.ok(moving<=1)
}
const bend=newWorm(3,0,0)
bend.trail=Array.from({length:101},(_,i)=>{
 const a=(i-100)*.08/WORM.turn
 return [WORM.turn*sin(a),WORM.turn*(1-cos(a))]
})
verify(mappingPose(world(bend),flat).cars,flat)
for(const [size,folded,r] of [[1.8,1.8,.9],[3,1.95,.9],[5,2.15,1.2]]){
 tower.size=size
 let last
 for(let i=0;i<=3600;i++){
  tower.mast=i/3600
  const a=mappingPose(world(null,tower),bumpy).pillars[0]
  if(!i||i===3600)check(a.eye,i?size:folded)
  if(last)check(a.eye,last.eye,.02)
  assert.ok(a.panels[1][0]-a.panels[0][0]>.014)
  for(const [j,{p}] of a.wheels.entries()){
   check(p[2],bumpy(p[0],p[1])+.2,.005)
   if(!i||i===3600)check(hypot(p[0]-a.x,p[1]-a.y),i?r:.6)
   if(last)same(p,last.wheels[j].p,.02)
  }
  last=a
 }
}
for(const fault of ['radio','eye','wheel']){
 const p=mappingPose(world(null,{...tower,fault}),flat).pillars[0]
 assert.ok(!p.flash)
 assert.ok(fault==='eye'?p.dark&&p.dip:fault==='wheel'?p.wheels[0].tilt:p.aerial)
}
const repair=newWorm(6,0,0),broken=world(repair)
assert.equal(breakCar(broken,6,4),'')
let previous
for(let sec=0;sec<=238;sec++){
 repair.elapsed=sec
 const {cars}=mappingPose(broken,flat)
 if(previous)for(const [i,q] of cars.entries())same(q.p,previous[i].p,.05)
 previous=cars
}
const leg=repair.leg
repair.leg=null
wormEnd(broken,repair,leg)
const after=mappingPose(broken,flat).cars
for(const q of after)same(q.p,previous.find(p=>q.id===p.id).p)
assert.equal(after.at(-1).owner,'left:6.4')
assert.equal(carPoses(repair).length,9)

const scene=new T.Scene(),material=new T.MeshStandardMaterial()
const draw=mappingView({scene,metal:material,support:flat})
const camera=new T.Vector3()
draw({},camera,3)
assert.equal(scene.children.length,0)
function count(t,p,d){
 draw(world(t,p),camera.set(0,d,0),0)
 const active=scene.children.filter(q=>q.visible)
 assert.ok(active.length<=40)
 assert.ok(active.every(o=>o.castShadow&&o.receiveShadow))
 return active.reduce((n,o)=>n+o.count*o.geometry.attributes.position.count/3,0)
}
for(const [d,head,car,pillar] of [[0,45000,28000,60000],[15,10000,6000,14000],[44,1500,800,2000]]){
 const first=count({...worm,cars:worm.cars.slice(0,1)},null,d)
 assert.ok(first<=head)
 assert.ok((count(worm,null,d)-first)<=9*car)
 assert.ok(count(null,tower,d)<=pillar)
}
const second=newWorm(3,0,2)
draw(world({...worm,cars:[...worm.cars,...second.cars]}),camera.set(-7,0,0),0)
const near=scene.children.filter(o=>o.visible&&/^mapping-(car|head)0$/.test(o.name))
assert.equal(near.reduce((n,o)=>n+o.count,0),12)
const pair=world(worm)
pair.mapping.worms.push(second)
draw(pair,camera,0)
scene.updateMatrixWorld()
const ray=new T.Raycaster(new T.Vector3(-2.4,2,3),new T.Vector3(0,0,-1))
assert.equal(inspect(ray,scene)?.id,'worm:3')
const placement=new Placement(0,new Parts())
assert.ok(placement.update(scene).list.length>20)
draw(null,camera,2)
assert.ok(!scene.children.some(o=>o.visible))

const points=[{x:0,y:0,s:0},{x:40,y:0,s:40}]
const feed={id:7,method:'poles',points,built:40,length:40,
 posts:points.map(p=>({...p,stayed:true})),rig:{x:37,y:0,a:.6,phase:'work'}}
const lines=[]
feedGeometry(feed,flat,(kind,l,m)=>{if(kind==='wire')lines.push(m)},(a,b,r)=>({a,b,r}))
const mid=lines.find(({b})=>b[0]===20)
check(mid.b[2],4-.3248,1e-6)
check(abs(mid.b[1]),.225)
const grid=world()
grid.mapping.feeds=[feed]
const instances=k=>scene.children.find(o=>o.name==='mapping-'+k+'0')?.count||0
draw(grid,camera,0)
assert.equal(instances('pole'),2)
assert.equal(instances('feeder'),1)
assert.equal(instances('feedWheel'),4)
assert.equal(instances('feedDrum'),1)
assert.equal(instances('anchor'),4)
feed.posts[1].down=true
feed.ready=true
draw(grid,camera,0)
assert.equal(instances('anchor'),2)
assert.equal(instances('feeder'),0)
assert.equal(instances('feedWheel'),0)
assert.equal(instances('feedDrum'),0)
feed.rig.phase='return'
feed.method='buried'
draw(grid,camera,0)
assert.equal(instances('terminal'),2)
assert.equal(instances('feeder'),1)
assert.equal(instances('wire'),0)
feed.method='surface'
feed.built=12
draw(grid,camera,0)
assert.equal(instances('terminal'),1)
assert.equal(instances('wire'),48)
assert.equal(instances('pole'),0)
const linesCache=feedView(),posts=[]
const add=(kind,l,m)=>{if(kind==='terminal')posts.push(m.elements[14])}
linesCache(grid,flat,add,flat,{x:0,y:0})
linesCache(grid,()=>.05,add,flat,{x:10,y:0})
assert.deepEqual(posts,[0,.05])
const feet=[]
linesCache(grid,slope,(kind,l,m)=>{
 if(kind==='feedWheel')feet.push(new T.Vector3(0,0,feet.length%2?-.2:.2).applyMatrix4(m))
},flat,{x:40,y:0})
assert.equal(feet.length,4)
for(const p of feet)check(p.z,slope(p.x,p.y),1e-5)
