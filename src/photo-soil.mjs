// Defines participate in three's program cache key. Do not touch either
// the material version or the original defines on legacy presets.
export function photoSoil(materials,ryugu=false){
 const group=Array.isArray(materials)?materials:[materials]
 let relief=false,scatter=false,penumbra=false,contact=false
 return g=>{
  const fine=!!g?.microRelief,grains=ryugu&&!!g?.particulate
  const sun=ryugu&&!!g?.solarDisc&&g.shadow!==0&&g.soft!==false
  const indirect=!!g?.indirectAO
  if(fine===relief&&grains===scatter&&sun===penumbra&&indirect===contact)return
  relief=fine;scatter=grains;penumbra=sun;contact=indirect
  for(const m of group){
   if(relief)m.defines.PHOTO_RELIEF=1
   else delete m.defines.PHOTO_RELIEF
   if(scatter)m.defines.PHOTO_DISK=1
   else delete m.defines.PHOTO_DISK
   if(penumbra)m.defines.PHOTO_SUN=1
   else delete m.defines.PHOTO_SUN
   if(contact)m.defines.PHOTO_CONTACT=1
   else delete m.defines.PHOTO_CONTACT
   m.needsUpdate=true
  }
 }
}

// Cubic interpolation of four random heights and its analytic gradient.
// A wider footprint cannot resolve a cell. Suppress both colour and slope
// together so that the shading stays attached to the ground when panning.
export const fineSoil=`
 #ifdef PHOTO_RELIEF
 vec3 finesAt(vec2 p,float pitch,float footprint){
  float width=footprint/pitch;
  if(width>=1.)return vec3(0.);
  vec2 q=p/pitch,k=floor(q),s=fract(q),t=s*s*(3.-2.*s);
  vec2 a=vec2(seedAt(k),seedAt(k+vec2(1.,0.)));
  vec2 b=vec2(seedAt(k+vec2(0.,1.)),seedAt(k+1.));
  vec2 row=mix(a,b,t.y);
  vec2 grad=6.*s*(1.-s)*vec2(row.x-row.y,mix(a.x-b.x,a.y-b.y,t.x));
  return vec3(grad,mix(row.x,row.y,t.x)-.5)*(1.-smoothstep(.3,1.,width));
 }
 #endif
`
