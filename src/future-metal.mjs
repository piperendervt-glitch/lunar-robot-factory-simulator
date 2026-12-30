// Only the visit's unscanned metal stock. Leave the sealed liner,
// formed sheets, mission hardware and weathered photo paths alone.
export function stockMetal(d){
 return d.TOUR_SOFT_SUN&&d.SHELL_OPTICS&&!d.SURFACE_SCANS&&!d.SIGN_BACK&&!d.PRESSED_SHEET&&!d.WEATHERED
}
export function tourShell(shader){
 // The rolled edge and the coat can face a different way from the
 // substrate. Keep the former outside RE_Direct, evaluate the latter
 // first. The lunar diffuse response is proportional to dotNL as well.
 shader.fragmentShader=shader.fragmentShader
  .replace('float dotNL = saturate( dot( geometryNormal, directLight.direction ) );',
   'if(all(equal(directLight.color,vec3(0.))))return;\n\t$&')
  .replace('clearcoatSpecularDirect += ccIrradiance',
   'if(material.clearcoat>0.&&dotNLcc>0.)$&')
  .replace('reflectedLight.directSpecular += (1.-vExposure.z*uEnable.y) * irradiance',
   'if(dotNL==0.)return;\n\t$&')
}
