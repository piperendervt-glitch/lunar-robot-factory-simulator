// Appearance only. A saved pressure maximum cannot tell us which way a
// wheel travelled or how much it slipped. Keep a short record of actual
// grouser contacts outside the world, keyed like the worker's dirtiness.
import {SCALE,STRIDE} from './terrain.mjs'
import {onGarageFloor} from './deposition.mjs'
import {teeth,toothAngle,halfBlade} from './tread-profile.mjs'
import {vehicle} from './rover.mjs'
import {machine} from './heavy-spec.mjs'
import {wheelsOf} from './heavy-seat.mjs'

const step=2*Math.PI/teeth
// Tire geometry, local +X at angle zero. The wheel rotates by -r.wheel.
const phase=Math.PI/2+toothAngle-halfBlade
const limit=2048
// A negative scale names the heavy machine whose wheels left the prints.
const heavies=['excavator','crane','carrier','paver','cruiser']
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
 const prev=[],poses=[],large=new Map()
 function sample(){
  for(const r of w.heavy||[])if(r.ready&&machine(r)&&!r.walking){
   const p=large.get(r.id),phase=r.wheelAngle*32/(2*Math.PI)
   if(p&&phase!==p.phase){
    const sign=Math.sign(phase-p.phase)
    for(let k=Math.floor(sign*p.phase)+1;k<=phase*sign;k++){
     const f=(k*sign-p.phase)/(phase-p.phase)
     out.push(p.x+f*(r.x-p.x),p.y+f*(r.y-p.y),p.a+f*(r.a-p.a),-1-heavies.indexOf(r.kind))
    }
    if(out.length>8*limit)out.splice(0,out.length-4*limit)
   }
   large.set(r.id,{x:r.x,y:r.y,a:r.a,phase})
  }
  for(let i=0;i<w.rovers.length;i++){
   const r=w.rovers[i],p=prev[i]??={}
   if(p.wheel!=null){
    crossings(p,r,poses)
    if(poses.length){
     const {scale}=vehicle(r)
     for(let j=0;j<poses.length;j+=3)out.push(poses[j],poses[j+1],poses[j+2],scale)
     poses.length=0
     if(out.length>8*limit)out.splice(0,out.length-4*limit)
    }
   }
   p.x=r.x;p.y=r.y;p.a=r.a;p.wheel=r.wheel;p.ramp=!!r.ramp
  }
 }
 sample()
 return sample
}

const vehicleSpots=[-.418,0,.418].flatMap(u=>[-.457,.457].map(v=>({u,v})))
// Commit only after the worker response has survived cancellation. A
// change in elevation also invalidates stamps on newly exposed soil.
export function rememberTracks(terrain,out,contacts,retain){
 const {pressure,rev}=terrain
 let history=recentTracks.get(pressure)
 if(!history){
  if(!out.length&&!contacts?.length)return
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
 // A vehicle with its own axle layout can supply individual contact
 // points. They use the same pressure keys, revision and bounded history.
 if(contacts)for(const q of contacts)if(pressure[q.node])marks.push(q)
 for(let i=0;i<out.length;i+=4){
  const c=Math.cos(out[i+2]),s=Math.sin(out[i+2]),scale=out[i+3]
  const kind=heavies[-1-scale],b=kind&&machine({kind}).b/.144
  const spots=kind?wheelsOf({kind,ready:true,hang:true}):vehicleSpots
  for(const {u,v} of spots){
   const x=out[i]+c*u-s*v,y=out[i+1]+s*u+c*v
   const node=Math.round(x*SCALE)+STRIDE*Math.round(y*SCALE)
   if(pressure[node]&&!onGarageFloor(x,y))marks.push(kind?{x,y,c,s,node,heavy:true,scale:b}:{x,y,c,s,node,scale})
  }
 }
 // Trim in blocks so a long haul doesn't force a redraw every tick.
 if(marks.length>6*limit){
  const n=marks.length-3*limit
  // A parked camera vehicle can outlive many passes of remote
  // machinery. Retain at most one local window as well as the tail.
  const trimmed=marks.splice(0,n)
  if(retain)marks.unshift(...trimmed.filter(retain).slice(-2*limit))
  history.first+=n
 }
}
