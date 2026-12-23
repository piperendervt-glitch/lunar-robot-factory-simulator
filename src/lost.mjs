// Works out from the player's own actions whether they are stuck. It never
// reads the state of the base, and all times are real milliseconds. While the
// player is giving orders, driving or moving the camera, it stays silent.
const MINUTE=60000
export const limits={
 refusals:3,refusalSpan:90000,    // refused orders with none accepted between
 places:6,placeSpan:75000,        // pages and machines opened without an order
 idle:MINUTE,firstIdle:40000,     // no input at all while nothing is under way
 waiting:25000,                   // time sped up although nothing is under way
 rest:4*MINUTE,longest:32*MINUTE, // before the same kind of offer comes again
 between:2*MINUTE,declined:10*MINUTE,stays:20000
}
export function lostDetector(now=0){
 let input=now,ordered=false,refused=[],visited=[],fast,quiet=now+limits.firstIdle,offered
 const again={}
 const clear=()=>{refused=[];visited=[];fast=undefined}
 const settle=(now,time=limits.between)=>{offered=undefined;quiet=Math.max(quiet,now+time);clear()}
 // An offer nobody wanted comes less often each time.
 function unwanted(now){
  const kind=offered?.reason
  if(!kind)return
  const rest=Math.min(limits.longest,2*(again[kind]?.rest||limits.rest))
  again[kind]={rest,until:now+rest}
 }
 return {
  get offered(){return offered?.reason},
  // Any key, click or camera movement.
  input(now){input=now},
  // An order the base accepted. The player knows what to do.
  order(now){
   input=now;ordered=true;clear()
   if(offered)settle(now)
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
    // Ignoring an offer is an answer too.
    if(now-offered.at>=limits.stays){unwanted(now);settle(now);input=now}
    return offered?.reason
   }
   if(busy||speed<=1)fast=undefined
   else fast??=now
   if(busy)input=Math.max(input,now-limits.idle/2)
   if(!free||now<quiet)return
   refused=refused.filter(t=>now-t<limits.refusalSpan)
   visited=visited.filter(v=>now-v.t<limits.placeSpan)
   const signs={refused:refused.length>=limits.refusals,search:visited.length>=limits.places,
    idle:fast!=null&&now-fast>=limits.waiting||!busy&&now-input>=(ordered?limits.idle:limits.firstIdle)}
   const reason=Object.keys(signs).find(kind=>signs[kind]&&now>=(again[kind]?.until??0))
   if(reason)offered={reason,at:now}
   return reason
  },
  // Accepted, or the player called without being asked.
  accept(now){
   for(const kind in again)delete again[kind]
   settle(now);input=now
  },
  decline(now){unwanted(now);settle(now,limits.declined);input=now},
  // Time spent away from the game is not hesitation.
  resume(now){input=now;clear();quiet=Math.max(quiet,now+limits.firstIdle)}
 }
}
