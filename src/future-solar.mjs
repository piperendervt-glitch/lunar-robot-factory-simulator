// One optical response for the two tracker LODs and the fixed roof array.
// No installation or electrical state is read from the mission.
import * as T from 'three'
import {box,group,tilt,rod} from './mesh.mjs'
import {panels,wireCoverage} from './park-view.mjs'
import {solarShader} from './shadows.mjs'
import {lunarSky} from './future-sky.mjs'
import {solarBox} from './future-batches.mjs'
import {solarSteps,standHeight} from './future-terraces.mjs'

export function solarSkin(){
 const m=new T.MeshStandardMaterial({side:T.DoubleSide,roughness:.11})
 m.customProgramCacheKey=()=>'tour-laminate'
 m.onBeforeCompile=sh=>{
  // Coordinates in whole sheets, continuous across all 40 pieces.
  // A tier change must not change the deposited film or the cell grid.
  const vary='varying vec2 sheetUV,carrier; varying vec3 crossBar;\n'
  sh.vertexShader=vary+sh.vertexShader.replace('#include <begin_vertex>',`$&
   sheetUV=(position.xz+vec2(6.,-10.))/vec2(3.,2.);
   carrier=instanceMatrix[3].xy;
   crossBar=normalize(normalMatrix*instanceMatrix[0].xyz);`)
  sh.fragmentShader=vary+wireCoverage+`
   float filmBatch(vec2 p){
    vec3 a=fract((p.xyx+carrier.xyx)*vec3(.1031,.11369,.13787));
    a+=dot(a,a.yzx+19.19);
    return fract((a.x+a.y)*a.z)-.5;
   }
  `+sh.fragmentShader
   .replace('#include <roughnessmap_fragment>',`$&
    vec2 blur=fwidth(sheetUV);
    float resolve=1.-smoothstep(.25,1.,max(blur.x,blur.y));
    vec2 sheet=floor(sheetUV);
    float batch=resolve*filmBatch(sheet);
    vec2 cell=sheetUV*vec2(18.,12.);
    float wafer=filmBatch(floor(cell))*(1.-smoothstep(.2,.93,max(18.*blur.x,12.*blur.y)));
    vec2 gap=wireCoverage(cell,vec2(.023));
    vec2 lead=wireCoverage(cell*vec2(3.,1.),vec2(.009,.007));
    vec2 rim=wireCoverage(sheetUV,vec2(.012,.018));
    vec2 frameDist=min(sheetUV,vec2(4.,10.)-sheetUV)*vec2(3.,2.);
    vec2 footprint=max(vec2(.001),blur*vec2(3.,2.));
    vec2 frame=clamp((.065-frameDist)/footprint+.5,0.,1.);
    float border=max(max(rim.x,rim.y),max(frame.x,frame.y));
    vec2 bend=vec2(cos(6.283185*sheetUV.x),sin(6.283185*sheetUV.y))*resolve;
    if(gl_FrontFacing){
     // Residual diffuse scattering under antireflection glass. Fresnel
     // loss on exit leaves the dark sky in the grazing reflection.
     float mu=abs(dot(normalize(vNormal),normalize(vViewPosition)));
     float transmit=1.-pow(1.-min(mu,1.),5.);
     float edge=1.-smoothstep(.0,.055,fract(sheetUV.y));
     // An installation uses one roll of coated glass. Its residual
     // diffuse reflectance varies between runs as well as by sheet.
     float coating=filmBatch(vec2(71.,29.));
     float fines=.003+.004*batch+.012*edge*resolve;
     #ifdef USE_INSTANCING_COLOR
      fines+=1.-vColor.r;
     #endif
     vec3 silicon=vec3(.0018,.0049,.0069)*(1.+.52*batch+.32*wafer+.061*bend.x);
     silicon*=1.+vec3(.51,.78,.92)*coating;
     silicon=mix(silicon,vec3(.0014,.0024,.0037),max(gap.x,gap.y));
     silicon=mix(silicon,vec3(.042,.054,.052),max(lead.x,lead.y));
     diffuseColor.rgb=mix(silicon*transmit,vec3(.1375,.1345,.1295),fines);
     diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.076,.083,.081),border);
     roughnessFactor=.099+.036*batch+.016*wafer+.18*border+.52*fines;
     #ifdef TOUR_SOFT_SUN
      // Transfer the variance lost by fading mounting error
      // (uniform over .026) and bow (sinusoid of amplitude .005)
      // into the GGX lobe instead of sharpening the far sheets.
      float lostSlope=(1.-resolve*resolve)*(.026*.026/12.+.005*.005/2.);
      roughnessFactor=sqrt(sqrt(pow2(pow2(roughnessFactor))+lostSlope));
     #endif
    }else{
     // Bonded backing, paired vertical ties and the terminal tape.
     vec2 tape=wireCoverage(sheetUV*vec2(3.,2.)+.5,vec2(.052,.019));
     diffuseColor.rgb=vec3(.47,.458,.42)*(1.+.064*batch+.043*bend.x);
     diffuseColor.rgb*=1.-.63*border-.29*max(tape.x,tape.y);
     roughnessFactor=.78;
    }
   `)
   .replace('#include <normal_fragment_maps>',`$&
    if(gl_FrontFacing){
     // Small panel-to-panel mounting errors and a bowed sheet spread
     // the reflected solar image across slightly different angles.
     vec2 slope=vec2(batch,resolve*filmBatch(sheet+vec2(3.,7.)))*.026+.005*bend;
     normal=normalize(normal+crossBar*slope.x+cross(normal,crossBar)*slope.y);
    }`)
   .replace('#include <lights_physical_fragment>',`$&
    if(gl_FrontFacing)material.specularColor=vec3(.0062,.0075,.0077);
   `)
  solarShader(sh)
 }
 return m
}

