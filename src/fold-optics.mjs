// Filtering a distribution of slopes, not the encoded normal, keeps the
// unresolved part of the lobe on distant metal. Slopes are dimensionless.
export function slopeVariance(a,b,m,scale){
 return scale*scale*Math.max(0,m-a*a-b*b)
}
export function filmTransmission(cosine){
 const path=2/Math.sqrt(.48+.52*cosine*cosine)
 return [.092,.285,.49].map(k=>Math.exp(-k*path))
}

const form=charted=>`
 bool jacket=foil>.5;
 bool sheet=id==6.||id==1.;
 float skin=1.-coating;
 float trapped=0.,ridgeLight=0.;
 vec3 filmTint=vec3(1.);
 vec2 clothUV=${charted?'uv':'vUv*.32'};
 bool spiral=${charted?'loop&&wh.x<.98':'false'};
 float layer=jacket?(spiral?5.:4.):cloth>.5?6.:7.;
 float repeatWidth=jacket?(spiral?.33:.87):cloth>.5?1.17:1.48;
 vec2 pitchFold=vec2(1./repeatWidth);
 ${charted?`if(loop&&wh.x>.0001)pitchFold.x=max(1.,floor(wh.x/repeatWidth+.5))/wh.x;
 vec2 repeatUV=clothUV*pitchFold+vec2(seed,fract(19.*seed));
 vec2 dp=ux*pitchFold,dq=uy*pitchFold;`:`vec2 repeatUV=clothUV*pitchFold;
 vec2 dp=dFdx(repeatUV),dq=dFdy(repeatUV);`}
 if(jacket||cloth>.5||sheet){
  vec4 folded=textureSize(uFinish,0).z>=8?textureGrad(uFinish,vec3(repeatUV,layer),dp,dq):vec4(.502,.502,0.,.5);
  vec2 mean=(255.*folded.rg-128.)/127.;
  float scaleFold=jacket?(spiral?.95:.92):cloth>.5?.48:.102;
  float lost=scaleFold*scaleFold*max(0.,folded.b-dot(mean,mean));
  vec2 crease=mean*scaleFold;
  float level=folded.a-.5;
  float tight=1.;
  if(jacket){
   ${charted?`
   float hemDistance=valid?(loop?endDist.y:min(endDist.x,endDist.y)):1.;
   float strap=1.-smoothstep(.015,.028,hemDistance);
   if(spiral){
    float lap=abs(fract(uv.y/.147+.046*uv.x)-.5)*.147;
    strap=max(strap,lineArea(lap,.013,footprint.y));
    localSlope.y+=.21*lineArea(lap-.007,.0025,footprint.y);
   }
   tight-=.74*strap;`:''}
   // Project the reflected direction into the sheet. An opposing
   // facet, one small fold away, can intercept a low outgoing ray.
   vec3 gaze=normalize(vViewPosition);
   vec2 tangentView=${charted?'vec2(dot(gaze,axisU),dot(gaze,axisV))':'vec2(dot(gaze,tbn[0]),dot(gaze,tbn[1]))'};
   vec3 v=vec3(tangentView,dot(normal,gaze));
   vec3 f=normalize(vec3(tight*crease,1.));
   float nv=saturate(dot(v,f));
   vec2 r=2.*nv*f.xy-v.xy;
   vec2 heading=r*inversesqrt(.008+dot(r,r));
   vec2 dst=repeatUV+.024*heading;
   vec2 other=(255.*textureGrad(uFinish,vec3(dst,layer),dp,dq).rg-128.)*(scaleFold/127.);
   float facingWall=dot(crease-other,heading);
   float path=2.*inversesqrt(.48+.52*nv*nv);
   filmTint=mix(vec3(.87,.865,.845),exp(-path*vec3(.092,.285,.49)),gold);
   trapped=tight*smoothstep(-.08,.72,facingWall+.40*length(crease)-.11*nv);
   ridgeLight=smoothstep(.06,.31,length(crease))*smoothstep(-.23,.09,level);
   diffuseColor.rgb=mix(diffuseColor.rgb,.86*filmTint*mix(vec3(1.),.54*filmTint*mix(vec3(1.),vec3(1.,.69,.97),gold),trapped),skin);
   metalnessFactor=mix(metalnessFactor,.992,skin);
   roughnessFactor=mix(roughnessFactor,.145+.053*trapped+.085*(1.-tight),skin);
  }else if(cloth>.5){
   diffuseColor.rgb*=1.+skin*(clamp(1.14*level-1.42*length(crease),-.54,.025));
  }
  if(sheet&&id==6.){
   float dent=smoothstep(.012,.034,length(crease));
   diffuseColor.rgb*=1.+skin*(clamp(.53*level-.216*dent,-.30,.02));
  }
  vec2 slopeFold=tight*crease;
  ${charted?'localSlope+=slopeFold;':'normal=normalize(normal+skin*(slopeFold.x*tbn[0]+slopeFold.y*tbn[1]));'}
  roughnessFactor=min(1.,sqrt(sqrt(pow2(pow2(roughnessFactor))+skin*lost*tight*tight)));
 }
`

