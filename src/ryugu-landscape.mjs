// Coordinates, collision surface and rock IDs are shared with the solver.
// Only the sampling density changes as the camera approaches a rock.
import * as T from 'three'
import {WORLD,bodyVector,rocks,rockById,nearby,radius,height,normal} from './ryugu-world.mjs'
import {STEP} from './ryugu-shape.mjs'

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
 const w=360/STEP,h=180/STEP,cache=base?.userData.grid
 const levels=cache?cache.levels.slice():new Uint8Array(w*h)
 const twist=cache?.twist??new Float32Array(w*h),starts=cache?.starts??new Uint32Array(w*h+1)
 const lon=Math.round(p.lon),lat=Math.round(p.lat),extra=new Map()
 const geometry=new T.BufferGeometry(),pos=[],idx=[],changes=[]
 const offset=base?.attributes.position.count??0
 function vertex(x,y){
  const a=x*STEP,b=y*STEP-90,r=radius(b,a),i=offset+pos.length/3
  const d=y===0||y===h?0:r*cos(b*rad)
  pos.push(d*cos(a*rad),d*sin(a*rad),r*sin(b*rad))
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
  levels[i]=Math.max(16,levels[i])
 }
 function point(x,y){
  if(y===0||y===h)return y===0?0:1
  if(x===w)x=0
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
 for(let y=first;y<last;y++)for(let x=0;x<w;x++){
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
 const positions=new Float32Array(3*offset+pos.length)
 if(cache)positions.set(base.attributes.position.array)
 positions.set(pos,3*offset)
 const color=new Float32Array(positions.length)
 for(let i=0;i<color.length;i+=3){color[i]=.046;color[i+1]=.045;color[i+2]=.044}
 geometry.setAttribute('position',new T.BufferAttribute(positions,3))
 geometry.setAttribute('color',new T.BufferAttribute(color,3))
 geometry.setAttribute('blockId',new T.BufferAttribute(new Float32Array(positions.length/3),1))
 if(cache){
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

// At radius d from the centre, the cap is a-d²/a above the envelope.
// Render the exact footprint and embed its final edge a few centimetres
// to seal minor differences between curved and triangulated surfaces.
export function boulders(focus){
 const positions=[],colours=[],indices=[],ids=[]
 const list=focus?nearby(focus,160):rocks()
 for(const rock of list){
  if(!focus&&rock.diameter<5)break
  const close=focus&&rock.gap<18,mid=focus&&rock.gap<64
  const slices=close?18:mid?9:6,rings=close?6:mid?4:3
  const tilt=tangent(rock),u=V(...rock.u)
  const base=positions.length/3
  const add=(v,k)=>{
   positions.push(v.x,v.y,v.z);colours.push(.048*k,.047*k,.046*k)
   ids.push(rock.id)
  }
  const shade=.88+.22*sin(rock.id*93.5)
  // Drawn outline only: the block is broken into uneven faces inside the
  // paraboloid the solver uses. The summit and the buried rim stay on it.
  const ph=k=>6.2831853*((sin(rock.id*12.9898+k*78.233)*43758.5453)%1)
  const p1=ph(1),p2=ph(2),p3=ph(3),p4=ph(4),p5=ph(5)
  const reach=t=>1-.2*(1+cos(2*t+p1))/2-.13*(1+cos(3*t+p2))/2-.07*(1+cos(5*t+p3))/2
  const lift=(t,j)=>1-.2*(1+cos(3*t+p4+1.7*j))/2-.1*(1+cos(7*t+p5))/2
  add(u.clone().multiplyScalar(rock.r+rock.a),shade)
  for(let j=1;j<=rings;j++){
   const d0=rock.a*(j/rings)**.85,start=positions.length/3
   for(let i=0;i<slices;i++){
    const theta=2*PI*i/slices+rock.id,d=d0*reach(theta)
    const axis=V(-sin(theta),cos(theta),0).applyQuaternion(tilt)
    let r=rock.r,v
    for(let k=0;k<3;k++){
     v=u.clone().applyAxisAngle(axis,2*Math.asin(d/(r+rock.r)))
     r=radius(Math.atan2(v.z,Math.hypot(v.x,v.y))/rad,Math.atan2(v.y,v.x)/rad)
    }
    const h=j===rings?-.06:(rock.a-d0*d0/rock.a)*(1-(1-lift(theta,j))*Math.min(1,1.6*j/rings))
    add(v.multiplyScalar(r+h),shade*(1+.065*sin(rock.id*33+i*5+j*3)))
    const a=start+i,b=start+(i+1)%slices
    if(j===1)indices.push(base,a,b)
    else indices.push(a-slices,a,b,b-slices,a-slices,b)
   }
  }
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
 g.setAttribute('color',new T.Float32BufferAttribute(colours,3))
 g.setAttribute('blockId',new T.Float32BufferAttribute(ids,1))
 g.setIndex(indices)
 g.computeVertexNormals()
 g.userData.rocks=ids
 return g
}

// Loose stones below the 2 m limit of the catalogue. Drawn only: no
// contact, no mass. Cells are fixed to the body so stones do not move
// when the view is rebuilt.
const hash=(i,j,k)=>{
 let h=Math.imul(i*73856093^j*19349663^k*83492791,0x9e3779b1)
 h=Math.imul(h^(h>>>15),0x85ebca6b)
 return ((h^(h>>>13))>>>0)/4294967296
}
export function stones(focus,reach=48){
 const positions=[],colours=[],indices=[]
 const step=1.3,dlat=step/WORLD.mean/rad,centre=groundPoint(focus)
 const i0=Math.round(focus.lat/dlat),n=Math.ceil(reach/step)
 for(let i=i0-n;i<=i0+n;i++){
  const lat=i*dlat
  if(Math.abs(lat)>88)continue
  const count=Math.round(360*cos(lat*rad)/dlat),dlon=360/count,j0=Math.round(focus.lon/dlon)
  for(let column=j0-n;column<=j0+n;column++){
   const j=(column%count+count)%count
   if(hash(i,j,0)<.25)continue
   const p={lat:lat+(hash(i,j,1)-.5)*dlat,lon:(j+hash(i,j,2)-.5)*dlon}
   if(height(p)>0)continue
   const c=unit(p).multiplyScalar(radius(p.lat,p.lon))
   if(c.distanceTo(centre)>reach)continue
   const a=.07+.3*hash(i,j,3)**3,tall=a*(.45+.5*hash(i,j,4)),sides=5+Math.floor(3*hash(i,j,5))
   const q=tangent(p),k=.8+.35*hash(i,j,6),base=positions.length/3
   const put=(x,y,z,m)=>{
    const v=V(x,y,0).applyQuaternion(q).add(c)
    const {lat,lon}=latLon(v)
    v.setLength(radius(lat,lon)+z)
    positions.push(v.x,v.y,v.z);colours.push(.048*k*m,.047*k*m,.046*k*m)
   }
   put((hash(i,j,7)-.5)*a*.5,(hash(i,j,8)-.5)*a*.5,tall,1)
   for(let s=0;s<sides;s++){
    const t=2*PI*(s+hash(i,j,9+s)*.7)/sides,e=a*(.6+.4*hash(i,j,20+s))
    put(e*.6*cos(t),e*.6*sin(t),tall*(.5+.4*hash(i,j,30+s)),1+.08*sin(s*5.1))
    put(e*cos(t),e*sin(t),-.03,.92)
   }
   for(let s=0;s<sides;s++){
    const a0=base+1+2*s,a1=base+1+2*((s+1)%sides)
    indices.push(base,a0,a1,a0,a0+1,a1+1,a0,a1+1,a1)
   }
  }
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
 g.setAttribute('color',new T.Float32BufferAttribute(colours,3))
 g.setAttribute('blockId',new T.Float32BufferAttribute(new Float32Array(positions.length/3),1))
 g.setIndex(indices)
 g.computeVertexNormals()
 return g
}

function stone(flatShading=true){
 const m=new T.MeshStandardMaterial({vertexColors:true,roughness:1,flatShading})
 m.userData.over={value:-1}
 m.userData.pit={value:new T.Vector4(0,0,0,0)}
 // Object coordinates make the material stable at the date line and poles.
 m.onBeforeCompile=sh=>{
  const varying='varying vec3 rock;\n'
  sh.uniforms.hoverId=m.userData.over
  sh.uniforms.cut=m.userData.pit
  sh.vertexShader=varying+'attribute float blockId;uniform float hoverId;varying float litBlock;\n'+
   sh.vertexShader.replace('#include <begin_vertex>','$&\nrock=position;litBlock=blockId==hoverId?1.:0.;')
  sh.fragmentShader=varying+`
   varying float litBlock;
   uniform vec4 cut;
   float facet(vec3 v){
    vec3 p=fract(floor(v)*vec3(.1031,.1030,.0973));
    p+=dot(p,p.yzx+33.33);
    return (fract((p.x+p.y)*p.z)-.5)*(1.-smoothstep(.22,2.,length(fwidth(v))));
   }
  `+sh.fragmentShader.replace('#include <color_fragment>',`$&
   vec3 p=mat3(.36,.48,-.8,-.8,.6,0.,.48,.64,.6)*rock;
   vec3 q=p+vec3(sin(p.y+p.z),cos(p.x+p.z),sin(p.x+p.y))*.46;
   vec3 r=q+sin(12.3*p.zxy+5.7*p.yzx)*.047+sin(26.1*p.yzx-9.3*p.zxy)*.019;
   float grain=facet(9.*r)+.87*facet(21.*r)+.58*facet(76.*r);
   diffuseColor.rgb*=max(.32,1.+.25*facet(.09*q)+.38*facet(q)+.54*grain);
   float band=length(rock-cut.xyz)+.055*grain;
   diffuseColor.rgb*=1.-.61*cut.w*(1.-smoothstep(.27,.42,band));
   diffuseColor.rgb*=mix(vec3(1.),vec3(2.3,1.7,.8),litBlock);
  `).replace('#include <normal_fragment_maps>',`$&
   // Fractured faces below the collision resolution affect reflectance only.
   vec3 flake=vec3(facet(11.1*r),facet(15.6*r),facet(26.3*r));
   normal=normalize(normal+mat3(viewMatrix)*flake*.16);
  `)
 }
 return m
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
 const mat=stone(),object=new T.Group()
 const soil=stone(false)
 soil.userData.pit=mat.userData.pit
 const ground=new T.Mesh(rubble(),soil),blocks=new T.Mesh(boulders(),mat)
 ground.raycast=pickTerrain
 const empty=new T.BufferGeometry(),loose=new T.Mesh(empty,mat)
 const distant=[ground.geometry,blocks.geometry,empty]
 object.add(ground,blocks,loose);scene.add(object)
 for(const mesh of object.children)mesh.castShadow=mesh.receiveShadow=true
 let key=''
 function refresh(focus){
  const tag=focus?[Math.round(focus.lon),Math.round(focus.lat)].join():''
  if(tag===key)return
  if(key)for(const mesh of object.children)mesh.geometry.dispose()
  key=tag
  ground.geometry=focus?rubble(true,focus,distant[0]):distant[0]
  blocks.geometry=focus?boulders(focus):distant[1]
  loose.geometry=focus?stones(focus):empty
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
 function detail(hover,s){
  mat.userData.over.value=hover?.kind==='rock'?hover.id:-1
  const pit=mat.userData.pit.value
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
 return {object,refresh,hit,detail,gripPoint}
}
