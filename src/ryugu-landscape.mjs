// Coordinates, collision surface and rock IDs are shared with the solver.
// Only the sampling density changes as the camera approaches a rock.
import * as T from 'three'
import {bodyVector,rockById,radius,height,normal,nearby} from './ryugu-world.mjs'
import {boulders,footprint} from './ryugu-boulders.mjs'
import {stones} from './ryugu-stones.mjs'
import {minerals} from './ryugu-minerals.mjs'
import {photoSoil} from './photo-soil.mjs'
import {STEP} from './ryugu-shape.mjs'
export {boulders,stones}

const {sin,cos,PI}=Math,rad=PI/180,V=(...a)=>new T.Vector3(...a)
export const unit=({lat,lon})=>V(cos(lat*rad)*cos(lon*rad),cos(lat*rad)*sin(lon*rad),sin(lat*rad))
export const groundPoint=p=>unit(p).multiplyScalar(radius(p.lat,p.lon)+height(p)+(p.z||0))
export const latLon=v=>({lat:Math.atan2(v.z,Math.hypot(v.x,v.y))/rad,lon:Math.atan2(v.y,v.x)/rad})
export const bodyFrame=t=>new T.Matrix3().fromArray([[1,0,0],[0,1,0],[0,0,1]].flatMap(v=>bodyVector(v,t)))
export function tangent(p,feet=false){
 const up=unit(p),east=V(-sin(p.lon*rad),cos(p.lon*rad),0),north=up.clone().cross(east)
 const q=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(east,north,up))
 if(feet){
  const n=normal(p)
  q.multiply(new T.Quaternion().setFromUnitVectors(V(0,0,1),V(n.east,n.north,n.up).normalize()))
 }
 return q
}

