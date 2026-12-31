// The moving assemblies retain their original charts, coating history,
// serials, and thermal tint. Apply the same rolled stock as the terrace
// hardware, in the tangent plane of each part, before dirt and wear.
import {stockBasis,rolledGrain,treatment} from './cinematic-metal.mjs'

export const cinematicHardware=g=>!!(g?.cinematic&&g.photoFinish&&!g.tourVR&&!g.headset&&g.level!=='vr')

export const hullHelpers=stockBasis+treatment
export const hullFinish=`
 {
  // Correctly charted surfaces keep their measured width and cut edges.
  // A rail whose edge falls inside a pixel still returns a narrow glint.
  bool neutral=white||deck||anod||blast||id==1.||id==3.;
  float bare=1.-coating;
  if(valid&&vSurf.z==0.&&printed==0.&&neutral&&shortSide>.08&&bare>0.){
   vec3 oldPaint=diffuseColor.rgb,oldN=normal;
   float oldRough=roughnessFactor,oldMetal=metalnessFactor;
   float alloy=smoothstep(.55,.82,vSurf.x);
   // This section of the original shaders works in view axes. The
   // installation's common finish expects world-space normals.
   mat3 back=mat3(viewMatrix);
   vec2 offset=vec2(23.28,6.09)*seed;
   lunarStockFinish(uv+offset,ux,uy,axisU*back,axisV*back,nonPerturbedNormal*back,
     vec4(uv,wh),true,float(white),alloy,0.,diffuseColor.rgb,roughnessFactor,metalnessFactor,normal);
   float width=smoothstep(.085,.36,shortSide);
   float reveal=bare*mix(.28,.72,width);
   // Retain the measured reflectance of thermal-control enamel. Bare
   // aluminium takes a much narrower lobe along the formed margin.
   float stockRough=mix(.36,.19,alloy)+.12*smoothstep(.015,.19,pixel);
   float polish=alloy*(.29+.30*width);
   roughnessFactor=mix(oldRough,mix(roughnessFactor,stockRough,polish),reveal);
   metalnessFactor=mix(oldMetal,metalnessFactor,reveal);
   diffuseColor.rgb=mix(oldPaint,min(vec3(.95),diffuseColor.rgb),white?.22*reveal:reveal);
   normal=normalize(mix(oldN,normal,reveal));
  }
  if(foil>.5&&vSurf.z==0.){
   // Pleats wider than the scanner's local patch survive at the
   // orbital camera distance. Let unresolved ridges broaden the lobe.
   vec3 wave=lunarMottle(uv*vec2(2.45,3.2)+seed)-.5;
   float resolved=1.-smoothstep(.067,.28,max(footprint.x,footprint.y));
   normal=normalize(normal+bare*resolved*.19*(axisU*wave.x+axisV*wave.y));
   roughnessFactor=clamp(roughnessFactor+bare*(.086*wave.z*resolved+.036-.072*resolved),.105,1.);
  }
 }
`

// Fired blocks have full ceramic microstructure in the normal path.
// The slow firing marks here remain visible across the base, anchored
// to its actual extrusion axis and buried under the existing dust layer.
export function firedStock(sh){
 sh.fragmentShader=stockBasis+rolledGrain+sh.fragmentShader.replace('float relief=stone*',`
   float firedVisible=1.-smoothstep(.05,.33,length(fwidth(coord)));
   if(stone>0.){
    vec3 burn=lunarMottle(coord*vec2(2.18,4.1)+.61*warp)-.5;
    float trace=firedVisible*burn.x;
    basePaint.rgb*=1.+stone*(.23*trace+.13*burn.z);
    basePaint.a=clamp(basePaint.a+stone*(.14*trace+.056*burn.y),.53,1.);
   }
   $&`)
}

