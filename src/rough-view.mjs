import * as T from 'three'
import {rocksInTile,rockVisible} from './terrain.mjs'
import {stoneMesh} from './stones.mjs'

// Use the same reference frame as the scanned stone models.
export const rockReach=(d,fov=46,zoom=1)=>360*d*zoom/Math.tan(fov*Math.PI/360)
const tile=8,budget=400000
export function roughBlocks(w,i,j,eye,height,reach){
 const x=(i+.5)*tile-eye.x,y=(j+.5)*tile-eye.y
 const min=Math.max(0,Math.hypot(x,y)-tile/Math.SQRT2)/reach
 const out=[]
 for(const p of rocksInTile(w,i,j,min)){
  const z=height(p.x,p.y),near=Math.hypot(p.x-eye.x,p.y-eye.y,z-eye.z)
  if(near>p.d*reach)continue
  // Vary fracture and albedo without consuming any simulation draws.
  const tone=p.a/(2*Math.PI)
  out.push({...p,near,z,physical:true,shape:Math.floor(24*tone),tone,
   turn:p.a,flat:1,long:1,lean:0,sunk:.4})
 }
 return out
}

// Fill a fixed triangle budget from the observer outwards. Short strips
// let a newly exposed rim appear without a single large synchronous mesh.
function* patches(eye){
 const x0=Math.floor(eye.x/tile),y0=Math.floor(eye.y/tile)
 let part=[]
 for(let r=0;r<64;r++){
  for(let i=-r;i<=r;i++)for(let j=-r;j<=r;j++){
   if(Math.max(Math.abs(i),Math.abs(j))!==r)continue
   part.push([i+x0,j+y0])
  }
  if(r===2||part.length>=Math.max(36,r*12)){
   yield part
   part=[]
  }
 }
 if(part.length)yield part
}

function geometry(data){
 const g=new T.BufferGeometry()
 for(const key of ['position','normal','color','bed'])
  g.setAttribute(key,new T.BufferAttribute(data[key],3,key==='bed'))
 g.userData.parts=data.parts
 g.computeBoundingSphere()
 return g
}

// A ten metre terrain handoff changes the triangles underneath the
// stones. Lift the old field in place while its replacement is prepared.
function rebase(mesh,height){
 const g=mesh.geometry,{position:p}=g.attributes
 let shift=0
 for(const [i,rock] of mesh.userData.rocks.entries()){
  const z=height(rock.x,rock.y),dz=z-rock.z
  if(!dz)continue
  const {from,to}=g.userData.parts[i]
  for(let j=3*from+2;j<3*to;j+=3)p.array[j]+=dz
  rock.z=z
  shift=Math.max(shift,Math.abs(dz))
 }
 if(!shift)return
 g.boundingSphere.radius+=shift
 p.needsUpdate=true
}

export function roughView(scene,material){
 let source,eye,land='',ox,oy,reach,revision='',group,remaining,pending
 const dispose=list=>{for(const o of list)o.geometry.dispose()}
 const clear=()=>{
  if(group)dispose(group.children)
  group?.clear()
  source=null
 }
 function commit(){
  source=null
  if(!pending)return
  clear()
  for(const mesh of pending)group.add(mesh)
  pending=null
 }
 function update(w,x,y,camera,height,lens){
  const t=w.terrain
  if(!t.rough){
   if(land){
    clear();land=''
    if(pending)dispose(pending)
    pending=null
   }
   return
  }
  const now=JSON.stringify(t.rough),projection=rockReach(1,lens?.fov,lens?.zoom)
  const rev=[t.rev,t.workRev,t.slabs?.length,...(w.lines||[]).filter(p=>p.kind==='road').map(p=>p.built)].join()
  const moved=eye?Math.hypot(eye.x-camera.x,eye.y-camera.y,eye.z-camera.z):Infinity
  if(now!==land||ox!==x||oy!==y||Math.abs(projection-reach)>5||moved>8){
   if(pending)dispose(pending)
   pending=null
   if(now!==land||moved>48)clear()
   else if(group?.children.length){
    if(ox!==x||oy!==y)for(const o of group.children)rebase(o,height)
    pending=[]
   }
   if(!group){
    group=new T.Group()
    group.name='survey rocks'
    scene.add(group)
   }
   land=now;ox=x;oy=y;reach=projection
   eye={x:camera.x,y:camera.y,z:camera.z}
   source=patches(eye)
   remaining=budget
  }
  if(rev!==revision){
   // A wheel imprint must not erase an obstacle. Only a change in
   // rockVisible or in the underlying support calls for a new patch.
   for(const o of pending?group.children.concat(pending):group.children){
    const list=o.userData.rocks
    let changed=false
    for(const p of list){
     const z=height(p.x,p.y)
     if(z!==p.z||!rockVisible(w,p))changed=true
     p.z=z
    }
    if(!changed)continue
    o.userData.rocks=list.filter(p=>rockVisible(w,p))
    o.geometry.dispose()
    o.visible=!!o.userData.rocks.length
    if(o.visible)o.geometry=geometry(stoneMesh(o.userData.rocks,height))
   }
  }
  revision=rev
  if(!source)return
  const part=source.next().value
  if(!part)return commit()
  const list=[]
  for(const [i,j] of part)list.push(...roughBlocks(w,i,j,eye,height,reach))
  if(!list.length)return
  let data=stoneMesh(list,height)
  if(data.position.length>remaining*9){
   // Discard whole stones, including their bank, never individual faces.
   const n=data.parts.findIndex(p=>p.to>remaining*3)
   source=null
   if(!n)return commit()
   list.length=n
   data=stoneMesh(list,height)
  }
  remaining-=data.position.length/9
  const mesh=new T.Mesh(geometry(data),material)
  mesh.castShadow=mesh.receiveShadow=true
  mesh.matrixAutoUpdate=false
  mesh.userData.rocks=list
  if(pending)pending.push(mesh)
  else group.add(mesh)
  if(!source)commit()
 }
 return {update,busy:()=>!!source}
}
