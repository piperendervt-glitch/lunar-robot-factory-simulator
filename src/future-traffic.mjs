import * as T from 'three'
import {plan,futureGround,rideAt} from './future-plan.mjs'
import {roadDust} from './future-tracks.mjs'
import {car,tourCar} from './future-car.mjs'
import {heavyView} from './heavy-view.mjs'
import {initializeChassis} from './heavy.mjs'
import {access} from './future-vehicle-visibility.mjs'
import {plantFinish} from './future-machine-finish.mjs'
import {fleetHulls} from './future-wall-cut.mjs'
import {curtain} from './future-scatter.mjs'
export {curtain}

// Each grouser and drum corner tests the ground separately. On the
// straight fired ramp the lower and upper grade envelopes coincide
// throughout the lane. Evaluate that same surveyed segment directly,
// stopping before the junction where the next road overlaps the bed.
const ramp=plan.roads[1],base=ramp[0],crest=ramp.at(-1)
const straight=ramp.every(q=>q.x===base.x&&q.y===base.y+q.s)
const step=crest.s/(ramp.length-1)
export function machineryBed(x,y){
 if(straight&&Math.abs(x-base.x)<=plan.road.width/2&&
    y>=base.y-plan.excavators[0].length&&y<=crest.y-6){
  // This lane has regular stations. A tooth needs only height, not
  // four interpolated coordinates and an allocated pose for every tip.
  const s=y-base.y
  if(s<=0)return base.z
  const i=Math.floor(s/step),a=ramp[i],b=ramp[i+1]
  if(a.s<=s&&s<b.s)return a.z+(s-a.s)/(b.s-a.s)*(b.z-a.z)
  return rideAt(s,ramp).z
 }
 return futureGround(x,y)
}

// The distant cut has identical stock and geometry across the fleet.
// Keep all rig transforms (including independent tyre contact heights)
// and submit each part just once per eye. Restore source visibility
// before posing the next frame, even for a parked rig that skips posing.
export function distantDiggers(group,capacity,prepare){
 const batches=new Map(),hidden=[]
 const clip=new T.Matrix4(),volume=new T.Frustum()
 function row(mesh,parts){
  // The tight bounds still follow each posed part. A giant sphere
  // between the workshop and the yard can hit a light window even
  // with every single wheel outside it.
  mesh.userData.diggerVisible=(frustum,visible)=>parts.some(o=>
   o.userData.batched&&frustum.intersectsObject(o)&&(!visible||visible(o)))
  mesh.userData.parkedFrom={value:mesh.instanceMatrix.count}
  let count
  mesh.onBeforeShadow=(renderer,object,camera,sun)=>{
   count=mesh.count
   volume.setFromProjectionMatrix(clip.multiplyMatrices(sun.projectionMatrix,sun.matrixWorldInverse))
   if(!mesh.userData.diggerVisible(volume))mesh.count=0
  }
  mesh.onAfterShadow=()=>{mesh.count=count}
  return {mesh,parts}
 }
 group.addEventListener('childadded',({child})=>{
  // Three reuses its childadded event. Retain this reference across
  // the first visibility bake, which adds children to its own scene.
  prepare?.(child)
  const key=child.name.match(/^heavy-\d+-(chassis|upper|wheel|arm|pins|motor|screw|drum)0$/)?.[1]
  if(!key)return
  if(!batches.has(key)){
   const count=capacity*(child.instanceMatrix?.count??1)
   const mesh=new T.InstancedMesh(child.geometry,child.material,count)
   mesh.visible=false
   mesh.castShadow=mesh.receiveShadow=true
   mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
   batches.set(key,row(mesh,[]))
   group.add(mesh)
  }
  // A visit can first see a different detail level on each machine.
  // Put the travelling units first even when filling in missing cuts.
  const {parts}=batches.get(key)
  child.userData.rig=Number(child.name.split('-')[1])-1
  parts.push(child)
  parts.sort((a,b)=>a.userData.rig-b.userData.rig)
 })
 return {
  restore(){
   for(const o of hidden){o.visible=true;o.userData.batched=false}
   hidden.length=0
  },
  show(active,travel=false){
   for(const {mesh,parts} of batches.values()){
    mesh.visible=false
    if(!active)continue
    let n=0,parked=-1,changed=false
    const dst=mesh.instanceMatrix.array
    for(const o of parts)if(o.visible){
     if(travel&&parked===-1&&plan.excavators[o.userData.rig]?.moving===false)parked=n
     const src=o.isInstancedMesh?o.instanceMatrix.array:o.matrix.elements
     const size=16*(o.count??1)
     for(let j=0;j<size;j++){
      const v=Math.fround(src[j]),k=16*n+j
      if(!Object.is(dst[k],v)){dst[k]=v;changed=true}
     }
     n+=size/16
     hidden.push(o)
     o.userData.batched=true
     o.visible=false
    }
    if(!n)continue
    mesh.visible=true
    const first=parked<0?n:parked
    if(mesh.count!==n||mesh.userData.parkedFrom.value!==first||changed){
     mesh.userData.parkedFrom.value=first
     mesh.count=n
     mesh.instanceMatrix.needsUpdate=true
     mesh.boundingBox=mesh.boundingSphere=null
    }
   }
  }
 }
}

