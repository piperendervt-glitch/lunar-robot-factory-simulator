// Shared by the model and fleet / telemetry selections. Coordinates are
// relative to the rotating frame of the tracker, in metres.
import {clamp} from './physics.mjs'

export const ease=x=>clamp(x)**2*(3-2*clamp(x))
export const paneCentre=i=>[[-1.5,1.5,-4.5,4.5][i%4],-1.2,29-2*Math.floor(i/4)]
export const railOffset=.738
// Clearance under the rigid builder carrier for the 0.25 m³ parcel bay.
export function parkRack(truck,job){
 const tall=truck?.parkCargo?.kg||job?.plan?.kind==='heavy'&&truck?.lineBuilder===job.who
 return tall?.91:0
}

export function parkClimb(t){
 const {phase,progress:p,cell}=t
 if(cell==='earth')return
 if(phase==='mast')
  return Math.max(1.8,.9+2*(t.stages||0)+2*ease((p-.76)/.24))
 if(phase==='upper'||phase==='lower'){
  const height=phase==='upper'?30:10
  return 1.8+(height-2.1)*Math.min(ease((p-.05)/.7),ease((1-p)/.12))
 }
 if(phase==='panel')return paneCentre(t.panels)[2]+.36
 if(phase==='connect')return 11-9.2*ease(p)
}

export function climberPoint(t,az){
 const h=parkClimb(t)
 if(h==null||t.fallen)return
 // First yaw about the local mast, then rotate the vertical onto its axis.
 const x=-railOffset*Math.sin(az),y=-railOffset*Math.cos(az)
 const tx=t.tiltX||0,ty=t.tiltY||0,n=1/Math.hypot(tx,ty,1)
 const dot=(tx*x+ty*y)*n,a=n*(h-dot/(1+n))
 return {x:t.x+x+tx*a,y:t.y+y+ty*a,z:t.baseZ+h*n-dot}
}
