// Static member and dry joint checks. All loads are in N, distances in m,
// stresses in Pa. Design values and the limits of this model are in MODEL.md.
import {MOON,SOIL,equilibrium,insolation} from './physics.mjs'
import {JOINT,TIE,memberMass,shapes} from './masonry.mjs'

export const REGOLITH={
 density:2200,compression:30e6,tension:2e6,bending:4e6,shear:3e6,
 modulus:15e9,alpha:8e-6,toughness:.8e6,weibull:8
}
export const LUNAR_IRON={
 density:7800,compression:120e6,tension:120e6,bending:120e6,shear:70e6,
 modulus:160e9,alpha:12e-6,toughness:15e6
}
// The braid carries opening tension only. The ceramic keys still take shear.
export const FIBER_TENSION=180e6
export const tieStrength=c=>c.fiberTie?FIBER_TENSION:c.localTie?LUNAR_IRON.tension:TIE.yield
// Median-normalised Weibull. A separate stream from dimensional scatter,
// sampled by batch, never by clock tick or by opening the forecast.
export const weibullFactor=u=>(-Math.log1p(-u)/Math.LN2)**(1/REGOLITH.weibull)
export function strengthFactor(seed,id){
 let x=(seed^Math.imul(id,0x85ebca6b))>>>0
 x=Math.imul(x^(x>>>16),0x7feb352d)
 x=Math.imul(x^(x>>>15),0x846ca68b)
 return weibullFactor((((x^(x>>>16))>>>0)+.5)/4294967296)
}

const archDepth=h=>Math.min(.12,.30*h)
export const archRise=h=>Math.min(.70*h,h-.102-archDepth(h)/2)
export const tieDepth=c=>c.shape==='lintel'?.030:c.shape==='slab'?.018:.071
// Positive above the centroid. The same compression can increase bottom
// tension under a sagging load. Stacked members get a symmetric tie pair.
export function eccentricity(c){
 const centre=c.shape==='lintel'?.063:c.shape==='slab'?.018:c.shape==='arch'?.046+archDepth(c.h)/2:c.h/2
 return centre-tieDepth(c)
}

// Equivalent net material, excluding the running surface and sockets.
// For separated chords Z is the area of one chord times their distance.
export function section({shape='frame',h,metal},upright=false){
 if(metal)return {area:.00125,Z:.0000375}
 const vertical=shapes[shape].perM/REGOLITH.density
 const rectangle=(b,d)=>({area:b*d,Z:b*d*d/6})
 const pair=(area,gap)=>({area,Z:area*gap/2})
 if(upright){
  if(shape==='column'||shape==='block')return rectangle(Math.sqrt(vertical),Math.sqrt(vertical))
  return pair(vertical,.89)
 }
 switch(shape){
  case 'slab':return rectangle(.9,.018)
  case 'lintel':return rectangle(.10,.10)
  case 'arch':return rectangle(.10,archDepth(h))
  case 'block':return rectangle(.060,.80*h)
  case 'column':return rectangle(.020,.80*h)
  case 'buttress':
  case 'corbel':return pair(vertical/2,.80*h)
  default:return pair(.0025,.80*h)
 }
}

// A cold, restrained member is in tension. Differential skin cooling
// also bends the section, with the opposite sign for a hot upper face.
export const skinTemperature=w=>w.sun?equilibrium((1-SOIL.albedo)*insolation(w.sun)+SOIL.deep):w.temp??0
export function thermalStress(reference,core,skin=core,material=REGOLITH){
 const k=material.modulus*material.alpha
 return {thermal:k*.03*(reference-core),shock:k*.06*(core-skin)}
}

// Positive axial load is compression. Positive moment stretches the top.
// Pure axial tension and a flexural gradient have different rupture tests.
export function sectionStress(s,force,moment,transverse,thermal=0,shock=0,factor=1,material=REGOLITH){
 const axial=thermal-force/s.area,flex=moment/s.Z+shock,bending=Math.abs(flex)
 const tension=Math.max(0,axial+bending),compression=Math.max(0,bending-axial)
 const shear=1.5*Math.abs(transverse)/s.area
 const direct=Math.max(0,axial)/(material.tension*factor)
 const bend=Math.min(tension,bending)/(material.bending*factor)
 const crush=compression/(material.compression*factor),cut=shear/(material.shear*factor)
 const ratio=Math.max(direct+bend,crush,cut)
 const mode=ratio===cut?'shear':ratio===crush?'compression':direct>bend?'tension':'bending'
 return {force,moment,thermal,shock,bending,tension,compression,shear,ratio,mode,
  criticalFlaw:tension?(material.toughness/tension)**2/Math.PI:null,
  side:flex<0?'bottom':'top'}
}

