import {simulate} from './sim-batch.mjs'
import {rememberTracks} from './wheel-marks.mjs'

// View-only incremental dirtiness, keyed by the map reused between snapshots.
export const pressureChanges=new WeakMap()

// One outstanding batch. Commands operate immediately on the last committed
// tick. A reply started before the command must never undo that command.
export function simulationBridge(worker){
 let pending,mirror
 function invalidate(){
  if(mirror)pressureChanges.delete(mirror.terrain.pressure)
  mirror=null
  if(pending)pending.cancelled=true
 }
 function receive({data}){
  const current=pending
  pending=null
  if(!current||current.cancelled)return
  const {world,commit}=current,next=data.world
  next.operator=world.operator // UI audio can finish while a worker batch is in flight.
  if(next.journal?.initial===null)next.journal.initial=world.journal.initial
  const terrain=next.terrain,pressure=world.terrain.pressure
  pressureChanges.set(pressure,{from:world.terrain.trackRev,...data.changes})
  for(const key of data.changes.deletes)delete pressure[key]
  terrain.pressure=Object.assign(pressure,data.changes.writes)
  rememberTracks(terrain,data.changes.tracks)
  terrain.dz??=world.terrain.dz
  // Keep the landscape's height-field caches on pressure-only updates.
  if(terrain.rev===world.terrain.rev)next.terrain=Object.assign(world.terrain,terrain)
  if(next.fission?.ready&&next.fission.line===null)next.fission.line=world.fission.line
  next.lines?.forEach((line,i)=>{
   if(line.points!==null)return
   line.points=world.lines[i].points
   if(line.spans===null)line.spans=world.lines[i].spans
  })
  mirror=next
  commit(next,data)
 }
 function failure(error){
  error.preventDefault?.()
  console.warn('Simulation worker unavailable. Continuing on the main thread.',error.message)
  worker?.terminate()
  if(mirror)pressureChanges.delete(mirror.terrain.pressure)
  worker=mirror=null
  const current=pending
  pending=null
  if(current&&!current.cancelled)current.commit(current.world,simulate(current.world,current.request))
 }
 if(worker){
  worker.onmessage=receive
  worker.onerror=worker.onmessageerror=failure
 }
 return {
  invalidate,
  get active(){return !!worker},
  get busy(){return !!pending},
  run(world,request,commit){
   if(pending)throw new Error('Previous simulation batch is still in progress')
   if(!worker)return commit(world,simulate(world,request))
   pending={world,request,commit}
   try{worker.postMessage(mirror===world?request:{...request,world})}
   catch(error){failure(error)}
  }
 }
}

export function startSimulation(source){
 let url,worker
 try{
  url=URL.createObjectURL(new Blob([source],{type:'text/javascript'}))
  worker=new Worker(url)
 }catch(error){
  console.warn('Cannot start simulation worker.',error.message)
 }finally{
  if(url)URL.revokeObjectURL(url)
 }
 return simulationBridge(worker)
}
