// Read-only adapter. The CPU, shadow maps and ray scene all see the
// same rigid parts and pivots. Nothing in a frame is written to a save.
import * as T from 'three'
import {machineLevel} from './cinematic-machines.mjs'
import {pack} from './assemblies.mjs'
import {withDetail,box as B,cyl as C,rod as R,sheet} from './mesh.mjs'
import {MOON,SOIL,SOLAR,clamp} from './physics.mjs'
import {SENSOR} from './exposure.mjs'
import {lampRequest,lampIntensity} from './lighting.mjs'
import {tag} from './selection.mjs'
import {glow} from './metal-view.mjs'
import {weatherVertices} from './weather-vertices.mjs'
import {apronDust} from './building-finish.mjs'
import {dock} from './realism.mjs'
import {EXCAVATOR as spec,chargePoint} from './heavy.mjs'
import {SHOP} from './heavy-shop.mjs'
import {machine,shellSpan} from './heavy-spec.mjs'
import {ground} from './terrain.mjs'
import {giants,drawPallet} from './giant-view.mjs'
import {works as stations} from './port-works-view.mjs'
import {slabView} from './slab-view.mjs'
import * as mobile from './heavy-geometry.mjs'
import * as digger from './excavator-shapes.mjs'
import * as shop from './heavy-shop-view.mjs'
import {paneF0,paneRoughness} from './future-machine-finish.mjs'
import {solarShader} from './shadows.mjs'

const V=(...a)=>new T.Vector3(...a),M=()=>new T.Matrix4(),up=V(0,0,1),unit=V(1,1,1)
const translate=(...a)=>M().makeTranslation(...a)
const shift=(m,...a)=>m.clone().multiply(translate(...a))
const yaw=a=>M().makeRotationZ(a),pitch=a=>M().makeRotationY(a),roll=a=>M().makeRotationX(a)
const vector=(p,q)=>M().compose(p,new T.Quaternion().setFromUnitVectors(up,q.clone().sub(p).normalize()),unit)
const {both}=mobile,{reach,drop,pivot,lug,eye,scoops,half}=digger

// Bucketed in display space only. Do not re-upload the paint and powder
// arrays at frame rate, or share an array between machines of different age.
function weather(g,s,t,amount){
 const tyre=s==='wheel',drum=s==='drum',arm=s==='arm'
 // Parts whose own origin is far above the ground.
 const aloft=/^(thigh|pin[KH]|driveK|motor|screw|lug|eyes|reel|block)$/.test(s)||s==='upper'&&t.kind==='carrier'
 const wide=tyre&&machine(t)?spec.D/machine(t).D:1
 const hours=t.hours||0,km=t.metres/1000||0
 const use=Math.round(255*clamp(t.kind==='shop'?t.processed/1e5:
  hours/240+(tyre?km/16:drum?(t.cutKg||0)/2e6:km/90)))
 const coat=Math.round(255*clamp(amount))
 // Settled fines from material handling inside the workshop accumulate
 // fastest near the feet of equipment and on upward-facing flanges.
 const fines=t.kind==='shop'?.21*use/255:0
 if(g.userData.use===use&&g.userData.coat===coat)return
 Object.assign(g.userData,{use,coat})
 const {finish,dust,position:p,normal:n}=g.attributes
 for(let i=0;i<dust.count;i++){
  const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
  const r=wide*Math.sqrt(x*x+y*y)
  const bottom=arm?clamp((x*.6-z)*.38):aloft?.05:clamp(1-z/2.5)
  const wear=tyre?clamp((r-.72)*2.9):drum?clamp((r-.72)*5):.16+.55*bottom
  finish.setY(i,Math.round(use*wear))
  if(s==='furnace')finish.setZ(i,Math.round(144*clamp((z-2)/1.8)*use/255))
  // Thrown grit reaches the underside and the rotating edges. It is
  // scoured away at the cutting edge and the crown of each grouser.
  const blade=tyre?clamp((r-1.068)*34):drum?clamp((r-.881)*30):0
  const load=tyre||drum?(.13+.59*wear)*(1-.97*blade)*(1-.57*Math.abs(n.getZ(i))):
   arm||s==='chassis'?.12+.48*bottom+.25*clamp(-n.getZ(i)):.061+.24*bottom
  dust.setX(i,clamp(coat/255*load+fines*(.24+.49*bottom+.27*clamp(n.getZ(i)))))
  if(s==='floor'&&z>0&&x>5&&x<7&&y>3.3){
   // Cumulative traffic proxy, not a trail of invented EVA steps. The
   // two scuffed lanes sweep the fines into their shared outer shoulder.
   const lane=Math.abs(x-5.63-.088*(y-3.7)-.036*Math.sin(5*y))
   const path=clamp((y-3.3)*2.2)*clamp((.79-lane)*2.8)
   const scuff=clamp(1.25-6*Math.abs(lane-.173))
   const used=clamp(use/90)*path
   finish.setY(i,Math.round(255*used*(.19+.75*scuff)))
   dust.setX(i,clamp(dust.getX(i)+used*(.51-.39*scuff+.11*Math.sin(27*x+13*y))))
  }
 }
 dust.needsUpdate=finish.needsUpdate=true
 weatherVertices(g,'heavy',t)
 const a=g.attributes.weather
 if(tyre||drum)for(let i=0;i<dust.count;i++){
  const r=wide*Math.hypot(p.getX(i),p.getY(i))
  a.setZ(i,use/255*clamp((r-(tyre?1.068:.881))*40))
  // This is impaction from the moving tool, not vertical fallout. The
  // wheel's local +Z points along the axle, not towards the sky.
  a.setX(i,dust.getX(i))
 }
}

