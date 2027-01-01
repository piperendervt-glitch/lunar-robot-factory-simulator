import assert from 'node:assert/strict'
import {BoxGeometry,BufferAttribute,DirectionalLight,Mesh,MeshStandardMaterial,PerspectiveCamera,Scene,SpotLight,Vector3} from 'three'
import {framePacer,preset} from '../src/graphics.mjs'
import {solarMaps} from '../src/shadows.mjs'
import {terrainSurvey,surveySlope,surveyNormals} from '../src/winter-relief.mjs'
import {terrainMesh,faceNormals} from '../src/ground-grid.mjs'
import {terrainState,ground,terrainDelta,impactGround} from '../src/terrain.mjs'

// Ignore loading stalls, including a pause that interrupts the trial.
// Once warm, sustained slow rendering must still select a lower tier.
for(const [delay,chosen] of [[16,'high'],[21,'medium'],[35,'low']]){
 const p=framePacer(),g=preset('high',true),seen=[]
 let t=10
 const next=(delta,ready=true)=>p.tick(t+=delta,g,{choose(...result){seen.push(result)}},ready)
 p.start(16)
 for(let i=0;i<45;i++)next(100,false)
 for(let i=0;i<22;i++)next(33)
 next(600,false)
 next(90)
 for(let i=0;i<16;i++)next(80)
 for(let i=0;i<17;i++)next(delay)
 assert.ok(p.measuring&&!seen.length)
 next(delay)
 assert.ok(!p.measuring)
 assert.deepEqual(seen,[[chosen,delay,[...Array(16).fill(80),...Array(18).fill(delay)],16]])
}

// Exercise the callbacks in the order used by WebGLRenderer. Neither
// indirect views nor a switch to the lower presets may inherit the cache.
const scene=new Scene(),light=new DirectionalLight(),spot=new SpotLight(),camera=new PerspectiveCamera()
const box=new Mesh(new BoxGeometry(),new MeshStandardMaterial())
box.castShadow=spot.castShadow=true
scene.add(light,light.target,spot,spot.target,box)
const maps=solarMaps(scene,light)
const renderer={shadowMap:{enabled:true,autoUpdate:true},xr:{isPresenting:false}}
const sun=new Vector3(.85,.12,.02).normalize()
function frame(x=0,g=preset('high'),world={}){
 light.target.position.set(x,0,0)
 maps(sun,true,g,[],world)
 scene.updateMatrixWorld()
 scene.onBeforeRender(renderer,scene,camera)
 const lights=scene.children.filter(o=>o.isLight&&o.castShadow)
 const draw=lights.filter(o=>o.shadow.autoUpdate).length
 for(const o of lights)o.shadow.map??={dispose(){}}
 scene.onAfterRender(renderer,scene,camera)
 assert.ok(lights.every(o=>o.shadow.autoUpdate))
 return draw
}
assert.equal(frame(),3)
assert.equal(frame(.2),0)
assert.equal(frame(2),2)
sun.y+=.0001
sun.normalize()
assert.equal(frame(2),2)
assert.equal(frame(2),0)
spot.target.position.x+=1
assert.equal(frame(2),1)
box.position.z+=.001
assert.equal(frame(2),3)
box.geometry.attributes.position.needsUpdate=true
assert.equal(frame(2),3)
assert.equal(frame(2),0)
box.visible=false
assert.equal(frame(2),3)
box.visible=true
assert.equal(frame(2),3)
assert.equal(frame(2,preset('medium')),3)
assert.equal(frame(2),3)
assert.equal(frame(2,preset('high'),null),3)
assert.equal(frame(2),3)
assert.equal(frame(2,preset('high'),{lineWork:{}}),3)
assert.equal(frame(2),3)
renderer.xr.isPresenting=true
assert.equal(frame(2),3)

