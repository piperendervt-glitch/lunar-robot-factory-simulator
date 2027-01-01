import {simulate,logPressure} from './sim-batch.mjs'
import {rememberTracks} from './wheel-marks.mjs'
import {recordEdits,replayEdits,continueTerrain} from './terrain.mjs'
import {continueHorizons} from './physics.mjs'

// View-only incremental dirtiness, keyed by the map reused between snapshots.
export const pressureChanges=new WeakMap()

// Inside the helmet the page steps the world itself, up to 30 times a second.
// Note which nodes a batch touched, as a worker reply does. Without that the
// views read every node of the base again after each turn of a wheel.
export function simulateHere(w,request){
 const {rev,trackRev,dz,pressure}=w.terrain
 const changes={writes:{},deletes:[]},tracks=[]
 const edits=recordEdits(w.terrain)
 let result,cuts
 w.terrain.pressure=logPressure(pressure,changes)
 try{result=simulate(w,request,tracks)}
 finally{w.terrain.pressure=pressure;cuts=edits()}
 rememberTracks(w.terrain,tracks)
 pressureChanges.set(pressure,{from:trackRev,to:w.terrain.trackRev,...changes})
 if(cuts&&w.terrain.rev!==rev)replayEdits(dz,cuts,rev,w.terrain.rev)
 return result
}

// One outstanding batch. Commands operate immediately on the last committed
// tick. A reply started before the command must never undo that command.
export function simulationBridge(worker){
 let pending,mirror,saving
 function invalidate(){
  if(mirror)pressureChanges.delete(mirror.terrain.pressure)
  mirror=null
  if(pending)pending.cancelled=true
 }
 function receive({data}){
  if(data.saved!=null){
   const done=saving
   saving=null
   return done?.(data.saved,data.ms)
  }
  const current=pending
  pending=null
  if(!current||current.cancelled)return
  const {world,commit}=current,next=data.world
  next.operator=world.operator // UI audio can finish while a worker batch is in flight.
  // The separate construction study advances only on the main thread.
  if(world.project)next.project=world.project
  if(next.journal?.initial===null)next.journal.initial=world.journal.initial
  for(const k of data.changes.same)next[k]=world[k]
  const terrain=next.terrain,pressure=world.terrain.pressure
  if(data.changes.passes)terrain.passes=world.terrain.passes
  pressureChanges.set(pressure,{from:world.terrain.trackRev,to:terrain.trackRev,...data.changes})
  for(const key of data.changes.deletes)delete pressure[key]
  terrain.pressure=Object.assign(pressure,data.changes.writes)
  rememberTracks(terrain,data.changes.tracks)
  if(terrain.dz===null){
   terrain.dz=world.terrain.dz
   if(terrain.rev!==world.terrain.rev){
    replayEdits(terrain.dz,data.changes.dz,world.terrain.rev,terrain.rev)
    continueTerrain(world.terrain,terrain,data.changes.edits)
    continueHorizons(world.terrain,terrain)
   }
  }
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
  worker=mirror=saving=null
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
  get saving(){return !!saving},
  // Turn the last committed world into a save off the main thread. False if
  // the worker does not hold exactly this world, or is still writing one.
  save(world,options,done){
   if(!worker||pending||saving||mirror!==world)return false
   saving=done
   const {operator,completions,project}=world
   try{worker.postMessage({save:{...options,operator,completions,project}})}
   catch{saving=null;return false}
   return true
  },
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
