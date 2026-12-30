// The low, glazed growing houses. Coordinates originate at the centre
// of the crop floor, with the spring ring at z=0. The opaque farms on
// the upper bench retain their full shielding.
import * as T from 'three'
import {box as B,cyl as C,rod as R,along,lathe,group,sheet} from './mesh.mjs'
import {SENSOR} from './exposure.mjs'
import {solarShader} from './shadows.mjs'
import {solarBox} from './future-batches.mjs'
import {suitModel,soilSuit} from './suit-model.mjs'
import {inspectors} from './future-inspectors.mjs'
import {domeSpec as spec,vestibuleShell} from './future-dome-spec.mjs'
import {glazing} from './future-glazing.mjs'
import {glass} from './future-glass.mjs'
import {lintel,reflectedBeds,entranceSpill} from './future-spill.mjs'
import {structuralFinish,profileEdges} from './future-cladding.mjs'
import {crops,shapeLeaves,lampReadings,canopyShader} from './future-crops.mjs'
import {growLight,cropField} from './future-grow-light.mjs'

const {sin,cos,sqrt,hypot}=Math
const {radius:r,span,height}=spec
const drop=r-height,both=[-1,1]
const enamel='bcbab0',alloy='858681',rail='595955',dark='343534',seal='1e2222',orange='a04920'
function lattice(grid){
 for(const [a,b] of grid.edges)R(grid.points[a],grid.points[b],spec.frameRadius,enamel,5)
 for(const [x,y,z] of grid.points){
  const axis=[x/r,y/r,(z+drop)/r]
  const at=d=>[x+d*axis[0],y+d*axis[1],z+d*axis[2]]
  R(at(-.071),at(.085),.107,alloy,7)
 }
 // Welded hollow compression ring, with the sill above the seal.
 lathe([[-.325,14.40],[.325,14.40],[.325,13.6],[-.325,13.6],[-.325,14.40]],rail,96)
 lathe([[.27,14.42],[.34,14.42],[.34,13.83]],enamel,96)
 lathe([[-.26,14.23],[-.26,14.48],[-.18,14.48]],dark,96)
}
// Parallel guide bows carry nested thermal shields. Park them on the
// outer quadrant, clear of the central light well. The radius of each
// successive panel includes the previous panel and runner clearances.
function covers(side){
 function arch(y,a,offset){
  const q=sqrt((r+offset)**2-y*y)
  return [side*q*sin(a),y,q*cos(a)-drop]
 }
 for(const y of spec.bows){
  const limit=Math.acos(drop/sqrt(r*r-y*y))
  for(let i=0;i<24;i++)
   R(arch(y,limit*(i/12-1),.108),arch(y,limit*((i+1)/12-1),.108),spec.railRadius,alloy,7)
  for(const s of both){
   const [x,v,z]=arch(y,s*limit,.24)
   B(x,v,z+.22,.71,.67,.65,dark,.06)
   R([x,v-.49,z+.25],[x,v+.46,z+.25],.184,orange,8)
  }
 }
 for(let i=0;i<7;i++){
  const a=.561+i*.047,offset=.353+i*.081
  const rows=[]
  for(let j=0;j<=18;j++){
   const y=(j-9)*1.03*side
   const limit=Math.acos(drop/sqrt((r+offset)**2-y*y))
   const k=Math.min(limit-.033,a)
   rows.push([arch(y,k-.213,offset),arch(y,k-.108,offset),arch(y,k,offset)])
  }
  sheet(rows,i%3?'c4c4ba':'b4b5b0')
  for(let j=1;j<rows.length;j++)R(rows[j-1][0],rows[j][0],.048,rail,5)
  for(const j of [0,3,9,15,18])R(rows[j][0],rows[j][2],.057,alloy,5)
 }
}
// The enamel face shares the station sign atlas.
function label(){
 B(0,-16.25,2.78,4.69,.22,.76,rail,.055)
 B(0,-16.38,2.78,4.55,.055,.67,'174b32')
 for(const s of both)for(const h of [2.54,3.02])R([s*2.19,-16.365,h],[s*2.19,-16.435,h],.033,alloy,6)
}
function vestibule(index,lit){
 if(lit){
  B(0,lintel.y,lintel.z,lintel.width,lintel.depth,.074,'ffe8c0')
  for(const s of both)B(s*7.33,-14.23,3.27,.48,.28,.12,'fff4d6')
  return
 }
 for(const [i,{centre,size,cut}] of vestibuleShell.entries())B(...centre,...size,i?rail:alloy,cut)
 B(0,-16.216,1.13,1.96,.066,2.2,seal)
 B(0,-16.29,1.11,1.51,.12,2.04,rail,.21)
 for(const s of both){
  B(.44*s,-16.37,1.56,.63,.11,.51,dark,.036)
  B(.44*s,-16.431,1.56,.48,.027,.39,'163435')
  for(const v of [.32,1.09,1.98])B(.79*s,-16.42,v,.15,.12,.088,alloy)
  for(const x of [.18,.71])B(s*x,-16.47,1.56,.034,.068,.38,rail)
  B(.58*s,-16.422,.68,.105,.11,.54,dark)
  B(.59*s,-16.51,.68,.053,.08,.38,orange)
  B(s*1.56,-16.22,1.13,.23,.34,2.24,enamel)
  B(s*1.56,-16.4,.74,.23,.04,.23,orange)
  B(s*7.33,-14.0,.11,.77,.77,.59,dark,.14)
  C(s*7.33,-14,1.76,.082,3.13,rail,7)
  B(s*7.33,-14.23,3.39,.66,.66,.18,rail)
 }
 B(1.13,-16.39,1.42,.31,.13,.56,orange)
 B(1.13,-16.47,1.51,.24,.05,.23,seal)
 B(0,-16.415,1.08,.036,.036,2.01,dark)
 B(0,-16.54,2.32,3.2,.68,.11,rail)
 for(let j=0;j<3;j++)B(0,-16.44-.3*j,-.11-.14*j,2.63,.36,.22,alloy)
 label()
 const side=index?1:-1
 for(let i=0;i<4;i++){
  const x=(3.02+1.48*i)*side,y=-14.81+.46*i
  C(x,y,.94,.643,2.46,i===2?rail:alloy,14,.15)
  for(const z of [.24,1.69])C(x,y,z,.669,.099,dark,14)
  C(x,y,2.18,.17,.23,orange,8)
  R([x,y,2.26],[x,y+1.17,2.26],.068,rail,6)
  R([x,y+1.17,2.26],[x,y+1.17,.44],.068,rail,6)
 }
}

