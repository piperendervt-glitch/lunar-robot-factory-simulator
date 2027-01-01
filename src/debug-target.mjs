import * as T from 'three'
import {ground} from './terrain.mjs'
import {rubbleBands,rockRadius} from './gravel.mjs'
import {geometry,withDetail} from './mesh.mjs'
import {panelMember as drawMember} from './erection-view.mjs'
import {openTrench} from './underground-view.mjs'
import {SERVICE,tileCentre} from './services.mjs'

const unknown='不明'
// One lookup table for the object title and the first place to look.
export const targets={
 rover:['ローバー','Rover','rover-view'],builder:['組立ロボット','Builder','view'],
 lander:['着陸船','Lander','assemblies'],base:['基地の着陸船','Base lander','assemblies'],
 equipment:['機械','Machine','view'],cell:['給電セル','Cell','view'],
 debris:['落下部品','Loose part','view'],habitat:['居住区','Habitat','habitat-hardware'],
 building:['建物','Building','town-hardware'],line:['輸送路','Transport line','line-view'],
 port:['発着場','Spaceport','port-view'],driver:['マスドライバー','Mass driver','driver-view'],
 fission:['原子炉','Reactor','reactor-view'],cable:['ケーブル','Cable','view'],
 suit:['宇宙服','Spacesuit','suit-model'],wrist:['宇宙服の腕','Suit arm','helmet'],
 site:['採掘地点','Dig site','view'],ground:['月面','Ground','view'],rock:['岩','Rock','gravel'],
 tower:['タワー','Tower','winter-view'],
 park:['太陽光発電所','Solar park','park-view'],
 heavy:['重機','Heavy machine','heavy-view'],
 earth:['地球','Earth','planets'],sun:['太陽','Sun','view'],sky:['空','Sky','star-view']
}
const machine={sieve:['ふるい','Sieve'],furnace:['焼結炉','Furnace'],rails:['レール','Rails'],
 radiator:['放熱板','Radiator'],radio:['アンテナ','Antenna'],science:['分光カメラ','Spectral camera']}

// Gravel has no separate triangles. Evaluate the same lattice and sharp
// footprint as surveyDetail on the picked ground, with GLSL float precision.
const F=Math.fround,fract=x=>x-Math.floor(x)
function seed(x,y){
 const a=fract(F(x*F(.1031))),b=fract(F(y*F(.1030))),c=fract(F(x*F(.0973)))
 const plus=v=>F(v+F(33.33))
 const d=F(F(F(a*plus(b))+F(b*plus(c)))+F(c*plus(a)))
 return fract(F(F(F(a+d)+F(b+d))*F(c+d)))
}
export function rockAt(x,y){
 let i=0
 ;[x,y]=[.8*x+.6*y,-.6*x+.8*y]
 for(const {pitch,fill} of rubbleBands){
  const u=x/pitch,v=y/pitch,a=Math.floor(u),b=Math.floor(v)
  if(seed(a+53,b+53)>=1-fill){
   const k=rockRadius(1,seed(a,b)),j=seed(a+17,b+17)-.5
   const dx=Math.abs(fract(u)-.5-(1-2*k)*j)/k
   const dy=Math.abs(fract(v)-.5-(1-2*k)*(seed(a-9,b-9)-.5))*(1+.8*Math.abs(j))/k
   if(Math.max(dx,dy,.69*(dx+dy))<1)return 'grainPatch '+pitch+' m ['+a+', '+b+']'
  }
  ;[x,y]=[.8*x+.6*y+3+i,-.6*x+.8*y+3+i]
  i++
 }
}
// A town mesh batches multiple members. Recover triangle ranges on demand
// using its actual draw order and detail, never a nearest-building guess.
const plots=new WeakMap(),ranges=new WeakMap()
export function debugPlot(root,members,near,detailed=near,skin=-1){
 plots.set(root,{members,near,detailed,skin})
}
function townHit(plot,object,index){
 const {members,near,detailed,skin}=plot
 if(!Array.isArray(members))return {kind:'habitat',id:members.id,part:members.kind}
 let ends=ranges.get(object.geometry)
 if(!ends){
  let end=0
  ends=members.map(p=>{
   const run=()=>geometry(()=>drawMember(p,near,object.material.transparent,false,skin))
   return end+=(detailed?withDetail(run):run()).length/18
  })
  ranges.set(object.geometry,ends)
 }
 const p=members[ends.findIndex(end=>index<end)]
 return {kind:'building',id:p?.id,part:p?.kind}
}
export function identify({object,faceIndex,point},w){
 let ref,part
 for(let o=object;o;o=o.parent){
  const data=o.userData
  part||=data.part||o.name||data.kind||o.material?.name
  if(!part&&o.parent?.parts)for(const [key,value] of Object.entries(o.parent.parts)){
   if(value===o)part=key
   if(Array.isArray(value)&&value.includes(o))part=key+'['+value.indexOf(o)+']'
  }
  if(data.selection){ref=data.selection;break}
  if(data.debugArm){ref={kind:'wrist',id:w.crew.eva.person};break}
  if(o.name==='EVA'){
   ref={kind:'suit',id:w.crew.eva.person}
   part=object.material?.transparent?'glass':data.links?.find(r=>faceIndex*3>=r.first&&faceIndex*3<r.end)?.name
   break
  }
  if(plots.has(o)){ref=townHit(plots.get(o),object,faceIndex);break}
  if(o.material?.userData.soil){
   for(let i=0;i<w.port?.tiles;i++){
    const p=tileCentre(w.port,i)
    if(Math.max(Math.abs(p.x-point.x),Math.abs(p.y-point.y))<=SERVICE.tile/2){
     ref={kind:'port',id:'port',part:'tile '+i}
     break
    }
   }
   if(ref)break
   const chip=rockAt(point.x,point.y)
   ref=chip?{kind:'rock',part:chip}:{kind:'ground'}
   break
  }
 }
 const kind=ref?.kind||unknown,id=ref?.id??unknown
 const [ja,en,source]=targets[kind]||[unknown,'Unknown']
 const suffix=Number.isInteger(id)?' '+(id+Number(['rover','builder','lander'].includes(kind))):''
 const machineName=kind==='equipment'&&machine[id]
 return {kind,id,part:String(part||ref?.part||(kind==='equipment'?id:unknown)),
  name:{ja:(machineName?.[0]||ja)+suffix,en:(machineName?.[1]||en)+suffix},
  source:source?'src/'+source+'.mjs':unknown}
}