// The substrate is neutral aluminium seen through an absorbing film.
// The upper film interface has an uncoloured, narrower Fresnel return.
// Replace the coarse indirect lobe. Never add another copy of the map
// or the ray result. Weathering can still obscure either contribution.
const reflection=`
 #if NUM_HEMI_LIGHTS > 0
 if(jacket){
  vec3 r=reflect(-geometryViewDir,normal);
  vec3 upAxis=hemisphereLights[0].direction;
  float blur=.065+.74*pow2(material.roughness);
  float down=smoothstep(-blur,blur,-dot(r,upAxis));
  vec3 groundFlux=hemisphereLights[0].groundColor*RECIPROCAL_PI*access.y;
  vec3 env=groundFlux*down;
  #ifdef PHOTO_RAYS
   if(rayTile.w>0.){
    if(rayMode.z>0.)env=rayGround*down;
    if(rayMode.x>0.&&rayGlossy.a>0.){
     float resolved=smoothstep(.015,.29,length(normal-nonPerturbedNormal));
     env=mix(rayGlossy.rgb,env,resolved);
    }
   }
  #elif defined(PHOTO_FIELD)
   if(irradianceSample.x>=0.)env=mix(env,irradianceSample.rgb*down,.8);
  #endif
  vec3 body=env*material.specularColor*(1.-.66*trapped);
  reflectedLight.indirectSpecular=mix(reflectedLight.indirectSpecular,body,skin);
 }
 #endif
`

export function shellFinish(sh,charted){
 const marker=charted?'access*=1.-exposed*min(.92,cavity);':'vec3 across=cross(normal,tbn[0]);'
 sh.fragmentShader=sh.fragmentShader
  .replace(marker,form(charted)+'\n'+marker)
  .replace('material.clearcoatRoughness = mix(.29,.105,glass+cell);',
   'material.clearcoatRoughness = jacket?.14+.61*material.roughness:mix(.29,.105,glass+cell);')
  .replace('.32*gold+.08*silver','.13*foil+.53*ridgeLight')
  .replace('.12*gold+.14*cell','.14*cell')
  .replace('#include <aomap_fragment>',reflection+'\n$&')
  .replace('#include <opaque_fragment>',`
   // Faded enamel and warm-grey roller guards. Retain the serials,
   // window glass and signal lamps.
   // The oxide and fine scuffing on the outer face give illuminated
   // ridges a diffuse neutral return. Absorption remains in the folds.
   if(gold>.5)outgoingLight=mix(outgoingLight,vec3(luminance(outgoingLight)),
      skin*(.12+.14*ridgeLight));
   if((id==1.||id==2.||id==3.||id==12.||id==14.)&&vSurf.z==0.)
    outgoingLight=mix(outgoingLight,vec3(luminance(outgoingLight)),.63);
   if((id==11.||id==16.||id==8.)&&vSurf.z==0.)
    outgoingLight=mix(outgoingLight,vec3(luminance(outgoingLight)),id==8.?.53:.57);
   $&`)
 if(!charted)sh.fragmentShader=sh.fragmentShader
  .replace('float strength=clear*(foil+.42*cloth+brushed);','float strength=clear*brushed;')
  .replace('(.34*foil+.048*cloth)*fold','vec2(0.)')
}
