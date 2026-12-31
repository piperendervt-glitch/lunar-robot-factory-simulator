// A rendering adapter only. No construction or tracking state lives here.
import * as T from 'three'
import {machineLevel} from './cinematic-machines.mjs'
import {pack} from './assemblies.mjs'
import {box as B,cyl as C,rod as R,lathe,withDetail} from './mesh.mjs'
import {opticalClear} from './solar.mjs'
import {paneMaterial} from './optical-view.mjs'
import {clamp} from './physics.mjs'
import {parkBoxCapacity} from './park-parts.mjs'
import {ease,railOffset,parkClimb} from './park-pose.mjs'
import {tag} from './selection.mjs'
import {BUCKET} from './realism.mjs'
import * as parts from './park-geometry.mjs'

const V=(...a)=>new T.Vector3(...a),Q=()=>new T.Quaternion(),M=()=>new T.Matrix4()
const up=V(0,0,1),one=V(1,1,1),pi=Math.PI
const shift=(x,y,z)=>M().makeTranslation(x,y,z)
const offset=(frame,x,y,z)=>frame.clone().multiply(shift(x,y,z))
const pose=(p,q)=>M().compose(p,q,one)
const yaw=a=>Q().setFromAxisAngle(up,a)
const packPart=(fn,level)=>level===2?withDetail(()=>pack(fn)):pack(fn)
function cord(a,b){
 const axis=b.clone().sub(a),length=axis.length()
 return M().compose(a,Q().setFromUnitVectors(up,axis.normalize()),V(1,1,length))
}

// Average one periodic metal contact over the projected pixel, including
// fractional cells at either end. A one-pixel line at 1 km would be far
// wider than a real bus strip and would turn the whole field silver.
export const wireCoverage=`
   vec2 intervalIntegral(vec2 p,vec2 width){
    return floor(p)*width+min(fract(p),width);
   }
   vec2 wireCoverage(vec2 p,vec2 width){
    vec2 span=max(vec2(.001),fwidth(p)),a=p+.5*width;
    vec2 v=(intervalIntegral(a+.5*span,width)-intervalIntegral(a-.5*span,width))/span;
    return mix(v,width,smoothstep(vec2(.45),vec2(.95),span));
   }
  `

// Reuse the thin film, grid, roughness and specular response of the
// existing optical tracker. Visible from behind is the sewn backing.
// A single instanced colour carries the measured optical coverage.
export function arrayMaterial(){
 const m=paneMaterial(false,`vec2 grid=wireCoverage(pitch,vec2(.008,.012));`),compile=m.onBeforeCompile
 m.side=T.DoubleSide
 m.customProgramCacheKey=()=>'park-pv'
 m.onBeforeCompile=sh=>{
  compile(sh)
  sh.fragmentShader=wireCoverage+sh.fragmentShader.replace('#include <roughnessmap_fragment>',`$&
   vec2 tile=paneUV*vec2(6.,1.);
   vec2 blur=min(fwidth(tile),vec2(.48));
   vec2 seam=wireCoverage(tile,vec2(.012));
   vec2 battens=wireCoverage(paneUV*vec2(1.,.25),vec2(.0133,.019));
   float binding=max(battens.x,battens.y);
   if(!gl_FrontFacing){
    float fold=sin(6.283*tile.x+.46*cos(8.*tile.y))*cos(3.14*tile.y+.31*sin(4.*tile.x));
    float weft=sin(670.*tile.x)*sin(670.*tile.y)*(1.-smoothstep(.001,.009,blur.x));
    diffuseColor.rgb=vec3(.81,.788,.744)*(1.+.093*fold+.07*weft);
    diffuseColor.rgb*=1.-.42*max(seam.x,seam.y)-.49*binding;
    roughnessFactor=.83;
   }else{
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.088,.081,.065),max(seam.x,seam.y));
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.268,.264,.252),binding);
    float cover=1.-vColor.r;
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.1375,.1345,.1295),cover);
    roughnessFactor=mix(roughnessFactor,1.,cover);
   }`).replace('#include <lights_physical_fragment>',`$&
    // Residual specular colour after the blue antireflection film.
    if(gl_FrontFacing)material.specularColor*=vec3(.118,.149,.23);
   `)
 }
 return m
}
export function panels(n){
 const p=[],uv=[]
 for(let i=0;i<n;i++){
  const [x,y,z]=n===1?[0,0,0]:parts.paneCentre(i)
  for(const [u,v] of [[0,0],[1,0],[1,1],[1,1],[0,1],[0,0]]){
   p.push(x+3*u-1.5,y,z+2*v-1)
   uv.push(u,4*v)
  }
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(p,3))
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 g.computeVertexNormals()
 return g
}
function earthFill(l){
 const g=pack(()=>parts.ballast(l)),p=g.attributes.position
 const uv=new T.BufferAttribute(new Float32Array(2*p.count),2)
 for(let i=0;i<p.count;i++)uv.setXY(i,p.getX(i),p.getY(i))
 return g.setAttribute('uv',uv)
}

