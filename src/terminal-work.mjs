import {armTime,dock} from './realism.mjs'
import {ground} from './terrain.mjs'
import {dist} from './line-physics.mjs'

// The work order lives on the original service collector. Imported mass
// remains on the deck until the arm actually picks it up. Pressure and
// coolant hoses are paid out along the route driven, including detours.
export function terminalPayout(w,r){
 const j=w.port.work
 if(!j?.path||j.phase==='return'||!r.goal)return
 const last=j.path.at(-1),d=dist(last,r)
 if(d<.2)return
 const length=j.length+Math.hypot(d,ground(last.x,last.y,w)-ground(r.x,r.y,w))
 if(length>j.reel){j.taut=true;return false}
 j.path.push({x:r.x,y:r.y});j.length=length
}
export function terminalArm(w,r,seconds,send,event){
 const p=w.port,j=p.work
 if(r.stalled)return
 r.w=r.v=r.pull=0
 r.watts=560
 if(j.phase==='return'){
  if(j.task==='ryugu'&&j.loads.length){
   j.kg=j.loads.shift();j.loaded=false;j.timer=j.progress=0;j.phase='arm'
   return
  }
  if(j.via){
   delete j.via
   if(!send(w,r,dock))event(w,'stalled')
   return
  }
  if(j.cancelled){
   for(const [key,n] of Object.entries(j.parts)){
    const stock=Object.hasOwn(w.metal.stock,key)?w.metal.stock:w.equipment
    stock[key]+=n
   }
   r.load=0;w.fixedRev=-1
  }
  p.work=null;delete r.service;r.watts=60
  event(w,j.cancelled?'unplugged':j.task==='ryugu'?'ryuguLoaded':'installed')
  return
 }
 const go=point=>{if(!send(w,r,point))event(w,'stalled')}
 j.phase='arm';j.timer+=seconds
 const target=armTime(w)*(j.loaded?j.units:4)
 j.progress=Math.min(1,j.timer/target)
 if(j.timer<target-1e-8)return
 if(!j.loaded){
  j.loaded=true;r.load=j.kg;j.deck=j.task==='ryugu'?j.fuelOnDeck:0;w.fixedRev=-1
  if(j.task==='ryugu')j.fuelOnDeck=Math.max(0,j.fuelOnDeck-(j.loads[0]||0))
  j.phase='travel';j.timer=j.progress=0
  if(j.reel){j.path=[{...dock}];j.length=0}
  return go(j.target)
 }
 const a=j.pad===-1?p:w.aprons?.[j.pad]
 const ship=j.ship&&w.landers.find(l=>l.x===j.ship.x&&l.y===j.ship.y)
 if(dist(r,j.target)>.5||j.ship&&!ship||a?.damage){
  r.stalled={...j.target};event(w,'stalled');return
 }
 switch(j.task){
  case 'ryugu':
   ship.ryuguKg=(ship.ryuguKg||0)+j.kg
   if(!j.loads.length)ship.packed=true
   break
  case 'seal':a.sealed=true;break
  case 'guide':
   a.guide={id:w.uid++,on:false,path:j.path,length:j.length};p.beacons=(p.beacons||0)+1
   break
  case 'wall':a.wall=j.wall;break
  case 'cold':p.cold={...j.target,path:j.path,length:j.length};break
  case 'bridge':p.bridge={...j.bridge,armed:false,open:false,cycles:0};break
  case 'retrofit':ship.hydro=true;break
  case 'export':ship.exportCargo=j.cargo;break
 }
 p.installedLocal=(p.installedLocal||0)+j.local
 r.load=0;j.phase='return';w.rev++
 go(j.via||dock)
}
