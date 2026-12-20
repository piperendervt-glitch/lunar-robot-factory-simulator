import assert from 'node:assert/strict'
import {w,save,issue,wait,clear} from './base30.mjs'
import {townQuote} from '../src/town.mjs'
import {contractIncome} from '../src/contracts.mjs'
const r=w.rovers[0]
function town(p){
 wait(clear)
 const q=townQuote(w,p)
 console.log('town',p,q.err,q.missing,q.parts,q.trips,q.eta)
 assert.equal(q.err,'')
 issue('town',p)
 let last=0
 for(let i=0;i<4;i++){
  wait(()=>{
   const j=w.lineWork
   if(j?.hauls>last+19){last=j.hauls;console.log('haul',last,w.t,r.kwh)}
   return !j||!!r.stalled
  },1250000)
  if(!r.stalled)return
  console.log('retry',r.stalled)
  issue('retry')
 }
 save('stuck')
 throw Error('route')
}
function seal(h){
 const cmd=action=>issue('habitat',h.id,action)
 cmd('heatOnly')
 wait(()=>h.kelvin>=284)
 cmd('start')
 wait(()=>h.tested||h.hole)
 if(h.hole){cmd('patch');wait(()=>h.tested)}
 if(h.shell==='iron'){
  cmd('proof')
  wait(()=>!h.proof)
  console.log(h)
  assert.ok(h.proven&&w.accounts.paid.proof)
 }
}
if(!w.accounts.paid.proof){
 town({kind:'pod',mode:'oxygen',shell:'iron',mm:1,x:-1,y:-9,patch:true})
 seal(w.habitats.at(-1))
 save('proof')
}
if(!w.habitats.some(h=>h.use==='store')){
 if(w.chipStore.vault.length){
  town({kind:'retrieve',x:11,y:-13,processor:2,precision:1})
  save('tins')
 }
 town({kind:'pod',mode:'oxygen',shell:'glass',x:-3,y:-7,patch:true,depth:2,method:'cut',use:'store'})
 seal(w.habitats.at(-1))
 save('cut')
}
town({kind:'stow',x:-3,y:-7,processor:2,precision:1})
const h=w.habitats.at(-1)
console.log(h,w.accounts.paid.proof,w.accounts.paid.buried)
assert.ok(w.accounts.paid.buried&&h.hauls===120&&h.muck===16800)
assert.ok(Math.abs(w.credits-(w.economy.budget-w.plan.total-w.accounts.freight+contractIncome(w)))<1e-6)
assert.ok(w.credits>=0&&w.plan.landed===4191&&!w.accounts.adjusted)
save('buried')
