// Courses are measured along the developed meridian. Each cap closes
// its own rows as the parallels get shorter towards the crown.
import * as T from 'three'
import {solarShader} from './shadows.mjs'
import {clamp} from './physics.mjs'
import {SENSOR} from './exposure.mjs'
import {bindScans,scanCeramic} from './scan-finish.mjs'
import {scanLevel} from './scan-assets.mjs'
import {moduleRows,solarBox} from './future-batches.mjs'
import {printedSkin,printedFinish,pressureSeat,gateSeat,printEdge,chamber} from './future-print.mjs'
import {storeCooling} from './future-processing.mjs'
import {storeService} from './future-service-detail.mjs'
import {panelStock} from './future-panel-stock.mjs'
import {lunarRoofGlint} from './cinematic-metal-roof.mjs'

const {abs,ceil,cos,sin,PI,max,min}=Math
const half=PI/2
function facets(){
 const xyz=[],colors=[],uv=[],joint=[],slopes=[],folds=[]
 function vertex(v,tint){
  const [x,y,z]=v
  xyz.push(x,y,z)
  uv.push(v[4]??x+.41*y-.35*z,v[5]??.89*y+.73*z-.4*x)
  joint.push(v[3]||0)
  if(v.length>10)folds.push(v[10],v[11],v[12],v[13])
  else if(v[3]>=9)folds.push(v[8]??0,v[9]??0,v.length===10?1:0,v[7]??1)
  const dust=clamp(1-z/2.75)
  const a=tint*(1-.31*dust)
  // Evaluate the dust line on the printed faces per fragment so
  // its height does not break into triangles across the coarse mesh.
  if(v[3]>=9)colors.push(tint,tint*.988,tint*.973)
  else colors.push(a,a*(.92+.05*dust),a*(.835+.09*dust))
 }
 function face(a,b,c,k,reverse=false){
  if(a.length>10){
   const P=v=>new T.Vector3(v[7],v[8],v[9])
   const n=P(b).sub(P(a)).cross(P(c).sub(P(a)))
   if(n.lengthSq()>1e-16)slopes.push([joint.length,n.normalize().multiplyScalar(reverse?-1:1)])
  }
  vertex(a,k);vertex(reverse?c:b,k);vertex(reverse?b:c,k)
 }
 function quad(a,b,c,d,k,rev=false){
  face(a,b,c,k,rev);face(a,c,d,k,rev)
 }
 function geometry(cladding=false){
  const g=new T.BufferGeometry()
  for(const [name,list,size] of [['position',xyz,3],['uv',uv,2],['color',colors,3]])
   g.setAttribute(name,new T.Float32BufferAttribute(list,size))
  g.setAttribute('joint',cladding?new T.Float32BufferAttribute(joint,1):new T.Uint8BufferAttribute(joint,1,true))
  g.computeVertexNormals()
  g.setAttribute('lipSlope',folds.length?new T.Float32BufferAttribute(folds,4):g.attributes.normal)
  for(const [start,n] of slopes)for(let i=start;i<start+3;i++)g.attributes.normal.setXYZ(i,n.x,n.y,n.z)
  g.computeBoundingBox()
  return g
 }
 return {face,quad,geometry}
}

