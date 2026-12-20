// External reconstruction from a single time-stamped mission packet. Nothing
// here advances the expedition or sends controls to the robot.
import * as T from 'three'
import {clamp,EARTH,MOON,SUN_RADIUS} from './physics.mjs'
import {pack} from './assemblies.mjs'
import {box as B,cyl as C,rod as R,group,lathe,withDetail} from './mesh.mjs'
import {builderBody} from './machine-hardware.mjs'
import {arm,reflector} from './hardware.mjs'
import {paneMaterial} from './optical-view.mjs'
import {spaceSky,surfaceSky} from './planets.mjs'
import {SENSOR,optics} from './exposure.mjs'
import {skyIrradiance} from './star-view.mjs'
import {ryuguSky,AU} from './ryugu-orbit.mjs'
import {spin,RYUGU,illumination} from './ryugu-surface.mjs'

const {sin,cos,PI,abs}=Math, V=(...p)=>new T.Vector3(...p), rad=PI/180
const pole=V(0,0,1),{radius}=RYUGU
const obliquity=23.4393*rad
// At t=0, Earth-to-Sun is -X in the orbital solver, -Y in the J2000
// ecliptic used by the existing lunar sky. Rotate the same catalogue.
export const ecliptic=new T.Matrix3().set(0,cos(obliquity),sin(obliquity), -1,0,0, 0,-sin(obliquity),cos(obliquity))
export const siteFrame=a=>new T.Matrix3().set(-sin(a),cos(a),0, 0,0,1, cos(a),sin(a),0)

// Reflected flux in solar units for unresolved bodies near 1 au.
export function planetFlux(r,p,body,sun){
 const source=sun.clone().sub(body),phase=source.angleTo(body.clone().negate())
 return p*(r/body.length())**2*(AU/source.length())**2*(sin(phase)+(PI-phase)*cos(phase))/PI
}
function distantSky(stars){
 const sky=surfaceSky(stars)
 // Keep the existing star map, galactic background and eye adaptation.
 // Shrink the solar disc with distance and rasterize the two point
 // sources with the same Gaussian footprint as the star catalogue.
 const m=sky.mesh.material
 const points=[new T.Vector4(),new T.Vector4()]
 Object.assign(m.uniforms,{solarRadius:{value:SUN_RADIUS},points:{value:points},blur:{value:0}})
 m.fragmentShader=`uniform float solarRadius,blur;
  uniform vec4 points[2];
  float image(vec3 d,vec4 p){
   vec3 q=(d-p.xyz)/blur;
   return exp(-.5*dot(q,q))*p.w;
  }
  `+m.fragmentShader.replaceAll(String(SUN_RADIUS),'solarRadius').replace('return c+vec3(1.,.955,.83)',
  `c+=image(d,points[0])*vec3(.55,1.,1.9)+image(d,points[1])*vec3(1.04,1.,.93);
   return c+vec3(1.,.955,.83)`)
 return {mesh:sky.mesh,update(camera,light,lite,au,earth,moon,h){
  const {sigma,f}=optics(h,camera.fov),blur=sigma/f
  m.uniforms.solarRadius.value=SUN_RADIUS/au
  m.uniforms.blur.value=blur
  for(const [i,q] of [earth,moon].entries()){
   const n=q.clone().normalize()
   const flux=planetFlux(i?MOON.radius:EARTH.radius,i?.12:.3,q,light.clone().multiplyScalar(au*AU))
   points[i].set(n.x,n.y,n.z,flux/(2*PI*blur*blur))
  }
  sky.update(camera,light,lite,1)
 }}
}

