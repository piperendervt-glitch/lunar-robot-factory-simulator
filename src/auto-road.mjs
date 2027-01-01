import {location} from './apron.mjs'
import {feed,leadReady} from './easy-kit.mjs'
import {lineQuote} from './line-build.mjs'
import {leadIndex} from './site-lead.mjs'
import {paved} from './terrain.mjs'
import {townBlocked} from './town-space.mjs'

// Extend the access road along the entrances between rows. The west
// approach goes round the hollow and both landing sites, via the south.
const lanes=[
 [[-1,-6],[1,-8],[14,-8]],
 [[8,-8],[8,-14],[14,-14]],
 [[8,-14],[8,-20],[14,-20]],
 [[8,-20],[-8,-20]]
].map(path=>path.map(([x,y])=>({x,y})))
export const roadTarget=lanes.length
export const roadCount=w=>w.lines?.filter(l=>l.kind==='road'&&l.ready).length||0

function alignment(w,limit){
 const pads=[w.port,location(w),...w.aprons||[]]
 for(const points of lanes.slice(0,limit)){
  const q=lineQuote(w,'road',points)
  if(q.err&&q.err!=='metal')continue
  // Each slab is 1.6 m wide. Allow an existing road at the junction
  // but never overlay another lane or run through an occupied bay.
  if(q.points.some(({x,y},i)=>townBlocked(w,x,y,.8)||
   pads.some(p=>Math.hypot(p.x-x,p.y-y)<4)||i>0&&paved(w,x,y)))continue
  return {points,kg:q.parts.feed}
 }
}

// Optional works. A site with a steep or occupied approach should keep
// expanding its buildings, as should one with a recalled road crew.
export function road(w,a,ctx,plan){
 const limit=Math.min(roadTarget,Math.floor((plan.hangars+plan.stores+2)/4))
 if(!plan.stores||!plan.pad||roadCount(w)>=limit||a.refused?.line||
  w.lines.some(l=>l.kind==='road'&&!l.ready))return null
 if(a.roadKg){
  const order=feed(w,a,ctx,a.roadKg+w.packedFeed)
  if(order)return order
  delete a.roadKg
 }
 const busy=leadReady(w,a,ctx,leadIndex(w))
 if(busy)return busy
 const route=alignment(w,limit)
 if(!route)return null
 if(w.feed-w.packedFeed<route.kg){
  // Only cache the material request. Re-survey before committing it.
  a.roadKg=route.kg
  return feed(w,a,ctx,route.kg+w.packedFeed)
 }
 a.reason='road'
 return {do:['line',['road',route.points]]}
}