function connections({domes,terraces},ground){
 const [a,b]=domes
 const end=terraces.filter(q=>q.tier===1).sort((p,q)=>Math.abs(p.x-b.x)-Math.abs(q.x-b.x)||q.x-p.x)[0]
 // The section across the haul road is carried at lintel height.
 function tube(p,q){
  const length=hypot(...q.map((x,i)=>x-p[i]))
  along(p,q,()=>{
   // An insulated pressure line. Repeated cinch straps, buckles
   // and folded cloth lie outside the structural radius.
   const r=spec.tubeRadius
   let start=0
   for(let j=0;start<length;j++){
    const i=.15+j*2.28,end=Math.min(length,i)
    const cloth=['343638','494742','383a39','3f4041','303233'][j%5]
    lathe([[start,r],[(start+end)*.5,r+.029],[end,r]],cloth,12)
    if(i<length){
     C(0,0,i,1.31,.19,'202225',12)
     C(0,0,i,1.324,.059,rail,12)
     for(const s of both)B(s*1.30,0,i,.12,.31,.29,alloy)
    }
    start=end
   }
   for(const s of both)R([s*1.04,-.77,0],[s*1.04,-.77,length],.124,dark,6)
  })
 }
 tube([a.x-12,a.y,a.z+1],[b.x+12,b.y,b.z+1])
 const head=b.y+15,tail=end.y-end.length/2+1,z=end.z+6.11
 const foot=ground(b.x,head)
 B(b.x,head,(foot+z)/2,3.56,4.59,z-foot+2.84,'404447',.39)
 B(b.x,head,z+1.44,3.79,4.93,.31,enamel,.26)
 tube([b.x,head,z],[end.x,tail,z])
 for(let i=0;i<9;i++)B(b.x+1.87,head,foot+.4+i*.63,.27,1.32,.11,alloy)
}