// No measured shape data. Two resolutions: a rotating whole-body mesh
// and a tangent strip through the equatorial ridge. Stones are seated
// on the actual triangles, never pitched above an interpolated surface.
const repeat=2*PI*radius/72
export function rubble(local){
 let seed=local?8273:6647
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 const positions=[],colours=[]
 const tri=(a,b,c,k)=>{
  for(const v of [a,b,c]){
   // Keep the outermost protrusions below the 20 m approach datum,
   // including when the synthetic encounter points toward the ridge.
   const scale=local?1:Math.min(1,(radius+10)/v.length())
   positions.push(v.x*scale,v.y*scale,v.z*scale)
   colours.push(.046*k,.045*k,.044*k)
  }
 }
 const rock=(p,up,r)=>{
  // Irregular tapered spalls, each with an embedded base.
  const x=V(1,0,0).cross(up)
  if(x.lengthSq()<.01)x.copy(pole).cross(up)
  x.normalize().applyAxisAngle(up,rand()*2*PI)
  const y=up.clone().cross(x).multiplyScalar(.5+.6*rand())
  const h=.42+.79*rand(),shade=.66+.73*rand()
  const at=(u,v,z)=>p.clone().addScaledVector(x,u*r).addScaledVector(y,v*r).addScaledVector(up,z*r)
  const apex=at(rand()-.5,rand()-.5,h),base=[],rim=[]
  for(let j=0;j<5;j++){
   const a=(j+.3*rand())*2*PI/5,b=a+.4*rand(),k=.45+.46*rand()
   base.push(at(cos(a),sin(a),-.24))
   rim.push(at(k*cos(b),k*sin(b),(.3+.53*rand())*h))
  }
  for(let j=0;j<5;j++){
   const k=(j+1)%5
   tri(base[j],base[k],rim[j],shade*.77)
   tri(rim[j],base[k],rim[k],shade*.94)
   tri(rim[j],rim[k],apex,shade)
  }
 }
 const face=(a,b,c)=>{
  tri(a,b,c,.78+.39*rand())
  if(rand()>(local?.27:.2))return
  const p=a.clone().add(b).add(c).multiplyScalar(1/3)
  const size=Math.min(a.distanceTo(b),a.distanceTo(c))
  let r=size*(.15+.87*rand()**2)
  if(local&&abs(p.y)<.55+r)r=Math.min(r,.011)
  if(local&&abs(p.y)<3.6&&r>.38)return
  rock(p,local?pole:p.clone().normalize(),r)
 }
 const strip=k=>.28*k+Math.sign(k)*.047*Math.max(0,abs(k)-23)**2
 const point=(i,j)=>{
  if(local){
   const x=(i-48+rand()*.35)*repeat/96,y=strip(j-50+rand()*.45)
   const z=clamp((abs(y)-1.7)/4)*(.28*sin(.34*x)*cos(.61*y)+.22*sin(.6*y+.25*x)+.27*(rand()-.5)
    -.117*abs(y)-y*y/(2*radius))
   return V(x,y,z)
  }
  if(!j||j===56)return V(0,0,j?370:-370)
  const a=2*PI*(i+.5*rand())/112,b=PI*(j-28+.35*(rand()-.5))/56
  const noise=4*sin(7*a+4*b)+8*sin(5*b-3*a)+6*sin(5*a-2*b)+7*(rand()-.5)
  const r=cos(b)*(radius*(1-.34*abs(sin(b)))+noise)
  return V(r*cos(a),r*sin(a),370*sin(b)+noise*cos(b))
 }
 const nx=local?96:112,ny=local?100:56
 let last
 for(let j=0;j<=ny;j++){
  const row=Array.from({length:nx},(_,i)=>point(i,j))
  row.push(local?row[0].clone().add(V(repeat,0,0)):row[0])
  if(last)for(let i=0;i<nx;i++){
   if(local||j>1)face(last[i],last[i+1],row[i])
   if(local||j<ny)face(row[i],last[i+1],row[i+1])
  }
  last=row
 }
 if(local)for(let i=-90;i<90;i++){
  const x=(i+.18*rand())*repeat/180
  // Projections above mostly buried blocks along the contact strip.
  rock(V(x,-.71-.07*rand(),0),pole,.15+.09*rand())
  for(let j=0;j<3;j++){
   const r=.045+.18*rand()
   rock(V(x+.3*rand(),(rand()<.55?-1:1)*(.51+r+.48*rand()),0),pole,r)
  }
  // Small fragments below the vehicle's undercarriage. Leave the foot
  // contacts at y=±.416 m clear and the scoop teeth at the rubble bed.
  for(let j=0;j<4;j++)rock(V((i+rand())*repeat/180,.47*(rand()-.5),0),pole,.018+.079*rand()**2)
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
 g.setAttribute('color',new T.Float32BufferAttribute(colours,3))
 g.computeVertexNormals()
 return g
}

function stone(local){
 const m=new T.MeshStandardMaterial({vertexColors:true,roughness:1,flatShading:true})
 const cuts={value:Array.from({length:5},()=>new T.Vector2())}
 // Three spatial frequencies of fractured edges. Filter them out as
 // they get smaller than a pixel, including on the distant hemisphere.
 const bend=sh=>{
  if(!local)return
  sh.uniforms.cuts=cuts
  sh.vertexShader='uniform vec2 cuts[5];\n'+sh.vertexShader.replace('#include <begin_vertex>',`$&
   float along=position.x+modelMatrix[3].x;
   float arc=max(0.,abs(along)-1.5);
   transformed.z-=arc*arc/${2*radius}.;
   for(int j=0;j<5;j++){
    float d=length(vec2((along-cuts[j].x)*2.,position.y*3.4));
    transformed.z-=cuts[j].y*(1.-smoothstep(.6,1.,d));
   }
  `)
 }
 m.onBeforeCompile=sh=>{
  bend(sh)
  const varying='varying vec3 rock;\n'
  sh.vertexShader=varying+sh.vertexShader.replace('#include <begin_vertex>','$&\nrock=position;')
  sh.fragmentShader=varying+`
   float facet(vec3 v){
    vec3 p=fract(floor(v)*vec3(.1031,.1030,.0973));
    p+=dot(p,p.yzx+33.33);
    return (fract((p.x+p.y)*p.z)-.5)*(1.-smoothstep(.22,2.,length(fwidth(v))));
   }
  `+sh.fragmentShader.replace('#include <color_fragment>',`$&
   vec3 p=mat3(.36,.48,-.8,-.8,.6,0.,.48,.64,.6)*rock*${local?'9.':'0.081'};
   vec3 q=p+vec3(sin(p.y+p.z),cos(p.x+p.z),sin(p.x+p.y))*.46;
   diffuseColor.rgb*=1.+.33*facet(q)+.47*facet(4.3*q)+.7*facet(18.*q);
  `)
 }
 m.customProgramCacheKey=()=>local?'ridge':'rubble'
 const o=new T.Mesh(rubble(local),m)
 o.castShadow=o.receiveShadow=true
 if(local){
  const strip=new T.Group(),depth=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking})
  depth.onBeforeCompile=bend
  for(let i=-1;i<=1;i++)add(strip,o.clone(),i*repeat).customDepthMaterial=depth
  strip.userData.cuts=cuts.value
  return strip
 }
 return o
}