function baked(map,scans){
 const m=new T.MeshStandardMaterial({vertexColors:true,roughness:.92,side:T.DoubleSide})
 m.userData.room='workshop'
 m.defines.PLANE_RECEIVER=1
 m.onBeforeCompile=sh=>{
  solarShader(sh)
  sh.uniforms.kiln={value:map}
  const vars='varying vec3 faceUV,lipNormal;varying float lipRise;\n'
  sh.vertexShader=vars+'attribute float joint;attribute vec4 lipSlope;\n'+sh.vertexShader.replace('#include <begin_vertex>',`$&
   faceUV=vec3(uv,joint);
   lipNormal=joint<11.?lipSlope.xyz:normalMatrix*lipSlope.xyz;
   lipRise=lipSlope.w;`)
  sh.fragmentShader=vars+'uniform sampler2D kiln;\n'+sh.fragmentShader.replace(
   '#include <color_fragment>',`$&
    float grit=texture2D(kiln,faceUV.xy*.83).r;
    diffuseColor.rgb*=clamp(.956+grit*.105,.96,1.04);`)
  bindScans(sh,scans)
  if(m.defines.SURFACE_SCANS)scanCeramic(sh,scans)
  sh.fragmentShader=sh.fragmentShader
   .replace('#include <normal_fragment_maps>','$&\n'+printedFinish)
   .replace('#include <lights_physical_fragment>','$&\nmaterial.specularColor*=1.-printLoose;')
   .replace('getDirectionalLightInfo( directionalLight, directLight );',`$&
    #if UNROLLED_LOOP_INDEX == 0
     directLight.color*=1.-printShade;
    #endif`)
   .replace('#include <aomap_fragment>',`$&
    reflectedLight.indirectDiffuse*=printAccess;
    reflectedLight.indirectSpecular*=printAccess;`)
 }
 return m
}
export function shellGeometry(p,fine=true,coarse=false){
 const {radius:r,length,wall:w,tileDepth:t=.15,thickness,building,opening}=p
 const l=length/2-r,H=w+r*half
 const hall=r===23
 const skin=facets(),plates=facets(),hot=facets()
 let seed=1509
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223)>>>0)/4294967296
 const parallel=h=>r*cos(max(0,h-w)/r)
 const edge=y=>printEdge(p,y)
 for(const cap of [false,true])for(const sign of [-1,1]){
  const front=cap&&sign<0&&opening
  const flip=cap?sign===1:sign<0
  function sample(u,h,d=0){
   h=clamp(h,0,H)
   const a=max(0,h-w)/r,R=(r-d)*cos(a),z=min(h,w)+(r-d)*sin(a)
   return cap?[R*sin(u),sign*(l+R*cos(u)),z]:[sign*R,u,z]
  }
  const extent=cap?half:l
  const hDoor=front&&opening.height>w?w+r*Math.asin((opening.height-w)/(r-thickness)):front?opening.height:0
  const angle=(h,d)=>Math.asin(min(.999,opening.width*.5/(parallel(h)*(1-d/r))))
  // Split at the spring line and at the top of the open lintel so
  // neither the outer backing nor the inner lining spans the doorway.
  const heights=[0,w,H,...(front?[hDoor]:[])].sort((a,b)=>a-b)
  for(let i=1;i<heights.length;i++){
   const a=heights[i-1],span=heights[i]-a
   const N=ceil(span/(fine?.73:hall?1.04:2.2))
   // The straight lining is invariant along the barrel. Preserve its
   // curved section, and use long spans between the two end caps.
   const M=hall&&!cap?8:ceil((cap?PI*r:l*2)/(fine?1.03:hall?1.45:2.6))
   for(let j=0;j<N;j++){
    const h=a+span*j/N,h1=a+span*(j+1)/N
    for(const side of [-1,1]){
     const cut=front&&h1<=hDoor+.0001
     const at=(v,z)=>{
      const gap=cut?angle(z,thickness):0
      const u=side*(gap+v*(extent-gap))
      if(building&&!cap&&sign<0&&z>w)z=w+(z-w)*(edge(u)-w)/(H-w)
      return sample(u,z,thickness)
     }
     for(let k=0;k<M/2;k++){
      const u=k/ceil(M/2),v=(k+1)/ceil(M/2)
      // Light ceramic enamel on the inside only. The mean used
      // by the return grid includes the warm tint and joints.
      const lining=hall?.707+.023*(j%2):.13+.028*(j%2)
      skin.quad(at(u,h),at(v,h),at(v,h1),at(u,h1),lining,flip!==(side>0))
     }
     if(cut){
      const jamb=(z,q)=>sample(side*angle(z,q),z,q)
      skin.quad(jamb(h,t),jamb(h1,t),jamb(h1,thickness),jamb(h,thickness),.12)
     }
    }
   }
  }
  if(front){
   const jamb=(v,d)=>sample(Math.asin(v*opening.width*.5/(parallel(hDoor)*(1-d/r))),hDoor,d)
   for(let i=-12;i<12;i++)skin.quad(jamb(i/12,t),jamb((i+1)/12,t),
    jamb((i+1)/12,thickness),jamb(i/12,thickness),.119)
  }
  if(!building||cap||sign===1)continue
  // At the live edge the inner 300 mm bearing skin carries a set of
  // radial ribs. The gaps between ribs expose the packed spoil lifts.
  const layers=[.15,.32,.69,1.05,1.44,1.85,2.28,2.7,3]
  const slices=fine?60:18
  for(let i=0;i<slices;i++){
   const a=-l+2*l*i/slices,b=-l+2*l*(i+1)/slices
   for(const top of [true,false])for(let j=1;j<layers.length;j++){
    const d=layers[j-1],e=layers[j]
    const rib=i%6===0||j===1||j===layers.length-1
    function section(y,depth){
     return sample(y,top?edge(y):H,depth)
    }
    skin.quad(section(a,d),section(b,d),section(b,e),section(a,e),rib?.21:.072+.076*rand(),top)
   }
   // The offsets rise into the courses to the north. The heated seam
   // runs under the head, never across the unsupported part of the vault.
   const point=(y,d)=>sample(y,edge(y)+d,.026)
   const low=max(a,9),high=min(b,11)
   if(low<high)hot.quad(point(low,0),point(high,0),point(high,-.105),point(low,-.105),.84)
  }
  for(const y of [-l,l])for(let j=0;j<22;j++){
   const start=edge(y),end=H
   const a=start+(end-start)*j/22,b=start+(end-start)*(j+1)/22
   skin.quad(sample(y,a,t),sample(y,b,t),sample(y,b,thickness),sample(y,a,thickness),j%3?.12:.195)
  }
 }
 const runs=printedSkin(plates,p,coarse)
 if(p.hatch)pressureSeat(plates,p)
 if(hall)gateSeat(plates,p)
 return {skin:skin.geometry(),plates:plates.geometry(true),hot:building?hot.geometry():null,runs}
}

