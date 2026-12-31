// Indirect illumination for the tour. Both eyes share the same survey,
// solar depth maps, and four height slices of directional irradiance.
// No readback of the shadow buffer or CPU ray cast per vehicle.
import * as T from 'three'
import {deckGrid,deckLookup} from './cinematic-metal-deck.mjs'
import {FullScreenQuad} from 'three/examples/jsm/postprocessing/Pass.js'
import {SENSOR} from './exposure.mjs'
import {depthRanges,rangePass} from './visit-sun.mjs'
import {dryJoint} from './future-airlock-spec.mjs'
import {cabLight,cabAperture,cabPitch,cabSpread,projectCab} from './future-cab-light.mjs'
import {polishedEdges} from './future-polish.mjs'
import {directions} from './future-bounce-samples.mjs'
import {reflectors,collectFlux,integrateFlux} from './future-reflectors.mjs'
import {lockSun,panelLight} from './future-lock-light.mjs'
import {vesselSun} from './future-vessel-sun.mjs'
import {embeddedLock,embeddedDirect} from './future-lock-atlas.mjs'
import {lockFinish} from './future-lock-finish.mjs'
import {fixedUniforms} from './future-lock-fixed.mjs'
import {lockBoxEnds} from './future-lock-blockers.mjs'
import {sunGrid} from './future-sun-grid.mjs'
import {returnApron} from './future-apron-light.mjs'
import {bakeWalls,wallShader,wallSpots,exits,courtShader,courtLight,storeReturn} from './future-wall-light.mjs'
import {terminalLight,terminalGrid} from './future-terminal-light.mjs'
import {serviceRows} from './future-terraces.mjs'
import {bays} from './future-retaining.mjs'
import {grainLight,dustOcclusion} from './future-dust.mjs'
import {sunlight,siteReceiver} from './future-sun-volume.mjs'
import {cargoLighting} from './future-lighting.mjs'
import {workLightVolume,roomInput,roomTexture,roomFunctions,workshopFunctions,vesselFunctions,fixedVessel,arcOutput,shutter,trolleyX,bridgeY} from './future-room-light.mjs'

