// Appearance only. A saved pressure maximum cannot tell us which way a
// wheel travelled or how much it slipped. Keep a short record of actual
// grouser contacts outside the world, keyed like the worker's dirtiness.
import {SCALE,STRIDE} from './terrain.mjs'
import {onGarageFloor} from './deposition.mjs'
import {teeth,toothAngle,halfBlade} from './tread-profile.mjs'

const step=2*Math.PI/teeth
// Tire geometry, local +X at angle zero. The wheel rotates by -r.wheel.
const phase=Math.PI/2+toothAngle-halfBlade
const limit=2048
export const recentTracks=new WeakMap()

// Record a chassis pose for every passing grouser. The six hubs share
// an encoder phase. Never draw a chord across a turn or a skipped frame.
export function crossings(p,r,out){
 if(p.ramp||r.ramp||p.x===r.x&&p.y===r.y||p.wheel===r.wheel)return
 const a=(p.wheel-phase)/step,b=(r.wheel-phase)/step
 const sign=Math.sign(b-a)
 for(let i=Math.floor(a*sign)+1;i<=b*sign;i++){
  const t=(i*sign-a)/(b-a)
  out.push(p.x+t*(r.x-p.x),p.y+t*(r.y-p.y),p.a+t*(r.a-p.a))
 }
 if(out.length>6*limit)out.splice(0,out.length-3*limit)
}

export function travelRecorder(w,out){
 // Never feed a station view positions it hasn't received.
 if(w.downlink)return
 const prev=[]
 function sample(){
  for(let i=0;i<w.rovers.length;i++){
   const r=w.rovers[i],p=prev[i]??={}
   if(p.wheel!=null)crossings(p,r,out)
   p.x=r.x;p.y=r.y;p.a=r.a;p.wheel=r.wheel;p.ramp=!!r.ramp
  }
 }
 sample()
 return sample
}

// Commit only after the worker response has survived cancellation. A
// change in elevation also invalidates stamps on newly exposed soil.
export function rememberTracks(terrain,out){
 const {pressure,rev}=terrain
 let history=recentTracks.get(pressure)
 if(!history){
  if(!out.length)return
  history={marks:[],rev,first:0}
  recentTracks.set(pressure,history)
 }
 if(history.rev!==rev){
  const keep=history.marks.filter(p=>pressure[p.node])
  if(keep.length<history.marks.length){
   history.first+=history.marks.length
   history.marks=keep
  }
  history.rev=rev
 }
 const marks=history.marks
 for(let i=0;i<out.length;i+=3){
  const c=Math.cos(out[i+2]),s=Math.sin(out[i+2])
  for(const u of [-.418,0,.418])for(const v of [-.457,.457]){
   const x=out[i]+c*u-s*v,y=out[i+1]+s*u+c*v
   const node=Math.round(x*SCALE)+STRIDE*Math.round(y*SCALE)
   if(pressure[node]&&!onGarageFloor(x,y))marks.push({x,y,c,s,node})
  }
 }
 // Trim in blocks so a long haul doesn't force a redraw every tick.
 if(marks.length>6*limit){
  const n=marks.length-3*limit
  marks.splice(0,n);history.first+=n
 }
}