// For bilinear radii the mixed difference gives four times the error at
// the centre of a diagonal. Split twisted cells and abrupt radial changes
// further, even in the whole-body view. Adjacent cells share edge samples.
export function rubble(near=false,p={lat:0,lon:0},base=null){
 return terrain(near,p,base,false).next().value
}
function* terrain(near,p,base,patch){
 const w=360/STEP,h=180/STEP,cache=base?.userData.grid
 const levels=cache?cache.levels.slice():new Uint8Array(w*h)
 const twist=cache?.twist??new Float32Array(w*h),starts=cache?.starts??new Uint32Array(w*h+1)
 const lon=Math.round(p.lon),lat=Math.round(p.lat),extra=new Map()
 // The moving patch fits ten cells including the border. Its finest
 // sample is a cell centre at 1/64. A dense lookup avoids a Map probe
 // and allocation per sample during travel.
 const stride=10*64+1,local=patch?new Uint32Array(stride*stride):null
 const geometry=new T.BufferGeometry(),pos=[],idx=[],changes=[],detail=[]
 const offset=patch?0:base?.attributes.position.count??0
 function vertex(x,y){
  const a=x*STEP,b=y*STEP-90,r=radius(b,a),i=offset+pos.length/3
  const d=y===0||y===h?0:r*cos(b*rad)
  pos.push(d*cos(a*rad),d*sin(a*rad),r*sin(b*rad))
  if(patch){
   // Taper to the undisplaced border even where meridians converge.
   const dx=Math.abs((x-lon/STEP+w*1.5)%w-w/2),dy=Math.abs(y-(90+lat)/STEP)
   const fade=Math.min(1,Math.max(0,4-Math.max(dx,dy)))
   detail.push(y===0||y===h?0:fade*relief(pos[i*3],pos[i*3+1],pos[i*3+2]))
  }
  return i
 }
 if(!cache){
  vertex(0,0);vertex(0,h)
  for(let y=1;y<h;y++)for(let x=0;x<w;x++)vertex(x,y)
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
   const i=x+y*w,a=x*STEP,b=y*STEP-90
   const sw=radius(b,a),se=radius(b,a+STEP),nw=radius(b+STEP,a),ne=radius(b+STEP,a+STEP)
   const range=Math.max(sw,se,nw,ne)-Math.min(sw,se,nw,ne)
   twist[i]=Math.abs(sw+ne-nw-se)
   let n=1
   while(n<32&&(range>6*n||twist[i]>.6*n*n))n*=2
   levels[i]=n
  }
 }
 const west=(lon-2)/STEP,south=(lat+90-2)/STEP,east=(lon+2)/STEP,north=(lat+90+2)/STEP
 if(near)for(let y=Math.max(0,south);y<Math.min(h,north);y++)for(let x=west;x<east;x++){
  const i=y*w+(x+w)%w
  const inner=x>=west+2&&x<east-2&&y>=south+2&&y<north-2
  levels[i]=Math.max(inner?32:16,levels[i])
 }
 function point(x,y){
  if(y===0||y===h){
   if(!patch)return y===0?0:1
   x=(west-1+w)%w
  }
  if(x===w)x=0
  if(local){
   const i=64*((x-west+1+w)%w+(y-south+1)*stride)
   if(!local[i])local[i]=vertex(x,y)+1
   return local[i]-1
  }
  if(Number.isInteger(x)&&Number.isInteger(y))return 2+(y-1)*w+x
  const key=y*64*w+x
  let id=extra.get(key)??cache?.extra.get(key)
  if(id===undefined){id=vertex(x,y);extra.set(key,id)}
  return id
 }
 function edge(mid,x,y,dx,dy,n){
  let a=point(x,y)
  for(let i=1;i<=n;i++){
   const b=point(x+dx*i/n,y+dy*i/n)
   if(a!==b)idx.push(mid,a,b)
   a=b
  }
 }
 // A moving focus changes only the patch and its one-cell border.
 // Reuse the other triangles and all existing samples of the globe.
 const first=cache?Math.max(0,south-1):0,last=cache?Math.min(h,north+1):h
 for(let y=first;y<last;y++){
  if(patch&&y!==first&&y>=south+2&&y<=north-2)yield
  for(let x=0;x<w;x++){
   if(cache&&(x-west+1+w)%w>east-west+1)continue
   const i=y*w+x,n=levels[i],d=1/n
   if(cache)changes.push({from:starts[i],to:starts[i+1],start:idx.length})
   else starts[i]=idx.length
   const left=levels[x?i-1:i+w-1],right=levels[x+1<w?i+1:i-w+1]
   for(let a=0;a<n;a++)for(let b=0;b<n;b++){
    const u=x+a*d,v=y+b*d
    const l=a===0&&left>n?left/n:1,r=a===n-1&&right>n?right/n:1
    const s=b===0&&levels[i-w]>n?levels[i-w]/n:1,t=b===n-1&&levels[i+w]>n?levels[i+w]/n:1
    if(twist[i]>.12*n*n||l+r+s+t>4){
     const mid=point(u+d/2,v+d/2)
     edge(mid,u,v,d,0,s);edge(mid,u+d,v,0,d,r)
     edge(mid,u+d,v+d,-d,0,t);edge(mid,u,v+d,0,-d,l)
    }else{
     const sw=point(u,v),se=point(u+d,v),nw=point(u,v+d),ne=point(u+d,v+d)
     if(sw!==se)idx.push(sw,se,nw)
     if(ne!==nw)idx.push(nw,se,ne)
    }
   }
  }
 }
 if(patch)yield
 const positions=new Float32Array(3*offset+pos.length)
 if(offset)positions.set(base.attributes.position.array)
 positions.set(pos,3*offset)
 const color=new Float32Array(positions.length)
 for(let i=0;i<color.length;i+=3){color[i]=.046;color[i+1]=.045;color[i+2]=.044}
 geometry.setAttribute('position',new T.BufferAttribute(positions,3))
 geometry.setAttribute('color',new T.BufferAttribute(color,3))
 const offsets=new Float32Array(patch?detail:positions.length/3)
 if(near&&!patch)for(let i=offset;i<offsets.length;i++)offsets[i]=relief(positions[3*i],positions[3*i+1],positions[3*i+2])
 geometry.setAttribute('heightOffset',new T.BufferAttribute(offsets,1))
 if(patch){
  geometry.setIndex(idx)
  geometry.userData.changes=changes
  yield
  contactShade(positions,color,{lat,lon})
  yield
 }else if(cache){
  const raw=base.index.array,removed=changes.reduce((sum,c)=>sum+c.to-c.from,0)
  const indices=new Uint32Array(raw.length+idx.length-removed)
  let read=0,write=0
  for(let i=0;i<changes.length;i++){
   const {from,to,start}=changes[i]
   indices.set(raw.subarray(read,from),write)
   write+=from-read;read=to
   const end=changes[i+1]?.start??idx.length
   for(let j=start;j<end;j++)indices[write++]=idx[j]
  }
  indices.set(raw.subarray(read),write)
  geometry.setIndex(new T.BufferAttribute(indices,1))
 }else{
  starts[w*h]=idx.length
  if(!near)geometry.userData.grid={levels,twist,starts,extra}
  geometry.setIndex(new T.Uint32BufferAttribute(idx,1))
 }
 geometry.computeVertexNormals()
 return geometry
}