const gold='e8aa42',dark='17202c',alloy='bdc4c8',iron='586574',white='f2f0e6',orange='de511b',teal='377c94'
const signs=[-1,1]
function add(parent,o,x=0,y=0,z=0){
 parent.add(o)
 o.position.set(x,y,z)
 return o
}
function samplePod(){
 lathe([[0,0],[0,.097],[.108,.038],[.12,.14],[.217,.179],[.614,.179],[.673,.126],[.69,0]],white,24)
 lathe([[-.003,.077],[-.003,.104],[.109,.041],[.109,.024],[.098,.024]],iron,20)
 for(const z of [.175,.386,.579]){
  C(0,0,z,.185,.053,z===.386?teal:orange,24)
  C(0,0,z-.03,.184,.011,dark,24)
 }
 for(let i=0;i<6;i++)group([0,0,0],i*PI/3,()=>{
  C(.176,0,.383,.03,.288,gold,10,.016)
  for(const h of [.281,.476])C(.176,0,h,.031,.012,iron,10)
  B(.179,0,.59,.021,.065,.082,iron)
  C(.116,0,.673,.011,.02,alloy)
  R([.176,0,.518],[.143,0,.602],.007,alloy)
  B(.175,0,.59,.038,.024,.028,dark)
  R([.169,.05,.175],[.201,.051,.175],.008,alloy,8)
 })
 C(0,0,.694,.105,.021,iron,20)
 C(0,0,.721,.076,.033,gold,16)
}

