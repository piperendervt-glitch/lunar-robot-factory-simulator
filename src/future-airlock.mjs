// The dry side is -X, the landing is +X. Heights are measured above the
// wheel track. Both end plates land on the last pressure-vessel stiffener.
import * as T from 'three'
import {box as B,cyl as C,rod as R,tilt,group,lathe,sheet,detailed} from './mesh.mjs'
import {steel,rim,alloy,dark,seal,foil,cloth,safety,white,edge,both,tau,beam,cable,ring} from './heavy-geometry.mjs'
import {weatherVertices} from './weather-vertices.mjs'
import {brokenBed} from './earth-surface.mjs'
import {SENSOR} from './exposure.mjs'
import {carSpec} from './future-car.mjs'
import {grouserCut,soleHeight} from './track-surface.mjs'
import {contactField,solarShader} from './shadows.mjs'
import {localLight} from './photo-light.mjs'

import {axis,halfDoor,travel,diffusers,lockPipes,lockLoads,dryJoint} from './future-airlock-spec.mjs'
import {fitVisibility} from './future-lock-atlas.mjs'
import {prepareShell,aislePaths} from './future-lock-fixed.mjs'
import {liveOptics,whiteNits,amberNits,stripImage} from './future-lock-fixtures.mjs'
import {digits} from './panel-layout.mjs'
const lining=[white,'d4d6d6','d7dad9','dcdddb','e0dfdb']
const amberGlass=0xff9d37

// A frosted cover over the brighter centre of each linear LED. The mean
// of (1-xﾂｲ)ﾂｳ(1-zﾂｲ)ﾂｲ across the rectangle is 128/525. Keep the integrated
// RGB output of the bake, including when the whole lens is subpixel.
// Let the camera's existing point-spread function handle the halo.
function amberLens(sh){
 sh.vertexShader='varying vec2 glassUV;\n'+sh.vertexShader.replace('#include <begin_vertex>',`$&
  glassUV=vec2(position.x-2.*round(position.x*.5),position.z-.579)/vec2(.034,.1635);`)
 sh.fragmentShader='varying vec2 glassUV;\n'+sh.fragmentShader.replace('#include <color_fragment>',`$&
  vec2 rim=max(vec2(0.),1.-glassUV*glassUV);
  float core=rim.x*rim.x*rim.x*rim.y*rim.y*(525./128.);
  float unresolved=smoothstep(.5,2.,length(fwidth(glassUV)));
  diffuseColor.rgb*=mix(vec3(.39,.19,.11),vec3(1.),unresolved)+
    vec3(.61,.81,.89)*core*(1.-unresolved);`)
}
// Put the axis of a turned part along X. The outer face of the vessel
// stays at diameter/2, including its end flanges.
const axial=(h,fn)=>group([0,0,h],tau/4,()=>tilt([0,0,0],tau/4,fn))
const around=(h,a,fn)=>tilt([0,0,h],a,fn)
export function pressureTube({length,diameter},height=axis,detail=true,pockets=false){
 const r=diameter/2,e=length/2,n=Math.round(e),pitch=length/n
 axial(height,()=>{
  // Leave a break at both spring lines for the sliding leaves. The
  // reinforced pocket housing bridges the cut in the pressure shell.
  if(pockets){
   ring(-e,e-.49,r-.046,.048,dark,64)
   // Terminate the shoulder skins on either side of the sliding yoke.
   // The outer flange and inner bulkhead are continuous across each slot.
   for(const [i,count,x] of [[39,18,e-.50],[10,12,e-.50],[7,3,e-.15],[22,3,e-.15]]){
    lathe([[x,r-.046],[e-.06,r-.046],[e-.06,r-.094],[x,r-.094]],
     steel,count,i*tau/64,count*tau/64)
   }
  }else ring(-e,e,r-.046,.048,dark,64)
  for(let i=0;i<=n;i++){
   const x=i*pitch-e-(pockets&&i===n?.052:0),b=Math.max(-e,x-.073),a=Math.min(e-(pockets&&i===n?.063:0),x+.073)
   ring(b,a,r,i&&i<n?.193:.285,steel,64)
   if(detail)ring(b+.012,a-.012,r-.169,.067,alloy,64)
  }
  if(!detail)return
  for(let i=0;i<n;i++){
   const x=i*pitch-e+.061
   // Folded, individually seated liners on the inside of each bay.
   for(let j=-2;j<10;j++){
    const d=tau/16,k=(i*11+j*7+16)%5
    const a=r-.119,b=r-.117,gap=.0024/a
    const end=x+pitch-(pockets&&i===n-1?.577:.122)
    // 4.8 mm of open joint, backed by the return 7 mm deeper in the
    // vessel. A smaller radius here would be a protruding bright strip.
    lathe([[end,b],[x,a]],lining[k],6,d*j+gap,d-2*gap)
    lathe([[end,b+.007],[x,a+.007]],'a2a5a4',1,d*j-.001, .002)
    // Captive heads sit just inside the folded corners. The backing is
    // segmented, so the washers follow the first or last chord.
    if(pockets)for(const t of [d*j+.021,d*(j+1)-.021]){
     const at=(l,u)=>[u*Math.cos(t),u*Math.sin(t),l]
     for(const l of [x+.091,end-.091]){
      R(at(l,a+.001),at(l,a-.005),.017,steel,8)
      R(at(l,a-.005),at(l,a-.009),.0105,alloy,6)
     }
    }
   }
  }
 })
}

