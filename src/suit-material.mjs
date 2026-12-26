import * as T from 'three'
import {extendGrit,wearShader} from './suit-wear.mjs'
import {solarShader} from './shadows.mjs'
import {localLight} from './photo-light.mjs'
import {lunar} from './regolith.mjs'
import {height,relief,charts} from './suit-folds.mjs'

// Decode once for all poses, including first person. Only the coarse
// normals are used until both JPEGs have decoded. No DOM needed in Node.
function pressed(){
 const contact={value:null},depth={value:null},ready={value:0}
 if(typeof Image!=='undefined'){
  let remaining=2
  for(const [uniform,data] of [[contact,relief],[depth,height]]){
   const map=new T.TextureLoader().load('data:image/jpeg;base64,'+data,()=>{
    if(!--remaining)ready.value=1
   })
   map.flipY=false
   uniform.value=map
  }
 }
 return {pressMap:contact,pressDepth:depth,pressedReady:ready}
}
const maps=pressed()

// One coverage for the ray worker and raster, including the gloves of
// the first-person view. Each mask is fixed in its own pattern frame.
export function applyGrit(root,sections,grit){
 extendGrit(root,sections)
 const {dust,weather}=root.children[0].geometry.attributes
 for(const {first,mask} of sections){
  for(let i=0;i<mask.length;i++){
   const amount=grit*mask[i]
   dust.setX(first+i,amount)
   weather.setX(first+i,1-Math.exp(-4.7*amount))
  }
 }
 dust.needsUpdate=true
 weather.needsUpdate=true
}

