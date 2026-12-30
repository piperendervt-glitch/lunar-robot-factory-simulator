import assert from 'node:assert/strict'
import {docking,between,needsRoomNotice,finishRoomNotice} from '../src/trial-pass.mjs'

for(const bare of [false,true]){
 const way=docking(bare)
 const pass={at:'landing',way,job:{},t:.4}
 const open=.4+way.hold
 // A yielding job must not draw a loading sign during the planned blackout.
 for(const t of [.4,.8,3,way.hold,open-.001]){
  pass.t=t
  assert.equal(needsRoomNotice(pass),false)
 }
 pass.t=open
 assert.equal(needsRoomNotice(pass),true)
 pass.told=1
 assert.equal(needsRoomNotice(pass),true) // second screen paint
 pass.told=2
 assert.equal(needsRoomNotice(pass),false)
 const notice='Preparing the room 0%'
 Object.assign(pass,{late:true,roomNotice:notice})
 const tracking={notice,time:open,until:open+.4}
 finishRoomNotice(pass,tracking)
 assert.equal(pass.late,false)
 assert.equal(tracking.until,open)
 tracking.notice='Turn around'
 tracking.until=open+2
 pass.late=true
 finishRoomNotice(pass,tracking)
 assert.equal(tracking.until,open+2)
 // A finished job stays attached when the passage starts to open.
 pass.told=undefined
 pass.scene={}
 for(const t of [open,open+.3]){
  pass.t=t
  assert.equal(needsRoomNotice(pass),false)
 }
}
const other={way:between,t:.4,job:{}}
assert.equal(needsRoomNotice(other),true)
assert.equal(needsRoomNotice({...other,job:null}),false)
const sign={notice:'Loading',time:1,until:1.4}
finishRoomNotice({...other,roomNotice:sign.notice},sign)
assert.equal(sign.until,1.4)
