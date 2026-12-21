import {joined} from './frame-links.mjs'

export const builderLabel=i=>i===0?'A':i===1?'B':String(i+1).padStart(2,'0')
export const builderOrder=w=>Array.from({length:Math.max(2,w.equipment.builder)},(_,i)=>(w.turn+i)%Math.max(2,w.equipment.builder))
export const parkedAt=(w,i)=>i>=2?w.cells.find(c=>c.berth===i):null
export function builderHome(w,i,shift=w.maintenance?.parks?.['builder'+i]||0){
 const c=parkedAt(w,i)
 return c?{x:c.x,y:c.y,z:c.z+.017}:{x:-1.23-shift,y:i?.79:-.79,z:1.19}
}
// Keep the two original cradles. A further carriage needs a rail siding:
// an empty, connected terminal frame with no through traffic. Use leaves
// of the breadth-first tree so filling several never severs another path.
export function sidings(w){
 if(!w.equipment.rails||!w.cells?.length)return []
 const pending=new Set(w.jobs.filter(j=>j.k||j.reclaim).map(j=>j.reclaim?j.salvage:j.id))
 const queue=[w.cells[0]],seen=new Set(queue),through=new Set()
 for(const a of queue){
  if(a.berth!=null)continue
  for(const c of w.cells){
   if(seen.has(c)||c.k&&c.k!=='film'||pending.has(c.id)||!joined(w,a,c))continue
   queue.push(c);seen.add(c);through.add(a)
  }
 }
 return queue.filter(c=>c.id&&!c.k&&c.berth==null&&!through.has(c)&&
  !w.cells.some(b=>b!==c&&b.x===c.x&&b.y===c.y&&b.z>c.z&&b.z-b.h<c.z+.74))
}
export function builderSeat(w){
 const m=w.metal,n=w.equipment.builder
 if(n<2)return {i:n}
 if(!m.expandBuilders)for(let i=0;i<n;i++)if(!m.builders[i]||m.builders[i].wear>=1)return {i}
 const c=sidings(w).at(-1)
 return c?{i:n,berth:c.id}:null
}