// One diffuse return from the nearby sunlit patches. Use their actual
// pose and the solar depth map, never the visibility of the observer.
// Area/(pi*d²+area) is the view factor of a facing circular disk.
const cabinFlux=`
 #if NUM_DIR_LIGHT_SHADOWS > 0
 uniform mat4 cabinFrame,cabinShadow;
 // The survey beam is disabled for the headset in update().
 #ifndef TOUR_SOFT_SUN
 float patchSun(vec3 p,vec3 normal,float area){
  vec3 tangent=normalize(cross(normal,abs(normal.z)<.9?vec3(0.,0.,1.):vec3(1.,0.,0.)));
  vec3 up=cross(normal,tangent);
  // Equal-area points on the reflecting surface. Compare each point
  // with the posed crew in vehicle coordinates, before averaging.
  mat3 beam=cabAxes*mat3(cabinFrame);
  vec3 centre=beam*(p+.014*normal-vec3(.06,0.,1.45));
  vec2 ray=vec2(.9701425,.2425356);
  float clear=0.;
  for(int i=0;i<3*sunSamples.w;i++){
   vec2 offset=ray*sqrt(area*(float(i)+.5)/(24.*3.14159));
   vec3 r=centre+beam*(tangent*offset.x+up*offset.y);
   vec2 uv=.5+r.xy/(${cabPitch}*vec2(textureSize(cabDepth,0)));
   float z=textureLod(cabDepth,uv,0.).r;
   clear+=step(4.-r.z,8.*z+.001);
   ray=mat2(-.737369,.67549,-.67549,-.737369)*ray;
  }
  return min(clear/24.,cabSky(centre));
 }
 #endif
 float cabPatch(vec3 at,vec3 n,vec3 sun,vec3 p,vec3 normal,float area,float albedo){
  vec3 dir=p-at;
  float d2=dot(dir,dir);
  dir*=inversesqrt(max(.0001,d2));
  float projected=saturate(dot(n,dir))*saturate(-dot(normal,dir));
  float light=saturate(dot(sun,normal));
  if(projected*light<=0.)return 0.;
  float visible;
  #ifndef TOUR_SOFT_SUN
  if(beamCentre.w>0.)visible=patchSun(p,normal,area);
  else
  #endif
  {
   vec4 probe=cabinFrame*vec4(p+.014*normal,1.);
   vec3 q=(cabinShadow*probe).xyz;
   if(any(greaterThan(abs(q-.5),vec3(.5))))return 0.;
   float depth=unpackRGBAToDepth(textureLod(directionalShadowMap[0],q.xy,0.));
   visible=step(q.z,depth+.000003);
  }
  return visible*albedo*light*projected*area/(3.14159*d2+area);
 }
 float cabReturn(vec3 pos,vec3 normal,vec3 sunDir){
  vec3 at=(pos-cabinFrame[3].xyz)*mat3(cabinFrame);
  vec3 n=normal*mat3(cabinFrame),sun=sunDir*mat3(cabinFrame);
  bool front=at.x>-.42;
  float x=front?.213:-1.09,y=front?.548:.485,z=front?.72:.92;
  vec3 up=vec3(0.,0.,1.),side=vec3(0.,1.,0.);
  // Step, deck, upright, lap and shoulder. Each patch represents only
  // the visible portion of one surface, in square metres.
  float light=cabPatch(at,n,sun,vec3(front?.403:-.403,.954,z+.01),up,.114,.19);
  light+=cabPatch(at,n,sun,vec3(x+.19,y-.34,z+.01),up,.155,.28);
  // The two inner legs of the grab rails are 52 mm in diameter.
  // The visible sunward sectors turn towards the passenger.
  vec3 forward=vec3(1.,0.,0.);
  light+=cabPatch(at,n,sun,vec3(-.843,.908,1.46),forward,.028,.36);
  light+=cabPatch(at,n,sun,vec3(.049,.908,1.37),forward,.021,.36);
  light+=cabPatch(at,n,sun,vec3(-.843,1.015,1.19),forward,.026,.32);
  light+=cabPatch(at,n,sun,vec3(.049,1.015,1.14),forward,.022,.32);
  light+=cabPatch(at,n,sun,vec3(x+.09,y+.128,z+.555),normalize(vec3(.18,.5,.85)),.061,.386);
  light+=cabPatch(at,n,sun,vec3(x-.462,y+.126,z+.95),normalize(vec3(.91,.31,.27)),.054,.465);
  light+=cabPatch(at,n,sun,vec3(front?-1.26:.035,.55,front?1.84:1.65),
   normalize(vec3(front?1.:-1.,.42,.21)),.093,.465);
  return light;
 }
 #endif
`
const layers=7
const lookup=`
 uniform vec3 soilGrid[4];
 // The fourth field covers the long row of workshops. It spans
 // two adjacent tiles with no filtering boundary in the middle.
 vec2 aspect(int k){return vec2(k==3?2.:1.,1.);}
 vec2 soilCoord(vec2 xy,int k){
  vec3 field=soilGrid[k];
  return (xy-field.xy)/field.z+.5*aspect(k);
 }
 int soilLevel(vec2 xy){
  vec2 q=abs(soilCoord(xy,0)-.5);
  if(max(q.x,q.y)<.48)return 0;
  q=abs(soilCoord(xy,1)-.5);
  if(max(q.x,q.y)<.48)return 1;
  q=abs(soilCoord(xy,3)-vec2(1.,.5));
  return q.x<.98&&q.y<.48?3:2;
 }
 vec2 soilUV(vec2 xy,float layer,int k){
  vec2 p=clamp(soilCoord(xy,k),vec2(.013),aspect(k)-.013);
  return (p+vec2(float(k),layer))/vec2(5.,${layers}.);
 }
`
const collect=lookup+`
 #include <packing>
 uniform sampler2D survey,nearMap,farMap,surveyLight;
 ${rangePass}
 uniform mat4 nearMatrix,farMatrix;
 uniform bool depthReady;
 uniform float resolution;
 // Bilinear interpolation of surveyed heights. Three's packed orthographic
 // shadow maps record the actual silhouettes, including wheel openings.
 vec3 sampleSoil(vec2 xy){
  vec2 ij=clamp((xy-vec2(120.,-2480.))*.5,vec2(0.),vec2(510.99,638.99));
  ivec2 a=ivec2(floor(ij));vec2 f=fract(ij);
  return mix(mix(texelFetch(survey,a,0).rgb,texelFetch(survey,a+ivec2(1,0),0).rgb,f.x),
    mix(texelFetch(survey,a+ivec2(0,1),0).rgb,texelFetch(survey,a+ivec2(1,1),0).rgb,f.x),f.y);
 }
 bool covers(vec3 q){return all(lessThan(abs(q-.5),vec3(.498)));}
 float sunAt(vec3 p){
  if(!depthReady)return 1.;
  vec3 q=(nearMatrix*vec4(p,1.)).xyz;
  if(covers(q))return step(q.z,unpackRGBAToDepth(textureLod(nearMap,q.xy,0.))+.00001);
  q=(farMatrix*vec4(p+vec3(0.,0.,.11),1.)).xyz;
  if(covers(q))return step(q.z,unpackRGBAToDepth(textureLod(farMap,q.xy,0.))+.00003);
  return 1.;
 }
 ${collectFlux}
 void main(){
  if(rangeMode!=0){gl_FragColor=reduceDepth();return;}
  vec2 uv=gl_FragCoord.xy/resolution;
  if(uv.y>=1.){
   int i=int(gl_FragCoord.x);
   gl_FragColor=vec4(i<PATCH_COUNT?reflectedFlux(i):0.);
   return;
  }
  int k=min(3,int(uv.x));
  vec3 grid=soilGrid[k];
  vec2 xy=grid.xy+(uv-vec2(float(k),0.)-.5*aspect(k))*grid.z;
  vec3 field=sampleSoil(xy);
  float z=field.x,lit=sunAt(vec3(xy,field.x+.064));
  // Only the direct term in field.g charges a reflecting patch.
  // field.b already contains the local lamps, independent of the Sun.
  vec2 siteUV=(xy-vec2(500.,-1900.))/vec2(819.2,1228.8)+.5;
  if(textureSize(surveyLight,0).x>1&&max(abs(siteUV.x-.5),abs(siteUV.y-.5))<.5)
   lit=min(lit,textureLod(surveyLight,siteUV,0.).r);
  vec2 slope=vec2(dFdx(z),dFdy(z))*resolution/grid.z;
  gl_FragColor=vec4(z,field.g*lit+field.b,clamp(slope,vec2(-.6),vec2(.6)));
 }`
