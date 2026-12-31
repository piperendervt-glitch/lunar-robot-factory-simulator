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
import {photoFinish} from './photo-finish.mjs'
import {cinematicHardware} from './cinematic-hardware.mjs'
import {podTrim,busTrim,transferTrim,wheelTrim,chips} from './ryugu-detail.mjs'
import {localLight} from './photo-light.mjs'
import {skyIrradiance} from './star-view.mjs'
import {ryuguSky,AU} from './ryugu-orbit.mjs'
import {WORLD,rockById,lightAt,height,radius} from './ryugu-world.mjs'
import {landscape,unit,groundPoint,latLon,tangent,bodyFrame} from './ryugu-landscape.mjs'
import {atlas,chart,moveChart,zoomChart,surfaceMarks,pointerLabel,wrap,label,coord} from './ryugu-atlas.mjs'
import {surfaceControls,planeView,rotatePlane} from './ryugu-controls.mjs'
import {tag} from './selection.mjs'
export {rubble} from './ryugu-landscape.mjs'

const {sin,cos,PI,abs}=Math, V=(...p)=>new T.Vector3(...p), rad=PI/180
const pole=V(0,0,1)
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

const gold='e8aa42',dark='17202c',alloy='bdc4c8',iron='586574',white='f2f0e6',orange='de511b',teal='377c94'
const signs=[-1,1]
function add(parent,o,x=0,y=0,z=0){
 parent.add(o)
 o.position.set(x,y,z)
 return o
}
export function samplePod(film=false){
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
 if(film===true)podTrim()
}

// Cache both shapes on demand. The original mesh stays attached to the
// existing joint and keeps its selection, lighting and handling history.
const alternatives=new WeakMap()
function changeShell(o,film,emit){
 let pair=alternatives.get(o)
 if(!pair){
  if(!film)return
  pair=[o.geometry,withDetail(()=>pack(emit))]
  alternatives.set(o,pair)
 }
 o.geometry=pair[film?1:0]
}
export function updateSamplePod(o,film){
 changeShell(o,film,()=>samplePod(true))
}

// The lunar view passes only shells still standing at their landing sites.
// Three crush legs terminate on the same surface as the lunar vehicles.
export function landedPods(scene,metal){
 const pods=[]
 return (sites,road,film=false)=>{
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
   const key=[sites[i].id,x,y,z,...feet,film].join()
   if(pods[i]?.userData.footprint===key)continue
   const g=withDetail(()=>pack(()=>{
    samplePod(film)
    for(const [u,v,h] of feet){
     C(u,v,h+.01,.041,.02,iron,12)
     R([u/2,v/2,.175],[u,v,h+.02],.013,alloy)
     R([u/2,v/2,.285],[u,v,h+.02],.008,gold)
    }
   }))
   const o=pods[i]??=add(scene,new T.Mesh(g,metal))
   if(o.geometry!==g){o.geometry.dispose();o.geometry=g}
   o.userData.footprint=key
   tag(o,'samplePod',sites[i].id)
   o.castShadow=o.receiveShadow=true
   o.position.set(x,y,z)
  }
 }
}
export function surveyOven(){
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
}
export function rockClaw(){
 R([-.11,0,.17],[.11,0,.17],.04,orange,12)
 for(const i of signs){
  R([i*.086,0,.17],[i*.156,0,.061],.026,iron)
  R([i*.156,0,.061],[i*.068,0,.013],.019,alloy)
 }
}

// Wheel and tool contacts along the local Z axis of the tilted body.
// Adding the radial gap directly to local Z can diverge on steep slopes.
export function onBed(parent,x,y){
 const base=V(x,y,0).applyQuaternion(parent.quaternion).add(parent.position)
 const axis=pole.clone().applyQuaternion(parent.quaternion)
 const gap=z=>{
  const v=base.clone().addScaledVector(axis,z),p=latLon(v)
  return radius(p.lat,p.lon)+height(p)-v.length()
 }
 const start=gap(0)
 if(abs(start)<.00001)return 0
 let a=0,b=start
 while(start*gap(b)>0&&abs(b)<WORLD.max)b*=2
 for(let i=0;i<24&&abs(a-b)>.00001;i++){
  const z=(a+b)/2
  if(start*gap(z)>0)a=z
  else b=z
 }
 return (a+b)/2
}