export function soilGeometry(build,slot){
 const g=pack(build),p=g.attributes.position
 const uv=new T.BufferAttribute(new Float32Array(2*p.count),2)
 for(let i=0;i<p.count;i++){
  // Finer than the stock soil in the tray. Rotate in the scoop plane
  // so neither texture axis follows the straight lip of the blade.
  const y=p.getY(i),z=p.getZ(i)
  if(slot)uv.setXY(i,2.7*z+1.4*y,2.7*y-1.4*z)
  else uv.setXY(i,p.getX(i),y)
 }
 return g.setAttribute('uv',uv)
}
// Grain of a fused wall follows the wall, not the ground below it.
function fusedGeometry(build){
 const g=pack(build),{position:p,normal:n}=g.attributes,uv=new T.BufferAttribute(new Float32Array(2*p.count),2)
 for(let i=0;i<p.count;i+=3){
  const a=Math.abs(n.getX(i)),b=Math.abs(n.getY(i)),c=Math.abs(n.getZ(i)),k=c>.75?2:a>b?0:1
  for(let j=i;j<i+3;j++)uv.setXY(j,.79*(k?p.getX(j):p.getY(j))+.23*p.getZ(j),.79*(k===2?p.getY(j):p.getZ(j))-.21*p.getX(j))
 }
 // Wheels and drums throw fines against the lowest metre of a wall.
 const c=g.attributes.color
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),y=p.getY(i),k=1+.3*Math.exp(-Math.max(0,p.getZ(i))/.55)*(.7+.3*Math.sin(1.9*x+2.3*y))+.035*Math.sin(.71*x-.93*y+1.1*p.getZ(i))
  c.setXYZ(i,c.getX(i)*k,c.getY(i)*k,c.getZ(i)*k)
 }
 return g.setAttribute('uv',uv)
}
// Loose soil has no edges. Corners in one place share a normal.
function smooth(g){
 const {position:p,normal:n}=g.attributes,sums=new Map(),keys=[]
 for(let i=0;i<p.count;i++){
  const k=[p.getX(i),p.getY(i),p.getZ(i)].map(v=>Math.round(v*500)).join()
  if(!sums.has(k))sums.set(k,V())
  sums.get(k).add(V().fromBufferAttribute(n,i));keys.push(k)
 }
 for(const v of sums.values())v.normalize()
 keys.forEach((k,i)=>n.setXYZ(i,...sums.get(k)))
 return g
}
// Trim the outer corners of the two chevrons to the common rolling
// cylinder. A flat bar tangent at its centre protrudes at either end.
function trimGrousers(g,D=spec.D){
 const p=g.attributes.position,tips=[],seen=new Set()
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),y=p.getY(i),r=Math.sqrt(x*x+y*y)
  if(r>D/2)p.setXY(i,x*D/(2*r),y*D/(2*r))
  if(r<D/2-1e-5)continue
  const v=V().fromBufferAttribute(p,i),key=v.toArray().join()
  if(!seen.has(key)){seen.add(key);tips.push(v)}
 }
 g.userData.tips=tips
}
function restTyre(g,m,road,support,sink,D=spec.D){
 const h=V(),a=m.elements
 let clearance=Infinity
 // Use the actual corners of each grouser. The edge of the tread on a
 // bank can be several centimetres above its nominal contact plane.
 for(const v of g.userData.tips){
  if(a[2]*v.x+a[6]*v.y+a[10]*v.z>-.25*D)continue
  h.copy(v).applyMatrix4(m)
  clearance=Math.min(clearance,h.z-support(h.x,h.y,road(h.x,h.y)))
 }
 a[14]-=clearance+sink
}
function grit(w,h){
 const points=Array.from({length:9},(_,i)=>Array.from({length:13},(_,j)=>{
  const z=.011*Math.sin(j*35+i*93)+.007*Math.cos(j*74-i*27)
  return [w*(j/12-.5),h*(i/8-.5),z]
 }))
 sheet(points,mobile.steel)
}