// A view through the glazing can shade the back wall, the floor and
// several trays for a single pixel. Fill depth first from the current
// eye's opaque draw list. Reuse the exact leaf cut-outs, projection and
// vertex positions. No extra scene meshes or casts in the solar windows.
function cropDepth(frame,beds,near){
 const front=new T.MeshBasicMaterial({colorWrite:false})
 const both=new T.MeshBasicMaterial({colorWrite:false,side:T.DoubleSide})
 const leaves=both.clone()
 leaves.onBeforeCompile=canopyShader
 // The cutout depth pass is drawn directly, outside the scene traversal.
 frame.userData.depthPrograms=()=>[front,both,leaves].map(m=>new T.Mesh(near,m))
 frame.onBeforeRender=(renderer,scene,camera)=>{
  if(beds.geometry!==near||!camera.isPerspectiveCamera||scene.overrideMaterial)return
  // The tour's HDR pass is a top-level render. Skip any shadow,
  // reflection or diagnostic pass with a substitute scene.
  const list=renderer.renderLists.get(scene,0).opaque
  for(const {object:o,material:m,geometry:g,group} of list){
   if(!o.isMesh||o.isSkinnedMesh||o.isInstancedMesh||!o.layers.test(camera.layers)||
      !m.isMeshStandardMaterial||m.side===T.BackSide||m.polygonOffset||m.alphaTest||
      m.clippingPlanes?.length||m.displacementMap||!m.depthWrite||m.userData.optical||
      m.userData.soil||m.userData.hardware||(g.index&&o!==beds)||g.attributes.position.count<4096)continue
   o.modelViewMatrix.multiplyMatrices(camera.matrixWorldInverse,o.matrixWorld)
   const pass=o===beds?leaves:m.side===T.DoubleSide?both:front
   renderer.renderBufferDirect(camera,scene,g,pass,o,group)
  }
 }
}

