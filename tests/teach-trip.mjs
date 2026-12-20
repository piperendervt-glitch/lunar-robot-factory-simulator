// Commands at actual lunar receipt, like the other through31 campaigns.
import assert from 'node:assert/strict'
import {dock,executeCommand,ROVER} from '../src/sim.mjs'
import {movingTool} from '../src/machine-duty.mjs'
import {dumpPreview} from '../src/collector.mjs'

export function teachTrip(w,until,trip){
 const r=w.rovers[0]
 const issue=(cmd,...args)=>assert.equal(executeCommand(w,{cmd,args}),'',cmd+' '+JSON.stringify(args))
 const drive=(x,y)=>{
  issue('target',0,'point',null,{x,y})
  until(()=>!r.goal&&!r.v&&!r.w)
  assert.ok(!r.stalled,JSON.stringify({x,y,stalled:r.stalled,rover:r}))
 }
 const tool=op=>{
  issue('tool',0,op)
  until(()=>!movingTool(r))
 }
 const before=w.delivered
 if(!trip||w.realism.excavate&&trip===2){
  // The deeper cut can trap the vehicle on the third run. Choose a
  // second strip explicitly. The controller never invents a parallel lane.
  const x=trip?2.5:-1
  if(!trip)issue('teach','record')
  drive(x,-5)
  tool('down')
  if(trip){
   issue('target',0,'point',null,{x,y:-9.5})
   until(()=>!r.goal||r.load>=ROVER.cap)
   if(r.goal)issue('stop')
   until(()=>!r.v&&!r.w)
  // A 2 m cut reaches the arm limit on later passes. Record a longer
  // strip so the fixed controller still finds three physical 200 kg loads.
  }else drive(x,w.realism.excavate?-9.5:-11)
  tool('up')
  drive(dock.x,dock.y)
  tool('align')
  assert.equal(dumpPreview(w,r).fraction,1)
  tool('dump')
  if(!trip){
   issue('teach','finish')
   issue('configure','sieve',1,'all')
  }
 }else{
  const adaptive=w.realism.excavate
  issue('teach',adaptive?'avoid0':'once0')
  if(adaptive){
   until(()=>r.load>=ROVER.cap||!w.teaching.run)
   // This pass can fill the bin before the old endpoint. Explicitly
   // cut the drive short and proceed to the recorded lift and return.
   if(r.lowered&&r.goal&&w.teaching.run)issue('teach','endMove0')
  }
  until(()=>!w.teaching.run||w.teaching.laps===trip)
  if(adaptive&&w.teaching.run)issue('teach','stop0')
  assert.equal(w.teaching.last.reason,adaptive?'stop':'done',JSON.stringify({t:w.t,rover:r,run:w.teaching.last}))
  assert.equal(w.teaching.laps,trip)
 }
 until(()=>!w.raw)
 assert.ok(Math.abs(w.delivered-before-ROVER.cap)<1e-6)
}