// Each rig owns one fragment buffer. The velocity is set at release.
// Vacuum flight ends at the local surface, not a timeout fade in air.
function stream(scene,material,illumination){
 const size=4352,g=new T.BufferGeometry()
 const pos=new T.BufferAttribute(new Float32Array(size*2*3),3)
 const pigment=new T.BufferAttribute(new Float32Array(size*2*3),3)
 const velocity=new T.BufferAttribute(new Float32Array(size*2*3),3)
 g.setAttribute('position',pos.setUsage(T.DynamicDrawUsage))
 g.setAttribute('color',pigment.setUsage(T.DynamicDrawUsage))
 g.setAttribute('velocity',velocity.setUsage(T.DynamicDrawUsage))
 const powder=material.clone()
 powder.size=.195;powder.opacity=.73;powder.vertexColors=true
 powder.map=null
 // Short chains of fines follow each ballistic tangent. Project the
 // velocity at this point into the current eye, including perspective.
 powder.onBeforeCompile=sh=>{
  illumination?.compile(sh)
  sh.vertexShader='attribute vec3 velocity;varying vec2 vFlow;\n'+sh.vertexShader
   .replace('#include <project_vertex>',`$&
    vec3 jet=mat3(modelViewMatrix)*velocity;
    vec2 tangent=jet.xy-mvPosition.xy*jet.z/mvPosition.z;
    vFlow=normalize(tangent*vec2(1.,-1.)+vec2(1e-6));`)
   .replace('gl_PointSize = size;', 'gl_PointSize = size*(.38+.8*fract(color.r*16.57));')
  sh.fragmentShader='varying vec2 vFlow;\n'+sh.fragmentShader.replace('#include <map_particle_fragment>',`
   vec2 cell=gl_PointCoord-.5;
   float grain=fract(19.7*vColor.r);
   float rough=fract(dot(cell,vec2(12.98,49.21))+grain);
   float across=dot(cell,vec2(-vFlow.y,vFlow.x));
   float rim=dot(cell,cell)+(3.+6.*grain)*across*across+.052*rough;
   if(rim>.08+.133*grain)discard;
   diffuseColor.rgb*=.68+.69*rough-.85*cell.y;
   diffuseColor.a*=(.52+.48*grain)*(1.-smoothstep(.08,.23,rim));`)
 }
 const points=new T.Points(g,powder)
 if(illumination)points.onBeforeRender=illumination.refresh
 points.frustumCulled=false
 // The larger grains are opaque and receive the same penumbra as the
 // drum. Use octahedra for the irregular fragments at close range.
 const rocks=new T.InstancedMesh(new T.OctahedronGeometry(1),new T.MeshStandardMaterial({color:0x595651,roughness:1}),208)
 rocks.frustumCulled=false;rocks.receiveShadow=rocks.castShadow=true
 rocks.instanceMatrix.setUsage(T.DynamicDrawUsage)
 scene.add(points,rocks)
 // Hash once per nozzle and grain. A paused machine keeps the entire
 // cloud, including the colour variation, fixed in world coordinates.
 const hash=i=>Math.abs(Math.sin(52.987*i)*4019.1371)%1
 const grains=Array.from({length:size},(_,j)=>{
  const i=j+1,nozzle=i%24
  // Soil leaves between the teeth. Most of it falls together with a
  // smaller number of freely scattered grains.
  const tooth=nozzle<20?nozzle%5:[1,2,2,3][nozzle-20],core=hash(i*63)<.74
  const drift=core?.29:1
  return {rear:hash(7*i-31),front:hash(7*i+31),u:hash(i),
   v:drift*hash(43*i)+(1-drift)*hash(tooth*29),
   across:(tooth-2)*.066+(hash(157*i)-.5)*.07*drift,
   shift:(hash(i*11)-.5)*(core?.4:.95),lateral:(hash(i*71)-.5)*drift,tint:.1+1.46*hash(i*421)}
 })
 // The scoops follow each other every fifteenth part of a turn, each in
 // its own ring. Look up the ring from the place in that sequence.
 const rings=[]
 for(const {z,turn} of scoops)rings[Math.round(turn*24/mobile.tau)]=z
 const surface=new Float32Array(48*48)
 let count=0,solids=0
 function throwSoil(w,t,m,road,share,near,s){
  const dump=t.spin<0,n=Math.floor(clamp(share)*(near?1:.32)*(dump?size:size/2)),p=V()
  const matrix=M(),scale=V(),slot=mobile.tau/24
  const light=w.sun.vis*(.008+.032*clamp(w.sun.z))+(w.sun.earthVis?.000004:0)
  powder.color.setScalar(illumination?.008+.032*clamp(w.sun.z):SENSOR*light)
  const a0=m.elements,shade=.42+.58*clamp(.5+.5*(w.sun.x*a0[0]+w.sun.y*a0[1]))
  surface.fill(NaN)
  for(let i=0;i<n;i++){
   // Resolve from absolute time, so a stopped clock also stops every
   // grain. Assume a locally constant chassis speed over the short arc.
   const {front,rear,u,v,across,shift,lateral,tint}=grains[i]
   const time=2.1*((w.t/2.1+(s===1?front:rear))%1)
   const phase=(t.drumAngle||0)-.8*t.spin*time
   const target=(dump?.33:.68)+shift
   const k=Math.round((target-phase)/slot),a=phase+slot*k,y=rings[(k%8+8)%8]+across
   const speed=dump?.45+.21*v:.37+.74*v
   const x=.907*Math.cos(a)+time*speed
   const vy=lateral*(dump?.19:.61),vz=dump?-.22-.4*u:-.21+1.21*u
   p.set(x,y+vy*time,-.91*Math.sin(a)).applyMatrix4(m)
   // Chassis velocity at release cancels its displacement since release.
   // Add the ballistic vertical motion in world coordinates on any slope.
   p.z+=vz*time-MOON.g*time*time*.5
   // Reuse heights well away from the surface. At the possible contact
   // band sample the exact terrain again, including the advancing face.
   const ix=Math.round(4*(p.x-m.elements[12])),iy=Math.round(4*(p.y-m.elements[13]))
   const idx=ix+24+48*(iy+24)
   let height=surface[idx]
   if(Number.isNaN(height))height=surface[idx]=road(m.elements[12]+ix/4,m.elements[13]+iy/4)
   if(Math.abs(p.z-height)<.18)height=road(p.x,p.y)
   if(p.z<=height)continue
   velocity.setXYZ(count,a0[0]*speed+a0[4]*vy,a0[1]*speed+a0[5]*vy,
    a0[2]*speed+a0[6]*vy+vz-MOON.g*time)
   pigment.setXYZ(count,tint*shade,tint*shade*.983,tint*shade*.952)
   pos.setXYZ(count++,p.x,p.y,p.z)
   if(near&&i%23===0&&solids<rocks.instanceMatrix.count){
    const d=.007+.021*hash(i*17)
    matrix.makeRotationX(9*v+time*8)
    matrix.scale(scale.set(d,d*1.236,d*.88))
    matrix.setPosition(p)
    rocks.setMatrixAt(solids++,matrix)
   }
  }
 }
 return {throwSoil,flush(){
  g.setDrawRange(0,count);points.visible=count>0
  if(count)pos.needsUpdate=pigment.needsUpdate=velocity.needsUpdate=true
  rocks.visible=!!solids;rocks.count=solids
  if(solids)rocks.instanceMatrix.needsUpdate=true
  count=solids=0
 },dispose(){
  scene.remove(points,rocks);g.dispose();powder.dispose()
  rocks.geometry.dispose();rocks.material.dispose();rocks.dispose()
 }}
}

