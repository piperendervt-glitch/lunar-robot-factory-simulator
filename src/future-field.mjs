// Read-only far field of the excursion. All positions use the site's
// surveyed height datum. Only the rendering transforms follow the
// curvature of the outer relief rings.
import * as T from 'three'
import {box as B,cyl as C,rod as R,group,tilt,stock} from './mesh.mjs'
import {MOON,clamp} from './physics.mjs'
import {SENSOR} from './exposure.mjs'
import {brokenBed} from './earth-surface.mjs'
import {parkView,arrayMaterial,panels,frame as mastFrame} from './park-view.mjs'
import {tower,chassis} from './park-geometry.mjs'
import {guideway,loadingBay} from './driver-view.mjs'
import {driverAxis} from './driver-profile.mjs'
import * as ship from './hardware.mjs'
import {lunarSky} from './future-sky.mjs'

const {abs,min,max,hypot,PI,sin,cos}=Math,both=[-1,1]
function add(parent,name,object=new T.Group()){
 parent.add(object)
 object.name=name
 return object
}
function drop(p,origin){
 const dx=p.x-origin.x,dy=p.y-origin.y,r=max(abs(dx),abs(dy))
 return r<768?0:(dx*dx+dy*dy)*(1-(768/r)**2)/(2*MOON.radius)
}
const distance=(p,e)=>hypot(p.x-e.x,p.y-e.y,p.z-e.z)

// A shared thin-film material integrates grid coverage over a pixel.
// The surveyed rotor pose, panel edges and panel count survive every LOD.
function arrays(parent,plan,kit){
 const root=add(parent,'towers'),sun=lunarSky(plan.utc)
 const near=add(root,'near')
 const looseSoil=new T.MeshStandardMaterial({color:0x615d59,roughness:1})
 const close=parkView({scene:near,metal:kit.metal,looseSoil})
 const rows=plan.towers.map(t=>({t,...mastFrame(t,sun.az)}))
 const local={park:{units:[]}}
 const glass=arrayMaterial()
 // One quad with the original 4 x 10 sheets' UV pitch. The seams
 // stay in the same place as the individual sheets on a close pole.
 const first=rows[0].t
 const sheets=panels(1).scale(first.width/3,1,(first.top-first.bottom)/2)
 sheets.translate(0,-1.2,(first.top+first.bottom)/2)
 const uv=sheets.attributes.uv
 for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*4,uv.getY(i)*10)
 function batch(name,g,m=kit.metal,size=rows.length){
  const o=add(root,name,new T.InstancedMesh(g,m,size))
  o.castShadow=o.receiveShadow=true
  o.userData.instances=[]
  return o
 }
 const pv=batch('panels',sheets,glass)
 for(let i=0;i<rows.length;i++)pv.setColorAt(i,new T.Color(1,1,1))
 const mast=batch('lattice',kit.mesh(()=>tower(0,false),false).geometry)
 const floor=batch('turntable',kit.mesh(()=>chassis(0),false).geometry)
 // Average the lattice steel into the silhouette when the four chord
 // centres are closer than a few pixels. Do not draw 38 mm wires here.
 const slim=batch('distant-mast',kit.mesh(()=>{
  B(0,0,17.7,.54,.54,32.6,'989491')
  for(const z of [10,30])B(0,-1.17,z,12.16,.21,.16,'bdc4c8')
 },false).geometry)
 const shoe=batch('supports',kit.mesh(()=>C(0,0,.5,.78,1,'736c64',6),false).geometry)
 const batches=[pv,mast,floor,slim,shoe]
 function put(o,id,m,dz=0){
  const i=o.count++
  o.userData.instances[i]=id
  o.setMatrixAt(i,m)
  o.instanceMatrix.array[i*16+14]-=dz
 }
 let previous='',plug,leads
 const under=new T.Matrix4()
 return (eye,g,origin)=>{
  const key=[Math.floor(eye.x/6),Math.floor(eye.y/6),Math.floor(eye.z/6),
   Math.round(origin.x/10),Math.round(origin.y/10),g.density].join()
  if(previous!==key){
   previous=key
   local.park.units=[]
   for(const o of batches)o.count=0
   for(const entry of rows){
    const {t,deck,rotor}=entry
    const d=hypot(eye.x-t.x,eye.y-t.y,eye.z-clamp(eye.z,t.baseZ,t.baseZ+t.height))
    entry.close=d<(entry.close?170:150)
    if(entry.close){
     local.park.units.push(t)
     continue
    }
    const dz=drop(t,origin)
    put(pv,t.id,rotor,dz)
    entry.full=d<(entry.full?780:700)
    if(entry.full){
     put(mast,t.id,rotor,dz)
     put(floor,t.id,deck,dz)
    }else put(slim,t.id,rotor,dz)
    under.makeScale(1,1,t.baseZ-t.z+1.58).setPosition(t.x,t.y,t.z-.12)
    put(shoe,t.id,under,dz)
   }
   for(const o of batches){
    o.visible=!!o.count
    o.userData.instances.length=o.count
    o.instanceMatrix.needsUpdate=true
    o.boundingBox=o.boundingSphere=null
   }
  }
  close(local,eye,kit.ground,sun,g.density)
  // The row line is buried. Only the short pair of leads between
  // the junction and the fixed drum rises above the soil.
  const t=local.park.units.find(p=>distance(p,eye)<18)
  if(!t){
   if(leads)leads.visible=false
   return
  }
  if(plug!==t){
   if(leads){
    leads.removeFromParent()
    leads.geometry.dispose()
    leads.material.dispose()
   }
   plug=t
   const geometry=kit.mesh(()=>{
    const {deck}=rows[t.id-1]
    for(const side of both){
     const a=new T.Vector3(.084*side,1.203,.367).applyMatrix4(deck)
     let start=a.toArray()
     for(let i=1;i<=3;i++){
      const x=t.x+.059*side,y=t.y+1.203+i,z=kit.ground(x,y)
      const cable=[x,y,z+.061]
      R(start,cable,Math.sqrt(5/PI)*.001,'bdc4c8',6)
      C(x,y,z+.03,.007,.068,'d0c1aa',6)
      start=cable
     }
     C(start[0],start[1],start[2]-.05,.008,.102,'586574',6)
    }
   },false).geometry
   const jacket=new T.MeshStandardMaterial({color:0xaca9a1,roughness:.76,transparent:true,depthWrite:false})
   leads=add(root,'tower-leads',new T.Mesh(geometry,jacket))
  }
  leads.visible=true
  leads.material.opacity=clamp((16-distance(t,eye))/11)
 }
}