// Keep the slot and matrix buffer stable between frames. Both the normal
// shadow views and ray-scene.Placement consume this very same InstancedMesh.
// Only changed slots invalidate their bounds or dirty the GPU buffer.
function batches(scene,metal){
 const entries=new Map()
 function mesh(g,m,n,name){
  const o=tag(new T.InstancedMesh(g,m,n),'park')
  o.name='park-'+name;o.count=0
  o.userData.instances=[]
  o.castShadow=o.receiveShadow=true
  scene.add(o)
  return o
 }
 function put(name,id,matrix,build,material=metal,clear){
  let b=entries.get(name)
  if(!b){
   b={o:mesh(build(),material,8,name),count:0}
   entries.set(name,b)
  }
  let o=b.o
  const i=b.count++
  if(i===o.instanceMatrix.count){
   const next=mesh(o.geometry,o.material,2*i,name)
   next.userData.instances=o.userData.instances
   next.instanceMatrix.array.set(o.instanceMatrix.array)
   if(o.instanceColor){
    next.setColorAt(0,new T.Color())
    next.instanceColor.array.set(o.instanceColor.array)
   }
   o.removeFromParent();o.dispose()
   b.o=o=next
  }
  o.userData.instances[i]=id
  if(clear!=null&&o.instanceColor?.array[i*3]!==Math.fround(clear)){
   o.setColorAt(i,new T.Color().setScalar(clear))
   o.instanceColor.needsUpdate=true
  }
  const a=o.instanceMatrix.array,e=matrix.elements
  for(let j=0;j<16;j++)if(a[i*16+j]!==Math.fround(e[j])){
   o.setMatrixAt(i,matrix)
   b.dirty=true;break
  }
 }
 return {put,flush(){
  for(const b of entries.values()){
   const {o,count,dirty}=b
   o.visible=!!count
   if(dirty||o.count!==count){
    o.count=count
    o.instanceMatrix.needsUpdate=true
    o.boundingSphere=null;o.boundingBox=null
   }
   b.dirty=false;b.count=0
  }
 }}
}