// Three draws an individual shadow if autoUpdate or needsUpdate is set.
// Both bindings must survive a dark start, a resize and repeated sunsets.
{
 const scene=new Scene(),light=new DirectionalLight()
 scene.add(light,light.target)
 const maps=solarMaps(scene,light,8192)
 const pair=scene.children.filter(o=>o.isDirectionalLight)
 const renderer={shadowMap:{enabled:true,autoUpdate:true},xr:{isPresenting:false}}
 function solarFrame(day,options={},cast=true){
  light.intensity=day?1:0
  maps(sun,day,{level:'high',shadow:2,surfaceNight:true,...options},[],{})
  scene.updateMatrixWorld()
  scene.onBeforeRender(renderer,scene,camera)
  let n=0
  for(const o of pair){
   assert.equal(o.castShadow,cast)
   const s=o.shadow
   if(cast&&(s.autoUpdate||s.needsUpdate)){
    n++
    s.map??={dispose(){}}
    s.needsUpdate=false
   }
  }
  scene.onAfterRender(renderer,scene,camera)
  return n
 }
 assert.equal(solarFrame(false),2)
 assert.equal(solarFrame(false),0)
 assert.equal(solarFrame(true),2)
 assert.equal(solarFrame(true),0)
 assert.equal(solarFrame(false),0)
 assert.equal(solarFrame(true),2)
 const film={level:'photoreal',shadow:3,solarDisc:true}
 assert.equal(solarFrame(false,film),2)
 assert.equal(pair[0].shadow.mapSize.x,5120)
 assert.equal(pair[1].shadow.mapSize.x,4096)
 assert.equal(solarFrame(false,film),0)
 assert.equal(solarFrame(true,film),2)
 for(const opt of [{traced:true},{shadow:0},{surfaceNight:false}]){
  assert.equal(solarFrame(false,film),0)
  assert.equal(solarFrame(false,opt,false),0)
  assert.ok(pair.every(o=>o.shadow.autoUpdate))
 }
 const tour=new Scene(),visit=new DirectionalLight()
 tour.add(visit,visit.target)
 solarMaps(tour,visit,8192,true)(sun,false,{surfaceNight:true,shadow:3})
 assert.equal(visit.castShadow,false)
}
console.log('PASS 74 · warmed surface timing and invalidation of directional and spot maps')

// Compare every float with the former synchronous centre change. The
// crater contribution must use the rounded horizontal coordinates.
{
 const w={terrain:terrainState()},hit={x:10.47,y:-10.17,radius:1.2,depth:.11,escaped:.05}
 impactGround(w,hit)
 const {mesh,xy}=terrainMesh(),prepare=terrainSurvey(mesh,xy)
 const {position,uv}=mesh.attributes,slopes=new Float32Array(2*position.count)
 mesh.setAttribute('disturbed',new BufferAttribute(new Float32Array(position.count),1))
 const x0=10,y0=-10
 for(let i=0;i<position.count;i++){
  const x=x0+xy[2*i],y=y0+xy[2*i+1]
  position.setXYZ(i,x,y,ground(x,y))
  uv.setXY(i,x/140+.5,y/140+.5)
  surveySlope(x,y,slopes,i)
 }
 faceNormals(mesh);surveyNormals(mesh,undefined,slopes);mesh.computeBoundingSphere()
 for(const instant of [false,true]){
  let result
  for(let i=0;i<20&&!result;i++)result=prepare(x0,y0,w,instant)
  assert.ok(result&&result.bounds.equals(mesh.boundingSphere))
  for(const k of ['position','uv','normal'])assert.deepEqual(result[k].array,mesh.attributes[k].array)
  assert.deepEqual(result.slopes,slopes)
  assert.ok(result.delta.some(v=>v!==0))
  assert.ok(result.delta.every((v,i)=>v===terrainDelta(position.getX(i),position.getY(i),w)))
 }
 assert.equal(prepare(0,0,w),null)
 impactGround(w,{...hit,x:0})
 assert.equal(prepare(0,0,w,true).delta,null)
}
console.log('PASS 74 · staged terrain, original positions, gradients, crater displacements and bounds')