const integrate=lookup+`
 uniform sampler2D groundFlux;
 uniform vec3 rays[96];
 uniform int count;
 uniform float cells;
 ${cabAperture}
 ${integrateFlux}
 vec4 groundAt(vec2 xy){
  int k=soilLevel(xy);
  vec2 p=clamp(soilCoord(xy,k),vec2(.007),aspect(k)-.007);
  return textureLod(groundFlux,vec2((p.x+float(k))/5.,p.y*cells/(cells+.5)),0.);
 }
 void main(){
  vec2 uv=gl_FragCoord.xy/cells;
  if(uv.y>=6.){
   gl_FragColor=uv.x<1.?vec4(exchanged(fract(uv))):cabAperture(uv-vec2(1.,6.));
   return;
  }
  int k=min(3,int(uv.x));
  vec3 grid=soilGrid[k];
  vec2 xy=grid.xy+(uv-vec2(float(k),floor(uv.y))-.5*aspect(k))*grid.z;
  vec4 base=groundAt(xy);
  int layer=int(uv.y);
  if(layer==0){gl_FragColor=base;return;}
  // The high stratum sees beyond the pool directly below a tall wall.
  float height=layer==1?.4:layer==2?1.:layer==3?1.6:layer==4?5.5:31.;
  vec4 sides=vec4(0.);
  for(int i=0;i<count;i++){
   vec3 d=rays[i];
   float drop=dot(base.zw,d.xy)-d.z;
   if(drop<=.01)continue;
   // Retain the shallow rays that see past the shaded strip below
   // the eaves. Beyond the local cell refine the tangent plane hit
   // against the surveyed height rather than extending a kerb to infinity.
   float travel=min(height/drop,256.);
   vec2 hit=xy+d.xy*travel;
   vec4 q=groundAt(hit);
   if(travel>6.){
    float fall=dot(q.zw,d.xy)-d.z;
    if(fall>.01){
     float error=base.x+height+travel*d.z-q.x;
     travel=clamp(travel+error/fall,.5*travel,min(2.*travel,256.));
     q=groundAt(xy+d.xy*travel);
    }
   }
   float flux=q.y*step(q.x,base.x+height+.3)*step(.0,dot(q.zw,d.xy)-d.z);
   sides+=flux*max(vec4(0.),vec4(d.xy,-d.xy));
  }
  gl_FragColor=sides*(2./float(count));
 }`
const receive=lookup+`
 uniform sampler2D tourFlux;
 uniform float doorWidth,lockDay;
 #ifdef TOUR_WALK_FIELD
 float surveyHeight=0.;
 #endif
 vec4 incident(vec3 point,vec3 n,vec3 ray,float rough){
  int k=soilLevel(point.xy);
  vec2 uv=soilUV(point.xy,0.,k);
  vec4 soil=textureLod(tourFlux,uv,0.);
  float h=max(0.,point.z-soil.x);
  #ifdef TOUR_WALK_FIELD
   surveyHeight=h;
  #endif
  float index=1.+clamp((h-.4)/.6,0.,2.)+clamp((h-1.6)/3.9,0.,1.)+clamp((h-5.5)/25.5,0.,1.);
  vec2 stepUV=vec2(0.,1./${layers}.);
  vec4 sides=mix(textureLod(tourFlux,uv+floor(index)*stepUV,0.),
    textureLod(tourFlux,uv+ceil(index)*stepUV,0.),fract(index));
  float avg=dot(sides,vec4(.5));
  vec2 hxy=n.xy/max(.001,length(n.xy));
  float horizontal=max(0.,.5*avg+.5*dot(sides.xy-sides.zw,hxy)
    +.25*dot(sides,vec4(1.,-1.,1.,-1.))*(hxy.x*hxy.x-hxy.y*hxy.y));
  float nz=n.z;
  #ifdef ROAD_RETURN
   // The terrain survey integrates broad slopes. Here only the part
   // of the local ground hemisphere seen by a relief normal remains.
   nz=clamp(dot(n,normalize(vec3(-soil.zw,1.))),-1.,1.);
  #endif
  float diffuse=mix(horizontal,.5*avg,abs(nz))*(1.-nz);
  #ifdef CAB_GROUND
   // The 0.5 m survey cannot resolve the strip of shaded soil just
   // behind the tyres. Split the paired horizontal component between
   // the open and screened halves. Use the difference measured two
   // metres away. The odd term cancels for opposite azimuths at every
   // elevation. The downward cosine and the surveyed mean are unchanged.
   if(cabEnabled&&distance(point,cabCentre)<2.35){
    vec2 toward=normalize(vec2(cabAxes[0].z,cabAxes[1].z));
    vec4 a=textureLod(tourFlux,soilUV(point.xy+2.*toward,1.,k),0.);
    vec4 b=textureLod(tourFlux,soilUV(point.xy-2.*toward,1.,k),0.);
    float contrast=dot(a-b,vec4(1.))/max(.000001,dot(a+b,vec4(1.)));
    // Only redistribute the smaller of the two opposing irradiances.
    // Reversing hxy changes the first harmonic by twice its amplitude.
    float paired=max(0.,horizontal-max(0.,dot(sides.xy-sides.zw,hxy)));
    diffuse+=paired*contrast*dot(n.xy,toward)*(1.-abs(nz))*(1.-nz);
   }
  #endif
  #ifdef SERVICE_COURTS
   // A retaining wall often straddles two benches. Extrapolating the
   // tangent under its footing to a distant mirror hit folds the image
   // of an entire lamp pool around each change of grade. On rough walls
   // use the four integrated ground lobes at the receiver height instead.
   float broad=smoothstep(.22,.42,rough)*(1.-smoothstep(.12,.6,abs(n.z)));
   vec2 facingFlux=mix(sides.zw,sides.xy,step(vec2(0.),ray.xy));
   // Each cosine-weighted side sees half the hemisphere. Squared
   // direction cosines preserve a uniform field, even at the poles.
   float band=2.*dot(facingFlux,ray.xy*ray.xy)+avg*ray.z*ray.z;
   // Approximate the fraction of the reflected GGX lobe below the
   // horizon by integrating its projected slopes. Reflection doubles
   // a facet tilt and alpha = perceptual roughness squared.
   float spread=2.*rough*rough;
   float groundShare=.5-.5*ray.z*inversesqrt(ray.z*ray.z+spread*spread*dot(ray.xy,ray.xy));
   float wallShine=mix(band,avg,rough*rough)*groundShare;
   if(broad>=1.)return vec4(vec3(diffuse),wallShine)*${SENSOR.toFixed(1)};
  #endif
  // A rough reflector averages the illuminated band. Polished metal
  // looks up the ground at the mirror ray, and sees black above the horizon.
  float slope=dot(soil.zw,ray.xy)-ray.z;
  vec2 hit=point.xy+ray.xy*min(60.,h/max(.01,slope));
  vec4 pixel=textureLod(tourFlux,soilUV(hit,0.,soilLevel(hit)),0.);
  float shine=mix(pixel.y,avg,rough*rough)*smoothstep(-.33*rough,.02+.33*rough,slope);
  #ifdef SERVICE_COURTS
   shine=mix(shine,wallShine,broad);
  #endif
  return vec4(vec3(diffuse),shine)*${SENSOR.toFixed(1)};
 }`