function deck(e){
 const pitch=e/6
 for(let i=0;i<12;i++){
  const x=pitch*(i-5.5)
  for(let j=-2;j<=2;j++){
   const y=1.266*j
   for(const s of both){
    // Flush retaining studs, with the polished tie slots outside the wheel tracks.
    for(const t of both)C(x+s*(pitch/2-.061),y+t*.554,.001,.016,.004,dark,6)
    if(!j)continue
    const u=x+.261*s
    B(u,y+Math.sign(j)*.43,.003,.214,.087,.008,dark,.037)
    B(u,y+Math.sign(j)*.43,.009,.123,.016,.011,rim)
   }
  }
  for(const s of both){
   B(x,s*1.852,.003,pitch-.032,.046,.008,'c9c9c2')
   if(i%2===0)B(x,s*1.775,.003,.52,.053,.008,safety)
   for(let k=0;k<14;k++)B(x+(k-6.5)*pitch/14,2.662*s,.004,.032,.776,.01,edge)
  }
 }
 for(const s of both){
  for(const z of [.065,1.093])for(const side of both){
   const from=side*2.5,to=side*(e-1.06),y=2.14*s
   if(z<1){
    B((from+to)/2,y,z,Math.abs(to-from),.093,.129,edge)
    for(let i=0;i<=5;i++){
     const x=from+(to-from)*i/5
     B(x,y,.076,.168,.17,.148,steel,.017)
     C(x,y,.543,.031,1.086,alloy,8)
     for(const t of both)C(x+.063*t,y,.151,.013,.014,rim,6)
    }
    R([from,y,.592],[to,y,.592],.019,steel,8)
   }else{
    R([from,y,z],[to,y,z],.034,safety,10)
    // The top of the rail is polished where crew steady themselves
    // stepping around a pallet or disengaging a deck strap.
    for(const u of [2.84,5.27,6.12,8.53]){
     const x=u*side,span=.078+.05*Math.cos(11*u+s)
     for(const a of [-.54,0,.54]){
      const dy=.026*Math.sin(a),h=z+.027*Math.cos(a)
      R([x-span,y+dy,h],[x+span*(1-.48*a),y+dy,h],.009,a?'8d765c':alloy,6)
     }
    }
   }
  }
  // Longitudinal keyways pick up the transverse guides beyond the tread.
  for(const a of [-1,1])B(0,s*2.004+a*.039,.007,2*e-.82,.034,.017,rim)
 }
 B(e-.219,0,.004,.431,4.165,.011,steel)
 for(let i=0;i<7;i++)B(e-.064-i*.05,0,.014,.018,4.11,.01,rim)
}

