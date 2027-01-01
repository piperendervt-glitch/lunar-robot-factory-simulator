// Simulated serial device, no hardware access or wall-clock sleeps.
import assert from 'node:assert/strict'
import {bench,frame,report} from '../rover/mega.mjs'
const line=(ack,on=1)=>frame('R,'+ack+','+on+',20000,22,-22,0,11')
function rig(probe=false){
 let t=0,incoming='',closed=false
 const writes=[]
 const hw=bench({write(s){writes.push(s);return s.length},read(){const s=incoming;incoming='';return s},close(){closed=true}},()=>t,probe)
 const step=(s='',dt=10,v=[0,0])=>{t+=dt;incoming=s;hw.drive(v)}
 return {step,writes,hw,get closed(){return closed}}
}
assert.equal(frame('D,1,0,0'),'D,1,0,0*59\n')
const r=report(line(1).trim())
assert.deepEqual(r.counts,[22,-22,0,11])
assert.ok(Math.abs(r.rpm[0]-73.49993)<.001)
assert.equal(r.rpm[0],-r.rpm[1])
assert.throws(()=>report(line(1).trim().replace('22,','23,')))
assert.throws(()=>report(frame('R,1,1,0,0,0,0,0').trim()))
assert.throws(()=>rig().step('',10,[.1,0]),/not armed/)
for(const stale of ['',line(1,0)]){
 const {step,hw}=rig(true)
 step();step(line(1,0));step(stale,89)
 assert.throws(()=>step(stale,1),/timeout/)
 assert.throws(()=>step(line(2,0)),/latched/)
 assert.equal(hw.armed,false)
}
{
 const {step,hw}=rig(true)
 step();step(line(1,0));step(line(2,0))
 assert.throws(()=>step(line(3)),/Unexpected drive permission/)
 assert.equal(hw.armed,false)
}
{
 const {step,writes,hw}=rig()
 step();step(line(1,0));assert.equal(hw.armed,false)
 step(line(2).slice(0,6));step(line(2).slice(6));assert.equal(hw.armed,true)
 step(line(4),10,[-.25,.75])
 assert.equal(writes.at(-1),frame('D,5,-250,750'))
 assert.deepEqual(hw.sense().rpm,r.rpm)
 assert.equal(hw.sense().amp,null)
 hw.close()
 assert.equal(writes.at(-1),frame('D,6,0,0'))
}
for(const [fault,dt] of [[line(2,0),10],[line(1),90],[line(8),10],['oops\n',10],[line(2),100]]){
 const {step,writes,hw}=rig()
 step();step(line(1))
 assert.throws(()=>step(fault,dt,[1,1]))
 assert.equal(hw.armed,false)
 assert.equal(writes.at(-1),frame('D,3,0,0'))
 assert.throws(()=>step(line(3)),/latched/)
}
console.log('Mega USB: zero handshake, framing, encoder direction, stale/fault lockout and close passed')
