import {BufferAttribute,InstancedMesh,IcosahedronGeometry,MeshStandardMaterial,Matrix4,Vector3} from 'three'
import {EXCAVATOR as spec,machine} from './heavy.mjs'
import {wheelsOf} from './heavy-seat.mjs'
import {SCALE,STRIDE,paved} from './terrain.mjs'
import {worksDelta,face,faceAtMass} from './earthworks.mjs'
import {SOIL} from './physics.mjs'
import {N,centreChanges} from './ground-grid.mjs'
import {trackRange} from './track-surface.mjs'

const mid=(N-1)/2
const sat=x=>Math.min(1,Math.max(0,x))
const smooth=x=>x*x*(3-2*x)
const pulse=x=>sat(1-x*x)**2

// Height after unloading. wheel() uses mean stress over b sqrt(D z),
// which is 2/3 of peak stress for n=1. The 5 mm boot limit does not
// apply to the whole 800 mm wide bed.
export function rutDepth(pa){
 return Math.min(.042,.48*(1.5*pa/(SOIL.kc/spec.b+SOIL.kphi))**(1/SOIL.n))
}

// A travelling patch replaces (never adds to) the old bed. Ease the
// depressed surface up to the leading and trailing arcs of the wheel.
export function contactBed(old,u,v,h,D=spec.D,b=spec.b){
 const x=Math.abs(u),y=Math.abs(v),r=Math.sqrt(h*(D-h))
 const edge=y-b/2,rim=Math.min(.027,h*.44)
 const side=pulse((edge-.086)/.133)*sat((r+.32-x)*5)
 const end=pulse((x-r-.078)/.147)*sat((.09-edge)*8)
 // Two neighbouring grousers share a short, flattened contact patch.
 const sunk=-Math.max(0,h-Math.max(0,u*u-(.085*D/spec.D)**2)/D)
 const f=smooth(sat((.004-edge)/.105))*smooth(sat((r+.086-x)/.158))
 const z=old+f*(sunk-old)
 return Math.max(z,rim*Math.max(side,end)*(.9+.1*Math.sin(37*v+21*u))-.10*(1-sat(4*(side+end))))
}

// The displayed height of a tipped load varies within the envelope of
// the bank. Adjacent loads overlap. The short wavelengths break up the
// bare creases without adding another excavation or changing its volume.
function hash(i,j){
 let h=Math.imul(i,73856093)^Math.imul(j,19349663)
 h=Math.imul(h^(h>>>15),0x7feb352d)
 return ((h^(h>>>16))>>>0)/4294967296
}
function noise(x,y){
 const a=Math.floor(x),b=Math.floor(y),u=smooth(x-a),v=smooth(y-b)
 return (1-v)*((1-u)*hash(a,b)+u*hash(a+1,b))+v*((1-u)*hash(a,b+1)+u*hash(a+1,b+1))-.5
}
export function brokenBed(x,y,z){
 const h=Math.abs(z)
 if(!h)return 0
 const a=noise(.71*x,.69*y),b=noise(2.3*x+.6*y,2.43*y-.45*x)
 const fines=noise(6.07*x,5.88*y)
 const toe=pulse((h-.052)/.09)
 return sat(h/.044)*(z>0?
  .063*a+.019*b+.006*fines+.012*toe:
  .009*a+.005*b+.003*fines+toe*(.022*a+.018*b))
}

// A saved maximum carries no encoder phase. Estimate the axis of an
// isolated track from the second angular moment of the occupied arc.
// At a crossing this tends to zero, leaving a smoother compacted bed.
const probes=Array.from({length:20},(_,i)=>{
 const a=i*Math.PI/10,c=Math.cos(a),s=Math.sin(a)
 return {x:Math.round(5*c),y:Math.round(5*s),c,s,u:c*c-s*s,v:2*s*c}
})
function orientation(b,n,k,attr,i){
 let x=0,y=0,a=0,d=0
 for(const q of probes)if(b[k+q.x+n*q.y]>80){
  x+=q.u;y+=q.v;a+=q.c;d+=q.s
 }
 attr.setY(i,x/6);attr.setZ(i,y/6)
 attr.setW(i,Math.min(.42,.066*Math.sqrt(a*a+d*d)))
}