export function frame(t,az){
 const q=t.fallen?Q().setFromAxisAngle(V(-t.fallY,t.fallX,0),t.fallAngle):
  Q().setFromUnitVectors(up,V(t.tiltX||0,t.tiltY||0,1).normalize())
 const deck=pose(V(t.x,t.y,t.baseZ),t.fallen?Q():q)
 const rotor=t.fallen?pose(V(t.x,t.y,t.baseZ+1.4),q).multiply(shift(0,0,-1.4)):deck.clone()
 rotor.multiply(M().makeRotationZ(pi-(t.fallen?t.fallAz:az)))
 return {deck,rotor}
}
export function parkView({scene,metal,looseSoil,base,support,cover=arrayMaterial(),brace}){
 const pool=batches(scene,metal),put=pool.put
 const piece=(name,t,m,l,fn)=>put(name+l,t.id,m,()=>packPart(fn,l))
 const panel=(t,m,n)=>put('pv'+n,t.id,m,()=>panels(n),cover,opticalClear(t.plantDust)*(1-(t.damage||0)))
 const levels=new Map()
 let active=false
 const wires=parkWires(put,base)
 function draw(t,eye,road,az,density,w,workers,fleet,optics){
  const final=t.ready||t.panels===40
  const d=Math.hypot(t.x-eye.x,t.y-eye.y,eye.z-clamp(eye.z,t.baseZ,t.baseZ+34))
  const old=levels.get(t.id)
  const l=optics&&density>=2?machineLevel(d,optics,70,210,old):
   density>=2&&d<(old===2?48:42)?2:d<(density?old?197:178:64)?1:0
  levels.set(t.id,l)
  const {deck,rotor}=frame(t,az)
  const seating=t.phase==='base'&&!t.footing&&!final
  const count=seating?Math.min(4,Math.floor(5*t.progress)):4
  if(count===4)piece('base',t,deck,l,()=>parts.chassis(l))
  for(let i=0;i<count;i++){
   const dx=i%2?4:-4,dy=i>=2?4:-4
   const f=t.feet?.[i]||{x:t.x+dx,y:t.y+dy,z:road(t.x+dx,t.y+dy)}
   const p=V(f.x,f.y,support?support(f.x,f.y,f.z):f.z),angle=Math.atan2(dy,dx)-pi/4
   const m=pose(p,yaw(angle))
   piece('foot',t,m,l,()=>parts.bin(l))
   if(i===3&&l)piece('drawer',t,m,1,parts.drawer)
   if(t.soil>0){
    const h=.17+.85*clamp(t.soil/parkBoxCapacity)
    const q=l===2?2:1
    put('soil'+q,t.id,offset(m,0,0,h),()=>earthFill(q),looseSoil)
    if(l===2)piece('spill',t,m,1,parts.spills)
   }
   // The jacks have nested sleeves, each a rigid length. Leave the
   // bottom collar in place when compensating a difference in elevation.
   if(count<4)continue
   const a=V(-.881,-.881,.283).applyMatrix4(m)
   const b=V(dx*.78,dy*.78,.59).applyMatrix4(deck)
   const h=a.distanceTo(b)||.001
   const q=Q().setFromUnitVectors(up,b.clone().sub(a).normalize())
   const countSleeves=Math.max(1,1+Math.ceil((h-.54)/.446))
   for(let k=0;k<countSleeves;k++){
    const radius=.108-.009*Math.min(6,k)
    const at=countSleeves===1?.5:(.241+k*(h-.482)/(countSleeves-1))/h
    // Radius is a property of the tube stock. Each sleeve is always
    // 540 mm long. Only the insertion depth at the next sleeve changes.
    const m=M().compose(a.clone().lerp(b,at),q,V(radius,radius,1))
    // The end faces are buried in the clevises or the next sleeve.
    piece('jack',t,m,1,()=>lathe([[-.27,1],[.27,1]],'bdc4c8',6))
   }
  }
  if(final){
   const earth=t.cell==='earth'
   piece(earth?'telescope':'lattice',t,rotor,l,()=>{
    parts.tower(l,earth)
    brace?.(l)
   })
   panel(t,rotor,40)
  }else if(t.footing||t.foundation||t.stages)assembly({piece,panel},t,rotor,w,l)
  if(!t.fallen&&w.lineWork?.park&&w.lineWork.id===t.id&&w.lineWork.phase==='assemble')
   handling({piece,panel},t,rotor,w,workers,road)
 }
 return (w,eye,road,sun,density,workers,fleet,optics=0)=>{
  const list=w?.park?.units
  if(!list?.length&&!active)return
  active=!!list?.length
  const az=Math.atan2(sun.x,sun.y)
  for(const t of list||[]){
   if(t.staged&&Object.keys(t.staged).length)stack(piece,t,road)
   if(!t.dismantled&&(t.ready||t.fallen||t.footing||t.foundation||t.stages||t.phase==='base'&&t.progress>0))
    draw(t,eye,road,az,density,w,workers,fleet,optics)
  }
  if(w?.lineWork?.park)for(const [i,r] of w.rovers.entries())if(r.parkCargo?.kg)
   transport(piece,w.lineWork.id,r.parkCargo,fleet[i])
  if(!list?.length)levels.clear()
  wires(w,eye,road)
  pool.flush()
 }
}

