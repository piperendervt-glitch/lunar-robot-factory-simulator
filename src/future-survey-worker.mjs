// Only immutable heights and gradients cross this boundary. The running
// view retains the wheel contacts and the pressure history on both grids.
import {Mesh} from 'three'
import {futureGround} from './future-plan.mjs'
import {terrainMesh} from './ground-grid.mjs'
import {terrainSurvey,distantRelief} from './winter-relief.mjs'

const sphere=s=>[s.center.x,s.center.y,s.center.z,s.radius]
export function surveyWorker(worker){
 const {mesh,xy}=terrainMesh(true),land=new Mesh(mesh)
 const survey=terrainSurvey(mesh,xy,futureGround),hills=distantRelief(land,futureGround)
 worker.onmessage=({data:{x,y}})=>{
  const result=survey(x,y,null,true,true)
  mesh.attributes.normal.array=result.normal.array
  hills(true,x,y)
  send(worker,result,land.children[0].geometry)
 }
 worker.postMessage({ready:true})
}
function send(worker,result,far){
 const {x,y}=result
 if(!far.boundingSphere)far.computeBoundingSphere()
 const transfer=[]
 // Keep the draft, its indices and the survey cache for subsequent
 // moves. Transfer the read-only copies without cloning on reception.
 function copy(a){
  const b=a.slice()
  transfer.push(b.buffer)
  return b
 }
 const packet={x,y,bounds:sphere(result.bounds),base:copy(result.base),slopes:copy(result.slopes),
  horizon:{bounds:sphere(far.boundingSphere)}}
 for(const name of ['position','uv','normal']){
  packet[name]=copy(result[name].array)
  packet.horizon[name]=copy(far.attributes[name].array)
 }
 worker.postMessage(packet,transfer)
}
if(typeof self!=='undefined')surveyWorker(self)
