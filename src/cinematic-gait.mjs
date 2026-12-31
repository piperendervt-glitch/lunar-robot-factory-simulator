// Display only. The boot solver owns the clock, contact points and lunar
// gravity. Nothing here runs from the keys or changes the simulated EVA.
const {cos,PI,exp,max,min}=Math
const bound=x=>max(-1,min(1,x))
const rest={support:0,drive:0,bank:0,height:0,twist:0}

export function carrySuit(s,p){
 const {c,s:sn,weight,fit,dt}=p
 if(!weight){s.balance=null;return rest}
 const [left,right]=s.feet
 // Store the filtered values before applying the start/stop envelope.
 // Reapplying the envelope to the filter memory would depend on FPS.
 const old=s.balance
 const ease=(a,b,lag)=>b+((a??0)-b)*exp(-dt/lag)
 // Stance lasts the first 30% of the existing lunar lope. Centre the
 // transfer over the loaded sole halfway through that interval. The
 // pelvis rolls down on the free side, before fitting both knees.
 const load=s.moving?-cos(PI*(s.step-.15)):0
 // Measure the split of the soles along the body's forward axis.
 // It changes sign when backing up and vanishes in a pure sidestep.
 // The opposite arm and shoulder follow with a little inertia.
 const split=(left.y-right.y)*c-(left.x-right.x)*sn
 const across=bound(p.vx*c+p.vy*sn)
 const balance=s.balance={
  load:ease(old?.load,load,.055),
  drive:ease(old?.drive,bound(split/.52),.055),
  across:ease(old?.across,across,.12),
  height:ease(old?.height,p.lift,.05)
 }
 const support=weight*balance.load,drive=weight*balance.drive
 p.sway=.028*support
 p.bank=fit.bank*(1-weight)-.05*support
 if(s.moving)p.lean*=bound((p.vy*c-p.vx*sn)/p.speed)
 // Keep the shoulder yoke closer to level than the tilted pelvis.
 // Filter the ballistic lift (including knee compression) at the neck.
 const bank=.026*support+.045*weight*balance.across
 const height=.32*weight*balance.height
 return {support,drive,bank,height,twist:.063*drive}
}
