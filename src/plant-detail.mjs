// The dimensions are metres in the existing part's frame. All returns,
// piping and fasteners come out of the depth of the coarse envelope.
import {box as B,cyl as C,group,rod as R,lathe,loft,sheet,mix} from './mesh.mjs'

const al='bdc4c8',ti='989491',inox='c3c5c1',gold='e8aa42',silver='d9d7cf',paint='f2f0e6'
const dark='242d38',wire='292622',copper='b77943',amber='de511b',cell='223b60'
const signs=[-1,1],pi=Math.PI

// Interpolate *chords*, never the circle through their ends. The wrap
// can crumple into a facet, but cannot bulge through one at a grazing angle.
export const creasePoint=(a,b,t,depth)=>{
 const [x,y,z]=mix(a,b,t),r=Math.hypot(x,y)
 const factor=r?Math.max(0,1-depth/r):1
 return [x*factor,y*factor,z]
}
// Measured in fractions of the available slack. Each axial seam starts
// at a different fold on this short, deterministic pattern.
const folds=[.2,.71,.47,1,.12,.64,.43,.91,.56,.06,.38,.22,.84,.33,.61,.19,.53]
export function wrap(profile,facets,depth,tint=gold,sub=3,phase=0){
 const rows=profile.map(([z,r],j)=>{
  const row=[]
  const corner=i=>[r*Math.cos(2*pi*i/facets),r*Math.sin(2*pi*i/facets),z]
  for(let i=0;i<facets;i++){
   const a=corner(i),b=corner(i+1)
   for(let k=0;k<sub;k++){
    const free=j>0&&j<profile.length-1
    const f=folds[(7*i+3*k+11*j+phase+i*j)%folds.length]
    const t=k&&free?(k+.42*(f-.5))/sub:k/sub
    row.push(creasePoint(a,b,t,free?depth*f:0))
   }
  }
  row.push(row[0])
  return row
 })
 sheet(rows,tint)
}
// A lock wire or a bent tube. Ferrules bridge each pair of cut ends.
export function pipe(path,r,tint=inox){
 for(let i=1;i<path.length;i++){
  const a=path[i-1],b=path[i]
  R(a,b,r,tint,8)
  if(i>1)R(mix(a,b,-.06),mix(a,b,.14),r*1.34,ti,6)
 }
}

// A pressed, folded strip with a closed cross section. The long axis is X.
// Positive winding in the YZ plane gives the end cap its outward normal.
export function strip(x0,x1,section,tint){
 loft([x0,x1].map(x=>section.map(([y,z])=>[x,y,z])),tint)
}

// Vacuum stage: retain a clear painted band under the hull stencil.
export function barrelWrap(centre){
 lathe([[-5.965,1.48],[-5.94,1.48],[-5.921,1.467]],ti,40)
 wrap([[-5.921,1.467],[-5.86,1.48],[-5.788,1.48],[-5.735,1.48],[-5.692,1.48],
       [-5.648,1.48],[-5.581,1.48],[-5.555,1.467]],40,.018,silver)
 lathe([[-5.555,1.467],[-5.54,1.48],[-5.52,1.48],[-5.51,1.48]],al,40)
 if(centre)centre()
 else lathe([[-5.51,1.48],[-4.15,1.48]],'f3f1e8',40)
 lathe([[-4.15,1.48],[-4.12,1.48],[-4.106,1.467]],al,40)
 wrap([[-4.106,1.467],[-4.061,1.48],[-4.02,1.48],[-3.989,1.48],[-3.935,1.48],
       [-3.864,1.48],[-3.795,1.48],[-3.762,1.467]],40,.018,gold,3,9)
 lathe([[-3.762,1.467],[-3.75,1.48],[-3.73,1.48]],ti,40)
}

// The radiator's fixed slats are hemmed at the trailing edge, and lean
// out from the conducting sheet. Their tips stay under the original cap.
export function shoulder(){
 B(-5.24,0,1.481,2.79,.71,.063,al,.045,.009)
 for(let i=0;i<11;i++){
  const x=-6.465+.245*i
  B(x,0,1.514,.23,.622,.012,dark)
  for(let j=0;j<5;j++){
   const y=-.303+j*.121
   strip(x-.112,x+.112,[[y,1.519],[y+.118,1.532],[y+.118,1.539],[y,1.523]],paint)
  }
  for(const s of signs){
   B(x,s*.318,1.523,.241,.018,.018,ti)
   C(x,s*.318,1.534,.008,.007,inox,6)
  }
 }
}

