import * as T from 'three'
import {extendGrit,wearShader} from './suit-wear.mjs'
import {solarShader} from './shadows.mjs'
import {wearerReceiver} from './wearer-shadow.mjs'
import {rayDeclarations} from './ray-light.mjs'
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
 enamel:[0,.406,0],porcelain:[0,.274,0],lining:[0,.795,0],band:[.74,.257,0],alloy:[.72,.338,0],
 stud:[.84,.194,0],clasp:[.64,.362,0],armature:[.75,.228,0],foil:[.85,.136,0],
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
function material(clear,raised,optical,film){
 const m=new T.MeshStandardMaterial({vertexColors:true,transparent:clear,
  opacity:clear?.09:1,depthWrite:!clear||film,roughness:clear?.084:1})
 m.defines.SUIT_CONTACT_SHADOW=1
 if(raised)m.defines.EVA_WRIST=1
 m.userData.hardware=true
 if(film)m.defines.EVA_FILM=1
 m.userData.optical=optical
 m.customProgramCacheKey=()=>'suit82'+(optical.enclosure?.key||'')+(m.userData.liningOffset?'inside':'')
 m.onBeforeCompile=sh=>{
  Object.assign(sh.uniforms,{suitMirror:optical.self,siteMirror:optical.base,siteRelief:optical.relief,siteEye:optical.origin})
  Object.assign(sh.uniforms,maps)
  if(optical.enclosure)Object.assign(sh.uniforms,optical.enclosure.uniforms)
  const vary='varying vec4 vSuit; varying vec3 vCut; varying vec2 vFold;\n'
  sh.vertexShader=vary+'attribute vec3 surf; attribute float weather; attribute vec2 clothUV;\n'+sh.vertexShader
   .replace('#include <begin_vertex>','$&\nvSuit=vec4(surf,weather);vCut=position;vFold=clothUV;')
  // Integrate the dry yarn's visible fraction before interpolation.
  // Loose grit sitting on top still receives the full incident beam.
  if(!clear)sh.vertexShader='attribute float clothLight;\n'+sh.vertexShader
   .replace('#include <color_vertex>','$&\nvColor.rgb*=clothLight;')
  if(m.userData.liningOffset){
   sh.uniforms.liningOffset=m.userData.liningOffset
   sh.uniforms.liningCowl=m.userData.liningCowl
   sh.vertexShader='attribute vec2 lining; uniform vec3 liningOffset,liningCowl;\n'+sh.vertexShader
    .replace('#include <skinning_vertex>','$&\ntransformed+=liningOffset*lining.x+liningCowl*lining.y;')
  }
  const laminate=clear&&film
  sh.fragmentShader=vary+sediment+optics+(optical.enclosure?.declarations||'')+'uniform mat3 normalMatrix;\n'+(laminate?'float coverage;\n'+sh.fragmentShader:lunar(sh.fragmentShader,true,'coverage'))
   .replace('#include <color_fragment>',`$&
    coverage=vSuit.w;
    // Break up the edge of a deposit in garment coordinates. Resolve
    // the fine grains only close up, keeping the mean ray coverage.
    float span=length(fwidth(vCut));
    #if !defined(EVA_FILM) || defined(OPAQUE)
    if(coverage>0. && span<.015){
     // Clumps 12–45 mm across, with broken edges at 1–3 mm. Allow
     // elongated splash marks to show through on the trailing calf.
     float uneven=(1.23*grains(vCut*vec3(51.,43.,23.))+.82*grains(82.*vCut))
      *(1.-smoothstep(.004,.015,span));
     uneven+=(.73*grains(365.*vCut)+.55*grains(853.*vCut))*(1.-smoothstep(.001,.004,span));
     coverage=suitDeposit(coverage,uneven);
    }
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.1375,.1345,.1295),coverage);
    #endif`)
   .replace('#include <aomap_fragment>',`$&
    float grazing=1.-saturate(dot(normal,normalize(vViewPosition)));
    // The hemisphere and the ray pass can both overestimate the
    // return near a bright neighbour. Bound it by sunlit ground
    // irradiance and the fraction seen by the receiver. Preserve
    // earthshine and lights in darkness.
    #if NUM_DIR_LIGHTS > 0
     vec3 toSun=directionalLights[0].direction;
     float beam=directionalLights[0].color.g;
    #endif
    #if !defined(EVA_FILM) || defined(OPAQUE)
    #if NUM_DIR_LIGHTS > 0
     float elevation=max(0.,inverseTransformDirection(toSun,viewMatrix).z);
     float openGround=.5-.5*inverseTransformDirection(normal,viewMatrix).z;
     float soilFlux=.1345*(.12+elevation)*(.32+openGround);
     // The helmet and neck dam only see the ground past the shoulder
     // yoke. Account for the missing part of the lower hemisphere.
     if(abs(vSuit.y-.299)<.001||abs(vSuit.y-.406)<.001||abs(vSuit.y-.91)<.001)soilFlux*=.82;
     float limit=max(.00001,beam*soilFlux*luminance(diffuseColor.rgb)*RECIPROCAL_PI);
     #ifndef TOUR_IRRADIANCE
     float excess=luminance(reflectedLight.indirectDiffuse)/limit;
     reflectedLight.indirectDiffuse*=mix(1.,inversesqrt(1.+excess*excess),smoothstep(0.,1.,beam));
     #endif
     #if defined(EVA_WRIST) && !defined(TOUR_IRRADIANCE)
      // In the helmet view, account for the diffuse return from the
      // white jacket on nearby fabric, the cuff and seal.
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
    #if defined(OPAQUE) && !defined(EVA_WRIST)
    if(abs(vSuit.y-.78)<.001){
     // Distances in mm, in the plane of the eye sockets. The skin
     // relief is modelled. Only the fine creases and hairs live here.
     vec3 p=vCut*1000.;
     float u=abs(p.x),z=p.z;
     float arch=clamp((u-30.)/25.,-1.,1.);
     float ridge=17.2-4.*arch*arch-1.9*arch+.018*p.x;
     float brow=exp(-pow2((z-ridge+.98*pore)/3.5))*(1.-smoothstep(.56,1.,abs(arch)));
     float fold=exp(-pow2((u-17.+.42*(z+31.)+pore)/3.9)-pow2((z+41.)/12.));
     float lid=exp(-pow2((z+9.7-.015*pow2(u-31.)+.54*pore)/2.2)-pow2((u-31.)/14.));
     float socket=exp(-pow2((u-31.)/17.)-pow2((z-2.)/8.7));
     float skinTone=(1.-brow*(.73+.25*pore))*(1.-.16*fold-.19*lid);
     skinTone*=(1.-.35*socket)*(1.+.18*pore+.14*grains(.091*p));
     // Light diffusing across the alar crease softens the sharp
     // cast shadow of the tip without filling the nostrils.
     float alar=exp(-pow2((u-13.)/9.)-pow2((z+33.)/7.));
     reflectedLight.indirectDiffuse*=1.+1.6*alar;
     reflectedLight.directDiffuse*=skinTone;
     reflectedLight.indirectDiffuse*=skinTone;
     reflectedLight.directSpecular*=.19*skinTone;
     reflectedLight.indirectSpecular*=.07;
     #if NUM_DIR_LIGHTS > 0
      // The curved wet surface of the cornea returns a pin of sun
      // inside the lid opening. Integrate it over the pixel footprint.
      vec3 halfEye=normalize(normalize(vViewPosition)+toSun)*normalMatrix;
      vec2 cornea=vec2(p.x-sign(p.x)*31.,z-.86)-vec2(7.6,5.2)*halfEye.xz;
      float size=.072+min(2.,120000.*span*span);
      reflectedLight.directSpecular+=coatSun*(.017*exp(-dot(cornea,cornea)/size)/size);
     #endif
     #if defined(EVA_FILM) && NUM_DIR_LIGHTS > 0
      // The brow of the hood rolls down towards the temples. Only
      // the exposed side of the face sees much of the filtered sun.
      float opening=1.-smoothstep(24.,45.,z+.0015*u*u);
      opening*=1.-smoothstep(37.,65.,u);
      opening*=1.-smoothstep(.58,1.,grazing);
      float side=(toSun*normalMatrix).x;
      float frontal=1.-smoothstep(.28,.67,abs(side));
      float key=smoothstep(-22.,-4.,side*p.x+3.*frontal);
      vec3 filterLight=vec3(.51,.56,.42)*opening*(.011+.989*key)*(1.03+.53*frontal);
      reflectedLight.directDiffuse*=filterLight;
      reflectedLight.indirectDiffuse*=filterLight*.47;
      reflectedLight.directSpecular*=filterLight;
      reflectedLight.indirectSpecular*=.004;
     #else
      reflectedLight.directDiffuse*=.24;
      reflectedLight.indirectDiffuse*=.47;
     #endif
    }
    #endif
    #if NUM_DIR_LIGHTS > 0 && !defined(EVA_WRIST)
     if(abs(vSuit.y-.406)<.001||abs(vSuit.y-.274)<.001){
      // Project the visible fraction of the ground onto the shell. The
      // pack rises behind the nape and the shoulder cuts off low rays.
      float pack=smoothstep(.15,.29,-vCut.y);
      float shoulder=smoothstep(.111,.169,abs(vCut.x));
      float mask=1.-(.49*pack+.21*shoulder)*(1.-smoothstep(-.11,.12,vCut.z));
      // Above the hinge, a fraction of the white yoke is visible
      // beyond the dark collar, especially on the side panels.
      float yoke=.192*shoulder*smoothstep(-.01,.086,vCut.z);
      float visible=.046+openGround*(.446*mask+yoke);
      vec3 ground=diffuseColor.rgb*beam*RECIPROCAL_PI*(.12+elevation)*visible;
      float daylight=smoothstep(0.,1.,beam);
      reflectedLight.indirectDiffuse=mix(reflectedLight.indirectDiffuse,ground,.87*daylight);
      float coatBeam=0.;
      if(vSuit.y>.35){
       // Broad sheen over the GGX core. Both are attenuated by the
       // direct lighting pass, also in shadow and under the visor arm.
       vec3 halfWay=normalize(normalize(vViewPosition)+toSun);
       float wide=exp(-5.8*(1.-saturate(dot(normal,halfWay))));
       float scatter=wide*(1.-.48*wide);
       ${clear?'':`// Ground return stays soft under the grey film. A headrest
       // scuff scatters the broad lobe as well as the specular core.
       scatter=mix(scatter,.12,seatRub)*(1.+.33*hairGloss);
       reflectedLight.directDiffuse*=1.-coverAsh;
       // A thin dielectric above the diffuse paint. Only the solar
       // lobe is sharp. Keep the indirect return of the primer soft.
       if(coat>0.){
        // The finish levels some of the orange peel in the base.
        vec3 top=normalize(mix(nonPerturbedNormal,normal,.48));
        float nh=saturate(dot(top,halfWay));
        float nl=saturate(dot(normal,toSun));
        float f=F_Schlick(.04,1.,saturate(dot(toSun,halfWay)));
        float alpha=pow2(.129+.043*(1.-coat));
        // The smooth fraction resolves the solar disc. Its angular
        // radius in half-vector space is half the apparent solar radius.
        // Filter that footprint and split the same Fresnel return.
        float disk=pow2(.00233)+pow2(.0032)+pow2(.66*geometryRoughness);
        float core=exp(-2.*(1.-nh)/disk)*RECIPROCAL_PI/disk;
        float density=mix(D_GGX(alpha,nh),core,.34*coat);
        if(rolled>0.){
         // Across a rolled edge the normal turns through a range of
         // angles inside one pixel. Its tangent stays well defined.
         vec3 axis=normalMatrix*(vCut.y<-.094?vec3(0.,.1525,1.):vec3(0.,-.65,.76));
         vec3 tangent=cross(normal,axis);
         float slope=pow2(dot(halfWay,tangent))/max(.001,dot(tangent,tangent));
         density=mix(density,53.*exp(-120.*slope-6.*(1.-nh)),rolled);
        }
        reflectedLight.directDiffuse*=1.-coat*f;
        reflectedLight.directSpecular*=1.-.84*coat;
        coatBeam=coat*nl*f*density*V_GGX_SmithCorrelated(alpha,nl,1.-grazing);
       }`}
       reflectedLight.directDiffuse*=mix(.94,.73+1.94*scatter,daylight);
       reflectedLight.indirectSpecular*=.028;
      }else{
       reflectedLight.indirectSpecular*=.36;
      }
      reflectedLight.directSpecular*=.8;
      ${clear?'':'reflectedLight.directSpecular+=coatSun*coatBeam;'}
     }
     ${clear?'':`if(abs(vSuit.y-.68)<.001&&vRub.x<-.99){
      // A recessed bead sees only a sliver of sun. Suppress isolated
      // bright shadow samples on the inside edge of its groove.
      vec3 p=vCut-vec3(0.,-.094,.007);
      float c=max(0.,(vCut.y+.109)/.175);
      float aboveSeat=vCut.z+.084+.024*c+.031*c*c;
      float groove=smoothstep(.143,.169,length(p))*smoothstep(-.008,.008,aboveSeat)
       *smoothstep(.0,.04,p.y);
      reflectedLight.directDiffuse*=1.-.72*groove;
      reflectedLight.directSpecular*=1.-.95*groove;
      reflectedLight.indirectSpecular*=1.-.89*groove;
     }`}
     if(abs(vSuit.y-.795)<.001){
      // The return and the pad behind the clear dome share a flocked
      // lining. Suppress the sharp specular seam at their junction.
      reflectedLight.directDiffuse*=.026;
      reflectedLight.directSpecular*=.004;
      reflectedLight.indirectSpecular*=.03;
     }
     if(vSuit.x>.6&&vSuit.x<.94&&abs(vSuit.y-.31)>.002){
      // On the turned shoulders the bright soil and black sky are
      // separated by a soft band, broader on the satin aluminium.
      vec3 r=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
      float land=1.-smoothstep(-vSuit.y,vSuit.y,r.z);
      float returnFlux=(.002+.041*land+.011*openGround)*(.4+elevation);
      reflectedLight.indirectSpecular=mix(reflectedLight.indirectSpecular,
       diffuseColor.rgb*beam*returnFlux,smoothstep(0.,1.,beam)*.73);
      reflectedLight.directDiffuse*=.7;
     }
    #endif
    #endif
    // The wearer looks out from inside the shell. Its mirror charts
    // are not receivers in the inside colour pass.
    #if NUM_DIR_LIGHTS > 0 && !(defined(OPAQUE) && defined(EVA_FILM)) && !(defined(EVA_WRIST) && defined(TOUR_IRRADIANCE))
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
      #ifdef EVA_FILM
       // The crown of the outer foil pitches the distant reflection
       // upwards relative to the near-field probe under the chin.
       skyline-=.154;
      #endif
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
      if(vSuit.x>.95){
       vec4 suit=probeGarment(suitMirror,normalize(local*vec3(.89,1.,1.)));
       float body=suit.a;
       found=mix(found,.069*illuminated(suit,lamp*normalMatrix),body);
       float film=grains(97.*vCut)+.4*grains(302.*vCut);
       vec3 tint=mix(vec3(.702,.407,.064),vec3(.46,.193,.025),smoothstep(.09,.64,rim));
       vec3 plate=found*sun*tint*(1.+.13*film);
       float traced=0.;
       #if defined(PHOTO_RAYS) && defined(OPAQUE)
        if(rayTile.w>0.&&rayMode.x>0.)traced=1.;
       #endif
       vec3 optical=reflectedLight.indirectSpecular;
       // The ray and the probe describe the same solid angle.
       // Prefer the full-resolution probe for the near field.
       vec3 glassFilter=mix(vec3(.72,.56,.37),vec3(1.),rim);
       float weight=traced*mix(.45,.12,body)*below;
       vec3 solarImage=mix(plate,optical*glassFilter,weight);
       // The head pitches about the suit's X axis. Recover that rotation
       // from the smooth foil normal and its local ellipsoid gradient.
       vec3 origin=vCut-vec3(0.,-.094,.007);
       vec2 n=normalize((nonPerturbedNormal*normalMatrix).yz);
       vec2 h=normalize(origin.yz/vec2(.198*.198,.193*.193));
       vec2 turnBack=vec2(dot(n,h),n.x*h.y-n.y*h.x);
       vec3 view=normalize(vViewPosition)*normalMatrix;
       view.yz=mat2(turnBack,vec2(-turnBack.y,turnBack.x))*view.yz;
       // Optical depth at the clear pressure vessel. A grazing ray
       // through the two walls picks up a narrow green return. Compute
       // it behind the moving foil so both rims have separate parallax.
       vec3 invRadius=1./vec3(.127,.175,.165);
       vec3 o=origin*invRadius,d=normalize(view*invRadius);
       vec3 foot=o-d*max(0.,dot(o,d));
       float edge=dot(foot,foot)-1.;
       // The rebate obscures the return towards the temples. Its
       // illuminated part widens as the tangent approaches the brow.
       float height=smoothstep(-.034,.092,foot.z*.165);
       float facing=saturate(dot(normal,toSun));
       float arc=(1.-smoothstep(.002,.034+.154*height,abs(edge)))*
        smoothstep(-.029,.045,foot.z*.165+.023*film)*(.07+.93*facing);
       #ifdef EVA_FILM
       // Behind the foil the depth buffer already contains the lit
       // face and hood for this eye. The pressure wall precedes this
       // layer in the transparent batch. Both follow the eye in XR.
       float lower=smoothstep(-.008,.061,-vCut.z);
       float mirror=mix(.00016,mix(.363,.66,lower),below);
       mirror=mix(mirror,1.,max(smoothstep(.06,.48,rim),body));
       vec3 pane=solarImage*mirror+sun*arc*vec3(.00046,.00114,.0008);
       float transmission=mix(.12,.06,smoothstep(.03,.46,rim));
       // Switch at the reflected skyline, including the wearer's hands.
       transmission*=1.-.59*max(below,body);
       // Seen sideways, a line of sight past the head can cross the
       // foil again. Absorb that background at the second wall.
       vec3 q=origin/vec3(.173,.198,.193),v=view/vec3(.173,.198,.193);
       vec3 exitPoint=q-2.*dot(q,v)/dot(v,v)*v;
       float second=smoothstep(-.12,.06,exitPoint.y-1.18*abs(exitPoint.z));
       transmission*=mix(1.,.012,second*smoothstep(-.93,-.61,edge));
       diffuseColor.a=1.-transmission*(1.-smoothstep(-.42,-.1,edge))*(1.-smoothstep(.28,.68,grazing));
       #else
       vec3 inside=vec3(.00044,.00104,.00079)*(.54+.37*film+1.72*arc);
       // Low-frequency relief of the hood opening, cheek and eye
       // sockets. Project into the helmet, at the depth of the face.
       o=(vCut+vec3(0.,.066,.022))/vec3(.074,.078,.112);
       d=normalize(view/vec3(.074,.078,.112));
       foot=o-d*max(0.,dot(o,d));
       float chord=1.-dot(foot,foot);
       vec3 cheek=foot+d*sqrt(max(0.,chord));
       vec2 socket=(cheek.xz-vec2(sign(cheek.x)*.41,.27))*vec2(3.6,8.);
       float brow=cheek.z+.45*cheek.x*cheek.x;
       float face=smoothstep(.02,.45,chord)*smoothstep(.19,.96,cheek.y)
        *(1.-smoothstep(.43,.84,brow))*(1.-.96*exp(-dot(socket,socket)));
       float bridge=exp(-33.*cheek.x*cheek.x-22.*pow2(cheek.z-.22));
       float cheekbone=exp(-12.*pow2(abs(cheek.x)-.48)-24.*pow2(cheek.z-.08));
       inside+=vec3(.0043,.00417,.00229)*face*(.4+.41*bridge+.63*cheekbone+.29*film);
       float lower=smoothstep(-.022,.071,-vCut.z);
       float mirror=mix(.014+.26*below,.76,lower);
       mirror=mix(mirror,1.,max(smoothstep(.06,.48,rim),body));
       vec3 pane=solarImage*mirror+sun*inside*(1.-mirror);
       #endif
       // At tangency the light travels along the laminate. A thin
       // glint catches the outer wall of the 2.8 mm section.
       float eyeCos=1.-grazing;
       float rimPath=smoothstep(.38,.79,grazing);
       pane*=mix(vec3(1.),vec3(.021,.015,.008),rimPath);
       // Tangents that miss the pressure vessel transmit the site behind
       // the wearer, through both walls of the gold laminate.
       if(eyeCos<.34&&edge>.02){
        vec3 through=inverseTransformDirection(-normalize(vViewPosition),viewMatrix);
        vec4 farSide=probeGarment(siteMirror,through);
        float backLight=mix(.02*(1.-smoothstep(-.04,.04,through.z)),
         .14*illuminated(farSide,day),farSide.a);
        float wallPath=1.-smoothstep(.13,.34,eyeCos);
        pane+=sun*vec3(.025,.016,.004)*wallPath*backLight*smoothstep(.02,.16,edge);
       }
       float bevel=1.-smoothstep(.04,.125,eyeCos);
       pane+=sun*vec3(.103,.071,.021)*bevel*(.045+.955*below);
       // The raster environment approximates an open hemisphere. At
       // night only the weak return from earthlit soil reaches the foil.
       #ifndef PHOTO_RAYS
        optical*=.016;
       #endif
       reflectedLight.indirectSpecular=mix(optical,pane,smoothstep(0.,1.,sun));
       // Fine flares inherit the actual solar visibility from GGX.
       vec3 delta=ray-lamp;
       float core=exp(-48.*dot(delta,delta));
       float streak=exp(-3500.*pow2(delta.y+.17*delta.x))+exp(-6200.*pow2(delta.x-.17*delta.y));
       streak*=exp(-6.*dot(delta,delta));
       reflectedLight.directSpecular*=vec3(.3+1.6*core+.23*film+1.95*streak)+vec3(0.,.64,3.5)*core;
       ${optical.enclosure?.reflection||''}
       #ifdef EVA_FILM
        reflectedLight.directDiffuse=vec3(0.);
        reflectedLight.indirectDiffuse=vec3(0.);
        reflectedLight.indirectSpecular/=diffuseColor.a;
        reflectedLight.directSpecular/=diffuseColor.a;
       #endif
      }
      #ifndef EVA_FILM
      else{
       float glint=dot(reflectedLight.directSpecular,vec3(.333));
       diffuseColor.a=min(.95,.37+.82*rim+.65*glint/(glint+420.));
       // The ray atlas describes the opaque surface *behind* the dome.
       // Clear polymer has almost no diffuse lobe to carry that shadow.
       reflectedLight.directDiffuse*=.00012;
       reflectedLight.indirectDiffuse*=.008;
       reflectedLight.directSpecular*=smoothstep(.93,1.,dot(ray,lamp))/diffuseColor.a;
       // With the sunshade stowed the clear bubble has a different
       // centre of curvature. The chin probe belongs to the gold film.
       float coating=.035+.965*pow(grazing,5.);
       reflectedLight.indirectSpecular=vec3(.92,.97,1.)*found*sun*coating/diffuseColor.a;
      }
      #endif
     }
    #endif`)
   .replace('#include <roughnessmap_fragment>','$&\nroughnessFactor=mix(vSuit.y,1.,coverage);')
   .replace('#include <metalnessmap_fragment>','$&\nmetalnessFactor=vSuit.x*(1.-coverage);')
   .replace('#include <emissivemap_fragment>','$&\ntotalEmissiveRadiance+=vColor.rgb*vSuit.z;')
   .replace('#include <normal_fragment_maps>',`$&
    #if !defined(EVA_FILM) || defined(OPAQUE)
    // Twill in local metres. Fade out before the weave aliases. The large
    // folds, gussets and hems are actual geometry, even in the shadows.
    float facingLight=1.,valley=0.;
    #if defined(OPAQUE) && !defined(EVA_WRIST)
     float pore=0.;
     if(abs(vSuit.y-.78)<.001){
      pore=(grains(380.*vCut)+.53*grains(890.*vCut))*(1.-smoothstep(.001,.004,span));
      roughnessFactor+=.135*pore;
     }
    #endif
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
    }else if(vFold.x>0.&&abs(vSuit.y-.406)>.001&&pressedReady>.5&&span<.018){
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
    }
    #elif NUM_DIR_LIGHTS > 0
    // Seen through the deployed foil the clear wall contributes only
    // a faint rim. Resolve the detailed reflections on the foil once.
    if(vSuit.x<.95){
     vec3 eye=normalize(vViewPosition);
     float rim=pow2(1.-saturate(dot(eye,normal)));
     float a=.055+.82*rim;
     vec3 r=inverseTransformDirection(reflect(-eye,normal),viewMatrix);
     float bounce=mix(.004,.026,smoothstep(-.065,.04,-r.z));
     vec3 wall=vec3(.52,.76,.61)*bounce*directionalLights[0].color.g*(.0003+.024*rim);
     gl_FragColor=vec4(wall/a,a);
     #include <tonemapping_fragment>
     #include <colorspace_fragment>
     return;
    }
    #endif`)
  sh.fragmentShader='uniform sampler2D pressMap,pressDepth; uniform float pressedReady;\n'+sh.fragmentShader
  wearShader(sh,clear&&!film,laminate)
  solarShader(sh)
  if(raised)wearerReceiver(sh,true)
  if(laminate){
   // At full daylight the foil replaces the entire environment term
   // with the two probes. Skip the redundant cube-map lookup in both eyes.
   sh.fragmentShader=sh.fragmentShader
    .replace('#include <lights_fragment_maps>',`
     #if NUM_DIR_LIGHTS > 0
      if(directionalLights[0].color.g<1.)
     #endif
     {
      $&
     }`)
   // The foil has no opaque ray receiver. Estimate direct sun once
   // across the helmet's projected disc in each eye. A per-pixel test
   // cuts the shape of the ear pad into the glint. Reject distant
   // receivers visible through gaps, especially in the shade of a pod.
   sh.uniforms.visorPivot=optical.pivot
   const sun='varying float vFoilSun;\n'
   sh.vertexShader=rayDeclarations+sun+'uniform vec3 visorPivot;\n'+sh.vertexShader
    .replace('#include <project_vertex>',`$&
     vFoilSun=1.;
     if(rayTile.w>0.&&rayMode.y>0.&&surf.x>.95){
      vec4 centre=modelViewMatrix*vec4(visorPivot,1.);
      vec4 clip=projectionMatrix*centre;
      vec2 size=rayTile.xy/rayScale;
      vec2 p=(.5+.5*clip.xy/clip.w)*size;
      float pixels=.5*projectionMatrix[1][1]*size.y/clip.w;
      vec2 offset=vec2(pixels,0.);
      float lit=0.;
      for(int i=0;i<24;i++){
       vec2 uv=p+offset*(i<8?.06:i<16?.126:.163);
       if(all(greaterThanEqual(uv,vec2(0.)))&&all(lessThan(uv,size))){
        float depth=texelFetch(rayAtlas,ivec2(uv*rayScale),0).g;
        if(depth>0.&&abs(depth-length(centre.xyz))<.24)
         lit+=texelFetch(rayAtlas,ivec2(uv),0).r;
        if(lit>=2.)break;
       }
       offset=mat2(.733,.680,-.680,.733)*offset;
      }
      vFoilSun=smoothstep(.3,2.,lit);
     }`)
   sh.fragmentShader=sun+sh.fragmentShader
    .replace('directLight.color*=texelFetch(rayAtlas,ivec2(gl_FragCoord.xy),0).r;',
     'directLight.color*=vFoilSun;')
    // Restrict only the Sun's broad GGX tail. Other lamps must still
    // glint on the foil at night, even far from the solar direction.
    .replace('getDirectionalLightInfo( directionalLight, directLight );',`$&
     #if UNROLLED_LOOP_INDEX == 0
      float lobe=dot(reflect(-normalize(vViewPosition),normal),directLight.direction);
      directLight.color*=smoothstep(.82,.99,lobe);
     #endif`)
    .replace('if(receiveShadow)directLight.color*=solarVisibility();',
     'if(receiveShadow&&lobe>.82)directLight.color*=solarVisibility();')
   return
  }
  // Sample the sun *after* visibility, including the per-eye ray atlas.
  if(!clear&&!raised)sh.fragmentShader=sh.fragmentShader
   .replace('IncidentLight directLight;','vec3 coatSun=vec3(0.); $&')
   .replace(/getDirectionalLightInfo\([\s\S]*?RE_Direct\( directLight,[^;]+;/,`$&
    #if UNROLLED_LOOP_INDEX == 0
     coatSun=directLight.color;
    #endif`)
  // On the chin the 11 mm rail can fall between the blocker probes.
  // Always integrate the existing contact footprint on this receiver.
  if(!clear&&!raised)sh.fragmentShader=sh.fragmentShader.replace('if(d<=.004)return 1.;',
   'if(d<=.004 && !(abs(vSuit.y-.406)<.001 && vCut.z<.01))return 1.;')
  localLight(sh,m)
 }
 return m
}

// Keep the monitor's shader when returning from an excursion in XR.
export function walkingMaterial(screen){
 const m=material(false,true,screen.userData.optical,false)
 m.userData.liningOffset=screen.userData.liningOffset
 m.userData.liningCowl=screen.userData.liningCowl
 m.userData.room='rider'
 // Both eyes see the same yoke and chin. The two discs integrate the
 // existing triangles in suit axes (logs/p6/body-return.mjs). Their flux
 // vectors sum normal * area * diffuse reflectance * ground view factor.
 // Use the surveyed downward irradiance. The top of the controls sees
 // these surfaces even when it sees no lunar soil directly.
 const head=m.userData.head={value:new T.Vector3()},cloth=m.onBeforeCompile
 m.onBeforeCompile=(sh,r)=>{
  cloth(sh,r)
  sh.uniforms.suitEye=head
  sh.fragmentShader=`
   uniform vec3 suitEye;
   float suitReturn(vec3 d,vec3 n,vec3 flux,float area){
    float r2=dot(d,d);
    return max(0.,dot(n,d))*max(0.,-dot(flux,d))/(max(r2,1.e-6)*(area+3.14159265*r2));
   }
  `+sh.fragmentShader.replace('#include <lights_fragment_end>',`
   if(!inLock&&openGround>0.){
    vec3 eye=(vViewPosition+mat3(viewMatrix)*(suitEye-cameraPosition))*normalMatrix;
    vec3 n=geometryNormal*normalMatrix;
    float f=suitReturn(eye+vec3(-.001,-.007,-.245),n,vec3(-.00027,.01994,-.00306),.06395)
           +suitReturn(eye+vec3(.002,-.022,-.109),n,vec3(.00015,.00684,-.00316),.09774);
    vec3 down=vec3(0.,0.,-1.);
    irradiance+=f*incident(suitEye,down,down,1.).rgb;
   }
   $&`)
 }
 return m
}

// Share the reflection probes with both draws, including seated crew.
// Draw the clear bubble first, then the deployed foil in the same batch.
export function suitMeshes(parts,raised=false){
 const root=new T.Group()
 const film=parts.some(([,g])=>g.userData.film)
 const optical={self:{value:null},base:{value:null},relief:{value:null},origin:{value:new T.Vector3()}}
 if(film)optical.pivot={value:new T.Vector3(0,-.094,.007)}
 for(const clear of [false,true]){
  const list=parts.filter(([k,g])=>(k==='glass'||!!g.userData.film)===clear)
  if(!list.length)continue
  if(clear&&film)list.sort(([a],[b])=>Number(a==='gold')-Number(b==='gold'))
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
  if(!clear)geom.setAttribute('clothLight',new T.BufferAttribute(new Float32Array(count).fill(1),1))
  const a=geom.attributes
  let first=0
  for(const [kind,g] of list){
   if(g.userData.film)Object.assign(geom.userData,{film:true,firstGold:first})
   const end=first+g.attributes.position.count
   for(const k of ['position','normal','color'])a[k].array.set(g.attributes[k].array,first*3)
   if(g.attributes.clothUV)a.clothUV.array.set(g.attributes.clothUV.array,first*2)
   if(g.userData.clothLight)a.clothLight.array.set(g.userData.clothLight,first)
   const [metal,rough,glow]=finish[kind==='shell'&&!raised?'enamel':kind]
   for(let i=first;i<end;i++){
    a.surf.setXYZ(i,g.userData.worn?.[i-first] ? .15 : metal,rough,glow)
    if(kind==='gold')a.color.setXYZ(i,1,.531,.115)
   }
   first=end
  }
  const mesh=new T.Mesh(geom,material(clear,raised,optical,film))
  mesh.castShadow=!clear
  mesh.receiveShadow=true
  root.add(mesh)
 }
 return root
}
