// Display-only finish of the expedition's outdoor machinery.
import {BufferAttribute,Mesh} from 'three'
import {clamp,MOON} from './physics.mjs'
import {EXCAVATOR} from './heavy.mjs'
import {convexDistances} from './surface-chart.mjs'
import {bakeVisibility,applyVisibility} from './visibility.mjs'

export const paneF0=[.318,.224,.105]
export const paneRoughness=.105

// The six-legged carrier has shielded cameras, not a driver. Where
// there is an opaque receiver behind the coating only R is returned.
export function shield(color,surf,i){
 color.setXYZ(i,...paneF0)
 surf.setXY(i,1,paneRoughness)
}

// Per square metre, in grams. A random monolayer of the median grains
// in future-grain-launch covers 1 - exp(-1) of the stock, counting
// overlapping silhouettes just once. No material leaves the inventory.
const monolayer=1000*4*3000*35e-6/3
export const retainedCover=grams=>-Math.expm1(-grams/monolayer)
const reach=2.45**2/(2*MOON.g)
const spin=2*EXCAVATOR.speed/EXCAVATOR.D
// The lift arm travels at -0.204 rad about its transverse pin in
// heavy-view. Use that attitude for the accumulated spray on the arm.
const liftSin=Math.sin(.204),liftCos=Math.cos(.204)

// Local cavities between ribs, spokes and bucket returns. Reuse the
// result across the six identical rigs. Rotate neither the drum nor the
// wheel into a preferred phase: for those parts use all azimuths.
// The coarser hull survey already includes these objects as solids,
// so take the tighter bound on visibility instead of multiplying twice.
const cavities=new Map()
function localAccess(g,part,level){
 const hull=g.attributes.visibility
 const key=[part,level,g.attributes.position.count,!!hull].join(':')
 let open=cavities.get(key)
 const mesh=new Mesh(g,null)
 if(!open){
  open=bakeVisibility(mesh,128,20)
  const rotating=part==='wheel'||part==='drum'
  for(let i=0;i<open.length;i+=2){
   const ground=rotating?open[i]:open[i+1]
   open[i+1]=hull?Math.min(hull.array[i+1],ground):ground
  }
  cavities.set(key,open)
 }
 applyVisibility([mesh],open)
}

// What a surface holds, in grams per square metre, where each kilogram
// thrown by the tread or the drum lands with a little scatter.
const scatter=(x,y,z)=>1+.125*Math.sin(x*6.1+y*5.3+z*3.4)+.125*Math.sin(y*19.6-z*12.8-x*3.9)
function settle(g,i,code,grams,contact,wear,lens){
 const {dust,finish}=g.attributes,a=g.attributes.weather.array,load=retainedCover(grams),j=i*4
 dust.setX(i,load)
 // On the tour 64 denotes outdoor stock and 32 a modelled deposit
 // already including impaction, settling and sheltered pockets.
 finish.setXY(i,code|96,Math.round(255*wear))
 a[j]=Math.round(load*65535)
 a[j+1]=lens?65535:Math.round(load*1023)
 a[j+2]=Math.round(contact*65535)
}
// Around a wheel of the diameter D: a radial web in the spray catches more
// than the hub, and every contact wipes the outermost 28 mm of the bars.
// At 0.5 m/s the rim acceleration of 0.227 m/s² sweeps loose powder off the
// side faces. Compare it with the weight averaged over a turn.
function tread(r,axial,pocket,plume,contact,turning){
 const tangent=Math.sqrt(Math.max(0,1-axial*axial)),hoop=clamp((r-.85)/.09)
 let grams=(1.1+29*tangent/Math.PI+72*tangent*hoop+53*pocket*pocket)*plume*(1-.96*contact)
 if(turning){
  const outward=spin*spin*r*axial,weight=MOON.g*tangent/Math.PI
  grams*=1-.75*outward/Math.max(1e-6,weight+outward)
 }
 return grams
}

