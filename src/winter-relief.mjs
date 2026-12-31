import * as T from 'three'
import {MOON} from './physics.mjs'
import {ground,NEAR_ICE,terrainDelta} from './terrain.mjs'
import {elevation,regionalElevation} from './lola.mjs'
import {faceNormals,fitTourSurface,N} from './ground-grid.mjs'
import {reliefSampler} from './rough.mjs'
import {regionalShell,transition,lastMoving,joinRows} from './future-ridges.mjs'

// Attach to the outermost 128 intervals per side of the 768 m working
// mesh. The nearest row has exactly the same coordinates and elevations.
// Apply only the *additional* curvature beyond that common boundary.
const segments=128,count=segments*4,start=768,last=6400
// Bilinear LOLA elevations have derivative jumps every 20 m. At a grazing
// sun angle even one 0.5 m elevation step would draw a sharp grid on a
// wide shot. Average the diffuse *normal* across a source pixel. Retain
// geometric normals on all visible procedural relief and edited soil.
// This leaves heights, silhouette, shadow casters and pick rays unchanged.
export function surveySlope(x,y,out,i,height=elevation,half=10){
 out[2*i]=(height(x-half,y)-height(x+half,y))/(2*half)
 out[2*i+1]=(height(x,y-half)-height(x,y+half))/(2*half)
}
// slopes: worked out beforehand with surveySlope, for every vertex.
export function surveyNormals(geometry,height=elevation,slopes){
 const own=slopes||new Float64Array(2)
 const {position:p,normal:n,disturbed}=geometry.attributes
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),y=p.getY(i)
  if(disturbed.getX(i)!==0)continue
  const outside=Math.min((x+2)**2+y*y-22**2,
   (x-NEAR_ICE.x)**2+(y-NEAR_ICE.y)**2-NEAR_ICE.r**2)
  if(outside<=0)continue
  const f=Math.min(1,outside/(32**2-22**2))
  if(!slopes)surveySlope(x,y,own,0,height)
  const a=own[slopes?2*i:0],b=own[slopes?2*i+1:1]
  const z=n.getZ(i)
  if(z<=0)continue
  const dx=a*f+n.getX(i)*(1-f)/z,dy=b*f+n.getY(i)*(1-f)/z
  const k=1/Math.sqrt(1+dx*dx+dy*dy)
  n.setXYZ(i,k*dx,k*dy,k)
 }
 n.needsUpdate=true
}

// The fine working rows and the distant rings use different spacing.
// Fade out the rim with the bowl before either becomes sub-grid.
export function reliefSpacing(r){
 return r<=13?.10:r<=48?.63:r<100?2:r<600?Math.max(4,r/64):12
}

// A narrow rim can pass exactly between two stretched rows. Fit its
// midpoint as well as the two vertices to keep it from disappearing.
// No correction is made on the working lattice or at the shared seam.
function fitRims(position,base,relief,sample,residual){
 const edge=N*(N-1),m=(N-1)/2
 residual.fill(0)
 for(let i=0;i<edge;i++){
  if(i%N===N-1||!relief[i]&&!relief[i+1]&&!relief[i+N]&&!relief[i+N+1])continue
  const x=position.getX(i),y=position.getY(i)
  const dx=position.getX(i+1)-x,dy=y-position.getY(i+N)
  if(dx<.11&&dy<.11)continue
  const mid=sample(x+dx/2,y-dy/2,1.26)
  const err=mid-(relief[i+1]+relief[i+N])/2
  residual[i+1]+=err*.32
  residual[i+N]+=err*.32
 }
 for(let i=N;i<edge;i++){
  if(!residual[i])continue
  const r=Math.max(Math.abs(i%N-m),Math.abs(Math.floor(i/N)-m))
  if(r<=130||r===m)continue
  const dz=Math.max(-.05,Math.min(.05,residual[i]))
  relief[i]+=dz
  base[i]+=dz
  position.setZ(i,base[i])
 }
}

