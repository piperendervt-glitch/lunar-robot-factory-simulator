// A yard is a frame that starts on its own ground, away from the lander.
// It shares no joint with the base: it settles, tilts and falls alone.
// Its cells keep whole-metre coordinates from the yard's own origin.
import {pose} from './deck-pose.mjs'
import {deckGround,onDeck} from './building-space.mjs'
import {ground} from './terrain.mjs'

// Ground or foundation under a point of the body's own axes.
export const level=(x,y,w)=>w.yard?deckGround(x+w.yard.x,y+w.yard.y,w)-w.yard.z:ground(x,y,w)
export const onRaft=(x,y,w)=>!!w.yard&&onDeck(x+w.yard.x,y+w.yard.y,w)
// The same structural solver works on one body at a time. Everything that
// belongs to the hull, its rails and its carriages stays with the base.
export const yardView=(w,y)=>({...w,yard:y,host:w,cells:y.cells,pitch:y.pitch,roll:y.roll,sink:y.sink,tip:y.tip,
 stress:y.stress,members:y.members,broken:y.broken,failure:y.failure,
 jobs:[],lost:[],maintenance:null,lineWork:null,pilot:null})
export function yardPose(y){
 const p=pose(y)
 return {...p,
  point:(x,Y,z)=>{const q=p.point(x,Y,z);return {x:q.x+y.x,y:q.y+y.y,z:q.z+y.z}},
  local:(x,Y,z)=>p.local(x-y.x,Y-y.y,z-y.z)}
}
export const yardOf=(w,id)=>w.yards?.find(y=>y.cells.some(c=>c.id===id))
export const everyCell=w=>w.yards?.length?w.cells.concat(...w.yards.map(y=>y.cells)):w.cells
// Each rigid body with its cells and its own world pose.
export const bodies=(w,base)=>[{w,cells:w.cells,body:base??pose(w)},
 ...(w.yards||[]).map(y=>({w:yardView(w,y),yard:y,cells:y.cells,body:yardPose(y)}))]
// World footprints for sites, routes and maps. Tilt is far below a wheel.
const world=(y,c)=>({...c,x:c.x+y.x,y:c.y+y.y,z:c.z+y.z})
export const yardCells=w=>(w.yards||[]).flatMap(y=>y.cells.map(c=>world(y,c)))
// Where one cell is on the ground, whichever frame it belongs to.
export const placed=(w,c)=>{const y=c&&yardOf(w,c.id);return y?world(y,c):c}
export const standing=w=>w.yards?.length?w.cells.concat(yardCells(w)):w.cells
// A rover drives under a deck only where its mast clears it.
export const HEADROOM=1.9
export function yardBlocked(w,x,y,r){
 if(!w.yards)return false
 for(const a of w.yards)for(const c of a.cells){
  if(c.z-c.h>=HEADROOM)continue
  const dx=Math.max(0,Math.abs(x-a.x-c.x)-.5),dy=Math.max(0,Math.abs(y-a.y-c.y)-.5)
  if(dx<r&&dy<r&&Math.hypot(dx,dy)<r)return true
 }
 return false
}
// Where the crew ends a cable: beside the frame, on the side it comes from.
export function yardEnd(w,y,from){
 const far=p=>Math.hypot(p.x-from.x,p.y-from.y)
 return y.cells.flatMap(c=>[[1.3,0],[-1.3,0],[0,1.3],[0,-1.3]].map(([dx,dy])=>({x:y.x+c.x+dx,y:y.y+c.y+dy})))
  .filter(p=>!yardBlocked(w,p.x,p.y,.7)).sort((a,b)=>far(a)-far(b))[0]
}
// Bare feet and rafts take their share of a yard's weight. The raft is
// checked with it, so a soft footing sinks under what was put on it.
export const raftLoads=(w,x,y)=>(w.yards||[]).flatMap(a=>(a.pads||[]).filter(p=>Math.abs(p.x-x)<=1&&Math.abs(p.y-y)<=1))

// A yard has no plant of its own. It works on the base's supply only
// through a laid cable that is whole and switched in.
export const yardSource=y=>'yard'+y.id
export const yardLine=(w,y)=>w.lines?.find(l=>l.kind==='grid'&&l.ready&&l.source===yardSource(y))
export function linked(w,y){
 const l=yardLine(w,y),g=l?.grid
 return !!g&&!y.tip&&!l.fault&&!g.burned&&g.mode==='connect'&&(!g.relay||g.relay.closed)
}
export const liveYards=w=>w.yards?.length?w.yards.filter(y=>linked(w,y)):[]
