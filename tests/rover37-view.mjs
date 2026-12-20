import assert from 'node:assert/strict'
import {Box3,Mesh,Vector3,Object3D} from 'three'
import {model,pack,scoopAt} from '../src/assemblies.mjs'
import {withDetail} from '../src/mesh.mjs'
import {roverSpec,roverPresets} from '../src/rover.mjs'
import {roverRig,leadPair,socketAt,connectLead} from '../src/rover-view.mjs'
import {recentTracks,rememberTracks,travelRecorder} from '../src/wheel-marks.mjs'
import {SCALE,STRIDE} from '../src/terrain.mjs'
import {atlasSymbols} from '../src/atlas.mjs'
import {presets} from '../src/manifest.mjs'
import {init,ground,command,advanceTicks} from '../src/sim.mjs'
import {fieldLaunch} from '../src/field.mjs'

const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,a+' vs '+b)
const shapes={
 ...roverPresets,
 largeTracker:roverSpec({size:'large',pack:5.42,mount:'track',area:.6,pmax:800}),
 bare:roverSpec({size:'small',width:.4,mount:'none',relay:false}),
 top:roverSpec({mount:'top',width:.8,area:.6}),
 single:roverSpec({panels:1,area:.2}),
 pair:roverSpec({panels:2,area:.6}),
 minimal:roverSpec({size:'small',mount:'none',width:0,arm:false,lamps:false,camera:false,relay:false})
}
function geometry(){
 const o=model('rover'),make=(parent,draw)=>{
  const obj=new Mesh(pack(draw));parent.add(obj)
  return obj
 }
 const equip=roverRig(o,make)
 const sunshine=new Vector3(1,0,0)
 const reference=o.children.length
 for(const spec of Object.values(shapes)){
  const r={spec},snapshot=JSON.stringify(r)
  const {m,wrist,shell,pv}=equip(r,sunshine)
  assert.ok(shell.visible)
  assert.equal(wrist.visible,!!(spec.width||spec.arm))
  assert.equal(!!pv,!!spec.panels)
  const parked=pack(()=>scoopAt([.67,-.11,.55],0,m.width))
  const cutting=pack(()=>scoopAt([.76,-.11,.17],.2,m.width))
  if(wrist.visible){
   assert.equal(parked.attributes.position.count,wrist.geometry.attributes.position.count)
   assert.deepEqual(cutting.attributes.color.array,parked.attributes.color.array)
  }
  if(spec.width){
   parked.computeBoundingBox()
   near(parked.boundingBox.max.y-parked.boundingBox.min.y,spec.width)
  }
  for(const wheel of o.parts.wheels){
   near(wheel.position.z-m.D/2,.02)
   near(wheel.scale.z*.144,m.b)
  }
  if(spec.mount==='side'){
   pv.geometry.computeBoundingBox()
   const size=pv.geometry.boundingBox.getSize(new Vector3())
   near(size.z,spec.area/.96+.024+Math.max(0,.85+.02-spec.area/1.92-.012-(spec.panels===1?.533:.51)))
   assert.equal(size.y>1,spec.panels>=2)
   assert.equal(pv.geometry.boundingBox.min.x<-.56,spec.panels!==2)
  }
  if(spec.mount==='track'){
   for(const [yaw,pitch,roll,x,y,z] of [[0,0,0,1,0,0],[1,.1,-.09,0,-1,0],[-2,-.15,.18,1,1,.03]]){
    o.rotation.set(roll,pitch,yaw,'ZYX')
    const sun=new Vector3(x,y,z).normalize()
    const face=equip(r,sun).pv
    near(face.getWorldDirection(new Vector3()).dot(sun),1)
   }
   o.rotation.set(0,0,0)
  }
  if(spec.mount==='top')near(pv.getWorldDirection(new Vector3()).z,1)
  equip(r,sunshine,true)
  assert.ok(new Box3().setFromObject(o,true).max.z<1.365)
  if(spec.mount==='track'||spec.mount==='top'){
   for(const place of [{ramp:{index:0}},{hold:3},{x:-1,y:-2}]){
    const face=equip({...r,...place},sunshine).pv
    near(face.position.z,1.34)
    near(face.getWorldDirection(new Vector3()).z,1)
   }
  }
  assert.equal(JSON.stringify(r),snapshot)
 }
 equip({spec:shapes.near},sunshine)
 assert.equal(o.children.length,reference+1)
}
geometry()
withDetail(geometry)
{
 // Both ends of the reel reach the casing, even on a slope.
 const o=new Object3D(),cable=new Mesh(pack(leadPair))
 o.position.set(7,-14,1.2)
 o.rotation.set(.2,-.08,1.3,'ZYX')
 for(const [x,y,px,py] of [[2,0,.51,0],[-3,0,-.51,0],[0,-1,0,-.344],[.51,.688,.255,.344]]){
  const origin=o.localToWorld(new Vector3(x,y,-.1)),point=socketAt(o,origin)
  const local=o.worldToLocal(point.clone())
  near(local.x,px);near(local.y,py);near(local.z,.461)
  connectLead(cable,origin,point)
  near(cable.localToWorld(new Vector3(0,0,-.5)).distanceTo(origin),0)
  near(cable.localToWorld(new Vector3(0,0,.5)).distanceTo(point),0)
 }
}
{
 // Width must survive the worker boundary per pass, even if two sizes
 // press the exact same patch on the same simulation tick.
 const rovers=[shapes.bare,shapes.near,shapes.largeTracker].map(spec=>({spec,x:6,y:-9,a:0,wheel:0}))
 const out=[],record=travelRecorder({rovers},out)
 for(const r of rovers){r.x+=.001;r.wheel+=2*Math.PI/18}
 record()
 const pressure={},terrain={pressure,rev:0}
 for(const u of [-.418,0,.418])for(const v of [-.457,.457])
  pressure[Math.round((6+u)*SCALE)+STRIDE*Math.round((-9+v)*SCALE)]=1
 rememberTracks(terrain,out)
 assert.deepEqual(recentTracks.get(pressure).marks.map(m=>m.scale),[.875,1,1.125].flatMap(s=>Array(6).fill(s)))
}
const base=init(),label=atlasSymbols(base,[],(en,ja)=>ja).find(s=>s.icon==='rover')
assert.match(label.name,/200 kg.*電池 100%/)
console.log('PASS rover bay, panels and tracking axes, hubs, load dimensions and map data')