// The seat and the machine share the same support plane, including roll
// across a bank and the individual contact heights under the tyres.
export function chassisPose(t,road,support){
 const c=Math.cos(t.a||0),s=Math.sin(t.a||0),h=t.sink||0,contacts=[]
 if(giants[t.kind]){
  const m=machine(t),n=m.n,uu=2*m.axles.reduce((q,u)=>q+u*u,0)
  let z=0,dx=0,dy=0
  for(const u of m.axles)for(const b of both){
   const X=t.x+c*u-s*b*m.track,Y=t.y+s*u+c*b*m.track,H=support(X,Y,road(X,Y))-h
   contacts.push({u,b,H})
   z+=H/n;dx+=u*H/uu;dy+=b*H/(n*m.track)
  }
  const frame=translate(t.x,t.y,z).multiply(yaw(t.a||0)).multiply(pitch(-Math.atan(dx))).multiply(roll(Math.atan(dy)))
  if(t.kind==='carrier'){
   // The hull is level. The cab camera follows its height.
   return {contacts,z,dx,dy,frame,level:translate(t.x,t.y,z).multiply(yaw(t.a||0))}
  }
  return {contacts,z,dx,dy,frame}
 }
 let z=0,dx=0,dy=0
 for(const a of both)for(const b of both){
  const X=t.x+c*a*spec.axle-s*b*spec.track,Y=t.y+s*a*spec.axle+c*b*spec.track
  const H=support(X,Y,road(X,Y))-h
  contacts.push({a,b,H})
  z+=H/4;dx+=a*H/(4*spec.axle);dy+=b*H/(4*spec.track)
 }
 const frame=translate(t.x,t.y,z).multiply(yaw(t.a||0)).multiply(pitch(-Math.atan(dx))).multiply(roll(Math.atan(dy)))
 return {contacts,z,dx,dy,frame}
}