function assembly({piece,panel},t,rotor,w,l){
 const earth=t.cell==='earth',n=t.stages||0,quality=Math.max(l,1)
 const operating=w.lineWork?.park&&w.lineWork.id===t.id&&w.lineWork.phase==='assemble'
 const lift=operating&&t.phase==='mast'?t.progress:0
 let h=1.4+2*n
 if(earth){
  // One concentric stack. The inner shells move together until the next
  // one engages its stop. No cylinder is scaled along its axis.
  const shells=t.phase==='mast'&&operating?20:n
  const travel=Math.max(0,n-1+lift)
  for(let i=0;i<shells;i++)
   piece('tube'+i+'-',t,offset(rotor,0,0,1+1.6*Math.min(i,travel)),quality,()=>parts.tube(quality,i))
  h=3+1.6*travel
  if(shells)piece('drum',t,offset(rotor,0,0,h),quality,()=>parts.head(quality))
 }else for(let i=0;i<n;i++)
  piece('bay'+(i%2)+'-',t,offset(rotor,0,0,1.4+2*i),quality,()=>parts.stage(quality,i))
 if(!earth&&n===16)piece('drum',t,offset(rotor,0,0,h),quality,()=>parts.head(quality))
 for(const top of [true,false])if(top?t.upper:t.lower)
  piece(top?'upper':'lower',t,offset(rotor,0,0,top?30:10),quality,()=>parts.crossbar(quality,top))
 if(t.lower)piece('stays',t,rotor,quality,()=>parts.stays(quality))
 for(let i=0;i<t.panels;i++){
  const m=offset(rotor,...parts.paneCentre(i))
  if(quality===2)piece('hem',t,m,quality,()=>parts.hem(quality))
  panel(t,m,1)
 }
}

