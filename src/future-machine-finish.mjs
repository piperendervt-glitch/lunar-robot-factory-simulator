// Outdoor machinery in the excursion has already worked a shift.
// These are projected cover fractions on untouched stock, before
// clearing the contact lands. No simulated inventory gets consumed.
import {BufferAttribute} from 'three'
import {clamp} from './physics.mjs'
import {convexDistances} from './surface-chart.mjs'

export const paneF0=[.318,.224,.105]
export const paneRoughness=.105

// The six-legged carrier has shielded cameras, not a driver. Where
// there is an opaque receiver behind the coating only R is returned.
export function shield(color,surf,i){
 color.setXYZ(i,...paneF0)
 surf.setXY(i,1,paneRoughness)
}

// Keep the deposited fractions in both the single-layer (high) and
// the microtexture (photoreal) buffers. The weather cap for stationary
// horizontal fallout does not apply to material thrown by a cutting tool.
export function shiftFinish(g,part,m,level=1){
 if(level&&!m&&['upper','chassis','arm','drum'].includes(part))convexDistances(g)
 const {position:p,normal:n,dust,finish,surf,color}=g.attributes
 const coating=new BufferAttribute(new Uint16Array(4*p.count),4,true)
 g.setAttribute('weather',coating)
 const wheel=part==='wheel',drum=part==='drum',body=part==='body'
 const radius=(m?.D??2.2)/2
 const half=m?.height?m.height/2:m?.swath?2.25:m?.length?2:1.73
 const pitch=m?.axles?.at(-1)
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),y=p.getY(i),z=p.getZ(i),up=n.getZ(i)
  let code=finish.getX(i)&31
  // The upper motor casing is thermally insulated. Leave the sliding
  // screw, the retaining rings and the elastomer boot uncoated.
  if(part==='motor'&&code===1){
   code=6
   finish.setX(i,(finish.getX(i)&~31)|code)
   color.setXYZ(i,.739,.655,.486)
   surf.setXY(i,0,.58)
  }
  const lens=code===9||surf.getZ(i)>0
  let r=0,rolling=wheel
  if(wheel)r=Math.sqrt(x*x+y*y)*1.1/radius
  else if(body&&pitch&&Math.abs(Math.abs(y)-m.track)<m.b*.57){
   // All the parked six-wheel machines have axles at -a, 0 and +a.
   const dx=x-pitch*clamp(Math.round(x/pitch),-1,1)
   r=Math.sqrt(dx*dx+(z-radius)**2)*1.1/radius
   rolling=r<=1.105&&code!==6&&code!==11
  }
  // Coordinate-locked broad variations in the impact pattern, including
  // the sheltered side of each rung. Detailed grains use the stock map.
  const plume=.5*Math.sin(x*6.1+y*5.3+z*3.4)+.5*Math.sin(y*19.6-z*12.8-x*3.9)
  let load,contact=0,wear=0
  if(lens){
   load=.016
   if(code===9&&body)shield(color,surf,i)
  }else if(code===7){
   // Seals sit under the lip of the housing and the loom is shielded.
   load=.065+.038*plume
  }else if(rolling){
   // Each 32-bar tread sheds fines on the crown. The adjoining web
   // and the bolt seats collect a deeper layer.
   // The distant proxy represents a whole turn, not a single land.
   contact=level?clamp((r-1.071)/.028):0
   load=((level?.884:.8)+.113*plume)*(1-.68*contact)
   wear=.38+.41*contact
  }else if(drum){
   const radius=Math.sqrt(x*x+y*y)
   const land=clamp((radius-.879)/.036)
   const flank=Math.abs(z)>1.68
   const path=flank?clamp((radius-.781)/.069):
    clamp((.8-radius)/.003)*clamp((radius-.785)/.009)
   contact=level?Math.max(land,(flank?.39:.75)*path):0
   load=clamp((level?.867:.8)+.115*plume+.12*clamp((.797-radius)/.05))*(1-.72*contact)
   // Bare steel is polished in the direction of motion. Coating
   // remains matte and the recessed heels get no specular boost.
   if(radius>.78){
    surf.setXY(i,.94,.53-.31*contact)
    color.setXYZ(i,.41+.16*contact,.42+.16*contact,.43+.16*contact)
   }
   wear=.39+.52*contact
  }else{
   const stair=part==='upper'&&Math.abs(x)<=.405&&Math.abs(y)>1.65&&z<2.47
   const step=stair&&Math.abs(x)<.356&&up>.9
   const h=part==='arm'?2.52+z:part==='motor'||part==='screw'?3:z
   const base=clamp((half+.26-h)/.29)
   load=(.068+.037*up+.057*plume)*(1-base)+(.521+.132*plume-.046*up)*base
   if(stair){
    const lower=clamp((2.22-z)/1.43)
    const trapped=code===16
    load=trapped?.94:.082+lower*(.77+.11*plume)
    if(step&&!trapped){contact=.69;load*=.22}
   }
   // The scan shader can scuff anywhere on a painted substrate.
   // Keep paint intact except where the model exposes the web edge.
   wear=step?.86:code===6||code===11?0:.15
  }
  if(contact>0&&rolling){
   surf.setXY(i,.91,.58-.29*contact)
   color.setXYZ(i,.36*contact+.026,.37*contact+.025,.38*contact+.024)
  }
  load=clamp(load)
  dust.setX(i,load)
  finish.setXY(i,finish.getX(i)|64,Math.round(255*wear))
  const a=coating.array,j=i*4
  a[j]=Math.round(load*65535)
  a[j+1]=lens?65535:Math.round(load*1023)
  a[j+2]=Math.round(contact*65535)
 }
}
