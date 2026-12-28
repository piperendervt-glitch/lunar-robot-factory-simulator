// The paver on the supply: its trailing lead, what it asks of the bus and
// what arrives. Kept apart from the work itself, because the power system
// reads it and must not need the whole field.
import {PAVER as spec} from './heavy-spec.mjs'

// 2 kV pair in 35 mm² aluminium: one kilometre of conductor at 500 m.
export const LEAD={volts:2000,ohm:2*2.82e-8/35e-6,max:spec.reel,kg:.189}
export const leadLoss=(kw,m)=>(kw*1000/LEAD.volts)**2*LEAD.ohm*m/1000
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
export const leadLength=t=>t.lead?distance(t.lead,t.lead.via)+distance(t.lead.via,t):0
export const connected=(w,t)=>t.lead&&(t.lead.id==='base'||w.park?.units.some(u=>u.id===t.lead.id&&u.ready&&!u.fallen))
// What the machine asks of the bus. The lead warms with the square of
// the current, so its loss is part of the request.
export function paverLoads(w,load){
 for(const t of w.heavy)if(t.kind==='paver'&&t.ready&&!t.fault&&t.lead&&t.phase==='pave'&&connected(w,t)){
  const kw=t.pave.stage==='fire'?spec.kw:12
  load('paver'+t.id,'paver',kw+leadLoss(kw,leadLength(t)))
 }
}
export function paverFeed(w,s,t){
 const l=t.kind==='paver'&&s.rates.loads.find(l=>l.id==='paver'+t.id)
 if(!l)return 0
 const input=l.kw*l.fraction,k=leadLoss(1,leadLength(t))
 return 2*input/(1+Math.sqrt(1+4*k*input))
}
export const paverStep=t=>t.phase==='pave'&&t.pave.stage==='fire'?20:.5