const climber=M().makeBasis(up,V(1,0,0),V(0,1,0))
function handling({piece,panel},t,rotor,w,workers,road){
 const {phase,progress:p}=t,j=w.lineWork,n=t.stages||0
 const lead=(a,b)=>piece('hoist',t,rotor.clone().multiply(cord(V(...a),V(...b))),1,
  ()=>C(0,0,.5,.013,1,'989491',7))
 const lift=ease((p-.05)/.7),seat=ease((p-.75)/.16)
 const earth=t.cell==='earth'
 const hand=parkClimb(t)
 if(phase==='mast'&&!earth){
  // A climbing gin pole holds the next complete bay clear of the
  // existing chords, then draws it horizontally into the splice shoes.
  const h=1.4+2*n,x=1.58*(1-seat),z=1.4+(h-1.4+.143*(1-seat))*lift
  const mast=h+2*ease((p-.92)/.08)
  piece('jib',t,offset(rotor,0,0,mast),1,()=>{
   B(.55,.784,1.244,.135,.127,3.275,'586574')
   B(1.047,0,2.854,2.42,.144,.136,'bdc4c8')
   R([.541,.776,1.136],[2.12,0,2.848],.045,'989491',8)
   R([.541,.776,2.723],[.412,0,2.846],.079,'989491',8)
   R([.541,.776,2.723],[1.956,0,2.846],.036,'bdc4c8',10)
   R([.541,.776,2.54],[.541,.776,2.851],.116,'e8aa42',12)
   B(.55,.687,-.086,.166,.246,.286,'de511b')
   for(const z of [.223,1.41,2.528])B(.55,.784,z,.158,.151,.073,'bdc4c8')
  })
  piece('sheave',t,offset(rotor,x,0,mast+2.727),1,()=>{
   B(0,0,.079,.268,.19,.204,'586574')
   R([0,-.147,0],[0,.147,0],.094,'e8aa42',16)
   for(const s of [-1,1])R([0,.146*s,0],[0,.168*s,0],.065,'bdc4c8',6)
  })
  // A balanced four-leg bridle carries all four columns. The load hangs
  // directly below the travelling block even when it clears the old bay.
  lead([x,0,mast+2.697],[x,0,z+2.409])
  piece('bridle',t,offset(rotor,x,0,z+2),1,()=>{
   C(0,0,.409,.075,.133,'b77943',10)
   for(const i of [-1,1])for(const j of [-1,1]){
    R([0,0,.405],[.599*i,.599*j,.014],.021,'bdc4c8',8)
    B(.599*i,.599*j,-.019,.123,.123,.096,'e8aa42',.015)
   }
  })
  piece('bay'+(n%2)+'-',t,offset(rotor,x,0,z),2,()=>parts.stage(2,n))
 }else if(phase==='upper'||phase==='lower'){
  const top=phase==='upper',height=top?30:10,z=2.05+(height-2.05)*lift
  const frame=offset(rotor,0,-.64*(1-seat),z)
  piece(top?'upper':'lower',t,frame,2,()=>parts.crossbar(2,top))
  for(const s of [-1,1])lead([.15*s,-1.399,33.65],[5.9*s,-1.08-.64*(1-seat),z+.16])
 }else if(phase==='panel'){
  const [x,y,z]=parts.paneCentre(t.panels)
  const Y=y-.34*(1-seat),Z=2.45+(z-2.45)*lift
  const m=offset(rotor,x,Y,Z)
  // The trolley runs along the top beam, outboard of the lower beam.
  piece('trolley',t,offset(rotor,x,0,30),1,()=>{
   B(0,-1.371,.153,.364,.478,.108,'586574')
   for(const s of [-1,1])R([.112*s,-1.598,.088],[.112*s,-1.502,.088],.073,'e8aa42',12)
  })
  for(const s of [-1,1])lead([x+.112*s,-1.556,30.088],[x+1.43*s,Y,Z+.986])
  piece('hem',t,m,2,()=>parts.hem(2))
  panel(t,m,1)
 }else if(phase==='fill'){
  const sign=(t.pits?.[0].kg||0)>(t.pits?.[1].kg||0)?1:-1
  const stroke=(j.stroke||0)/BUCKET,bin=(Math.floor(t.soil/BUCKET)+4)%4
  const toe=t.feet?.[bin]
  if(!toe)return
  const x=t.x+2.25*sign,y=t.y+6.75
  const foot=V(x,y,road(x,y)+.1),dump=V(toe.x,toe.y,toe.z+1.5)
  const travel=stroke<.64?ease((stroke-.1)/.54):1-ease((stroke-.7)/.3)
  const tray=foot.clone().lerp(dump,travel)
  tray.z+=2.1*Math.sin(pi*travel)
  const pivot=V(t.x,t.y,t.baseZ+2.91)
  const tip=V(tray.x,tray.y,pivot.z+1.35)
  piece('derrick',t,shift(t.x,t.y,t.baseZ),1,()=>{
   C(0,0,2.15,.092,1.55,'bdc4c8',12)
   C(0,0,1.51,.216,.22,'586574',12)
   C(0,0,2.909,.161,.137,'e8aa42',16)
   for(const a of [-1,1])for(const b of [-1,1])
    R([.513*a,.513*b,1.404],[0,0,2.396],.043,'989491',8)
  })
  // Seven fixed sleeves stay engaged all the way to the outer pit.
  const h=pivot.distanceTo(tip),q=Q().setFromUnitVectors(up,tip.clone().sub(pivot).normalize())
  for(let i=0;i<7;i++){
   const p=pivot.clone().lerp(tip,(h-1.26)*i/(h*6)),r=.099-.009*i
   piece('skid',t,M().compose(p,q,V(r,r,1)),1,()=>{
    C(0,0,.63,1,1.26,'bdc4c8',10)
    C(0,0,1.201,1.06,.112,'586574',10)
   })
  }
  piece('tip',t,shift(tip.x,tip.y,tip.z),1,()=>{
   R([0,-.08,0],[0,.08,0],.114,'586574',16)
   R([0,-.097,0],[0,.097,0],.071,'e8aa42',12)
  })
  piece('hoist',t,cord(tip,tray),1,()=>C(0,0,.5,.013,1,'989491',7))
  piece('skip',t,shift(tray.x,tray.y,tray.z),1,()=>{
   B(0,0,0,.292,.261,.157,'586574',.038)
   B(0,0,.011,.296,.263,.022,'de511b')
   for(const s of [-1,1])R([0,s*.113,.073],[0,0,.25],.018,'e8aa42',8)
   C(0,0,.239,.036,.047,'bdc4c8',8)
  })
  if(stroke>.04&&stroke<.69)piece('scoop',t,shift(tray.x,tray.y,tray.z),1,()=>B(0,0,.078,.241,.209,.029,'6c6964'))
 }
 // Move the actual builder, with its currently fitted wheels and arm.
 // The carriage is returned to its assigned truck by view on the next
 // frame, so neither the mission nor the fleet acquires a second robot.
 const robot=workers?.[j.who]
 if(hand!=null&&robot?.parent){
  const local=offset(rotor,0,railOffset,hand).multiply(climber)
  robot.parent.updateWorldMatrix(true,false)
  local.premultiply(robot.parent.matrixWorld.clone().invert())
  local.decompose(robot.position,robot.quaternion,robot.scale)
 }
}

