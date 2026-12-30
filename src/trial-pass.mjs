// The way through a lock, in seconds from the moment the view has gone dark:
// what is heard, how much air there is, and when the scene changes. Where the
// visitor chose to take the helmet off indoors, it comes off once the lock has
// filled and hangs on the back of the pack until the way out. It is on and
// latched before the air leaves.
const suited={hold:3.1,
 in:[[0,'hatch'],[0,'fill']],out:[[0,'hatch'],[0,'vent']],
 air:(out,t)=>out?1-1.15*t/2.6:t/2.6}
const bare={hold:4.2,
 in:[[0,'hatch'],[0,'fill'],[2.25,'helmet-off',true],[2.95,'helmet-dock']],
 out:[[0,'hatch'],[.15,'helmet-on',false],[1.95,'vent']],
 air:(out,t)=>out?1-(t-1.95)/1.8:t/2.2}
// From one room to the next there is air on both sides. When the bridge comes
// up to the shuttle, its bellows meet the hull and the latches turn first.
const full=()=>1
export const between={hold:1.5,cues:[[0,'hatch']],air:full}
export const docking=helmet=>({hold:helmet?6.6:5.4,air:full,
 cues:[[.4,'contact'],[2.6,'latch'],[3.9,'hatch'],...helmet?[[4.7,'helmet-off',true],[5.4,'helmet-dock']]:[]]})
// Docking already has a closed shutter for the entire mechanical sequence.
// The job remains attached even after the scene has been installed.
export function needsRoomNotice(pass){
 return !!pass.job&&!(pass.told>1)&&
  (pass.at!=='landing'||!pass.scene&&pass.t>=.4+pass.way.hold)
}
export function finishRoomNotice(pass,tracking){
 pass.late=false
 if(pass.at==='landing'&&pass.roomNotice&&tracking?.notice===pass.roomNotice)
  tracking.until=tracking.time
}
export function passage(out,helmet){
 const p=helmet?bare:suited
 return {hold:p.hold,cues:out?p.out:p.in,air:t=>Math.max(0,Math.min(1,p.air(out,t)))}
}
