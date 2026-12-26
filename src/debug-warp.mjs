import {builderPoint} from './selection.mjs'
import {standing} from './yards.mjs'
import {deckGround} from './building-space.mjs'
import {position} from './line-physics.mjs'
import {surveyed} from './lola.mjs'
import {warpSite} from './debug-landing.mjs'
export {warpSite}

// Preserve selection IDs so the list and a tag on the same object agree.
// Copy only the location. No simulation references live on a board.
export function warpPlaces(w){
 const rows=[],base={x:0,y:0}
 function add(kind,{x,y,z},id=kind){
  rows.push({kind,id,x,y,z})
 }
 add('base',base)
 if(w.port.tiles||w.port.paved||w.port.guest||w.port.work)add('port',w.port)
 if(w.driver?.length||w.driver?.job)add('driver',w.driver)
 if(w.fission)add('fission',w.fission)
 else if(w.equipment.reactor&&!w.realism.remote)add('fission',base,'onboard')
 for(const c of standing(w))if(c.k==='reactor')add('fission',c,c.id)
 for(const [i,r] of w.rovers.entries())add('rover',r,i)
 for(let i=0;i<w.equipment.builder;i++)if(!w.lost.includes(i))
  add('builder',w.rovers.find(r=>r.lineBuilder===i)||builderPoint(w,i),i)
 for(const s of w.sites)add('site',s,s.id)
 for(const t of w.winter.towers)add('tower',t,t.id)
 for(const h of w.habitats)add('habitat',h,h.id)
 for(const b of w.buildings)if(b.kind==='floor'&&!b.broken)add('building',b,b.id)
 for(const l of w.lines)if(l.built)add('line',position(l,l.built/2),l.id)
 for(const [i,l] of w.landers.entries())add('lander',l,i)
 return rows
}

// Keep a little viewing distance and try the side facing the wearer first.
// A tag may be on a vertical wall or even in the sky. Look for a safe
// place nearby rather than treating its recorded height as a new floor.
export function nearWarp(w,{x,y,z}){
 if(!Number.isFinite(x)||!Number.isFinite(y)||!surveyed(x,y))return null
 const e=w.crew.eva,start=Math.atan2(e.y-y,e.x-x)
 for(const r of [2.5,3,2,1.5,3.5,4,5,6,8,10,12]){
  for(let i=0;i<32;i++){
   const angle=start+Math.ceil(i/2)*(i%2?1:-1)*Math.PI/16
   const u=x+r*Math.cos(angle),v=y+r*Math.sin(angle)
   const high=Number.isFinite(z)&&warpSite(w,{x:u,y:v,z})
   const p=high||warpSite(w,{x:u,y:v,z:deckGround(u,v,w)})
   if(p&&!p.ladder)return p
  }
 }
 return null
}