// Only the narrow strip outside the fractured outline is darkened.
// Work on candidates in a spherical shell before resolving the exact rim.
function contactShade(pos,color,origin){
 for(const rock of nearby(origin,19)){
  const [x,y,z]=rock.u,edge=footprint(rock),limit=(rock.a+.45)**2
  for(let i=0;i<pos.length;i+=3){
   const X=pos[i],Y=pos[i+1],Z=pos[i+2]
   const d=X*x+Y*y+Z*z
   const r=(X-x*d)**2+(Y-y*d)**2+(Z-z*d)**2
   if(r>limit)continue
   const gap=Math.sqrt(r)-edge(X,Y,Z)
   if(gap>.39)continue
   const k=.49+.51*Math.max(0,gap)/.39
   color[i]*=k;color[i+1]*=k;color[i+2]*=k
  }
 }
}

// Triangulation and terrain picking use the measured radii. The extra
// optical displacement is limited to 12 mm, with no simulation contacts.
export function relief(x,y,z){
 const u=x*5.13+y*6.78-z*3.17,v=y*5.82+z*7.81-x*3.55
 return .006*sin(2*u+v)+.004*cos(3*v-u)+.002*sin(x*43.1-y*21.9+z*33.2)
}

// Keep the globe resident. Skip the runs of triangles replaced by the
// finer patch, including the stitched one-cell border. The raycaster and
// the colour and shadow passes all honour the same material groups.
function exchange(base,patch){
 base.clearGroups()
 let start=0
 for(const {from,to} of patch?.userData.changes??[]){
  if(start<from)base.addGroup(start,from-start,0)
  start=to
 }
 if(start<base.index.count)base.addGroup(start,base.index.count-start,0)
}

// The terrain is indexed in latitude strips. Reject stretches outside
// the pointer ray before testing individual triangles against the mesh.
function pickTerrain(pointer,hits){
 const g=this.geometry,points=g.attributes.position,idx=g.index.array
 if(!g.userData.spans){
  const spans=g.userData.spans=[],p=V()
  for(let i=0;i<idx.length;){
   const start=i,end=Math.min(i+3*128,idx.length),box=new T.Box3()
   while(i<end)box.expandByPoint(p.fromBufferAttribute(points,idx[i++]))
   spans.push({start,count:end-start,box})
  }
 }
 const ray=pointer.ray.clone().applyMatrix4(this.matrixWorld.clone().invert())
 try{
  for(const {start,count,box} of g.userData.spans)if(ray.intersectsBox(box)){
   g.setDrawRange(start,count)
   T.Mesh.prototype.raycast.call(this,pointer,hits)
  }
 }finally{
  g.setDrawRange(0,Infinity)
 }
}

