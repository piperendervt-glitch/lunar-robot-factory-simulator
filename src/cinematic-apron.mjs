import {SENSOR} from './exposure.mjs'

// The reflection is evaluated in metres on the island, in the same
// coordinates as range(). No second scene pass or screen history.
export function apronFinish(shader,stack,floods){
 shader.uniforms.uStack=stack
 const lamps=floods.map(([x,y,z])=>'vec3('+x+'.,'+y+'.,'+(z+.23)+')')
 shader.fragmentShader=`
 uniform vec2 uStack;
 vec2 apronSeed(vec2 cell){
  vec3 a=fract(cell.xyx*vec3(.1031,.103,.0973));
  a+=dot(a,a.yzx+33.33);
  return fract((a.xx+a.yz)*a.zy);
 }
 vec2 apronNoise(vec2 q){
  vec2 i=floor(q),f=smoothstep(vec2(0.),vec2(1.),fract(q));
  return mix(mix(apronSeed(i),apronSeed(i+vec2(1.,0.)),f.x),
             mix(apronSeed(i+vec2(0.,1.)),apronSeed(i+1.),f.x),f.y)-.5;
 }
 // Closest point on a vertical cylinder in the horizontal ray plane.
 // Return lateral miss distance, height above ground and forward range.
 vec3 apronBearing(vec2 delta,vec3 ray){
  float t=dot(delta,ray.xy);
  return vec3(abs(dot(delta,vec2(ray.y,-ray.x))),ray.z*t,t);
 }
 float apronGlint(vec3 lamp,vec3 p,vec3 ray){
  vec3 q=apronBearing(lamp.xy-p.xy,ray);
  float across=q.x/(.84+.017*abs(q.z));
  float along=(q.y+p.z-lamp.z)/(.44+.061*abs(q.z));
  float miss=across*across+along*along;
  return step(0.,q.z)*(exp(-miss)+.069*exp(-.21*miss));
 }
 vec3 apronScene(vec3 p,vec3 ray){
  vec3 sky=mix(vec3(.003,.006,.012),vec3(.0004,.001,.003),smoothstep(.05,.53,ray.z));
  ray/=max(.0001,length(ray.xy));
  vec3 mast=apronBearing(vec2(9.4)-p.xy,ray);
  float level=mast.y+p.z+8.;
  if(mast.z>0.&&level>0.&&level<71.&&mast.x<3.84){
   float plate=1.-smoothstep(.19,.52,abs(mod(level+2.8,5.6)-2.8));
   sky=mix(vec3(.0007,.001,.0013),vec3(.036,.021,.009),plate);
   sky+=vec3(.01,.013,.017)*smoothstep(3.7,4.4,mod(level,5.6));
  }
  vec3 tube=apronBearing(-p.xy,ray);
  float z=(tube.y+p.z-uStack.x)/uStack.y;
  float radius=2.5*uStack.y;
  if(tube.z>0.&&z>0.&&z<70.5&&tube.x<radius){
   float lightSide=sqrt(max(0.,1.-pow(tube.x/radius,2.)));
   sky=vec3(.156,.20,.266)*(.31+.69*lightSide);
   if(z<3.7||(z>25.7&&z<28.3)||(z>50.6&&z<54.))sky*=.065;
   if((z>=3.7&&z<4.5)||(z>34.5&&z<39.6))sky*=vec3(.95,.32,.07);
  }
  // The launcher table masks the bottom of the reflected stack.
  if(tube.z>0.&&tube.x<10.2&&abs(tube.y+p.z+1.85)<.51)sky*=.12;
  sky+=vec3(1.89,2.79,3.96)*apronGlint(${lamps[0]},p,ray)
      +vec3(3.42,1.62,.63)*apronGlint(${lamps[1]},p,ray);
  float deck=clamp(floor((level+2.8)/5.6),1.,12.);
  sky+=vec3(1.84,.87,.23)*apronGlint(vec3(9.4,4.86,5.6*deck-7.92),p,ray);
  return sky;
 }
 // Work lamps have compact reflectors. A platform screens the
 // platform below it, so only the nearest fitting contributes.
 vec3 taskLamp(vec3 eye,vec3 n,vec3 delta,vec3 flux){
  float d2=dot(delta,delta);
  vec3 l=delta*inversesqrt(.001+d2);
  float lit=max(0.,dot(n,l));
  float shine=pow(max(0.,dot(reflect(-eye,n),l)),28.);
  return flux*(lit+.9*shine)/(.63+d2);
 }
 vec3 rangeLights(vec3 p,vec3 eye,vec3 n){
  vec3 power=vec3(0.);
  const vec3 sodium=vec3(1.,.39,.077),arc=vec3(.79,.91,1.);
  if(abs(p.x-9.4)<7.&&abs(p.y-9.4)<7.&&p.z<62.){
   float k=clamp(ceil((p.z+8.)/5.6),1.,12.);
   vec3 d=vec3(9.4,4.86,5.6*k-7.92)-p;
   power+=taskLamp(eye,n,d,19.*mix(arc,sodium,step(.5,mod(k,4.))));
   float deck=clamp(round((p.z-3.4)/16.8),0.,3.);
   vec3 side=vec3(9.4+sign(p.x-9.4)*3.1,7.87,3.4+16.8*deck)-p;
   power+=taskLamp(eye,n,side,6.*vec3(1.,.62,.29));
  }
  if(length(p.xy-vec2(-52.,24.))<10.){
   vec3 d=vec3(-52.+5.8*sign(p.x+52.),18.24,30.23)-p;
   power+=taskLamp(eye,n,d,12.*sodium);
  }
  if(abs(abs(p.x)-92.)<27.&&abs(p.y-75.)<14.){
   float j=clamp(round((p.x-sign(p.x)*92.)/16.),-1.,1.);
   vec3 d=vec3(sign(p.x)*92.+16.*j-3.2,68.91,j>.5?3.96:8.96)-p;
   power+=taskLamp(eye,n,d,23.*(j==0.?sodium:arc));
  }
  if(p.z<0.&&dot(p.xy,p.xy)<260.){
   float a=(floor(atan(p.y,p.x+.00001)*1.59155)+.5)*.6283185;
   vec3 d=vec3(10.23*cos(a),10.23*sin(a),-1.42)-p;
   power+=taskLamp(eye,n,d,9.*sodium);
  }
  return power;
 }
 `+shader.fragmentShader.replace('#include <clearcoat_normal_fragment_begin>',`$&
  vec4 apronReturn=vec4(0.);
  // The grass-coloured embankments rise above the old flat lawn.
  // Match the same #536357 pigment as range(), decoded by pack().
  bool turf=all(lessThan(abs(vColor.rgb-vec3(0.08754,0.12833,0.09695)),vec3(.0001)));
  if(turf||(vTank.z>=-8.01&&vTank.z< -7.755&&dot(normal,normalMatrix[2])>.88)){
   vec2 q=vTank.xy;
   vec2 pixel=max(abs(dFdx(q)),abs(dFdy(q)));
   float scale=max(pixel.x,pixel.y);
   float close=1.-smoothstep(.35,2.5,scale);
   vec2 broad=apronNoise(.115*q);
   vec2 grit=apronNoise(.82*q+.37*broad)*close;
   vec2 sand=apronNoise(q*4.2)*(1.-smoothstep(.08,.48,scale));
   float r=length(q);
   vec2 tower=abs(q-9.4);
   float base=min(length(q-vec2(-31.,-29.)),length(q-vec2(37.,-20.)));
   base=min(base,length(tower.yx-vec2(3.82,0.)));
   base=min(base,length(tower-vec2(3.82,0.)));
   base=min(base,length(abs(q-vec2(-52.,24.))-3.));
   base=min(base,length(abs(q-vec2(0.,75.))-vec2(clamp(92.+16.*round((abs(q.x)-92.)/16.),76.,108.),0.))-5.96);
   float occlusion=.84*exp(-.46*pow(max(0.,base-.6),2.));
   occlusion=max(occlusion,.79*(1.-smoothstep(6.,13.,r)));
   occlusion=max(occlusion,.44*exp(-.042*dot(tower,tower)));
   // Contact under the deluge feeder and the two depot lines.
   float east=abs(q.x);
   float feed=length(vec2(q.x-clamp(q.x,-52.,-8.),q.y));
   float header=length(vec2(east-clamp(east,15.,68.),q.y-67.));
   occlusion=max(occlusion,.59*exp(-.25*min(feed*feed,header*header)));
   diffuseColor.rgb*=1.-occlusion;
   float shoulder=min(abs(q.x)-7.5,max(abs(q.y-92.)-6.,abs(q.x)-130.));
   if(turf){
    vec2 growth=apronNoise(mat2(.14,.21,-.21,.14)*q+.76*broad);
    float mown=sin(q.x*1.78+1.9*growth.x+.21*q.y)*(1.-smoothstep(.35,2.2,pixel.x));
    // Elongate fine tufts along the mowing pass. Filter separately
    // across and along it to keep texture on foreshortened grass.
    vec2 pass=vec2(q.x+.12*q.y,q.y)*vec2(5.8,1.86);
    vec2 blades=apronNoise(pass+.85*grit)*(1.-smoothstep(.63,1.84,max(5.8*pixel.x,1.86*pixel.y)));
    float brown=smoothstep(-.03,.32,broad.x+.61*grit.y+.42*growth.y+.35*blades.y);
    float edge=min(shoulder,r-56.);
    float verge=smoothstep(.15,3.6,edge+1.7*grit.x+1.6*growth.x+.93*blades.x);
    // Ambient shelter at the toes of the banks, storage slabs and
    // concrete channel. The raised slopes brighten towards the crest.
    float rise=clamp((vTank.z+8.)*.83,0.,1.);
    vec2 slab=max(abs(vec2(east,q.y)-92.)-vec2(33.,32.5),0.);
    float bank=length(vec2(east-clamp(east,58.,130.),q.y-49.));
    float toe=length(vec2(east-clamp(east,70.,129.),q.y-24.-.13*(east-98.)));
    float shade=max(.68*exp(-.074*dot(slab,slab)),.73*exp(-1.1*max(0.,edge-.32)));
    shade=max(shade,(1.-rise)*max(.64*exp(-.009*bank*bank),.49*exp(-.013*toe*toe)));
    shade=max(shade,.59*smoothstep(171.,177.,r));
    vec3 turfLight=mix(vec3(.39,.57,.29),vec3(1.26,.92,.44),brown);
    diffuseColor.rgb*=mix(vec3(.55,.42,.31),turfLight,verge)*(1.-shade)*(.92+.51*rise);
    diffuseColor.rgb*=max(.12,.97+.122*mown+.36*broad.y+.57*growth.x+.81*grit.x+.9*sand.y+1.11*blades.x);
    normal=normalize(normal+normalMatrix*vec3(.55*grit+.68*sand+.73*blades,0.));
    roughnessFactor=.96;
    metalnessFactor=0.;
   }else if(vColor.r<.38){
    bool road=abs(vTank.z+7.91)<.003||abs(vTank.z+7.88)<.003;
    // Water darkens the aggregate across a broad area before the
    // depressions fill. Standing water follows individual wheel paths.
    float crossRoad=abs(vTank.z+7.88)<.003?abs(q.y-92.):abs(q.x);
    float tracks=abs(abs(crossRoad-3.53)-.95);
    float runoff=road?.28*exp(-2.65*tracks*tracks):.21*exp(-.067*(r-44.)*(r-44.));
    float basin=.58*broad.x+.37*broad.y+.13*grit.x;
    float damp=smoothstep(-.25,.015,basin+.34*runoff);
    float depth=basin+runoff+.16*grit.y+.11*sand.x;
    float wet=smoothstep(.022,.122,depth+(road?.046:0.));
    float sheen=max(wet,damp);
    diffuseColor.rgb*=max(.12,.96+.36*broad.y+.44*grit.x+.59*sand.y-.43*sheen-.23*wet);
    if(road)diffuseColor.rgb*=.32+.68*smoothstep(0.,1.36,-shoulder+.91*grit.x+.58*sand.x);
    float soil=1.-smoothstep(0.,2.05,abs(r-56.)+.98*grit.y+.68*broad.x);
    diffuseColor.rgb*=mix(vec3(1.),vec3(.54,.55,.39),soil);
    vec2 ripple=mix(.033*grit+.051*sand+.009*broad,.009*grit+.013*sand+.003*broad,wet);
    vec2 slope=mix(.18*grit+.23*sand,ripple,sheen);
    normal=normalize(normalMatrix*vec3(slope,1.));
    roughnessFactor=mix(.89,.46,sheen)-.32*wet;
    vec3 eye=normalize(vViewPosition*normalMatrix);
    vec3 mirror=reflect(-eye,normalize(vec3(ripple,1.)));
    float fresnel=.024+.976*pow(1.-clamp(eye.z,0.,1.),5.);
    float amount=(.024+.29*sheen+.686*wet)*fresnel*(1.-occlusion);
    apronReturn=vec4(apronScene(vTank,mirror)*${SENSOR/6}.,amount);
   }else{
    diffuseColor.rgb*=.82+.24*grit.y+.42*sand.x;
   }
  }
   // Narrow, moving reflection of the coastal light along the enamel.
   bool stackSkin=dot(vTank.xy,vTank.xy)<10.89&&vTank.z>1.9;
   if(stackSkin&&vColor.r>.68&&vColor.g>.68&&vColor.b>.68){
    roughnessFactor=max(.205,roughnessFactor-.128);
    metalnessFactor=min(1.,metalnessFactor+.066);
   }
 `).replace('#include <lights_fragment_end>',`
   $&
   // The orbital map represents the unobstructed globe. Insulated
   // flanges and the service deck mask most of its diffuse hemisphere.
   // Keep the directional glints, especially along polished margins.
   float freeFlight=smoothstep(80.,7500.,uStack.x);
   reflectedLight.indirectDiffuse*=.19;
   reflectedLight.indirectSpecular*=mix(.31,.87,freeFlight);
   if(turf){
    reflectedLight.directSpecular*=.025;
    reflectedLight.indirectSpecular*=.06;
   }
   if(stackSkin&&uStack.x<78.){
    // Warm practicals in the four service cabins rake the stack
    // until it clears each arm. The fairing retains its full height
    // on the short launcher and moves with the top of the barrel.
    float z=vTank.z+(uStack.y-1.)*min(vTank.z,53.)+uStack.x;
    float arm=z<14.71?3.2:z<37.11?25.6:z<53.91?48.:59.2;
    vec3 delta=vec3(5.1-vTank.x,3.1-vTank.y,arm+.31-z);
    vec3 lamp=taskLamp(normalize(vViewPosition*normalMatrix),normalize(normal*normalMatrix),delta,vec3(3.5,1.6,.69));
    float range=1.-smoothstep(2.6,5.6,abs(delta.z));
    reflectedLight.directDiffuse+=lamp*range*diffuseColor.rgb*${SENSOR/6/Math.PI};
   }
   if(dot(vTank.xy,vTank.xy)>10.89&&vTank.z> -8.1){
    vec3 lamp=rangeLights(vTank,normalize(vViewPosition*normalMatrix),normalize(normal*normalMatrix));
    reflectedLight.directDiffuse+=lamp*diffuseColor.rgb*${SENSOR/6/Math.PI};
   }
 `).replace('#include <opaque_fragment>',`
   outgoingLight=mix(outgoingLight,apronReturn.rgb,apronReturn.a);
   $&`)
}
