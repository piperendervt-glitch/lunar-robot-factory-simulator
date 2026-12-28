// Flat decks for loads no rover can lift. A deck is a thing on the ground,
// on a lander, under a crane hook or between the legs of a carrier. It is
// never a stock figure: its contents stay on it until somebody unloads it.
import {DECK} from './heavy-spec.mjs'
import {freight} from './supply-freight.mjs'

export const deck={length:8.6,width:4.7,rest:1.2,kg:DECK}
const near=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
export const palletOf=(w,id)=>w.pallets?.find(p=>p.id===id)
const sections=s=>Object.values(s||{}).reduce((n,v)=>n+20*v,0)
export function palletKg(p){
 let kg=(p.bare||0)+sections(p.stock)+(p.scrap||0)
 for(const [k,n] of Object.entries(p.items||{}))kg+=n*freight(k).mass
 return kg
}
// Outline and height above its own base, for hooks, clearances and views.
export const palletSize=p=>p.size||[deck.length,deck.width,deck.rest]
export function newPallet(w,p){
 const a={id:w.uid++,a:0,z:0,kind:'deck',bare:DECK,items:{},stock:{},...p}
 ;(w.pallets??=[]).push(a)
 return a
}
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
// A site crew can fetch from a deck that stands close to its work.
export const kitFor=(w,t)=>w.pallets?.find(p=>p.kit===t.id&&p.on==null&&near(p,t)<=22)
export const freightDeck=(w,p)=>p.on==null&&p.lander==null&&Object.values(p.items||{}).some(n=>n>0)