function folded(){
 B(0,0,.046,.504,.504,.092,'223b60',.014)
 for(const s of [-1,1]){
  B(.167*s,0,.05,.027,.514,.1,'bdc4c8')
  B(.167*s,-.213,.099,.032,.061,.015,'de511b')
 }
 for(let k=1;k<=5;k++)B(0,0,k*.015,.509,.509,.003,'989491')
}
function roll(){
 R([-.244,0,.246],[.244,0,.246],.226,'223b60',24)
 for(const s of [-1,1]){
  R([.218*s,0,.246],[.249*s,0,.246],.245,'bdc4c8',24)
  R([.248*s,0,.246],[.254*s,0,.246],.096,'586574',16)
  R([.134*s,0,.246],[.169*s,0,.246],.23,'d9d7cf',24)
 }
 B(0,0,.013,.474,.456,.026,'586574')
}
function column(){
 B(0,0,.043,.085,1.985,.086,'bdc4c8')
 for(const s of [-1,1])B(0,.701*s,.045,.094,.052,.09,'586574')
}
function spar(){
 B(0,0,.043,.065,.995,.086,'989491')
 for(const z of [.007,.079])B(0,0,z,.094,1,.014,'bdc4c8')
}
function stack(piece,t,road){
 // Units waiting for the next stroke remain bundled at the unloading
 // bay. The deployed sheet is no longer in the waiting stack.
 const earth=t.cell==='earth'
 const n=(t.staged.sailPV||t.staged.earthArray||0)-(t.phase==='panel'&&t.progress>0?1:0)
 for(let i=0;i<n;i++){
  const x=t.x-1.13+.564*(Math.floor(i/4)%5),y=t.y+4.94+.544*Math.floor(i/20)
  piece(earth?'roll':'folded',t,shift(x,y,road(x,y)+(earth?.491:.103)*(i%4)),1,earth?roll:folded)
 }
 if(t.staged.column){
  const n=t.staged.column-(t.phase==='mast'&&t.progress>0?4:0)
  for(let i=0;i<n;i++){
   const x=t.x-.93+.124*(i%16),y=t.y+5.64
   piece('bundle',t,shift(x,y,road(x,y)+.093*Math.floor(i/16)),1,column)
  }
 }
 if(t.staged.beam&&(t.phase==='base'||!t.progress)){
  const n=Math.ceil(t.staged.beam*(t.phase==='base'?1-t.progress:1))
  for(let i=0;i<n;i++){
   const x=t.x+1.14+.112*(i%6),y=t.y+5.15
   piece('spar',t,shift(x,y,road(x,y)+.086*Math.floor(i/6)),1,spar)
  }
 }
}
function transport(piece,id,load,f){
 if(!f)return
 const t={id},n=load.parts.sailPV||load.parts.earthArray
 f.tray.updateWorldMatrix(true,false)
 const frame=offset(f.tray.matrixWorld,.278,0,0)
 piece('rack',t,f.o.matrixWorld,1,()=>{
  for(const s of [-1,1])for(const k of [-1,1]){
   B(-.22+s*.208,.35*k,1.037,.044,.058,.943,'bdc4c8')
   B(-.22+s*.208,.35*k,1.368,.068,.074,.085,'586574')
   B(-.22+s*.208,.35*k,.712,.063,.071,.051,'de511b')
  }
 })
 if(n){
  const earth=load.parts.earthArray>0
  for(let i=0;i<n;i++)piece(earth?'roll':'folded',t,offset(frame,0,0,(earth?.491:.103)*i),1,earth?roll:folded)
 }else if(load.parts.column||load.parts.beam){
  // Lay whole stock over the rear edge with both ends bound to the rack.
  for(const post of [true,false]){
   const n=post?load.parts.column:load.parts.beam
   for(let i=0;i<n;i++){
    const m=offset(frame,post?-.727:-.225,.104*(i%4-1.5),.14+.094*(Math.floor(i/4)+(post?0:Math.ceil((load.parts.column||0)/4))))
    m.multiply(M().makeRotationZ(pi/2))
    piece(post?'bundle':'spar',t,m,1,post?column:spar)
   }
  }
  piece('cradle',t,frame,1,()=>{
   for(const s of [-1,1])B(.208*s,0,.07,.062,.474,.14,'586574')
  })
 }else if(!load.parts.cable){
  piece('case',t,frame,1,()=>{
   B(0,0,.474,.492,.499,.948,'bdc4c8',.033)
   for(const z of [.036,.305,.631,.912])B(0,0,z,.51,.516,.041,'586574')
   for(const x of [-.158,.158])B(x,0,.476,.039,.519,.952,'e8aa42')
  })
 }
 if(load.parts.cable){
  const height=load.parts.beam?.14+.094*Math.ceil(load.parts.beam/4):0
  piece('reel',t,offset(frame,0,0,height),1,()=>{
   C(0,0,.092,.189,.156,'989491',20)
   for(const z of [.014,.178])C(0,0,z,.21,.028,'586574',20)
   C(0,0,.192,.061,.024,'e8aa42',12)
  })
 }
 f.crate.visible=false
}