export function tank(phase){
 // Insulation is sewn between the three retaining straps, with separate
 // spun heads. The service panel remains on the accessible, aft side.
 // The extra stations round the head and knuckle, inside the chords of
 // the 16-sided transport envelope. The hoop covers the weld return.
 lathe([[-.694,0],[-.681,.038],[-.663,.092],[-.647,.138],[-.632,.166],[-.604,.187],
  [-.551,.226],[-.515,.243],[-.463,.257],[-.431,.266],[-.428,.255]],ti,64)
 lathe([[.427,.256],[.431,.268],[.468,.262],[.497,.254],[.528,.241],[.554,.226],
  [.585,.201],[.612,.178],[.631,.154],[.645,.12],[.652,.094]],al,64)
 wrap([[-.432,.272],[-.41,.265],[-.397,.261],[-.314,.26],[-.238,.26],[-.136,.26],
       [-.087,.26],[0,.26],[.071,.26],[.157,.26],[.23,.26],[.343,.26],[.401,.261],[.431,.276]],
       16,.012,gold,4,phase)
 for(const z of [-.41,0,.41])group([0,0,z],0,()=>{
  lathe([[-.0225,.24],[-.0225,.286],[-.016,.293],[.016,.293],[.0225,.286],[.0225,.24]],ti,16)
 })
 lathe([[.64,.077],[.647,.107],[.666,.107],[.67,.064],[.68,.064],[.683,.051],[.7,.051],[.7,0]],inox,24)
 for(let j=0;j<6;j++)group([0,0,0],pi*j/3,()=>C(.085,0,.675,.01,.022,ti,6))
 // Fill and vent tubes run in the recess under the restraining bands.
 for(const side of signs){
  const x=side*.026
  R([x,.268,-.4],[x,.268,.4],.009,side>0?inox:copper,8)
  for(const z of [-.383,-.024,.38])C(x,.268,z,.012,.025,al,6)
  for(const end of signs)
   R([x,.268,.4*end],[x,.22,.48*end],.009,side>0?inox:copper,8)
 }
 B(0,-.249,-.035,.287,.089,.45,al,.02,.006)
 B(0,-.294,-.035,.26,.012,.414,dark,.012)
 B(0,-.303,.058,.243,.012,.064,paint)
 for(let k=0;k<5;k++){
  const z=-.035-.036*k
  strip(-.117,.117,[[-.316,z],[-.3,z-.008],[-.299,z-.004],[-.315,z+.004]],ti)
 }
 for(const x of [-.11,.11])for(const z of [-.223,.126])
  R([x,-.299,z],[x,-.311,z],.008,inox,6)
}

// The endpoints of the old tank's ten chords remain outside even the
// rounded shoulders of the new jacket. Expose the bosses at the poles.
export function podTank(phase){
 const head=[[.12,.087],[.129,.077],[.134,.064],[.14,.044],[.144,.032],[.149,.016],[.154,0]]
 lathe(head,al,30)
 lathe(head.map(([z,r])=>[-z,r]).reverse(),ti,30)
 wrap([[-.12,.087],[-.104,.102],[-.076,.126],[-.046,.135],[-.018,.141],[0,.144],
  [.018,.141],[.046,.135],[.076,.126],[.104,.102],[.12,.087]],30,.005,gold,2,phase)
 lathe([[-.016,.13],[-.016,.144],[-.011,.15],[.011,.15],[.016,.144],[.016,.13]],ti,30)
}

// Box-girder hoist has four corner chords, diagonal webs and a pair
// of reeving sheaves. The load line itself remains in cargoLine().
export function jib(){
 for(const s of signs){
  const x=s*.072
  for(const side of signs)B(x,.474,side*.056,.023,.948,.023,al)
  for(let j=0;j<8;j++){
   const z=j%2?.053:-.053
   R([x,.023+j*.111,z],[x,.134+j*.111,-z],.009,ti,6)
  }
  R([x,0,0],[x,.941,0],.009,wire,8)
  for(let j=0;j<5;j++)B(x,.023+j*.222,0,.03,.016,.111,ti)
  R([.055*s,.954,0],[.101*s,.954,0],.044,dark,16)
  R([.098*s,.954,0],[.104*s,.954,0],.017,inox,8)
 }
 B(0,.954,0,.13,.092,.174,amber,.018,.006)
 B(0,.96,.089,.214,.081,.017,'74faff')
 B(0,.049,0,.166,.098,.135,ti,.014)
}
export function post(){
 // Pintle load path down to the rear beam, with a cable guide on the back.
 for(const x of [-.093,.093]){
  B(x,-1.29,1.504,.039,.16,2.074,al,.011)
  B(x,-1.367,1.504,.038,.008,2.074,ti)
 }
 for(const y of [-1.233,-1.347]){
  for(let j=0;j<9;j++){
   const x=j%2?.091:-.091,z=.53+.218*j
   R([x,y,z],[-x,y,z+.218],.015,ti,6)
  }
 }
 for(const z of [.54,1.19,1.781,2.509])B(0,-1.29,z,.224,.159,.063,ti)
 for(const x of [-.041,0,.041])R([x,-1.375,.517],[x,-1.375,2.528],.013,x?wire:copper,8)
 for(let j=0;j<6;j++)B(0,-1.383,.553+.39*j,.174,.05,.028,al)
 C(0,-1.29,2.561,.151,.109,ti,24,.011)
 C(0,-1.29,2.571,.154,.013,copper,24)
}
export function ramp(){
 // Open centre and lightened ribs inside the original two-metre ramp.
 for(const s of signs){
  B(.47*s,1,-.029,.235,2,.038,al)
  for(const x of [.358,.582])B(x*s,1,-.066,.022,2,.059,ti)
  B(.612*s,1,-.014,.052,2,.087,ti,.012,.004)
  for(let j=0;j<18;j++){
   const y=(j+.5)/9
   strip(.467*s-.119,.467*s+.119,[[y-.014,-.014],[y+.014,-.014],[y+.01,0],[y-.007,0]],inox)
  }
  for(let j=0;j<4;j++)B(.612*s,.194+.527*j,.031,.04,.13,.01,amber)
 }
 for(let i=0;i<=4;i++)B(0,.019+.49*i,-.068,.748,.037,.049,al)
 for(let j=0;j<4;j++){
  const x=j%2?.36:-.36,y=.019+.49*j
  R([x,y,-.068],[-x,y+.49,-.068],.018,ti,6)
 }
}