// Two stepped bearing seats, a key across each tenon and grip friction.
// Only one row resists opening. A slack key takes load on half its face.
export function jointStress(normal,moment,transverse,lever,loose=false,tie=false,factor=1,e=0,rodYield=TIE.yield){
 const preload=tie?TIE.preload:0
 const squeeze=normal+preload+(loose?0:JOINT.clamp)
 const couple=Math.abs(moment-preload*e)/lever
 const bearingArea=.04*.05*(loose?.5:1),keyArea=.025*.04*(loose?.5:1)
 const key=REGOLITH.shear*factor*keyArea
 const opening=Math.max(0,couple-squeeze/2)
 const bearing=Math.max(0,couple+squeeze/2)/(REGOLITH.compression*factor*bearingArea)
 const pull=opening/(key+(tie?TIE.area*rodYield-preload:0))
 const resistance=2*key+JOINT.friction*Math.max(0,squeeze)
 const slip=Math.abs(transverse)/resistance
 return {bearing,pull,slip,resistance,opening,ratio:Math.max(bearing,pull,slip)}
}

const jointKey=(a,b)=>Math.min(a.id,b.id)+'/'+Math.max(a.id,b.id)
const empty=()=>({f:0,x:0,y:0,hx:0,hy:0})
// f is positive downwards. Store the two first moments about the origin,
// including the moment of horizontal thrust on an arch abutment.
function load(s,p,f,hx=0,hy=0){
 s.f+=f;s.x+=p.x*f+p.z*hx;s.y+=p.y*f+p.z*hy;s.hx+=hx;s.hy+=hy
}
function transfer(a,b){
 a.f+=b.f;a.x+=b.x;a.y+=b.y;a.hx+=b.hx;a.hy+=b.hy
}
function cut(s,p){
 return [s.x-p.x*s.f-p.z*s.hx,s.y-p.y*s.f-p.z*s.hy]
}
const supportHeight=(a,b)=>Math.min(a.z,b.z)-Math.max(a.z-a.h,b.z-b.h)

// Condense a straight run of lintels or a single arch only if there is
// an independent load path from BOTH bearings to the starter. Removing
// a key or losing an abutment leaves an ordinary cantilever.
function bridges(cells,links,foot){
 const spans=[],inner=new Set()
 for(const c of cells){
  if(inner.has(c)||!['lintel','arch'].includes(c.shape))continue
  const axis=c.axis||'x'
  const through=b=>b.shape===c.shape&&(b.axis||'x')===axis&&!foot.get(b).f&&
   links.get(b).filter(n=>Math.abs(n[axis]-b[axis])===1&&Math.abs(n.z-b.z)<1e-6).length===2
  if(!through(c))continue
  const run=[c]
  for(const sign of [-1,1]){
   let b=c
   for(;;){
    const next=links.get(b).find(n=>n[axis]===b[axis]+sign&&Math.abs(n.z-b.z)<1e-6)
    if(sign<0)run.unshift(next)
    else run.push(next)
    if(c.shape==='arch'||!through(next))break
    b=next
   }
  }
  const mid=run.slice(1,-1)
  mid.forEach(b=>inner.add(b))
  spans.push({axis,left:run[0],right:run.at(-1),mid})
 }
 if(!spans.length)return spans
 const seen=new Set([cells[0]])
 for(const b of seen)for(const n of links.get(b))if(!inner.has(n))seen.add(n)
 return spans.filter(s=>seen.has(s.left)&&seen.has(s.right)&&
  s.mid.every(b=>links.get(b).every(n=>s.mid.includes(n)||seen.has(n))))
}

// Local sagging moment on a bearing-to-bearing (or key-to-key) segment.
// The ceramic dead load is uniform. The balance of load acts at its
// resultant, recovering the given moment at the next segment boundary.
export function spanMoment(x,length,start,reaction,weight,point,at){
 return start+reaction*x-weight*x*x/(2*length)-point*Math.max(0,x-at)
}

// Project thrust and vertical shear onto the local arch tangent.
export function archSection(thrust,vertical,slope){
 const length=Math.hypot(1,slope)
 return {normal:(thrust+slope*vertical)/length,shear:(vertical-slope*thrust)/length}
}

// A dry voussoir cannot carry tension. Outside the middle third only
// the compressed triangle remains. No finite bearing patch survives
// if the line of thrust leaves the stone. 'open' is a mechanism, with
// zero safety; 2 is a finite overload flag for saved forecasts.
export function dryBed(normal,moment,d,factor=1){
 const e=normal>0?Math.abs(moment)/normal:null
 if(e===null||e>=d/2)return {open:true,ratio:2,pressure:0}
 const pressure=e<=d/6?normal*(1+6*e/d)/(.10*d):2*normal/(.30*(d/2-e))
 return {open:false,ratio:pressure/(factor*REGOLITH.compression),pressure}
}

