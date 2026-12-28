// A home of the crewed base, before and after its shell. Lower floor in
// iron 4.4 m across, two floors 6.5 m across above it, and the way in with
// lock, two suitports and the radiator over the door. SI, local origin on
// the floor of the lower room.
import * as T from 'three'
import {box as B,cyl as C,rod as R,group,lathe,tilt,along,loft} from './mesh.mjs'
import {both,beam,cable,ring,steel,rim,alloy,dark,seal,foil,safety,white,edge} from './heavy-geometry.mjs'
import {HOME} from './shelter.mjs'
import {corners} from './building-space.mjs'

const {PI,abs,cos,sin,max,min}=Math,tau=2*PI
const M=()=>new T.Matrix4(),paint=[white,'d4d6d6','e0dfdb'],glass='112333'
const around=(n,fn,a=0)=>{for(let i=0;i<n;i++)group([0,0,0],a+tau*i/n,()=>fn(i))}
const r=HOME.lower.r,q=HOME.upper.r,deck=HOME.lower.h,roof=deck+HOME.upper.h
function bed(depth,l){
 // Eight fired blocks under the ring beam, down to firm ground.
 around(8,i=>{
  B(2.72,0,-.13-depth/2,1.0,1.5,depth,i%2?'7d7b77':'878682',l?.08:0,l?.04:0)
  B(2.86,0,-.09,.62,.72,.1,steel,l?.04:0)
  if(l===2)for(const a of both)for(const b of both)C(2.86+a*.24,b*.28,-.025,.026,.05,rim,6)
 },PI/8)
 C(0,0,-.13-depth/2,2.3,depth,'7d7b77',l?32:12)
}
function lower(l){
 const n=l===2?64:l?36:16
 ring(-.12,.06,r+.16,.3,steel,n,l?.02:0)
 lathe([[.06,r-.05],[.06,r],[2.42,r],[2.5,r+.09],[2.6,r+.5],[2.74,q-.24],[2.95,q-.05],[3.1,q]],'d4d6d6',n)
 lathe([[.06,r],[0,.0]],dark,n)
 if(l)for(const z of [.16,1.22,2.3])ring(z-.035,z+.035,r+.055,.06,alloy,n,.01)
 // The upper floors stand on eight raking legs as well as on the wall.
 around(8,i=>{
  beam([2.86,0,-.03],[q-.12,0,2.78],.17,.13,white)
  if(l){R([2.86,-.16,.03],[2.86,.16,.03],.075,steel,12);R([q-.12,-.15,2.76],[q-.12,.15,2.76],.07,steel,12)}
 },PI/8)
 if(!l)return
 around(24,i=>{
  const a=(tau*i/24)%PI
  if(Math.abs(cos(tau*i/24))>.9||sin(tau*i/24)<-.85)return
  B(r+.035,0,1.24,.05,.035,2.05,i%2?alloy:edge)
 })
 // Knuckle stays, one on every second frame of the drum above.
 if(l===2)around(48,i=>{const a=[r+.13,0,2.52],b=[q-.21,0,2.74];beam(a,b,.03,.05,edge)})
 // Services come up out of the ground beside the wall.
 for(let j=0;j<4;j++){
  const a=2.05+j*.085,u=r+.1,x=u*cos(a),y=u*sin(a)
  cable([[x*1.18,y*1.18,-.1],[x*1.06,y*1.06,.18],[x,y,.4],[x,y,2.3],[1.38*x,1.38*y,2.78],[1.47*x,1.47*y,3.2]],j<2?.045:.026,j%2?foil:seal)
 }
}
// A passage to the neighbour, or the shut port where one can be joined.
const port=(joined,l)=>()=>{
 const z=1.28
 along([r-.12,0,z],[r+.34,0,z],h=>{ring(0,h,1.0,.12,steel,l?40:14,l?.015:0);ring(h-.09,h,1.08,.1,edge,l?40:14,l?.012:0)
  if(!joined)C(0,0,h-.06,.92,.06,white,l?40:14,l?.02:0)
  if(l)for(let i=0;i<16;i++)group([0,0,0],tau*i/16,()=>B(1.045,0,h+.012,.07,.1,.045,dark,.012))
 })
 if(!joined&&l){
  C2([r+.4,0,z],.16,'454e56');for(let i=0;i<6;i++){const a=tau*i/6;beam([r+.37,.14*cos(a),z+.14*sin(a)],[r+.37,.8*cos(a),z+.8*sin(a)],.05,.04,edge)}
  R([r+.44,-.2,z],[r+.44,.2,z],.024,safety,10)
 }
 if(joined)along([r+.3,0,z],[HOME.pitch/2,0,z],h=>{
  C(0,0,h/2,.93,h,paint[1],l?36:12)
  if(l)for(let u=.28;u<h;u+=.34)ring(u-.03,u+.03,.985,.07,alloy,36,.012)
  B(0,-.98,h/2,.16,.1,h-.2,foil,.03)
 })
}
const C2=(p,s,k)=>R([p[0]-.03,p[1],p[2]],[p[0]+.03,p[1],p[2]],s,k,18)
const BAYS=24
function window(z,l){
 // Four panes in a deep frame, with the shutter slid to the side.
 along([q-.06,0,z],[q+.16,0,z],h=>{ring(0,h,.45,.1,steel,l?36:12,l?.015:0);C(0,0,h-.1,.36,.03,glass,l?36:12)
  if(l){ring(h-.02,h+.015,.4,.05,edge,36,.008);for(let i=0;i<12;i++)group([0,0,0],tau*i/12,()=>C(.41,0,h+.02,.014,.02,rim,6))}
 })
 if(!l)return
 for(const s of both)B(q+.09,.42,z+s*.5,.07,1.66,.05,alloy,.01)
 B(q+.12,.95,z,.05,.86,.92,paint[2],.1,.015);B(q+.155,.95,z,.03,.2,.05,safety,.01)
}
function upper(l){
 const n=l===2?72:l?36:18,mid=deck+HOME.upper.h/2
 // Pressure wall, then bolted panels against small stones and heat.
 lathe([[3.05,q-.04],[roof-.4,q-.04]],dark,n)
 for(const [a,b,t] of [[3.08,mid-.08,0],[mid+.08,roof-.42,1]]){
  if(!l){lathe([[a,q],[b,q]],paint[t],n);continue}
  around(BAYS,i=>{
   const w=2*q*Math.tan(PI/BAYS)-.03,open=i%6===3
   if(open){
    for(const [lo,hi] of [[a,(a+b)/2-.62],[(a+b)/2+.62,b]])B(q-.012,0,(lo+hi)/2,.045,w,hi-lo-.02,paint[(i+t)%3],l===2?.03:0,l===2?.012:0)
    B(q-.02,0,(a+b)/2,.03,w,1.22,edge)
   }else B(q-.012,0,(a+b)/2,.045,w,b-a-.02,paint[(i*2+t+(i>>2))%3],l===2?.03:0,l===2?.012:0)
   if(l===2&&!open)for(const z of [a+.1,(a+b)/2,b-.1])for(const s of both)C1(q+.012,s*(w/2-.06),z)
  },PI/BAYS)
 }
 for(const z of [3.06,mid,roof-.4])ring(z-.07,z+.07,q+.06,.12,z===mid?edge:alloy,n,l?.015:0)
 for(const z of [(3.08+mid)/2,(mid+roof-.34)/2])around(4,()=>window(z,l),PI/4)
 // Dished roof with ribs, the hatch to the crown and the lifting eyes.
 lathe([[roof-.36,q],[roof-.12,q-.1],[roof+.1,q-.42],[roof+.32,q-1.2],[roof+.42,q-2.1],[roof+.45,.0]],paint[2],n)
 if(!l)return
 around(12,i=>{
  cable([[q+.02,0,roof-.32],[q-.07,0,roof-.09],[q-.41,0,roof+.125],[q-1.19,0,roof+.345],[.72,0,roof+.46]],.03,i%3?alloy:edge)
  if(i%3===0){B(q-.46,0,roof+.16,.3,.12,.1,steel,.02);tilt([q-.46,0,roof+.29],PI/2,()=>ring(-.03,.03,.11,.045,safety,16))}
 },PI/12)
 C(0,0,roof+.5,.62,.12,steel,36,.02);C(0,0,roof+.58,.5,.07,white,36,.02)
 for(const s of both)R([-.2,s*.16,roof+.66],[.2,s*.16,roof+.66],.018,safety,8)
 B(.0,0,roof+.64,.44,.05,.04,dark,.01)
 // Air and water stores stand on the roof in a rack, under foil.
 for(const [x,y] of [[1.5,.9],[1.5,-.2],[-1.3,1.2]]){
  along([x-.42,y,roof+.72],[x+.42,y,roof+.72],h=>lathe([[0,0],[.03,.16],[.12,.25],[h-.12,.25],[h-.03,.16],[h,0]],foil,24))
  for(const s of both){B(x+s*.24,y,roof+.5,.05,.42,.1,steel);if(l===2)ringX(x+s*.24,y,roof+.72,.262)}
 }
 cable([[1.1,.9,roof+.72],[.9,.8,roof+.6],[.75,.2,roof+.52]],.022,alloy)
 // Ladder on the north side, from the ground to the roof rail.
 group([0,0,0],PI/2,()=>{
  for(const s of both)cable([[q+.3,s*.22,-.1],[q+.3,s*.22,roof+.1],[q+.05,s*.22,roof+.45],[q-.7,s*.22,roof+.62]],.024,safety)
  for(let z=.2;z<roof+.1;z+=.31)R([q+.3,-.22,z],[q+.3,.22,z],.014,alloy,8)
  for(let z=3.2;z<roof;z+=1.45)for(const s of both)R([q,s*.22,z],[q+.3,s*.22,z],.018,steel,8)
 })
}
const C1=(x,y,z)=>R([x,y,z],[x+.012,y,z],.017,rim,6)
const ringX=(x,y,z,s)=>along([x-.02,y,z],[x+.02,y,z],h=>ring(0,h,s,.015,alloy,24))
// Way in. The lock is the wider part outside the wall of the shell.
function porch(l){
 const z=1.28,n=l===2?48:l?28:12
 along([0,-r+.1,z],[0,-5.5,z],h=>{
  C(0,0,h/2,.98,h,paint[1],n)
  if(l)for(let u=.3;u<h;u+=.42)ring(u-.03,u+.03,1.03,.07,alloy,n,.012)
 })
 along([0,-5.4,z],[0,-9.94,z],h=>{
  lathe([[0,.98],[.02,1.06],[.12,1.12],[h-.12,1.12],[h-.02,1.06],[h,.98]],white,n)
  C(0,0,h-.03,1.0,.05,edge,n)
  if(l)for(const u of [.2,1.5,2.8,h-.25])ring(u-.04,u+.04,1.165,.07,alloy,n,.014)
 })
 // Saddles under the vessel.
 for(const y of [-5.9,-9.0])for(const s of both){B(s*.62,y,-.02,.24,.34,.75,steel,l?.03:0);if(l)B(s*.62,y,-.36,.44,.5,.08,edge,.03)}
 if(!l)return
 // Outer hatch: rounded, with its wheel, a small window and a grab rail.
 const Y=-9.955
 loft([[.94,0],[.94,-.05],[.9,-.075]].map(([k,d])=>door(.56*k,.86*k).map(([x,h])=>[x,Y+d,z+h])),steel)
 loft([[.86,-.07],[.86,-.13],[.8,-.155]].map(([k,d])=>door(.56*k,.86*k).map(([x,h])=>[x,Y+d,z+h])),paint[2])
 tilt([0,Y-.15,z+.42],PI/2,()=>{ring(-.01,.035,.17,.045,edge,28,.008);C(0,0,.01,.13,.02,glass,28)})
 tilt([0,Y-.21,z-.06],PI/2,()=>{ring(-.012,.012,.17,.026,safety,28);for(let i=0;i<3;i++)group([0,0,0],tau*i/6,()=>B(0,0,0,.31,.022,.018,safety));C(0,0,-.03,.035,.1,steel,14)})
 for(const s of both){
  for(const h of [-.45,.3])B(-.5,Y-.1,z+h,.12,.1,.16,steel,.02)
  cable([[s*.74,Y,z-.4],[s*.74,Y-.12,z-.36],[s*.74,Y-.12,z+.4],[s*.74,Y,z+.44]],.02,safety)
  suitport(s,l)
 }
 // Step, lamp and the plate with the number of the home.
 for(const [y,h,k] of [[Y-.28,.05,.5],[Y-.62,-.12,.34]])B(0,y,h-.1,1.3,k,.08,edge,.03)
 for(const s of both)for(const y of [Y-.12,Y-.7])R([s*.55,y,-.4],[s*.55,y,.0],.03,alloy,8)
 if(l===2)for(let j=-6;j<=6;j++)B(j*.095,Y-.28,-.002,.03,.46,.012,steel)
 B(0,Y-.12,2.36,.62,.26,.05,edge,.02);B(0,Y-.12,2.29,.44,.18,.09,dark,.02)
 for(const s of both)cable([[s*.66,-5.3,2.3],[s*.7,-5.62,2.3],[s*.7,-9.0,2.3],[s*.74,-9.24,2.42],[s*.74,-9.24,2.52]],.028,s>0?foil:seal)
 radiator(l)
}
const door=(w,h)=>Array.from({length:20},(_,i)=>{const a=tau*i/20,c=cos(a),s=sin(a);return [w*Math.sign(c)*Math.abs(c)**.55,h*Math.sign(s)*Math.abs(s)**.55]})
// The suit stays outside. Its back plate locks into this frame.
function suitport(s,l){
 group([s*1.06,-9.28,1.22],s>0?0:PI,()=>{
  const plate=(k,x)=>door(.34*k,.62*k).map(([y,h])=>[x,y,h])
  loft([plate(1.12,-.1),plate(1.12,.1),plate(1.04,.13)],steel)
  loft([plate(.96,.12),plate(.96,.17),plate(.88,.2)],dark)
  loft([plate(.7,.19),plate(.66,.235)],paint[0])
  for(const t of both){B(.17,t*.36,0,.08,.05,.8,edge,.015);for(const z of [-.4,0,.4])B(.21,t*.35,z,.06,.09,.1,safety,.015)}
  // Hood that keeps dust off the seal, and a rail to hold on to.
  loft([[[.04,-.46,.72],[.04,.46,.72],[.04,.46,.76],[.04,-.46,.76]],[[.44,-.42,.62],[.44,.42,.62],[.44,.42,.65],[.44,-.42,.65]]],white)
  for(const t of both)beam([.06,t*.44,.5],[.42,t*.41,.63],.025,.03,edge)
  cable([[.1,-.42,-.72],[.32,-.42,-.72],[.32,.42,-.72],[.1,.42,-.72]],.018,safety)
 })
}
function radiator(l){
 for(const s of both){R([s*.78,-9.28,2.2],[s*.78,-9.28,3.72],.035,white,10);B(s*.78,-9.28,2.2,.16,.2,.1,steel,.02);beam([s*.78,-8.95,2.3],[s*.78,-9.26,3.1],.03,.04,edge)}
 for(let i=0;i<5;i++){
  const x=(i-2)*.36
  B(x,-9.28,3.12,.34,.03,1.14,'1a242e')
  for(const s of both)for(let j=-1;j<=1;j++)B(x+j*.1,-9.28+s*.02,3.12,.012,.014,1.1,'41505e')
 }
 for(const z of [2.52,3.72])R([-.94,-9.28,z],[.94,-9.28,z],.036,foil,12)
}
const lamp=()=>B(0,-10.075,2.238,.4,.14,.012,'f2f2ea',.02)
export function home(api,w,t,p){
 const {piece,l,road,metal,fused}=api,list=corners.map(([a,b])=>road(t.x+2*a,t.y+2*b))
 const top=max(...list)+.1,low=min(...list,road(t.x+2.7,t.y),road(t.x-2.7,t.y),road(t.x,t.y+2.7),road(t.x,t.y-2.7)),f=M().makeTranslation(t.x,t.y,top),depth=max(.15,top-low+.1)
 piece('bed',f,()=>bed(depth,l),metal,1,depth.toFixed(2))
 if(p>.08)piece('lower',f,()=>lower(l))
 if(p>.34)piece('upper',f,()=>upper(l))
 if(p<.9)return
 for(const s of both){
  const joined=t.ready&&w.heavy.some(o=>o.ready&&(o.kind==='home'&&o.y===t.y&&o.x===t.x+s*HOME.pitch||
   o.kind==='passage'&&abs(o.points[0][1]-t.y)<.1&&abs(o.points[0][0]-t.x-s*(HOME.lower.r+.34))<.1))
  piece(joined?'passage':'port',s>0?f:f.clone().multiply(M().makeRotationZ(PI)),port(joined,l),metal,2)
 }
 // The vessel is level. Its saddles take up what the ground falls away.
 piece('porch',f,()=>porch(l))
 if(!l)return
 const lit=t.ready&&w.habitats?.some(h=>h.home===t.id&&h.on)
 if(lit)api.lamp(1,.95,.86,.16)
 piece('lamp',f,lamp,lit?api.lamps:metal)
}