// Once received, each sealed sample remains at its assigned lunar site.
// Three crush legs terminate on the same surface as the lunar vehicles.
export function landedPods(scene,metal){
 const pods=[]
 return (sites,road)=>{
  const n=sites?.length||0
  while(pods.length>n){
   const o=pods.pop()
   o.geometry.dispose()
   o.removeFromParent()
  }
  for(let i=0;i<n;i++){
   const {x,y}=sites[i],z=road(x,y)+.12
   const feet=Array.from({length:3},(_,j)=>{
    const a=j*2*PI/3,u=.346*cos(a),v=.346*sin(a)
    return [u,v,road(x+u,y+v)-z]
   })
   const key=[x,y,z,...feet].join()
   if(pods[i]?.userData.footprint===key)continue
   const g=withDetail(()=>pack(()=>{
    samplePod()
    for(const [u,v,h] of feet){
     C(u,v,h+.01,.041,.02,iron,12)
     R([u/2,v/2,.175],[u,v,h+.02],.013,alloy)
     R([u/2,v/2,.285],[u,v,h+.02],.008,gold)
    }
   }))
   const o=pods[i]??=add(scene,new T.Mesh(g,metal))
   if(o.geometry!==g){o.geometry.dispose();o.geometry=g}
   o.userData.footprint=key
   o.castShadow=o.receiveShadow=true
   o.position.set(x,y,z)
  }
 }
}
function machine(parent){
 const metal=new T.MeshStandardMaterial({vertexColors:true,metalness:.24,roughness:.46})
 const make=(o,fn,...v)=>{
  const part=add(o,new T.Mesh(withDetail(()=>pack(fn)),metal),...v)
  part.castShadow=part.receiveShadow=true
  return part
 }
 const bus=add(parent,new T.Group())
 make(bus,builderBody,0,0,.37)
 make(bus,()=>{
  B(0,0,.34,.85,.96,.098,alloy,.05,.009)
  B(0,0,.293,.77,.86,.05,dark,.06)
  for(const i of signs){
   B(.38*i,0,.44,.127,.9,.17,white,.025,.011)
   B(.38*i,0,.465,.129,.91,.039,orange,.025)
   for(const j of signs){
    R([i*.23,.3*j,.31],[i*.395,.416*j,.055],.024,alloy)
    R([i*.395,.3*j,.31],[i*.395,.416*j,.055],.02,iron)
    C(i*.395,.416*j,.04,.059,.063,gold)
    C(i*.395,.416*j,.012,.082,.024,dark)
    C(i*.28,j*.25,.203,.043,.15,iron)
    C(i*.28,j*.25,.131,.054,.039,dark)
    C(i*.28,j*.25,.174,.048,.021,gold)
   }
   for(let j=-4;j<=4;j++)B(.445*i,j*.07,.415,.012,.05,.043,iron)
  }
  // Transfer tube and the fixed mouth of the collection sack.
  R([.29,-.27,.51],[.29,-.63,.57],.051,alloy)
  R([.29,-.63,.57],[.12,-.66,.57],.051,alloy)
  for(const h of [.47,.56])R([.38,-.22,h],[.51,-.22,h],.029,iron)
  B(.499,0,.54,.196,.56,.317,white,.05,.038)
  for(let i=-2;i<=2;i++)B(.5,i*.097,.54,.203,.018,.321,iron)
  B(.5,0,.7,.222,.585,.021,gold)
  B(.5,0,.712,.196,.54,.011,dark)
  // Bolted receiver and filter lines running to the return canister.
  group([0,-.66,0],0,()=>{
   B(-.1,.16,.415,.5,.34,.131,iron,.027)
   C(0,0,.673,.178,.472,'a87752',24,.016)
   for(let i=0;i<10;i++)group([0,0,0],i*PI/5,()=>B(.175,0,.66,.018,.065,.342,gold,.006))
   for(const h of [.48,.54,.808,.868])C(0,0,h,.19,.025,alloy,24)
   C(0,0,.91,.154,.05,dark,24)
   C(0,0,.94,.13,.036,alloy,24)
   R([0,-.122,.683],[0,-.194,.683],.112,iron,18)
   for(const h of [.514,.57]){
    R([-.156,0,h],[-.553,0,h],.013,alloy)
    R([-.553,0,h],[-.553,.53,h],.013,alloy)
   }
  })
  // Return cradle, mast and two narrow-band feed horns.
  B(-.51,.011,.344,.418,.521,.096,alloy,.028)
  C(-.626,.02,.397,.195,.048,iron,24)
  C(-.35,.344,.85,.024,.694,alloy)
  B(-.35,.344,1.19,.156,.27,.109,white,.019)
  for(const s of signs){
   R([-.3,.344+.08*s,1.18],[-.248,.344+.08*s,1.18],.045,dark)
   R([-.248,.344+.08*s,1.18],[-.243,.344+.08*s,1.18],.033,'204968')
  }
 })
 const collector=make(bus,()=>{
  lathe([[0,.085],[0,.105],[.17,.164],[.298,.278],[.4,.425],[.4,.411],[.31,.269],[.178,.15],[0,.085]],alloy,28)
  C(0,0,.001,.092,.013,dark,20)
  for(let i=0;i<8;i++)group([0,0,0],i*PI/4,()=>R([.103,0,0],[.425,0,.4],.01,gold))
 },0,-.85,.68)
 collector.quaternion.setFromUnitVectors(pole,V(-.76,-1.31,1.26).normalize())
 const aperture=add(collector,new T.Mesh(new T.CircleGeometry(.083,24),new T.MeshStandardMaterial({color:0x241811})),0,0,.01)
 const link=make(bus,()=>arm([0,0,.72],[.87,0,.74],orange,.72,0))
 const fingers=make(bus,()=>{
  for(const i of signs)group([i*.53,-.31,-.423],0,()=>{
   R([-.17*i,.31,.423],[0,0,.327],.045,alloy)
   R([-.14*i,.305,.472],[0,0,.364],.012,gold)
   R([-.088,0,.337],[.088,0,.337],.056,orange,16)
   for(const j of signs){
    R([j*.05,0,.337],[j*.166,0,.184],.028,iron)
    R([j*.166,0,.184],[j*.119,0,.115],.026,alloy)
    R([j*.119,0,.115],[j*.068,0,.107],.019,gold)
   }
  })
 },0,-.42,.423)
 const wing=(mirror,y)=>{
  const stand=make(bus,()=>{
   for(const s of signs){
    R([s*.26,Math.sign(y)*.386,.414],[-.76+s*.157,y,.654],.021,alloy)
    R([-.76+s*.157,y,.654],[-.76,y,1.81],.018,iron)
   }
   R([-.76,y,.618],[-.76,y,1.94],.034,alloy)
   C(-.76,y,1.888,.063,.077,dark)
   for(let i=0;i<5;i++)C(-.76,y,.641+i*.3,.049,.053,i%2?orange:dark)
  })
  const panel=make(stand,mirror?reflector:()=>{
   B(0,0,-.025,3,2,.037,iron)
   for(const s of signs){
    B(s*1.485,0,-.017,.031,2.01,.047,alloy)
    B(0,s*.988,-.017,3,.031,.047,alloy)
    for(const t of signs)R([0,0,-.143],[1.38*s,.89*t,-.038],.018,alloy)
   }
   C(0,0,-.087,.085,.122,dark)
  },-.76,y,1.94)
  const face=add(panel,new T.Mesh(new T.PlaneGeometry(mirror?1.94:2.95,1.94),paneMaterial(mirror)),0,0,.001)
  face.receiveShadow=true
  return (on,n)=>{
   stand.visible=on
   if(!on)return
   const axis=!n?V(0,1,0):mirror?collector.position.clone().sub(panel.position).normalize().add(n).normalize():n
   const x=abs(axis.y)>.96?V(1,0,0):V(0,1,0)
   x.addScaledVector(axis,-x.dot(axis)).normalize()
   panel.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(x,axis.clone().cross(x),axis))
  }
 }
 const pv=wing(false,2.33),mirror=wing(true,-2.16)
 const capsule=make(parent,samplePod)
 const stage=make(parent,()=>{
  C(0,0,-.2,.312,.357,iron,24)
  C(0,0,-.016,.42,.036,gold,24)
  for(let i=0;i<8;i++)group([0,0,0],i*PI/4,()=>{
   R([.259,0,-.082],[.47,0,-.381],.019,alloy)
   R([.262,0,-.089],[.424,.193,-.378],.014,white)
   C(.51,0,-1.16,.093,1.266,gold,14,.068)
   B(.519,0,-1.153,.187,.042,.129,iron)
  })
  C(0,0,-1.158,.525,1.665,white,32,.131)
  for(const z of [-.453,-.659,-1.18,-1.672,-1.803])C(0,0,z,.536,.063,z===-1.18?orange:iron,32)
  C(0,0,-2,.383,.21,iron,24)
  C(0,0,-2.128,.239,.208,gold,24)
  lathe([[-2.7,.243],[-2.7,.273],[-2.239,.119],[-2.17,.152],[-2.17,.103],[-2.7,.243]],iron,24)
 })
 let prev
 return ({back,local,m,s,sun,articulate})=>{
  bus.visible=!back
  capsule.position.set(...(back?[0,0,0]:[-.626,.02,.42]))
  stage.visible=!local&&!back
  stage.scale.z=1.3
  if(back)return
  const active=local&&s.phase==='mine'
  const grip=local&&s.fixed
  const stroke=active?.5-.5*cos(2*PI*s.progress*8):0
  const opt=m.gear??s?.gear
  fingers.visible=!!opt
  fingers.rotation.x=-.36*(1-(grip?1:s?.phase==='grip'?s.progress:0))
  const pose=active?[1.11-.32*stroke,0,.132]:[.87,0,.74]
  if(prev!==pose[0])articulate(link,()=>arm([0,0,.72],pose,orange,.72,0))
  prev=pose[0]
  const light=!local||illumination(s).flux
  pv(true,light?sun:pole)
  collector.visible=!!(m.mirror??s?.mirror)
  mirror(collector.visible,local&&s.phase==='heat'&&light?sun:null)
  const heat=local&&s.phase==='heat'?clamp((s.temperature-500)/400):0
  aperture.material.emissive.setRGB(1,.11,.012).multiplyScalar(SENSOR*.01*heat)
 }
}

