import * as T from 'three'
import {cleared} from './future-plan.mjs'
import {distanceFromTrail,gradedApron} from './future-relief.mjs'
import {ejectaStones} from './future-ejecta.mjs'
import {stoneMesh} from './stones.mjs'
import {drawnHeight,N} from './ground-grid.mjs'

// Keep the seven smaller cuts as well as the major fractures. Use
// the same outline through the 25 m boundary, even in the depth pass.
const shapes=[0,1,3,6,9,10,12,13,18,21,22,19]
const step=12,reach=60
const {min,max,abs,sqrt,floor}=Math
export function blockTile(plan,sun,i,j){
 const x=(i+.5)*step,y=(j+.5)*step
 const east=gradedApron.x+gradedApron.halfWidth+3
 const south=max(...plan.stages.map(s=>s.y+s.length/2))
 const north=plan.towers[0].y-10
 const out=[]
 if(x+6<east||y+6<south||y-6>north)return out
 let seed=Math.imul(i+149,16381)^Math.imul(j-307,52361)
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 for(const p of ejectaStones(sun,x,y,6)){
  // Most ejecta in a fragment packet are buried or overlap a larger
  // block. Sample exposed pieces with a bias toward the larger ones.
  if(rand()>.16+.32*(p.d-.25))continue
  const {x,y,d,t,aspect,h}=p
  const gap=min(x-east,y-south,north-y)
  if(gap<1||rand()>T.MathUtils.smoothstep(gap,0,14))continue
  const r=.84*d
  if(distanceFromTrail(x,y)<3.73+r||cleared(x,y)||
     cleared(x-r,y)||cleared(x+r,y)||cleared(x,y-r)||cleared(x,y+r))continue
  if(out.some(a=>(a.x-x)**2+(a.y-y)**2<(.39*(a.d+d))**2))continue
  let kind=floor(shapes.length*rand())
  // One packet must not expose identical neighbouring fractures.
  for(let k=0;k<shapes.length-1&&out.some(a=>a.kind===kind&&
    (a===out.at(-1)||(x-a.x)**2+(y-a.y)**2<9));k++)kind=(kind+5)%shapes.length
  out.push({x,y,d,h,aspect,c:Math.cos(t),s:Math.sin(t),kind})
 }
 return out
}

// The central square ends at 48 m. Beyond it the first band is a fan
// with unequal numbers of vertices on its two edges. Use the actual
// triangles, indexed once by their horizontal bounds, for contact.
export function blockHeights(mesh,origin){
 const p=mesh.attributes.position,indices=mesh.index.array
 const bins=new Map(),key=(a,b)=>a*1024+b
 let cursor=6*(N-1)**2
 function extend(r){
  for(;cursor<indices.length;cursor+=3){
   const a=indices[cursor],b=indices[cursor+1],c=indices[cursor+2]
   const ax=p.getX(a)-origin.x,ay=p.getY(a)-origin.y
   if(max(abs(ax),abs(ay))>r+3)return
   const bx=p.getX(b)-origin.x,by=p.getY(b)-origin.y
   const cx=p.getX(c)-origin.x,cy=p.getY(c)-origin.y
   const tri=[a,b,c,ax,ay,bx-ax,by-ay,cx-ax,cy-ay]
   for(let i=floor(min(ax,bx,cx)/2);i<=floor(max(ax,bx,cx)/2);i++)
    for(let j=floor(min(ay,by,cy)/2);j<=floor(max(ay,by,cy)/2);j++){
     const k=key(i,j)
     if(!bins.has(k))bins.set(k,[])
     bins.get(k).push(tri)
    }
  }
 }
 return (x,y)=>{
  x-=origin.x;y-=origin.y
  const r=max(abs(x),abs(y))
  if(r<48)return drawnHeight(p,x,y,true)
  extend(r)
  const list=bins.get(key(floor(x/2),floor(y/2)))
  if(list)for(const [a,b,c,ax,ay,ux,uy,vx,vy] of list){
   const area=ux*vy-uy*vx
   const u=((x-ax)*vy-(y-ay)*vx)/area,v=(ux*(y-ay)-uy*(x-ax))/area
   if(u>=-1e-5&&v>=-1e-5&&u+v<=1.00001)
    return p.getZ(a)*(1-u-v)+p.getZ(b)*u+p.getZ(c)*v
  }
 }
}