// The geometric slope of the procedural part is added to the filtered
// LOLA slope. Using vertex differences avoids another four terrain scans.
function localSlopes(p,relief,slopes){
 const cell=N*N
 for(let i=0;i<cell;i++){
  const left=i%N?i-1:i,right=i%N<N-1?i+1:i
  const top=i<N?i:i-N,bottom=i>=cell-N?i:i+N
  slopes[2*i]+=(relief[left]-relief[right])/(p.getX(right)-p.getX(left))
  slopes[2*i+1]+=(relief[bottom]-relief[top])/(p.getY(top)-p.getY(bottom))
 }
 // Solve dz = dx*gx + dy*gy along the side and across the two rings.
 for(let i=cell;i<p.count-count;i++){
  const j=(i-cell)%count,a=j?i-1:i+count-1,b=j<count-1?i+1:i-count+1
  const u=i<cell+count?i:i-count,v=i+count
  const dx=p.getX(b)-p.getX(a),dy=p.getY(b)-p.getY(a),dz=relief[b]-relief[a]
  const ex=p.getX(v)-p.getX(u),ey=p.getY(v)-p.getY(u),ez=relief[v]-relief[u]
  const det=dx*ey-ex*dy
  slopes[2*i]+=(dy*ez-ey*dz)/det
  slopes[2*i+1]+=(ex*dz-dx*ez)/det
 }
}