function parkWires(put,base){
 // Two 5 mm² conductors at the same surveyed stations and ceramic
 // supports as the winter plant. Below subpixel size these would flicker.
 let key,source,segments=[]
 function route(t,eye,road){
  const line=t.line
  if(!line?.length)return
  const box=t.footing||t.ready
  const plug=base.localToWorld(V(-2.7,-1.8,.91))
  for(const sign of [-1,1]){
   let prior,metre=-1
   for(let i=0;i<line.length;i++){
    const p=line[i],a=line[i-1]||p,b=line[i+1]||p
    if(Math.abs(p.x-eye.x)>18||Math.abs(p.y-eye.y)>18){prior=null;continue}
    const dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy)||1
    const x=p.x+sign*.059*dy/d,y=p.y-sign*.059*dx/d,z=road(x,y)
    if(Math.abs(z-eye.z)>19){prior=null;continue}
    const at=V(x,y,z+.061)
    if(!i)prior=plug.clone().add(V(.012*sign,0,0))
    if(prior&&prior.distanceToSquared(at)>1e-9)segments.push([t.id,cord(prior,at)])
    if(metre!==Math.floor(p.length)){
     segments.push([t.id,shift(x,y,z),true])
     metre=Math.floor(p.length)
    }
    if(i===line.length-1&&box)
     segments.push([t.id,cord(at,V(t.x+.084*sign,t.y+1.203,t.baseZ+.367))])
    prior=at
   }
  }
 }
 const cable=()=>pack(()=>C(0,0,.5,Math.sqrt(5/pi)*.001,1,'bdc4c8',4))
 const pedestal=()=>pack(()=>{
  C(0,0,.03,.0032,.06,'b4a79a',4)
  for(const z of [.044,.056])C(0,0,z,.007,.002,'d0c1aa',4)
 })
 return (w,eye,road)=>{
  if(!w?.park?.units?.length){key=null;segments=[];return}
  // The bridge retains the pressure map identity across state snapshots.
  const next=[w.terrain?.rev,Math.round(eye.x/4),Math.round(eye.y/4),Math.round(eye.z/4),
   ...w.park.units.map(t=>[t.id,t.x,t.y,t.line?.length,t.length,t.footing,t.dismantled])].join()
  if(next!==key||source!==w.terrain?.pressure){
   segments=[];key=next;source=w.terrain?.pressure
   for(const t of w.park.units)route(t,eye,road)
  }
  for(const [id,m,post] of segments)put(post?'insulator':'wire',id,m,post?pedestal:cable)
 }
}