// Split both faces of a long seam together so the kink does not
// leave a pinhole in the silhouette. Warp shared vertices identically.
function chipped(form,kind){
 const vertices=new Map(),faces=[],v=new T.Vector3()
 for(let k=0;k<form.position.length;k+=3){
  v.fromArray(form.position,k)
  const key=v.toArray().map(x=>Math.round(x*1e5)).join(',')
  if(!vertices.has(key))vertices.set(key,v.clone())
  if(k%9===0)faces.push([])
  faces.at(-1).push(vertices.get(key))
 }
 const ids=new Map([...vertices.values()].map((p,i)=>[p,i]))
 const edges=new Map()
 for(const face of faces)for(let j=0;j<3;j++){
  const a=face[j],b=face[(j+1)%3]
  if(ids.get(a)<ids.get(b)&&max(a.z,b.z)>.04)
   edges.set(ids.get(a)*100+ids.get(b),[a,b,a.distanceToSquared(b)])
 }
 for(const [a,b] of [...edges.values()].sort((a,b)=>b[2]-a[2]).slice(0,9)){
  const mid=a.clone().lerp(b,.49+.13*Math.sin(17*a.x+kind))
  for(const face of faces.slice()){
   const i=face.indexOf(a),j=face.indexOf(b)
   if(i<0||j<0)continue
   const part=face.slice()
   face[i]=mid;part[j]=mid
   faces.push(part)
  }
 }
 const p=[],c=[],n=[],bed=[]
 function rough({x,y,z}){
  const h=T.MathUtils.smoothstep(z,-.10,.075)
  const cut=.064*h*Math.sin(14*x+kind+7*y)*Math.cos(8*z+11*y)
  const r=Math.hypot(x,y)
  const shoulder=h*T.MathUtils.smoothstep(r,.15,.46)
  const flank=1+cut-.13*shoulder*T.MathUtils.smoothstep(z,0,.31)
  return new T.Vector3(x*flank,y*flank,z+.63*cut+.08*h*(.36-r)-.034*shoulder)
 }
 const sums=new Map([...new Set(faces.flat())].map(point=>[point,new T.Vector3()]))
 for(const f of faces){
  const q=f.map(rough),normal=T.Triangle.getNormal(...q,new T.Vector3())
  for(let i=0;i<3;i++){
   const a=q[(i+1)%3].clone().sub(q[i]),b=q[(i+2)%3].clone().sub(q[i])
   sums.get(f[i]).addScaledVector(normal,a.angleTo(b))
  }
 }
 for(const v of sums.values())v.normalize()
 for(const f of faces){
  const q=f.map(rough)
  const normal=T.Triangle.getNormal(...q,new T.Vector3())
  for(let i=0;i<3;i++){
   const {x,y,z}=q[i]
   const normalAt=normal.clone().lerp(sums.get(f[i]),.62)
    .addScaledVector(new T.Vector3(Math.sin(38*x+17*z),Math.cos(29*y-18*x),0),.058).normalize()
   p.push(x,y,z);n.push(...normalAt.toArray())
   bed.push(0,0,Math.round(max(0,z)*32767))
   const tone=.12+(.004+.022*(kind%5)/4)*sqrt(T.MathUtils.smoothstep(z,0,.12))
   c.push(tone,.985*tone,.97*tone)
  }
 }
 return {position:new Float32Array(p),normal:new Float32Array(n),bed:new Int16Array(bed),color:new Float32Array(c)}
}
function prototype(kind,material,strip){
 const shape=shapes[kind]
 const form=chipped(stoneMesh([{trail:true,shape,turn:0,x:0,y:0,z:0,d:1,near:60,long:1,
  flat:.55,sunk:.37+.035*(kind%4),tone:(kind%5)/4,lean:.34*Math.sin(kind*7),roll:.28*Math.cos(kind*5)}]),kind)
 const g=new T.BufferGeometry()
 // The powder-coated side cuts expose some lighter breccia.
 const cuts=[.155,.153,.149]
 for(let k=0;k<form.color.length;k+=3){
  const clean=T.MathUtils.smoothstep(form.bed[k+2]/32767,.006,.105)*
   (1-T.MathUtils.smoothstep(form.normal[k+2],.44,.94))
  for(let j=0;j<3;j++)form.color[k+j]+=clean*(cuts[j]-form.color[k+j])
 }
 for(const a of ['position','normal','bed','color'])g.setAttribute(a,new T.BufferAttribute(form[a],3,a==='bed'))
 g.computeBoundingBox()
 const mesh=new T.InstancedMesh(g,material,320)
 mesh.name='ejecta-fractures'
 mesh.castShadow=mesh.receiveShadow=true
 // The foot intersects the rock. Its biased receiver can still be
 // inside the fracture, ahead of the exit face. Record the entry
 // surface without changing the shared fines and gravel material.
 const box=g.boundingBox,height=box.max.z
 const extent=axis=>max(abs(box.min[axis]),abs(box.max[axis]))
 // D <= 0.72 m, aspect <= 1, protrusion <= 0.145 m. The axes
 // are orthonormal, so this bounds even the tilted buried corners.
 const radius=Math.hypot(.72*extent('x'),.72*extent('y'),.145*extent('z')/height)
 const batch={mesh,height,faces:g.attributes.position.count/3,reach:16+1+radius+.01,inside:0}
 let side,full
 mesh.userData.visitShadowSide=T.FrontSide
 mesh.onBeforeShadow=(renderer,object,camera,light,geometry,depth)=>{
  side=depth.side
  depth.side=mesh.userData.visitShadowSide
  full=mesh.count
  // The near map is 32 m wide. Only use the compact prefix when
  // the light's horizontal axis and crop match the partition. A
  // raised camera can move this crop away from the eye.
  if(light?.isOrthographicCamera&&abs(light.right-light.left-32)<1e-6){
   const e=light.matrixWorld.elements
   if(abs(e[0]-strip.u)<1e-7&&abs(e[1]-strip.v)<1e-7&&abs(e[2])<1e-7&&
      abs((e[12]-strip.x)*strip.u+(e[13]-strip.y)*strip.v+.5*(light.left+light.right))<=1)
    mesh.count=batch.inside
  }
 }
 mesh.onAfterShadow=(renderer,object,camera,light,geometry,depth)=>{
  depth.side=side
  mesh.count=full
 }
 mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
 mesh.boundingSphere=new T.Sphere()
 mesh.count=0
 return batch
}