// The inside and outside toes of the berm overlap the graded apron.
// Taper the shoulders at the access gate on the south side of each pad.
export function berm(p,material,fine=false){
 const xyz=[],uv=[],bed=[],depth=[],triangles=[]
 const n=fine?640:112,h=p.berm,r=p.bermRadius,a=p.crown/2,w=a+h/p.grade
 const section=fine?[-w-.34,-w,-w+.22,-3,-2,-a-.28,-a,0,a,a+.28,2,3,w-.22,w,w+.34]:
  [-w-.23,-w+.42,-a-.3,0,a+.3,w-.42,w+.23]
 const step=section.length,opening=p.gate/(2*r)
 for(let i=0;i<=n;i++){
  const angle=opening+i*(2*PI-2*opening)/n,u=sin(angle),v=-cos(angle)
  const shoulder=.19*sin(angle*12)+.135*cos(angle*23)
  const gate=p.grade*min(angle-opening,2*PI-opening-angle)*r
  for(let j=0;j<step;j++){
   const side=section[j],x=u*(r+side+shoulder),y=v*(r+side+shoulder)
   const height=min(gate,h,p.grade*(w-abs(side)))
   const edge=max(0,1-abs(abs(side)-a)/.46)
   const weather=brokenBed(x+p.x,y+p.y,height)
   const z=min(h,height-.084*edge**2+weather+.033*cos(angle*58+side*.38))
   const k=xyz.length/3
   xyz.push(x,y,gate<.01?-.14:z)
   uv.push((x+p.x)/140+.5,(y+p.y)/140+.5)
   depth.push(max(0,z))
   bed.push(max(0,z),0,0,0)
   if(i&&j)triangles.push(k-step-1,k-step,k,k-step-1,k,k-1)
  }
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 g.setAttribute('bedForm',new T.Float32BufferAttribute(bed,4))
 g.setAttribute('disturbed',new T.Float32BufferAttribute(depth,1))
 g.setIndex(triangles)
 g.computeVertexNormals()
 const object=new T.Mesh(g,material)
 object.receiveShadow=object.castShadow=true
 return object
}

// Reuse the deployed gameplay supply pallet, its two pods, eight fitted
// legs, two aft jacks and cargo hoist. Local +Y is the unloading lane.
export function cargoLander(p,kit,fine=false){
 const m=kit.mesh(()=>{
  ship.shipletDeck()
  for(const side of both){
   group([1.02*side,.25,0],0,()=>{
    ship.shiplet()
    for(let i=0;i<4;i++)group([0,0,0],i*PI/2,()=>{
     tilt([0,.56,.55],-2.41,()=>ship.shipletLeg(i))
    })
   },.59)
   group([.946*side,-.807,.41],0,()=>stock(1,.41,ship.shipletJack))
  }
  // Seat the underside of the tip on the fired surface.
  const h=.6-.0955*cos(Math.atan(.255)),stretch=hypot(2,h)/2
  tilt([0,.75,.6],-PI/2-Math.atan(h/2),()=>stock(1,stretch,()=>{
   tilt([0,0,0],PI/2,ship.shipletRamp)
  }))
  group([0,-1.29,2.68],0,ship.cargoJib)
  group([0,-.335,2.6],0,()=>stock(1,1.85,ship.cargoLine))
  for(const side of both)B(.086*side,-.335,.741,.103,.164,.069,'586574',.018)
  B(0,-.335,.72,.262,.121,.036,'bc8260',.014)
 },fine)
 m.scale.setScalar(p.scale)
 m.rotation.z=p.yaw
 return m
}

function landingField(parent,plan,kit){
 const root=add(parent,'pads')
 const list=plan.pads.map((p,i)=>{
  const group=add(root,'pad-'+(i+1))
  group.position.set(p.x,p.y,p.z)
  group.userData.diameter=p.diameter
  const dirt=add(group,'berm',berm(p,kit.terrain))
  return {p,group,dirt}
 })
 const lights=new T.MeshBasicMaterial({color:new T.Color(0xffba59).multiplyScalar(.64*SENSOR)})
 for(const lens of [false,true]){
  const markers=kit.mesh(()=>{
   const p=list[0].p
   for(let j=0;j<p.lamps;j++)group([0,0,0],2*PI*(j+.5)/p.lamps,()=>{
    const x=p.diameter/2+1
    if(lens)C(x,0,.487,.115,.113,'e8aa42',8)
    else{
     C(x,0,.11,.246,.25,'736c64',8)
     C(x,0,.32,.083,.3,'989491',8)
     C(x,0,.418,.144,.05,'586574',8)
    }
   })
  },false)
  if(lens){markers.material=lights;markers.castShadow=false}
  for(const item of list)add(item.group,lens?'lamps':'stand',markers.clone())
 }
 const origin=plan.lander,lander=add(parent,'lander')
 lander.position.set(origin.x,origin.y,origin.z)
 const hull=add(lander,'supply',cargoLander(origin,kit))
 let detailed
 return (eye,g,focus)=>{
  for(const a of list){
   a.group.position.z=a.p.z-drop(a.p,focus)
   const close=distance(a.p,eye)<(a.fine?.visible?465:410)
   a.dirt.visible=!close
   if(close&&!a.fine)a.fine=add(a.group,'berm-detail',berm(a.p,kit.terrain,true))
   if(a.fine)a.fine.visible=close
  }
  lander.position.z=list[origin.pad].group.position.z
  const close=g.density>0&&distance(origin,eye)<(detailed?.visible?130:105)
  hull.visible=!close
  if(close&&!detailed)detailed=add(lander,'supply-detail',cargoLander(origin,kit,true))
  if(detailed)detailed.visible=close
 }
}

// Every stretch uses the same arc interpolation, rail gauge, coils,
// support stock and bank spacing as a completed in-game line.
export function station(d,s,ground,width){
 const arc=driverAxis(d,s),x=d.x,y=d.y+arc.d,z=d.z+arc.h
 const pier=d.crossings.every(v=>abs(y-v)>width/2+.85)
 return {x,y,z,pier,ground:ground(x,y)}
}
function massDriver(parent,plan,kit){
 const d=plan.driver,root=add(parent,'driver'),blocks=[]
 const at=s=>station(d,s,kit.ground,plan.road.width)
 const bay=add(root,'loading-bay',kit.mesh(()=>loadingBay(0),false))
 bay.position.set(d.x,d.y,d.z)
 bay.rotation.set(0,-d.track[0].pitch,d.yaw,'ZYX')
 function span(lo,hi,level){
  const m=kit.mesh(()=>guideway(undefined,d,lo,hi,level,kit.ground,at,true),level===2)
  m.userData.from=lo;m.userData.to=hi
  return add(root,'rail-'+lo+'-'+level,m)
 }
 for(let s=0;s<d.length;s+=100){
  blocks.push({s,p:at(s+50),mesh:span(s,s+100,0)})
 }
 return (eye,g,focus)=>{
  bay.position.z=d.z-drop(d,focus)
  for(const b of blocks){
   const m=b.mesh,dist=distance(b.p,eye)
   m.position.z=-drop(b.p,focus)
   m.visible=dist>(m.visible?112:123)
   if(m.visible&&!b.parts)continue
   b.parts??=Array.from({length:10},(_,i)=>({s:b.s+10*i,p:at(b.s+10*i+5),meshes:[]}))
   for(const a of b.parts){
    const r=distance(a.p,eye)
    a.lod=g.density>1&&r<(a.lod===2?26:22)?2:r<85?1:0
    if(!m.visible)a.meshes[a.lod]??=span(a.s,a.s+10,a.lod)
    a.meshes.forEach((o,l)=>{o.visible=!m.visible&&l===a.lod})
   }
  }
 }
}

export function field(plan,kit){
 const root=new T.Group()
 root.name='field'
 const power=arrays(root,plan,kit),land=landingField(root,plan,kit),rail=massDriver(root,plan,kit)
 return {root,update(eye,frame,g,goal=eye){
  power(eye,g,goal)
  land(eye,g,goal)
  rail(eye,g,goal)
 }}
}
