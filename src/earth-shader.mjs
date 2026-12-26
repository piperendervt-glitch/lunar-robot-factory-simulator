// Filter short-scale relief separately from the large triangles. A
// direction on the pressure bed is an axis (angle modulo pi).
export const earthShader=`
 varying vec4 vBed;
 vec3 cutRelief(vec2 p,float width,float press,vec2 plane){
  float z=vBed.x;
  float m=smoothstep(.0,.08,abs(z));
  float closeUp=1.-smoothstep(.027,.091,width);
  vec3 face=vec3(0.);
  if(m>0.){
   // The four segments carry four staggered tips each. Each swath
   // runs N/S. On the walls use the cross-slope fall lines instead.
   float bank=smoothstep(.105,.37,length(plane));
   vec2 down=plane*inversesqrt(.004+dot(plane,plane));
   vec2 across=vec2(down.y,-down.x);
   float noise=sin(dot(p,vec2(9.2,13.1)))*sin(dot(p,vec2(-6.8,19.9)));
   float channels=sin(17.*dot(p,abs(down.y)>abs(down.x)?vec2(1.,.117):vec2(.115,1.))+3.7*z+.7*noise);
   float furrow=29.568*p.x+.53*sin(2.1*p.y)+.32*noise;
   float worn=(1.-.74*min(1.,press))*(.7+.3*cos(p.y*5.4+p.x));
   vec2 groove=vec2(.124*sin(furrow)*(.7+.58*cos(furrow)),.026*sin(p.y*14.2+noise))*worn;
   vec2 slide=.115*across*channels+.071*down*noise;
   float floorMask=z<0.?1.-bank:0.;
   face.xy+=m*closeUp*mix(slide,groove,floorMask);
   face.z+=m*closeUp*(.047*channels*bank+.058*worn*floorMask*cos(furrow));
  }
  float broad=smoothstep(1.24,1.85,press);
  if(broad>0.&&closeUp>0.){
   float q=length(vBed.yz);
   if(q>.13){
    float a=.5*atan(vBed.z,vBed.y);
    // Keep the phase continuous through patches of misaligned nodes.
    float k=floor(a*5.093+.5)*.19634954;
    vec2 along=vec2(cos(k),sin(k));
    float phase=29.0909*(dot(p,along)+.28*vBed.w)+.13*sin(38.*p.x+17.*p.y);
    float contact=closeUp*broad*smoothstep(.13,.78,q)*(1.-.92*m);
    float rib=smoothstep(-.15,.97,cos(phase));
    face.xy-=along*(contact*.24*sin(phase)*(.54+rib));
    face.z-=contact*.037*rib;
   }
  }
  return face;
 }
`

