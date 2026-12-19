// Geometry common to the renderer and the heat balance. The positive half
// of the closed shell has y = r sin(a), z = r cos(a) about its barrel axis.
export const RADIUS=1.48, LINER=RADIUS-.031, OPEN=5*Math.PI/4
export const HINGE={aft:-3.15,fore:.61,y:.056,z:RADIUS+.009}
const edge=Math.PI-.628
export const PANELS=[[-3.33,-2.14,edge],[-2.14,-1.72,1.91],[-1.72,-.31,edge],[-.31,.86,Math.PI]]
export const facets=angle=>Math.ceil(Math.abs(angle)*9)
export const NOSE_BASE=PANELS.at(-1)[1],NOSE_LENGTH=2.76
const rho=(NOSE_LENGTH**2+RADIUS**2)/(2*RADIUS)
export const noseRadius=x=>Math.sqrt(rho*rho-x*x)+RADIUS-rho
export const noseDepth=r=>Math.sqrt(Math.max(0,rho*rho-(r+rho-RADIUS)**2))

// One active face per door. Use the actual facet chords for liner area.
// In diffuse exchange the isothermal trough sees itself except through
// the opening. For the long-trough approximation replace each arc by its
// mouth chord, with normal at its angular midpoint.
const strips=[]
let area=0,mouth=0,up=0
for(const [lo,hi,a] of PANELS){
 const n=facets(a),width=2*LINER*Math.sin(a/(2*n))
 const aperture=2*(hi-lo)*2*LINER*Math.sin(a/2)
 area+=2*(hi-lo)*n*width
 mouth+=aperture
 up-=aperture*Math.cos(a/2-OPEN)
 for(let j=0;j<n;j++){
  const angle=(j+.5)*a/n
  strips.push({lo,hi,width,u:Math.sin(angle),v:Math.cos(angle)})
 }
}
export const HATCH_AREA=area
export function hatchView(vertical=1){
 // For each chord F_ground=(1-n.z)/2. Opposite lateral components
 // cancel between the symmetric doors. vertical is deck normal dot up.
 const ground=(mouth-up*vertical)/2
 return {ground,sky:mouth-ground} // effective areas in m²
}

const walls=PANELS.map(([lo,hi,a])=>({lo,hi,cos:Math.cos(a)}))
const cos=Math.cos(OPEN),sin=Math.sin(OPEN)
// Project each facet onto the beam, integrating along its full axial
// extent. Trace the midpoint in angle against the circular cross-section.
// y,z are coordinates in the door's original half-barrel (y >= 0).
export function hatchBeam(x,y,z){
 let lit=0,shadow=0
 for(let s=-1;s<=1;s+=2){
  const dy=s*y*cos+z*sin,dz=z*cos-s*y*sin,q=dy*dy+dz*dz
  if(q===0)continue
  for(const {lo,hi,width,u,v} of strips){
   const mu=-(u*dy+v*dz)
   if(mu<=0)continue
   // Positive second root on the cylinder. A ray can hit a different
   // section or pass the trunnion notch. Remove only overlapping lengths.
   const t=2*mu/q,dx=LINER*x*t
   let length=hi-lo,blocked=0
   if(u+t*dy>0){
    const end=v+t*dz
    for(const w of walls)if(end>=w.cos)
     length-=Math.max(0,Math.min(hi,w.hi-dx)-Math.max(lo,w.lo-dx))
    // Beyond the barrel's forward end the narrowing nose catches the ray.
    if(x>0)blocked=hi-Math.max(lo,NOSE_BASE-dx)
   }else if(x>0){
    // The ray exits through the split plane. At that radius the ogive
    // allows noseDepth metres of travel before its skin intercepts it.
    const exit=-LINER*u/dy,r=Math.abs(LINER*v+exit*dz)
    blocked=hi-Math.max(lo,NOSE_BASE+noseDepth(r)-exit*x)
   }
   lit+=width*mu*Math.max(0,length)
   shadow+=width*mu*Math.max(0,Math.min(length,blocked))
  }
 }
 return {lit,shadow} // projected m² before shading and intercepted by the nose
}
