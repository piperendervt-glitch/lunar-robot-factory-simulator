// Read-only adapter. The CPU, shadow maps and ray scene all see the
// same rigid parts and pivots. Nothing in a frame is written to a save.
import * as T from 'three'
import {pack} from './assemblies.mjs'
import {withDetail,box as B,cyl as C,rod as R,loft,sheet} from './mesh.mjs'
import {MOON,SOIL,clamp} from './physics.mjs'
import {tag} from './selection.mjs'
import {glow} from './metal-view.mjs'
import {weatherVertices} from './weather-vertices.mjs'
import {apronDust} from './building-finish.mjs'
import {dock} from './realism.mjs'
import {EXCAVATOR as spec,chargePoint} from './heavy.mjs'
import {SHOP} from './heavy-shop.mjs'
import * as mobile from './heavy-geometry.mjs'
import * as shop from './heavy-shop-view.mjs'

const V=(...a)=>new T.Vector3(...a),M=()=>new T.Matrix4(),up=V(0,0,1),unit=V(1,1,1)
const translate=(...a)=>M().makeTranslation(...a)
const shift=(m,...a)=>m.clone().multiply(translate(...a))
const yaw=a=>M().makeRotationZ(a),pitch=a=>M().makeRotationY(a),roll=a=>M().makeRotationX(a)
const vector=(p,q)=>M().compose(p,new T.Quaternion().setFromUnitVectors(up,q.clone().sub(p).normalize()),unit)
const {both,reach,drop,pivot,lug,eye}=mobile

// Bucketed in display space only. Do not re-upload the paint and powder
// arrays at frame rate, or share an array between machines of different age.
function weather(g,s,t,amount){
 const use=Math.round(255*clamp(t.hours/240||t.processed/1e5||0))
 const coat=Math.round(255*clamp(amount))
 if(g.userData.use===use&&g.userData.coat===coat)return
 Object.assign(g.userData,{use,coat})
 const {finish,dust,position:p}=g.attributes
 for(let i=0;i<dust.count;i++){
  const r=Math.hypot(p.getX(i),p.getY(i))
  const wear=s==='wheel'?clamp((r-.72)*2.9):s==='drum'?clamp((r-.72)*5):
   .16+.55*clamp((1.8-p.getZ(i))/1.5)
  finish.setY(i,Math.round(use*wear))
  if(s==='furnace')finish.setZ(i,Math.round(144*clamp((p.getZ(i)-2)/1.8)*use/255))
  const load=s==='wheel'||s==='drum'?.153+.14*wear:.061+.24*clamp(1-p.getZ(i)/2.5)
  dust.setX(i,coat/255*load)
 }
 dust.needsUpdate=finish.needsUpdate=true
 weatherVertices(g,'heavy',t)
 const a=g.attributes.weather
 if(s==='wheel'||s==='drum')for(let i=0;i<dust.count;i++){
  const r=Math.hypot(p.getX(i),p.getY(i))
  a.setZ(i,use/255*clamp((r-(s==='wheel'?1.075:.877))*50))
 }
}

