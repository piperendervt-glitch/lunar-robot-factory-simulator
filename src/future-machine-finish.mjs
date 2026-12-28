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

// The wire wheel turns about its local Z. In a parked one-piece model
// that axis is Y. Both use the same stock diameters before scaling.
export function shiftFinish(g,part,m,level=1){
 const wheel=part==='wheel',drum=part==='drum',body=part==='body'
 const arm=part==='arm',upper=part==='upper'
 if(!m&&level){
  if(['upper','chassis','arm','drum'].includes(part))convexDistances(g)
  if(wheel||drum||part==='upper'||part==='arm'||part==='chassis')localAccess(g,part,level)
 }
 const {position:p,normal:n,dust,finish,surf,color,visibility}=g.attributes
 const coating=new BufferAttribute(new Uint16Array(4*p.count),4,true)
 g.setAttribute('weather',coating)
 const radius=(m?.D??2.2)/2,pitch=m?.axles?.at(-1)
 let backing=false
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),y=p.getY(i),z=p.getZ(i),up=n.getZ(i)
  let code=finish.getX(i)&31
  const lens=code===9||surf.getZ(i)>0
  let r=0,rolling=wheel
  if(wheel)r=Math.sqrt(x*x+y*y)*1.1/radius
  else if(body&&pitch&&Math.abs(Math.abs(y)-m.track)<m.b*.57){
   const dx=x-pitch*clamp(Math.round(x/pitch),-1,1)
   r=Math.sqrt(dx*dx+(z-radius)**2)*1.1/radius
   rolling=r<=1.105&&code!==6&&code!==11
  }
  // The incoming load varies by up to a quarter over a track width.
  const plume=1+.125*Math.sin(x*6.1+y*5.3+z*3.4)+.125*Math.sin(y*19.6-z*12.8-x*3.9)
  // A vertical sheet high above a tyre sees little ground but need
  // not be a dust trap. Require occlusion of the surrounding space
  // as well as the lower hemisphere for a sheltered fixed panel.
  const blocked=visibility?1-visibility.getY(i):0
  const pocket=visibility&&(upper||part==='chassis')?
   Math.min(blocked,1-visibility.getX(i)):blocked
  let grams,contact=0,wear=0
  if(lens){
   grams=2
   if(code===9&&body)shield(color,surf,i)
  }else if(code===7){
   // Elastomer packing and bundled power leads lie under the flange.
   const cable=!m&&(arm||upper||part==='pins'||part==='chassis')
   grams=(cable?.52+pocket:1+4*pocket)*plume
   if(cable)color.setXYZ(i,.006,.005,.004)
   surf.setXY(i,0,cable?.89:.71)
  }else if(rolling){
   const axial=Math.abs(wheel?up:n.getY(i))
   const tangent=Math.sqrt(Math.max(0,1-axial*axial))
   const seat=Math.abs(wheel?z:Math.abs(y)-m.track)*.8/(m?.b??.8)
   const hoop=clamp((r-.85)/.09)
   // The mean upward projection through one revolution is tangent/pi.
   // A radial web passing through the ejecta receives more than a hub.
   // Wipe the outermost 28 mm of the 32 grousers on every contact.
   contact=level?clamp((r-1.071)/.028):0
   grams=(1.1+29*tangent/Math.PI+72*tangent*hoop+53*pocket*pocket)*plume*(1-.96*contact)
   if(!m&&level){
    // At 0.5 m/s the rim acceleration is 0.227 m/s². It sweeps
    // loose powder along the side faces but hardly along the mesh.
    // Compare this outward component with the supporting normal
    // force averaged over a turn. A quarter of the film adheres.
    const outward=spin*spin*r*axial
    const weight=MOON.g*tangent/Math.PI
    grams*=1-.75*outward/Math.max(1e-6,weight+outward)
   }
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
  }else if(drum){
   const radius=Math.sqrt(x*x+y*y)
   // The 52 mm bearing backing is a different stock from the bright
   // ribs despite sharing their scan. Check the complete triangle:
   // a point on the 3.41 m barrel can also end at the bearing.
   if(i%3===0){
    const centre=Math.sign(z)*1.724
    backing=code===3&&color.getX(i)<.4&&Math.abs(z-centre)<.027&&
     Math.abs(p.getZ(i+1)-centre)<.027&&Math.abs(p.getZ(i+2)-centre)<.027
   }
   const land=clamp((radius-.879)/.036)
   const flank=Math.abs(z)>1.68
   const path=flank?clamp((radius-.781)/.069):
    clamp((.8-radius)/.003)*clamp((radius-.785)/.009)
   contact=level?Math.max(land,(flank?.39:.75)*path):0
   // Soil wedges behind the 0.8 m shell. The side cheeks are out of
   // the cut, while the teeth scour away 96% of the retained mass.
   const heel=clamp((.797-radius)/.09)
   grams=flank?(1.6+25*(1-Math.abs(up))+19*pocket*pocket)*plume:
    65*plume+285*heel+38*pocket
   grams*=1-.96*contact
   if(!level){
    grams=Math.abs(up)>.8?8:92
    surf.setXY(i,.94,.52)
    color.setXYZ(i,.16,.165,.17)
   }else if(flank){
    // Heat-darkened bearing cover, stainless lock ring and the
    // light alloy ribs that transfer load to the outboard race.
    if(backing||code===14&&radius<.513){
     code=16
     color.setXYZ(i,.026,.025,.024)
     surf.setXY(i,.98,.18)
    }else if(code===3){
     color.setXYZ(i,.54,.55,.56)
     surf.setXY(i,.97,.53)
    }
   }else if(radius>.78){
    surf.setXY(i,.94,.53-.31*contact)
    color.setXYZ(i,.29+.28*contact,.30+.28*contact,.31+.28*contact)
   }
   wear=(flank?.065:.31)+.52*contact
  }else{
   const stair=upper&&Math.abs(x)<=.405&&Math.abs(y)>1.65&&z<2.47
   const step=stair&&Math.abs(x)<.356&&up>.9
   const slide=part==='screw',motor=part==='motor'
   const h=arm?2.52+liftSin*x+liftCos*z:slide||motor?3:z
   const base=clamp(1-h/reach)
   const vertical=arm?liftSin*n.getX(i)+liftCos*up:up
   const top=motor||slide?0:clamp(vertical)
   const spray=clamp(.55*Math.abs(n.getY(i))-.77*vertical)
   grams=(2+29*top+base*(76+100*spray)+35*pocket*pocket)*plume
   if(stair){
    const lower=clamp((2.22-z)/1.43)
    const trapped=code===16
    grams=trapped?390:10+205*lower*plume
    if(step&&!trapped){contact=.69;grams*=.14}
   }
   // Preserve the white jacket over the motor but leave its narrow
   // cooling fins, screw, stop collars and bearing pins metallic.
   if(motor&&code===1&&x*x+y*y<.13**2){
    code=6
    color.setXYZ(i,.739,.655,.486)
    surf.setXY(i,0,.58)
   }else if(slide&&code===3){
    grams=.8
    surf.setXY(i,.99,.19)
    color.setXYZ(i,.56,.57,.58)
   }else if(arm&&code===11){
    // The outer enamel web carries a safety orange stripe. Loose
    // dust can adhere to it, as on the other raised plates.
    color.setXYZ(i,.66,.143,.012)
    surf.setXY(i,0,.63)
   }else if(arm&&code===2){
    // Blackened pressure feed, pivot shells and welded steel against
    // the alloy web. The regular cleaning of the fittings leaves only
    // the fine, adherent quarter of the loose film.
    grams*=.25
    color.setXYZ(i,.031,.032,.033)
    surf.setXY(i,.98,.195)
   }else if(upper&&code===2){
    // Blued clamps and shelf returns beside the enamel side doors.
    color.setXYZ(i,.039,.043,.047)
    surf.setXY(i,.96,.255)
   }else if(!m&&code===2){
    color.setXYZ(i,.16,.159,.156)
    surf.setXY(i,.96,.45)
   }else if(upper&&code===3&&stair){
    // The 38 mm nosings are replaceable, unlike the cast steps.
    color.setXYZ(i,.052,.055,.057)
    surf.setXY(i,.96,.25)
   }else if(upper&&code===3&&z>2.47&&z<2.94&&Math.abs(y)<.47){
    // Five louvres on the existing camera electronics enclosure.
    color.setXYZ(i,.034,.036,.037)
    surf.setXY(i,.97,.23)
   }else if(!m&&code===14){
    // Oxide film on the pivot recesses and the camera head. The steel
    // is sheltered behind the pressed cap, out of the upward spray.
    if(arm||upper||motor||part==='pins'){
     code=16
     grams=(2+29*top+35*pocket*pocket)*plume
     color.setXYZ(i,.028,.029,.031)
     surf.setXY(i,.97,.21)
    }else{
     color.setXYZ(i,.042,.046,.048)
     surf.setXY(i,.89,.52)
    }
   }
   if(code===6&&upper){
    // The six 724 mm side panels and the six 415 mm upper covers
    // are separate paint lots. Hold each colour across both triangles.
    const side=Math.abs(y)>1.2&&z<2.14
    const cover=x<0&&z>2.65
    if(side||cover){
     const lot=1+.15*Math.sin(4.73*Math.floor(side?x/.724:y/.415)+Math.sign(y))
     color.setXYZ(i,.739*lot,.655*lot,.486*lot)
     if(side)surf.setY(i,.595)
    }
   }
   // The shared wear mask removes primer over 9–14 mm at full use.
   // Expect 2–3 mm edge chips aloft and up to 5 mm by the wheels.
   const enamelUse=m?0:.23+.13*base
   wear=step?.86:code===6||code===11?enamelUse:.15
  }
  const load=retainedCover(grams)
  dust.setX(i,load)
  // On the tour 64 denotes outdoor stock and 32 a modelled deposit
  // already including impaction, settling and sheltered pockets.
  finish.setXY(i,code|96,Math.round(255*wear))
  const a=coating.array,j=i*4
  a[j]=Math.round(load*65535)
  a[j+1]=lens?65535:Math.round(load*1023)
  a[j+2]=Math.round(contact*65535)
 }
}