export function landscape(scene){
 const object=new T.Group(),mat=minerals(),{shared}=mat
 const soilSettings=photoSoil([mat.bed.m,mat.block.m,mat.loose.m],true)
 function prepare(mesh,{m,depth}){
  mesh.material=m
  mesh.customDepthMaterial=depth
  mesh.castShadow=mesh.receiveShadow=true
  object.add(mesh)
  return mesh
 }
 const ground=prepare(new T.Mesh(rubble(),null),mat.bed)
 const far=boulders(),blocks=prepare(new T.Mesh(far,null),mat.block)
 ground.material=[mat.bed.m]
 exchange(ground.geometry,null)
 ground.raycast=pickTerrain
 scene.add(object)
 let key='',patch,loose=[],previous,pending
 const centre=shared.focusPoint.value
 // During continuous travel, build a complete replacement under the
 // overlapping patch over several frames. Never expose a partial mesh.
 function* replacement(focus){
  const next=yield* terrain(true,focus,ground.geometry,true)
  yield
  return {next,rocks:boulders(focus)}
 }
 function refresh(focus,travel=false){
  const tag=focus?[Math.round(focus.lon),Math.round(focus.lat)].join():''
  if(focus)centre.copy(unit(focus)).multiplyScalar(radius(focus.lat,focus.lon))
  if(pending?.tag!==tag)pending=null
  if(tag!==key){
   let next=null,rocks=far
   if(focus){
    // Anchor the sampling level to the cell, independent of the side
    // from which the camera or rover first entered it.
    pending??={tag,build:replacement({lon:Math.round(focus.lon),lat:Math.round(focus.lat)})}
    const moving=travel&&previous&&centre.distanceToSquared(previous)<9
    let step=pending.build.next()
    if(moving&&!step.done){
     updateStones(focus)
     return
    }
    while(!step.done)step=pending.build.next()
    next=step.value.next
    rocks=step.value.rocks
    pending=null
   }
   key=tag
   exchange(ground.geometry,next)
   if(patch){
    patch.geometry.dispose()
    patch.removeFromParent()
    patch=null
   }
   if(next){
    patch=prepare(new T.Mesh(next,null),mat.bed)
    patch.raycast=pickTerrain
   }
   if(blocks.geometry!==far)blocks.geometry.dispose()
   blocks.geometry=rocks
  }
  updateStones(focus)
 }
 function updateStones(focus){
  if(!focus&&!previous||focus&&previous&&centre.distanceToSquared(previous)<4)return
  for(const mesh of loose){mesh.removeFromParent();mesh.dispose()}
  previous=focus?centre.clone():null
  loose=focus?stones(focus,relief):[]
  for(const mesh of loose){
   prepare(mesh,mat.loose)
   // No collision, picking or occlusion of the control target.
   mesh.raycast=()=>{}
  }
 }
 function hit(ray,robot){
  const hits=ray.intersectObject(object)
  if(robot){
   const parts=[]
   robot.traverseVisible(o=>{if(o.isMesh)parts.push(o)})
   const first=ray.intersectObjects(parts,false)[0]
   if(first&&(!hits.length||first.distance<hits[0].distance))return {kind:'robot',...latLon(robot.position)}
  }
  const a=hits[0]
  if(!a)return null
  const id=a.object.geometry.userData.rocks?.[a.face.a]
  return id?{kind:'rock',...rockById(id)}:{kind:'ground',...latLon(a.point)}
 }
 // The irregular outline is inset from the physical paraboloid. Aim
 // the drawn jaws at the actual face, without changing grip eligibility.
 let gripKey,contact
 function gripPoint(s){
  const rock=rockById(s.rock)
  if(!rock)return null
  const tag=[key,s.lat,s.lon,s.z,s.rock].join()
  if(tag===gripKey)return contact
  gripKey=tag
  const from=groundPoint(s).addScaledVector(unit(s),.328)
  const aim=unit(rock).multiplyScalar(rock.r+.2*rock.a)
  const ray=new T.Raycaster(from,aim.sub(from).normalize())
  blocks.updateWorldMatrix(true,false)
  const hit=ray.intersectObject(blocks).find(h=>blocks.geometry.userData.rocks[h.face.a]===rock.id)
  contact=hit?{point:hit.point,normal:hit.face.normal}:null
  return contact
 }
 function detail(hover,s,graphics){
  soilSettings(graphics)
  mat.relief(graphics)
  shared.hoverId.value=hover?.kind==='rock'?hover.id:-1
  const pit=shared.cut.value
  if(s&&s.z<1)shared.foot.value.copy(groundPoint(s))
  else shared.foot.value.set(0,0,0)
  pit.w=0
  let nearest=Infinity
  if(s)for(const [key,p] of Object.entries(s.pitPoints||{})){
   const v=groundPoint(p),dist=v.distanceToSquared(groundPoint(s))
   if(dist<nearest){
    nearest=dist
    pit.set(v.x,v.y,v.z,Math.min(1,s.pits[key]/20))
   }
  }
 }
 return {object,refresh,hit,detail,gripPoint,sunDisc:mat.sunDisc}
}