// All three cuts share the largest resident buffers. Only the launch count
// and branching change, independently of the car and terrain density.
export const wheelDustTier=g=>g.tourVR?g.dustTier??1:g.density

export function convoy(scene,site,kit,place){
 const lead=tourCar(plan.car,kit,true),empty=car(plan.car,kit,false,false)
 const dust=curtain(site.sun,kit.grains,kit.sheets),fleet=new T.Group()
 scene.userData.stopGrains=dust.stopAt
 fleet.add(lead.root)
 for(const pos of plan.cars.slice(2)){
  const o=place(empty.root.clone(),pos)
  o.position.z-=plan.car.sink
  fleet.add(o)
 }
 fleetHulls(fleet)
 scene.add(dust.root,fleet)
 const dig=new T.Group()
 const grouped=distantDiggers(dig,plan.excavators.length,child=>{
  const part=child.name.match(/^heavy-\d+-(chassis|upper|wheel|arm)\d$/)?.[1]
  if(!part)return
  if(part!=='arm')access(child.geometry,'excavator',part)
 })
 scene.add(dig)
 const work=heavyView({scene:dig,metal:kit.metal,support:(x,y,z)=>z,
  fieldFinish:plantFinish,
  // Each returning machine passes the shuttle. Keep the same drum,
  // wire mesh and tire profile throughout the approach and turn.
  minimumDetail:id=>plan.excavators[id-1].moving?2:0,
  fixedDisplay:id=>!plan.excavators[id-1].moving||site.heavy[id-1].unchanged,
  looseSoil:new T.MeshStandardMaterial({map:kit.terrain.map,roughness:1})})
 site.heavy=plan.excavators.map(({x,y,yaw:a},i)=>Object.assign(
  initializeChassis({id:i+1,kind:'excavator',x,y,a}),{dust:i?.24:.04,hours:i?4:0}))
 dig.userData.visitGeometry=function*(){
  yield* work.prepareRigs(site)
  yield kit.sheets.pass.geometry
 }
 function update(eye,frame,g,lod=1,motion=false,onboard=false){
  const {column,lead:p}=frame
  place(lead.root,p)
  // A survey cut may take us straight to the other rear seat. Choose
  // the same fitted helmets as in the following car before posing them.
  lead.select(g,eye,lod)
  lead.roll(p.metres,p.steer,p)
  for(const [i,h] of column.entries()){
   const unit=site.heavy[i]
   const unchanged=!h.v&&unit.v===0&&unit.x===h.x&&unit.y===h.y&&unit.a===h.yaw&&unit.wheelAngle===h.angle
   Object.assign(unit,{x:h.x,y:h.y,a:h.yaw,phase:h.v?'drive':'ready',kw:h.v?.86:0,
    v:h.v,sink:roadDust,wheelAngle:h.angle,metres:h.s,unchanged})
  }
  site.t=frame.time
  grouped.restore()
  work(site,eye,machineryBed,g.density,0,dust.root.material,[],lod)
  const whole=!kit.construction||kit.construction.digger>=plan.excavators.length
  grouped.show(whole&&(frame.stopped||g.tourVR&&onboard&&!frame.arrival),!frame.stopped)
  dust.update(frame.elapsed,wheelDustTier(g),motion,onboard&&frame.car,frame,g.tourVR,eye)
 }
 return {fleet,dig,update,dust:dust.root}
}
