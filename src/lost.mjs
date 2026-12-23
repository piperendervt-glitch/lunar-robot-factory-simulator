// Works out from the player's own actions whether they are stuck. It never
// reads the state of the base, and all times are real milliseconds. While the
// player is giving orders, driving or moving the camera, it stays silent.
const MINUTE=60000
export const limits={
 refusals:3,refusalSpan:90000,    // refused orders with none accepted between
 places:6,placeSpan:75000,        // pages and machines opened without an order
 idle:MINUTE,firstIdle:40000,     // no input at all while nothing is under way
 waiting:25000,                   // time sped up although nothing is under way
 rest:4*MINUTE,longest:32*MINUTE,declined:10*MINUTE,stays:20000
}
export function lostDetector(now=0){
 let input=now,ordered=false,refused=[],visited=[],fast,quiet=now+limits.firstIdle,rest=limits.rest,offered
 const clear=()=>{refused=[];visited=[];fast=undefined}
 const settle=(now,time)=>{offered=undefined;quiet=now+time;clear()}
 return {
  get offered(){return offered?.reason},
  // Any key, click or camera movement.
  input(now){input=now},
  // An order the base accepted. The player knows what to do.
  order(now){
   input=now;ordered=true;clear()
   if(offered)settle(now,rest)
  },
  refuse(now){
   input=now
   refused=[...refused.filter(t=>now-t<limits.refusalSpan),now]
  },
  visit(now,id){
   input=now
   visited=[...visited.filter(v=>v.id!==id&&now-v.t<limits.placeSpan),{id,t:now}]
  },
  // `free` is false while an answer or an offer would be in the way: a window
  // is open, the clock is stopped, or the operator is already speaking.
  check(now,{free=true,busy=false,speed=1}={}){
   if(offered){
    // Ignoring an offer is an answer too. Ask less often each time.
    if(now-offered.at>=limits.stays){rest=Math.min(limits.longest,2*rest);settle(now,rest);input=now}
    return offered?.reason
   }
   if(busy||speed<=1)fast=undefined
   else fast??=now
   if(busy)input=Math.max(input,now-limits.idle/2)
   if(!free||now<quiet)return
   refused=refused.filter(t=>now-t<limits.refusalSpan)
   visited=visited.filter(v=>now-v.t<limits.placeSpan)
   const reason=refused.length>=limits.refusals?'refused':
    visited.length>=limits.places?'search':
    fast!=null&&now-fast>=limits.waiting||!busy&&now-input>=(ordered?limits.idle:limits.firstIdle)?'idle':undefined
   if(reason)offered={reason,at:now}
   return reason
  },
  // Accepted, declined, or answered by calling control without being asked.
  accept(now){rest=limits.rest;settle(now,rest);input=now},
  decline(now){rest=Math.min(limits.longest,2*rest);settle(now,Math.max(limits.declined,rest));input=now},
  // Time spent away from the game is not hesitation.
  resume(now){input=now;clear();quiet=Math.max(quiet,now+limits.firstIdle)}
 }
}