// A visual layer on the same triangles that throw the shadows. Never
// feed the visual offset back through ground(), or subtract it twice at
// a hub. Only the changed rows and the swept contact patches need work.
// A bilinear survey and a pair of drawn triangles have different
// interiors. Restore the surveyed height at the actual wheel centre.
export function seatOffset(x,y,height,w){
 const i=Math.floor(x*SCALE),j=Math.floor(y*SCALE)
 const u=x*SCALE-i,v=y*SCALE-j
 const at=(a,b)=>height((i+a)/SCALE,(j+b)/SCALE,w)
 const plain=(1-Math.max(u,v))*at(0,0)+Math.min(u,v)*at(1,1)+
  (u>v?(u-v)*at(1,0):(v-u)*at(0,1))
 return Math.min(.048,Math.max(-.048,height(x,y,w)-plain))
}
export function workingSurface(g,marks,height){
 const {position:p}=g.attributes
 const bed=new BufferAttribute(new Float32Array(p.count*4),4)
 g.setAttribute('bedForm',bed)
 // Bin the centres of successive 12 t loads in world coordinates.
 // A fixed upper bound prevents a very deep project from allocating
 // millions of markers. At that scale, merge neighbouring loads.
 const piles=new Map()
 let stamps=''
 function tips(){
  const fills=works?.filter(e=>e.fill&&e.kg>0)||[]
  const state=fills.map(e=>[e.x,e.y,e.width,e.height,e.depth,e.grade,Math.floor(e.kg/spec.limit+.5)]).join()
  if(stamps===state)return
  stamps=state;piles.clear()
  for(const e of fills){
   const step=spec.limit*Math.max(1,Math.ceil(e.total/(4096*spec.limit)))
   for(let kg=step*.5;kg<=e.kg;kg+=step){
    const q=faceAtMass(e,kg)
    for(let i=Math.floor((q.x-2)/3);i<=Math.floor((q.x+2)/3);i++)
     for(let j=Math.floor((q.y-2)/3);j<=Math.floor((q.y+2)/3);j++){
      const k=i+j*STRIDE
      if(!piles.has(k))piles.set(k,[])
      piles.get(k).push(q)
     }
   }
  }
 }
 const {data:b,width:n}=marks.texture.image
 let last,rev,ox,oy,wheels=[],works,tracks=false,fronts=[],veneer,footings,onSlab,contactCells
 function begin(w,x,y,changes,reset,headset=false){
  const t=w.terrain,now=[],tRev=t.rev
  footings=w.footings?.filter(e=>Math.abs(x-e.x)<e.radius+49&&Math.abs(y-e.y)<e.length/2+49)
  const dirty=w.treads?(contactCells??=centreChanges()).reset():new Set(),had=tracks
  works=t.works?.filter(e=>Math.abs(x-e.x)<=e.width/2+49&&Math.abs(y-e.y)<=e.height/2+49)
  tips()
  fronts=works?.filter(e=>!e.fill&&e.kg<e.total&&e.at).map(e=>({...face(e),pitch:e.pitch}))
  tracks=!!w.treads||!!w.heavy?.some(t=>machine(t))
  veneer=w.treads?.layer
  onSlab=w.treads?.onSlab
  if(w.treads)for(const q of w.treads.contacts){
   if(Math.max(Math.abs(q.x-x),Math.abs(q.y-y))<14)now.push(q)
  }
  // A supplied wheel list already includes any visible drum excavator.
  if(!w.treads)for(const t of w.heavy||[]){
   const m=machine(t)
   if(!m||t.fallen||!t.ready&&t.progress<.122||paved(w,t.x,t.y))continue
   const c=Math.cos(t.a||0),s=Math.sin(t.a||0)
   let i=0
   for(const {u,v,lift:up} of wheelsOf(t)){
    if(up)continue
    if(!t.ready&&t.progress<.122+.083*i++)continue
    const X=t.x+u*c-v*s,Y=t.y+u*s+v*c
    if(Math.max(Math.abs(X-x),Math.abs(Y-y))<14){
     const last=wheels[now.length]
     const same=last&&last.x===X&&last.y===Y&&last.rev===tRev&&last.dz===w.terrain.dz
     const lift=same?last.lift:height?seatOffset(X,Y,height,w):0
     now.push({x:X,y:Y,c,s,h:t.sink||.034,lift,rev:tRev,dz:w.terrain.dz,...(m===spec?{}:{D:m.D,b:m.b})})
    }
   }
  }
  let full=(tracks||had)&&(reset||last!==t.pressure||had!==tracks||x!==ox||y!==oy||
    rev!==t.trackRev&&(changes?.from!==rev||changes.to!==t.trackRev))
  const mark=(a,d,r,h=r)=>{
   const lo=Math.max(-130,a-r),hi=Math.min(130,a+r)
   for(let j=Math.max(-130,d-h);j<=Math.min(130,d+h);j++)
    for(let i=lo;i<=hi;i++)dirty.add(mid+i+N*(mid-j))
  }
  function footprint(v){
   const i=Math.round((v.x-x)*SCALE),j=Math.round((v.y-y)*SCALE)
   if(!w.treads||!v.D||!v.b||v.lift)return mark(i,j,10)
   // The side lip of contactBed ends 0.32 m beyond the wheel patch
   // and 0.219 m beyond the sidewall. Include both rotated corners
   // and the half-cell uncertainty of the rounded hub index.
   const u=Math.sqrt(v.h*(v.D-v.h))+.32,l=v.b*.5+.219
   const c=Math.abs(v.c),s=Math.abs(v.s)
   mark(i,j,Math.min(10,Math.floor((u*c+l*s)*SCALE+.51)),Math.min(10,Math.floor((u*s+l*c)*SCALE+.51)))
  }
  if(headset&&reset&&w.treads&&!footings?.length&&!works?.length&&!t.rev&&!t.impacts?.length){
   // The new grid already contains the complete unmodified survey.
   // Only a pressure sample, its four neighbours or a contact patch
   // can change it. Reuse the same write() and incremental normals as
   // for the rest of the drive, without resurveying the distant hills.
   full=false
   bed.array.fill(0)
   for(let j=-130;j<=130;j++){
    const row=((n-1)/2+j)*n+(n-1)/2
    for(let i=-130;i<=130;i++){
     const k=row+i
     if(b[k]||b[k-1]||b[k+1]||b[k-n]||b[k+n])dirty.add(mid+i+N*(mid-j))
    }
   }
   for(const v of now)footprint(v)
  }else if(!full&&tracks){
   if(rev!==t.trackRev)for(const k of [...changes.deletes,...Object.keys(changes.writes)]){
    const j=Math.round(k/STRIDE)
    mark(k-j*STRIDE-SCALE*x,j-SCALE*y,5)
   }
   for(let i=0;i<Math.max(now.length,wheels.length);i++){
    const a=wheels[i],q=now[i]
    if(a&&q&&a.x===q.x&&a.y===q.y&&a.h===q.h&&a.c===q.c&&a.s===q.s&&a.lift===q.lift)continue
    for(const v of [a,q])if(v)footprint(v)
   }
  }
  wheels=now;last=t.pressure;rev=t.trackRev;ox=x;oy=y
  return {full,dirty}
 }
 function write(i,dz){
  const x=p.getX(i),y=p.getY(i)
  const z=works?.length?worksDelta(works,x,y):0
  const u=x-ox,v=y-oy
  const edge=Math.max(Math.abs(u),Math.abs(v))
  let h=brokenBed(x,y,z),oriented=false,margin=0
  if(footings?.length&&edge<48)for(const e of footings){
   const a=Math.abs(x-e.x),b=y-e.y
   if(a>e.radius+1.45||Math.abs(b)>e.length/2+1.45)continue
   if(b<0&&e.opening&&a<e.opening.width/2+.6)continue
   const dist=Math.hypot(a,Math.max(0,Math.abs(b)-e.length/2+e.radius))-e.radius
   if(dist<-.6||dist>1.45)continue
   const bank=(.19+.18*noise(.53*x,.52*y))*pulse((dist-.08)/1.32)*smooth(sat((dist+.6)/.54))
   h+=bank+brokenBed(x,y,bank)
  }
  if(edge<48&&fronts)for(const f of fronts){
   const u=Math.abs(x-f.x),d=f.dir*(y-f.y)
   if(u>f.pitch/2+.32||Math.abs(d)>.52)continue
   // The drum pushes a bank of loose fragments across the advancing edge.
   h+=pulse((d-.12)/.33)*sat((f.pitch/2+.25-u)*3)*(.038+.031*noise(x*4,y*4))
  }
  // Round a sharp boundary over the actual mesh interval. Include
  // the neighbouring uncut row, where restoring the survey normal
  // alone would show each triangle as a step in a circular wall.
  if(works?.length&&edge<48){
   const rx=Math.abs(u)>12.95?.295:.081,ry=Math.abs(v)>12.95?.295:.081
   const e=worksDelta(works,x+rx,y)+worksDelta(works,x-rx,y)+
           worksDelta(works,x,y+ry)+worksDelta(works,x,y-ry)
   const soften=Math.max(-.038,Math.min(.038,.19*(e-4*z)))
   h+=soften*(1+.62*noise(3*x,3*y))
   // The smoothed normal reaches the next intact row. Keep this row
   // under the same granular shading as the toe, even at zero height.
   if(!z){
    const r=edge>12.85?.87:.59
    const slope=worksDelta(works,x+r,y)+worksDelta(works,x-r,y)+
                worksDelta(works,x,y+r)+worksDelta(works,x,y-r)
    margin=Math.sign(slope)*Math.min(.009,Math.abs(slope))
   }
   if(z>0){
    // Superimpose tipped loads along the completed part of the swath.
    // Keep a rounded, irregular crest even when the surveyed bed is flat.
    const swell=noise(.41*x-.16*y,.46*y+.2*x)
    const m=piles.get(Math.floor(x/3)+STRIDE*Math.floor(y/3))
    let heap=0
    if(m)for(const q of m){
     const r2=((x-q.x)/1.95)**2+((y-q.y)/1.79)**2
     heap+=sat(1-r2)**2
    }
    h+=(.03*swell+.033*(sat(heap)-.32))*sat(z/.19)
   }
   h=Math.max(-.048,Math.min(.048,h))
  }
  // Let the flank treatment continue to the last, slightly rounded
  // vertex. The undisturbed material beyond it has exactly zero weight.
  bed.setX(i,z||margin||h)
  if(tracks&&edge<=13.001){
   const k=((n-1)/2+Math.round(v*SCALE))*n+(n-1)/2+Math.round(u*SCALE)
   const pa=b[k]*trackRange/255
   const near=b[k-1]+b[k+1]+b[k+n]+b[k-n]
   const lo=Math.min(b[k-1],b[k+1],b[k+n],b[k-n])
   const hi=Math.max(b[k-1],b[k+1],b[k+n],b[k-n])
   let rut=0
   if(pa>(onSlab?9000:14000)){
    const depth=rutDepth(pa)
    // A compressed plain between overlapping runs retains less relief.
    const dense=Math.min(b[k-5],b[k+5],b[k+5*n],b[k-5*n])>80
    rut=-depth*(lo>80?dense?.69:1:.67)
    if(near>250){orientation(b,n,k,bed,i);oriented=true}
   }else if(hi>80){
    rut=Math.min(.028,.83*rutDepth(hi*trackRange/255))*(.86+.14*Math.cos(21*u+13*v))
    if(near>3*hi)rut=-.011 // a missed lattice sample inside a turn
   }
   // Over a fired slab only its loose veneer can be displaced.
   if(rut&&veneer&&(!onSlab||onSlab(x,y)))rut=Math.max(-veneer*.48,Math.min(veneer*.44,rut))
   h+=rut*sat(13.001-edge)*(1-.83*sat(6*Math.abs(z)))
   for(const q of wheels){
    const a=x-q.x,d=y-q.y
    if(Math.abs(a)<1&&Math.abs(d)<1){
     h=contactBed(h,a*q.c+d*q.s,d*q.c-a*q.s,q.h,q.D,q.b)
     h+=q.lift*smooth(sat((.112-a*a-d*d)/.09))
    }
   }
  }
  if(!oriented)bed.setY(i,0).setZ(i,0).setW(i,0)
  return dz+h
 }
 // On long triangles one derivative at a vertex can span several
 // times the width of the other one. Use equal baselines on both axes,
 // including the still undisturbed vertices just beyond the rim.
 function normals(survey,dirty){
  if(!works?.length)return
  const n=g.attributes.normal
  function round(i){
   if(i>=N*N)return
   const x=p.getX(i),y=p.getY(i)
   if(!works.some(e=>Math.abs(e.x-x)<.5*e.width+.75&&Math.abs(e.y-y)<.5*e.height+.75))return
   const edge=Math.max(Math.abs(x-ox),Math.abs(y-oy))
   const reach=(edge>12.85?.68:.4)*(1+.42*noise(x*.87,y*.92))
   const u=x+.34*noise(x*1.3,y*1.5),v=y+.36*noise(-y*1.1,x*1.2)
   const a=(worksDelta(works,u-reach,v)-worksDelta(works,u+reach,v))/(2*reach)
   const b=(worksDelta(works,u,v-reach)-worksDelta(works,u,v+reach))/(2*reach)
   const mag=Math.abs(a)+Math.abs(b)
   if(!mag)return
   // Blend the foot and shoulder. Retain local crumble on the bank.
   const t=(edge>12.85?.97:.81)*sat(mag*19)
   const k=(1-t)/Math.max(.3,n.getZ(i))
   const dx=n.getX(i)*k+(survey[i*2]+a)*t
   const dy=n.getY(i)*k+(survey[i*2+1]+b)*t
   const h=1/Math.sqrt(1+dx*dx+dy*dy)
   n.setXYZ(i,dx*h,dy*h,h)
  }
  if(dirty)for(const i of dirty)round(i)
  else for(let i=0;i<N*N;i++)round(i)
 }
 // Fresh fragments have their centres embedded in the drawn surface.
 // Limit them to the failed edges near the camera. Reuse one small
 // facet mesh for both sun and ray passes.
 function fragments(scene){
  let mesh,previous,key,count=0
  const M=new Matrix4(),scale=new Vector3(),limit=1230
  function clod(x,y,r,a,height){
   if(count>=limit)return
   M.makeRotationZ(a)
   M.scale(scale.set(1.42*r,.93*r,.81*r))
   M.setPosition(x,y,height(x,y)-.13*r)
   mesh.setMatrixAt(count++,M)
  }
  function prepare(){
   if(!mesh){
    mesh=new InstancedMesh(new IcosahedronGeometry(1),new MeshStandardMaterial({color:veneer?0x363431:0x54524f,roughness:1}),limit)
    mesh.castShadow=mesh.receiveShadow=true
    mesh.frustumCulled=false
    mesh.visible=false
    scene.add(mesh)
   }
   return mesh
  }
  function update(eye,density,height,terrain){
   const loose=wheels.some(q=>!q.layer||q.layer>=.011)
   const use=density>=2&&eye&&((works?.length||loose)&&Math.abs(eye.z-height(ox,oy))<24)
   if(!use){if(mesh)mesh.visible=false;key=null;return}
   const stamp=[ox,oy,Math.round(eye.x/3),Math.round(eye.y/3),terrain.rev,rev,
    ...wheels.flatMap(v=>[v.x,v.y,v.h,v.c,v.s])].join()
   if(previous===terrain.dz&&stamp===key)return
   previous=terrain.dz;key=stamp
   prepare()
   count=0
   // Small piles immediately outside each sidewall. Use fixed ground
   // coordinates, so that the fragments never slide along with a hub.
   for(const q of wheels){
    // A thin film on fired ground cannot break into centimetre clods.
    if(q.layer&&q.layer<.011||Math.hypot(q.x-eye.x,q.y-eye.y)>17)continue
    const side=(q.b||spec.b)/2,contact=Math.sqrt(q.h*(q.D||spec.D))
    for(let i=Math.floor(14*q.x)-12;i<=14*q.x+12;i++)for(let j=Math.floor(14*q.y)-12;j<=14*q.y+12;j++){
     const x=(i+.94*hash(i,j))/14,y=(j+.9*hash(j,i+11))/14,u=x-q.x,v=y-q.y
     const a=Math.abs(u*q.c+v*q.s),d=Math.abs(v*q.c-u*q.s)
     const f=Math.max(pulse((d-side-.077)/.121)*sat((.63-a)*4),pulse((a-contact-.09)/.123)*sat((side+.09-d)*5))
     if(f>.025)clod(x,y,(.011+.028*hash(i,j-5)**3)*Math.sqrt(f)*(q.D?Math.min(1,q.h/.042):1),6.28*hash(j-3,i),height)
    }
   }
   for(const e of works||[]){
    const radius=17
    const ax=Math.max(e.x-e.width/2-.4,eye.x-radius,ox-42),bx=Math.min(e.x+e.width/2+.4,eye.x+radius,ox+42)
    const ay=Math.max(e.y-e.height/2-.4,eye.y-radius,oy-42),by=Math.min(e.y+e.height/2+.4,eye.y+radius,oy+42)
    for(let i=Math.ceil(4*ax);i<=4*bx&&count<limit;i++)for(let j=Math.ceil(4*ay);j<=4*by;j++){
     const x=(i+hash(i,j))/4,y=(j+hash(j,i))/4
     const z=Math.abs(worksDelta(works,x,y))
     if(z>.45&&hash(i-7,j)>.052)continue
     const load=z>0?1:Math.max(Math.abs(worksDelta(works,x-.29,y)),Math.abs(worksDelta(works,x+.29,y)),
      Math.abs(worksDelta(works,x,y-.29)),Math.abs(worksDelta(works,x,y+.29)))
     if(!load)continue
     const k=((n-1)/2+Math.round((y-oy)*SCALE))*n+(n-1)/2+Math.round((x-ox)*SCALE)
     if(b[k]>60)continue
     const t=hash(i,j+19),r=.012+.061*t**4
     clod(x,y,r,6.28*hash(i,j-5),height)
     if(t>.7)clod(x+.12,y-.085,.3*r,4*t,height)
    }
   }
   mesh.count=count;mesh.visible=count>0;mesh.instanceMatrix.needsUpdate=true
  }
  update.prepare=prepare
  return update
 }
 return {begin,write,bed,fragments,normals}
}