export function machine(parent){
 const metal=new T.MeshStandardMaterial({vertexColors:true,metalness:.24,roughness:.46})
 metal.userData.hardware=true
 metal.onBeforeCompile=sh=>localLight(sh,metal)
 const make=(o,fn,...v)=>{
  const part=add(o,new T.Mesh(withDetail(()=>pack(fn)),metal),...v)
  part.castShadow=part.receiveShadow=true
  return part
 }
 const bus=add(parent,new T.Group())
 make(bus,builderBody,0,0,.37)
 const deck=()=>{
  B(0,0,.34,.85,.96,.098,alloy,.05,.009)
  B(0,0,.293,.77,.86,.05,dark,.06)
  for(const i of signs){
   B(.38*i,0,.44,.127,.9,.17,white,.025,.011)
   B(.38*i,0,.465,.129,.91,.039,orange,.025)
   for(const j of signs){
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
  // Flexible bag suspended inside a rigid mouth and four corner rails.
  B(.5,0,.389,.26,.53,.022,iron)
  for(const i of signs)for(const j of signs){
   R([.5+i*.12,.254*j,.39],[.5+i*.12,.254*j,.74],.012,alloy)
   B(.5,.25*j,.72,.275,.024,.039,gold)
   B(.5+.124*i,0,.72,.02,.5,.04,gold)
  }
  // Bolted receiver and filter lines running to the return canister.
  group([0,-.66,0],0,surveyOven)
  // Return cradle, mast and two narrow-band feed horns.
  B(-.51,.011,.344,.418,.521,.096,alloy,.028)
  C(-.626,.02,.397,.195,.048,iron,24)
  C(-.35,.344,.85,.024,.694,alloy)
  B(-.35,.344,1.19,.156,.27,.109,white,.019)
  for(const s of signs){
   R([-.3,.344+.08*s,1.18],[-.248,.344+.08*s,1.18],.045,dark)
   R([-.248,.344+.08*s,1.18],[-.243,.344+.08*s,1.18],.033,'204968')
  }
 }
 const chassis=make(bus,deck)
 const collector=make(bus,()=>{
  lathe([[0,.085],[0,.105],[.17,.164],[.298,.278],[.4,.425],[.4,.411],[.31,.269],[.178,.15],[0,.085]],alloy,28)
  C(0,0,.001,.092,.013,dark,20)
  for(let i=0;i<8;i++)group([0,0,0],i*PI/4,()=>R([.103,0,0],[.425,0,.4],.01,gold))
 },0,-.85,.68)
 collector.quaternion.setFromUnitVectors(pole,V(-.76,-1.31,1.26).normalize())
 const aperture=add(collector,new T.Mesh(new T.CircleGeometry(.083,24),new T.MeshStandardMaterial({color:0x241811})),0,0,.01)
 const feet=[]
 for(const i of signs)for(const j of signs){
  const strut=make(bus,()=>R([0,0,0],[0,0,1],.023,alloy),i*.29,j*.31,.31)
  const wheel=make(bus,rim)
  function rim(){
   R([0,-.042,0],[0,.042,0],.075,dark,14)
   R([0,-.047,0],[0,.047,0],.052,gold,12)
   for(let k=-1;k<=1;k++)B(.028*k,0,0,.012,.096,.065,iron)
  }
  feet.push({i,j,strut,wheel,rim})
 }
 const bag=make(bus,()=>{
  B(0,0,.5,.238,.487,1,white,.024,.012)
  for(let i=1;i<6;i++)B(0,0,i/6,.244,.49,.021,iron,.014)
  B(0,0,1,.211,.456,.062,'665a4f',.02)
 },.5,0,.4)
 const lid=make(bus,()=>B(.132,0,0,.264,.52,.021,gold),.37,0,.747)
 const shoulder=[0,0,.72]
 const link=make(bus,()=>arm(shoulder,[.87,0,.74],orange,.72,0,0,.36))
 const sample=make(bus,()=>{
  for(let j=0;j<7;j++)C(.023*cos(j*5),.041*(j-3),.008*sin(j),.026,.036,'574e48',5)
 })
 const fingers=make(bus,rockClaw)
 const clawArm=make(bus,()=>{
  R([0,0,0],[0,0,1],.034,alloy)
  R([0,0,.15],[0,0,.65],.045,iron)
  R([0,0,.57],[0,0,.61],.048,gold)
 },0,-.394,.328)
 const extend=(o,target)=>{
  const d=target.clone().sub(o.position)
  o.scale.z=d.length()
  o.quaternion.setFromUnitVectors(pole,d.normalize())
 }
 const localPoint=p=>groundPoint(p).sub(parent.position).applyQuaternion(parent.quaternion.clone().invert())
 const wing=(mirror,y,inner)=>{
  const stand=make(bus,()=>{
   for(const s of signs){
    const base=inner?[-.76+s*.157,inner,.654]:[s*.26,Math.sign(y)*.386,.414]
    R(base,[-.76+s*.157,y,.654],.021,alloy)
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
 // Distinct trackers share a pair of continuous spars. Build the extra
 // segments only if the telemetry actually calls for more than one wing.
 const wings=(mirror,first,spacing)=>{
  const row=[wing(mirror,first)]
  return (count,axis)=>{
   while(row.length<count&&row.length<4){
    const inner=first+(row.length-1)*spacing
    row.push(wing(mirror,inner+spacing,inner))
   }
   row.forEach((aim,i)=>aim(i<count,axis))
  }
 }
 const pv=wings(false,2.33,3.7),mirror=wings(true,-2.16,-3)
 const capsule=make(parent,samplePod)
 const booster=()=>{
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
 }
 const stage=make(parent,booster)
 let prev,trim=false
 return ({back,local,m,s,sun,articulate,land,graphics})=>{
  photoFinish(metal,graphics)
  const film=cinematicHardware(graphics)
  if(trim!==film){
   trim=film
   updateSamplePod(capsule,film)
   changeShell(chassis,film,()=>{deck();busTrim()})
   changeShell(stage,film,()=>{booster();transferTrim()})
   changeShell(sample,film,chips)
   for(const {wheel,rim} of feet)changeShell(wheel,film,()=>{rim();wheelTrim()})
  }
  bus.visible=local||!back
  capsule.visible=!local||!back
  capsule.position.set(...(back?[0,0,0]:[-.626,.02,.42]))
  stage.visible=!local&&!back
  stage.scale.z=1.3
  if(back&&!local)return
  const active=local&&s.phase==='mine'
  const grip=local&&s.fixed
  const grounded=local&&s.z<.001
  for(const {i,j,strut,wheel} of feet){
   const x=i*.395,y=j*.416,z=grounded?onBed(parent,x,y):0
   wheel.position.set(x,y,z+.075)
   wheel.rotation.y=s?.phase==='drive'?s.progress*50:0
   extend(strut,wheel.position)
  }
  fingers.visible=clawArm.visible=!!(s?.kit?.claw??m.gear??s?.gear)
  fingers.position.set(.51,-.59,.128)
  fingers.quaternion.identity()
  const rock=local&&s.rock&&rockById(s.rock)
  if(rock){
   const hit=land.gripPoint(s),progress=grip?1:s.progress
   if(hit){
    const inv=parent.quaternion.clone().invert()
    fingers.position.lerp(hit.point.clone().sub(parent.position).applyQuaternion(inv),progress)
    fingers.quaternion.slerp(new T.Quaternion().setFromUnitVectors(pole,hit.normal.clone().applyQuaternion(inv)),progress)
   }else{
    // A small rock may fall outside the detailed mesh when zoomed out.
    const v=unit(s),delta=unit(rock).sub(v)
    const gap=delta.length()*(radius(s.lat,s.lon)+rock.r)/2
    const factor=clamp(1-(rock.a-.12)/gap)
    fingers.position.lerp(localPoint(latLon(v.addScaledVector(delta,factor))),progress)
   }
   fingers.position.z+=.28*sin(progress*PI)
  }
  extend(clawArm,fingers.position.clone().add(V(0,0,.17).applyQuaternion(fingers.quaternion)))
  bag.scale.z=.038+.27*clamp((s?.raw||0)/(s?.kit?.bag||18))
  lid.rotation.y=s?.closed?0:-1.47
  const phase=active?s.progress*8%1:0
  const tip=V(.87,0,.74)
  if(active){
   const cut=localPoint(s.digPoint||s)
   if(Math.hypot(cut.x,cut.y)<.78)cut.set(.85,0,onBed(parent,.85,0))
   cut.z+=.132
   const amount=clamp((phase-.28)/.37)-clamp((phase-.77)/.23)
   tip.copy(cut).lerp(V(.49,0,.943),amount)
   tip.z+=Math.sin(PI*amount)*.47
  }
  const pose=tip.toArray(),key=pose.join()
  const reach=Math.max(.72,tip.distanceTo(V(...shoulder))*.52)
  if(prev!==key)articulate(link,()=>arm(shoulder,pose,orange,reach,0,0,.36))
  prev=key
  sample.visible=active&&phase>.24&&phase<.76
  if(sample.visible)sample.position.copy(tip).add(V(.05,0,-.072-.15*clamp((phase-.65)/.11)))
  const light=!local||lightAt(s,s.t).flux
  const kit=s?.kit??m.kit
  pv((kit?.panel??6)/6,light?sun:pole)
  const mirrors=Number(kit?.mirror??m.mirror??s?.mirror??false)
  collector.visible=mirrors>0
  mirror(mirrors,local&&s.phase==='heat'&&light?sun:null)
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
  const h=100
  q.font='13px system-ui'
  q.shadowColor='#000';q.shadowBlur=4
  q.fillStyle='#ddecf8'
  q.fillText((ja?'太陽の高さ　':'Sun elevation   ')+degrees(sun),22,h)
  q.fillText((ja?'地球の高さ　':'Earth elevation   ')+degrees(earth),22,h+21)
  q.fillText((ja?'地球と月の角度　':'Earth–Moon angle   ')+gap,22,h+42)
  q.shadowBlur=0
 }
 return {hide,reset,mark,altitude,q}
}

const px=(xy,r)=>xy&&{...xy,r}
const robotHit=(obj,x,y)=>obj&&Math.hypot(x-obj.x,y-obj.y)<=14
function skyPointer(q,camera,v,text,color,w,h,index){
 const n=v.clone().transformDirection(camera.matrixWorldInverse)
 const size=Math.hypot(n.x,n.y)||1
 const x=clamp(w/2+(.44-.07*index)*w*n.x/size,48,w-48)
 const y=clamp(h/2-(.34-.07*index)*h*n.y/size,93,h-135)
 q.save()
 q.translate(x,y);q.rotate(Math.atan2(-n.y,n.x))
 q.fillStyle=color;q.beginPath();q.moveTo(14,0);q.lineTo(-5,-4);q.lineTo(-5,4);q.closePath();q.fill()
 q.restore()
 label(q,x,y+10,text,color,true)
}

function mapView(ry,q,controls,state,w,h){
 const s=ry.mission.surface
 const b=chart(state,w,h)
 // Repaint the base chart before the subsolar point has moved half a
 // pixel. Save and camera changes invalidate the projection immediately.
 const key=[w,h,innerWidth,innerHeight,ry.ja,state.zoom,state.lat,state.lon,
  Math.floor(ry.t*720*b.scale/WORLD.period)].join()
 if(key!==state.key){
  const layer=state.chart??=document.createElement('canvas')
  layer.width=innerWidth;layer.height=innerHeight
  state.hit=atlas(layer.getContext('2d'),b,ry)
  state.key=key
 }
 const plane=planeView(state)
 const project=p=>{
  const pos=b.project(p)
  const [x,y]=plane.forward(pos.x-w/2,pos.y-h/2)
  return {x:x+w/2,y:y+h/2}
 }
 const unproject=(x,y)=>{
  const [dx,dy]=plane.inverse(x-w/2,y-h/2)
  return [w/2+dx,h/2+dy]
 }
 q.fillStyle='#071019';q.fillRect(0,0,innerWidth,innerHeight)
 q.save()
 q.beginPath();q.rect(0,0,w,h);q.clip()
 q.translate(w/2,h/2);q.scale(1,Math.cos(state.tilt||0));q.rotate(state.angle||0);q.translate(-w/2,-h/2)
 q.drawImage(state.chart,0,0)
 if(controls.hover?.kind==='rock'){
  const p=controls.hover,{x,y}=b.project(p)
  const ry=b.scale*p.a/(p.r*rad),rx=ry/Math.max(.004,cos(p.lat*rad))
  q.beginPath();q.ellipse(x,y,rx+3,ry+3,0,0,2*PI)
  q.strokeStyle='#ffe9a1';q.lineWidth=2;q.stroke()
 }
 q.restore()
 const robot=s&&px(project(s),12)
 surfaceMarks(q,ry,w,h,project,robot,180*b.scale)
 const hover=controls.set({view:state,pick:ry.pick,selected:ry.selected,
  hit:(x,y)=>robotHit(robot,x,y)?{kind:'robot',lat:s.lat,lon:s.lon}:state.hit(...unproject(x,y)),
  focus:p=>{
   state.lat=p.lat;state.lon=p.lon
   state.zoom=Math.min(500,Math.max(state.zoom*2,p.kind==='robot'?44:10))
  },
  zoom:(f,x,y)=>zoomChart(state,w,h,...unproject(x,y),f),
  pan:(dx,dy)=>moveChart(state,w,h,...plane.inverse(dx,dy)),
  rotate:(dx,dy)=>rotatePlane(state,dx,dy)})
 pointerLabel(q,ry,w,h,hover)
}

export function ryuguView(renderer,stars,environment,expose,articulate,surround){
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(42,1,.025,6000)
 const light=new T.DirectionalLight(0xfff6ea),fill=new T.AmbientLight(0xdbe6ff)
 const bounce=new T.HemisphereLight(0x000000,0xfff6ea,0)
 const world=new T.Group(),poseMachine=machine(world)
 const far=distantSky(stars),near=spaceSky(stars)
 const labels=overlay(renderer.domElement,camera),{q}=labels
 const controls=surfaceControls(renderer.domElement)
 const ray=new T.Raycaster()
 scene.add(light,light.target,fill,bounce,world,far.mesh,near.mesh)
 scene.environment=environment
 light.shadow.mapSize.set(2048,2048)
 light.shadow.bias=-.00019
 let land,state
 function draw(u,dt){
  const {mission:m,ja}=u.ryugu,s=m.surface
  const back=m.phase==='back'||m.phase==='home'||!!(m.phase==='lost'&&m.sample&&m.back)
  // Keep the observer and instrument at the site when the sealed pod
  // departs. Only an explicit choice of the close-up may follow the pod.
  // A failed flight is shown at the last known site or on its own leg.
  const t=m.phase==='lost'&&s&&!back?s.t:u.ryugu.t
  const ry=m.phase==='surface'?u.ryugu:{...u.ryugu,t,selected:false,target:null,path:null,pick:null}
  const sky=u.observe==='ryuguSky',body=u.observe==='ryuguBody',map=u.observe==='ryuguMap'
  if(state?.view!==u.observe||state.id!==m.id||state.choice!==u.ryuguViewId){
   state={view:u.observe,id:m.id,choice:u.ryuguViewId,pod:back,pan:V(),shift:new T.Vector2(),zoom:1,lon:s?.lon||0,lat:body?s?.lat||0:0}
  }else controls.step(dt,ry.edgePan)
  const local=!!s&&(!state.pod||sky)&&!body
  const leg=body||local?null:back?m.back:m.out
  const data=ryuguSky(t,leg),frame=local||body?bodyFrame(t):new T.Matrix3()
  const at=a=>V(...a).applyMatrix3(frame)
  const sun=at(data.sun),earth=at(data.toEarth),moon=at(data.toMoon)
  const site=s?unit(s):V(1,0,0)
  const toRock=at(data.toRyugu)
  const nearRock=!local&&(body||toRock.length()<2*WORLD.max*innerHeight/Math.tan(u.fov*rad/2))
  const w=Math.max(180,innerWidth-(ry.panelWidth||0))
  const h=Math.max(300,innerHeight-(ry.panelWidth?0:ry.panelHeight||0))
  labels.reset(u.clean&&!map)
  if(map){mapView(ry,q,controls,state,w,h);return}
  const aspect=innerWidth/innerHeight
  const goal=V(),up=pole.clone()
  const a=u.az,b=u.alt,portrait=Math.max(innerHeight/h,1.25*innerHeight/w)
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
  if(local||nearRock)land??=landscape(scene)
  if(land)land.object.visible=local||nearRock
  if(land?.object.visible)land.detail(controls.hover,s,u.graphics)
  if(local){
   world.position.copy(groundPoint(s))
   world.quaternion.copy(tangent(s,s.z<.01))
   lit=lightAt(s,t).flux?1:0
   land.object.position.set(0,0,0);land.object.scale.setScalar(1);land.object.quaternion.identity()
   if(s.z>3)span=Math.max(span,Math.min(580,s.z*1.6))
  }
  if(nearRock){
   const rock=land.object
   land.refresh(null)
   rock.quaternion.identity()
   if(!body){
    const rot=bodyFrame(t).transpose()
    rock.quaternion.setFromRotationMatrix(new T.Matrix4().setFromMatrix3(rot))
    if(!toRock.lengthSq())toRock.copy(site).negate().applyQuaternion(rock.quaternion)
    const subpoint=latLon(toRock.clone().negate().applyMatrix3(bodyFrame(t)))
    toRock.setLength(toRock.length()+groundPoint(subpoint).length()+20)
   }
   // Compress distances beyond the far plane, preserving angular size.
   const k=body?1:Math.min(1,4500/toRock.length())
   rock.position.copy(toRock).multiplyScalar(k)
   rock.scale.setScalar(k)
  }
  if(body){
   // The camera is fixed to the chosen meridian. Lighting and the
   // terminator advance with time, independently of any camera gestures.
   const aim=unit(state)
   point(goal,aim.multiplyScalar(1860*portrait))
   span=580
  }else if(sky){
   // On entering the site sky view, frame the local horizon if both
   // bodies have already set. Retain this bearing until a camera gesture.
   const earthDir=earth.clone().normalize(),forward=sun.clone().add(earthDir).normalize()
   const sep=sun.angleTo(earthDir)
   fov=clamp(Math.max(22,2*Math.atan(Math.tan(.5*sep)/(.64*aspect))/rad)*fov/42,6,145)
   if(sep>.001){
    up.crossVectors(sun,earthDir).normalize()
    if(up.z<0)up.negate()
   }else if(abs(forward.z)>.88)up.set(0,-1,0)
   if(local){
    if(!state.sky){
     const d=forward.clone().applyQuaternion(tangent(s).invert())
     state.sky={angle:Math.atan2(d.y,d.x),height:clamp(Math.asin(d.z),.15,1.49),fov:clamp(fov,42,112)}
    }
    fov=clamp(state.sky.fov*u.fov/42,5,145)
    const theta=state.sky.angle+a,alt=clamp(state.sky.height+b,-1.55,1.55)
    up.copy(site)
    forward.set(cos(theta)*cos(alt),sin(theta)*cos(alt),sin(alt)).applyQuaternion(tangent(s))
   }else{
    forward.applyAxisAngle(up,a)
    forward.applyAxisAngle(forward.clone().cross(up).normalize(),-b)
   }
   camera.up.copy(up)
   if(local){
    land.refresh(s)
    camera.position.copy(world.position).addScaledVector(site,2.95)
   }else camera.position.set(.3,0,0)
   camera.lookAt(forward.add(camera.position))
  }else if(local){
   const az=-1.07+a,el=clamp(.69+b,.07,1.53)
   const range=8.8*portrait/state.zoom
   const offset=V(cos(az)*cos(el),sin(az)*cos(el),sin(el)).applyQuaternion(world.quaternion)
   const localPan=state.pan.clone().applyQuaternion(world.quaternion)
   goal.copy(world.position).add(localPan)
   up.applyQuaternion(world.quaternion)
   if(state.pan.lengthSq()>.01&&s.z<1)goal.copy(groundPoint(latLon(goal)))
   goal.addScaledVector(up,1)
   point(goal,offset.multiplyScalar(range))
   const focus=latLon(goal)
   land.refresh(s.z>160||range>180?null:focus,true)
   // A close foreground rock may reach above the eye. Keep the camera
   // outside the same solid used for landing and picking.
   const camSite=latLon(camera.position),clearance=groundPoint(camSite).length()+.22
   if(camera.position.length()<clearance){
    camera.position.setLength(clearance)
    camera.lookAt(goal)
   }
  }else{
   // The conic has centre endpoints. Add the radius in this display
   // frame only, so a near-endpoint lens never enters a solid body.
   if(!moon.lengthSq())moon.copy(sun).negate()
   moon.setLength(moon.length()+MOON.radius+20)
   const target=nearRock?toRock:moon
   const toward=target.clone().normalize()
   const angle=Math.asin(clamp((nearRock?WORLD.max:MOON.radius)/target.length()))*.84+.14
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
   poseMachine({back,local,m,s,sun:incident,articulate,land,graphics:u.graphics})
  }
  camera.fov=fov;camera.aspect=aspect;camera.near=body?1:back?.01:.033
  camera.far=Math.max(6000,2*camera.position.length())
  camera.setViewOffset(innerWidth,innerHeight,(innerWidth-w)/2-state.shift.x,(innerHeight-h)/2-state.shift.y,innerWidth,innerHeight)
  camera.updateProjectionMatrix()
  camera.updateMatrixWorld()
  const intensity=SENSOR*lit/data.au**2
  light.intensity=intensity
  // Boost the display of starlit surfaces in the reconstruction only.
  // The optical sky and the machine's physical light budget are untouched.
  const nightGain=local&&!lit&&!sky&&!u.optics?.photo?48:1
  // Airless daylight. Do not light the local umbra with a fraction of
  // the unoccluded Sun or the environment used for spacecraft in flight.
  fill.intensity=(local?0:intensity*.034)+nightGain*SENSOR*skyIrradiance(0,u.optics?.photo)
  scene.environmentIntensity=intensity*(local||u.graphics?.bounce===false?0:.008)
  // One diffuse reflection from a horizontal half-space (black sky).
  bounce.position.copy(site)
  bounce.intensity=local&&u.graphics?.bounce!==false?intensity*.045*Math.max(0,site.dot(sun)):0
  // Changing the shadow count also refreshes the materials when switching
  // to or from a preset without a shadow pass. Never sample a retired map.
  light.castShadow=renderer.shadowMap.enabled
  const detail=local&&span<32
  const pixels=Math.min(renderer.capabilities.maxTextureSize,detail?([1024,1536,3072,4096][u.graphics?.shadow]??3072):2048)
  if(light.shadow.mapSize.x!==pixels){
   light.shadow.map?.dispose()
   light.shadow.map=null
   light.shadow.mapSize.set(pixels,pixels)
  }
  light.shadow.bias=detail?-.000052:-.00019
  light.target.position.copy(goal)
  light.position.copy(goal).addScaledVector(sun,2*span)
  Object.assign(light.shadow.camera,{left:-span,right:span,bottom:-span,top:span,near:.1,far:4*span})
  light.shadow.camera.updateProjectionMatrix()
  if(land?.object.visible)land.sunDisc(data.au,light.shadow.camera)
  scene.userData.groundFlux=local?bounce.intensity:null
  light.shadow.normalBias=detail?2.25*span/pixels:span*.00095
  const close=!local&&!body&&moon.length()<1.6e9
  near.mesh.visible=close
  far.mesh.visible=!close
  if(close)near.update(camera,earth,moon,sun,EARTH.spin*t,u.lite,pole,1,cinematicHardware(u.graphics),t)
  else far.update(camera,sun,u.lite,data.au,earth,moon,renderer.domElement.height)
  // In the brightness-enhanced diagram a camera cut from the Moon
  // should not leave the instrument black while its meter adjusts.
  const cameraUI=nightGain>1?{...u,optics:{...u.optics,speed:150}}:u
  surround.withMap(scene,u.graphics,local?{site,sun,intensity}:null,()=>expose(scene,camera,sun,frame.multiply(ecliptic),dt,cameraUI))
  if(cameraUI!==u&&cameraUI.exposure)u.exposure=cameraUI.exposure
  const project=v=>{
   const p=v.clone().project(camera)
   if(p.z>1||p.z< -1)return null
   return {x:(1+p.x)*innerWidth/2,y:(1-p.y)*innerHeight/2}
  }
  const visible=p=>{
   const v=groundPoint(p)
   if(body&&v.dot(camera.position)<v.lengthSq())return null
   return project(v)
  }
  const robot=body&&s?px(visible(s),12):local?px(project(world.localToWorld(V(0,0,.56))),
   clamp(.78*innerHeight/(2*Math.tan(rad*fov/2)*camera.position.distanceTo(world.position)),14,154)):null
  const hit=(x,y)=>{
   if(sky||(!body&&!local))return null
   if(robotHit(robot,x,y))return {kind:'robot',lat:s.lat,lon:s.lon}
   ray.setFromCamera({x:2*x/innerWidth-1,y:1-2*y/innerHeight},camera)
   return land.hit(ray,local?world:null)
  }
  const rotate=(dx,dy)=>{
   if(body){
    state.lon=wrap(state.lon-dx*.25*fov/42)
    state.lat=clamp(state.lat+dy*.25*fov/42,-89.99,89.99)
   }else{
    u.az-=dx*.007*fov/42
    u.alt=clamp(u.alt+dy*.006*fov/42,local&&!sky?-.62:-1.53,local&&!sky?.84:1.53)
   }
  }
  const hover=controls.set(u.clean?null:{view:state,pick:ry.pick,hit,rotate,selected:ry.selected,
   zoom:(f,x,y)=>{
    if(local&&!sky){
     const zoom=clamp(state.zoom*f,.025,3)
     ray.setFromCamera({x:2*x/innerWidth-1,y:1-2*y/innerHeight},camera)
     // Dolly toward the terrain under the pointer, using the same solid
     // as selection. A point in space has no surface to anchor to.
     const p=ray.intersectObject(land.object)[0]?.point
     if(p&&!robotHit(robot,x,y)){
      const offset=p.sub(goal).applyQuaternion(world.quaternion.clone().invert())
      state.pan.addScaledVector(offset,1-state.zoom/zoom)
     }
     state.zoom=zoom
    }else{
     const prev=u.fov
     u.fov=clamp(prev/f,2,85)
     const step=1-Math.tan(rad*prev/2)/Math.tan(rad*u.fov/2)
     state.shift.x+=(x-w/2-state.shift.x)*step
     state.shift.y+=(y-h/2-state.shift.y)*step
    }
   },pan:(dx,dy)=>{
    if(!local||sky){state.shift.x+=dx;state.shift.y+=dy;return}
    const az=-1.07+u.az,el=clamp(.69+u.alt,.07,1.53)
    const k=2*camera.position.distanceTo(goal)*Math.tan(rad*fov/2)/innerHeight
    state.pan.x+=k*(sin(az)*dx-cos(az)*dy/sin(el))
    state.pan.y+=k*(-cos(az)*dx-sin(az)*dy/sin(el))
   },focus:p=>{
    state.shift.set(0,0)
    if(body){
     state.lon=p.lon;state.lat=clamp(p.lat,-89.99,89.99);u.fov=clamp(u.fov*.46,2,42)
    }else if(local){
     if(p.kind==='robot')state.pan.set(0,0,0)
     else state.pan.copy(groundPoint(p)).sub(world.position).applyQuaternion(world.quaternion.clone().invert())
     state.zoom=Math.min(3,Math.max(1.5,state.zoom*1.5))
    }
   }})
  if(u.clean)return
  if(sky){
   const relative=v=>v.clone().applyQuaternion(tangent(s).invert())
   if(local)labels.altitude(relative(sun),relative(earth),relative(moon),ja)
   const mark=(dir,label,text,side,dy)=>{
    if(!local||dir.dot(site)>0)labels.mark(dir.clone().normalize().multiplyScalar(100).add(camera.position),label,text,side,dy)
   }
   const side=sun.clone().transformDirection(camera.matrixWorldInverse).x<0?-1:1
   const km=metres=>Math.round(metres/1000).toLocaleString('en-US')+' km'
   mark(sun,D('太陽','Sun'),km(data.au*AU),side,-1)
   mark(earth,D('地球','Earth'),km(earth.length()),-side,1)
   mark(moon,D('月','Moon'),km(moon.length()),-side,-1)
  }else if(body){
   surfaceMarks(q,ry,w,h,visible,robot)
   skyPointer(q,camera,sun,D('太陽','Sun'),'#ffd278',w,h,0)
   skyPointer(q,camera,earth,D('地球','Earth'),'#83ccff',w,h,1)
  }else if(local){
   const part=(p,title,value,side,dy)=>labels.mark(world.localToWorld(V(...p)),title,value,side,dy)
   if(heat)part([0,-.86,.73],D('加熱する炉','Heater'),Math.round(s.temperature)+' K',-1,-1)
   else if(mine||s.raw)part([.53,0,.66],s.closed?D('閉じた袋','Closed bag'):D('がれきの袋','Rubble bag'),s.raw.toFixed(2)+' kg',1,-1)
   else if(s.fixed||s.phase==='grip')part([0,-.39,.33],D('岩をつかむ爪','Claw'),s.fixed?D('岩 ','Rock ')+s.rock:Math.round(s.progress*100)+' %',-1,.87)
   surfaceMarks(q,ry,w,h,visible,robot,Infinity,true)
   const floor=innerWidth<=620&&ry.panelHeight?innerHeight-ry.panelHeight-158:h-110
   label(q,16,floor,coord(s)+'　'+D('真下の地面・岩から ','Above local surface ')+s.z.toFixed(2)+' m')
   if(!lit)label(q,16,floor-27,nightGain>1?D('夜・明るさを補った図','Night · brightness enhanced'):D('夜・太陽は地平線の下','Night · Sun below horizon'),'#8bb3e0')
   if(back)label(q,16,90,D('現地に残した機体 · 最後の報告','Robot left at site · last report'))
   else if(m.phase==='lost')label(q,16,90,D('最後の報告の位置','Last reported position'))
  }else if(back)labels.mark(goal,D('月へ戻す密閉容器','Sealed return pod'),D('中身 ','Contents ')+m.sample.cargo.toFixed(3)+' kg',1,-1)
  else labels.mark(V(0,0,.4).applyQuaternion(world.quaternion),D('機体と機材','Spacecraft and equipment'),m.mass.toFixed(1)+' kg',1,-1)
  pointerLabel(q,ry,w,h,hover)
 }
 return {draw,hide:()=>{labels.hide();controls.set(null);state=null}}
}
