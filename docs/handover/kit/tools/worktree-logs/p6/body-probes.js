// QA copy only. Isolate one path at a time without changing the camera,
// geometry, exposure or time. Inject before the program is linked.
()=>{
 const gl=WebGL2RenderingContext.prototype,source=gl.shaderSource
 gl.shaderSource=function(s,frag){
  if(frag.includes('#define EVA_WRIST')&&frag.includes('reflectedLight.indirectDiffuse')){
   const flags={}
   const change=(tag,from,to)=>{
    flags[tag]=frag.includes(from)
    frag=frag.replace(from,to)
   }
   change('uniform','#define EVA_WRIST','uniform highp int p6Mode;\n#define EVA_WRIST')
   change('jacket','if(vSuit.y>.6){','if(p6Mode!=1&&vSuit.y>.6){')
   change('paths','return vec4(E+direct,dot(E,','if(p6Mode==2)direct=0.;if(p6Mode==3)E=vec3(0.);if(p6Mode==4){direct=0.;E=vec3(0.);}return vec4(E+direct,dot(E,')
   change('blockers','open,lockDim);','open,p6Mode==5?vec4(1.):lockDim);')
   change('metal','PhysicalMaterial material;','if(p6Mode==6)metalnessFactor=0.;$&')
   change('albedo','PhysicalMaterial material;','if(p6Mode==7)diffuseColor.rgb=vec3(.04);$&')
   change('sun','directLight.color*=vis;','$& if(p6Mode==8)directLight.color=vec3(0.);')
   change('yoke','irradiance+=f*incident(suitEye','if(p6Mode!=11)irradiance+=f*incident(suitEye')
   change('fabric','vec3 totalDiffuse = reflectedLight.directDiffuse','if(p6Mode==9)reflectedLight.indirectSpecular=vec3(0.);$&')
   change('mask','vec3 outgoingLight = totalDiffuse + totalSpecular + totalEmissiveRadiance;',`$&
    if(p6Mode==10)outgoingLight=vSuit.y==.52?vec3(1.,0.,0.):abs(vSuit.y-.57)<.0001?vec3(0.,1.,0.):vSuit.y>.8?vec3(0.,0.,1.):vec3(1.,1.,0.);`)
   if(!window.bodyProbes||flags.paths)window.bodyProbes=flags
  }
  return source.call(this,s,frag)
 }
 window.mode=k=>{
  const r=T.view.renderer,gl=r.getContext(),mesh=root.children[0]
  const {program}=r.properties.get(mesh.material).currentProgram
  const old=gl.getParameter(gl.CURRENT_PROGRAM),loc=gl.getUniformLocation(program,'p6Mode')
  if(!loc)throw Error('no p6Mode '+JSON.stringify(window.bodyProbes))
  gl.useProgram(program);gl.uniform1i(loc,k);gl.useProgram(old)
  return window.bodyProbes
 }
}