// The launch vehicle has one material for the pad, stages and fairing.
// A local shell coordinate travels with each half at separation. Use
// explicit derivatives across the angular seam to keep filtering local.
export function launchStock(sh){
 sh.fragmentShader=stockBasis+rolledGrain+sh.fragmentShader.replace('#include <clearcoat_normal_fragment_begin>',`
  {
   vec2 p=vTank.xy;
   float radius=max(.001,length(p));
   vec2 radial=p/radius;
   vec2 around=vec2(-radial.y,radial.x);
   vec3 U=normalMatrix*vec3(around,0.);
   vec3 V=normalMatrix*vec3(0.,0.,1.);
   U*=inversesqrt(max(1.e-12,dot(U,U)));
   V*=inversesqrt(max(1.e-12,dot(V,V)));
   vec3 dx=dFdx(vTank),dy=dFdy(vTank);
   float barrel=float(abs(radius-2.5)<.018&&vTank.z>1.965&&vTank.z<52.59);
   float ogive=max(0.,vTank.z-63.)/7.5;
   float hood=float(abs(radius-2.6*(1.-ogive*ogive))<.018&&vTank.z>53.);
   // 16 strips meet the 16 attachment stations. Coordinates are in
   // metres along the laid sheet, independent of the stage's attitude.
   vec2 tube=vec2(radius*atan(p.y,p.x+.000001),vTank.z);
   vec2 footprint=max(vec2(.0001),abs(vec2(dot(around,dx.xy),dx.z))+abs(vec2(dot(around,dy.xy),dy.z)));
   vec2 pitch=vec2(radius*.392699082,hood>.5?2.18:2.);
   vec2 cell=(tube-vec2(0.,hood*54.28))/pitch;
   vec2 seam=(fract(cell+.5)-.5)*pitch;
   vec2 visible=1.-smoothstep(.2*pitch,.78*pitch,footprint);
   vec2 fold=lip(abs(seam),footprint,.018)*visible;
   float joint=max(fold.x,fold.y);
   vec3 sheet=lunarMottle(vec2(p.x+.59*p.y,vTank.z)*vec2(.73,.51))-.5;
   float fine=1.-smoothstep(.035,.23,max(footprint.x,footprint.y));
   vec3 slope=vec3(0.);
   if(barrel+hood>.5){
    float slopeX=dot(normal,V);
    vec3 up=V-slopeX*normal;
    vec2 rolled=lip(abs(seam),footprint,.068)*visible;
    vec2 offset=sign(seam)*(.18*rolled-.25*fold);
    // Wrap the lot index at the back seam. Physical panel joins
    // survive minification, the rolled lips broaden into the paint.
    vec3 lot=(batch(vec2(mod(floor(cell.x),16.),floor(cell.y)))-.5)*visible.x*visible.y;
    float rim=max(rolled.x,rolled.y);
    slope=(offset.x+.034*lot.x)*U+(offset.y+.026*lot.y)*up;
    diffuseColor.rgb*=1.+.066*sheet.r+.106*lot.r-.65*joint-.078*rim;
    roughnessFactor=clamp(roughnessFactor-.20*rim+.10*lot.g+.06*sheet.g,.16,.7);
    metalnessFactor=mix(metalnessFactor,.8,.51*rim);
   }
   // Ground, paved apron and access road use site coordinates. Keep
   // the white markings and the quay's exposed vertical edges clean.
   if(vTank.z>=-8.01&&vTank.z< -7.755&&vColor.r<.38&&abs(dot(normal,V))>.9){
    vec2 px=max(vec2(.001),abs(dx.xy)+abs(dy.xy));
    vec2 block=p/vec2(6.,4.);
    vec2 gap=abs(fract(block+.5)-.5)*vec2(6.,4.);
    vec2 grout=lip(gap,px,.042)*(1.-smoothstep(vec2(1.),vec2(3.),px));
    float field=float(vTank.z< -7.98);
    float stone=1.-smoothstep(.10,1.8,length(px));
    vec3 grit=lunarMottle(p*.18)+stone*(lunarMottle(p*1.43)-.5)-.5;
    float lot=batch(floor(block)).r-.5;
    float soot=exp(-.02*dot(p,p));
    float slab=.19*lot-.84*max(grout.x,grout.y)-.63*soot;
    float turf=.62*(lunarMottle(p*.057).x-.5)-.18;
    diffuseColor.rgb*=max(.07,1.+mix(slab,turf,field)+mix(.25,.48,field)*grit.r);
    slope=normalMatrix*vec3(grit.gb*.23,0.);
    metalnessFactor=0.;
    roughnessFactor=.84+.12*grit.b;
   }
   if(blanket>.5){
    // Copper-coloured insulation between the second-stage clamp rings.
    // Keep the colour of the lifting lugs and the orange safety paint.
    float wrap=float(vTank.z>=34.49&&vTank.z<=39.61)*barrel;
    vec2 q=vec2(vTank.x+.79*vTank.y,vTank.z);
    vec3 wrinkle=lunarMottle(q*vec2(2.79,3.71)+sheet.xy*1.43)-.5;
    slope+=fine*(.042+.42*wrap)*(U*wrinkle.x+V*wrinkle.y);
    metalnessFactor=mix(.68,.908,wrap);
    roughnessFactor=clamp(.264-.109*wrap+.11*wrinkle.z*fine+.087*(1.-fine),.113,.48);
    diffuseColor.rgb*=1.+wrap*(.17*sheet.r+.27*wrinkle.z*fine);
   }else if(alloy>.5){
    roughnessFactor=clamp(roughnessFactor-.086+.11*sheet.g,.18,.49);
    metalnessFactor=.906;
   }else if(vColor.r>.68&&vColor.g>.68&&vColor.b>.68){
    roughnessFactor=clamp(roughnessFactor-.119+.13*sheet.b,.31,.68);
    diffuseColor.rgb*=.96+.083*sheet.x;
   }
   normal=normalize(normal+slope-normal*dot(normal,slope));
  }
  $&`)
}

// Remote samples and the asteroid spacecraft use a compact uncharted
// program. Share the same finish IDs, keeping the glass and lamps intact.
export const compactStock=`
  {
   float film=float(code==4.||code==5.);
   float plate=float(code==1.||code==3.||code==15.);
   float w=1.-smoothstep(.034,.22,length(fwidth(partUV)));
   if(film+plate>0.){
    vec3 lot=lunarMottle(partUV*vec2(2.4,3.2))-.5;
    float gloss=film*.157+plate*.246;
    roughnessFactor=clamp(mix(roughnessFactor,gloss+.073*lot.b*w,exposed*(.44+.33*w)),.113,1.);
    metalnessFactor=mix(metalnessFactor,max(.915,metalnessFactor),exposed*(.73*film+.56*plate));
    diffuseColor.rgb*=1.+.17*lot.g*exposed;
   }
  }
`
export const compactHelpers=stockBasis+rolledGrain