// The fixed apron survey cannot follow the moving floor pan. The
// down-facing surface sees the first flux layer (40 cm). Approximate
// the plate's solid angle by two intersecting infinite strip factors.
// Its paint is 454e56, 80% metallic. Only the diffuse fifth returns.
const panFlux=`
 uniform mat4 panFrame;
 vec3 trayReturn(vec3 p,vec3 n){
  vec3 at=(p-panFrame[3].xyz)*mat3(panFrame);
  float height=.382-at.z;
  if(height<=0.||height>2.||dot(at.xy,at.xy)>34.)return vec3(0.);
  vec2 lookupUV=(at.xy/12.+vec2(.5,6.5))/vec2(5.,${layers}.);
  vec3 flux=textureLod(tourFlux,lookupUV,0.).rgb*${SENSOR.toFixed(1)};
  vec2 radius=vec2(1.994,.66);
  vec2 delta=clamp(at.xy,-radius,radius)-at.xy;
  vec3 axis=mat3(panFrame)*vec3(delta,height);
  vec2 uv=p.xy+axis.xy;
  vec4 sides=textureLod(tourFlux,soilUV(uv,1.,soilLevel(uv)),0.);
  float incoming=dot(sides,vec4(.5));
  vec4 d=vec4(radius-at.xy,radius+at.xy);
  vec4 limit=d*inversesqrt(d*d+height*height);
  vec2 f=.5*(limit.xy+limit.zw);
  float view=clamp(f.x*f.y*max(0.,dot(n,axis)/height),0.,1.);
  return flux+vec3(.05951,.07619,.09306)*(${(SENSOR*.2).toFixed(1)}*incoming*view);
 }`