// Prepare the next 10 m shift off the live mesh. A fixed number of
// vertices per draw makes the changeover independent of CPU speed.
// On a teleport the same operations run immediately, in the same order.
export function terrainSurvey(mesh,xy,grade){
 const draft=new T.BufferGeometry().setIndex(mesh.index)
 const count=mesh.attributes.position.count
 for(const [name,n] of [['position',3],['normal',3],['uv',2],['disturbed',1]])
  draft.setAttribute(name,new T.BufferAttribute(new Float32Array(n*count),n))
 const {position,uv,normal}=draft.attributes
 const base=new Float32Array(count),slopes=new Float32Array(2*count)
 // Heights repeat at every 10 m handoff. Sample the normals on a
 // fixed world grid so a coarse radial triangle never defines the
 // illumination of a bank or moves a band of light with the observer.
 const stride=512,values=new Float32Array(stride**2),tags=new Int32Array(stride**2).fill(-1)
 function level(i,j){
  const k=(i&511)+stride*(j&511),tag=i+65536*j
  if(tags[k]!==tag){
   tags[k]=tag
   values[k]=grade(i,j)
  }
  return values[k]
 }
 function derivative(i,j,s){
  return (level(i-(s===1?1:0),j-(s===1?0:1))-level(i+(s===1?1:0),j+(s===1?0:1)))*.5
 }
 function incline(i,x,y){
  const a=Math.floor(x),b=Math.floor(y),u=x-a,v=y-b
  for(let j=0;j<2;j++){
   const step=j?stride:1
   const l=derivative(a,b,step),r=derivative(a+1,b,step)
   const q=derivative(a,b+1,step),t=derivative(a+1,b+1,step)
   slopes[2*i+j]=(l+u*(r-l))*(1-v)+(q+u*(t-q))*v
  }
 }
 let job,delta,relief,sample,residual,seed=''
 return (x0,y0,w,immediate=false,headset=false)=>{
  const t=w?.terrain,hits=t?.impacts?.length||0
  const rough=!grade&&t?.rough,identity=rough?JSON.stringify(rough):''
  // The excursion is wholly outside both landing-site transitions.
  // There surveyNormals replaces the *entire* geometric normal by the
  // normalised survey slope. Do this once, in the same batch as heights.
  const remote=!!(headset&&grade&&Math.abs(y0)>start+64)
  if(!job||job.x!==x0||job.y!==y0||job.remote!==remote||job.identity!==identity){
   job={x:x0,y:y0,i:0,dz:t?.dz,revision:t?.rev,hits,remote,identity}
   if(rough)relief??=new Float32Array(count)
   if(identity!==seed){seed=identity;sample=rough?reliefSampler(rough):null}
   if(hits)job.delta=delta??=new Float64Array(count)
  }
  // An excavation or impact during the move makes the pending cuts
  // obsolete. Keep the immutable survey and resample edits at commit.
  if(job.dz!==t?.dz||job.revision!==t?.rev||job.hits!==hits)job.delta=null
  if(job.i<count){
   // Beyond the cache every graded vertex can take five full surveys.
   // Bound this part separately so it cannot consume an entire XR beat.
   const step=remote?(job.far?1920:job.outer?1280:5184):grade?5400:16000
   const end=immediate?count:Math.min(count,job.i+step)
   for(;job.i<end;job.i++){
    const i=job.i,x=x0+xy[2*i],y=y0+xy[2*i+1]
    const radius=grade||rough?Math.max(Math.abs(x-x0),Math.abs(y-y0)):0
    const outer=radius>=155
    if(remote&&outer&&!job.outer&&!immediate){job.outer=true;break}
    if(remote&&radius>=306)job.far=true
    const raw=ground(x,y)
    if(rough){
     relief[i]=sample(x,y,2*reliefSpacing(radius))
     base[i]=raw+relief[i]
    }else base[i]=grade?grade(x,y,raw):raw
    if(grade&&!outer)incline(i,x,y)
    else if(grade&&radius<300){
     // Widen the derivative with the sample pitch. A sudden switch
     // from 2 to 20 m across one ring outlined it at grazing incidence.
     const t=(radius-156)/(300-156)
     surveySlope(x,y,slopes,i,grade,1+9*t*t*(3-2*t))
    }else if(grade&&base[i]!==Math.fround(raw))surveySlope(x,y,slopes,i,grade)
    else surveySlope(x,y,slopes,i)
    if(remote){
     const a=slopes[i*2],b=slopes[i*2+1],k=1/Math.sqrt(1+a*a+b*b)
     normal.setXYZ(i,k*a,k*b,k)
    }
    position.setXYZ(i,x,y,base[i])
    uv.setXY(i,x/140+.5,y/140+.5)
    // Match terrainDelta on the float32 positions used by the live mesh.
    if(job.delta)job.delta[i]=terrainDelta(position.getX(i),position.getY(i),w)
   }
   if(!immediate)return null
  }
  if(grade&&!job.fitted){
   fitTourSurface(base,position)
   job.fitted=true
   if(!immediate)return null
  }
  if(!remote&&!job.faces){
   if(rough){
    fitRims(position,base,relief,sample,residual??=new Float32Array(N*N))
    localSlopes(position,relief,slopes)
   }
   faceNormals(draft)
   job.faces=true
   if(!immediate)return null
  }
  if(!job.ready){
   if(!remote)surveyNormals(draft,undefined,slopes)
   draft.computeBoundingSphere()
   job.ready=true
   if(!immediate)return null
  }
  const result={x:x0,y:y0,position,normal,uv,base,slopes,bounds:draft.boundingSphere,delta:job.delta}
  job=null
  return result
 }
}
// The staged survey takes under 100 frames, or 5.8 m at 15 km/h and
// 72 Hz. On a bend, aim one handoff ahead in both axes. Waiting
// for each axis to cross 5 m separately can force a second full
// rebuild before its draft is ready. Only the grid is predicted.
export function surveySchedule(survey,distant,background){
 let staging,lastX,lastY,land=''
 const snap=x=>Math.round(x/10)*10
 return (w,ox,oy,goal,wide,headset)=>{
  const {x,y}=goal,range=(a,b)=>Math.max(Math.abs(x-a),Math.abs(y-b))
  const profile=w.terrain?.rough?JSON.stringify(w.terrain.rough):''
  if(profile!==land){
   land=profile
   staging=null
   lastX=x;lastY=y
   return survey(snap(x),snap(y),w,true,headset)
  }
  const far=range(ox,oy),dx=x-(lastX??x),dy=y-(lastY??y)
  lastX=x;lastY=y
  const parallel=background?.ready&&wide&&w.treads&&!w.terrain.rev&&!w.terrain.impacts?.length
  if(!(headset||parallel)||far>11){
   staging=null
   return far>6?survey(snap(x),snap(y),w,far>11,headset):null
  }
  if(!staging){
   const leaving=(x-ox)*dx+(y-oy)*dy>0
   if(far<=6&&!(far>2.5&&leaving))return null
   const k=Math.min(144,6.7/Math.max(.0001,Math.hypot(dx,dy)))
   const a=snap(x+k*dx),b=snap(y+k*dy)
   if((a!==ox||b!==oy)&&range(a,b)<11)staging={x:a,y:b}
   else if(far>6)staging={x:snap(x),y:snap(y)}
   else return null
  }
  if(parallel){
   const {x:a,y:b}=staging
   if(!staging.grid)staging.grid=background.poll(a,b)
   // Don't move the observer's high-resolution patch early just because
   // the worker finished early. Recheck the predicted corner at handoff.
   if(!staging.grid||far<5)return null
   const {grid}=staging
   staging=null
   return far<9&&range(a,b)>far+1?null:grid
  }
  if(wide)distant.prime(staging.x,staging.y,w)
  const next=survey(staging.x,staging.y,w,false,true)
  if(!next)return null
  staging=null
  // Keep the current grid if the route turned back during the draft.
  return far<9&&range(next.x,next.y)>far+1?null:next
 }
}
export function distantLevel(x,y,r){
 return ground(x,y)-(x*x+y*y)*(1-(start/r)**2)/(2*MOON.radius)
}
export function distantRelief(terrain,grade){
 let mesh,lastX,lastY,index,workRev,pending,draft
 function* build(x0,y0,w,staged){
  const shell=grade&&regionalShell(),end=shell?lastMoving:last
  const rows=1+(1280-start)/16+(end-1280)/64+(shell?joinRows:0)
  const vertices=rows*count+(shell?shell.xyz.length/3:0)
  const position=draft?.attributes.position.array??new Float32Array(vertices*3)
  const uv=draft?.attributes.uv.array??new Float32Array(vertices*2)
  const indices=index??new Uint16Array((rows-1)*count*6+(shell?shell.indices.length:0))
  let row=0
  for(let r=start;r<=end+(shell?64*joinRows:0);r+=r<1280?16:64){
   for(let i=0;i<count;i++){
    const d=(2*(i%segments)/segments-1)*r
    const a=i<segments?d:i<2*segments?r:i<3*segments?-d:-r
    const b=i<segments?r:i<2*segments?-d:i<3*segments?-r:d
    let x=x0+a,y=y0+b
    const p=row+i
    let z
    if(r>end){
     const step=(r-end)/64,point=transition(x0,y0,i,step)
     x=point[0];y=point[1]
     const raw=ground(x,y)
     z=grade(x,y,raw)+(regionalElevation(x,y)-raw)*step/joinRows-point[2]
    }else z=grade?grade(x,y,ground(x,y))-(a*a+b*b)*(1-(start/r)**2)/(2*MOON.radius):distantLevel(x,y,r)
    position[3*p]=x;position[3*p+1]=y;position[3*p+2]=z+(w?.terrain?.works?terrainDelta(x,y,w):0)
    uv[2*p]=x/140+.5;uv[2*p+1]=y/140+.5
    if(!row||index)continue
    const q=row+(i+1)%count,k=6*(p-count)
    indices[k]=p-count;indices[k+1]=q-count;indices[k+2]=indices[k+3]=p
    indices[k+4]=q-count;indices[k+5]=q
   }
   row+=count
   if(staged&&row%(count*12)===0)yield
  }
  if(shell){
   position.set(shell.xyz,row*3)
   for(let k=row;k<vertices;k++){
    uv[2*k]=position[3*k]/140+.5
    uv[2*k+1]=position[3*k+1]/140+.5
   }
   if(!index)for(let i=0;i<shell.indices.length;i++)indices[6*(row-count)+i]=row-count+shell.indices[i]
  }
  index=indices
  const result=draft??new T.BufferGeometry()
  if(!draft){
   result.setAttribute('position',new T.BufferAttribute(position,3))
   result.setAttribute('uv',new T.BufferAttribute(uv,2))
   result.setAttribute('normal',new T.BufferAttribute(new Float32Array(position.length),3))
   result.setAttribute('disturbed',new T.BufferAttribute(new Float32Array(position.length/3),1))
   result.setAttribute('bedForm',new T.BufferAttribute(new Float32Array(4*position.length/3),4))
   result.setIndex(new T.BufferAttribute(indices,1))
  }
  faceNormals(result)
  if(staged){yield;result.computeBoundingSphere()}
  return result
 }
 function join(result){
  // The shared row is duplicated in the two draw calls. Copy its
  // optically filtered lighting normals in the same clockwise order.
  // Otherwise grazing sunlight outlines the join at 768 m.
  const near=terrain.geometry?.attributes.normal
  if(near)for(let i=0;i<count;i++)result.attributes.normal.copyAt(i,near,near.count-count+i)
 }
 // During a continuous ride prepare the far horizon in parallel with
 // the next working grid. The current mesh stays visible until both
 // grids can change together. A seek still completes synchronously.
 function prime(x,y,w){
  if(!pending||pending.x!==x||pending.y!==y||pending.t!==w.terrain)
   pending={x,y,t:w.terrain,source:build(x,y,w,true)}
  if(!pending.geometry)pending.geometry=pending.source.next().value
 }
 // The annulus can obscure the Sun from any ground view. It never
 // accepts construction picks beyond the editable terrain.
 function display(show,x,y,w,incoming){
  if(mesh)mesh.visible=show
  const rev=w?.terrain?.works?.some(e=>Math.max(Math.abs(e.x-x)+e.width/2,Math.abs(e.y-y)+e.height/2)>=start)?w.terrain.workRev:0
  if(show&&(!mesh||lastX!==x||lastY!==y||workRev!==rev)){
   workRev=rev
   let geometry
   if(incoming&&mesh&&!rev){
    // Topology never changes. Keep the GPU buffers and the VAO, swap
    // only the three surveyed arrays. The shared row is already joined.
    const g=mesh.geometry
    for(const name of ['position','normal','uv']){
     g.attributes[name].array=incoming[name]
     g.attributes[name].needsUpdate=true
    }
    g.boundingSphere=incoming.bounds
    pending=null;lastX=x;lastY=y
    return
   }
   if(pending&&pending.x===x&&pending.y===y&&pending.t===w?.terrain&&!rev){
    while(!pending.geometry)prime(x,y,w)
    geometry=pending.geometry
   }else geometry=build(x,y,w,false).next().value
   pending=null
   join(geometry)
   if(!mesh){
    mesh=new T.Mesh(geometry,terrain.material)
    mesh.customDepthMaterial=terrain.customDepthMaterial
    mesh.castShadow=mesh.receiveShadow=true
    terrain.add(mesh)
    // A synchronous seek follows exactly the same survey as before.
    // In the headset reserve one CPU draft to keep the GPU mesh live.
    mesh.userData.visitGeometry=session=>{
     if(draft)return
     draft=new T.BufferGeometry().setIndex(mesh.geometry.index)
     for(const name of ['position','normal','uv'])draft.setAttribute(name,mesh.geometry.attributes[name].clone())
     session?.addEventListener('end',()=>{draft=undefined;pending=null},{once:true})
    }
   }else if(geometry===draft){
    const g=mesh.geometry
    for(const name of ['position','normal','uv']){
     const a=g.attributes[name],b=draft.attributes[name],old=a.array
     a.array=b.array;b.array=old;a.needsUpdate=true
    }
    g.boundingSphere=draft.boundingSphere
    draft.boundingSphere=null
   }else{
    mesh.geometry.dispose()
    mesh.geometry=geometry
   }
   lastX=x;lastY=y
  }
 }
 return Object.assign(display,{prime})
}
