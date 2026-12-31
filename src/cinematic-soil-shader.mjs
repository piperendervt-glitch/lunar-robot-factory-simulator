// Lookout bend. Grain albedo, slope and shadow use the same footprint
// in world space. The optical chips below the mesh LOD fade before they
// reach a sub-pixel width. No additional maps or light sources.
export const drift=`
  float overlookSeed(vec2 p){
   vec3 a=fract(p.xyx*vec3(.1031,.1030,.0973));
   a+=dot(a,a.yzx+33.33);
   return fract((a.x+a.y)*a.z);
  }
  float overlookDrift(vec2 p){
   vec2 i=floor(p),u=fract(p);
   u=u*u*(3.-2.*u);
   return mix(mix(overlookSeed(i),overlookSeed(i+vec2(1.,0.)),u.x),
              mix(overlookSeed(i+vec2(0.,1.)),overlookSeed(i+vec2(1.)),u.x),u.y)-.5;
  }
`

// Share the route distance from the road shader. Keep the three
// overlapping transitions below its 7.96875 m distance cap.
export const shoulder=`
    vec2 lunarHill=vWorld.xy-vec2(304.,-2048.);
    vec2 lunarBounds=abs(lunarHill-vec2(0.,7.));
    float lunarSummit=(1.-smoothstep(17.,26.,lunarBounds.x))
                     *(1.-smoothstep(24.5,36.,lunarBounds.y));
    float verge=smoothstep(3.76,4.16,dist);
    if(lunarSummit>0.){
     float broad=overlookDrift(lunarHill/3.1+vec2(3.25,6.73));
     float mid=overlookDrift(bedRotation*lunarHill/.93+vec2(6.57,1.24));
     float speck=overlookDrift(lunarHill*bedRotation/.26+vec2(.41,8.72));
     float d=dist+.96*broad+.49*mid*(1.-smoothstep(.23,.85,pitch))
                 +.21*speck*(1.-smoothstep(.06,.26,pitch))+.15*(rock-.58);
     // Three overlapping transitions for compacted ground, crushed stone
     // and scattered fines. Stay below the route atlas cap of 7.96875 m.
     float aa=min(.52,.38*pitch);
     float inner=smoothstep(2.04-aa,4.73+aa,d);
     float middle=smoothstep(2.78-aa,5.64+aa,d);
     float outer=smoothstep(3.42-aa,6.26+aa,d);
     fade=mix(fade,1.-(.26*inner+.47*middle+.27*outer),lunarSummit);
     verge=mix(verge,smoothstep(1.59,4.84,d),lunarSummit);
    }
`