function quad(uniforms,fragmentShader){
 return new FullScreenQuad(new T.ShaderMaterial({uniforms,fragmentShader,
  vertexShader:'void main(){gl_Position=vec4(position.xy,0.,1.);}',depthTest:false,depthWrite:false,toneMapped:false}))
}
function target(w,h){
 return new T.WebGLRenderTarget(w,h,{type:T.HalfFloatType,depthBuffer:false})
}
export function bounceField(renderer,scene,sun,ground,direction,plan,cinematic=false){
 const cabin=cabLight(renderer,direction,!cinematic)
 const far=scene.children.find(o=>o.isDirectionalLight&&o!==sun&&!o.intensity)
 const source=target(1,1),result=target(1,1)
 const soilGrid={value:[32,160,1536,192].map(d=>new T.Vector3(0,0,d))}
 soilGrid.value[2].set(632,-1840,1536)
 soilGrid.value[3].set(510,-2034,192)
 const siteLight=sunlight(scene)
 const map={soilGrid,surveyLight:siteLight.surveyLight,survey:{value:sunGrid(ground,direction,plan)},nearMap:{value:null},farMap:{value:null},
  nearMatrix:{value:new T.Matrix4()},farMatrix:{value:new T.Matrix4()},resolution:{value:128},depthReady:{value:false}}
 const table=n=>new Float32Array([...directions(n).flat(),...Array(3*(96-n)).fill(0)])
 const full=table(96),light=table(48)
 const beamCentre={value:new T.Vector4(0,0,0,0)},beamUV={value:new T.Matrix3()}
 const sample={soilGrid,groundFlux:{value:source.texture},cells:{value:64},rays:{value:full},count:{value:96},
  beamCentre,beamUV,nearMap:map.nearMap,apertureRays:{value:new T.Vector4(24,48,128,128)}}
 const patches=reflectors(plan.car)
 const define='#define PATCH_COUNT '+patches.length+'\n'
 const positions={value:new Float32Array(patches.flatMap(q=>q.position))}
 const normals={value:new Float32Array(patches.flatMap(q=>q.normal))}
 Object.assign(sample,{patchPosition:positions,patchNormal:normals,contactHeight:{value:plan.car.sink}})
 Object.assign(map,{patchPosition:positions,patchNormal:normals,reflectorFrame:{value:new T.Matrix4()},solarDirection:{value:direction}})
 const floor=quad(map,define+collect),sum=quad(sample,define+integrate)
 scene.userData.visitBounds=depthRanges(renderer,scene,sun,far,floor,map)
 // The two industrial rooms use the survey worker. The pressure vessel
 // has its own offline transport, available even before the survey.
 const volume=workLightVolume()
 const workshop={value:null},workLights={value:false}
 // Reuse the terrain worker while the vehicle and buildings are made.
 // Late replies cannot overwrite an already installed fallback grid.
 function prepareRooms(survey){
  survey?.prepareRooms(roomInput(),data=>{
   if(workshop.value)return
   volume.return()
   workshop.value=roomTexture(data)
  })
 }
 const walls={value:null},terminalReturn={value:false}
 let outside,apron,pad,terminalRoot,deck
 function facades(patches,levels,shaded){
  if(cinematic)deck=deckGrid(scene,plan,direction,sun.intensity,map.survey.value,shaded)
  returnApron(map.survey.value,plan,levels)
  apron=levels
  apron.terminalGrid=terminalGrid
  outside=bakeWalls(plan,patches.concat(exits(bays(plan),plan.terraces)),map.survey.value)
 }
 function terminal(root){
  if(terminalRoot===root)return
  terminalRoot=root
  const building=root.getObjectByName('hall').getObjectByName('low')
  pad=terminalLight(map.survey.value,direction,building)
  apron.writeTerminal(pad)
  if(walls.value)storeReturn(walls.value,pad,true)
 }
 function* prepareWalls(){
  let end=performance.now()+5
  while(outside){
   const q=outside.next()
   if(!q.done){
    if(performance.now()>=end){yield;end=performance.now()+5}
    continue
   }
   walls.value=q.value
   storeReturn(walls.value,apron)
   if(pad)storeReturn(walls.value,pad,true)
   outside=null
  }
 }
 const doorWidth={value:0},lockCar={value:0}
 const processLight={value:new T.Vector4()}
 const wallHeads={value:plan.lamps.map(p=>new T.Vector4(p.x,p.y,p.z+p.height-.7,
  (p.watts/30000)*SENSOR*5000/136000))}
 const rows=serviceRows(plan)
 const rowHeads={value:rows.map(p=>new T.Vector4(p.x,p.y,p.z,p.n*(p.span===5?-1:1)))}
 const rowAxes={value:rows.map(({yaw=0})=>new T.Vector2(Math.cos(yaw),Math.sin(yaw)))}
 const uniforms={wallHeads,rowHeads,rowAxes,doorWidth,lockCar,soilGrid,tourFlux:{value:result.texture},workshop,workLights,processLight,walls,beamCentre,terminalReturn}
 // The lining's light with the doors open was integrated for the Sun of
 // the building's own date. On other dates only its lamps count.
 uniforms.lockDay={value:direction.lit===undefined?1:0}
 uniforms.lockAtlas={value:embeddedLock()}
 uniforms.lockDirect={value:embeddedDirect()}
 uniforms.stripCount={value:3}
 uniforms.lockBoxEnds={value:lockBoxEnds}
 const fixtures=fixedUniforms(scene,plan.airlock)
 const grains=grainLight(sun,far,lookup,uniforms,siteLight),sheets=dustOcclusion(direction,renderer)
 // The card preparation can be interrupted. Retain the partially
 // integrated grid, and resume only when a desktop view needs it.
 function advance(budget=4){
  const end=performance.now()+budget
  while(!workshop.value&&performance.now()<end){
   const q=volume.next()
   if(q.done)workshop.value=q.value
  }
 }
 function* prepare(){
  while(!workshop.value){advance();yield}
  yield* prepareWalls()
 }
 let previousPass=-1,lastCells,lastCount
 const lastGrid=soilGrid.value.map(v=>v.clone()),lastFrame=new T.Matrix4(),panFrame={value:null}
 let lastNear,lastFar
 function update(eye,g,door=0,time=0,metres=0){
  // A seek can bypass the preview. Complete the same bake before the
  // first draw, so its exposure and both eyes always see the same field.
  if(outside)for(const _ of prepareWalls()){}
  processLight.value.set(arcOutput(time),shutter(time),trolleyX(time),bridgeY(time))
  doorWidth.value=4.7*door
  terminalReturn.value=!!(g.tourVR&&g.soft&&terminalRoot?.visible)
  lockCar.value=metres
  const fullRoom=!g.tourVR&&g.density>=2
  const nearLock=Math.abs(eye.x-plan.airlock.x)<13&&Math.abs(eye.y-plan.airlock.y)<7
  fixtures.update(nearLock&&g.tourVR)
  if(!workshop.value&&(fullRoom||nearLock))advance(fullRoom?3:1)
  workLights.value=(fullRoom||nearLock)&&!!workshop.value
  const cells=g.tourVR?40:64
  // Snap the survey to its own grid, not the two independently moving eyes.
  for(const v of soilGrid.value.slice(0,2)){
   const pitch=v.z/cells
   v.x=pitch*Math.round(eye.x/pitch)
   v.y=pitch*Math.round(eye.y/pitch)
  }
  map.depthReady.value=!!(sun.castShadow&&sun.shadow.map&&far.shadow.map)
  map.nearMap.value=sun.shadow.map?.texture??null
  map.farMap.value=far.shadow.map?.texture??null
  map.nearMatrix.value.copy(sun.shadow.matrix)
  map.farMatrix.value.copy(far.shadow.matrix)
  // Read the last completed solar map with its own transform, at the
  // current carriage position. Never use a map left behind by a seek.
  const {cabEnabled,cabCentre,cabAxes}=cabin.uniforms
  const beam=beamCentre.value
  const hadBeam=beam.w>0
  beam.w=0
  if(map.depthReady.value&&cabEnabled.value&&!nearLock&&!g.tourVR)
   projectCab(beam,beamUV.value,sun.shadow,cabCentre.value,cabAxes.value)
  const fine=g.level==='photoreal'
  sample.rays.value=fine?full:light
  sample.count.value=fine?96:48
  sample.cells.value=cells
  map.resolution.value=2*cells
  const drive=scene.userData.drive,body=drive.near||drive.root
  panFrame.value=body.matrixWorld
  body.updateMatrix()
  map.reflectorFrame.value.copy(body.matrix)
  // Only the solar gather depends on these inputs. Keep updating the
  // room, door and factory uniforms each frame, including during a stop.
  const pass=scene.userData.sunDepthPass
  if(hadBeam===(beam.w>0)&&pass===previousPass&&pass>0&&map.depthReady.value&&
     lastNear===map.nearMap.value&&lastFar===map.farMap.value&&
     lastCells===cells&&lastCount===sample.count.value&&lastFrame.equals(body.matrix)&&
     soilGrid.value.every((v,i)=>v.equals(lastGrid[i])))return
  previousPass=-1
  source.setSize(10*cells,2*cells+1)
  result.setSize(5*cells,layers*cells)
  const old=renderer.getRenderTarget()
  try{
   renderer.setRenderTarget(source);floor.render(renderer)
   renderer.setRenderTarget(result);sum.render(renderer)
   if(map.depthReady.value){
    lastFrame.copy(body.matrix)
    for(let i=0;i<lastGrid.length;i++)lastGrid[i].copy(soilGrid.value[i])
    lastCells=cells;lastCount=sample.count.value
    lastNear=map.nearMap.value;lastFar=map.farMap.value
    previousPass=pass
   }
  }finally{renderer.setRenderTarget(old)}
 }
 function tune(shader,metal=true,room=metal,road=false){
  if(metal)polishedEdges(shader)
  // SIGN_BACK is the stationary timetable at the last stop. Even its
  // nearest corner lies beyond the vehicle's interior projection. Keep
  // the outdoor light, dust, metal finish and both solar windows, but
  // don't compile the cabins and indoor emitters for this one receiver.
  const timetable=metal&&shader.defines?.SIGN_BACK
  if(timetable)room=false
  // All fittings in the pressure vessel and both occupied vehicles
  // have individual meshes. Instanced equipment can be in a workshop,
  // but it never enters the vessel. Reuse the existing instancing key.
  // Fired floors and printed shells are at least 20 m from the route.
  // The pedestrians always stay over 10 m from either car. Neither the
  // small cab crop nor its paired soil sample can reach these surfaces.
  const cabReceiver=room&&room!=='workshop'
  const pressure=cabReceiver&&!shader.instancing
  const headset=!!shader.defines?.TOUR_SOFT_SUN
  const shell=pressure&&headset
  // Only the seated shuttle suit stays west of the lock for its
  // entire use. The walking suit can still enter from the apron.
  const shuttleSeat=shell&&shader.defines.TOUR_SHUTTLE_SEAT
  // Only the close-up metal carries the numbered liner finishes.
  const liner=pressure&&metal&&(!headset||shader.defines.SURFACE_SCANS)
  // Only the fixed deck of the lock and the seated riders stay clear
  // of both industrial interiors. Pedestrians start inside the works.
  const industrial=room&&!(headset&&liner)&&(metal||room==='workshop'||room==='crew')
  const {factory,airlock:lock,hall}=plan
  // The second shadow camera is carried by a zero-power directional
  // light. Its depth is sampled by the *first* solar beam. Skip its
  // BRDF and those of work spots outside their cone or throw.
  shader.fragmentShader=shader.fragmentShader
   .replace('#include <lights_fragment_begin>',T.ShaderChunk.lights_fragment_begin)
   .replace(/(getSpotLightInfo\( spotLight,[\s\S]*?)(RE_Direct\( directLight,[^;]+;)/,
    '$1if(directLight.visible){$2}')
   // Skip the loop body as a whole. The lander's finish keeps local
   // values open around the BRDF call.
   .replace(/getDirectionalLightInfo\( directionalLight,[\s\S]*?(?=\}\s+#pragma unroll_loop_end)/,
    '\n#if NUM_DIR_LIGHT_SHADOWS < 2 || UNROLLED_LOOP_INDEX != 1\n$&\n#endif\n')
  Object.assign(shader.uniforms,uniforms)
  const indoor=industrial?`
    if(workLights){
     if(abs(bay.x)<35.&&bay.y> -92.&&bay.y<98.&&bay.z>=0.&&bay.z<26.){
      skyReturn+=indoorLight(bay,false,N,viewRay*mat3(viewMatrix),material.roughness);
     }
     vec3 vault=pos-vec3(${hall.x}.,${hall.y}.,${hall.z});
     vec3 cap=vec3(vault.x,max(abs(vault.y)-30.,0.),max(vault.z-8.,0.));
     bool apron=abs(vault.x)<9.&&vault.y< -46.&&vault.y>= -53.&&vault.z<13.;
     if((dot(cap,cap)<411.||apron)&&vault.z>=0.){
      // Outdoor soil is visible only through the open door. The
      // ceiling heads and the return from the apron are baked inside.
      skyReturn*=hallOpening(vault,N);
      vec4 overhead=indoorLight(vault,true,N,viewRay*mat3(viewMatrix),material.roughness);
      irradiance+=overhead.rgb;
      skyReturn.a+=overhead.a;
     }
    }else`:''
  const origin=`vec3(${lock.x}.,${lock.y}.,${lock.z})`
  // The rear plate is recessed past the liner. Stop at the actual
  // joint so the exterior cap still gets the outdoor field.
  const rearLimit=dryJoint(lock.length).toFixed(4)
  if(room||timetable)sheets.bind(shader)
  if(pressure){
   shader.fragmentShader=shader.fragmentShader
    .replace('IncidentLight directLight;',`$&
     vec3 lockPoint=cameraPosition-vViewPosition*mat3(viewMatrix)-${origin};
     vec4 lockDim=vec4(1.);
     vec3 stripVisible=vec3(1.);
     bool inLock=${shuttleSeat?'false':`lockPoint.x>${rearLimit}&&lockPoint.x<9.68&&abs(lockPoint.y)<3.94&&lockPoint.z>=-.04&&lockPoint.z<6.19`};
     if(inLock)lockPaths(lockPoint,geometryNormal*mat3(viewMatrix),lockDim,stripVisible);`)
    .replace('float solarVisibility(){',lockSun+(liner?vesselSun:'')+'\n$&')
  }
  if(room||timetable){
   // Behind an opaque sheet both direct lobes vanish. A rolled edge
   // and the individual facets of a pressed panel can still reflect
   // sunlight. Keep all of these, including the 0.18 glint shoulder.
   const facing=metal&&cabReceiver&&shader.fragmentShader.includes('float rollFraction=')?`
     beamFacing=${pressure?'inLock||':''}dot(geometryNormal,directLight.direction)>0.||
      dot(geometryClearcoatNormal,directLight.direction)>0.||rollFraction>0.
      ${shader.fragmentShader.includes('float bevelWeight=')?'||bevelWeight>0.':''}
      ${shader.fragmentShader.includes('if(machinery){')?'||(machinery&&dot(normal,directLight.direction)>-.18)':''};`:''
   const occlusion=pressure&&!shuttleSeat?`
     if(local.x<9.48&&local.x>${rearLimit}&&abs(local.y)<3.91&&local.z<6.17&&local.z>=-.04)
      vis=lockDisc(local,directLight.direction*mat3(viewMatrix),doorWidth/4.7,vis);`:''
   shader.fragmentShader=shader.fragmentShader.replace('if(receiveShadow)directLight.color*=solarVisibility();',`if(receiveShadow){
     vec3 local=cameraPosition-vViewPosition*mat3(viewMatrix)-${origin};${facing}
     ${pressure&&!metal?`
     #if defined(TOUR_SOFT_SUN) && defined(SUIT_CONTACT_SHADOW) && defined(OPAQUE) && defined(EVA_FILM)
      // Both the cloth and its coat multiply the solar term by the
      // positive incident cosine. The eye has an independent corneal
      // reflection. Keep it, and all paths inside the pressure lock.
      beamFacing=inLock||abs(vSuit.y-.78)<.001||dot(geometryNormal,directLight.direction)>0.;
     #endif
     #if defined(SUIT_CONTACT_SHADOW) && !defined(FLAT_SHADED)
      clothWindow=inLock&&abs(vSuit.y-.94)<.001;
     #endif`:''}
     ${shell?`
     // lockDisc returns its argument only if the opening admits sunlight.
     // A closed leaf or an opaque part of the frame needs no further test.
     float vis=-1.;${occlusion}
     if(vis<0.)vis=solarVisibility();`:`float vis=solarVisibility();${occlusion}`}
     ${pressure&&!metal?`
     #if defined(SUIT_CONTACT_SHADOW) && !defined(FLAT_SHADED)
      // At the limb of a sleeve the tangent plane also clips the
      // solar disc, even if the centre depth falls outside the mesh.
      if(clothWindow){
       float cosSun=dot(normalize(vNormal),directLight.direction);
       if(cosSun<${cabSpread})vis=min(vis,cabSegment(cosSun));
      }
     #endif`:''}
     ${liner?`if(inLock&&vFinish.x>=128.)
      vis=vesselSurface(local,directLight.direction*mat3(viewMatrix),doorWidth/4.7,vis,geometryNormal*mat3(viewMatrix));`:''}
     if(dustCount>0&&vis>0.)vis*=dustTransmission(local+${origin});
     directLight.color*=vis;
    }`)
  }
  // The surveyed apron already integrates diffuse return from soil and
  // buildings onto the road. Keep its rough specular return separate.
  if(road){
   shader.uniforms.panFrame=panFrame
   shader.vertexShader='uniform bool terminalReturn;\n'+shader.vertexShader
  }
  const courts=shader.defines?.SERVICE_COURTS
  const truss=courts&&deck&&shader.defines.SURFACE_SCANS
  if(truss){
   Object.assign(shader.uniforms,deck)
   shader.fragmentShader=deckLookup+shader.fragmentShader
  }
  const detail=truss?'lunarDeckVisibility(pos,nonPerturbedNormal*mat3(viewMatrix),viewRay*mat3(viewMatrix),material.roughness,metalnessFactor,skyReturn);':''
  // The steel deck extends past the pressure seal. Its lip and the
  // surrounding liner use the same fixed exterior survey at the joint.
  const walkField=headset&&room&&!liner&&!shader.defines?.LOCK_TYRE&&!road
  const outsideLight=road?'skyReturn.rgb+=trayReturn(pos,N);':(walkField&&metal?'skyReturn.rgb*=access.y;':'')+'skyReturn.rgb+=wallReturn(pos,N);'+detail+wallSpots+(courts?courtLight(plan.terraces):'')
  const field=road?'#define ROAD_RETURN\n'+receive+panFlux:receive+'uniform vec4 wallHeads['+plan.lamps.length+'],rowHeads['+rows.length+'];uniform vec2 rowAxes['+rows.length+'];\n'+wallShader+(courts?courtShader+'\n':'')
  if(cabReceiver)cabin.bind(shader)
  // The real-time walk has no multi-exposure wheel sweep. Keep the
  // instantaneous vehicle shadows and reserve this sampler for the soil.
  else if(road&&!cinematic)cabin.bind(shader,true)
  const cab=cabReceiver?'#define CAB_GROUND\nuniform bool cabEnabled;uniform vec3 cabCentre;uniform mat3 cabAxes;\n':''
  const fixed=shell&&(liner||shader.defines.LOCK_TYRE)
  const rooms=pressure?panelLight+(fixed?fixedVessel:industrial?roomFunctions:vesselFunctions):industrial?workshopFunctions:''
  shader.fragmentShader=(walkField?'#define TOUR_WALK_FIELD\n':'')+cab+field+rooms+'\n'+shader.fragmentShader.replace('#include <lights_fragment_maps>',`$&
   {
    vec3 viewRay=reflect(-geometryViewDir,geometryNormal);
    vec3 pos=cameraPosition-vViewPosition*mat3(viewMatrix);
    ${shell?`vec4 skyReturn;
    vec3 N=geometryNormal*mat3(viewMatrix);
    if(!inLock){
     skyReturn`:'vec4 skyReturn'}=incident(pos,geometryNormal*mat3(viewMatrix),viewRay*mat3(viewMatrix),material.roughness);
    // Repeated service strips are evaluated at the nearest real fixture.
    ${shell?'':'vec3 N=geometryNormal*mat3(viewMatrix);'}
    ${outsideLight}
    #ifdef CULTIVATION
     skyReturn*=cropWindow;
    #endif
    vec3 bay=pos-vec3(${factory.x}.,${factory.y}.,${factory.z});
    ${indoor} if(abs(bay.x)<34.&&abs(bay.y)<95.&&bay.z<24.){
     float sx=bay.x<0.?-1.:1.;
     float f=abs(bay.x)>21.?.0:1.;
     vec3 toward=vec3(sx*mix(31.94,10.68,f),7.*clamp(round(bay.y/7.),-12.,12.),mix(11.518,16.361,f))-bay;
     vec3 ray=normalize(toward);
     vec3 axis=normalize(vec3(sx*mix(.73,.63,f),f*.22,1.));
     float incidence=max(dot(N,ray),0.)*pow(max(0.,dot(ray,axis)),mix(5.,9.,f));
     // Single nearest 160 / 180 W head on low detail.
     float peak=mix(${(160*150*6/(2*Math.PI*136000)).toFixed(5)},${(180*150*10/(2*Math.PI*136000)).toFixed(5)},f);
     float edge=1.-smoothstep(84.,95.,abs(bay.y));
     skyReturn.rgb+=vec3(1.,.935,.816)*${SENSOR.toFixed(1)}*edge*incidence*peak/(1.35+dot(toward,toward));
    }
    ${shell?'}':''}
    ${pressure?`
    vec3 cabin=lockPoint;
    if(inLock){
     float open=doorWidth/4.7*lockDay;
     ${metal?`lockDim.x=vFinish.x>=128.?vExposure.x:mix(access.y,1.,.5+.5*N.z);`:''}
     skyReturn=lockLight(cabin,N,viewRay*mat3(viewMatrix),material.roughness,open,lockDim);
     if(cabin.z<.416&&abs(cabin.y)>2.3){
      float s=sign(cabin.y);
      vec3 d=cabin-vec3(2.*round(cabin.x*.5),s*3.005,.4155);
      float rr=max(.0004,dot(d,d));
      vec3 dir=d*inversesqrt(rr);
      float mu=dot(dir,normalize(vec3(0.,-s*.19,-.4155)));
      float spot=smoothstep(cos(.54),cos(.54*.4),mu);
      skyReturn.rgb+=vec3(1.,.41254,.05127)*${450*SENSOR/136000}*spot*max(0.,-dot(N,dir))/rr;
     }
     // Illuminated legends on the instrument binnacle, 240 cd/m².
     skyReturn.rgb+=panelLight(cabin,N,vec3(lockCar+.986,.39,1.297),vec3(-1.,0.,0.),.012,vec3(90.,240.,179.));
    }`:''}
    ${metal&&room&&!(headset&&liner)&&plan.lander?'if(workLights)'+cargoLighting(plan.pads[plan.lander.pad]):''}
    // The vehicle's lower-hemisphere bake masks open soil only. The
    // lock paths already include the chassis and crew. Reusing that
    // bake here also clips upward light on near-horizontal surfaces.
    irradiance+=skyReturn.rgb${!metal||walkField?'':pressure?'*(inLock?1.:access.y)':'*access.y'};
    radiance+=vec3(skyReturn.a*RECIPROCAL_PI);
   }`)
  if(liner)lockFinish(shader)
  if(fixed)fixtures.bind(shader,!!shader.defines.LOCK_TYRE)
  if(!road)siteReceiver(shader,siteLight)
 }
 const used=new WeakSet()
 function install(m){
  if(!m?.isMeshStandardMaterial||used.has(m))return
  used.add(m)
  const old=m.onBeforeCompile,key=m.customProgramCacheKey()
  m.customProgramCacheKey=()=>key+(m.userData.cabMatrix?'-tour-cabin':
   m.userData.room==='workshop'?'-tour-workshop':'-tour-return')
  m.onBeforeCompile=(shader,r)=>{
   old.call(m,shader,r)
   tune(shader,false,m.userData.room||(m.userData.optical?'crew':false),!!m.userData.plume)
   if(!m.userData.optical)return
   shader.fragmentShader='#define TOUR_IRRADIANCE\n'+shader.fragmentShader
   if(!m.userData.cabMatrix)return
   shader.uniforms.cabinFrame={value:m.userData.cabMatrix}
   shader.uniforms.cabinShadow={value:sun.shadow.matrix}
   shader.fragmentShader=shader.fragmentShader
    .replace('void main() {',cabinFlux+'\n$&')
    .replace('irradiance+=skyReturn.rgb;',`
    #if NUM_DIR_LIGHT_SHADOWS > 0
     if(abs(vSuit.y-.94)<.001){
      vec3 light=directionalLights[0].direction*mat3(viewMatrix);
      skyReturn.rgb+=directionalLights[0].color*cabReturn(pos,N,light);
     }
    #endif
    $&`)
  }
 }
 return {...(__QA__?{result,source,soilGrid}:{}),cabLight:cabin.update,tune,install,update,prepare,prepareRooms,grains,sheets,facades,terminal,survey:map.survey.value}
}
