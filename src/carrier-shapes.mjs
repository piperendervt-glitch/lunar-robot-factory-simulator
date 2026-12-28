// The six-legged carrier, after JPL's ATHLETE: a slim frame cut full of
// round windows, limbs of paired plates between barrel joints, smooth
// covers over the drives and a loop of cable at every joint. SI.
import {box as B,cyl as C,rod as R,group,tilt,lathe,loft,place} from './mesh.mjs'
import {plate,soft,round,slot,lay,at,hose,studs,end,profile,stripes,railing} from './forge.mjs'
import {amber,coal,red,white,turned,lead,foil,both,tau,PI,cos,sin,hoop,lamp,aerial,beacon,locker,grate} from './rig-parts.mjs'
import {CARRIER as m} from './heavy-spec.mjs'

const rib='454e56'
// ---- limbs ------------------------------------------------------------------
// Local z runs from joint to joint and x along the pins.
const cheek=(x,fn)=>place([x,0,0],[0,0,1],[0,1,0],[-1,0,0],fn)
const arc=(z,r,a,b,n)=>Array.from({length:n+1},(_,i)=>{const q=a+(b-a)*i/n;return [z+r*cos(q),r*sin(q)]})
function limb(L,r0,r1,l,shin){
 const fine=l===2,n=fine?9:l?4:2,w=.17
 const outline=[...arc(0,r0,PI/2+.35,1.5*PI-.35,n),[.6,-.2],[L-.7,shin?-.21:-.24],...arc(L,r1,-PI/2-.3,PI/2+.3,n),[L-.7,shin?.21:.24],[.6,.2]]
 const holes=l?Array.from({length:4},(_,i)=>{const a=.62+(L-1.35)*i/4,b=a+(L-1.35)/4-.16;return i%2?soft([[a,-.1],[b,-.13],[b,.13],[a,.1]],.05,fine?3:1):round((a+b)/2,0,.125,fine?20:8)}):[]
 for(const s of both)cheek(s*w,()=>plate(outline,.036,amber,{holes,bev:fine?.007:0}))
 // Duct for the leads between the cheeks, and the tubes that space them.
 B(0,0,L/2,.17,.2,L-1.0,coal,l?.03:0)
 if(!l)return
 for(let i=0;i<=4;i++)for(const s of both){const z=.55+(L-1.2)*i/4;R([-w,s*.165,z],[w,s*.165,z],.028,turned,fine?10:5)}
 // Smooth cover over the drive at the thick end of each limb.
 const cover=(z,k)=>loft([[z-k*.62,.1,.1],[z-k*.5,.2,.17],[z-k*.05,.225,.2],[z+k*.1,.17,.14]].sort((a,b)=>a[0]-b[0]).map(([h,a,b])=>Array.from({length:fine?14:8},(_,i)=>{const q=tau*i/(fine?14:8),e=.6,f=v=>Math.sign(v)*Math.abs(v)**e;return [(a+.02)*f(cos(q)),(b+.06)*f(sin(q)),h]})),white)
 cover(L-.62,1);if(shin)cover(.82,1)
 // Leads: a loop round each end that meets the pin on its axis, so the
 // joint can turn without a cable changing its length.
 for(const [k,r,c] of [[0,.022,lead],[1,.017,lead],[2,.012,foil]]){
  const x=.215+.045*k,y=.06*(k-1)
  hose([[x+.06,0,.02],[x+.1,.2+.03*k,.12],[x+.02,.24+y,.45],[x-.0,.13+y,.8],[x,.11+y,L*.5],[x,.12+y,L-.85],[x+.03,.25+y,L-.5],[x+.1,.2+.03*k,L-.14],[x+.06,0,L-.02]],r,c,fine?7:4,fine?5:2)
 }
 if(!fine)return
 for(let i=1;i<6;i++)B(.2,.12,.6+(L-1.3)*i/6,.05,.22,.03,turned,.01)
 for(const s of both)for(const z of [.42,L-.42])for(const t of both)R([s*.186,t*.12,z],[s*.2,t*.12,z],.016,turned,6)
}
export const thigh=l=>limb(m.thigh,.33,.38,l,false)
export const shank=l=>limb(m.shank,.27,.33,l,true)
// Barrel of a joint about local x, r the radius of its pin.
export function barrel(r,l){
 const n=l===2?28:l?14:8
 lay([0,0,0],'x',()=>{
  C(0,0,0,.95*r,.29,coal,n)
  for(const s of both){
   const f=()=>{lathe([[.186,0],[.186,1.04*r],[.225,1.04*r],[.235,.95*r],[.235,0]],turned,n)
    if(l===2)studs(12,.8*r,.235,.05*r+.006,coal)}
   s>0?f():tilt([0,0,0],PI,f)
  }
  // Domed cover of the encoder on the forward end.
  lathe([[.235,.62*r],[.3,.62*r],[.34,.5*r],[.36,.25*r],[.365,0]],white,n)
 })
}
// Motor, brake and reduction outside the pin, on the after end.
export function gear(r,l){
 const n=l===2?26:l?14:8
 lay([0,0,0],'x',()=>tilt([0,0,0],PI,()=>{
  lathe([[.23,0],[.23,.96*r],[.42,.96*r],[.46,.84*r],[.46,.66*r],[.68,.66*r],[.74,.5*r],[.75,0]],white,n)
  if(!l)return
  hoop(.36,.4,1.0*r,.12*r,coal,n);C(0,0,.76,.22*r,.03,red,l===2?14:8)
  if(l!==2)return
  studs(10,.75*r,.46,.016,turned)
  for(let j=0;j<4;j++)hoop(.49+.045*j,.505+.045*j,.72*r,.1*r,coal,22)
 }))
}
// Steering knuckle and the twin bows that hold the wheel from both sides.
// Origin on the ankle pin. +y points to the wheel, .53 m away.
export function foot(l){
 const fine=l===2,n=fine?24:l?12:6
 lay([0,0,0],'y',()=>{C(0,0,.12,.2,.3,coal,n,fine?.02:0);C(0,0,.3,.15,.2,turned,n)})
 B(0,.06,-.02,.66,.2,.3,white,l?.06:0,fine?.015:0)
 const bow=soft([[-.05,-.12],[.16,-.12],[.16,.84],[.3,1.0],[.78,1.0],[.9,.84],[.9,-.14],[1.02,-.14],[1.02,.98],[.86,1.12],[.2,1.12],[-.05,.92]],.07,fine?4:l?2:1)
 for(const s of both)end([s*.33,0,0],1,()=>plate(bow,.055,amber,{bev:fine?.008:0,holes:l?[slot(.055,.42,.09,.36,.03,3),slot(.96,.42,.05,.4,.02,2),slot(.54,1.06,.3,.05,.02,2)]:[]}))
 // Outer bearing plate with the hub, and ties across the crown.
 B(0,.965,0,.72,.055,.2,amber,l?.05:0)
 lay([0,.97,0],'y',()=>{C(0,0,0,.19,.12,coal,n,fine?.015:0);if(l)C(0,0,.07,.12,.03,red,n);if(fine)studs(8,.155,.06,.02,turned)})
 if(!l)return
 for(const [y,z] of [[.24,1.06],[.84,1.06]])R([-.33,y,z],[.33,y,z],.03,turned,n)
 // Guard sheet over the tread and the steering motor above the knuckle.
 B(0,.54,1.075,.6,.5,.02,white,.03)
 if(fine){hose([[.12,-.08,.16],[.2,-.02,.4],[.3,.04,.7],[.3,.2,1.0]],.016,lead,6);for(const s of both)lay([s*.33,.05,.0],'x',()=>studs(6,.1,s>0?.028:-.04,.018,turned))}
}
// ---- body ---------------------------------------------------------------------
// One half. +y outboard, the top of a load deck is z = 0. A half carries
// its own power and can walk off by itself when there is no deck.
const x0=4.35
export function side(l,ready=true){
 const fine=l===2,n=fine?24:l?12:6,y=m.hip
 const beam=soft([[-x0,-.62],[-x0+.45,-.98],[x0-.45,-.98],[x0,-.62],[x0,-.2],[x0-.2,-.1],[-x0+.2,-.1],[-x0,-.2]],.07,fine?3:1)
 const at0=[-2.95,-2.38,-1.81,-1.24,-.67,.67,1.24,1.81,2.38,2.95]
 const holes=l?at0.map(x=>round(x,-.55,.21,fine?24:10)):[]
 for(const s of both)profile(y+s*.17,()=>plate(beam,.04,white,{holes,bev:fine?.01:0}))
 B(0,y,-.1,2*x0-.5,.4,.045,white);B(0,y,-.985,2*x0-1.0,.4,.045,white)
 for(const x of at0)if(l)R([x+.285,y-.17,-.55],[x+.285,y+.17,-.55],.035,turned,fine?10:5)
 R([-x0+.3,y-.02,-.55],[x0-.3,y-.02,-.55],.08,coal,n)
 for(const x of m.axles){
  // Hip: cheeks for the pin and a fork under the deck.
  for(const s of both)profile(y,()=>at([x+s*.31,-.55,0],()=>B(0,0,0,.09,.86,.5,coal,.05,fine?.012:0)))
  end([x,0,0],1,()=>plate(soft([[1.1,-.66],[y-.1,-.63],[y-.1,-.99],[y-.7,-1.06],[1.16,-.84]],.05,fine?3:1),.36,amber,{bev:fine?.015:0,holes:l?[slot(1.92,-.82,.4,.15,.06,3)]:[]}))
  if(l)for(const s of both)profile(1.34,()=>at([x-.348,-.84,s*.09],()=>plate(soft([[-.16,.2],[.16,.2],[.11,-.1],[-.11,-.1]],.05,3),.04,coal)))
 }
 if(!ready)return
 // Claws that lock the deck, with their drives on the beam.
 for(const x of [-2.6,-1.0,1.0,2.6]){
  end([x,0,0],1,()=>plate(soft([[y-.21,-.35],[y-.1,-.35],[y-.06,.06],[y-.12,.1],[y-.26,.1],[y-.26,.02],[y-.19,.0]],.02,2),.24,red))
  if(l)B(x,y-.02,-.03,.34,.24,.1,coal,.03)
 }
 // Power: battery and drive cases hung on the outer face between the hips.
 for(const s of both){
  const a=s>0?.62:-3.08
  locker([a,a+2.46],[y+.22,y+.66],[-.98,-.24],1,l,{doors:3,text:s>0?'':'LC20',size:.2})
  grate(a,a+2.46,y+.0,y+.7,-.03,l)
  if(l)railing([[a+.05,y+.68,-.03],[a+2.41,y+.68,-.03]],amber,l,1.05)
  // Lamps, antenna and beacon on each nose.
  if(l){for(const [v,z] of [[-.1,-.42],[.12,-.42]])group([0,0,0],s>0?0:PI,()=>lamp([x0+.1,s*(y+v),z],l,.08))
   end([s*(x0+.02),y,-.66],s,()=>stripes(.36,.14,amber,.18))
   lay([s*(x0-.02),y,-.78],'y',()=>{hoop(-.03,.03,.1,.035,red,fine?20:8)})}
 }
 if(!l)return
 beacon([-3.95,y,-.08],l);aerial([-3.7,y+.08,-.08],1.1,l)
 // Loom from the cases through the windows to every hip.
 for(const x of m.axles)hose([[x-.62,y+.3,-.5],[x-.45,y+.32,-.62],[x-.32,y+.3,-.72],[x-.24,y+.05,-.79]],.022,lead,fine?7:4)
}
// Load deck that stands on its own legs. The top of the plates is z = 0.
export function deckPlate(l){
 for(let j=-4;j<=4;j++)B(.991*j,0,-.432,.12,4.6,.375,coal)
 for(const s of both){B(0,.86*s,-.47,8.5,.05,.4,coal);for(const e of both)B(0,.86*s,-.47+.21*e,8.5,.2,.04,coal)}
 B(0,0,-.238,8.62,4.6,.131,coal)
 if(l)for(let j=-5;j<=5;j++){
  const x=j*.768
  B(x,0,-.132,.754,4.55,.114,[white,'d4d6d6','e0dfdb'][(j+6)%3],.026)
  for(const s of both){
   B(x,s*2.036,-.05,.427,.246,.096,coal,.013)
   if(l===2)for(const u of both)C(x+u*.165,s*2.036,-.012,.032,.024,turned,6)
  }
 }
 for(const s of both){B(0,2.29*s,-.12,8.62,.08,.2,amber);if(l)for(const u of both)group([u*3.4,s*2.331,-.12],s>0?Math.PI/2:-Math.PI/2,()=>place([0,0,0],[0,1,0],[0,0,1],[1,0,0],()=>stripes(1.6,.17,coal,.24)))}
}
