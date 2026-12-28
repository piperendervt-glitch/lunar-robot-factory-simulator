import {DEPOT_TANKS} from './heavy-spec.mjs'
import {ground} from './terrain.mjs'
import {nuclearSpec,wingPlaces,wingTop} from './nuclear.mjs'
import {shellOver,shellSand,shellHeight,shellWidth,place,stretch} from './shelter.mjs'

// Compass order is shared by the drawing, the bearing seats and collisions.
// The half-grid is one metre. Positive quarter turns take -Y to +X.
export const corners=[[-1,-1],[1,-1],[1,1],[-1,1]]
export function quarter(x,y,r){
 return r===1?[-y,x]:r===2?[-x,-y]:r===3?[y,-x]:[x,y]
}
// The downhill landing stays open even for neighbours without a mating door.
export function blocksEntry(lock,p){
 if(lock.entryFace==null)return false
 const [dx,dy]=quarter(2,0,lock.entryFace)
 return Math.abs(lock.x+dx-p.x)<2&&Math.abs(lock.y+dy-p.y)<2
}
const maps=new WeakMap()
function nearby(w,x,y,span=2){
 const parts=w.buildings
 let cache=maps.get(parts)
 if(!cache||cache.rev!==w.rev||cache.n!==parts.length){
  const buckets=new Map()
  for(const p of parts){
   const key=4096*Math.floor(p.x/4)+Math.floor(p.y/4)
   if(!buckets.has(key))buckets.set(key,[])
   buckets.get(key).push(p)
  }
  cache={buckets,n:parts.length,rev:w.rev}
  maps.set(parts,cache)
 }
 // Adjacent wheels frequently use the very same buckets. Retain only
 // the candidate references, never the exact deck or collision result.
 const left=Math.floor((x-span)/4),right=Math.floor((x+span)/4)
 const bottom=Math.floor((y-span)/4),top=Math.floor((y+span)/4)
 if(cache.left===left&&cache.right===right&&cache.bottom===bottom&&cache.top===top)return cache.found
 const found=[]
 for(let i=left;i<=right;i++)
  for(let j=bottom;j<=top;j++){
   const bucket=cache.buckets.get(4096*i+j)
   if(bucket)found.push(...bucket)
  }
 cache.left=left;cache.right=right;cache.top=top;cache.bottom=bottom;cache.found=found
 return found
}

function deck(w,x,y){
 if(!w.buildings?.length)return
 let ramp
 for(const p of nearby(w,x,y)){
  if(p.broken||p.level)continue
  if((p.kind==='base'||p.kind==='floor')&&Math.abs(p.x-x)<=1&&Math.abs(p.y-y)<=1)return p.z
  if(p.kind==='door'&&p.approach!=null){
   const [u,v]=quarter(x-p.x,y-p.y,(4-p.rot)%4)
   if(Math.abs(u)<=.8&&v>=-2&&v<=-1)ramp=p.approach+(p.z-p.approach)*(v+2)
  }
 }
 return ramp
}
export const deckGround=(x,y,w)=>deck(w,x,y)??ground(x,y,w)
export const onDeck=(x,y,w)=>deck(w,x,y)!=null

// A collector can travel underneath a sound roof. A door is a pair of
// jambs 1.6 m apart, so the same test can also constrain a walking camera.
export function buildingBlocked(w,x,y,radius=.55,level=0,walk=false){
 if(!w.buildings?.length)return false
 for(const p of nearby(w,x,y,1+radius)){
  if((p.broken?0:p.level)!==level||Math.abs(p.x-x)>1+radius||Math.abs(p.y-y)>1+radius)continue
  if(p.broken||p.kind==='crane'||!walk&&(p.kind==='stairs'||p.kind==='ramp'))return true
  const [u,v]=quarter(x-p.x,y-p.y,(4-p.rot)%4)
  if(p.kind==='post'&&Math.hypot(u+1,v+1)<radius+.085)return true
  if(Math.abs(v+1)<radius+.03&&(p.kind==='wall'||p.kind==='brace'||p.kind==='door'&&Math.abs(u)>.8-radius))return true
 }
 return false
}

