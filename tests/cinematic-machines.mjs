import assert from 'node:assert/strict'
import * as T from 'three'
import {machineOptics,machineLevel} from '../src/cinematic-machines.mjs'
import {pack,model} from '../src/assemblies.mjs'
import {withDetail} from '../src/mesh.mjs'
import {fitBody} from '../src/machine-view.mjs'
import {fitWheels} from '../src/metal-view.mjs'
import {init} from '../src/sim.mjs'
import {initializeChassis} from '../src/heavy.mjs'
import {initializeCrane} from '../src/crane-work.mjs'
import {initializeShop} from '../src/heavy-shop.mjs'
import {heavyView} from '../src/heavy-view.mjs'
import {mappingView} from '../src/mapping-view.mjs'
import {newWorm} from '../src/worm.mjs'
import {parkView} from '../src/park-view.mjs'
import {hatch} from '../src/habitat-hardware.mjs'
import {townView} from '../src/town-view.mjs'
import {driverView} from '../src/driver-view.mjs'
import {driverScene} from './driver-scenes.mjs'
import {attachCharts} from '../src/surface-chart.mjs'
import {attachRecess} from '../src/weathering.mjs'
import {ground} from '../src/terrain.mjs'

const normal=machineOptics(37),zoom=machineOptics(17),V=(...v)=>new T.Vector3(...v)
assert.equal(normal,1)
assert.ok(zoom<.5&&zoom>.25)
assert.equal(machineLevel(35,normal,34,110,2),2)
assert.equal(machineLevel(35,normal,34,110,1),1)
assert.equal(machineLevel(35,zoom,34,110,1),2)
const rich=fn=>withDetail(()=>pack(fn))
const tri=g=>g.attributes.position.count/3
const metal=new T.MeshStandardMaterial(),flat=()=>0
const api=scene=>({scene,metal,support:(x,y,z)=>z,looseSoil:metal.clone()})
const seen=(scene,key)=>scene.children.find(o=>o.visible&&o.name===key)?.geometry
const counts=new Map()
const bind=(name,[o])=>{
 // Visibility data is keyed by hardware type and must agree in length.
 const count=tri(o.geometry)
 if(counts.has(name))assert.equal(counts.get(name),count)
 counts.set(name,count)
}
for(const kind of ['rover','builder']){
 const o=withDetail(()=>model(kind,metal)),body=o.parts.body,wheels=o.parts.wheels
 const earth=body.geometry,tyre=wheels?.[0].geometry,f={wheels}
 function draw(local,film){
  fitBody(o,local,kind,rich,bind,film)
  if(wheels)fitWheels(f,local,rich,bind,film)
 }
 draw(true,false)
 const regular=tri(body.geometry),rim=wheels&&tri(wheels[0].geometry)
 draw(true,true)
 const detailed=body.geometry,cut=wheels?.[0].geometry
 draw(true,true)
 assert.equal(body.geometry,detailed)
 assert.ok(tri(detailed)>regular)
 if(wheels){
  assert.equal(wheels[0].geometry,cut)
  assert.ok(tri(cut)>rim)
  assert.notEqual(cut.attributes.dust,wheels[1].geometry.attributes.dust)
 }
 draw(true,false)
 assert.equal(tri(body.geometry),regular)
 if(wheels)assert.equal(tri(wheels[0].geometry),rim)
 draw(false,true)
 assert.equal(body.geometry,earth)
 assert.equal(wheels?.[0].geometry,tyre)
}
{
 const w=init(),scene=new T.Scene(),draw=heavyView(api(scene))
 const crane=initializeChassis({id:45,kind:'crane',x:0,y:0,a:0})
 initializeCrane(crane)
 const shop={id:47,kind:'shop',x:0,y:0,ready:true}
 initializeShop(shop)
 w.heavy=[crane,shop]
 const snapshot=structuredClone(w.heavy)
 const render=(d,scale,density=3)=>draw(w,V(d,0,2),flat,density,0,null,[],1,scale)
 render(18,0)
 assert.ok(seen(scene,'heavy-45-wheelFar2'))
 render(18,normal)
 assert.ok(seen(scene,'heavy-45-wheel2'))
 render(38,normal)
 const floor=seen(scene,'heavy-47-floor2')
 assert.ok(floor)
 render(39,normal)
 assert.equal(seen(scene,'heavy-47-floor2'),floor)
 render(39,0)
 assert.ok(seen(scene,'heavy-47-floor1'))
 render(39,normal,1)
 assert.ok(seen(scene,'heavy-47-floor1'))
 render(70,zoom)
 assert.equal(seen(scene,'heavy-47-floor2'),floor)
 render(500,normal)
 assert.ok(seen(scene,'heavy-47-floor0'))
 assert.deepEqual(w.heavy,snapshot)
}
{
 const scene=new T.Scene(),draw=parkView({...api(scene),base:new T.Group()})
 const unit={id:'p1',x:0,y:0,baseZ:.12,ready:true,soil:9100,panels:40,cell:'moon'}
 const render=s=>draw({park:{units:[unit]}},V(60,0,17),flat,V(0,-1,.02),3,[],[],s)
 render(0)
 assert.ok(seen(scene,'park-lattice1'))
 render(normal)
 assert.ok(seen(scene,'park-lattice2'))
}
{
 const scene=new T.Scene(),draw=mappingView({...api(scene),support:flat})
 const world={t:0,terrain:{estimated:true},mapping:{tiles:{},worms:[newWorm(1,0,0)],pillars:[],left:[]}}
 draw(world,V(0,12,0),3,normal)
 assert.ok(seen(scene,'mapping-wheel0'))
 draw(world,V(0,12,0),3,0)
 assert.ok(!seen(scene,'mapping-wheel0'))
}
const graphics={level:'photoreal',density:3,photoFinish:true}
{
 const draw=townView(new T.Scene()),wall={x:0,y:0,z:0,kind:'wall',material:'ceramic',rot:0}
 const w={terrain:{pressure:{},trackRev:0},landers:[],buildings:[wall],habitats:[]}
 let g
 const render=(s,x=25,q=graphics)=>{
  draw(w,null,V(x,0,1),flat,false,null,q,root=>{g=root},s)
  return g.children[0].geometry
 }
 const original=render(0),film=render(normal)
 assert.ok(tri(film)>tri(original)&&film.userData.detailed)
 assert.equal(render(normal),film)
 assert.equal(tri(render(0)),tri(original))
 const high={level:'high',density:2}
 assert.equal(render(0,5,high).userData.detailed,false)
 const close=render(normal,5)
 assert.equal(close.userData.detailed,true)
 attachCharts(close)
 attachRecess(close)
 const {chart,weather}=close.attributes
 assert.ok(chart&&close.userData.packedRecess)
 assert.equal(render(normal,5),close)
 attachCharts(close)
 attachRecess(close)
 assert.equal(close.attributes.chart,chart)
 assert.equal(close.attributes.weather,weather)
 assert.equal(render(0,5,high).userData.detailed,false)
 assert.equal(g.children.length,1)
 assert.equal(render(normal,5).userData.detailed,true)
 assert.equal(g.children.length,1)
}
{
 const world=driverScene(),d=world.driver,goal=V(d.x,d.y,d.z0),eye=goal.clone().add(V(25,0,1))
 const scene=new T.Scene(),draw=driverView(scene,metal)
 const render=s=>{
  draw(world,eye,(x,y)=>ground(x,y,world),goal,graphics,s)
  let bay
  scene.traverseVisible(o=>{
   if(!o.isMesh||o.position.x!==d.x||o.position.y!==d.y||o.position.z!==d.z0+1)return
   o.geometry.computeBoundingBox()
   if(o.geometry.boundingBox.min.z<-.95)bay=o.geometry
  })
  return bay
 }
 const middle=render(0),detail=render(normal)
 assert.ok(tri(detail)>tri(middle)&&detail.userData.detailed)
 assert.equal(render(normal),detail)
}
{
 const count=(open,near,interior)=>tri(withDetail(()=>pack(()=>hatch(open,near,{kind:'pod',skin:2,interior}))))
 assert.ok(count(false,true,true)>count(false,true,false))
 assert.equal(count(true,true,true),count(true,true,false))
 assert.equal(count(false,false,true),count(false,false,false))
}
console.log('PASS cinematic machines, storage, towers, crews and local hardware cuts')