export function growingHouses(plan,kit){
 const {domes}=plan,grid=glazing(),root=new T.Group()
 root.name='glasshouses'
 const each=fn=>domes.forEach(({x,y,z},i)=>group([x,y,z],0,()=>fn(i)))
 const frame=solarBox(kit.mesh(()=>{
  each(i=>{
   lattice(grid)
   covers(i?1:-1)
   vestibule(i,false)
  })
  connections(plan,kit.ground)
 },false))
 frame.name='pressure-rings'
 const skin=frame.material=new T.MeshStandardMaterial({vertexColors:true,roughness:.67})
 skin.defines.PLANE_RECEIVER=1
 if(kit.scans)profileEdges(frame.geometry,domes,false)
 kit.slabs?.push(skin)
 skin.onBeforeCompile=sh=>{
  solarShader(sh)
  structuralFinish(sh,kit.scans,skin.defines.SURFACE_SCANS)
  const centres=domes.map(p=>'vec3('+[p.x,p.y,p.z].map(x=>x.toFixed(3))+')')
  sh.fragmentShader=reflectedBeds+entranceSpill+'\n'+sh.fragmentShader.replace('#include <lights_fragment_maps>',`$&
   {
    vec3 pos=cameraPosition-vViewPosition*mat3(viewMatrix);
    vec3 local=pos-(pos.x>${(.5*(domes[0].x+domes[1].x)).toFixed(2)}?${centres[0]}:${centres[1]});
    vec3 face=geometryNormal*mat3(viewMatrix);
    irradiance+=capLight(local,face);
    // Only ribs touching the pressure envelope see the beds directly.
    float radius=length(local+vec3(0.,0.,${drop.toFixed(2)}));
    if(abs(radius-${r.toFixed(2)})<.22&&local.z>.32)
     irradiance+=fromBeds(local,face);
    // The aperture panel sits below the canopy, facing the steps.
    vec3 d=vec3(0.,${lintel.y},${lintel.z})-local;
    if(d.z>0.&&abs(d.x)<2.36&&d.y<.12&&d.y>-.65){
     float view=max(0.,dot(face,d))*d.z/pow(dot(d,d)+${(lintel.width*lintel.depth/Math.PI).toFixed(5)},2.);
     irradiance+=vec3(1.,.862,.65)*view*${(SENSOR*spec.outdoorCd*lintel.width*lintel.depth/136000).toFixed(6)};
    }
   }`)
 }
 // The interior deck sits 25 mm above grade. It receives the same
 // per-pixel direct and reflected light as the trays and their legs.
 const planting=distant=>kit.mesh(()=>each(i=>{
  crops(i,false,distant)
  C(0,0,-.11,13.68,.27,'594e3e',64)
 }),false)
 const beds=solarBox(planting(false))
 const near=beds.geometry,far=planting(true).geometry
 root.userData.visitGeometry=()=>[near,far]
 shapeLeaves(near)
 shapeLeaves(far)
 // The closed airlock sees no plants. Build their static light map
 // with the exterior programs, once for all qualities and both eyes.
 let field
 const distantBeds={value:false}
 // Both houses share one draw. Keep the detailed leaves when either
 // rim is near the viewer, with 2 m hysteresis for head movement.
 root.userData.update=(eye,time=0)=>{
  keeper.userData.inspect(time)
  const range=span+(beds.geometry===near?42:40)
  beds.geometry=domes.some(d=>(eye.x-d.x)**2+(eye.y-d.y)**2<=range*range)?near:far
  distantBeds.value=beds.geometry===far
  frame.renderOrder=distantBeds.value?0:-1
 }
 beds.name='cultivation'
 beds.material=new T.MeshStandardMaterial({vertexColors:true,roughness:.8,side:T.DoubleSide})
 beds.material.onBeforeCompile=sh=>growLight(sh,field??=cropField(near,domes),domes,distantBeds)
 beds.castShadow=beds.receiveShadow=true
 // The camera and the two solar windows see through the same gaps.
 beds.customDepthMaterial=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,side:T.DoubleSide})
 beds.customDepthMaterial.onBeforeCompile=canopyShader
 cropDepth(frame,beds,near)
 const lamps=kit.mesh(()=>each(i=>{crops(i,true);vestibule(i,true)}),false)
 const tint=lamps.geometry.attributes.color,readings=lampReadings()
 // Two rectangular faces (12 vertices) per strip, in lampLines order.
 let white=0
 for(let i=0;i<tint.count;i++){
  const factor=tint.getZ(i)<.99?spec.outdoorCd:readings[Math.floor(white++/12)%readings.length][0]
  tint.setXYZ(i,tint.getX(i)*factor,tint.getY(i)*factor,tint.getZ(i)*factor)
 }
 lamps.name='horticultural-lighting'
 lamps.castShadow=lamps.receiveShadow=false
 lamps.material=new T.MeshBasicMaterial({vertexColors:true,
  color:new T.Color(...spec.tint).multiplyScalar(SENSOR/136000)})
 const suit=suitModel({far:true,person:3})
 soilSuit(suit,.21)
 const keeper=inspectors(suit)(6)
 const {x,y}=domes[0]
 keeper.position.set(x+3.18,y-16.91,kit.ground(x+3.18,y-16.91))
 keeper.rotation.z=1.01
 root.add(frame,beds,lamps,glass(grid,plan,kit.ground),keeper)
 return root
}