export const earthLighting=`
 if(!paved){
  vec3 grade=inverseTransformDirection(normalize(vNormal),viewMatrix);
  vec3 bed=cutRelief(vWorld.xy,width,trail.x,grade.xy);
  grit.xy+=bed.xy/.34;
  float beam=dot(grade,uSunSoil.xyz);
  float facing=dot(bed.xy,uSunSoil.xy);
  float bank=smoothstep(.008,.14,length(grade.xy))*smoothstep(0.,.006,abs(vBed.x));
  // A compressed bed lies below the first intact soil towards the sun.
  // Sample it at the actual 10 cm spacing even outside the fine mesh.
  float wheel=smoothstep(1.14,1.9,trail.x)*(1.-.94*fresh);
  if(wheel>0.){
   vec2 delta=uSunSoil.xy/vec2(textureSize(uTrack,0));
   vec2 uv=.5+(vWorld.xy-uOrigin)*10./vec2(textureSize(uTrack,0));
   float nearSide=textureLod(uTrack,uv+delta*1.3,0.).r;
   float farSide=textureLod(uTrack,uv-delta*1.3,0.).r;
   float bankSun=textureLod(uTrack,uv+delta*3.1,0.).r;
   float path=textureLod(uTrack,uv+delta*5.2,0.).r;
   float lip=1.-smoothstep(.19,.39,farSide);
   // Across the coarser survey rings the local normal no longer
   // includes a wheel. Integrate the two shoulders over a pixel.
   float reach=smoothstep(11.,13.,max(abs(vWorld.x-uOrigin.x),abs(vWorld.y-uOrigin.y)));
   float opposite=textureLod(uTrack,uv-delta*2.65,0.).r;
   float into=1.-smoothstep(.04,.67,bankSun);
   float outOf=1.-smoothstep(.04,.67,opposite);
   float h=min(.042,.00876*trail.x);
   float shoulder=min(.028,h*.83);
   // The brightest lip spans a fraction of a coarse cell. Suppress
   // sharp, alternating edges at the outside of a repeated turn.
   float side=reach*(outOf-into)*(h+shoulder)/.265;
   side*=mix(.24,.55,smoothstep(.066,.12,width));
   float hide=max((1.-smoothstep(.21,.39,nearSide))*smoothstep(.0,.015,h-.13*beam),
    (1.-smoothstep(.21,.39,bankSun))*smoothstep(.0,.023,h-.31*beam));
   hide=max(hide,(1.-smoothstep(.21,.39,path))*smoothstep(.0,.023,h-.52*beam));
   hide=max(hide,.66*reach*into*smoothstep(.0,.02,h+shoulder-.23*beam));
   float strand=wheel*(1.-smoothstep(.14,.39,width));
   soilSun*=1.-.78*strand*hide;
   // A distant pixel averages many tooth flanks. Their shadow fraction
   // follows the solar elevation, vanishing under a high Sun. The same
   // material at close range is lit by the individually resolved ribs.
   float farTeeth=strand*smoothstep(.063,.112,width)*smoothstep(.035,.23,h/.22);
   soilSun*=1.-.32*farTeeth*(1.-smoothstep(.01,.14,beam));
   grit.xy+=strand*(.31*lip+side/.34)*uSunSoil.xy;
   // In cast shadow the sun-facing side sees more illuminated ground.
   float crease=dot(grade.xy,uSunSoil.xy);
   treadReturn=strand*clamp(.24+3.7*facing+1.6*lip-.33*hide+4.1*crease+7.*side,.0,3.1);
   soilReturn*=1.+strand*(.24*lip-.22*hide+1.7*side);
   soilReturn*=1.-.17*farTeeth;
   #ifndef PHOTO_TILES
    // In the cheaper sky model the bed receives an isotropic fill.
    // A low wall hides a large part of that return from its own foot.
    float sheltered=clamp(.26+.51*hide-1.7*crease-1.3*facing,.0,.84);
    soilReturn*=1.-strand*sheltered;
    treadReturn*=.35;
   #endif
  }
  // The loose talus on a bank occludes the low sun between its clods.
  // Use the same two scales in direct light and in the weaker return.
  if(bank>0.){
   vec2 p=vWorld.xy;
   vec2 down=grade.xy*inversesqrt(dot(grade.xy,grade.xy)+.001);
   vec2 q=mix(vec2(p.x,.27*p.y),vec2(.27*p.x,p.y),down.x*down.x);
   float wash=textureLod(map,q*.135,max(0.,log2(width*120.))).g-.58;
   float rough=textureLod(map,p*.48,max(0.,log2(width*416.))).g-.58;
   float light=mix(.20,1.,smoothstep(.02,.24,uSunSoil.z));
   soilSun*=mix(1.,clamp(light*(1.+2.65*wash+2.6*rough+.82*facing),.08,1.),bank);
   soilReturn*=1.+bank*clamp(1.3*wash+1.3*rough,-.35,.35);
  }
  // Keep outcrops visible across the long footprint near the skyline.
  vec3 sightline=cameraPosition-vWorld;
  float farHill=smoothstep(65.,172.,length(sightline))*
    (1.-smoothstep(.045,.23,abs(normalize(sightline).z)));
  if(farHill>0.){
   vec2 xy=vWorld.xy;
   float ledge=textureLod(map,xy*.009,max(0.,log2(width*6.))).g-.58;
   float dust=textureLod(map,xy*.031,max(0.,log2(width*16.))).g-.58;
   float cliff=textureLod(map,xy*.0021,max(0.,log2(width*1.7))).g-.58;
   float gritTone=clamp(1.+1.5*ledge+.86*dust+1.17*cliff,.8,1.2);
   diffuseColor.rgb*=mix(1.,gritTone,farHill);
  }
  float filtered=1.-smoothstep(.0,.08,width);
  soilSun*=mix(1.,.27+.73*smoothstep(-.045,.045,beam+facing),filtered*min(1.,12.*length(bed.xy)));
  soilReturn*=clamp(1.+1.2*facing+bed.z,.68,1.3);
  diffuseColor.rgb*=1.+bed.z;
 }
`
