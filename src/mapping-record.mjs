import {ground,rocksAt} from './terrain.mjs'
import {MAP} from './mapping-spec.mjs'

const {size,bytes}=MAP,count=size*size
export const reach=(H,c)=>Math.sqrt(c*H/MAP.pixel)
export const shadow=(H,h,L)=>H>h?h*L/(H-h):Infinity

export function ensureMapping(w){
 const m=w.mapping??={}
 m.next??=1
 m.tiles??={}
 m.origins??={}
 m.owners??=[0]
 m.rocks??={}
 for(const k of ['areas','worms','pillars','left','news'])m[k]??=[]
 return m
}

// Robot numbers share a sequence with jobs and can exceed a byte.
function owner(m,by=0){
 const k=m.owners.indexOf(by)
 if(k>=0)return k
 return m.owners.length<256?m.owners.push(by)-1:0
}

const cache=new WeakMap()
function pages(m){
 let a=cache.get(m.tiles)
 if(!a)cache.set(m.tiles,a=new Map())
 return a
}
const key=(i,j)=>i+','+j
const index=(x,y)=>(x&(size-1))+size*(y&(size-1))
const clip=(x,max)=>Math.min(max,Math.max(0,Math.round(x)))

function unpack(p,m,k){
 const a=p.data,i=k*bytes,dz=a[i]+a[i+1]*256
 // Zero is reserved for unseen cells, including on a flat map at t=0.
 if(!dz)return null
 return Object.freeze({
  z:(p.base+dz-32768)/100,rock:a[i+2]/100,
  slip:a[i+3]===255?null:a[i+3]/100,firm:a[i+4]===255?null:a[i+4]/50,
  by:m.owners?.[a[i+5]]??a[i+5],t:60*(a[i+6]+256*a[i+7]+65536*a[i+8])
 })
}
function page(m,book,i,j,w){
 const n=i+j*65536,hit=book.get(n)
 if(hit||hit===null&&!w)return hit
 const name=key(i,j),str=m.tiles[name]
 if(!str&&!w){
  book.set(n,null)
  return null
 }
 // Save the datum once. Reading a map must never sample today's terrain.
 if(!str)m.origins[name]=w.terrain?.estimated?0:Math.round(100*ground((i+.5)*size,(j+.5)*size))
 const data=new Uint8Array(count*bytes),cells=Array(count).fill(null)
 const p={name,data,cells,base:m.origins?.[name]??0}
 if(str){
  const s=atob(str)
  for(let k=0;k<data.length;k++)data[k]=s.charCodeAt(k)
  for(let k=0;k<count;k++)cells[k]=unpack(p,m,k)
 }else for(let i=0;i<data.length;i+=bytes)data[i+3]=data[i+4]=255
 book.set(n,p)
 return p
}
function at(m,book,x,y){
 const p=page(m,book,Math.floor(x/size),Math.floor(y/size))
 return p?p.cells[index(x,y)]:null
}
export function cellAt(w,x,y){
 const m=w.mapping
 return m?.tiles?at(m,pages(m),Math.round(x),Math.round(y)):null
}
// Half-metre rover nodes on a crater lip can exceed the grade limit
// even if the metre-centre readings agree. Keep three extra centimetre
// samples only on uneven cells. Each sample belongs to this same cell.
function relief(w,x,y,z,by){
 if(!w.terrain?.rough)return
 const m=w.mapping,id=x+65536*y
 // A rover's quick camera sweep has no survey lidar. Retire samples
 // from its updated cells instead of mixing two observation times.
 if(by<0){
  if(m.fine)delete m.fine[id]
  return
 }
 const a=ground(x-.5,y,w),b=ground(x,y-.5,w),c=ground(x-.5,y-.5,w)
 if(Math.max(Math.abs(a-z),Math.abs(b-z),Math.abs(c-z))>.025){
  m.fine??={}
  m.fine[id]=[Math.round(a*100),Math.round(b*100),Math.round(c*100)]
 }else if(m.fine)delete m.fine[id]
}
export function fineHeight(w,x,y){
 const i=Math.round(x),j=Math.round(y),h=w.mapping?.fine?.[i+65536*j]
 if(h&&(i!==x||j!==y))return h[(x!==i?1:0)+(y!==j?2:0)-1]/100
}
const empty=Object.freeze(Array(count).fill(null))
export function tileCells(w,name){
 const m=w.mapping
 if(!m?.tiles?.[name])return empty
 const [i,j]=name.split(',').map(Number),p=page(m,pages(m),i,j)
 return p.view??=Object.freeze(p.cells.slice())
}
export function coverage(w,{x0,y0,x1,y1,strip}){
 const m=w.mapping
 if(!m?.tiles||x1<=x0||y1<=y0)return 0
 const book=pages(m)
 let seen=0,total=0
 if(strip){
  // Count only cells inside the 20 m band, once at a bend.
  const used=new Set()
  for(let i=1;i<strip.length;i++){
   const a=strip[i-1],b=strip[i],dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy)
   for(let u=0;u<d;u++)for(let v=-10;v<10;v++){
    const x=Math.round(a.x+(u*dx-v*dy)/d),y=Math.round(a.y+(u*dy+v*dx)/d)
    const key=x+65536*y
    if(used.has(key))continue
    used.add(key)
    if(at(m,book,x,y))seen++
    total++
   }
  }
  return total?seen/total:0
 }
 for(let y=Math.ceil(y0);y<y1;y++)for(let x=Math.ceil(x0);x<x1;x++){
  if(at(m,book,x,y))seen++
  total++
 }
 return total?seen/total:0
}

