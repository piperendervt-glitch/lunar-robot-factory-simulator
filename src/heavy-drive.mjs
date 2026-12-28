// Motions shared by every heavy machine: driving to a point, small helpers
// for axes with a speed and an acceleration limit, and clear ground tests.
import {clamp} from './physics.mjs'
import {surveyed} from './lola.mjs'
import {townOccupied} from './town-space.mjs'
import {standing} from './yards.mjs'
import {footprint} from './supply.mjs'
import {parkFootprint} from './park-space.mjs'
import {heavyContact} from './heavy-space.mjs'
import {distance,machine,travel} from './heavy.mjs'
import {palletContact} from './pallets.mjs'

export const delta=a=>Math.atan2(Math.sin(a),Math.cos(a))
export function steer(w,t,p,dt,next){
 const d=distance(t,p),aim=d<.055?p.a:Math.atan2(p.y-t.y,p.x-t.x)
 const yaw=aim==null?0:delta(aim-t.a)
 if(d<.055&&Math.abs(yaw)<.003&&Math.abs(t.v)<.001){
  next()
  return 0
 }
 const speed=Math.abs(yaw)>.04||d<.055?0:Math.min(machine(t).speed,d*.75,Math.sqrt(.24*d))
 return travel(w,t,speed,Math.abs(t.v)>.03&&Math.abs(yaw)>.15?0:yaw/(dt*.18),dt)
}
// One servo axis. Position t[key], velocity t.rates[key].
export function axis(t,key,goal,max,acc,dt){
 const rates=t.rates??={},v=rates[key]||0,d=goal-t[key]
 if(Math.abs(d)<1e-4&&Math.abs(v)<acc*dt){
  rates[key]=0;t[key]=goal
  return true
 }
 // The largest speed from which the axis can still stop on the mark.
 const stop=Math.sqrt(2*acc*Math.abs(d)+(acc*dt/2)**2)-acc*dt/2
 const want=Math.sign(d)*Math.min(max,Math.max(0,stop),Math.abs(d)/dt)
 const u=v+clamp(want-v,-acc*dt,acc*dt)
 t[key]+=u*dt;rates[key]=u
 return false
}
export function slide(t,key,want,acc,dt,lo=-Infinity,hi=Infinity){
 const rates=t.rates??={},v=rates[key]||0,u=v+clamp(want-v,-acc*dt,acc*dt)
 const p=clamp(t[key]+u*dt,lo,hi)
 rates[key]=p===t[key]?0:u
 t[key]=p
}
// Anything standing within r metres of a point. Used to site paving and
// loads. Moving rovers only count where a load is about to come down.
export function obstructed(w,x,y,r,{ignore,rovers=false,pallet}={}){
 const near=(p,d)=>p&&Math.hypot(p.x-x,p.y-y)<r+d
 if(!surveyed(x,y))return 'range'
 if(Math.abs(x+4)<4.8+r&&Math.abs(y)<2.04+r||townOccupied(w,{x,y},r)||parkFootprint(w,x,y,r)||
  heavyContact(w,x,y,r,ignore)||palletContact(w,x,y,r,pallet)||near(w.fission,1.5)||
  [...w.landers,w.order].some(l=>l&&near(l,footprint(l.tier)))||standing(w).some(c=>near(c,.7))||
  w.winter?.towers.some(p=>near(p,2))||w.heavy?.some(t=>!t.ready&&t!==ignore&&near(t,6))||
  w.port?.ready&&near(w.port,3.1)||rovers&&w.rovers.some(p=>near(p,.7)))return 'site'
 return ''
}