export const tapes=['e8aa42','377c94','de511b','4de3af']
// The raster pass and the ray worker read the same linear colour,
// metalness, roughness, emission and regolith coverage per vertex.
const finish={
 paint:[.084,.52,0],glove:[0,.99,0],webbing:[0,.96,0],
 cloth:[0,.94,0],skin:[0,.78,0],pad:[0,.84,0],rubber:[0,.68,0],shell:[0,.299,0],collar:[0,.91,0],welting:[0,.43,0],resin:[0,.57,0],
 metal:[.76,.31,0],lamp:[.09,.16,.18],gold:[.998,.087,0],glass:[0,.084,0]
}
// Two neighbouring slices of a 3-D deposit, four corners at a time.
// Interpolate them in local metres so dust stays put under camera motion.
const sediment=`
 vec4 dustCorners(float z){
  vec4 h=fract((z+vec4(0.,1.,71.,72.))*.1031);
  h*=h+33.33;
  return fract(h*(h+h));
 }
 float grains(vec3 p){
  vec3 f=fract(p);
  f=f*f*(3.-2.*f);
  float i=dot(floor(p),vec3(1.,71.,173.));
  vec4 a=mix(dustCorners(i),dustCorners(i+173.),f.z);
  vec2 b=mix(a.xz,a.yw,f.x);
  return mix(b.x,b.y,f.y)-.5;
 }
`
const optics=`
 uniform sampler2D suitMirror,siteMirror,siteRelief;
 uniform vec3 siteEye;
 vec4 probeGarment(sampler2D probe,vec3 r){
  vec2 uv=.5+.29*r.xy/max(.001,1.-r.z);
  if(any(greaterThan(abs(uv-.5),vec2(.497))))return vec4(0.);
  return textureLod(probe,uv,1.20);
 }
 float illuminated(vec4 object,vec3 light){
  vec3 texel=object.rgb/max(.001,object.a);
  vec2 oct=texel.rg*2.-1.;
  vec3 n=vec3(oct,1.-abs(oct.x)-abs(oct.y));
  n.xy-=sign(n.xy)*max(0.,-n.z);
  return texel.b*(.084+.89*max(0.,dot(normalize(n),light)));
 }
`
function material(clear,raised){
 const m=new T.MeshStandardMaterial({vertexColors:true,transparent:clear,
  opacity:clear?.09:1,depthWrite:!clear,roughness:clear?.084:1})
 m.defines.SUIT_CONTACT_SHADOW=1
 if(raised)m.defines.EVA_WRIST=1
 m.userData.hardware=true
 const optical={self:{value:null},base:{value:null},relief:{value:null},origin:{value:new T.Vector3()}}
 m.userData.optical=optical
 m.customProgramCacheKey=()=>'suit82'+(optical.enclosure?.key||'')
 m.onBeforeCompile=sh=>{
  Object.assign(sh.uniforms,{suitMirror:optical.self,siteMirror:optical.base,siteRelief:optical.relief,siteEye:optical.origin})
  Object.assign(sh.uniforms,maps)
  if(optical.enclosure)Object.assign(sh.uniforms,optical.enclosure.uniforms)
  const vary='varying vec4 vSuit; varying vec3 vCut; varying vec2 vFold;\n'
  sh.vertexShader=vary+'attribute vec3 surf; attribute float weather; attribute vec2 clothUV;\n'+sh.vertexShader
   .replace('#include <begin_vertex>','$&\nvSuit=vec4(surf,weather);vCut=position;vFold=clothUV;')
  sh.fragmentShader=vary+sediment+optics+(optical.enclosure?.declarations||'')+'uniform mat3 normalMatrix;\n'+lunar(sh.fragmentShader,true,'coverage')
   .replace('#include <color_fragment>',`$&
    coverage=vSuit.w;
    // Break up the edge of a deposit in garment coordinates. Resolve
    // the fine grains only close up, keeping the mean ray coverage.
    float span=length(fwidth(vCut));
    if(coverage>0. && span<.015){
     // Clumps 12–45 mm across, with broken edges at 1–3 mm. Allow
     // elongated splash marks to show through on the trailing calf.
     float uneven=(1.23*grains(vCut*vec3(51.,43.,23.))+.82*grains(82.*vCut))
      *(1.-smoothstep(.004,.015,span));
     uneven+=(.73*grains(365.*vCut)+.55*grains(853.*vCut))*(1.-smoothstep(.001,.004,span));
     coverage=suitDeposit(coverage,uneven);
    }
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.1375,.1345,.1295),coverage);`)
   .replace('#include <aomap_fragment>',`$&
    float grazing=1.-saturate(dot(normal,normalize(vViewPosition)));
    // The hemisphere and the ray pass can both overestimate the
    // return near a bright neighbour. Bound it by sunlit ground
    // irradiance and the fraction seen by the receiver. Preserve
    // earthshine and lights in darkness.
    #if NUM_DIR_LIGHTS > 0
     vec3 toSun=directionalLights[0].direction;
     float beam=directionalLights[0].color.g;
     float elevation=max(0.,inverseTransformDirection(toSun,viewMatrix).z);
     float openGround=.5-.5*inverseTransformDirection(normal,viewMatrix).z;
     float soilFlux=.1345*(.12+elevation)*(.32+openGround);
     // The helmet and neck dam only see the ground past the shoulder
     // yoke. Account for the missing part of the lower hemisphere.
     if(abs(vSuit.y-.299)<.001||abs(vSuit.y-.91)<.001)soilFlux*=.82;
     float limit=max(.00001,beam*soilFlux*luminance(diffuseColor.rgb)*RECIPROCAL_PI);
     #ifndef TOUR_IRRADIANCE
     float excess=luminance(reflectedLight.indirectDiffuse)/limit;
     reflectedLight.indirectDiffuse*=mix(1.,inversesqrt(1.+excess*excess),smoothstep(0.,1.,beam));
     #endif
     #ifdef EVA_WRIST
      // The outdoor body is hidden in the helmet camera. Include the
      // white chest as an extended diffuse reflector in front of the
      // forearm. The same incoming radiance reaches the cuff and seal.
      if(vSuit.y>.6){
       vec3 inward=normalize(normalMatrix*vec3(-.78,-.52,.36));
       float projected=saturate(.48+.52*dot(normal,inward));
       float bounce=.73*.1345*(.12+elevation)*(.39+2.54*projected*projected);
       reflectedLight.indirectDiffuse+=diffuseColor.rgb*(beam*RECIPROCAL_PI*bounce);
      }
     #endif
    #endif
    if(vSuit.y>.8){
     // Single scatter from rough yarn. Mask grazing light on the
     // incident side (Smith G1 with a unit-width fibre distribution).
     float weave=vSuit.y>.97?.66:.57;
     #if NUM_DIR_LIGHTS > 0
      float i=saturate(dot(normal,toSun));
      float lit=smoothstep(0.,1.,beam);
      weave*=mix(1.,2.*i/(1.+i),lit);
      facingLight=mix(1.,facingLight,lit);
     #endif
     // The coated neck cloth turns under the helmet twice.
     if(abs(vSuit.y-.91)<.001)weave*=.65;
     reflectedLight.directDiffuse*=mix(weave,1.,coverage)*facingLight;
     reflectedLight.directSpecular*=.11;
     reflectedLight.indirectSpecular*=.16;
    }
    // Fines rubbed into yarn and lug cavities see only part of
    // the incident hemisphere. The deposit colour itself is unchanged.
    float occlusion=abs(vSuit.y-.68)<.001?.87:abs(vSuit.y-.94)<.001?.79:.66;
    reflectedLight.directDiffuse*=1.-occlusion*coverage;
    // A rough cloth scatters a tight incident beam through many yarn
    // directions. Loose powder fills the spaces between fibres. The
    // return from below is already integrated over the visible soil.
    ${clear?'':`if(abs(vSuit.y-.94)<.001&&vWear>0.&&(vRub.y<=.45||vRub.y>=.50)){
     float embed=smoothstep(.15,.8,vWear);
     float lower=1.-smoothstep(.53,.73,vCut.z);
     float shin=smoothstep(.09,.28,vCut.z);
     float fabric=.746-.24*embed;
     if(vRub.y<=.5)fabric=mix(fabric,.673+.25*shin,lower);
     reflectedLight.directDiffuse*=fabric;
     #ifndef TOUR_IRRADIANCE
      // The open-hemisphere approximation in play includes ground
      // occluded by the pack, arms and chest console. Mask this part
      // for the jacket only. The tour samples the visible ground.
      if(vRub.y>.5)reflectedLight.indirectDiffuse*=.59;
     #endif
    }
    `}
    if(abs(vSuit.y-.78)<.001){
     reflectedLight.directSpecular*=.13;
     reflectedLight.indirectSpecular*=.13;
    }
    if(abs(vSuit.y-.299)<.001){
     // Enamel is a dielectric. Use the ordinary GGX solar highlight
     // and replace the distant glossy return by a coated horizon.
     #if NUM_DIR_LIGHTS > 0 && !defined(EVA_WRIST)
      vec3 gloss=reflect(-normalize(vViewPosition),normal);
      vec3 r=inverseTransformDirection(gloss,viewMatrix);
      vec3 l=toSun;
      float sunlight=beam;
      vec4 structures=probeGarment(siteMirror,r);
      float sky=(textureLod(siteRelief,vec2(atan(r.y,r.x)*.159155+.015625,.985),0.).g-.502)*.6375;
      float band=smoothstep(-.035,.055,sky-r.z)*(1.-smoothstep(.1,.64,sky-r.z));
      float image=mix(.115*band,.09*illuminated(structures,inverseTransformDirection(l,viewMatrix)),structures.a);
      vec3 err=gloss-l;
      float streak=exp(-24.*err.x*err.x-310.*err.y*err.y-98.*err.z*err.z);
      float coat=.04+.96*pow(grazing,5.);
      // Rough pigment below the enamel preferentially returns light
      // along the incident azimuth. The tangent dot averages to zero
      // over a full turn, so this lobe redistributes flux. Fade it
      // near normal incidence where the azimuth is ill-defined.
      float mu=saturate(dot(normal,l)),e=1.-grazing;
      float tangent=dot(l,normalize(vViewPosition))-mu*e;
      float phase=1.+.73*tangent*inversesqrt(.04+tangent*tangent);
      reflectedLight.directDiffuse*=(1.-coat)*mix(1.,phase,smoothstep(0.,1.,sunlight));
      reflectedLight.indirectDiffuse*=1.-coat;
      reflectedLight.indirectSpecular=mix(reflectedLight.indirectSpecular,
       vec3(sunlight*coat*(image+18.*streak)),smoothstep(0.,1.,sunlight));
     #endif
    }
    #if NUM_DIR_LIGHTS > 0
     if(vSuit.x>.95||vSuit.y<.085){
      vec3 ray=reflect(-normalize(vViewPosition),normal);
      vec3 world=inverseTransformDirection(ray,viewMatrix);
      vec3 local=ray*normalMatrix;
      // Correct for parallax between the chin and the centre of curvature.
      float turn=1.11*smoothstep(-.10,.59,-local.z);
      local.yz=mat2(cos(turn),-sin(turn),sin(turn),cos(turn))*local.yz;
      vec3 lamp=toSun;
      float sun=beam;
      vec3 day=inverseTransformDirection(lamp,viewMatrix);
      float rim=grazing*grazing;
      // Site-relative land and skyline. The glossy path retains the ray
      // sample, including occluders and moving equipment.
      float az=atan(world.y,world.x)*.159155+.015625;
      float skyline=(textureLod(siteRelief,vec2(az,.985),0.).g-.502)*.6375;
      if(siteEye.z==0.)skyline=0.;
      float below=1.-smoothstep(skyline-.055,skyline+.036,world.z);
      float range=clamp(-1.48/min(-.012,world.z),.6,34.);
      float level=.125*log2(2.*range)+.016;
      float relief=textureLod(siteRelief,vec2(az,level),0.).r;
      vec3 p=siteEye+world*range;
      float lunar=1.+.22*grains(p*1.4)+.18*grains(4.*p)+.39*(relief-.4);
      float scatter=.002+.012*max(0.,1.-abs(world.z));
      float ground=.024+.011*max(0.,day.z);
      float found=mix(scatter,ground*lunar,below);
      vec4 base=probeGarment(siteMirror,world);
      float wall=.016+.175*illuminated(base,day);
      found=mix(found,wall,.84*base.a);
      #ifdef OPAQUE
       vec4 suit=probeGarment(suitMirror,normalize(local*vec3(.89,1.,1.)));
       float body=suit.a;
       found=mix(found,.069*illuminated(suit,lamp*normalMatrix),body);
       float film=grains(97.*vCut)+.4*grains(302.*vCut);
       vec3 tint=mix(vec3(.703,.437,.067),vec3(1.,.759,.309),min(1.,rim*3.));
       vec3 plate=found*sun*tint*(1.+.13*film);
       float traced=0.;
       #ifdef PHOTO_RAYS
        if(rayTile.w>0.&&rayMode.x>0.)traced=1.;
       #endif
       vec3 optical=reflectedLight.indirectSpecular;
       // The ray and the probe describe the same solid angle.
       // Prefer the full-resolution probe for the near field.
       vec3 glassFilter=mix(vec3(.72,.56,.37),vec3(1.),rim);
       float weight=traced*mix(.45,.12,body)*below;
       vec3 solarImage=mix(plate,optical*glassFilter,weight);
       reflectedLight.indirectSpecular=mix(optical,solarImage,smoothstep(0.,1.,sun));
       reflectedLight.directSpecular*=2.07+.43*film;
       reflectedLight.indirectSpecular+=sun*vec3(.015,.009,.003)*pow(max(0.,dot(ray,lamp)),14.);
       ${optical.enclosure?.reflection||''}
      #else
       float glint=dot(reflectedLight.directSpecular,vec3(.333));
       diffuseColor.a=min(.95,.37+.82*rim+.65*glint/(glint+420.));
       reflectedLight.directDiffuse*=.011;
       reflectedLight.indirectDiffuse*=.1;
       reflectedLight.directSpecular/=diffuseColor.a;
       // With the sunshade stowed the clear bubble has a different
       // centre of curvature. The chin probe belongs to the gold film.
       float coating=.035+.965*pow(grazing,5.);
       reflectedLight.indirectSpecular=vec3(.92,.97,1.)*found*sun*coating/diffuseColor.a;
      #endif
     }
    #endif`)
   .replace('#include <roughnessmap_fragment>','$&\nroughnessFactor=mix(vSuit.y,1.,coverage);')
   .replace('#include <metalnessmap_fragment>','$&\nmetalnessFactor=vSuit.x*(1.-coverage);')
   .replace('#include <emissivemap_fragment>','$&\ntotalEmissiveRadiance+=vColor.rgb*vSuit.z;')
   .replace('#include <normal_fragment_maps>',`$&
    // Twill in local metres. Fade out before the weave aliases. The large
    // folds, gussets and hems are actual geometry, even in the shadows.
    float facingLight=1.,valley=0.;
    vec2 dx=dFdx(vFold),dy=dFdy(vFold);
    vec3 qx=-dFdx(vViewPosition),qy=-dFdy(vViewPosition);
    if(abs(vSuit.y-.96)<.001){
     // Warp ribs run along the load path. Resolve the binding thread
     // 3 mm in from each edge and filter it with the pixel footprint.
     vec2 mm=(2048.*vFold.yx-vec2(${charts.hut0[1]+.5},${charts.hut0[0]+.5}))
      *vec2(${1270/(charts.hut0[3]-1)},${409/(charts.hut0[2]-1)});
     float warp=sin(3.83*mm.y+.21*sin(4.38*mm.x));
     float weft=sin(5.76*mm.x+warp);
     float rib=1.-smoothstep(.00058,.0022,span);
     float edge=abs(abs(mm.y-12.5)-9.5);
     float stitch=(1.-smoothstep(.29,.74,edge))*(1.-smoothstep(.0015,.0045,span));
     float thread=smoothstep(-.55,.05,sin(1.49*mm.x));
     diffuseColor.rgb*=1.+rib*(.102*warp+.056*weft)+stitch*(.53*thread-.18);
     vec3 crosswise=cross(qy,normal)*dx.x+cross(normal,qx)*dy.x;
     normal=normalize(normal+.105*rib*warp*normalize(crosswise+vec3(1e-14)));
    }else if(vFold.x>0.&&pressedReady>.5&&span<.018){
     vec3 baked=textureGrad(pressMap,vFold,dx,dy).rgb;
     float depth=textureGrad(pressDepth,vFold,dx,dy).r-.502;
     vec3 A=cross(qy,normal),B=cross(normal,qx);
     vec3 U=A*dx.x+B*dy.x,V=A*dx.y+B*dy.y;
     float fade=1.-smoothstep(.006,.018,span);
     vec2 tilt=(baked.rg-.502)*2.32;
     if(vSuit.y<.89)tilt*=.85;
     U=normalize(U+vec3(1e-14));
     V=normalize(V+vec3(1e-14));
     #if NUM_DIR_LIGHTS > 0
      // Follow the sun over the local relief. One texel is about a
      // millimetre and one mm of height is 24/255 of the depth range.
      // Gutter is eight texels. This changes only the direct light.
      vec3 sunDir=directionalLights[0].direction;
      // A normal map cannot project a ridge above the outline. A
      // grazing ray from behind the base panel still meets the panel
      // before it reaches that ridge. Suppress isolated lit flecks.
      float baseCos=dot(normal,sunDir);
      float access=smoothstep(-.105,.24,baseCos);
      facingLight*=mix(1.,access,fade);
      tilt*=.41+.59*smoothstep(-.04,.5,baseCos);
      vec2 tangent=vec2(dot(U,sunDir),dot(V,sunDir));
      float across=max(.001,length(tangent));
      vec2 stepUV=tangent/(2048.*across);
      float rise=max(0.,dot(normal,sunDir))/across;
      float horizon=0.;
      for(int j=1;j<=3;j++){
       float run=2.*float(j);
       float sampleHeight=textureGrad(pressDepth,vFold+run*stepUV,dx,dy).r-.502;
       horizon=max(horizon,10.625*(sampleHeight-depth)/run);
      }
      facingLight*=1.-.47*fade*smoothstep(.07,.67,horizon-rise);
      // Slopes facing away from direct light have more fibres in shade.
      vec3 reliefNormal=normalize(normal+U*tilt.x+V*tilt.y);
      float fall=dot(normal-reliefNormal,sunDir);
      facingLight*=1.-.39*fade*smoothstep(.024,.34,fall)*smoothstep(.33,.79,dot(normal,sunDir));
     #endif
     normal=normalize(normal+fade*(U*tilt.x+V*tilt.y));
     // Reserve 4% for coarse valleys, 4% here including ridge wear.
     valley=fade*clamp(1.-baked.b+.085*max(0.,depth),0.,.04);
    }
    if(vSuit.y>.8&&span<.003){
     float resolved=1.-smoothstep(.00045,.0027,span);
     float twist=grains(1550.*vCut);
     vec3 thread=2450.*vCut+twist*1.9;
     vec3 fibre=sin(thread+thread.yzx)*cos(thread.zxy-thread);
     float yarn=(vSuit.y>.97||vSuit.y<.89)?2.25:1.39;
     normal=normalize(normal+.021*yarn*resolved*normalMatrix*fibre);
     float threadTone=resolved*yarn*(.09*twist+.021*(fibre.x+fibre.y+fibre.z));
     valley=clamp(valley-threadTone,-.04,.04);
    }
    diffuseColor.rgb*=1.-valley;
    if(abs(vSuit.y-.52)<.001&&vSuit.x>.1&&span<.009){
     // Fine breaks in the enamel only at an exposed rolled edge.
     float chips=smoothstep(.035,.32,grains(vCut*307.)+.42*grains(vCut*928.));
     diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.142,.148,.151),.49*chips);
     metalnessFactor+=.26*chips;
     roughnessFactor-=.11*chips;
    }
    if((vSuit.y<.32||abs(vSuit.y-.57)<.001)&&span<.005){
     vec3 scuff=vec3(vCut.x+.52*vCut.z,vCut.y+.26*vCut.x,vCut.z-.42*vCut.x);
     float lines=grains(scuff*vec3(1450.,490.,58.));
     float mark=smoothstep(.245,.46,lines)*(1.-smoothstep(.001,.005,span));
     normal=normalize(normal+normalMatrix*vec3(.004,-.003,.007)*mark);
     diffuseColor.rgb*=1.-(vSuit.y>.55?.13:.24)*mark;
     if(vSuit.y>.55){
      float polish=smoothstep(.04,.45,grains(vCut*vec3(371.,134.,360.)));
      roughnessFactor-=.078*polish;
      diffuseColor.rgb*=1.-.056*polish;
     }
     // Isolated dust specks on the coating, much finer than the
     // accumulated regolith on boots and knees.
     float fleck=smoothstep(.32,.452,grains(876.*vCut))*(1.-smoothstep(.0007,.0029,span));
     normal=normalize(normal+fleck*normalMatrix*vec3(-.032,.008,.014));
    }`)
  sh.fragmentShader='uniform sampler2D pressMap,pressDepth; uniform float pressedReady;\n'+sh.fragmentShader
  wearShader(sh,clear)
  solarShader(sh)
  localLight(sh,m)
 }
 return m
}