// Excavators, leg carriers and pavers keep the paint and stock of their own
// shapes. Only soil and polished contact are added. Without m the part is
// one rigid piece about its own origin, with m a whole parked machine.
export function plantFinish(g,part,m,level=1){
 const wheel=part==='wheel',drum=part==='drum',arm=part==='arm'
 if(!m&&level){
  if(['upper','chassis','arm','drum'].includes(part))convexDistances(g)
  if(wheel||drum||part==='upper'||arm||part==='chassis')localAccess(g,part,level)
 }
 const {position:p,normal:n,finish,surf,color,visibility}=g.attributes
 g.setAttribute('weather',new BufferAttribute(new Uint16Array(4*p.count),4,true))
 const radius=(m?.D??2.2)/2,scale=1.1/radius,gap=m?.axles?.at(-1)
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),y=p.getY(i),z=p.getZ(i),up=n.getZ(i),code=finish.getX(i)&31
  const lens=code===9||surf.getZ(i)>0,plume=scatter(x,y,z)
  const blocked=visibility?1-visibility.getY(i):0
  let r=wheel?Math.hypot(x,y):0,rolling=wheel
  if(m&&gap&&Math.abs(Math.abs(y)-m.track)<m.b*.57&&z<2.1*radius){
   const dx=x-gap*clamp(Math.round(x/gap),-1,1)
   r=Math.hypot(dx,z-radius)*scale;rolling=r<=1.105
  }
  let grams,contact=0,wear
  if(lens){grams=2;wear=0;if(code===9&&m)shield(color,surf,i)}
  else if(rolling){
   contact=level?clamp((r-1.071)/.028):0
   grams=tread(r,Math.abs(wheel?up:n.getY(i)),blocked,plume,contact,!m&&level)
   wear=.04+.76*contact
  }else if(drum){
   // Soil wedges behind the shell, while the cutting lips stay bright.
   const q=Math.hypot(x,y),flank=Math.abs(z)>1.7
   contact=level?clamp((q-.872)/.03):0
   grams=(flank?(1.6+25*(1-Math.abs(up))+19*blocked*blocked)*plume:65*plume+90*blocked)*(1-.96*contact)
   wear=(flank?.065:.31)+.52*contact
  }else{
   const fitted=/^(motor|screw|pins|eyes)$/.test(part)
   const h=arm?2.52+liftSin*x+liftCos*z:fitted?3:z
   const base=clamp(1-h/reach),vertical=arm?liftSin*n.getX(i)+liftCos*up:up
   const top=fitted?0:clamp(vertical),spray=clamp(.55*Math.abs(n.getY(i))-.77*vertical)
   const pocket=visibility?Math.min(blocked,1-visibility.getX(i)):0
   grams=part==='screw'?.8:(2+29*top+base*(76+100*spray)+35*pocket*pocket)*plume
   // Leads and packing are wiped clean more often than plate.
   if(code===7)grams*=.3
   wear=code===6||code===17?m?0:.23+.13*base:.15
  }
  settle(g,i,code,grams,contact,wear,lens)
 }
}

// The wire wheel turns about its local Z. In a parked one-piece model
// that axis is Y. Both use the same stock diameters before scaling.
export function shiftFinish(g,part,m,level=1){
 const wheel=part==='wheel'
 const {position:p,normal:n,finish,surf,color,visibility}=g.attributes
 g.setAttribute('weather',new BufferAttribute(new Uint16Array(4*p.count),4,true))
 const radius=(m?.D??2.2)/2,pitch=m?.axles?.at(-1)
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),y=p.getY(i),z=p.getZ(i),up=n.getZ(i)
  const code=finish.getX(i)&31
  const lens=code===9||surf.getZ(i)>0
  let r=0,rolling=wheel
  if(wheel)r=Math.sqrt(x*x+y*y)*1.1/radius
  else if(pitch&&Math.abs(Math.abs(y)-m.track)<m.b*.57){
   const dx=x-pitch*clamp(Math.round(x/pitch),-1,1)
   r=Math.sqrt(dx*dx+(z-radius)**2)*1.1/radius
   rolling=r<=1.105&&code!==6&&code!==11
  }
  // The incoming load varies by up to a quarter over a track width.
  const plume=scatter(x,y,z),pocket=visibility?1-visibility.getY(i):0
  let grams,contact=0,wear=0
  if(lens){
   grams=2
   if(code===9&&!wheel)shield(color,surf,i)
  }else if(code===7){
   // Elastomer packing lies under the flange.
   grams=(1+4*pocket)*plume
   surf.setXY(i,0,.71)
  }else if(rolling){
   const seat=Math.abs(wheel?z:Math.abs(y)-m.track)*.8/(m?.b??.8)
   contact=level?clamp((r-1.071)/.028):0
   grams=tread(r,Math.abs(wheel?up:n.getY(i)),pocket,plume,contact,false)
   wear=.04+.76*contact
   if(!level&&r<.6){
    // The distant wheel keeps a separate reduction hub. Average the
    // cap and recessed neck here, without filling the entire wheel.
    color.setXYZ(i,.28,.29,.30)
    surf.setXY(i,.94,.49)
   }else if(r>.47||code===16){
    // Black oxide on the dished spokes and hoop. The 23 mm retaining
    // band and the narrow contact lands expose clean steel.
    const band=level&&seat>.369&&r>=1.01&&r<1.041
    const bright=band?1:contact
    const dark=level?.023:.067
    color.setXYZ(i,dark+.45*bright,dark+.46*bright,dark+.47*bright)
    surf.setXY(i,.98,(level?.175:.51)+.17*bright)
   }else if(code===2||code===3){
    // Turned central cap against the recessed reduction housing.
    const lid=code===3
    if(lid)color.setXYZ(i,.62,.64,.65)
    else color.setXYZ(i,.29,.30,.31)
    surf.setXY(i,.98,lid?.49:.36)
   }
  }else{
   const base=clamp(1-z/reach),spray=clamp(.55*Math.abs(n.getY(i))-.77*up)
   grams=(2+29*clamp(up)+base*(76+100*spray)+35*pocket*pocket)*plume
   wear=code===6||code===11?0:.15
  }
  settle(g,i,code,grams,contact,wear,lens)
 }
}