// Keep the original parallax cutoffs. The hall's one-metre footing
// still casts deep shadows and the junction lip is only 120 mm.
// These footprints set geometry detail independently of print pitch.
export const plateRange=(p,pixelsPerRad,limit=6)=>
 (p.radius===23?5.2:p.hub?1.21:2.74)*pixelsPerRad/limit
function distant(p,d,pixelsPerRad,coarse){
 return d>plateRange(p,pixelsPerRad)*(coarse?.96:1)
}
function wallDistance(eye,p){
 return Math.hypot(eye.x-p.x,max(0,abs(eye.y-p.y)-p.length/2+p.radius),eye.z-p.z-p.wall)-p.radius
}

export function shells(plan,kit){
 const root=new T.Group(),mat=baked(kit.terrain.map,kit.scans)
 if(kit.scans)kit.slabs?.push(mat)
 const burn=new T.MeshBasicMaterial({color:new T.Color(0xff4714).multiplyScalar(SENSOR*.38),side:T.DoubleSide})
 const bank=new Map(),units=[]
 const stocks=[plan.hall,...plan.homes,...plan.greenhouses]
 if(plan.store)stocks.push(plan.store)
 function shape(p,near,coarse=false){
  const hatch=plan.homes.includes(p)&&!p.rover
  const key=[p.length,p.radius,p.wall,p.building,near,hatch,coarse].join('/')
  if(!bank.has(key))bank.set(key,shellGeometry(hatch?{...p,hatch,opening:{width:3.4,height:3.8}}:p,near,coarse))
  return bank.get(key)
 }
 function wrap(g,m){
  const o=new T.Mesh(g,m)
  o.receiveShadow=o.castShadow=true
  return o
 }
 for(const p of stocks){
  const o=new T.Group(),g=shape(p,false,true)
  o.position.set(p.x,p.y,p.z)
  o.name=p.store?'store':p.building?'building':p===plan.hall?'hall':p.diameter?'greenhouse':'home'
  o.userData.runs=g.runs
  const skin=wrap(g.skin,mat),plates=wrap(g.plates,mat)
  if(p===plan.hall){solarBox(skin);solarBox(plates)}
  o.add(skin,plates)
  let cover
  if(kit.cinematic&&(p===plan.hall||(p.rover&&p.x===473&&p.y===-2041))){
   cover=lunarRoofGlint(p)
   kit.slabs?.push(cover.mesh.material)
   o.add(cover.mesh)
  }
  if(p.store&&kit.mesh){
   const cooler=kit.mesh(()=>storeCooling(p),false)
   panelStock(cooler.geometry,'cooler')
   cooler.name='storeCooling'
   cooler.position.y=-p.length/2
   const fittings=kit.mesh(storeService,false)
   panelStock(fittings.geometry,'skirt')
   fittings.name='storeFittings'
   cooler.add(fittings)
   o.add(cooler)
  }
  if(g.hot)o.add(wrap(g.hot,burn))
  root.add(o)
  units.push({p,skin,plates,cover,coarse:false})
 }
 let updateRooms,prepareRooms
 if(plan.hubs?.length){
  const hubs=plan.hubs.map(({x,y,z})=>({...chamber,x,y,z:z-.95,coarse:false}))
  function batch(coarse){
   const skin=facets()
   printedSkin(skin,chamber,coarse)
   const rooms=solarBox(new T.InstancedMesh(skin.geometry(true),mat,hubs.length))
   rooms.name=coarse?'distantJunctions':'junctions'
   rooms.castShadow=rooms.receiveShadow=true
   root.add(rooms)
   return rooms
  }
  // Repack the two instance lists only when a room crosses a boundary.
  const near=batch(false),matrix=new T.Matrix4()
  let far
  prepareRooms=()=>{if(!far){far=batch(true);far.visible=false}}
  for(const [i,p] of hubs.entries())near.setMatrixAt(i,matrix.makeTranslation(p.x,p.y,p.z))
  updateRooms=(eye,pixelsPerRad)=>{
   let changed=false
   for(const p of hubs){
    const coarse=distant(p,wallDistance(eye,p),pixelsPerRad,p.coarse)
    if(coarse!==p.coarse){p.coarse=coarse;changed=true}
   }
   if(!changed)return
   far??=batch(true)
   near.count=far.count=0
   for(const p of hubs){
    const rooms=p.coarse?far:near
    rooms.setMatrixAt(rooms.count++,matrix.makeTranslation(p.x,p.y,p.z))
   }
   for(const rooms of [near,far]){
    rooms.visible=rooms.count>0
    rooms.instanceMatrix.needsUpdate=true
    rooms.boundingBox=rooms.boundingSphere=null
   }
  }
 }
 const group=moduleRows(root,units.flatMap(({skin,plates})=>[skin,plates]))
 root.userData.visitGeometry=function*(){
  prepareRooms?.()
  yield
  // Only complete shells enter the cache. On a retry, reuse those
  // shapes and keep the original insertion order for the uploads.
  for(const p of stocks)for(const near of [false,true]){
   const size=bank.size
   shape(p,near)
   if(bank.size!==size)yield
  }
  for(const q of bank.values()){yield q.skin;yield q.plates}
  for(const {cover} of units)if(cover){yield cover.near;yield cover.far}
 }
 function update(eye,frame,g,lod=1,pixelsPerRad=540*Math.sqrt(3)){
  const active=!!kit.scans&&scanLevel(g)
  if(active!==!!mat.defines.SURFACE_SCANS){
   if(active)mat.defines.SURFACE_SCANS=1
   else delete mat.defines.SURFACE_SCANS
   mat.needsUpdate=true
  }
  updateRooms?.(eye,pixelsPerRad)
  for(const unit of units){
   const {p,skin,plates}=unit
   const d=wallDistance(eye,p)
   unit.cover?.update(d)
   unit.coarse=distant(p,d,pixelsPerRad,unit.coarse)
   const model=shape(p,!unit.coarse&&d*lod<(g.density>1?(p.building?36:30):12),unit.coarse)
   skin.geometry=model.skin
   plates.geometry=model.plates
   skin.visible=true
   plates.visible=!unit.coarse||d<1400
   // The fused surface casts its own relief. A second depth copy of
   // the lining would erase some of the openings under grazing light.
   plates.castShadow=!g.tourVR||d<175
   skin.castShadow=false
  }
  group(true)
 }
 return {root,update}
}