function rig({scene,metal,looseSoil,support,fixedDisplay,powder,fieldFinish,minimumDetail},id){
 const cache=new Map()
 const clods=looseSoil.clone()
 clods.onBeforeCompile=looseSoil.onBeforeCompile
 clods.color.multiplyScalar(.42)
 const lodged=looseSoil.clone()
 lodged.onBeforeCompile=looseSoil.onBeforeCompile
 lodged.color.setRGB(.166,.165,.163)
 // Fired soil keeps its grain, with a harder and slightly smoother skin.
 let kiln,pane,open,room
 const fused=()=>{
  if(!kiln){
   kiln=looseSoil.clone()
   kiln.onBeforeCompile=looseSoil.onBeforeCompile
   kiln.vertexColors=true
   // Iron in the glass turns the brown of loose soil to grey.
   const {r,g,b}=kiln.color,k=.2126*r+.7152*g+.0722*b
   kiln.color.setRGB(1.55*(k*.8+r*.2),1.55*(k*.8+g*.2),1.55*(k*.8+b*.2));kiln.roughness=.8
   kiln.normalScale.multiplyScalar(.6);kiln.side=T.DoubleSide
  }
  return kiln
 }
 // The laminate of the crew rover: the same glass as in the tour.
 const screens=()=>{
  if(!pane){
   pane=new T.MeshStandardMaterial({color:new T.Color().setRGB(...paneF0.map(r=>r/.82)),roughness:paneRoughness,
    metalness:1,transparent:true,opacity:.82,depthWrite:false,side:T.DoubleSide})
   pane.onBeforeCompile=sh=>solarShader(sh)
   pane.forceSinglePass=true
  }
  return pane
 }
 // Clear laminate of the control cab. The room behind it is lit by its own
 // lamps, dimmed for people who look out: white is a strip lamp of
 // 400 cd/m², a coloured surface a screen, the rest a wall.
 const clear=()=>open??=Object.assign(new T.MeshStandardMaterial({color:0x8fa3a8,roughness:.05,metalness:1,transparent:true,opacity:.24,depthWrite:false}),{onBeforeCompile:sh=>solarShader(sh)})
 const lit=()=>{
  if(!room){
   room=new T.MeshStandardMaterial({vertexColors:true,roughness:.8,emissive:0xffffff,emissiveIntensity:400/136000*SENSOR})
   room.onBeforeCompile=sh=>{sh.fragmentShader=sh.fragmentShader.replace('#include <emissivemap_fragment>','$&\n totalEmissiveRadiance*=(.014+.986*max(step(.99,vColor.g),step(.012,max(vColor.b,vColor.g)-vColor.r)))*vColor.rgb;')}
  }
  return room
 }
 const shapeOf=(material,draw,s)=>s==='heap'?smooth(soilGeometry(draw)):material===looseSoil||material===clods||material===lodged?soilGeometry(draw,s==='mouth'):material===kiln?fusedGeometry(draw):pack(draw)
 const bath=new T.MeshStandardMaterial({color:0x2a1c17,roughness:.53})
 const lamps=new T.MeshStandardMaterial({color:0xe4e4db,roughness:.24})
 bath.onBeforeCompile=sh=>{
  sh.vertexShader='varying vec3 vOven;\n'+sh.vertexShader
   .replace('#include <begin_vertex>','$&\nvOven=position;')
  sh.fragmentShader='varying vec3 vOven;\n'+sh.fragmentShader
   .replace('#include <emissivemap_fragment>',`$&
    vec2 aperture=vOven.z>3.?vOven.xy/.78:vec2(vOven.x/.387,(vOven.z-1.865)/.179);
    float radius=vOven.z>3.?length(aperture):length(pow(abs(aperture),vec2(2.)));
    float hot=1.-smoothstep(.01,1.07,radius);
    // The refractory edge of the sight port absorbs the shorter bands.
    totalEmissiveRadiance*=mix(vec3(.009,.001,.00025),vec3(.197,.232,.24),hot*hot);`)
 }
 let l,prior,soil,air,display,drawRoad
 function piece(s,m,draw,material=metal,capacity=1,key=0){
  const name=s+l
  if(s==='wheelFar')s='wheel'
  let part=cache.get(name)
  if(!part){
   const geometry=l===2&&(material===metal||material===lamps||material===bath)?withDetail(()=>pack(draw)):shapeOf(material,draw,s)
   if(s==='wheel')trimGrousers(geometry,machine(display)?.D)
   const o=tag(capacity>1?new T.InstancedMesh(geometry,material,capacity):new T.Mesh(geometry,material),'heavy',id)
   o.matrixAutoUpdate=false
   o.name='heavy-'+id+'-'+name
   o.castShadow=o.receiveShadow=true
   scene.add(o)
   if(fieldFinish&&material===metal)fieldFinish(geometry,s,null,l)
   part={o,key,count:0}
   cache.set(name,part)
  }
  const {o}=part,i=part.count++
  if(s==='wheel'&&!display.fallen&&!display.walking)restTyre(o.geometry,m,drawRoad,support,display.sink||0,machine(display)?.D)
  if(part.key!==key){
   o.geometry.dispose()
   o.geometry=shapeOf(material,draw,s)
   part.key=key
  }
  if(i===0&&material===metal&&l&&!fieldFinish){
   const {finish}=o.geometry.attributes
   // Reserve bit 6 for work-site receivers. Bits 0–4 retain the stock
   // identity used by the wear, finish and ray tracing passes.
   if(finish.getX(0)<64)for(let j=0;j<finish.count;j++)finish.setX(j,finish.getX(j)|64)
   weather(o.geometry,s,display,soil)
  }
  if(!o.isInstancedMesh){
   if(!o.matrix.equals(m)){
    o.matrix.copy(m)
    o.matrixWorldNeedsUpdate=true
   }
   return
  }
  for(let j=0;j<16;j++)if(o.instanceMatrix.array[16*i+j]!==Math.fround(m.elements[j])){
   o.setMatrixAt(i,m);part.changed=true;break
  }
 }
 function wire(a,b,road,rev){
  const d=Math.hypot(a.x-b.x,a.y-b.y),n=Math.ceil(d/(l===2?.65:1.1))
  if(!n||!l)return
  piece('supply',M(),()=>{
   let prev=a
   for(let i=1;i<=n;i++){
    const v=a.clone().lerp(b,i/n)
    if(i!==n)v.z=road(v.x,v.y)+.022
    R(prev.toArray(),v.toArray(),.022,mobile.seal,5)
    prev=v
   }
  },metal,1,[a.x,a.y,a.z,b.x,b.y,b.z,rev].join())
 }
 // Light on flat ground, added over the surface it falls on.
 let gleam
 function halo(t,on,material,shape,set){
  if(!gleam){
   if(!on)return
   gleam=new T.Mesh(shape(),material())
   gleam.name='heavy-glow-'+id
   gleam.renderOrder=2
   scene.add(gleam)
  }
  gleam.visible=on
  gleam.position.set(t.x,t.y,drawRoad(t.x,t.y)+.012)
  set(gleam.material)
 }
 // The power lead of the paver. Its long fixed run is meshed once.
 function lead(name,a,b,key){
  const d=Math.hypot(a.x-b.x,a.y-b.y),n=Math.min(400,Math.ceil(d/(l===2?.9:2.4)))
  if(!n)return
  piece(name,M(),()=>{
   let prev=a
   for(let i=1;i<=n;i++){
    const v=a.clone().lerp(b,i/n)
    if(i!==n){
     // Lay slack in shallow snakes, as it leaves the drum.
     const q=.16*Math.sin(i*.61)*Math.sin(Math.PI*i/n)
     v.x-=q*(b.y-a.y)/d;v.y+=q*(b.x-a.x)/d
     v.z=drawRoad(v.x,v.y)+.03
    }
    R(prev.toArray(),v.toArray(),.03,mobile.seal,5)
    prev=v
   }
  },metal,1,[key,b.x,b.y,b.z.toFixed(1)].join())
 }
 function works(w,t,road,p,cam){
  // The finished deck sits on the original ten survey points. Its feet
  // take up residual relief, without stretching the machine or its frame.
  const seats=[]
  let z=-Infinity
  for(const dx of shop.columns)for(const s of both){
   const x=t.x+dx,y=t.y+5.61*s,h=road(x,y)
   z=Math.max(z,h)
   seats.push([x,y,h])
  }
  const deck=translate(t.x,t.y,z+.17)
  piece('floor',deck,()=>shop.floor(l))
  const edge=seats.flat().join()
  piece('skirt',deck,()=>shop.skirt(l,t,z+.17,road),metal,1,edge)
  if(l)piece('shoulders',deck,()=>shop.skirt(l,t,z+.17,road,true),clods,1,edge)
  for(const [x,y,h] of seats){
   const f=translate(x,y,support(x,y,h))
   piece('foot',f,()=>B(0,0,-.046,.813,.782,.146,mobile.steel),metal,10)
   if(l)for(let i=0;i<Math.ceil((z-h)/.24);i++)
    piece('sleeve',shift(f,0,0,i*.24),()=>B(0,0,.125,.592,.577,.257,mobile.edge),metal,256)
  }
  for(let i=0;i<5;i++)if(p>.117+i*.063)
   piece('portal',shift(deck,shop.columns[i],0,0),()=>shop.portal(l),metal,5)
  if(p>.418)piece('rails',deck,()=>shop.rails(l))
  if(p>.483){
   const x=t.job?.work==='roll'?-4.16+2.283*Math.sin(t.job.p*8*Math.PI):-4.16
   piece('bridge',shift(deck,x,0,0),()=>shop.bridge(l))
  }
  if(p>.557){
   const pot=shift(deck,4.6,0,0)
   piece('furnace',pot,()=>shop.furnace(l))
   piece('intake',deck,()=>shop.intake(l))
   glow(bath,t.T||300,.424)
   metal.heavyLight?.window(cam,V(0,1.579,1.865).applyMatrix4(pot),bath.emissive)
   piece('melt',pot,()=>{
    C(0,0,3.537,.803,.084,mobile.dark,l?24:8)
    B(0,1.55,1.865,.881,.059,.466,mobile.dark)
   },bath)
  }
  if(p>.698)piece('cooling',deck,()=>shop.cooling(l))
  if(p>.829)piece('mill',deck,()=>shop.mill(l))
  if(!t.ready)return
  const {iron=0,beam=0,plate=0}=t.stock||{}
  if(l){
   const limit=l===2?48:9
   for(const [k,count,x] of [['iron',Math.floor(iron/SHOP.unit),-7.73],['beam',beam,-5.712],['plate',plate,-3.731]])
    for(let i=0;i<Math.min(count,limit);i++){
     const y=k==='beam'?2.545+i%7*.106:k==='iron'?2.546+i%6*.112:2.751
     const h=k==='beam'?.14*Math.floor(i/7):k==='iron'?.05*Math.floor(i/6):.0068*i
     piece(k,shift(deck,x,y,.016+h),()=>shop.stock(k,l),metal,limit)
    }
  }
  wire(V(0,6.18,.243).applyMatrix4(deck),V(dock.x,dock.y,road(dock.x,dock.y)+.227),road,w.terrain.rev)
 }
 function chassis(w,t,road,p,share,dust){
  const {contacts,frame}=chassisPose(t,road,support)
  piece('chassis',frame,()=>digger.chassis(l))
  for(const [i,{a,b}] of contacts.entries()){
   const hub=shift(frame,a*spec.axle,b*spec.track,spec.D/2)
   if(p<.122+i*.083){
    piece('support',shift(frame,a*spec.axle,b*1.11,0),()=>B(0,0,.426,.472,.396,.967,mobile.steel),metal,4)
   }else{
    hub.multiply(pitch(t.wheelAngle||0)).multiply(roll(-b*Math.PI/2))
    piece('wheel',hub,()=>digger.wheel(l),metal,4)
   }
  }
  if(p<.415)return
  piece('upper',frame,()=>digger.upper(l))
  if(l&&t.ready&&!t.fault&&t.kwh>0&&t.kw>=.16){
   const powered=lampRequest(w.lights?.head??'linked',!!(t.v||t.spin||t.phase==='drive'),w.sun.vis)
   if(powered>0){
    // One 15 W head circuit of the 160 W running auxiliaries, divided
    // between two lamps with a 0.6 radian half-angle.
    lamps.emissive.setRGB(1,.96,.89).multiplyScalar(powered*SENSOR*lampIntensity('head',.6)/SOLAR/(2*Math.PI*digger.lampAt[3]**2))
    piece('lamps',frame,()=>digger.lampGlow(l),lamps)
   }
  }
  if(l&&t.ballast>0)
   piece('ballast',shift(frame,0,0,1.534+t.ballast/(4.3*2.24*SOIL.rho)),()=>grit(4.28,2.231),looseSoil)
  for(const s of both){
   if(p<(s>0?.57:.758))continue
   const end=frame.clone().multiply(yaw(s<0?Math.PI:0))
   const hinge=shift(end,...pivot)
   const lift=t.lift??1
   // A point under the centre alone lets a corner of the steel drum
   // pass through the bank when the front wheels straddle a swath.
   // Resolve the angle at the pin from the swept radius on both sides.
   const h=V(),slope=Math.atan2(drop,reach),r=Math.hypot(drop,reach)
   let angle=-.204*lift
   for(let pass=0;pass<3;pass++){
    let clearance=Infinity
    for(const y of [-half[1],-.9,-half[0],half[0],.9,half[1]])for(const u of [-.364,0,.364]){
     h.set(r*Math.cos(slope+angle)+u,y,-r*Math.sin(slope+angle)-Math.sqrt(.81-u*u)).applyMatrix4(hinge)
     clearance=Math.min(clearance,h.z-support(h.x,h.y,road(h.x,h.y)))
    }
    const need=-.051+.524*lift-clearance
    if(Math.abs(need)<.006)break
    angle=clamp(angle-need/(r*Math.cos(slope+angle)),-.544,.169)
   }
   const arm=hinge.clone().multiply(pitch(angle))
   piece('arm',arm,()=>digger.arm(l),metal,2)
   piece('pins',end,()=>digger.trunnion(l),metal,2)
   for(const y of both){
    const a=V(eye[0],y*eye[1],eye[2]+pivot[2]).applyMatrix4(end)
    const b=V(lug[0],y*lug[1],lug[2]).applyMatrix4(arm)
    piece('motor',vector(a,b),()=>digger.sleeve(l),metal,4)
    piece('screw',vector(b,a),()=>digger.plunger(l),metal,4)
   }
   if(p<(s>0?.695:.904))continue
   const axis=shift(arm,reach,0,-drop).multiply(pitch(-angle))
   const drum=axis.clone().multiply(pitch(t.drumAngle||0)).multiply(roll(-Math.PI/2))
   piece('drum',drum,()=>digger.drum(l),metal,2)
   if(l&&t.load>0){
    const kg=Math.ceil(t.load/100)*100
    piece('load',axis,()=>digger.fill(kg,l,SOIL.rho),looseSoil,2,kg)
    for(const {z,turn} of scoops)for(let j=0;j<3;j++){
     const angle=turn+j*mobile.tau/3
     const depth=Math.sin(angle+t.drumAngle)
     if(depth>1-1.13*Math.sqrt(t.load/spec.limit)-(t.spin?.39:0))
      piece('mouth',shift(drum,0,0,z).multiply(yaw(angle)),()=>digger.mouth(l),lodged,48)
    }
   }
   if(l&&t.spin&&t.kw>0&&t.load>0&&share&&(t.spin>0||s>0||t.phase==='drive')){
    air??=stream(scene,dust,powder)
    air.throwSoil(w,t,axis,road,share,l===2,s)
   }
  }
  if(t.charging&&l){
   const id=chargePoint(w,t),to=id==='base'?dock:w.park?.units.find(a=>a.id===id)
   if(to)wire(V(0,-1.3,1.42).applyMatrix4(frame),V(to.x,to.y,road(to.x,to.y)+.28),road,w.terrain.rev)
  }
 }
 function transport(w,j,road,rovers){
  const i=w.rovers.findIndex(r=>r.lineBuilder===j.who)
  const f=rovers?.[i],b=j.bays?.[0]
  if(!f)return
  f.tray.updateWorldMatrix(true,false)
  if(l)piece('carrier',f.o.matrixWorld,mobile.freightFrame)
  if(!b)return
  const loading=j.phase==='unload'&&w.rovers[i].load>j.builderKg
  if(!loading&&!b.staged)return
  const home=shift(f.tray.matrixWorld,.278,0,0)
  const feeder=j.plan.work==='feed'
  const x=b.x+(feeder?.566:0),y=b.y+(feeder?0:.565)
  const place=V(x,y,road(x,y))
  const p=loading?clamp(j.q):1
  if(loading)f.crate.visible=false
  // Unload through the open end of the rack before swinging the parcel
  // towards the receiving bay. Keep a rigid pose, including on a grade.
  const start=V().setFromMatrixPosition(home)
  const tail=V(-.718,0,.099).applyMatrix4(home)
  const q=clamp((p-.32)/.68)
  const at=p<.32?start.lerp(tail,p/.32):tail.lerp(place,q)
  at.z+=.578*Math.sin(q*Math.PI)
  const turn=new T.Quaternion().setFromRotationMatrix(home).slerp(new T.Quaternion(),q)
  piece('delivery',M().compose(at,turn,unit),()=>mobile.packageCase(l))
 }
 return {prepareVisit(w){
  // The visit uses just two excavator cuts. Populate the other cache
  // without touching the current poses, visibility or LOD hysteresis.
  if(display?.kind!=='excavator'||prior>1)return
  l=1-prior
  chassis(w,display,drawRoad,1,0)
  for(const part of cache.values())if(part.count){
   part.o.visible=false;part.count=0
  }
  l=prior
 },draw(w,t,cam,road,density,share,dust,rovers,lod=1,optics=0){
  const plant=t.kind==='shop',station=stations[t.kind],p=t.ready||t.pallet?1:t.progress
  const wide=t.kind==='shelter'?1.5:station?2:giants[t.kind]?1.35:1
  const flat=t.kind==='fusionPlant'?Math.hypot(Math.max(0,Math.abs(cam.x-t.x)-20),Math.max(0,Math.abs(cam.y-t.y)-5)):t.boxes?Math.min(...t.boxes.map(([u,v,a,b])=>Math.hypot(Math.max(0,Math.abs(cam.x-t.x-u)-a),Math.max(0,Math.abs(cam.y-t.y-v)-b)))):t.kind==='shelter'?Math.max(0,Math.hypot(Math.max(0,Math.abs(t.x-cam.x)-shellSpan(t)),t.y-cam.y)-7):Math.hypot(t.x-cam.x,t.y-cam.y)
  const d=Math.hypot(t.ring?Math.max(0,flat-t.ring):flat,cam.z-road(t.x,t.y)-(t.kind==='tower'?clamp(cam.z-road(t.x,t.y),0,31):t.kind==='nuclear'||t.kind==='fusionPlant'?clamp(cam.z-road(t.x,t.y),0,18):t.kind==='shelter'||t.kind==='home'?clamp(cam.z-road(t.x,t.y),0,t.kind==='home'?8:13):plant?3.7:1.7))
  // A 48 mm tooth still spans 1.4 pixels at 32 m in a 1080p, 60°
  // view. Match the other machines' close range during the excursion.
  // The main camera can zoom in on a working machine. Use the same
  // geometry slots as the regular cuts and keep the tour independent.
  if(optics&&density>=2)l=machineLevel(d,optics,wide*(plant?53:34),wide*110,prior)
  else l=density>=2&&d*lod<wide*(plant?29:fieldFinish?32:18)+(prior===2?3:0)?2:d*lod<wide*(density?88:38)+(prior?7:0)?1:0
  if(minimumDetail&&density>=2)l=Math.max(l,minimumDetail(id))
  // Only the tour opts in, for machines standing on immutable surveyed
  // ground. The game must continue to solve tyre and drum contacts.
  if(l===prior&&fixedDisplay?.(id))return
  prior=l;display=t;drawRoad=road
  soil=plant||station?apronDust(w,t):clamp(1-Math.exp(-3.6*(t.dust||0)
   -.73*clamp((t.metres||0)/800)-.54*clamp((t.hours||0)/8)))
  const giant=giants[t.kind]
  if(station){
   if(p>0)station({piece,cam,l,road,support,metal,soil:looseSoil,fused:fused(),lamps,glow:halo,clear,lit,
    lamp:(r,g,b,k)=>lamps.emissive.setRGB(r,g,b).multiplyScalar(k*SENSOR),
    supply:(a,b)=>wire(a,b,road,w.terrain.rev)},w,t,p)
  }else if(t.pallet||giant){
   const api={piece,cam,optics,wire:lead,l,t,p,metal,soil:looseSoil,fused,screens,lamps,
    lamp:(r,g,b,k)=>lamps.emissive.setRGB(r,g,b).multiplyScalar(k*SENSOR),road,support,grit,level:(x,y)=>ground(x,y,w)}
   if(t.pallet)drawPallet(api,w,t.pallet)
   else if(p>0){
    const pose=chassisPose(t,road,support)
    giant(api,w,t,p,pose)
    if(t.charging&&l){
     const id=chargePoint(w,t),to=id==='base'?dock:w.park?.units.find(a=>a.id===id)
     if(to)wire(V(0,-1.6,1.4).applyMatrix4(pose.frame),V(to.x,to.y,road(to.x,to.y)+.28),road,w.terrain.rev)
    }
   }
  }else if(p>0){
   if(plant)works(w,t,road,p,cam)
   else chassis(w,t,road,p,share,dust)
  }
  const j=w.lineWork
  if(j?.plan?.kind==='heavy'&&j.plan.id===t.id)transport(w,j,road,rovers)
  air?.flush()
  for(const a of cache.values()){
   const {o,count}=a
   o.visible=!!count
   if(o.isInstancedMesh&&(a.changed||o.count!==count)){
    o.count=count
    o.instanceMatrix.needsUpdate=true
    o.boundingSphere=o.boundingBox=null
   }
   a.changed=false;a.count=0
  }
 },dispose(){
  if(gleam){scene.remove(gleam);gleam.geometry.dispose();gleam.material.dispose()}
  kiln?.dispose();pane?.dispose();open?.dispose();room?.dispose();air?.dispose();bath.dispose();lamps.dispose();clods.dispose();lodged.dispose()
  for(const {o} of cache.values()){
   scene.remove(o);o.geometry.dispose()
   if(o.isInstancedMesh)o.dispose()
  }
 }}
}