// Filter the two sets of slopes along the longer pixel axis. This part
// also applies to the mission's ungraded bed, with its own traffic mask.
export function grainSlopes(along){
 return `if(lunarBand>.001){
        vec2 lunarAlong=${along};
        vec2 lunarGround=vWorld.xy+vec2(.18,.22)*sin(regions.yx*3.8);
        vec2 lunarChipUV=bedRotation*lunarGround/8.4+vec2(.45,.26);
        vec2 lunarFinesUV=lunarGround/2.85+vec2(.12,.74);
        vec2 lunarBroadStep=bedRotation*lunarAlong*(.25/8.4);
        vec2 lunarFineStep=lunarAlong*(.25/2.85);
        float lunarLod=max(0.,log2(lunarPitch*(1024./8.4)));
        float lunarFineLod=max(0.,log2(lunarPitch*(1024./2.85)));
        vec4 lunarChip=.5*(tapSoil(lunarChipUV+lunarBroadStep,0.,lunarLod)
                          +tapSoil(lunarChipUV-lunarBroadStep,0.,lunarLod))-.5;
        vec4 lunarDust=.5*(tapSoil(lunarFinesUV+lunarFineStep,5.,lunarFineLod)
                          +tapSoil(lunarFinesUV-lunarFineStep,5.,lunarFineLod))-.5;
        vec2 lunarSlope=.6*(lunarChip.gb*bedRotation+.78*lunarDust.gb);
        float lunarWeight=lunarBand*(.92+.32*patchiness)*mix(1.,1.05+coarseCover*.37,talusAbrasion);
        float lunarCrest=dot(lunarSlope,sunDir);
        float lunarFleck=smoothstep(.085,.255,lunarDust.a+.66*lunarChip.a);
        float lunarDeposit=clamp(2.72*lunarChip.a+2.54*lunarDust.a+.62*lunarChip.r
                              +.51*lunarFleck,-.43,.53);
        diffuseColor.rgb*=(1.+min(1.33,lunarWeight)*lunarDeposit);
        grit.xy+=lunarWeight*lunarSlope*(.62/.34);
        // No added energy in shadow. Occlusion is strongest on the
        // anti-solar face of a resolved fragment under a grazing sun.
        float lunarShade=smoothstep(.002,.091,-lunarCrest)*(.65+.35*lunarFleck);
        soilSun*=1.-min(.94,lunarWeight*lunarShade*.79)*(1.-smoothstep(.20,.62,bankRise));
       }`
}
export const grains=`
     #ifdef PHOTO_TILES
      {
       float lunarTraffic=max(footTraffic,max(channel,max(tr,wear)));
       float lunarLoose=mix(mix(.72,1.,looseBank)*(1.-.39*fade),.86,lunarSummit*fade)*(1.-.83*lunarTraffic);
       float lunarBand=lunarLoose*(1.-smoothstep(.048,.24,areaPixel));
       float lunarPitch=max(.84*areaPixel,.29*longAxis);
       vec2 talusPoint=lunarHill;
       float talusZone=(1.-smoothstep(19.,44.,abs(talusPoint.x)))*(1.-smoothstep(21.,44.,abs(talusPoint.y)));
       float talusScatter=0.;
       if(talusZone>0.)talusScatter=overlookDrift(talusPoint/3.26+.7)+.48*overlookDrift(bedRotation*talusPoint*1.17);
       float coarseCover=clamp(.82+1.12*talusScatter,.29,1.4);
       float talusAbrasion=talusZone*(1.-.55*lunarTraffic);
       diffuseColor.rgb*=mix(vec3(1.),vec3(1.038,1.,.986),talusZone);
       if(talusAbrasion>0.)diffuseColor.rgb*=1.+talusAbrasion*(.29+.30*talusScatter+.16*overlookDrift(bedRotation*talusPoint/7.16));
       ${grainSlopes('-bedAxes*rakeAxis')}
       // Sun-facing grains, a chipped edge and its matching contact shadow.
       // Ellipse radii and distribution are art direction for powder on the
       // overlook. No changes to the survey, collision or path geometry.
       if(areaPixel<.105){
        vec2 lunarP=vWorld.xy;
        float lunarStrength=(1.-.69*lunarTraffic)*(1.-(.64-.42*lunarSummit)*fade)*(1.-smoothstep(.036,.105,areaPixel));
        for(int lunarPart=0;lunarPart<3;lunarPart++){
         float tile=lunarPart==0?.205:(lunarPart==1?.61:1.65);
         vec2 cell=lunarP/tile+vec2(17.13,91.83);
         vec2 ix=floor(cell);
         vec3 tip=fract(ix.xyx*vec3(.2371,.1623,.3281));
         tip+=dot(tip,tip.yzx+28.51);
         vec3 rnd=fract((tip.xxy+tip.yzz)*tip.zyx);
         float population=lunarPart==0?.77:(lunarPart==1?.55:.33);
         float radius=mix(.034,.115,rnd.z*rnd.z)*mix(1.,lunarPart==2?.83:1.36,talusZone);
         float edgeWidth=clamp(.48*lunarPitch/tile,.002,.14);
         float occupied=step(rnd.y,population*mix(1.,coarseCover,talusZone))*(1.-smoothstep(.64,2.,edgeWidth/radius));
         vec2 q=fract(cell)-vec2(.50)-(rnd.xz-.5)*vec2(.57,.55);
         q=q*bedAxes; q.y+=.29*(rnd.z-.5)*q.x;
         float side=length(q*vec2(1.,.76+.65*rnd.x))+.21*abs(q.x+.55*q.y);
         float stone=1.-smoothstep(radius-edgeWidth,radius+edgeWidth,side);
         float leeLength=min(radius*min(3.15,.18/max(.048,bankRise)),.14);
         vec2 lee=vec2(q.x+clamp(-q.x,0.,leeLength),q.y);
         float lunarCast=1.-smoothstep(radius*.66-edgeWidth,radius*.66+edgeWidth,length(lee));
         float exposed=smoothstep(-.57,.32,q.x/radius+.43*q.y/radius);
         float strength=occupied*lunarStrength*(1.-smoothstep(.38,.495,max(abs(fract(cell).x-.5),abs(fract(cell).y-.5))));
         float chipDark=max(lunarCast*(1.-stone),stone*(1.-exposed));
         strength*=mix(1.,1.31,talusZone);
         soilSun*=1.-min(.97,.93*strength*chipDark);
         diffuseColor.rgb*=1.+strength*(stone*mix(-.47,.82,exposed)-.44*chipDark);
        }
       }
       diffuseColor.rgb*=mix(vec3(1.),vec3(1.35,1.28,1.23),lunarLoose);
      }
     #endif
`
