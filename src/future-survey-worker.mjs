// The static lighting grid is integrated during site construction.
// Subsequent requests update only immutable heights and gradients.
// The view retains the wheel contacts and the pressure history.
import {Mesh} from 'three'
import {futureGround,plan} from './future-plan.mjs'
import {lunarSky} from './future-sky.mjs'
import {cinematicSurvey} from './cinematic-soil.mjs'
import {highlandAtlas} from './future-highlands.mjs'
import {terrainMesh} from './ground-grid.mjs'
import {terrainSurvey,distantRelief} from './winter-relief.mjs'
import {integrateRooms} from './future-room-grid.mjs'
import {opticalBeds} from './future-beds.mjs'
import {stoneSurvey} from './future-stone-worker.mjs'
import {surveySun,sunSections} from './future-sun-survey.mjs'

const sphere=s=>[s.center.x,s.center.y,s.center.z,s.radius]
export function surveyWorker(worker){
 const {mesh,xy}=terrainMesh(true),land=new Mesh(mesh)
 const survey=terrainSurvey(mesh,xy,futureGround),hills=distantRelief(land,futureGround)
 worker.onmessage=({data:{x,y,beds,utc,sun,cinematic,rooms,spare}})=>{
  if(beds){
   const strip=opticalBeds()
   strip.hills=highlandAtlas(sun??lunarSky(utc||plan.utc),futureGround)
   worker.postMessage({beds:strip},[strip.data.buffer,strip.cover.buffer,strip.hills.buffer])
   return
  }
  if(rooms){
   const job=integrateRooms(rooms)
   let step
   do{step=job.next()}while(!step.done)
   worker.postMessage({rooms:step.value},[step.value.buffer])
   return
  }
  const result=survey(x,y,null,true,true)
  if(cinematic)cinematicSurvey(result)
  mesh.attributes.normal.array=result.normal.array
  hills(true,x,y)
  send(worker,result,land.children[0].geometry,spare)
 }
 worker.postMessage({ready:true})
}
function send(worker,result,far,spare){
 const {x,y}=result
 if(!far.boundingSphere)far.computeBoundingSphere()
 const transfer=[]
 // Keep the draft, its indices and the survey cache for subsequent
 // moves. Transfer the read-only copies without cloning on reception.
 function copy(a,b){
  if(b?.length===a.length)b.set(a)
  else b=a.slice()
  transfer.push(b.buffer)
  return b
 }
 const packet={x,y,bounds:sphere(result.bounds),base:copy(result.base,spare?.base),slopes:copy(result.slopes,spare?.slopes),
  horizon:{bounds:sphere(far.boundingSphere)}}
 for(const name of ['position','uv','normal']){
  packet[name]=copy(result[name].array,spare?.[name])
  packet.horizon[name]=copy(far.attributes[name].array)
 }
 worker.postMessage(packet,transfer)
}
if(typeof self!=='undefined'){
 if(self.name==='tour-gravel')self.onmessage=stoneSurvey((packet,buffers)=>self.postMessage(packet,buffers))
 else if(self.name==='tour-sun')self.onmessage=({data})=>{
  const map=surveySun(data),cuts=sunSections(map,data)
  self.postMessage({map,cuts},[map.buffer,cuts.buffer])
 }
 else surveyWorker(self)
}
