// The same mare column is sampled by the scoop and by an impact.
// Depth is positive down from the undisturbed surface, in metres.
export const GEO_SEED=554,MIX_DEPTH=.15,REFERENCE_ORE=10
// Approximate mass % FeTiO3 from elemental Ti, with part of the Ti
// locked in other phases. See the mare composition table in MODEL.md.
export const ilmenite=ti=>2*ti
export function composition(w,x,y,depth){
 const phase=(w.seed??GEO_SEED)*(Math.sqrt(5)-1)*Math.PI
 const basalt=Math.sin(x/6-y/8+phase),exposure=Math.cos(x/8+y/6-2*phase)
 const deep=depth>=MIX_DEPTH
 const ti=5+1.5*basalt+(deep?.5:0)
 return {
  ore:ilmenite(ti),
  water:(50+20*exposure)*(deep?.5:1),
  fe:14+1.5*basalt+(deep?1:0),
  ti
 }
}

// Weight the two lithologies by the fraction of the cut on each side
// of the interface. Assume equal bulk density through the column.
export function cutOre(w,x,y,top,bottom,key='ore'){
 const a=composition(w,x,y,top)[key]
 if(top>=MIX_DEPTH||bottom<=MIX_DEPTH)return a
 return a+(composition(w,x,y,bottom)[key]-a)*(bottom-MIX_DEPTH)/(bottom-top)
}

export function mixOre(kg,ore=REFERENCE_ORE,added,grade=REFERENCE_ORE){
 return kg?ore+(grade-ore)*added/(kg+added):grade
}