const temp=new T.Vector3(),sphere=new T.Sphere(),inv=new T.Matrix4(),local=new T.Ray()
// Dynamic arms can change shape on the same geometry. Store the preview
// bounds outside Three so that returning to play never reuses a stale box.
const bounds=new WeakMap(),chunk=3*128
function boxes(g){
 const p=g.attributes.position
 let cache=bounds.get(p)
 if(cache?.version===p.version)return cache
 cache={version:p.version,box:new T.Box3().setFromBufferAttribute(p)}
 bounds.set(p,cache)
 return cache
}
// Eliminate empty space inside the large combined meshes (for instance
// between the two legs of a gantry). Keep original triangle order.
const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3(),span=new T.Box3()
function previewMesh(o,cache,ray,limit,near=.015,normal){
 const g=o.geometry,p=g.attributes.position,{start,count}=g.drawRange
 if(!cache.blocks){
  cache.blocks=[]
  for(let i=0;i<p.count;i+=chunk){
   const box=new T.Box3()
   for(let k=i;k<Math.min(p.count,i+chunk);k++)box.expandByPoint(a.fromBufferAttribute(p,k))
   cache.blocks.push(box)
  }
 }
 for(let k=0;k<cache.blocks.length;k++){
  if(normal&&!span.intersectsBox(cache.blocks[k])||!local.intersectsBox(cache.blocks[k]))continue
  const end=Math.min(p.count,start+count,(k+1)*chunk)
  for(let i=Math.max(start,k*chunk);i+2<end;i+=3){
   a.fromBufferAttribute(p,i);b.fromBufferAttribute(p,i+1);c.fromBufferAttribute(p,i+2)
   const side=o.material.side
   const hit=side===T.BackSide?local.intersectTriangle(c,b,a,true,temp):local.intersectTriangle(a,b,c,side!==T.DoubleSide,temp)
   if(!hit)continue
   hit.applyMatrix4(o.matrixWorld)
   if(o.material.clippingPlanes?.some(plane=>plane.distanceToPoint(hit)<0))continue
   const d=hit.distanceTo(ray.origin)
   if(d>=near&&d<limit){
    limit=d
    if(normal)T.Triangle.getNormal(a,b,c,normal)
   }
  }
 }
 return limit
}
// A single bounded segment of the developer's arc. Use the same triangle
// blocks as the tag pointers, retaining the normal for the landing ring.
const segment=new T.Raycaster(),hits=[],face=new T.Vector3(),basis=new T.Matrix3()
export function segmentHit(o,ray,near,far){
 const g=o.geometry,matrix=o.matrixWorld
 let distance
 if(!g.index){
  local.copy(ray).applyMatrix4(inv.copy(matrix).invert())
  const cache=boxes(g)
  span.makeEmpty().expandByPoint(local.origin).expandByPoint(ray.at(far,temp).applyMatrix4(inv))
  if(!span.intersectsBox(cache.box)||!local.intersectsBox(cache.box))return
  distance=previewMesh(o,cache,ray,far,near,face)
  if(distance>=far)return
 }else{
  segment.ray.copy(ray);segment.near=near;segment.far=far
  hits.length=0
  o.raycast(segment,hits)
  const first=hits.sort((a,b)=>a.distance-b.distance).find(h=>
   !o.material.clippingPlanes?.some(p=>p.distanceToPoint(h.point)<0))
  hits.length=0
  if(!first)return
  distance=first.distance
  face.copy(first.face.normal)
 }
 const normal=face.clone().applyNormalMatrix(basis.getNormalMatrix(matrix))
 if(normal.dot(ray.direction)>0)normal.negate()
 return {object:o,point:ray.at(distance,new T.Vector3()),normal,distance}
}
// The preview uses the height field. On a click use the displayed terrain
// triangles, including deformations. A headset never scans them on idle rays.
function surface(ray,w){
 const p=temp
 for(let d=.03;d<800;d+=Math.max(.1,d*.035)){
  ray.at(d,p)
  if(p.z<=ground(p.x,p.y,w)){
   let lo=Math.max(0,d-Math.max(.1,d*.035)),hi=d
   for(let i=0;i<9;i++){
    const m=(lo+hi)/2
    ray.at(m,p)
    if(p.z>ground(p.x,p.y,w))lo=m
    else hi=m
   }
   return hi
  }
  if(p.z>100&&ray.direction.z>0)break
 }
 return Infinity
}
export function pickTarget(scene,w,ray,exact=false){
 const cast=new T.Raycaster(ray.origin,ray.direction,.015,13000)
 const trench=openTrench(w.lineWork)
 const hits=[]
 let preview=exact?Infinity:surface(ray,w)
 scene.traverseVisible(o=>{
  const m=o.material,g=o.geometry
  if(!o.isMesh||!m?.visible||!g.attributes.position?.count||m.opacity===0||o.userData.debugGuide||
   m.isShaderMaterial||m.colorWrite===false||!g.drawRange.count)return
  const soil=m.userData.soil
  if(soil&&!exact)return
  if(!soil&&!o.isInstancedMesh){
   if(!g.boundingSphere)g.computeBoundingSphere()
   sphere.copy(g.boundingSphere).applyMatrix4(o.matrixWorld)
   if(!ray.intersectsSphere(sphere)||sphere.center.distanceTo(ray.origin)-sphere.radius>preview)return
   local.copy(ray).applyMatrix4(inv.copy(o.matrixWorld).invert())
   const cache=boxes(g)
   if(!local.intersectsBox(cache.box))return
   if(!exact&&!g.index&&g.attributes.position.count>12000){
    preview=previewMesh(o,cache,ray,preview)
    return
   }
  }
  o.raycast(cast,hits)
 })
 const hit=hits.sort((a,b)=>a.distance-b.distance).find(({object,point})=>{
  const m=object.material
  if(m.userData.soil&&trench&&Math.abs(point.x-trench.x)<.995&&Math.abs(point.y-trench.y)<.995)return false
  return !m.clippingPlanes?.some(p=>p.distanceToPoint(point)<0)
 })
 if(!exact)return Math.min(preview,hit?.distance??Infinity)
 if(!hit)return null
 const matrix=hit.object.matrixWorld.clone()
 if(hit.instanceId!=null){
  hit.object.getMatrixAt(hit.instanceId,inv)
  matrix.multiply(inv)
 }
 const normal=hit.face.normal.clone().applyNormalMatrix(new T.Matrix3().getNormalMatrix(matrix))
 if(normal.dot(ray.direction)>0)normal.negate()
 return {position:hit.point.toArray(),normal:normal.toArray(),distance:hit.distance,target:identify(hit,w)}
}