function soilGeometry(build){
 const g=pack(build),p=g.attributes.position
 const uv=new T.BufferAttribute(new Float32Array(2*p.count),2)
 for(let i=0;i<p.count;i++)uv.setXY(i,p.getX(i),p.getY(i))
 return g.setAttribute('uv',uv)
}
// Circular segment area inverted for the mass in one drum. Material
// stays horizontal as the shell turns. Only granular fill changes shape.
function fill(kg,l){
 const r=.786,area=kg/(2*SOIL.rho*3.37)
 let a=0,b=Math.PI
 for(let i=0;i<16;i++){
  const m=.5*(a+b)
  if(r*r*(m-.5*Math.sin(2*m))<area)a=m
  else b=m
 }
 const n=l===2?34:12
 loft([1.681,-1.681].map(y=>Array.from({length:n+1},(_,j)=>{
  const u=a*(2*j/n-1)
  return [r*Math.sin(u),y,-r*Math.cos(u)]
 })),mobile.steel)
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
function stream(scene,material){
 const g=new T.BufferGeometry(),pos=new T.BufferAttribute(new Float32Array(648*3),3)
 g.setAttribute('position',pos)
 const powder=material.clone()
 powder.size=.074
 const points=new T.Points(g,powder)
 points.frustumCulled=false
 // The larger grains are opaque and receive the same penumbra as the
 // drum. Use octahedra for the irregular fragments at close range.
 const rocks=new T.InstancedMesh(new T.OctahedronGeometry(1),new T.MeshStandardMaterial({color:0x595651,roughness:1}),216)
 rocks.frustumCulled=false;rocks.receiveShadow=rocks.castShadow=true
 rocks.instanceMatrix.setUsage(T.DynamicDrawUsage)
 scene.add(points,rocks)
 let count=0,solids=0
 function throwSoil(w,t,m,road,share,near){
  const dump=t.spin<0,n=Math.floor(share*(dump?324:187)),p=V()
  const hash=i=>Math.abs(Math.sin(52.987*i)*4019.1371)%1
  const matrix=M()
  for(let i=1;i<=n;i++){
   // Resolve from absolute time, so a stopped clock also stops every
   // grain. Assume a locally constant chassis speed over the short arc.
   const time=1.72*((w.t/1.72+hash(7*i))%1),u=hash(i),v=hash(i*43),f=hash(i*157)
   const y=3.264*(f-.5)+(v-.5)*.72*time
   const x=(dump?.772:.847)+time*((dump?.36:.49)+.82*v-(t.v||0))
   p.set(x,y,dump?-.421:-.321).applyMatrix4(m)
   p.z+=(dump?-.21:.29+1.037*u)*time-MOON.g*time*time*.5
   if(p.z<=road(p.x,p.y))continue
   pos.setXYZ(count++,p.x,p.y,p.z)
   if(near&&i%3===0){
    const d=.003+.012*hash(i*17)
    matrix.makeRotationX(9*v+time*8)
    matrix.scale(V(d,d*1.236,d*.88))
    matrix.setPosition(p)
    rocks.setMatrixAt(solids++,matrix)
   }
  }
 }
 return {throwSoil,flush(){
  g.setDrawRange(0,count);points.visible=count>0
  if(count)pos.needsUpdate=true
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

function rig({scene,metal,looseSoil,support},id){
 const cache=new Map()
 const bath=new T.MeshStandardMaterial({color:0x2a1c17,roughness:.53})
 let l,prior,soil,air,display
 function piece(s,m,draw,material=metal,capacity=1,key=0){
  const name=s+l
  let part=cache.get(name)
  if(!part){
   const geometry=material===looseSoil?soilGeometry(draw):l===2?withDetail(()=>pack(draw)):pack(draw)
   const o=tag(capacity>1?new T.InstancedMesh(geometry,material,capacity):new T.Mesh(geometry,material),'heavy',id)
   o.matrixAutoUpdate=false
   o.name='heavy-'+id+'-'+name
   o.castShadow=o.receiveShadow=true
   scene.add(o)
   part={o,key,count:0}
   cache.set(name,part)
  }
  const {o}=part,i=part.count++
  if(part.key!==key){
   o.geometry.dispose()
   o.geometry=material===looseSoil?soilGeometry(draw):pack(draw)
   part.key=key
  }
  if(i===0&&material===metal&&l)weather(o.geometry,s,display,soil)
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
 function works(w,t,road,p){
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
   glow(bath,t.T||300,.034)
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
  piece('chassis',frame,()=>mobile.chassis(l))
  for(const [i,{a,b}] of contacts.entries()){
   const hub=shift(frame,a*spec.axle,b*spec.track,spec.D/2)
   // Sample the same radial envelope that the grousers sweep. In a
   // cross-slope the hub's projection can lie on the other side of a
   // metre-high break. A sample under its centre is then insufficient.
   const contact=V()
   let clearance=Infinity
   for(const u of [-.42,-.2,0,.2,.42])for(const v of [-.36,0,.36]){
    contact.set(u,v,-Math.sqrt((spec.D/2)**2-u*u)).applyMatrix4(hub)
    const {x,y,z}=contact
    clearance=Math.min(clearance,z-support(x,y,road(x,y)))
   }
   hub.elements[14]-=clearance+(t.sink||0)
   if(p<.122+i*.083){
    piece('support',shift(frame,a*spec.axle,b*1.11,0),()=>B(0,0,.426,.472,.396,.967,mobile.steel),metal,4)
   }else{
    hub.multiply(pitch(t.wheelAngle||0)).multiply(roll(-b*Math.PI/2))
    piece('wheel',hub,()=>mobile.wheel(l),metal,4)
   }
  }
  if(p<.415)return
  piece('upper',frame,()=>mobile.upper(l))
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
    for(const y of [-1.719,-.85,0,.85,1.719])for(const u of [-.364,0,.364]){
     h.set(r*Math.cos(slope+angle)+u,y,-r*Math.sin(slope+angle)-Math.sqrt(.81-u*u)).applyMatrix4(hinge)
     clearance=Math.min(clearance,h.z-support(h.x,h.y,road(h.x,h.y)))
    }
    const need=-.051+.524*lift-clearance
    if(Math.abs(need)<.006)break
    angle=clamp(angle-need/(r*Math.cos(slope+angle)),-.544,.169)
   }
   const arm=hinge.clone().multiply(pitch(angle))
   piece('arm',arm,()=>mobile.arm(l),metal,2)
   piece('pins',end,()=>mobile.trunnion(l),metal,2)
   for(const y of both){
    const a=V(eye[0],y*eye[1],eye[2]+pivot[2]).applyMatrix4(end)
    const b=V(lug[0],y*lug[1],lug[2]).applyMatrix4(arm)
    piece('motor',vector(a,b),()=>mobile.screw(l,false),metal,4)
    piece('screw',vector(b,a),()=>mobile.screw(l,true),metal,4)
   }
   if(p<(s>0?.695:.904))continue
   const axis=shift(arm,reach,0,-drop).multiply(pitch(-angle))
   const drum=axis.clone().multiply(pitch(t.drumAngle||0)).multiply(roll(-Math.PI/2))
   piece('drum',drum,()=>mobile.drum(l),metal,2)
   if(l&&t.load>0){
    const kg=Math.ceil(t.load/100)*100
    piece('load',axis,()=>fill(kg,l),looseSoil,2,kg)
   }
   if(l&&t.spin&&t.kw>0&&share&&(t.spin>0||s>0||t.phase==='drive')){
    air??=stream(scene,dust)
    air.throwSoil(w,t,axis,road,share,l===2)
   }
  }
  if(t.charging&&l){
   const id=chargePoint(w,t),to=id==='base'?dock:w.park?.units.find(a=>a.id===id)
   if(to)wire(V(0,-1.463,1.414).applyMatrix4(frame),V(to.x,to.y,road(to.x,to.y)+.28),road,w.terrain.rev)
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
 return {draw(w,t,cam,road,density,share,dust,rovers){
  const plant=t.kind==='shop',p=t.ready?1:t.progress
  const d=Math.hypot(t.x-cam.x,t.y-cam.y,cam.z-road(t.x,t.y)-(plant?3.7:1.7))
  l=density>=2&&d<(plant?29:18)+(prior===2?3:0)?2:d<(density?88:38)+(prior?7:0)?1:0
  prior=l;display=t
  soil=plant?apronDust(w,t):clamp((t.dust||0)+.09*clamp((t.metres||0)/220))
  if(p>0){
   if(plant)works(w,t,road,p)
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
  air?.dispose();bath.dispose()
  for(const {o} of cache.values()){
   scene.remove(o);o.geometry.dispose()
   if(o.isInstancedMesh)o.dispose()
  }
 }}
}

export function heavyView(api){
 const fleet=new Map()
 return (w,cam,road,density,particles,dust,rovers)=>{
  if(!w?.heavy?.length&&!fleet.size)return
  const active=new Set()
  for(const t of w?.heavy||[])if(t.ready||t.progress>0||w.lineWork?.plan?.id===t.id){
   active.add(t.id)
   if(!fleet.has(t.id))fleet.set(t.id,rig(api,t.id))
   fleet.get(t.id).draw(w,t,cam,road,density,particles,dust,rovers)
  }
  for(const [id,r] of fleet)if(!active.has(id)){
   r.dispose()
   fleet.delete(id)
  }
 }
}
