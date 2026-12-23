// One mining rover carries the builder and the freight of every site
// job. It is 01 until the player names another one, so a stripped,
// broken or unsuitable first rover never ends construction for good.
import {vehicle} from './rover.mjs'

export const leadIndex=w=>w.rovers?.[w.lead]?w.lead:0
export const lead=w=>w.rovers?.[leadIndex(w)]
export const leadId=w=>'rover'+leadIndex(w)
export const others=w=>w.rovers.filter(r=>r!==lead(w))
// Dry runs of a route put a probe in the place of the real vehicle.
export const withLead=(w,probe)=>w.rovers.map(r=>r===lead(w)?probe:r)
// Only 01 obeys the rack's autonomous digging.
export const leadOnAuto=w=>w.aiAuto&&!leadIndex(w)
export const leadLabel=(w,D)=>D('Mining rover ','採掘ローバー ')+String(leadIndex(w)+1).padStart(2,'0')

export function chooseLead(w,i){
 const r=w.rovers[i],now=lead(w)
 if(!Number.isInteger(i)||!r)return 'invalid'
 if(!vehicle(r).arm)return 'missing'
 if(w.health?.['rover'+i]?.stripped)return 'unavailable'
 // A job in progress belongs to the vehicle holding its load.
 if(w.lineWork||now.service&&now.service!=='haul'&&now.service!=='maintenance'||now.lineBuilder!=null)return 'busy'
 if(i)w.lead=i
 else delete w.lead
 w.span=null
 return ''
}