// Snapshot sub-cell geometry only for observed rocks. A later change of the
// terrain seed or of a cleared zone cannot reveal a different obstacle.
function stones(w,p,k,x,y){
 const m=w.mapping,rough=w.terrain?.rough
 const rocks=rough?rocksAt(w,x,y,Math.SQRT1_2).filter(r=>Math.round(r.x)===x&&Math.round(r.y)===y):[]
 if(rocks.length){
  const tile=m.rocks[p.name]??={}
  tile[k]=rocks.map(({x,y,d,h,a})=>({x,y,d,h,a}))
 }else if(m.rocks[p.name])delete m.rocks[p.name][k]
 let h=0
 for(const r of rocks)h=Math.max(h,r.h)
 for(const r of m.left)if(Math.round(r.x)===x&&Math.round(r.y)===y)h=Math.max(h,MAP.height)
 return h
}
export function knownRocks(w,x,y,r){
 const m=w.mapping,list=[]
 const near=p=>(p.x-x)**2+(p.y-y)**2<=r*r
 if(m?.rocks){
  for(let j=Math.floor((y-r-.5)/size);j<=Math.floor((y+r+.5)/size);j++)
   for(let i=Math.floor((x-r-.5)/size);i<=Math.floor((x+r+.5)/size);i++){
    const tile=m.rocks[key(i,j)]
    if(tile)for(const rocks of Object.values(tile))for(const p of rocks)if(near(p))list.push(p)
   }
 }
 for(const p of m?.left||[])if(near(p))list.push({...p,d:MAP.diameter,h:MAP.height})
 return list
}

// Commit a tile only once per scan, however many rays passed through it.
function writer(w,by){
 const m=ensureMapping(w),book=pages(m),dirty=new Set(),changed=[]
 const id=owner(m,by),t=Math.min(0xffffff,Math.floor((w.t||0)/60))
 function put(x,y,z,touch){
  const p=page(m,book,Math.floor(x/size),Math.floor(y/size),w)
  const k=index(x,y),i=k*bytes,a=p.data,was=p.cells[k]
  const dz=Math.max(1,clip(32768+Math.round(100*z)-p.base,65535))
  const h=stones(w,p,k,x,y)
  relief(w,x,y,z,by)
  a[i]=dz
  a[i+1]=dz>>8
  a[i+2]=clip(h*100,255)
  if(touch?.slip!=null)a[i+3]=clip(touch.slip*100,100)
  if(touch?.firm!=null)a[i+4]=clip(touch.firm*50,254)
  a[i+5]=id
  a[i+6]=t
  a[i+7]=t>>8
  a[i+8]=t>>16
  const now=p.cells[k]=unpack(p,m,k)
  if(was&&(!was.rock!==!now.rock||Math.abs(was.z-now.z)>=MAP.change-1e-9||
    Math.abs(was.rock-now.rock)>=MAP.change-1e-9))changed.push({x,y,was,now})
  dirty.add(p)
  return h
 }
 function save(){
  for(const p of dirty){
   p.view=null
   m.tiles[p.name]=btoa(String.fromCharCode(...p.data))
  }
 }
 return {put,save,changed}
}
export function feel(w,x,y,reading){
 const i=Math.round(x),j=Math.round(y),r=writer(w,reading.by)
 r.put(i,j,ground(i,j,w),reading)
 r.save()
}

// Sweep whole metre cells from near to far. Each projects onto a range
// of bearings so nearby obstructions cannot fall between distant rays.
let last
function stencil(dx,dy,r,rays){
 if(last&&last.dx===dx&&last.dy===dy&&last.r===r&&last.rays===rays)return last.cells
 const cells=[],scale=rays/(2*Math.PI)
 for(let j=Math.ceil(dy-r);j<=dy+r;j++)for(let i=Math.ceil(dx-r);i<=dx+r;i++){
  const d=Math.hypot(i-dx,j-dy)
  if(d>r)continue
  const a=Math.atan2(j-dy,i-dx)*scale+rays,b=Math.asin(Math.min(1,.5/d))*scale
  cells.push({i,j,d,ray:Math.round(a)%rays,lo:Math.ceil(a-b),hi:Math.floor(a+b)})
 }
 cells.sort((a,b)=>a.d-b.d)
 last={dx,dy,r,rays,cells}
 return cells
}
function scan(w,{x,y,height,detail,rays,range=Infinity,forward},write,visit){
 const m=w.mapping,book=pages(m),cx=Math.round(x),cy=Math.round(y)
 const z=write?ground(x,y,w):at(m,book,cx,cy)?.z
 if(z==null)return 0
 const eye=z+height,horizon=new Float64Array(rays).fill(-Infinity)
 let seen=0
 for(const q of stencil(x-cx,y-cy,Math.min(range,reach(height,detail)),rays)){
  const i=cx+q.i,j=cy+q.j
  if(forward&&(i-x)*forward.x+(j-y)*forward.y<0)continue
  const cell=write?null:at(m,book,i,j)
  if(!write&&!cell)continue
  const floor=write?ground(i,j,w):cell.z,dz=floor-eye
  if(q.d&&dz<horizon[q.ray]*q.d)continue
  const rock=write?write(i,j,floor):cell.rock
  seen++
  if(visit)visit(i,j)
  if(!q.d)continue
  const slope=(dz+rock)/q.d
  for(let k=q.lo;k<=q.hi;k++){
   const a=k%rays
   if(slope>horizon[a])horizon[a]=slope
  }
 }
 return seen
}
export function look(w,sensor){
 const r=writer(w,sensor.by),seen=scan(w,sensor,r.put)
 r.save()
 return {seen,changed:r.changed}
}
export function visibleMap(w,sensor,visit){
 return w.mapping?.tiles?scan(w,sensor,null,visit):0
}