export function tracks(){
 // Recessed lashing sockets sit between the load paths of the wheels.
 B(0,-.245,.579,1.34,1.99,.01,ti)
 for(let j=0;j<6;j++){
  const y=-1.074+.331*j
  B(0,y,.588,.64,.322,.012,'384351',.016,.003)
  for(const s of signs){
   B(.46*s,y,.592,.236,.324,.019,al,.013,.002)
   B(.625*s,y,.59,.07,.324,.016,ti,.012,.002)
   for(const x of [.278,.617]){
    C(s*x,y,.596,.021,.008,inox,8)
    C(s*x,y,.6,.013,.003,wire,6)
   }
  }
 }
}

// The sled's removable side sheets are stiffened with folded returns.
// The diagonal braces terminate on the outboard flanges of the posts.
export function bayWall(s){
 const X=d=>-1+s*d
 B(X(.627),-2.125,.77,.018,1.55,1.54,dark)
 for(const [lo,hi] of [[-2.871,-2.76],[-2.76,-2.15],[-2.15,-1.51],[-1.51,-1.36]]){
  const y=(lo+hi)/2
  for(const [base,top] of [[.016,.4],[.415,.923],[.941,1.524]]){
   B(X(.639),y,(top+base)/2,.014,hi-lo-.014,top-base,paint,.005,.003)
  }
  for(const z of [.405,.931])B(X(.648),y,z,.02,hi-lo,.026,al)
  if(hi-lo>.2){
   const a=lo< -2.2?lo:hi,b=a===lo?hi:lo
   R([X(.654),a,.04],[X(.654),b,.917],.011,ti,6)
   R([X(.654),b,.93],[X(.654),a,1.49],.011,ti,6)
  }
 }
 for(let j=0;j<3;j++){
  const z=.492+.025*j
  R([X(.653),-2.875,z],[X(.653),-1.352,z],.008,j===2?copper:wire,6)
 }
 for(const y of [-2.763,-2.427,-2.152,-1.842,-1.51,-1.366]){
  B(X(.655),y,.518,.021,.027,.099,ti)
  for(const z of [.479,.557])R([X(.65),y,z],[X(.666),y,z],.007,inox,6)
 }
}

export function furnaceSide(s){
 B(-2.7,s*.764,1.454,.94,.212,.916,ti,.042,.027)
 for(let j=0;j<3;j++){
  const x=-2.982+j*.282
  B(x,s*.901,1.45,.271,.115,.853,paint,.027,.018)
  B(x,s*.919,1.157,.28,.086,.047,al)
  for(const z of [1.207,1.47,1.842])R([x,s*.947,z],[x,s*.961,z],.012,ti,6)
 }
 // Two bends carry the coil leads up from the bed, within the outer sill.
 for(const j of [-1,1]){
  const x=-2.7+.414*j
  pipe([[x,s*.837,1.011],[x,s*.925,1.084],[x,s*.925,1.804],[x-j*.098,s*.925,1.86]],.017,copper)
 }
}

