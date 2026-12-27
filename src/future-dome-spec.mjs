// The greenhouses belong only to the excursion. SI units except for
// electrical loads (kW) and the construction bill (metric tonnes).
const {PI}=Math
const span=14,height=7,radius=(span*span+height*height)/(2*height)
const skin=2*PI*radius*height,bedArea=380
// Opaque envelope of the entrance and its cap, in dome coordinates.
// The four corner cuts are measured along the adjacent horizontal edges.
export const vestibuleShell=[
 {centre:[0,-14.06,.99],size:[4.34,4.29,2.81],cut:.44},
 {centre:[0,-14.06,2.36],size:[4.82,4.83,.24],cut:.32}
]
const lampLength=[11,10.5,9.5,7.5,4],lampWidth=.06,shutterKW=2
const lampArea=4*lampLength.reduce((a,b)=>a+b,0)*lampWidth
// One quadrant. Use the same tray widths and ends for the construction
// bill, the diffuser outputs and both levels of detail of the plants.
export const width=2.1,aisle=.55
export const rows=[
 [[4.35,1.43,'tree'],[7.8,1.03,'vine'],[10.25,.64,'grain'],[12.45,.31,'leaf']],
 [[4.35,1.22,'vine'],[7.15,.95,'grain'],[9.35,.64,'leaf'],[11.65,.31,'leaf']],
 [[5.1,.9,'leaf'],[7.85,.63,'grain'],[10.5,.31,'leaf']],
 [[5.1,.65,'grain'],[8.55,.31,'leaf']]
]
const covered=rows.reduce((sum,row)=>sum+row.at(-1)[0]-aisle,0)
rows.push([[aisle+bedArea/(4*width)-covered,.31,'leaf']])
// Assumed white spectrum, 70 lux per micromole m^-2 s^-1. The
// utilisation factor sizes the lamps, not the per-pixel illuminance.
export const growthLux=kind=>70*(kind==='leaf'?250:600)
export const utilisation=.82
const leafArea=4*width*rows.reduce((s,row)=>s+row.reduce((v,[end,z,kind],i)=>
 v+(kind==='leaf'?end-(i?row[i-1][0]:aisle):0),0),0)
const delivered=leafArea*growthLux('leaf')+(bedArea-leafArea)*growthLux('grain')
const lampLumens=delivered/utilisation,lampKW=lampLumens/150000,litHours=16
const bedLux=delivered/bedArea
// Six interfaces at normal incidence, plus bulk absorption. The
// reflected upper hemisphere loses light at the frame and stowed cover.
const glassTransmission=.76
const leakLumens=bedLux*bedArea*.11*glassTransmission*.84*.8
export const domeSpec={
 span,height,radius,skin,bedArea,leafArea,lampArea,lampWidth,lampLength,lampKW,lampLumens,bedLux,
 lampCd:lampLumens/(PI*lampArea),outdoorCd:4500,glassTransmission,leakLumens,
 // Leaf area visible past the stepped rims, rails and lamp housings
 // in the oblique specular image on the rear panes.
 reflectedLeafShare:.70,
 frameRadius:.057,tubeRadius:1.24,bows:[-6.4,0,6.4],railRadius:.134,
 tint:[1.005,1,.985],pressure:56000,shutterKW,litHours,
 loadKW:lampKW*1.25*litHours/24+shutterKW,peakKW:lampKW*1.25+shutterKW
}