// Ballistic fines intercepted by a block collect on its sheltered
// side. Elongate the low toe away from the Sun. Both edges enter the
// soil to avoid daylight at the base, even across a triangle seam.
function leeFoot(material){
 const g=new T.BufferGeometry(),pos=[],bed=[],color=[]
 function put(x,y,z){
  pos.push(x,y,z);bed.push(0,0,max(0,z));color.push(.12,.118,.115)
 }
 for(let j=0;j<12;j++){
  put(.23,0,.063)
  for(let k=j;k<=j+1;k++){
   const t=k*Math.PI/6
   put(.22+(.57+.05*Math.sin(3*t))*Math.cos(t),.47*Math.sin(t),-.029)
  }
 }
 for(const [name,a] of Object.entries({position:pos,bed,color}))g.setAttribute(name,new T.Float32BufferAttribute(a,3))
 g.computeVertexNormals()
 const mesh=new T.InstancedMesh(g,material,800)
 mesh.name='lee-fines'
 mesh.castShadow=mesh.receiveShadow=true
 mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
 mesh.boundingSphere=new T.Sphere()
 mesh.count=0
 return mesh
}

// Reuse a few small fracture meshes. Only upload transforms. A recentered
// terrain changes the support planes, while a head turn changes none.
export function brokenBlocks(scene,ground,sun,plan){
 const origin=ground.origin.value
 const horizontal=Math.hypot(sun.x,sun.y)
 const strip={u:-sun.y/horizontal,v:sun.x/horizontal,x:0,y:0}
 const batches=shapes.map((_,i)=>prototype(i,ground.stoneMaterial,strip))
 const height=blockHeights(ground.terrain.geometry,origin)
 const tiles=new Map()
 const root=new T.Group()
 root.name='ejecta'
 const toe=leeFoot(ground.stoneMaterial)
 root.add(toe)
 for(const {mesh} of batches)root.add(mesh)
 scene.add(root)
 let ox,oy,px=Infinity,py=Infinity,contact=0
 return (eye,crop=0)=>{
  const x=eye.x,y=eye.y
  const moved=origin.x!==ox||origin.y!==oy
  if(!moved&&(px-x)**2+(py-y)**2<.045**2)return
  if(moved){ox=origin.x;oy=origin.y;contact++}
  px=x;py=y
  // A seek can put the eye well outside the survey while its worker
  // finishes. Do not populate the far rings of an obsolete grid.
  root.visible=x+reach>gradedApron.x+gradedApron.halfWidth+3&&max(abs(x-ox),abs(y-oy))<24
  if(!root.visible)return
  const cx=floor(x/step),cy=floor(y/step)
  for(const [k,tile] of tiles)if(abs(tile.i-cx)>7||abs(tile.j-cy)>7)tiles.delete(k)
  for(const mesh of root.children)mesh.count=0
  strip.x=x+strip.u*crop;strip.y=y+strip.v*crop
  for(const b of batches)b.inside=0
  let count=0,low=Infinity,high=-Infinity
  for(let i=cx-5;i<=cx+5;i++)for(let j=cy-5;j<=cy+5;j++){
   const dx=max(0,abs(x-(i+.5)*step)-6),dy=max(0,abs(y-(j+.5)*step)-6)
   if(dx*dx+dy*dy>=reach*reach)continue
   const key=i*65536+j
   let tile=tiles.get(key)
   if(!tile)tiles.set(key,tile={i,j,pieces:blockTile(plan,sun,i,j)})
   for(const p of tile.pieces){
    const r2=(x-p.x)**2+(y-p.y)**2
    if(r2>=reach*reach)continue
    const b=batches[p.kind],mesh=b.mesh
    if(mesh.count>=mesh.instanceMatrix.count||count+b.faces>100000)continue
    if(p.epoch!==contact){
     const z=height(p.x,p.y),u=height(p.x+.1,p.y),v=height(p.x,p.y+.1)
     if(z==null||u==null||v==null)continue
     p.epoch=contact;p.z=z
     // Orthonormal frame on the local soil. The third axis is also
     // used to recover the supporting slope in the granular shader.
     const sx=10*(u-z),sy=10*(v-z)
     const nz=1/sqrt(1+sx*sx+sy*sy),nx=-sx*nz,ny=-sy*nz
     const dz=sx*p.c+sy*p.s,f=1/sqrt(1+dz*dz)
     const ax=f*p.c,ay=f*p.s,az=dz*f
     p.axes=[ax,ay,az,ny*az-nz*ay,nz*ax-nx*az,nx*ay-ny*ax,nx,ny,nz]
    }
    const scale=1-T.MathUtils.smoothstep(sqrt(r2),48,reach)
    // Fill from both ends without dropping a single candidate. The
    // far map and colour pass use every instance in the batch.
    const across=abs((p.x-strip.x)*strip.u+(p.y-strip.y)*strip.v)
    const slot=across<=b.reach?b.inside++:mesh.instanceMatrix.count-1-(mesh.count-b.inside)
    mesh.count++
    const a=mesh.instanceMatrix.array,k=slot*16,w=p.d*scale,l=w*p.aspect,h=p.h*scale/b.height
    for(let q=0;q<3;q++){
     a[k+q]=p.axes[q]*w
     a[k+4+q]=p.axes[3+q]*l
     a[k+8+q]=p.axes[6+q]*h
    }
    a[k+12]=p.x;a[k+13]=p.y;a[k+14]=p.z
    low=min(low,p.z);high=max(high,p.z)
    count+=b.faces
    if(r2<25**2&&toe.count<toe.instanceMatrix.count&&count+12<=100000){
     const f=p.d*(1-T.MathUtils.smoothstep(sqrt(r2),21,25))
     const t=toe.instanceMatrix.array,m=16*toe.count++
     const nx=p.axes[6],ny=p.axes[7],nz=p.axes[8]
     const dz=(nx*sun.x+ny*sun.y)/nz
     const w=f/sqrt(sun.x**2+sun.y**2+dz*dz)
     const u=-w*sun.x,v=-w*sun.y,z=w*dz
     t[m]=u;t[m+1]=v;t[m+2]=z
     t[m+4]=ny*z-nz*v;t[m+5]=nz*u-nx*z;t[m+6]=nx*v-ny*u
     t[m+8]=nx*f;t[m+9]=ny*f;t[m+10]=nz*f
     t[m+12]=p.x;t[m+13]=p.y;t[m+14]=p.z
     count+=12
    }
   }
  }
  for(const {mesh,inside} of batches){
   const outside=mesh.count-inside
   if(outside)mesh.instanceMatrix.array.copyWithin(inside*16,(mesh.instanceMatrix.count-outside)*16)
  }
  for(const mesh of root.children){
   mesh.visible=!!mesh.count
   mesh.instanceMatrix.needsUpdate=true
   if(mesh.count){
    mesh.boundingSphere.center.set(x,y,.5*(low+high))
    mesh.boundingSphere.radius=Math.hypot(reach,.5*(high-low))+2
   }
  }
 }
}