export function heavyView(api){
 const fleet=new Map(),slabs=slabView(api)
 const update=(w,cam,road,density,particles,dust,rovers,lod=1,optics=0)=>{
  if(density<2)optics=0
  api.metal.heavyLight?.reset()
  if(w?.terrain?.slabs||slabs.live)slabs(w,cam,road,density),slabs.live=!!w?.terrain?.slabs
  if(!w?.heavy?.length&&!w?.pallets?.length&&!fleet.size)return
  const active=new Set()
  for(const t of w?.heavy||[])if(t.ready||t.progress>0||w.lineWork?.plan?.id===t.id){
   active.add(t.id)
   if(!fleet.has(t.id))fleet.set(t.id,rig(api,t.id))
   fleet.get(t.id).draw(w,t,cam,road,density,particles,dust,rovers,lod,optics)
  }
  for(const q of w?.pallets||[]){
   const id='pallet'+q.id
   active.add(id)
   if(!fleet.has(id))fleet.set(id,rig(api,id))
   fleet.get(id).draw(w,{x:q.x,y:q.y,pallet:q},cam,road,density,particles,dust,rovers,lod,optics)
  }
  for(const [id,r] of fleet)if(!active.has(id)){
   r.dispose()
   fleet.delete(id)
  }
 }
 // One complete rig per step. Its alternate parts are hidden and the
 // current detail level restored before control returns to the caller.
 update.prepareRigs=function*(w){
  for(const r of fleet.values()){
   r.prepareVisit(w)
   yield
  }
 }
 update.prepareVisit=w=>{for(const _ of update.prepareRigs(w)){}}
 return update
}
