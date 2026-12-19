// The same mare column is sampled by the scoop and by an impact.
// Depth is positive down from the undisturbed surface, in metres.
export const GEO_SEED=554,MIX_DEPTH=.15,REFERENCE_PPB=10
export function composition(w,x,y,depth){
 const phase=(w.seed??GEO_SEED)*(Math.sqrt(5)-1)*Math.PI
 const basalt=Math.sin(x/6-y/8+phase),exposure=Math.cos(x/8+y/6-2*phase)
 const deep=depth>=MIX_DEPTH
 // He-3 in ppb, OH/H2O as water-equivalent ppm, elemental Fe and Ti in wt%.
 return {
  he3:(REFERENCE_PPB+2*basalt+exposure)*(deep?.65:1),
  water:(50+20*exposure)*(deep?.5:1),
  fe:14+1.5*basalt+(deep?1:0),
  ti:5+1.5*basalt+(deep?.5:0)
 }
}

// Weight the two lithologies by the fraction of the cut on each side
// of the interface. Assume equal bulk density through the column.
export function cutPpb(w,x,y,top,bottom){
 const a=composition(w,x,y,top).he3
 if(top>=MIX_DEPTH||bottom<=MIX_DEPTH)return a
 return a+(composition(w,x,y,bottom).he3-a)*(bottom-MIX_DEPTH)/(bottom-top)
}

export function mixPpb(kg,ppb=REFERENCE_PPB,added,grade=REFERENCE_PPB){
 return ppb+(grade-ppb)*added/(kg+added)
}