// Text and pointers are overlaid after the detector, never sampled by
// the light meter. The HUD can be hidden like the existing site labels.
function overlay(canvas,camera){
 const layer=document.createElement('canvas'),q=layer.getContext('2d')
 layer.style.pointerEvents='none'
 canvas.after(layer)
 const hide=()=>{layer.hidden=true}
 function reset(clean){
  layer.hidden=!!clean
  if(clean)return
  if(layer.width!==innerWidth||layer.height!==innerHeight){
   layer.width=innerWidth;layer.height=innerHeight
  }else q.clearRect(0,0,layer.width,layer.height)
 }
 function mark(p,title,value,side,dy){
  if(layer.hidden)return
  const v=p.clone().project(camera)
  if(abs(v.x)>.98||abs(v.y)>.88||v.z>1||v.z< -1)return
  const w=layer.width,h=layer.height,x=w*(1+v.x)/2,y=h*(1-v.y)/2
  q.font='bold 14px system-ui'
  const width=Math.max(q.measureText(title).width,q.measureText(value).width)+24
  const left=clamp(x+side*Math.min(w*.115,146)-(side<0?width:0),10,w-width-10)
  const top=clamp(y+dy*Math.min(h*.14,92)-23,70,h-135),cy=top+23
  const end=side>0?left:left+width
  q.beginPath()
  q.arc(x,y,8,0,2*PI)
  q.moveTo(x+side*8,y)
  q.lineTo(end-25*side,cy)
  q.lineTo(end,cy)
  q.strokeStyle='#061317c0';q.lineWidth=3;q.stroke()
  q.strokeStyle='#91eddd';q.lineWidth=1;q.stroke()
  q.beginPath()
  q.roundRect(left,top,width,47,6)
  q.fillStyle='#08161cef';q.fill()
  q.fillStyle='#eaf4f8'
  q.fillText(title,left+12,top+19)
  q.font='12px ui-monospace,Consolas,monospace'
  q.fillStyle='#92e8dc'
  q.fillText(value,left+12,top+36)
 }
 function altitude(sun,earth,moon,ja){
  const degrees=n=>(n.z>0?'+':'')+(Math.asin(clamp(n.z/n.length(),-1,1))/rad).toFixed(1)+'°'
  const gap=(earth.angleTo(moon)/rad).toFixed(3)+'°'
  const h=layer.width>930?38:132
  q.font='13px system-ui'
  q.shadowColor='#000';q.shadowBlur=4
  q.fillStyle='#ddecf8'
  q.fillText((ja?'太陽高度　':'Sun elevation   ')+degrees(sun),22,h)
  q.fillText((ja?'地球高度　':'Earth elevation   ')+degrees(earth),22,h+21)
  q.fillText((ja?'地球と月の離角　':'Earth–Moon separation   ')+gap,22,h+42)
  q.shadowBlur=0
 }
 return {hide,reset,mark,altitude}
}

