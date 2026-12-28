// Flat decks for loads no rover can lift. A deck is a thing on the ground,
// on a lander, under a crane hook or between the legs of a carrier. It is
// never a stock figure: its contents stay on it until somebody unloads it.
import {DECK} from './heavy-spec.mjs'
import {freight} from './supply.mjs'

export {deck,palletSize,palletContact} from './pallet-space.mjs'
const near=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
export const palletOf=(w,id)=>w.pallets?.find(p=>p.id===id)
export function palletKg(p){
 let kg=(p.bare||0)
 for(const [k,n] of Object.entries(p.items||{}))kg+=n*freight[k].mass
 return kg
}
export function newPallet(w,p){
 const a={id:w.uid++,a:0,z:0,kind:'deck',bare:DECK,items:{},...p}
 ;(w.pallets??=[]).push(a)
 return a
}
// Distance from the dock at which the arm of the base takes crates off.
export const receivingReach=7
export const freightDeck=(w,p)=>p.on==null&&p.lander==null&&Object.values(p.items||{}).some(n=>n>0)