// Thin deposits from the previous cargo runs sit on the steel, outside
// the terrain archive. Reuse the tyre's signed print and contact profile,
// evaluated on the floor panels themselves, including the shallow lips.
function sill(e,kit){
 const o=kit.mesh(()=>{
  B(0,0,-.091,e*2,6.38,.166,'7e807c')
  const pitch=e/6
  for(let i=0;i<12;i++)for(let j=-2;j<=2;j++){
   B(pitch*(i-5.5),1.266*j,-.013,pitch-.005,1.261,.026,
    ['90928f','989995','979896','939593'][(2*i+j+4)%4],.011,.001)
  }
 },false)
 const contact=contactField()
 // The green channel is a transfer print of a loaded sole. On steel
 // only the powder changes, so retain contact fraction, not depth.
 const n=96,texels=new Uint8Array(n*n*2),pitch=2*Math.PI*carSpec.radius/32
 const load={roll:.32,lean:-.43,phase:1.5}
 const depth=-soleHeight(.0315*4-.128,.51*.078,2)
 for(let i=0;i<n;i++)for(let j=0;j<n;j++){
  const u=((i+.5)/n-.5)*pitch*1.1/carSpec.radius,v=Math.abs((j+.5)/n-.5)*.8
  const cut=Math.max(grouserCut(u,v),grouserCut(u+pitch*1.1/carSpec.radius,v),grouserCut(u-pitch*1.1/carSpec.radius,v))
  const x=((i+.5)/n-.5)*.40,y=((j+.5)/n-.5)*.24
  const stamp=-soleHeight(x,y,2,load)/depth
  texels[2*(i+j*n)]=Math.round(255*cut)
  texels[2*(i+j*n)+1]=Math.round(255*Math.max(0,Math.min(1,stamp)))
 }
 const texture=new T.DataTexture(texels,n,n,T.RGFormat)
 texture.magFilter=T.LinearFilter
 texture.minFilter=T.LinearMipmapLinearFilter
 texture.generateMipmaps=true
 texture.wrapS=T.RepeatWrapping
 texture.needsUpdate=true
 const plate=o.material=new T.MeshStandardMaterial({vertexColors:true,metalness:.08,roughness:.72})
 plate.userData.hardware=true
 plate.userData.room=true
 const track=Math.abs(carSpec.wheels[0][1])
 // Keep the wheel shadow intersections local to this material. The
 // same openings in the cargo deck are used by both signs of y.
 plate.defines.LOCK_TYRE='vec4('+[Math.abs(carSpec.wheels[0][0]),track,carSpec.radius,carSpec.tread/2].join(',')+')'
 plate.onBeforeCompile=sh=>{
  sh.uniforms.plateMark={value:texture}
  // The interior may link one frame before the survey creates the
  // terrain material. Resolve the same regolith map on first draw.
  sh.uniforms.sillSoil={get value(){return kit.terrain?.map??texture}}
  sh.vertexShader='varying vec3 vWorld;\n'+sh.vertexShader.replace('#include <begin_vertex>','$&\nvWorld=position;')
  sh.fragmentShader=stripImage+'varying vec3 vWorld;uniform sampler2D plateMark,sillSoil;\n'+sh.fragmentShader.replace('#include <color_fragment>',`$&
   float edge=abs(vWorld.y)-${track};
   vec2 tread=vec2(vWorld.x/${pitch},.5+edge/${carSpec.tread});
   float cut=texture2D(plateMark,tread).r;
   vec2 q=vWorld.xy;
   vec2 filterSize=fwidth(q);
   float dust=texture2D(sillSoil,q*vec2(.47,1.19)).g-.58;
   float pass=1.-smoothstep(.18,.27,abs(edge)+.009*dust);
   float bank=1.-smoothstep(.01,.071,abs(abs(edge)-.237)+.009*dust);
   float used=.73+.18*sin(1.43*vWorld.x+2.15*vWorld.y)+.09*dust;
   // The wire weave polishes two crossing sets of scratches. Fines
   // swept off these bands collect at the edges and inside the lip.
   vec2 meshUV=vec2(vWorld.x+edge,vWorld.x-edge)*357.;
   float weave=(sin(meshUV.x)+sin(meshUV.y))*.5*(1.-smoothstep(1.,4.,length(fwidth(meshUV))));
   float swept=pass*used*(.31+.46*cut+.12*weave);
   float grit=texture2D(sillSoil,q*.12).r;
   float streak=sin(vWorld.y*13.+sin(vWorld.x*2.4))*.13+.22*dust+.24*grit;
   float ingress=smoothstep(5.4,10.,vWorld.x+.64*streak)*(1.-smoothstep(2.,2.6,abs(vWorld.y)));
   float deposit=clamp((ingress+bank*.7)*(.6+streak)*(1.-swept),0.,1.);
   // The wiper clears the crown but leaves fines at the edge of
   // its stroke and packed in the 5 mm joints between floor plates.
   vec2 platePitch=vec2(${e/6},1.266);
   vec2 joint=abs(mod(q+vec2(.5*platePitch.x,0.),platePitch)-.5*platePitch);
   vec2 line=(1.-smoothstep(vec2(.003),.018+filterSize*.5,joint))*.018/(.018+filterSize);
   float valley=max(line.x,line.y);
   float wiper=abs(abs(q.y)-1.57+.19*(grit-.58)+.06*sin(q.x*2.3));
   float banked=1.-smoothstep(.045,.21,wiper+.13*dust);
   deposit=clamp(deposit*(.87+dust)+(.31*banked+.24*valley)*(.6+grit),0.,1.);
   // Walks from the threshold to each boarding step. The loaded toe
   // twists outwards, leaving a broken print which fades along the deck.
   float lane=sign(q.y),pace=lane>0.?.58:.63;
   float stepNo=round((9.21-q.x)/pace);
   float side=2.*mod(stepNo,2.)-1.;
   float turn=.13*side+.12*sin(stepNo*2.78+lane);
   vec2 heel=vec2(9.21-pace*stepNo+.046*cos(stepNo*4.2),
    1.656+.123*side+.064*sin(stepNo*1.31+lane));
   vec2 toe=heel-vec2(q.x,abs(q.y));
   mat2 foot=mat2(1.,turn,-turn,1.);
   vec2 printUV=foot*toe/vec2(.40,.24)+.5;
   // Differentiate the continuous floor, not the jump between steps.
   vec2 dx=foot*dFdx(vec2(q.x,abs(q.y)))/vec2(.40,.24);
   vec2 dy=foot*dFdy(vec2(q.x,abs(q.y)))/vec2(.40,.24);
   float sole=textureGrad(plateMark,clamp(printUV,0.,1.),dx,dy).g;
   if(stepNo<0.||any(greaterThan(abs(printUV-.5),vec2(.5))))sole=0.;
   sole*=smoothstep(-4.,6.,q.x)*(1.-smoothstep(.025,.068,length(filterSize)));
   // Lugs transfer dry fines where the sole is loaded. In the deep
   // powder at the entrance they lift fines off the plate instead.
   float drag=texture2D(sillSoil,q*vec2(.13,3.9)).g-.58;
   deposit=mix(deposit,1.-smoothstep(.45,.83,ingress),sole*clamp(.6+.4*dust+.2*drag,0.,1.));
   vec3 steel=diffuseColor.rgb*(1.-.56*swept+.49*drag+.28*dust);
   diffuseColor.rgb=mix(steel,vec3(.116,.11,.099),deposit)*(1.-.52*valley);`)
   .replace('#include <roughnessmap_fragment>',`$&
    roughnessFactor=mix(clamp(.43-.22*swept+.16*drag+.09*dust,.23,.59),.92,deposit);`)
   .replace('#include <lights_fragment_end>',`$&
    // Broad reflected strips on dry, abraded metal. Loose powder in
    // the grooves masks the polished lobe. Only the directional image
    // is added here, the bake already carries the diffuse irradiance.
    if(inLock&&deposit<1.){
     vec3 r=reflect(-geometryViewDir,geometryNormal)*mat3(viewMatrix);
     float nv=clamp(dot(geometryNormal,geometryViewDir),0.,1.);
     float alpha=material.roughness*material.roughness;
     vec2 spread=max(vec2(.025),alpha*vec2(1.,max(.19,nv)));
     vec3 fresnel=mix(material.specularColor,vec3(1.),pow(1.-nv,5.));
     vec3 glint=fresnel*stripImage(vWorld,r,spread,stripVisible);
     // The low amber strips subtend a much larger vertical angle.
     // Integrate two Gauss samples over each of the nearby lenses.
     if(abs(q.y)>1.35&&abs(q.y)<3.005){
      const vec3 emission=vec3(${new T.Color(amberGlass).multiplyScalar(SENSOR*amberNits/136000).toArray().join()});
      const float area=.068*.327;
      ${sh.defines?.TOUR_SOFT_SUN?aislePaths:`
      for(int i=-4;i<=4;i++){
       vec3 lamp=vec3(2.*float(i),3.005*lane,.579);
       if(abs(lamp.x-q.x)>5.)continue;
       float visible=lockPath(vWorld+vec3(0.,0.,.006),lamp,.096);`}
       for(int j=0;j<2;j++){
        vec3 delta=lamp-vWorld;
        delta.z+=(j==0?-.5:.5)*.327/sqrt(3.);
        float rr=dot(delta,delta);
        vec3 dir=delta*inversesqrt(rr);
        vec3 L=mat3(viewMatrix)*dir;
        float areaCos=.5*area*lane*dir.y*max(0.,dot(geometryNormal,L));
        glint+=emission*visible*areaCos/(rr+area/3.14159)*BRDF_GGX(L,geometryViewDir,geometryNormal,material);
       }
      }
     }
     reflectedLight.directSpecular+=glint*(1.-deposit)*(1.-valley);
    }`)
  solarShader(sh)
  localLight(sh,plate)
  contact.bind(sh,true)
 }
 let last
 function follow(x){
  x=Math.min(e+4,x)
  if(last===x)return
  last=x
  const samples=[]
  for(const [dx,y] of carSpec.wheels){
   for(const side of [-1,0,1])samples.push([x+dx,y+side*carSpec.tread*.32,0,.13,.98])
  }
  contact.plate(x,0,samples)
 }
 follow(0)
 return {o,follow}
}

// Numbered isolation points. The metal tabs hang from clamps and
// face back along the aisle, readable even on a non-emissive plate.
function pipeTag(x,y,z,d){
 B(x,y,z,.018,.325,.167,'ac7126',.014)
 B(x-.012,y,z,.012,.298,.147,'dbcc9f')
 for(const [j,code] of [0,d].entries()){
  const u=y+(.5-j)*.098,mask=digits[code]
  for(const [bit,h] of [[1,1],[64,0],[8,-1]])if(mask&bit)
   B(x-.021,u,z+h*.05,.008,.064,.013,'22282c')
  for(const [bit,a,b] of [[2,-1,1],[4,-1,-1],[16,1,-1],[32,1,1]])if(mask&bit)
   B(x-.021,u+.03*a,z+.025*b,.008,.013,.042,'22282c')
 }
}
// The pipes nest inside the stiffeners, held clear of the service walk.
function runs(e,r,archive){
 const end=e-.64
 for(const s of both){
  for(const [i,x] of [3.17,7.19].entries()){
   const y=s*3.33,h=axis+.374
   B(x,s*3.45,h-.095,.038,.171,.263,steel)
   pipeTag(x,y,h-.178,(s<0?2:6)+i)
  }
  for(const [i,{angle:a,radius:u,distance:y}] of lockPipes.entries()){
   around(axis,s>0?a:tau/2-a,()=>{
    // The sunlit bank casts an almost axial shadow. Keep every old
    // corner and add evenly spaced samples of the same turned radius.
    function turned(left,right,radius,tint,n){
     let sides=n
     if(s>0&&detailed){
      archive.push(n)
      sides=n*Math.ceil(96/n)
     }
     R([left,y,0],[right,y,0],radius,tint,sides)
    }
    turned(-end,end,u,[cloth,edge,'68727b',alloy,seal][i],24)
    if(!i)for(let j=-10;j<=10;j++){
     const x=j*.84+.18
     turned(x-.013,x+.013,u+.004,alloy,20)
    }
    for(let j=-4;j<=4;j++){
     const x=j*e/5
     turned(x-.046,x+.046,u+.021,j%2?steel:rim,10)
     if(!i)B(x,r-.289,.602,.078,.181,1.577,steel)
    }
    // Bolted couplings leave a break between removable sections.
    for(const x of [-6.45,.927,5.53])for(const t of both){
     turned(x+.012*t,x+.06*t,u+.043,i===4?dark:steel,10)
     turned(x+.061*t,x+.102*t,u+.007,'524a41',12)
     if(i<3)turned(x+.108*t,x+.183*t,u+.004,['a67638','455f6e','84432c'][i],16)
    }
   })
  }
  for(const a of [.704,1.34])around(axis,s>0?a:tau/2-a,()=>{
   B(0,r-.336,0,2*end,.223,.385,dark)
   for(const i of [-1,0,1])R([-end,r-.425,.115*i],[end,r-.425,.115*i],.048,i?foil:edge,8)
   for(let i=-9;i<=9;i++)B(i,r-.476,0,.047,.045,.404,alloy)
  })
  for(const x of diffusers.stations)for(const a of diffusers.angles){
   const b=s>0?a:tau/2-a
   around(axis,b,()=>{
    B(x,r-.318,0,1.773,.184,.354,dark,.034)
    B(x,r-.405,0,1.707,.054,.289,alloy)
    for(const t of both)B(x+.72*t,r-.445,0,.057,.146,.346,edge)
   })
  }
  for(let i=-4;i<=4;i++){
   const x=i*e/5
   for(let j=0;j<6;j++){
    const a=.054+.295*j
    around(axis,s>0?a:tau/2-a,()=>{
     B(x,r-.23,0,.123,.048,.157,edge)
     for(const t of both)R([x,r-.253,.05*t],[x,r-.276,.05*t],.018,rim,6)
    })
   }
   // Cable tray and recessed aisle lights low on the side wall.
   B(x,3.31*s,.756,.148,.354,1.598,'68727b',.01,.005)
   B(x,3.139*s,.746,.114,.092,1.49,steel)
   B(x,3.072*s,.579,.123,.109,.46,edge,.011)
  }
  for(const z of [1.58,1.711])R([-end,3.402*s,z],[end,3.402*s,z],.052,z<1.6?cloth:seal,16)
  for(const x of [-7.36,3.9]){
   B(x,3.45*s,1.048,.855,.408,1.782,edge,.048,.026)
   B(x,3.236*s,1.062,.781,.056,1.677,'d4d6d6',.012)
   // The latch is on the aisle side. Gloves dull the paint around
   // it and tool bags strike the lower half of the cabinet.
   B(x+.247,3.206*s,.948,.124,.018,.287,'928e81',.015)
   B(x+.251,3.186*s,.948,.064,.025,.179,dark,.014)
   B(x+.251,3.158*s,.948,.025,.051,.124,alloy)
   for(let j=0;j<5;j++){
    const u=x-.24+.16*Math.sin(j*3+x),z=.36+.018*j
    R([u,3.206*s,z],[u+.15+.055*j,3.206*s,z+.027],.004,'65594a',4)
   }
   for(let i=0;i<6;i++)B(x,3.202*s,.534+i*.042,.603,.031,.018,dark)
   for(let i=-1;i<=1;i++){
    const u=x+.219*i
    R([u,3.234*s,1.32],[u,3.148*s,1.32],.084,steel,10)
    cable([[u,3.165*s,1.32],[u,3.04*s,1.381],[u,3.023*s,1.967],
     [u,3.153*s,2.164],[u,3.53*s,axis+.375]],.026,i?seal:foil)
   }
  }
 }
}

function pallets(){
 for(const [x,s,stacks] of lockLoads)cargoPallet(x,s*2.679,s,stacks)
}
export function cargoPallet(x,y,s,stacks){
  B(x,y,.126,1.98,.816,.082,edge,.033)
  for(const i of [-1,0,1])B(x+i*.752,y,.048,.119,.802,.096,steel)
  for(let i=0;i<stacks;i++)for(const t of both){
   const u=x+t*.484,z=.461+.586*i
   B(u,y,z,.89,.717,.576,(s*t>0)?cloth:'c2c4c2',.058,.027)
   B(u,y,z+.218,.922,.752,.026,dark,.033)
   for(const j of both){
    const v=u+j*.331
    B(v,y,z,.054,.744,.586,edge,.008)
    B(v,y-s*.372,z-.11,.077,.022,.116,steel)
   }
   B(u,y-s*.358,z,.247,.029,.112,dark)
   B(u,y-s*.384,z+.034,.184,.043,.025,rim)
  }
}

// The removable armour faces outwards (+X). The drive picks up the
// trailing corner of the leaf through a slot in the pocket roof.
function nut(x,y,z,r=.035){
 R([x-.006,y,z],[x+.014,y,z],r*1.6,'191d20',8)
 R([x+.013,y,z],[x+.038,y,z],r,'88837b',6)
}
function pocket(e,s){
 const y=3.71*s
 // Removable trays between the two vertical channels. Only the torque
 // box above the inspection doors takes a diagonal brace.
 for(const [a,b,z,h,c] of [
  [2.77,4.86,.376,.755,'383533'],[2.77,4.86,1.088,.611,'464441'],
  [2.77,s>0?3.39:4.05,2.141,1.413,'343537'],
  [s>0?3.42:4.08,4.86,2.141,1.413,s>0?'484947':'4f5356'],
  [2.77,4.86,3.554,1.254,'3e4347'],[2.77,4.86,4.425,.438,'303535']
 ]){
  const mid=(a+b)*.5*s
  const x=e-.02+.012*Math.sin(5*z+s*2*b)
  group([x,mid,z],.008*Math.sin(z*5+s*4),()=>B(0,0,0,.083,b-a,h,c,.029,.018))
  for(const t of both)for(const u of both)nut(x+.043,mid+t*((b-a)*.5-.103),z+u*(h*.5-.101),.028)
 }
 for(const z of [.777,1.421,2.888,4.203]){
  B(e+.024,3.815*s,z,.133,2.087,.061,'272a2d')
  B(e+.102,3.815*s,z,.034,2.077,.083,'595d61',.009)
 }
 for(const z of [.214,.387,.56])B(e+.057,3.814*s,z,.09,1.44,.062,'252524',.025)
 for(const u of [2.671,4.936]){
  B(e+.022,u*s,2.299,.143,.176,4.759,'222427')
  B(e+.102,u*s,2.299,.041,.135,4.759,'53555a')
  for(const z of [.208,.777,1.421,2.888,4.203,4.536])nut(e+.124,u*s,z)
 }
 beam([e+.051,2.895*s,3.064],[e+.051,4.736*s,4.044],.132,.174,'202326')
 beam([e+.117,2.895*s,3.064],[e+.117,4.736*s,4.044],.039,.119,'595959')
 for(const [u,z] of [[2.918,3.089],[4.71,4.031]]){
  B(e+.123,u*s,z,.071,.322,.233,edge,.023)
  nut(e+.16,u*s,z,.051)
 }
 // A local service disconnect on one wing, filtered vents on the other.
 if(s>0){
  B(e+.056,4.104,2.118,.122,.993,.763,'262928',.035,.021)
  for(let i=-2;i<=2;i++)B(e+.143,4.104,2.115+i*.138,.104,.912,.051,'51525a',.011)
 }else{
  B(e+.089,-3.399,2.165,.192,.812,1.073,'292b2e',.044,.023)
  B(e+.175,-3.399,2.227,.058,.757,.887,'51585d',.021,.011)
  B(e+.203,-3.593,2.198,.051,.102,.377,'212426',.019)
  B(e+.228,-3.593,2.231,.04,.064,.184,'a86644')
  for(const t of both)cable([[e+.085,-3.39+t*.153,1.66],[e+.085,-3.39+t*.153,1.565],
   [e+.085,-3.4+t*.096,1.513],[e+.063,-3.4+t*.096,1.463]],.027)
 }
 // A replaceable clamp with a capture pin for each seal segment.
 B(e+.004,2.424*s,2.351,.124,.122,4.664,'6d4a33')
 for(let i=0;i<6;i++){
  const z=.411+.753*i
  B(e+.054,2.538*s,z,.164,.31,.285,'2a2d31',.042,.013)
  for(const t of both)B(e+.136,2.559*s,z+.111*t,.148,.307,.056,'62666c',.021)
  C(e+.142,2.516*s,z,.053,.354,safety,10)
  C(e+.142,2.516*s,z+.153,.074,.035,'373735',10)
 }
}
function drive(e,s){
 const x=e+.06,z=4.987
 B(e-.089,3.721*s,4.791,.164,2.786,.1,'353739')
 B(e+.042,3.656*s,4.79,.164,2.915,.067,steel)
 R([x,1.778*s,z],[x,5.021*s,z],.056,'454648',12)
 // Flexible boots at the reduction drive, with the guide exposed.
 for(let i=0;i<7;i++){
  const y=1.804+i*.043
  R([x,y*s,z],[x,(y+.028)*s,z],.087,i%2?dark:seal,10)
 }
 for(const u of [1.774,4.985]){
  B(e-.006,u*s,z,.332,.228,.391,'36393d',.041,.027)
  B(e+.147,u*s,z,.088,.187,.301,'67666a',.019)
  for(const t of both)nut(e+.189,u*s,z+t*.089,.024)
 }
 R([e+.011,.492*s,z],[e+.011,1.654*s,z],.181,'313437',20)
 for(const u of [.54,.671,1.284,1.476,1.608]){
  R([e+.011,u*s,z],[e+.011,(u+.05)*s,z],.202,u===1.476?safety:'626869',16)
 }
 for(let i=-2;i<=2;i++){
  const a=.432*i
  B(e+.011+.177*Math.cos(a),s*.99,z+.177*Math.sin(a),.045,.552,.018,edge)
 }
 cable([[e+.009,.87*s,5.141],[e+.009,.905*s,5.379],[e+.009,.797*s,5.494],
        [e+.009,.325*s,5.494]],.043,'2e3133')
}
// Make the round flange converge on a chamfered opening. The radial load
// path is continuous behind both door pockets, including the soffit.
function coaming(e,r){
 const n=64
 const contour=(x,offset,outer=false)=>Array.from({length:n+1},(_,i)=>{
  const a=tau*i/n,c=Math.cos(a),s=Math.sin(a)
  const d=outer?r+offset:Math.min((halfDoor+offset)/Math.abs(c),(2.30+offset)/Math.abs(s),
   (4.31+offset*1.4142)/(Math.abs(c)+Math.abs(s)))
  return [x,d*c,axis+d*s]
 })
 const back=e-.51,fore=e-.078
 for(const x of [back,fore]){
  const row=[contour(x,-.027,true),contour(x,0)]
  sheet(x===fore?row:row.reverse(),x===fore?dark:steel)
  const dir=x===fore?1:-1
  const steps=[[.372,edge],[.282,'d4d6d6'],[.114,dark],[.077,rim],[.053,seal]]
  for(let i=0;i<steps.length;i++){
   const [w,m]=steps[i],v=steps[i+1]?.[0]??0
   const u=x+dir*(.017-.029*w)
   const band=[contour(x,w),contour(u,w),contour(u,v)]
   if(!v)band.push(contour(x,v))
   sheet(dir===1?band:band.reverse(),m)
  }
  for(let i=0;i<34;i++){
   const a=tau*i/34,y=(r-.32)*Math.cos(a),z=axis+(r-.32)*Math.sin(a)
   R([x,y,z],[x+.024*dir,y,z],.036,rim,6)
  }
 }
 // Stop the lining short of the two slots through which the leaves retract.
 for(const [a,b] of [[back,e-.429],[e-.116,fore]])sheet([contour(b,0),contour(a,0)],dark)
 B(e-.276,0,-.141,.494,10.066,.111,edge)
 B(e-.466,0,4.741,.121,10.066,.111,edge)
 B(e-.092,0,4.741,.135,10.066,.111,edge)
 B(e-.281,0,4.741,.278,4.172,.111,edge)
 for(const s of both){
  const y=3.71*s
  // Recessed wing walls take the lateral pressure of the backfill and
  // provide continuous bearing for the sliding-door receiver.
  for(let i=0;i<5;i++){
   const u=e-1.49-2*i
   B(u,s*4.995,2.232,2.004,.144,4.985,'62605d',.021)
   B(u,s*4.995,4.718,2.017,.231,.096,steel)
   B(u+.9,s*5.076,2.19,.119,.114,4.927,dark)
   for(let j=1;j<=4;j++)B(u,s*5.079,j*.929,1.96,.024,.037,'454b50')
   if(i<3)beam([u-.778,s*5.102,.047],[u+.742,s*5.102,4.7],.132,.128,edge)
  }
  B(e-.509,y,2.29,.117,2.711,4.934,dark,.036)
  B(e-.088,y,2.29,.083,2.711,4.934,seal,.036)
  B(e-.276,s*5.025,2.29,.471,.105,4.913,steel,.029)
  pocket(e,s)
  drive(e,s)
 }
 B(e-.018,0,5.239,.327,1.008,.887,'262827',.047,.021)
 B(e+.154,0,5.239,.047,.935,.827,'4c5255',.019,.01)
 for(let i=-2;i<=2;i++)B(e+.183,0,5.276+i*.086,.052,.597,.043,'272a2b')
 for(const t of both)for(const u of both)nut(e+.177,.387*u,5.239+.344*t,.023)
}

// The road height field is single-valued, so cannot represent the top
// of an excavated-and-backfilled tunnel. Reuse the terrain material and
// bedding attributes on the upper surface. Beyond each return the loose
// fill tapers down into the existing cut; neither surface crosses the bore.
export function cover(spec,kit){
 const r=spec.diameter/2,xEnd=spec.length/2-.46
 const xyz=[],uv=[],bed=[],index=[],n=152,m=124
 function vertex(x,y,z,h){
  xyz.push(x,y,z)
  uv.push((spec.x+x)/140+.5,(spec.y+y)/140+.5)
  bed.push(Math.max(0,h),0,0,0)
 }
 for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
  const x=xEnd-(n-i)*.25,u=(j-m/2)*.25
  const y=Math.abs(u)===5.25?Math.sign(u)*5.034:u,v=Math.abs(y)
  const X=spec.x+x,Y=spec.y+y,D=xEnd-x
  const cap=Math.max(4.658,axis+Math.sqrt(Math.max(0,r*r-y*y))-.064)
  const crest=Math.min(7.06+.069*D,cap+.255*D,4.662+.251*D+.432*(5-v))
  const depth=Math.min(1,D*.35),slope=y<0?.447:.513
  const eroded=.156*Math.sin(.64*x+.751*y)+.172*Math.sin(.734*x-.731*y)+
   .281*Math.sin(.355*x+.655*y)+.083*Math.cos(2.88*x+1.47*y)*Math.sin(.58*y)
  // Material shed off the two wing walls collects in lobes between
  // successive tipping points. Round the toe into the surveyed slope;
  // taper this correction to zero under both buried edges of the mesh.
  const apron=Math.max(0,Math.min(1,(v-5)*.73,(D-.28)*.52,(38-D)*.4,(15.5-v)*.42))
  const run=y<0?6.41:9.72
  const lobe=Math.exp(-(((D-run+.41*(v-5))/5.63)**2+((v-8.46)/3.81)**2))
  const flank=v>5?slope*D+.173*(v-5)-.214+eroded*depth:Infinity
  const wallTop=4.66+.532*(5-v)+.227*Math.max(0,D-10)
  const roof=Math.min(crest,wallTop,12.3-.577*v)+apron*(1.02*lobe+.53*eroded)
  const soften=Math.max(0,2.13-Math.abs(roof-flank))
  const z=Math.min(roof,flank)-soften*soften/8.52
  // At the edge of the pressure ring, keep the last few cm inside the
  // outer flange. The horizontal sample spacing is the same on both toes.
  const rise=kit.ground(X,Y)-spec.z
  const toe=Math.max(0,.96-Math.abs(rise-z))
  const h=z+brokenBed(X,Y,z-rise)+(.091*Math.sin(.89*x+.37*y)*Math.sin(.44*x-.63*y)+
   (v>5?.34*eroded:0))*depth+apron*(toe*toe/3.84+.089*Math.sin(2.17*x+.54*y)*Math.cos(1.18*y-.37*x))
  const k=xyz.length/3
  vertex(x,y,h,h-rise)
  if(i&&j)index.push(k-n-2,k-n-1,k,k-n-2,k,k-1)
 }
 // Fine material swept out of the pocket and off the threshold, with
 // two different banks and a clear central track.
 for(const side of both)for(let j=0;j<=44;j++)for(let i=0;i<=8;i++){
  const x=spec.length/2-.048+i*.091,y=(side*4.5+(j-22)*.094)
  const v=Math.abs(y)-2.46,tip=.206+.103*Math.sin(.94*y)+.084*Math.sin(5.61*y)
  const h=Math.min(v*.38,tip-.49*(x-spec.length/2),.47*(4.555-v))+
   .021*Math.sin(21*y+3*x)+.009*Math.sin(27*x+43*y)
  const k=xyz.length/3
  vertex(x,y,h,h)
  if(i&&j)index.push(k-10,k-9,k,k-10,k,k-1)
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 g.setAttribute('bedForm',new T.Float32BufferAttribute(bed,4))
 g.setAttribute('disturbed',new T.Float32BufferAttribute(bed.filter((_,i)=>i%4===0),1))
 g.setIndex(index);g.computeVertexNormals()
 const soil=new T.Mesh(g,kit.terrain)
 soil.receiveShadow=soil.castShadow=true
 return soil
}

function leaf(e,s){
 const x=e-.273,y=1.212*s
 // Pusher scuffs end short of the rubber seal. The lower armour
 // catches thrown soil while the leaves retract into the pockets.
 for(let j=0;j<9;j++){
  const u=y+.441*Math.sin(j*8+s),z=.193+.034*j+.039*Math.cos(j*s+2)
  R([x-.097,u-.42,z],[x-.097,u+.31+.14*Math.cos(j),z+.036],.006,j%3?'867868':'6d655b',5)
 }
 for(const u of [.33,2.094]){
  B(x-.115,u*s,1.75,.057,.167,.463,'626262',.022)
  B(x-.151,u*s,1.75,.033,.088,.298,'38332e',.012)
  for(const h of [1.66,1.84])R([x-.159,u*s,h],[x-.184,u*s,h],.029,alloy,8)
 }
 B(x,y,2.312,.132,2.424,4.576,steel,.042,.019)
 // The rigid yoke goes over the full 4 m radius of the end flange at
 // the closed stop. The ram and its service joints stay outside.
 const shoe=2.301*s
 B(x,shoe,5.128,.136,.172,1.188,'494c50',.019)
 B(e-.101,shoe,5.713,.467,.164,.167,'383e42',.031,.016)
 B(e+.061,shoe,5.352,.131,.169,.759,'4a4d50',.019)
 B(e+.124,shoe,5.356,.041,.108,.511,'724b33',.011)
 nut(e+.132,shoe,5.708,.038)
 R([e+.06,shoe-.131,4.987],[e+.06,shoe+.131,4.987],.126,'794f36',14)
 B(e+.172,shoe,4.947,.055,.16,.227,'26282b',.014)
 nut(e+.198,shoe,4.987,.037)
 for(const d of both){
  for(let i=0;i<5;i++){
   const z=.493+.906*i
   B(x+.072*d,y,z,.042,2.314,.866,lining[(i+(s<0?1:0))%5],.017,.01)
   for(const t of both){
    const u=y+.991*t
    R([x+.077*d,u,z-.331],[x+.122*d,u,z-.331],.023,edge,6)
    R([x+.077*d,u,z+.331],[x+.122*d,u,z+.331],.023,edge,6)
   }
   B(x+.103*d,y,z+.443,.057,2.325,.047,rim)
   for(const t of both)beam([x+.104*d,y-.771*s,z+.331*t],[x+.104*d,y+.794*s,z],.05,.066,alloy)
  }
  B(x+.106*d,.061*s,2.312,.058,.087,4.561,seal,.007)
  B(x+.111*d,.147*s,2.312,.05,.054,4.524,safety)
 }
}

function dryEnd(e,r){
 const x=dryJoint(2*e)
 axial(axis,()=>{
  C(0,0,x-.125,r-.03,.261,edge,64)
  ring(x,x+.054,r-.21,.164,alloy,64)
  ring(x,x+.025,r-.51,.061,dark,64)
 })
 axial(1.433,()=>{
  C(0,0,x+.108,1.339,.221,dark,48)
  C(0,0,x+.211,1.167,.071,white,48)
  ring(x+.202,x+.291,1.248,.118,steel,48)
 })
 axial(1.748,()=>{
  C(0,0,x+.251,.342,.092,rim,24)
  C(0,0,x+.289,.278,.022,'112333',24)
 })
 for(const s of both){
  B(x+.142,2.089*s,1.644,.269,.624,3.276,alloy,.028)
  for(const z of [.518,1.372,2.336])B(x+.269,2.089*s,z,.104,.522,.518,'d4d6d6',.031)
  for(const z of [.84,2.1])B(x+.236,1.159*s,z,.191,.472,.246,steel,.027)
 }
}

function lamps(e,r,aisle,lit=true){
 for(const s of both){
  if(aisle){
   for(let i=-4;i<=4;i++)B(i*e/5,3.013*s,.579,.068,.016,.327,'ffffff')
  }else for(const x of diffusers.stations)for(const a of diffusers.angles){
   if(liveOptics.some(q=>q.s===s&&q.x===x&&q.a===a)!==lit)continue
   around(axis,s>0?a:tau/2-a,()=>{
    for(const z of [-.051,.051])B(x,r-diffusers.inset,z,diffusers.length,.033,.073,lit?'ffffff':'a2a5a4')
   })
  }
 }
}

// Read the unchanged escape chart at its original mesh resolution.
// The two end fans and the two sides of the barrel have independent
// normals and samples. Interpolate only along a given circular rim.
export function runVisibility(hull,archive){
 const g=hull.geometry,{visibility,stowed}=g.attributes
 if(!archive.length||!visibility)return fitVisibility(hull)
 const turns=g.userData.turns.filter(q=>q.caps&&q.n>=96)
 if(turns.length!==archive.length)throw Error('Unexpected service pipe layout')
 const added=turns.reduce((a,q,i)=>a+12*(q.n-archive[i]),0)
 const old=new T.BufferAttribute(new Uint8Array(visibility.count-added).fill(255),1,true)
 fitVisibility({geometry:{attributes:{visibility:old,stowed:old}}})
 let src=0,dst=0
 function next(v){
  visibility.setX(dst,v)
  if(stowed!==visibility)stowed.setX(dst,v)
  dst++
 }
 for(let i=0;i<turns.length;i++){
  const {start,n}=turns[i],m=archive[i],ratio=n/m
  while(dst<start)next(old.getX(src++))
  const cap=3*(m-2)
  for(let side=0;side<2;side++){
   const read=k=>old.getX(src+(k===0?0:k===1?1+side:3*(k-2)+2-side))
   const at=k=>{
    const j=Math.floor(k/ratio),f=k/ratio-j
    return read(j)*(1-f)+read((j+1)%m)*f
   }
   for(let j=1;j<n-1;j++){
    next(read(0));next(at(j+side));next(at(j+1-side))
   }
   src+=cap
  }
  for(let j=0;j<n;j++){
   const k=Math.floor(j/ratio),u=src+k*6
   const lo=old.getX(u),hi=old.getX(u+5)
   const dl=old.getX(u+1)-lo,dh=old.getX(u+2)-hi
   const a=j/ratio-k,b=a+1/ratio
   next(lo+a*dl);next(lo+b*dl);next(hi+b*dh)
   next(lo+a*dl);next(hi+b*dh);next(hi+a*dh)
  }
  src+=6*m
 }
 while(src<old.count)next(old.getX(src++))
}
export function airlock(spec,kit){
 const root=new T.Group(),e=spec.length/2,r=spec.diameter/2
 const archive=[]
 const hull=kit.mesh(()=>{
  pressureTube(spec,axis,true,true)
  runs(e,r,archive)
  lamps(e,r,false,false)
  deck(e)
  pallets()
  coaming(e,r)
  dryEnd(e,r)
 })
 // Reserve the upper bit for the pressure vessel's folded liners,
 // service runs and the moving leaves. Other stock shares this program.
 const wall=hull.geometry.attributes.finish
 if(wall)for(let i=0;i<wall.count;i++)wall.setX(i,wall.getX(i)|128)
 const floor=sill(e,kit),leaves=both.map(s=>kit.mesh(()=>leaf(e,s)))
 for(const leaf of leaves){
  const f=leaf.geometry.attributes.finish
  for(let i=0;i<f.count;i++)f.setX(i,f.getX(i)|128)
 }
 // Vacuum duty leaves grey dust in the pores of the enamel. Retain
 // the factory batch variations and finish IDs. Linear diffuse targets
 // refer to nominal pigment codes 220 and 149; the deck is 8% metal.
 const wallScale=.28/(220/255)**2.17,deckScale=.22/(.92*(149/255)**2.17)
 for(const part of [hull,floor.o,...leaves]){
  const {position:p,color:c,surf}=part.geometry.attributes
  if(!c)continue
  const deck=part===floor.o
  for(let i=0;i<p.count;i++){
   if(!deck){
    if(surf.getX(i)>.01||c.getY(i)<.625)continue
    if(part===hull&&Math.abs(Math.hypot(p.getY(i),p.getZ(i)-axis)-3.882)>.002)continue
   }
   const a=deck?deckScale:wallScale
   c.setXYZ(i,c.getX(i)*a,c.getY(i)*a,c.getZ(i)*a)
  }
 }
 runVisibility(hull,archive)
 root.add(hull,floor.o)
 if(kit.terrain&&kit.ground)root.add(cover(spec,kit))
 // Regolith carried in by traffic accumulates beside the wheel paths and
 // in the mouth. Leave the crowns of the threshold strips polished.
 for(const part of [hull,floor.o,...leaves]){
  const g=part.geometry
  const {position:p,dust}=g.attributes
  if(!dust)continue
  for(let i=0;i<p.count;i++){
   const x=p.getX(i),y=Math.abs(p.getY(i)),z=p.getZ(i)
   if(z<.38)dust.setX(i,(.08+.26*(x/e+1)*.5)*Math.max(0,1-Math.max(0,z)/.38)*
    (1-.61*Math.exp(-((y-.95)**2)/.14))*(.87+.11*Math.sin(x*11+y*19)))
   if(leaves.includes(part)&&x<e-.32&&z<1.58){
    const kick=(1-z/1.58)*(.27+.093*Math.sin(y*7.12+z)+.054*Math.cos(y*13.2-z))
    dust.setX(i,Math.max(dust.getX(i),kick))
   }
   if(z<2.83&&(x>e-.067&&y>halfDoor||leaves.includes(part)&&x>e-.207)){
    const v=p.getY(i)
    const stain=.65+.21*Math.sin(v*4.9+z)+.11*Math.sin(v*12.41+z*3.8)
    dust.setX(i,Math.max(dust.getX(i),stain*(1-Math.max(z,0)/2.83)*.66))
   }
  }
  dust.needsUpdate=true
  weatherVertices(g,'foundation',spec)
 }
 root.add(...leaves)
 for(const aisle of [false,true]){
  const lens=kit.mesh(()=>lamps(e,r,aisle))
  const color=new T.Color(aisle?amberGlass:0xffffff)
  const nits=aisle?amberNits:whiteNits
  lens.material=new T.MeshBasicMaterial({color:color.multiplyScalar(SENSOR*nits/136000)})
  if(aisle)lens.material.onBeforeCompile=amberLens
  lens.castShadow=false
  root.add(lens)
 }
 // The outdoor work sites borrow three existing light slots from this
 // root. Keep their shader layout stable, with zero power when parked.
 for(let i=0;i<3;i++){
  const light=new T.SpotLight(0xffffff,0)
  light.position.set(0,0,6)
  root.add(light,light.target)
 }
 const distant=kit.mesh(()=>{
  pressureTube(spec,axis,false,true)
  axial(axis,()=>C(0,0,-e+.144,r-.03,.261,edge,32))
 },false)
 distant.visible=false
 prepareShell(hull,floor.o,leaves,distant)
 root.add(distant)
 function open(fraction,distance=0,far=false){
  hull.visible=!far
  distant.visible=far
  floor.follow(distance)
  const y=travel*Math.max(0,Math.min(1,fraction))
  leaves[0].position.y=-y
  leaves[1].position.y=y
 }
 return {root,open}
}
