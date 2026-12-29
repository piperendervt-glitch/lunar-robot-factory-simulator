// The visit opens on the day of the ride, whether or not the ride was seen
// first, and keeps a day the visitor chose for the next visit.
import assert from 'node:assert/strict'
import {plan} from '../src/future-plan.mjs'
import {rideDay,seenUtc,setSeen} from '../src/future-date.mjs'

const names=['document','window','__QA__'],had=names.map(k=>Object.getOwnPropertyDescriptor(globalThis,k))
const element=()=>({remove(){},append(){},style:{},classList:{add(){},remove(){},toggle(){}},addEventListener(){},setAttribute(){}})
const title=element()
Object.defineProperty(globalThis,'document',{configurable:true,value:{getElementById:k=>k==='home'?title:null,createElement:element,body:element(),addEventListener(){}}})
Object.defineProperty(globalThis,'window',{configurable:true,value:{addEventListener(){}}})
Object.defineProperty(globalThis,'__QA__',{configurable:true,writable:true,value:false})
try{
 const {trialDesk}=await import('../src/trial-desk.mjs')
 const button=(k,s)=>`<button data-key="${k}">${s}</button>`
 const D=en=>en
 const open=[]
 const desk=()=>trialDesk({D,button,ja:()=>false},{},element(),k=>open.push(k),()=>{},()=>({density:1}),{})
 setSeen(plan.utc)
 const a=desk();await a.action('trial')
 assert.equal(open.at(-1),'trial')
 assert.equal(seenUtc(),rideDay,'a first visit without the ride')
 const chosen='2036-01-01T00:00:00Z'
 setSeen(chosen);a.stop();await a.action('trial')
 assert.equal(seenUtc(),chosen,'the day of the visitor stays')
 a.stop()
}finally{
 setSeen(plan.utc)
 names.forEach((k,i)=>{if(had[i])Object.defineProperty(globalThis,k,had[i]);else delete globalThis[k]})
}
console.log('PASS the visit opens on the day of the ride and keeps a chosen day')
