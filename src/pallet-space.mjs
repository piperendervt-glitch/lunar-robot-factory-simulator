// Outlines of loads standing on the ground. No imports: the route planner
// and every contact test load this before the goods are defined.
import {DECK} from './heavy-spec.mjs'

export const deck={length:8.6,width:4.7,rest:1.2,kg:DECK}
// Outline and height above its own base, for hooks, clearances and views.
export const palletSize=p=>p.size||[deck.length,deck.width,deck.rest]
export function palletContact(w,x,y,r=0,ignore){
 for(const p of w.pallets||[]){
  if(p.on!=null||p.lander!=null||p===ignore)continue
  const [l,d]=palletSize(p),dx=x-p.x,dy=y-p.y
  if(Math.abs(dx)>l+r||Math.abs(dy)>l+r)continue
  const c=Math.cos(p.a),s=Math.sin(p.a)
  const u=Math.max(0,Math.abs(dx*c+dy*s)-l/2),v=Math.max(0,Math.abs(dy*c-dx*s)-d/2)
  if(Math.hypot(u,v)<r||!u&&!v)return p
 }
}