// A legacy 1 m cell may pass between piled corners. The film extends
// three metres beyond its roller. Trackers reserve their full swept space.
export function memberInterference(p,c){
 const tracker=['mirror','solar','reflector','pv'].includes(c.k)
 const radius=tracker?1.8:.5
 const top=c.z+(tracker?3.36:c.k?.75:0)
 const k=p.kind
 const low=k==='beam'?p.z+2.84:k==='roof'?p.z+3:k==='floor'?p.z-.06:
  k==='pile'||k==='base'||k==='crane'?p.bottom:p.z
 const high=p.method?p.surface+3.06:k==='crane'?p.z+12:k==='pile'||k==='floor'||k==='base'?p.z:p.z+3.06+p.sand
 if(top<=low||c.z-c.h>=high)return false
 function hit(x,y,r){
  const [u,v]=quarter(x-p.x,y-p.y,(4-p.rot)%4)
  if(Math.abs(u)>=1+r||Math.abs(v)>=1+r)return false
  if(k==='post')return Math.max(Math.abs(u+1),Math.abs(v+1))<r+.06
  if(k==='pile')return Math.max(Math.abs(Math.abs(u)-1),Math.abs(Math.abs(v)-1))<r+.18
  if(k==='door')return Math.abs(v+1)<r+.03&&(Math.abs(u)>.8-r||top>p.z+2.4)
  if(k==='wall'||k==='beam'||k==='brace')return Math.abs(v+1)<r+.03
  return true
 }
 if(hit(c.x,c.y,radius))return true
 if(c.k==='film')for(let i=0;i<6;i++)if(hit(c.x,c.y+(c.id===0?1.34:.54)+.25+.5*i,.4))return true
 return false
}
export function buildingInterference(w,c){
 const p=w.lineWork?.plan
 if(p?.method&&memberInterference(p,c))return true
 return w.buildings?.some(p=>memberInterference(p,c))||w.habitats?.some(p=>memberInterference({...p,sand:0},c))||
  w.lineWork?.bays?.some(b=>b.pieces?.some(p=>memberInterference(p,c)))
}

// Fractions of the open-sky exposure. Count covered directions, not panels,
// so a glazed wall with a diagonal stiffener is still just one wall.
export function protection(walls,sand){
 return {dust:.60-.12*walls,thermal:.75-.13*walls,meteor:.20*2**(-sand/.04)}
}
export function shelter(w,x,y){
 if(typeof x==='object')({x,y}=x)
 if(w.heavy?.length&&shellOver(w,x,y))return {inside:true,sand:shellSand,buried:true,dust:0,thermal:0,meteor:.2*2**(-shellSand/.04)}
 const h=w.habitats?.find(a=>a.method&&!a.broken&&x===a.x&&y===a.y)
 if(h)return {inside:true,sand:h.depth,hangar:h.use==='store',store:h.use==='store',...protection(4,h.depth)}
 if(!w.buildings?.length)return null
 const list=nearby(w,x,y)
 const roof=list.find(p=>!p.broken&&p.kind==='roof'&&Math.abs(p.x-x)<=1&&Math.abs(p.y-y)<=1)
 if(!roof)return null
 const walls=new Set(),doors=new Set()
 let floor=false
 for(const p of list){
  if(p.broken||p.level||p.x!==roof.x||p.y!==roof.y)continue
  if(p.kind==='wall')walls.add(p.rot)
  if(p.kind==='door')doors.add(p.rot)
  if(p.kind==='floor')floor=true
 }
 const sand=roof.sand||0
 const hangar=floor&&walls.size>=3&&doors.size>0
 return {inside:true,sand,hangar,store:hangar&&sand>=.08,...protection(walls.size,sand)}
}

// Major opaque surfaces in world coordinates, for physical solar rays. A
// glass wall is open optically. Fine framing and reflections are omitted.
const sightCache=new WeakMap()
export const habitatProfile=w=>w.heavy?.length?
 [w.habitats?.map(h=>h.inflate),w.terrain?.rev,...w.heavy.map(t=>[t.x,t.y,t.a,t.ready,t.progress,t.stretches?.map(s=>s.course)])].join('/'):
 w.habitats?.map(h=>h.inflate).join(',')