// The two rail beams distribute part of a load over the rib. At most
// half at midspan, none at the abutment. Preserve its first moment.
export function spreadLoad(point,at,length){
 const share=point*Math.max(0,.5-Math.abs(at/length-.5))
 const centre=point?(point*at-share*length/2)/(point-share):at
 return {share,centre,railMoment:share*length/8}
}

export function memberLoads(w,body,items,springs,joined){
 const cells=w.cells,totals=new Map(),foot=new Map(),links=new Map(),worst=new Map()
 const core=w.temp??0,skin=skinTemperature(w)
 for(const c of cells){
  totals.set(c,empty());foot.set(c,empty())
  links.set(c,cells.filter(b=>b!==c&&joined(w,c,b)))
 }
 for(const p of items)if(p.c)load(totals.get(p.c),p,p.m*MOON.g)
 for(const p of springs)if(p.c&&p.force){
  load(totals.get(p.c),p,-p.force)
  const reaction=foot.get(p.c)
  load(reaction,p,p.force)
  if(p.c.shape==='arch'){
   const axis=p.c.axis||'x',c=p.c
   const side=p[axis]<body.point(c.x,c.y,c.z-c.h)[axis]?'left':'right'
   reaction[side]=true
  }
 }
 function check(c,b,normal,moment,shear,upright=false,thrust=0,internal=false,bed=false,rail=false){
  if(!c.id)return
  const factor=c.factor??1
  const shape=c.shape||'frame'
  const tied=!!c.tie&&b?.id===c.anchor
  const material=c.metal?LUNAR_IRON:REGOLITH
  const {thermal,shock}=thermalStress(c.reference??core,core,skin,material)
  const counter=tied&&!upright?TIE.preload*eccentricity(c):0
  const sec=rail?{area:.11*.062,Z:.11*.062**2/6}:section(c,upright)
  const s=sectionStress(sec,normal+(tied?TIE.preload:0),moment-counter,shear,thermal,shock,factor,material)
  if(upright)s.side='edge'
  const joint=b?jointKey(c,b):null
  let bearing=0,slip=0,pull=0
  if(b&&!internal){
   const fitted=c.links?.includes(b.id)?c:b.links?.includes(c.id)?b:c
   const lever=upright?.89:.8*supportHeight(c,b)
   const j=jointStress(normal,moment,shear,lever,fitted.loose,fitted.tie&&fitted.anchor===(fitted===c?b:c).id,
    Math.min(factor,b.factor??1),upright?0:eccentricity(fitted),tieStrength(fitted))
   bearing=j.bearing;slip=j.slip;pull=j.pull
   if(j.ratio>s.ratio){s.ratio=j.ratio;s.mode=j.ratio===slip?'slip':'joint'}
  }
  if(bed){
   const face=dryBed(s.force,s.moment,archDepth(c.h),factor)
   if(face.open){
    s.open=true;s.mode='tension';s.ratio=Math.max(s.ratio,face.ratio)
   }else if(face.ratio>s.ratio){
    s.mode='compression';s.compression=face.pressure;s.ratio=face.ratio
   }
  }
  if(!worst.has(c)||s.ratio>worst.get(c).ratio){
   worst.set(c,{id:c.id,shape,...(c.metal?{metal:c.metal}:{}),...s,counter,safety:s.open?0:s.ratio?1/s.ratio:null,joint,thrust,bearing,slip,pull})
  }
 }
 // Resolve an independently supported span, then apply the equal and
 // opposite reactions to the two abutments before accumulating branches.
 const condensed=new Set()
 for(const {axis,left,right,mid} of bridges(cells,links,foot)){
  const first=mid[0],L=mid.length,arch=first.shape==='arch'
  const rise=arch?archRise(first.h):0
  const bearingZ=first.z-rise-(arch?.046+archDepth(first.h)/2:0)
  const at=d=>body.point(first.x+(axis==='x'?d-.5:0),first.y+(axis==='y'?d-.5:0),bearingZ)
  const a=at(0),b=at(L),dx=b.x-a.x,dy=b.y-a.y
  const length=Math.hypot(dx,dy),ux=dx/length,uy=dy/length
  const along=(s,p)=>{
   const [x,y]=cut(s,p)
   return x*ux+y*uy
  }
  const total=empty()
  for(const c of mid){transfer(total,totals.get(c));condensed.add(c)}
  const R=along(total,a)/length,F=total.f-R
  const step=length/L
  function diagram(c,start,reaction,i){
   const s=totals.get(c),dead=Math.min(s.f,memberMass(c)*MOON.g),live=s.f-dead
   const pos=live>1e-9?(along(s,at(i))-dead*step/2)/live:step/2
   const {share,centre,railMoment}=arch?spreadLoad(live,pos,step):{share:0,centre:pos}
   const weight=dead+share,point=live-share
   const moment=x=>spanMoment(x,step,start,reaction,weight,point,centre)
   const shear=x=>reaction-weight*x/step-(x>centre?point:0)
   return {moment,centre,shear,railMoment}
  }
  const curve=arch?diagram(first,0,F,0):null
  const crown=arch?Math.max(0,curve.moment(length/2)):0
  const H=arch?crown/rise:0
  const l=totals.get(left),r=totals.get(right)
  load(l,a,F,-H*ux,-H*uy);load(r,b,R,H*ux,H*uy)
  // Transfer transverse eccentricity and the small height difference
  // of tilted bearings, keeping both global first moments in balance.
  const x=(total.x-a.x*F-b.x*R-(b.z-a.z)*H*ux)/2
  const y=(total.y-a.y*F-b.y*R-(b.z-a.z)*H*uy)/2
  l.x+=x;r.x+=x;l.y+=y;r.y+=y
  check(first,left,H,0,F,false,H)
  check(mid.at(-1),right,H,0,R,false,H)
  const prior=empty()
  load(prior,a,-F)
  for(let i=0;i<L;i++){
   const c=mid[i],s=totals.get(c),V=prior.f
   if(arch){
    // On a parabola the ordinate is 3/4 of the rise at either haunch.
    for(const x of [length/4,3*length/4]){
     const residual=curve.moment(x)-.75*crown
     const {normal,shear}=archSection(H,curve.shear(x),4*rise/length*(1-2*x/length))
     check(c,c.anchor===left.id?left:right,normal,-residual,shear,false,H,true,true)
    }
    check(c,null,0,-curve.railMoment,0,false,H,true,false,true)
   }else{
    const {moment,centre}=diagram(c,along(prior,at(i)),-V,i)
    const anchor=cells.find(b=>b.id===c.anchor)
    check(c,anchor,0,-moment(step/2),V,false,0,true)
    if(centre>0&&centre<step)check(c,anchor,0,-moment(centre),V,false,0,true)
   }
   transfer(prior,s)
   if(i+1<L){
    const M=-along(prior,at(i+1))
    check(c,mid[i+1],0,M,prior.f)
    check(mid[i+1],c,0,M,prior.f)
   }
  }
 }
 // External downward and upward loads on the spanning tree. Horizontal
 // gravity components on an inclined rail resolve into normal and shear.
 const parent=new Map()
 if(cells.length)parent.set(cells[0],null)
 for(const [c] of parent)for(const b of links.get(c))if(!parent.has(b)&&!condensed.has(b))parent.set(b,c)
 for(const [c,b] of [...parent].reverse())if(b){
  const upright=c.x===b.x&&c.y===b.y
  const z=Math.min(c.z,b.z)-(upright?0:supportHeight(c,b)/2)
  const p=body.point((c.x+b.x)/2,(c.y+b.y)/2,z)
  const q=body.point((c.x+b.x)/2+c.x-b.x,(c.y+b.y)/2+c.y-b.y,z+(upright?Math.sign(c.z-b.z):0))
  const dx=q.x-p.x,dy=q.y-p.y,dz=q.z-p.z
  const s=totals.get(c),[x,y]=cut(s,p)
  const normal=s.f*dz-s.hx*dx-s.hy*dy
  const shear=Math.sqrt(Math.max(0,s.f*s.f+s.hx*s.hx+s.hy*s.hy-normal*normal))
  const moment=Math.hypot(x,y)*(x*dx+y*dy<0?-1:1)
  const sole=foot.get(c)
  const hanging=c.shape==='arch'&&!upright&&!(sole.left&&sole.right)
  check(c,b,normal,moment,shear,upright,0,false,hanging)
  if(sole.f){
   const offset=cut(sole,body.point(c.x,c.y,c.z-c.h))
   check(c,null,sole.f*body.normal,Math.hypot(...offset),sole.f*Math.hypot(body.gx,body.gy),true)
  }
  transfer(totals.get(b),s)
 }
 const members=Array.from(worst.values())
 const critical=members.reduce((best,m)=>!best||m.ratio>best.ratio?m:best,null)
 return {stress:critical?.ratio??0,joint:critical?.joint??null,critical,members}
}