if(process.argv.includes('--shots')){
 const {mkdirSync,writeFileSync}=await import('node:fs')
 const out='logs/rover37-view/'
 mkdirSync(out,{recursive:true})
 const steps=[]
 function scene(w,name,az,alt,dist,z,centre){
  const r=w.rovers[0]
  writeFileSync(out+name+'.json',JSON.stringify(w))
  const focus=centre??[r.x,r.y,ground(r.x,r.y,w)+z]
  const view={focus,az,alt,dist,pan:null,snap:true}
  steps.push({world:name,js:`()=>{lab.cmd('gPreset:ultra');lab.cmd('close');lab.cmd('m:base')
   if(!lab.u.clean)lab.cmd('clean')
   lab.u.optics.photo=false
   Object.assign(lab.u,${JSON.stringify(view)})
   lab.adapt(40);lab.adapt(40)
   return [lab.w.rovers[0].spec,lab.w.rovers[0].solar,lab.w.rovers[0].load]}`,wait:400,shot:name})
 }
 for(const name of ['near','ice','haul','bare','top']){
  // Use identical heavy flights with the workshop spares left for resupply.
  const w=fieldLaunch(init({...presets.standard,items:{...presets.standard.items,parts:0},roverSpec:shapes[name]}))
  const r=w.rovers[0]
  assert.equal(command(w,'target',[0,'point',null,{x:7,y:-14}],0),'')
  advanceTicks(w,6000,undefined,()=>!r.goal)
  assert.ok(!r.goal&&Math.hypot(r.x-7,r.y+14)<.1)
  if(name==='ice')scene(w,name,1.77,.25,4.56,1.05)
  else if(name==='haul')scene(w,name,1.54,.35,3.47,.72)
  else if(name==='top')scene(w,name,1.54,.49,3.63,.75)
  else scene(w,name,1.77,.31,3.42,.64)
  if(name!=='near')continue
  scene(w,'rear',3.15,.36,3.42,.64)
  assert.equal(command(w,'operate',[0,'cut'],0),'')
  advanceTicks(w,6000,undefined,()=>r.load>=150)
  assert.ok(r.load>=150)
  scene(w,'cut',.11,.66,3.62,.51)
  advanceTicks(w,6000,undefined,()=>!r.operation&&!r.lift)
  assert.equal(command(w,'operate',[0,'unload'],0),'')
  advanceTicks(w,6000,undefined,()=>r.tipping?.progress>.48)
  assert.ok(r.tipping?.air.length)
  scene(w,'pour',-1.05,.24,4.42,0,[-2.7,-2.07,1.15])
 }
 // Two rovers, no solar cells. Leave 01's camera on in the field until
 // the battery really is empty. Send 02 from its original parking spot.
 const w=fieldLaunch(init({tier:'heavy',items:{rover:2,battery:1,reactor:1},
  roverSpec:roverSpec({pack:.6,mount:'none'})})),[a,b]=w.rovers
 assert.equal(command(w,'target',[0,'point',null,{x:5,y:-10}],0),'')
 advanceTicks(w,3000,undefined,()=>!a.goal)
 assert.equal(command(w,'camera',[0]),'')
 advanceTicks(w,1200000,undefined,()=>!a.kwh)
 assert.equal(a.kwh,0)
 assert.equal(command(w,'camera',[-1]),'')
 assert.equal(command(w,'maintain',[{actor:'rover1',target:'rover0',action:'jump'}],1),'')
 advanceTicks(w,30000,undefined,()=>w.maintenance.active?.phase==='jump')
 const before=b.kwh
 advanceTicks(w,30*600)
 assert.ok(b.jumpOut&&a.jumpIn===1&&a.kwh>0&&b.kwh<before)
 scene(w,'rescue',3,.51,4.33,0,[(a.x+b.x)/2,(a.y+b.y)/2,.55])
 console.log('Charging in the field at',w.t,'s',a.kwh,b.kwh)
 advanceTicks(w,30*601)
 assert.ok(!b.jumpOut&&a.jumpIn==null)
 near(a.kwh,.15)
 writeFileSync(out+'shots.json',JSON.stringify(steps))
}