export function container(){
 B(0,0,.132,.425,.387,.258,ti,.034,.014)
 for(const s of signs){
  B(0,s*.183,.135,.469,.054,.292,paint,.018,.014)
  B(0,s*.21,.132,.434,.012,.207,al,.008,.004)
  for(const j of signs){
   B(s*.135,0,.138,.026,.473,.292,dark,.008)
   B(s*.135+j*.015,0,.138,.008,.471,.291,ti)
   B(.196*j,s*.206,.129,.02,.022,.214,ti)
  }
  B(0,s*.223,.134,.178,.015,.043,amber)
  for(const z of [.062,.215])R([s*.195,0,z],[s*.214,0,z],.012,inox,6)
 }
 B(0,0,.272,.155,.148,.047,inox,.021,.008)
 B(0,0,.287,.079,.079,.022,dark,.01)
}

// Recess the metal beneath a pair of silver-plated interconnects.
function wafer(x,y,z,w,h,d){
 B(x,y,z-d/2-.00045,w,h,d-.0009,cell,.09*Math.min(w,h))
 for(const sign of signs)B(x+sign*w*.233,y,z-.0005,.0028,h,.001,inox)
}
export function trackingArray(leaf=false){
 // The fixed deck panel has a central drive. Each half of a folding
 // array is mirrored in X and scaled to half width. Its drive is at
 // x=-1.5. Cut away the backing sheet as well as the cells and their
 // jumpers, leaving a continuous return path for the riser below.
 const axis=leaf?-1.5:0
 const plate=(a,b,y0,y1)=>B((a+b)/2,(y0+y1)/2,-.01,b-a,y1-y0,.012,dark)
 const cut=leaf?.408:.099,slot=leaf?.218:.058
 const sides=leaf?[1]:signs
 plate(-1.5,1.5,.319,1)
 for(const s of sides){
  const far=1.5*s,near=axis+cut*s
  const panel=(x,y0,y1)=>plate(Math.min(x,far),Math.max(x,far),y0,y1)
  panel(near,-.319,.319)
  panel(axis+slot*s,-1,-.319)
  // A channel section delivers bending load to the gearbox. Its
  // inner clevis turns with the leaf, clear of the bearing centre.
  B((far+near)/2,0,-.03,Math.abs(far-near)+.02,.06,.05,al)
  B(near,0,-.023,.018,.644,.038,ti)
  for(const end of signs){
   const y=end*.318
   B((near+axis+s*slot)/2,y,-.018,cut-slot+.019,.025,.024,al)
   R([far-s*.035,.957*end,-.026],[near,0,-.026],.012,al,6)
   // The return conductor follows the notch and is clamped to the rib.
   B(near+s*.016,.48*end,-.02,.018,.965,.012,copper)
  }
  B(axis+s*cut*.58,0,-.022,cut*.884,.103,.036,ti,.014,.006)
  C(axis+s*cut*.72,0,-.012,.022,.023,inox,8)
  for(const y of [-.042,.042])C(axis+s*cut*.72,y,-.012,.009,.022,al,6)
 }
 // On folded pairs the entire package stays behind the hinge plane.
 // At maximum fold the clearance of the two active faces is positive.
 const top=leaf?-.0003:.008
 const clear=(i,j)=>j>=2||Math.abs(i*.196-axis)>(j< -1?slot:cut)+.093
 for(let i=-7;i<=7;i++){
  const x=i*.196
  for(let j=-4;j<=4;j++)if(clear(i,j))wafer(x,j*.216,top,.186,.206,top+.004)
  // Jumpers sit across the cell gaps, down to the backing sheet.
  for(let j=-4;j<4;j++)if(clear(i,j)&&clear(i,j+1))
   B(x,(j+.5)*.216,(top-.0045)/2,.094,.011,top+.0035,copper)
  for(const s of signs)if(clear(i,s*4))B(x,s*.978,-.003,.187,.023,.005,al)
 }
 for(const x of leaf?[0,1.48]:[-1.48,1.48]){
  B(x,0,-.029,.012,2,.036,ti)
  B(x,0,-.048,.03,2,.004,al)
 }
 B(0,.995,-.012,3,.01,.016,al)
 B(0,.968,-.02,2.96,.028,.012,copper)
 for(const s of sides){
  const near=axis+s*slot,w=Math.abs(1.5*s-near)
  B(near+s*w/2,-.995,-.012,w,.01,.016,al)
  B(near+s*w/2,-.968,-.02,w,.028,.012,copper)
  B(near+s*.008,-.652,-.02,.016,.667,.014,ti)
 }
}
export function rollCells(){
 B(0,1.5,.191,.8,3,.008,'17202c')
 for(let i=0;i<20;i++)for(const s of signs){
  const y=(i+.5)*.15
  wafer(s*.2,y,.2005,.389,.142,.0055)
  B(s*.2,i?y-.075:.002,.1975,.192,i?.009:.004,.005,copper)
 }
 for(const s of signs){
  B(s*.411,1.5,.185,.026,3,.027,ti)
  B(s*.21,1.5,.201,.005,3,.004,al)
 }
 B(0,1.5,.1985,.008,3,.007,copper)
}