// Nothing solid on the line: the wearer means the sky. The flag stands a short
// way along the line, so that it is seen in the direction they pointed.
export function pickSky({origin,direction},w,distance=40){
 const {earthDir,x,y,z}=w.sun
 const near=v=>v[0]*direction.x+v[1]*direction.y+v[2]*direction.z>Math.cos(3*Math.PI/180)
 const kind=near(earthDir)?'earth':near([x,y,z])?'sun':'sky',[ja,en,source]=targets[kind]
 return {position:origin.clone().addScaledVector(direction,distance).toArray(),normal:direction.clone().negate().toArray(),distance,
  target:{kind,id:unknown,part:unknown,name:{ja,en},source:'src/'+source+'.mjs'}}
}

export function makeTag(hit,id,{camera,w,start,quality}){
 const now=new Date().toISOString(),s=Math.floor(w.t)
 const clock=[Math.floor(s/3600)%24,Math.floor(s/60)%60,s%60].map(t=>String(t).padStart(2,'0')).join(':')
 return {id,uid:crypto.randomUUID(),created:now,updated:now,text:'',category:'appearance',priority:'normal',
  status:'open',note:'',...hit,camera,time:{day:Math.floor(s/86400),clock,seconds:w.t},start,
  quality:structuredClone(quality),version:typeof __GAME_VERSION__==='string'?__GAME_VERSION__:'source',
  build:typeof __BUILD_STAMP__==='string'?__BUILD_STAMP__:'source'}
}
