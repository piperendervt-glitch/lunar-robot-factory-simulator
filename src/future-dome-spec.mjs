// The greenhouses belong only to the excursion. SI units except for
// electrical loads (kW) and the construction bill (metric tonnes).
const {PI}=Math
const span=14,height=7,radius=(span*span+height*height)/(2*height)
const skin=2*PI*radius*height,bedArea=380
const lampLength=[11,10.5,9.5,7.5,4],lampWidth=.06,shutterKW=2
const lampArea=4*lampLength.reduce((a,b)=>a+b,0)*lampWidth
// Seen during the 16-hour growing cycle. Only the construction / energy
// balance averages the electrical inputs across the full 24 hours.
const lampKW=bedArea*.35,lampLumens=lampKW*150000,litHours=16
const bedLux=.82*lampLumens/bedArea
// Six interfaces at normal incidence, plus bulk absorption. The
// reflected upper hemisphere loses light at the frame and stowed cover.
const glassTransmission=.76
const leakLumens=bedLux*bedArea*.11*glassTransmission*.84*.8
export const domeSpec={
 span,height,radius,skin,bedArea,lampArea,lampWidth,lampLength,lampKW,lampLumens,bedLux,
 lampCd:lampLumens/(PI*lampArea),outdoorCd:4500,glassTransmission,leakLumens,
 frameRadius:.057,tubeRadius:1.24,bows:[-6.4,0,6.4],railRadius:.134,
 tint:[1.005,1,.985],pressure:56000,shutterKW,litHours,
 loadKW:lampKW*1.25*litHours/24+shutterKW,peakKW:lampKW*1.25+shutterKW
}
