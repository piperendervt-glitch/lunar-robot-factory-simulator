// The vehicle inventory includes the material in the tool. Partition that
// same load for display. There is no second pile added to the height map.
import * as T from 'three'
import {vehicle} from './rover.mjs'
import {SOIL} from './physics.mjs'
import {solarShader} from './shadows.mjs'

const width=.56,base=.08,charge=5
export function scoopLoad(r){
 const {cutDepth,load}=r,m=vehicle(r)
 const available=cutDepth>0&&m.width?Math.max(0,Math.min(load,m.cap-load)):0
 const kgPerMetre=(m.width-.04)*base*SOIL.rho/2
 const height=Math.min(available/kgPerMetre,1.6*(cutDepth||0))
 const lip=Math.min(available,height*kgPerMetre),pipe=Math.min(charge,available-lip)
 return {height,lip,pipe,bed:load-lip-pipe,phase:(load%charge)/charge}
}

// A moving triangular ridge confined to the width of the scoop, with its
// underside seated on the steel lip. Complete harmonics keep the mean
// height (and the integral of the piecewise linear surface) unchanged.
const rows=24
export function scoopRidge(){
 const g=new T.BufferGeometry(),faces=[],uv=[],points=[]
 for(let i=0;i<=rows;i++){
  const y=width*(i/rows-.5),a=i*3
  points.push(.065,y,-.105,.145,y,-.105,.12,y,-.105)
  uv.push(.065,y,.145,y,.12,y+.04)
  if(i)for(let j=0;j<3;j++){
   const b=a+j,c=a+(j+1)%3
   faces.push(b-3,b,c,c,c-3,b-3)
  }
 }
 const end=3*rows
 faces.push(0,1,2,end,end+2,end+1)
 g.setIndex(faces)
 g.setAttribute('position',new T.Float32BufferAttribute(points,3))
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 return g
}
export function formRidge(g,{height,phase}){
 const p=g.attributes.position
 for(let i=0;i<=rows;i++){
  const a=2*Math.PI*i/rows,turn=2*Math.PI*phase
  const wave=.10*Math.sin(3*a+turn)+.04*Math.sin(7*a+turn)
  p.setZ(3*i+2,-.105+height*(1-.18*Math.cos(a)+wave))
 }
 p.needsUpdate=true
 g.computeVertexNormals()
 g.computeBoundingSphere()
}

// A sight section through the casing shows the flights and entrained soil.
// UV.v increases upstream in both segments. A stationary load, paused world
// or replayed frame has exactly the same screw position.
export function scoopView(rover,intake,bearing,looseSoil){
 const mount=(parent,geometry,material)=>{
  const m=new T.Mesh(geometry,material)
  m.castShadow=m.receiveShadow=true
  parent.add(m)
  return m
 }
 const fill={value:new T.Vector2()}
 const casing=new T.MeshStandardMaterial({roughness:.68})
 casing.onBeforeCompile=sh=>{
  sh.uniforms.uAuger=fill
  sh.vertexShader='varying vec2 screwUV;\n'+sh.vertexShader.replace('#include <uv_vertex>','$&\nscrewUV=uv;')
  sh.fragmentShader='uniform vec2 uAuger;varying vec2 screwUV;\n'+sh.fragmentShader.replace('#include <map_fragment>',`
   float band=fract(screwUV.y+uAuger.y+screwUV.x);
   float rib=1.-smoothstep(.07,.14,abs(band-.5));
   float rail=1.-smoothstep(.055,.09,abs(fract(4.*screwUV.x)-.5));
   vec3 grains=mix(vec3(.028,.034,.045),vec3(.26,.17,.10),uAuger.x);
   vec3 blade=mix(vec3(.34,.37,.4),vec3(.98,.83,.49),uAuger.x);
   diffuseColor.rgb=mix(mix(grains,blade,rib),vec3(.19,.22,.27),rail);`)
  solarShader(sh)
 }
 const tube=new T.CylinderGeometry(.045,.052,1,16)
 tube.rotateX(Math.PI/2).translate(0,0,.5)
 const path=new T.CatmullRomCurve3([[.084,-.212,.721],[.134,-.318,.678],bearing].map(p=>new T.Vector3(...p)))
 const elbow=new T.TubeGeometry(path,14,.048,16,false)
 for(const g of [tube,elbow]){
  const {uv}=g.attributes
  for(let i=0;i<uv.count;i++){
   const x=uv.getX(i),y=uv.getY(i)
   if(g===tube)uv.setXY(i,x,3*y)
   else uv.setXY(i,y,2*x)
  }
 }
 mount(intake,tube,casing)
 const bend=mount(rover,elbow,casing)
 // The existing roller at the tray rim is 35 mm in radius. While
 // feeding, a thin layer of grains rides over it towards the bed.
 const coat=new T.CylinderGeometry(.038,.038,.12,16,1,true)
 const uv=coat.attributes.uv
 for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getY(i)/4,2*uv.getX(i))
 const roller=mount(rover,coat,casing)
 roller.position.set(.077,-.19,.726)
 const soil=looseSoil.clone()
 soil.color.setRGB(.52,.44,.365)
 soil.flatShading=true
 soil.onBeforeCompile=looseSoil.onBeforeCompile
 const ridge=mount(rover,scoopRidge(),soil)
 function update(r,scoop){
  const m=vehicle(r)
  bend.visible=!!m.width
  ridge.scale.y=(m.width-.04)/width
  const part=scoopLoad(r)
  fill.value.set(part.pipe/charge,part.lip>0?part.phase:0)
  roller.visible=part.pipe>0
  ridge.visible=part.lip>0
  if(ridge.visible){
   ridge.position.set(...scoop)
   formRidge(ridge.geometry,part)
  }
  return part.bed
 }
 return {ridge,update}
}
