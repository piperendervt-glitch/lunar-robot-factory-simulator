import {ShaderChunk} from 'three'

// Display reflectance only. The incidence factor is included in the returned
// value. In particular it cancels at opposition, even at a grazing angle.
const B=.7,h=.06,slope=.28
// Preferential forward scattering on exposed grains at grazing emergence.
// The lobe vanishes on level grains viewed from above.
export const rimGain=(e,cosPhase)=>1+.62*(1-e)*Math.max(0,-cosPhase)**6
export function lunarDisk(i,e,cosPhase){
 const s=Math.sqrt(Math.max(0,(1-cosPhase)/2))
 const t=s/Math.sqrt(Math.max(1e-8,(1+cosPhase)/2))
 return 2*i/Math.max(1e-6,i+e)*(1+B/(1+t/h))/(1+slope*s*(2-i-e))
}
export function lunar(src,paint=false,perPixel=''){
 const fraction=perPixel||'vExposure.z*uEnable.y'
 const response=`
  float dustFraction=${paint?fraction:'1.'};
  float mu=saturate(dot(geometryNormal,geometryViewDir));
  float ca=clamp(dot(directLight.direction,geometryViewDir),-1.,1.);
  float sa=sqrt(.5*(1.-ca));
  float tanHalf=sa*inversesqrt(max(1e-8,.5*(1.+ca)));
  float surge=1.+${B}/(1.+tanHalf/${h});
  #ifdef NORMAL_ALBEDO
   // At normal incidence and zero phase the surge is already in
   // the measured albedo. Refer the disk function to that geometry.
   surge/=${1+B};
  #endif
  float hiding=1./(1.+${slope}*sa*(2.-dotNL-mu));
  float disk=2.*dotNL/max(1e-6,dotNL+mu)*surge*hiding;
  #ifdef PHOTO_TILES
   disk*=1.+.62*(1.-mu)*pow(max(0.,-ca),6.);
  #endif
  reflectedLight.directDiffuse += directLight.color * RECIPROCAL_PI * material.diffuseColor * mix(dotNL,disk,dustFraction);`
 const physical=ShaderChunk.lights_physical_pars_fragment
  .replace('reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );',response)
  .replace('reflectedLight.directSpecular += irradiance * BRDF_GGX(',`reflectedLight.directSpecular += ${paint?'(1.-'+fraction+')':'0.'} * irradiance * BRDF_GGX(`)
 return (perPixel?'float '+perPixel+';\n':'')+src.replace('#include <lights_physical_pars_fragment>',physical)
}