// The tracker mast is behind the membrane at y = -1.2 m. Keep its
// edge channels and transverse ties in the same draw as the lattice.
export function arrayBraces(level){
 for(const s of [-1,1]){
  box(5.977*s,-1.161,20,.047,.111,20,'94a0a0')
  box(0,-1.16,20+9.966*s,11.91,.11,.069,'aab4b6')
  box(3*s,-1.128,20,.065,.082,19.91,'707d81')
 }
 if(level){
  for(let i=1;i<10;i++){
   const z=10+2*i
   box(0,-1.063,z,11.94,.074,.057,'748186')
   if(level===1)box(0,-1.184,z,11.94,.052,.027,'9ea7aa')
   if(i%2===0)for(const s of [-1,1])
    rod([.58*s,-.59,z-.91],[3*s,-1.063,z],.038,'576066',5)
  }
 }
}

// The short easterly stands sit on the slab. The other three groups
// share transverse joists supporting the same prefabricated stands.
export function solarJoists(p){
 for(const q of solarSteps(p)){
  const h=q.height-standHeight
  if(h<=0)continue
  for(let j=0;j<q.rows;j++){
   const y=q.y+(j+.5-q.rows/2)*2.15
   box(q.x,y,q.z+h-.09,q.width-.06,.43,.18,'858581')
   if(j%2&&j<q.rows-1)continue
   const dy=j===q.rows-1?0:2.15
   for(const s of [-1,1]){
    const x=q.x+s*(q.width/2-1.05)
    box(x,y+dy*.5,q.z+h-.26,.24,dy+.43,.16,'525357')
    box(x,y,q.z+(h-.34)*.5,.16,.18,h-.34,'7c8283')
    rod([x,y,q.z+.09],[x-1.81*s,y,q.z+h-.19],.055,'575e60',5)
   }
  }
 }
}
export function terracePower({terraceSolar:p,utc},kit){
 const root=new T.Group()
 root.name='roof-array'
 const bearing=Math.PI-lunarSky(utc).az,pitch=Math.PI*29/180,angle=pitch-Math.PI/2
 const height=standHeight-.055-Math.sin(pitch),steps=solarSteps(p)
 const fixture=kit.mesh(()=>{
  group([0,0,height],bearing,()=>tilt([0,0,0],angle,()=>{
   for(const s of [-1,1]){
    box(.984*s,.018,0,.032,.061,2,'8a999a')
    box(0,.018,.984*s,1.936,.061,.032,'a0adb1')
    box(.53*s,.079,0,.064,.076,1.95,'768389')
   }
   box(0,.131,0,1.16,.057,.107,'53616a')
  }))
  box(0,0,.067,.58,.36,.134,'848078')
  box(0,0,height*.5,.114,.104,height,'7c888e')
  for(const s of [-1,1])rod([0,0,.42],[-.061,.53*s,height-.094],.029,'969ea4',5)
 },false)
 const n=p.columns*p.rows
 const stand=solarBox(new T.InstancedMesh(fixture.geometry,kit.metal,n))
 const glass=solarBox(new T.InstancedMesh(panels(1).translate(1.5,0,1),solarSkin(),n))
 stand.name='roof-braces';glass.name='roof-panels'
 for(const o of [stand,glass]){o.castShadow=o.receiveShadow=true;root.add(o)}
 // A 2 m square sheet, pitched 29 degrees toward the calendar Sun.
 const tiltFrame=new T.Matrix4().makeRotationZ(bearing)
  .multiply(new T.Matrix4().makeRotationX(angle)).scale(new T.Vector3(2/3,1,1))
  .setPosition(0,0,height).multiply(new T.Matrix4().makeTranslation(-1.5,0,-1))
 const m=new T.Matrix4(),color=new T.Color()
 for(let i=0;i<n;i++){
  const x=p.x+((i%p.columns+.5)/p.columns-.5)*p.width
  const y=p.y+(Math.floor(i/p.columns)+.5-p.rows/2)*2.15
  const q=steps[Math.floor(i%p.columns/steps[0].columns)]
  stand.setMatrixAt(i,m.makeTranslation(x,y,p.z+q.height-standHeight))
  glass.setMatrixAt(i,m.multiply(tiltFrame))
  glass.setColorAt(i,color.setScalar(.992+.004*Math.cos(i*14.67)))
 }
 return root
}