export function buildingBoxes(w){
 if(!w.buildings?.length&&!w.habitats?.length&&!w.heavy?.length)return null
 const saved=sightCache.get(w),profile=habitatProfile(w)
 if(saved&&saved.rev===w.rev&&saved.buildings===w.buildings?.length&&saved.profile===profile)return saved.boxes
 const boxes=[]
 for(const p of w.buildings||[]){
  if(p.broken)continue
  const {x,y,z,kind:k}=p
  if(k==='roof')boxes.push([x-1,y-1,z+3,x+1,y+1,z+3.06+p.sand])
  if(k==='floor'||k==='base')boxes.push([x-1,y-1,z-.06,x+1,y+1,z])
  if(k==='wall'&&p.material!=='glass'||k==='door'||k==='post'||k==='beam'){
   const post=k==='post',height=k==='beam'?.16:k==='door'?.6:3
   const [dx,dy]=quarter(post?-1:0,-1,p.rot)
   const a=post||p.rot%2?.06:1,b=post||!(p.rot%2)?.06:1
   boxes.push([x+dx-a,y+dy-b,z+3-height,x+dx+a,y+dy+b,z+3])
  }
  if(k==='crane')boxes.push([x-.32,y-.32,z,x+.32,y+.32,z+12])
 }
 for(const h of w.habitats||[])if(!h.home)boxes.push([h.x-.91,h.y-.91,h.z,h.x+.91,h.y+.91,h.z+.75+2.05*h.inflate])
 for(const t of w.heavy||[])if(t.ready||t.installedKg){
  const {x,y}=t,z=ground(x,y,w),p=t.ready?1:t.progress
  if(t.kind==='shop'){
   // The portal is open. Only the legs, bridge rails, furnace,
   // mill and cooling bank are opaque to the power solver.
   for(const a of [-5.61,5.61]){
    for(let i=0;i<5;i++)if(p>.117+i*.063){
     const b=x-8.6+4.3*i
     boxes.push([b-.16,y+a-.16,z,b+.16,y+a+.16,z+8])
    }
    if(p>.418)boxes.push([x-9,y+a-.25,z+7.4,x+9,y+a+.25,z+8])
   }
   if(p>.557)boxes.push([x+3,y-1.6,z,x+6.2,y+1.6,z+4.5])
   if(p>.698)boxes.push([x-8.2,y-5.6,z,x+8.2,y-5.3,z+3])
   if(p>.829)boxes.push([x-5,y-2,z,x,y+1,z+3])
  }else if(t.kind==='tower'){
   // The cab is built low and rides up on the growing shaft.
   const up=3.2+24.4*Math.min(1,Math.max(0,(p-.4)/.5))
   boxes.push([x-2.5,y-2.5,z,x+2.5,y+2.5,z+3.1*Math.min(1,p*5)])
   if(p>.4)boxes.push([x-1.3,y-1.3,z+3,x+1.3,y+1.3,z+up])
   if(p>.2)boxes.push([x-3.4,y-3.4,z+up,x+3.4,y+3.4,z+up+3.3])
  }else if(t.kind==='nuclear'){
   const c=Math.cos(t.a),s=Math.sin(t.a),q=nuclearSpec(t)
   // Upright boxes round each turned part. Long parts are cut in cubes.
   const solid=(u,v,hx,hy,lo,hi)=>{
    const n=Math.max(1,Math.round(hx/hy)),k=hx/n,e=Math.abs(k*c)+Math.abs(hy*s),g=Math.abs(k*s)+Math.abs(hy*c)
    for(let i=0;i<n;i++){const U=u-hx+k*(2*i+1),X=x+U*c-v*s,Y=y+U*s+v*c;boxes.push([X-e,Y-g,z+lo,X+e,Y+g,z+hi])}
   }
   solid(0,0,6,1.1,0,p>.42?3.1:1.1)
   if(p>.86||t.ready)for(const [u,v] of wingPlaces(q.wings))solid(u,.62*v,1.3,.3,3,wingTop(q))
   if(t.box&&p>.5)solid(...t.box,1.5,.9,0,1.7)
  }else if(t.kind==='fusionPlant'){
   const top=z+6.6*Math.min(1,p*1.4)
   boxes.push([x-20.6,y-6.6,z,x-3.4,y+6.6,top],[x-21.9,y-1,z,x-20.6,y+1,z+3])
   if(p>.3)boxes.push([x-.6,y-.8,z,x+13.4,y+.8,z+4.4],[x-.6,y-3.1,z,x+9.4,y-1.9,z+2.3],[x+14.2,y-1.2,z,x+20.4,y+1.2,z+2.4])
   if(p>.86||t.ready)for(const s of [-1,1])boxes.push([x-3,y+4.9*s-.4,z+1.8,x+21.8,y+4.9*s+.4,z+18.2])
   if(t.box&&p>.5)boxes.push([x+t.box[0]-1.5,y+t.box[1]-.9,z,x+t.box[0]+1.5,y+t.box[1]+.9,z+1.7])
  }else if(t.kind==='fusionLab'){
   boxes.push([x-3.4,y-.9,z,x+3.4,y+.9,z+2.4*Math.min(1,p*2)])
   if(p>.4)boxes.push([x-3.6,y-3,z,x+2.6,y-1.9,z+2.2])
   if(p>.7)boxes.push([x-2,y+2.7,z,x+2,y+3.1,z+4.6])
  }else if(t.kind==='heliumMill'){
   boxes.push([x+4.4,y-1.6,z,x+7.9,y+1.6,z+2],[x-6,y-1.2,z,x+1.6,y+1.2,z+4.2*Math.min(1,p*2)])
   if(p>.4)boxes.push([x-.6,y-1.2,z,x+2.4,y+1.2,z+7.6],[x-5.6,y-4.2,z,x+1,y-2.2,z+3])
  }else if(t.boxes){
   if(p>.1)for(const [i,[u,v,a,b]] of t.boxes.entries())if(i<p*t.boxes.length)boxes.push([x+u-a,y+v-b,z,x+u+a,y+v+b,z+2.4])
  }
  else if(t.kind==='depot'){
   for(const [u,v,r,h] of DEPOT_TANKS)if(p>.4)boxes.push([x+u-r,y+v-r,z,x+u+r,y+v+r,z+h])
  }else if(t.kind==='home'){
   boxes.push([x-2,y-2,z,x+2,y+2,z+2.7*Math.min(1,p*3)])
   if(p>.34)boxes.push([x-2.9,y-2.9,z+2.7,x+2.9,y+2.9,z+2.7+5.2*(p-.34)/.66])
   if(p>.9)boxes.push([x-1.1,y-10,z,x+1.1,y-3,z+2.7])
  }else if(t.kind==='shelter'){
   // Steps of the wall, two metres high, on every stretch.
   if(t.ready)for(let i=0;i<t.units;i++)for(let a=0,top=shellHeight(t,i);a<top;a+=2){
    const b=Math.min(top,a+2),r=shellWidth((a+b)/2),u=x+place(t,i),L=stretch(t)/2
    boxes.push([u-L+(i===0?8.6-r:0),y-r,z+a,u+L-(i===t.units-1?8.6-r:0),y+r,z+b])
   }
  }else if(t.kind!=='lights'){
   const c=Math.cos(t.a||0),s=Math.sin(t.a||0)
   for(const a of [-4.1,0,4.1])if(!a||p>(a>0?.695:.904)){
    const b=a?.9:2.4,d=a?1.75:2.25
    const u=Math.abs(c)*b+Math.abs(s)*d,v=Math.abs(c)*d+Math.abs(s)*b
    boxes.push([x+c*a-u,y+s*a-v,z,x+c*a+u,y+s*a+v,z+(a?1.8:2.5)])
   }
  }
 }
 sightCache.set(w,{rev:w.rev,buildings:w.buildings?.length,profile,boxes})
 return boxes
}
