// Additional images of a real v35 return. Only the rover dispatch is new.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {advanceTicks,restorePower,command} from '../src/sim.mjs'
import {podMass} from '../src/ryugu-pickup.mjs'
import {returnedCarbon} from '../src/ryugu.mjs'

const dir='logs/ryugu41/'
mkdirSync(dir,{recursive:true})
const w=restorePower(JSON.parse(readFileSync('logs/ryugu40/home.json','utf8')))
const p=w.ryuguLog.landings[0],start=w.t,carbon=returnedCarbon(w)
const save=name=>{
 writeFileSync(dir+'pod-'+name+'.json',JSON.stringify(w))
 console.log(name,w.t-start,w.rovers[0].load,carbon)
}
save('ground')
assert.equal(command(w,'collectPod',[p.id,0],0),'')
for(const [name,done] of [['lift',r=>r.loading?.p>.51],['drive',r=>!!r.freight],
 ['drop',r=>!!r.unloading],['stored',()=>p.stored!=null]]){
 advanceTicks(w,60*30*6,undefined,()=>done(w.rovers[0]))
 assert.ok(done(w.rovers[0]),name)
 if(name==='drop')advanceTicks(w,Math.floor(w.rovers[0].unloading*30/2))
 assert.equal(w.rovers[0].load,p.truck!=null?podMass(p):0)
 assert.equal(returnedCarbon(w),carbon)
 save(name)
}