export function ryuguView(renderer,stars,environment,expose,articulate){
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(42,1,.025,6000)
 const light=new T.DirectionalLight(0xfff6ea),fill=new T.AmbientLight(0xdbe6ff)
 const world=new T.Group(),poseMachine=machine(world)
 const far=distantSky(stars),near=spaceSky(stars)
 const labels=overlay(renderer.domElement,camera)
 scene.add(light,light.target,fill,world,far.mesh,near.mesh)
 scene.environment=environment
 light.castShadow=true
 light.shadow.mapSize.set(2048,2048)
 light.shadow.bias=-.00019
 let rock,patch
 function draw(u,dt){
  const {mission:m,t,ja}=u.ryugu,s=m.surface,back=m.phase==='back'||m.phase==='home'
  const sky=u.observe==='ryuguSky',body=u.observe==='ryuguBody'
  const local=!!s&&(!back||sky)&&!body&&s.phase!=='lost'
  const leg=body||local?null:back?m.back:m.out
  const data=ryuguSky(t,leg),phase=spin({t,x:s?.x||0,siteOffset:s?.siteOffset}),frame=local?siteFrame(phase):new T.Matrix3()
  const at=a=>V(...a).applyMatrix3(frame)
  const sun=at(data.sun),earth=at(data.toEarth),moon=at(data.toMoon)
  const site=V(cos(phase),sin(phase),0)
  const toRock=at(data.toRyugu)
  const nearRock=!local&&(body||toRock.length()<2*radius*innerHeight/Math.tan(u.fov*rad/2))
  const aspect=innerWidth/innerHeight
  const goal=V(),up=pole.clone()
  const a=u.az,b=u.alt,portrait=Math.max(1,1.38/aspect)
  const heat=local&&s.phase==='heat',mine=local&&s.phase==='mine'
  const D=(j,e)=>ja?j:e
  let fov=u.fov,span=local?14:7,lit=1
  const point=(target,offset)=>{
   camera.position.copy(target).add(offset)
   camera.up.copy(up)
   camera.lookAt(target)
  }
  world.visible=!sky&&!body
  world.position.set(0,0,0)
  world.quaternion.identity()
  if(local){
   patch??=add(scene,stone(true))
   patch.position.x=repeat*Math.round(s.x/repeat)-s.x
   // Render each cut at its surveyed east coordinate. Earlier reports
   // with only sector totals fall back to the middle of the sector.
   const width=2*PI*radius/560
   patch.userData.cuts.forEach((v,i)=>{
    const n=Math.round(s.x/width)+i-2,k=(((s.siteOffset||0)+n)%560+560)%560
    const kg=s.pits[k]||0,x=s.pitX?.[k]??n*width
    v.set(x-s.x+1,.1*clamp(kg/40))
   })
   world.position.z=s.z
   lit=illumination(s,t).flux?1:0
   if(s.z>3)span=Math.max(span,s.z*1.6)
  }
  if(patch)patch.visible=local
  if(nearRock){
   rock??=add(scene,stone(false))
   rock.rotation.z=spin({t,x:0})
   if(!toRock.lengthSq()&&!body)toRock.copy(site).negate()
   if(!body)toRock.setLength(toRock.length()+radius+20)
   // Compress distances beyond the far plane, preserving angular size.
   const k=body?1:Math.min(1,4500/toRock.length())
   rock.position.copy(toRock).multiplyScalar(k)
   rock.scale.setScalar(k)
  }
  if(rock)rock.visible=nearRock
  if(body){
   // Independent survey view of the spinning body. Keep a sunlit
   // crescent and a terminator in frame even on the site's night side.
   const az=Math.atan2(sun.y,sun.x)+.97+a,el=clamp(.14+b,-1.54,1.54)
   point(goal,V(cos(az)*cos(el),sin(az)*cos(el),sin(el)).multiplyScalar(1510*portrait))
   span=580
  }else if(sky){
   // Aim halfway between the true rays. Do not lift setting bodies
   // above the ridge to keep them in view.
   const earthDir=earth.clone().normalize(),forward=sun.clone().add(earthDir).normalize()
   const sep=sun.angleTo(earthDir)
   fov=clamp(Math.max(22,2*Math.atan(Math.tan(.5*sep)/(.64*aspect))/rad)*fov/42,6,145)
   if(sep>.001){
    up.crossVectors(sun,earthDir).normalize()
    if(up.z<0)up.negate()
   }else if(abs(forward.z)>.88)up.set(0,-1,0)
   forward.applyAxisAngle(up,a)
   forward.applyAxisAngle(forward.clone().cross(up).normalize(),-b)
   camera.up.copy(up)
   camera.position.set(.3,0,(local?s.z+2.95:0))
   camera.lookAt(forward.add(camera.position))
  }else if(local){
   const az=(heat?-.95:mine?-.62:-.28)+a
   const el=clamp((heat?.45:mine?.32:.23)+b,.04,1.55)
   const range=(heat?3.3:mine?3.6:5.94)*portrait
   goal.set(mine?.46:0,heat?-.51:0,s.z+(heat?.86:mine?.74:1.21))
   point(goal,V(cos(az)*cos(el),sin(az)*cos(el),sin(el)).multiplyScalar(range))
  }else{
   // The conic has centre endpoints. Add the radius in this display
   // frame only, so a near-endpoint lens never enters a solid body.
   if(!moon.lengthSq())moon.copy(sun).negate()
   moon.setLength(moon.length()+MOON.radius+20)
   const target=nearRock?toRock:moon
   const toward=target.clone().normalize()
   const angle=Math.asin(clamp((nearRock?radius:MOON.radius)/target.length()))*.84+.14
   const tangent=V().crossVectors(toward,abs(toward.z)<.97?pole:V(1,0,0)).normalize()
   const forward=toward.applyAxisAngle(tangent,angle)
   up.copy(tangent).cross(forward).normalize()
   const orientation=new T.Matrix4().makeBasis(forward.clone().negate(),tangent,up)
   world.quaternion.setFromRotationMatrix(orientation)
   world.rotateX(back?-.51:.48)
   world.rotateY(back?.32:.23)
   goal.set(0,0,back?.372:-.06).applyQuaternion(world.quaternion)
   const launch=!back&&!nearRock
   const view=forward.negate().applyAxisAngle(up,a+(launch?.31:0)).applyAxisAngle(tangent,b-(launch?.17:0))
   point(goal,view.multiplyScalar((back?1.8:14.5)*portrait))
  }
  if(world.visible){
   const incident=sun.clone().applyQuaternion(world.quaternion.clone().invert())
   poseMachine({back,local,m,s,sun:incident,articulate})
  }
  camera.fov=fov;camera.aspect=aspect;camera.near=body?1:back?.01:.033
  camera.updateProjectionMatrix()
  const intensity=SENSOR*lit/data.au**2
  light.intensity=intensity
  fill.intensity=intensity*(local?.045:.034)+SENSOR*skyIrradiance(0,u.optics?.photo)
  scene.environmentIntensity=intensity*(u.graphics?.bounce===false?0:local?.024:.008)
  light.target.position.copy(goal)
  light.position.copy(goal).addScaledVector(sun,2*span)
  Object.assign(light.shadow.camera,{left:-span,right:span,bottom:-span,top:span,near:.1,far:4*span})
  light.shadow.camera.updateProjectionMatrix()
  light.shadow.normalBias=span*.00095
  const close=!local&&!body&&moon.length()<1.6e9
  near.mesh.visible=close
  far.mesh.visible=!close
  if(close)near.update(camera,earth,moon,sun,EARTH.spin*t,u.lite,pole)
  else far.update(camera,sun,u.lite,data.au,earth,moon,renderer.domElement.height)
  expose(scene,camera,sun,frame.multiply(ecliptic),dt,u)
  labels.reset(u.clean)
  if(u.clean)return
  if(sky){
   if(local)labels.altitude(sun,earth,moon,ja)
   const mark=(dir,label,text,side,dy)=>{
    if(!local||dir.z>0)labels.mark(dir.clone().normalize().multiplyScalar(100).add(camera.position),label,text,side,dy)
   }
   const side=sun.clone().transformDirection(camera.matrixWorldInverse).x<0?-1:1
   mark(sun,D('太陽','Sun'),data.au.toFixed(3)+' au',side,-1)
   mark(earth,D('地球','Earth'),(earth.length()/1e6).toFixed(0)+' Mm',-side,1)
   mark(moon,D('月','Moon'),(moon.length()/1e6).toFixed(0)+' Mm',-side,-1)
  }else if(body){
   if(s&&site.dot(camera.position)>radius)labels.mark(site.multiplyScalar(radius+s.z),D('赤道の機体','Equatorial site'),s.z.toFixed(2)+' m',1,-1)
  }else if(local){
   if(heat)labels.mark(V(0,-.86,.73),D('加熱炉','Retort'),Math.round(s.temperature)+' K',-1,-1)
   else if(mine)labels.mark(V(.53,0,.66),D('捕獲袋','Capture bag'),s.raw.toFixed(2)+' kg',1,-1)
   else if(s.fixed||s.phase==='grip')labels.mark(V(.54,-.73,.14),D('把持爪','Rock claw'),s.fixed?D('固定済み','Latched'):Math.round(s.progress*100)+' %',-1,.87)
   else labels.mark(V(.395,-.42,s.z+.03),D('表面から','Above surface'),s.z.toFixed(2)+' m',-1,.74)
  }else if(back)labels.mark(goal,D('月帰還カプセル','Return capsule'),m.sample.cargo.toFixed(3)+' kg',1,-1)
  else labels.mark(V(0,0,.4).applyQuaternion(world.quaternion),D('結合ロボットと機材','Builder & payload'),m.mass.toFixed(1)+' kg',1,-1)
 }
 return {draw,hide:labels.hide}
}
