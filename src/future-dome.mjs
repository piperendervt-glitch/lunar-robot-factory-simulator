// The low, glazed growing houses. Coordinates originate at the centre
// of the crop floor, with the spring ring at z=0. The opaque farms on
// the upper bench retain their full shielding.
import * as T from 'three'
import {box as B,cyl as C,rod as R,along,lathe,group,sheet} from './mesh.mjs'
import {SENSOR} from './exposure.mjs'
import {solarShader} from './shadows.mjs'
import {solarBox} from './future-batches.mjs'
import {suitModel,soilSuit} from './suit-model.mjs'
import {domeSpec as spec} from './future-dome-spec.mjs'
import {glazing} from './future-glazing.mjs'
import {glass} from './future-glass.mjs'
import {lintel,reflectedBeds,entranceSpill} from './future-spill.mjs'
import {structuralFinish,profileEdges} from './future-cladding.mjs'
import {crops,shapeLeaves,canopyShader} from './future-crops.mjs'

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
 C(0,0,-.16,13.68,.26,'594e3e',64)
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
 B(0,-14.06,.99,4.34,4.29,2.81,alloy,.44)
 B(0,-14.06,2.36,4.82,4.83,.24,rail,.32)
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
  R(p,q,spec.tubeRadius,alloy,12)
  const length=hypot(...q.map((x,i)=>x-p[i]))
  along(p,q,()=>{
   for(let i=.15;i<length;i+=2.28)C(0,0,i,1.31,.19,rail,12)
   for(const s of both)R([s*1.04,-.77,0],[s*1.04,-.77,length],.124,dark,6)
  })
 }
 tube([a.x-12,a.y,a.z+1],[b.x+12,b.y,b.z+1])
 const head=b.y+15,tail=end.y-end.length/2+1,z=end.z+6.11
 const foot=ground(b.x,head)
 B(b.x,head,(foot+z)/2,3.56,4.59,z-foot+2.84,rail,.39)
 B(b.x,head,z+1.44,3.79,4.93,.31,enamel,.26)
 tube([b.x,head,z],[end.x,tail,z])
 for(let i=0;i<9;i++)B(b.x+1.87,head,foot+.4+i*.63,.27,1.32,.11,alloy)
}

function growLight(sh){
 canopyShader(sh)
 solarShader(sh)
 // Two strips equidistant about the centre of a bed. The inclined
 // rays carry half the horizontal illuminance each, hence the division
 // by their vertical cosine before projecting onto an individual leaf.
 sh.fragmentShader=sh.fragmentShader
  .replace('if(receiveShadow)directLight.color*=solarVisibility();',
    '$&\ndirectLight.color*='+spec.glassTransmission+';')
  .replace('#include <lights_fragment_maps>',`$&
   vec3 nBed=geometryNormal*mat3(viewMatrix);
   // Sample along the strip too. A thin leaf transmits 55% as much
   // light as its lit side reflects. Trays and supports are opaque.
   vec4 rays=nBed.z+vec4(.6,.6,-.6,-.6)*nBed.y+vec4(.65,-.65,.65,-.65)*nBed.x;
   vec4 litSide=max(rays,0.)+step(.25,leaflet.z)*.55*max(-rays,0.);
   float rowCos=.25*dot(litSide,cropAccess.xxyy);
   irradiance+=vec3(${spec.tint.map(x=>x.toFixed(3)).join(',')})*rowCos*${(SENSOR*spec.bedLux/136000).toFixed(5)};`)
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
 if(kit.scans)profileEdges(frame.geometry,domes)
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
 const beds=kit.mesh(()=>each(i=>crops(i,false)),false)
 shapeLeaves(beds.geometry)
 const near=beds.geometry,far=kit.mesh(()=>each(i=>crops(i,false,true)),false).geometry
 shapeLeaves(far)
 // Both houses share one draw. Keep the detailed leaves when either
 // rim is near the viewer, with 2 m hysteresis for head movement.
 root.userData.update=eye=>{
  const range=span+(beds.geometry===near?42:40)
  beds.geometry=domes.some(d=>(eye.x-d.x)**2+(eye.y-d.y)**2<=range*range)?near:far
 }
 beds.name='cultivation'
 beds.material=new T.MeshStandardMaterial({vertexColors:true,roughness:.8,side:T.DoubleSide})
 beds.material.onBeforeCompile=growLight
 beds.castShadow=false
 const lamps=kit.mesh(()=>each(i=>{crops(i,true);vestibule(i,true)}),false)
 const tint=lamps.geometry.attributes.color
 for(let i=0;i<tint.count;i++)if(tint.getZ(i)<.99){
  const factor=spec.outdoorCd/spec.lampCd
  tint.setXYZ(i,tint.getX(i)*factor,tint.getY(i)*factor,tint.getZ(i)*factor)
 }
 lamps.name='horticultural-lighting'
 lamps.castShadow=lamps.receiveShadow=false
 lamps.material=new T.MeshBasicMaterial({vertexColors:true,
  color:new T.Color(...spec.tint).multiplyScalar(SENSOR*spec.lampCd/136000)})
 const keeper=suitModel({far:true,person:3})
 soilSuit(keeper,.21)
 const {x,y}=domes[0]
 keeper.position.set(x+3.18,y-16.91,kit.ground(x+3.18,y-16.91))
 keeper.rotation.z=1.01
 root.add(frame,beds,lamps,glass(grid,plan,kit.ground),keeper)
 return root
}
