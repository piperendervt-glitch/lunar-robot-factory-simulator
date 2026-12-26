import assert from 'node:assert/strict'
import {Scene,Group,Mesh,BoxGeometry,MeshBasicMaterial,Raycaster,Vector3} from 'three'
import {tag,inspect} from '../src/selection.mjs'
import {mapView} from '../src/map-view.mjs'
import {remoteView,reportSymbols} from '../src/remote-view.mjs'
import {presets} from '../src/manifest.mjs'
import {init,quote,advanceTicks,command} from '../src/sim.mjs'
import {externalFrame} from '../src/earth.mjs'
import {initializeChassis} from '../src/heavy.mjs'

// Child meshes inherit a machine id. Overlapping machines, hidden parents,
// invisible materials and the terrain occlusion limit all affect the hit.
{
 const scene=new Scene(),body=tag(new Group(),'rover',0)
 const cube=()=>new Mesh(new BoxGeometry(),new MeshBasicMaterial())
 const near=cube(),far=tag(cube(),'cell',19)
 near.position.z=3
 body.add(near);scene.add(far,body);scene.updateMatrixWorld(true)
 const ray=new Raycaster(new Vector3(0,0,8),new Vector3(0,0,-1))
 const pick=limit=>inspect(ray,scene,limit)
 assert.deepEqual(pick(),{kind:'rover',id:0,x:0,y:0})
 tag(near,'equipment','radio')
 assert.equal(pick().id,'radio')
 body.visible=false
 assert.equal(pick().id,19)
 body.visible=true;near.material.visible=false
 assert.equal(pick().id,19)
 assert.equal(pick(7),null)
}

const items={...presets.standard.items,reactor:0,feed:30}
// Independent clock edges for the command, lunar execution and telemetry.
// A previously received cab fix must not change with the lunar chassis.
{
 const w=init({tier:'heavy',items,realism:{preset:'realistic'}})
 const t=initializeChassis({kind:'excavator',id:231,x:-38,y:24,a:.4})
 w.heavy.push(t);w.free=true
 assert.equal(command(w,'heavy',[{work:'drive',id:231,throttle:1}]),'')
 advanceTicks(w,30)
 assert.equal(t.phase,'ready')
 assert.equal(w.downlink.report.heavy?.length||0,0)
 advanceTicks(w,30)
 const initial=w.downlink.report.heavy[0]
 assert.equal(initial.phase,'ready')
 assert.equal(t.phase,'drive')
 assert.ok(t.x>initial.x)
 advanceTicks(w,60)
 const received=w.downlink.report.heavy[0]
 assert.equal(initial.x,-38)
 assert.equal(received.phase,'drive')
 assert.ok(initial.x<received.x&&received.x<t.x)
 assert.ok(!Object.hasOwn(received,'path'))
 assert.notEqual(received.controls,t.controls)
}
const world=init({tier:'heavy',items,realism:{preset:'realistic'}})
const report={...world.downlink.report,realism:world.realism}
const packet={...externalFrame(world.downlink,0,1.28),report,az:0,alt:.85,dist:7}
const expected=structuredClone(world)
const sample=report.sites[0],rover=report.rovers[0]
// No station id can be inferred from ordering. Lost carriages, an empty
// rocket slot and an unreceived cable route must stay absent.
const list=reportSymbols({...report,sites:[{...sample,id:43}],lost:[0],
 cells:[{...report.cells[0],id:27}],fission:{x:4,y:-8,modules:1,line:[]}})
assert.deepEqual(list.filter(o=>o.type==='builder').map(o=>o.id),[1])
assert.equal(list.find(o=>o.type==='site').id,43)
assert.equal(list.find(o=>o.type==='cell').id,27)
assert.ok(!list.some(o=>o.type==='lander'||o.type==='cable'))
assert.ok(list.some(o=>o.type==='fission'))
const connected=reportSymbols({...report,fission:{x:4,y:-8,modules:8,ready:true,line:[]}})
assert.deepEqual(connected.filter(o=>o.type==='cable').map(o=>o.id),['fission'])

// Exercise both chart projections without a GPU. Only drawing primitives
// are stubbed. Real camera, meshes, transforms and ray tests run here.
const noop=()=>{}
const context={setTransform:noop,save:noop,restore:noop,createImageData:()=>({}),
 fillRect:noop,strokeRect:noop,beginPath:noop,arc:noop,moveTo:noop,lineTo:noop,
 fill:noop,stroke:noop,scale:noop,translate:noop,rotate:noop,fillText:noop,setLineDash:noop}
const canvas=()=>({width:960,height:640,style:{},getContext:()=>context})
const env={document:{createElement:canvas},innerWidth:960,innerHeight:640}
const prior=Object.fromEntries(Object.keys(env).map(k=>[k,Object.getOwnPropertyDescriptor(globalThis,k)]))
try{
 Object.assign(globalThis,env)
 const view=remoteView({domElement:canvas(),xr:{addEventListener:noop},getPixelRatio:()=>1,setSize:noop,
  render:scene=>scene.updateMatrixWorld(true)},noop)
 const chart=mapView(canvas())
 const u={intro:9,mode:'base',az:.6,alt:.85,sel:0,dist:7,remote:packet}
 const at={x:rover.x,y:rover.y,z:rover.z+.35}
 const preview=quote(report,0,0)
 assert.equal(preview.err,'')
 const excavator=initializeChassis({kind:'excavator',x:-38,y:24,z:.1,id:231,a:.4})
 report.heavy=[excavator]
 const symbol=reportSymbols(report).find(p=>p.type==='heavy')
 assert.equal(symbol.id,231)
 assert.deepEqual([symbol.width,symbol.depth],[10,4.5])
 const field=Object.getOwnPropertyDescriptor(report,'terrain')
 Object.defineProperty(report,'terrain',{get(){throw Error('external charts must not sample terrain')}})
 for(const map of [false,true]){
  function click(p,build=false,groundOnly=false){
   const pan={x:2,y:-1}
   const inspectFocus={x:p.x-pan.x,y:p.y-pan.y,z:p.z}
   const remote={...packet,pan,inspectFocus,preview:build?preview:null}
   if(map){
    const projection=chart.draw(null,{...u,pan,inspectFocus,remote,mode:build?'build':'base',preview:remote.preview})
    const [x,y]=build?projection.post(p.x,p.y,p.z):projection.project(p)
    return chart.pick(x,y,build,groundOnly)
   }
   view.render(remote,.016)
   return view.pick(480,320,build,groundOnly)
  }
  assert.equal(click(at).kind,'rover')
  assert.equal(click(at).id,0)
  assert.equal(click({...excavator,z:1.7}).kind,'heavy')
  assert.equal(click({...excavator,z:1.7}).id,231)
  assert.equal(click(sample).kind,'site')
  assert.equal(click(sample).id,sample.id)
  assert.deepEqual(Object.keys(click(at,false,true)).sort(),['x','y'])
  assert.deepEqual(click(report.cells[0],true),{id:0})
  assert.deepEqual(click(preview.dest,true),{place:true})
 }
 view.render({...packet,cab:231,fov:67,inspectFocus:excavator},.016)
 Object.defineProperty(report,'terrain',field)
 view.render({obs:packet.obs,mode:'A'},.016)
 assert.equal(view.pick(480,320,false),null)
 assert.deepEqual(world,expected)
}finally{
 for(const [key,descriptor] of Object.entries(prior)){
  if(descriptor)Object.defineProperty(globalThis,key,descriptor)
  else delete globalThis[key]
 }
}
console.log('PASS  Surface selection, reported ids, map, build and remote chart isolation')