// Bake the rigid link transforms only when a pose or LOD changes. A single
// opaque draw includes the gold film. Only clear polycarbonate needs blending.
export function suitMeshes(parts,raised=false){
 const root=new T.Group()
 for(const clear of [false,true]){
  const list=parts.filter(([k])=>(k==='glass')===clear)
  if(!list.length)continue
  const count=list.reduce((n,[,g])=>n+g.attributes.position.count,0)
  const geom=new T.BufferGeometry()
  for(const key of ['position','normal','color','surf','dust']){
   const size=key==='dust'?1:3
   geom.setAttribute(key,new T.BufferAttribute(new Float32Array(size*count),size))
  }
  // Keep deposited amount linear in grit. The fraction of the substrate
  // obscured by overlapping grains is what both lighting paths consume.
  geom.setAttribute('weather',new T.BufferAttribute(new Uint16Array(count),1,true))
  geom.setAttribute('clothUV',new T.BufferAttribute(new Uint16Array(2*count),2,true))
  const a=geom.attributes
  let first=0
  for(const [kind,g] of list){
   const end=first+g.attributes.position.count
   for(const k of ['position','normal','color'])a[k].array.set(g.attributes[k].array,first*3)
   if(g.attributes.clothUV)a.clothUV.array.set(g.attributes.clothUV.array,first*2)
   const [metal,rough,glow]=finish[kind]
   for(let i=first;i<end;i++){
    a.surf.setXYZ(i,g.userData.worn?.[i-first] ? .15 : metal,rough,glow)
    if(kind==='gold')a.color.setXYZ(i,1,.531,.115)
   }
   first=end
  }
  const mesh=new T.Mesh(geom,material(clear,raised))
  mesh.castShadow=!clear
  mesh.receiveShadow=true
  root.add(mesh)
 }
 return root
}
