// Drawing dimensions in m. The load solver uses equivalent sections, not
// triangle volumes. All pieces register to the same rail plane and feet.
import * as T from 'three'
import {box as B,cyl as C,rod as R,group,tilt,loft} from './mesh.mjs'
import {pack} from './assemblies.mjs'
import {FOOT} from './sim.mjs'
import {clamp} from './physics.mjs'
import {JOINT,shapes} from './masonry.mjs'
import {archRise,tieDepth} from './structure.mjs'

const both=[-1,1],pi=Math.PI,turn=[0,pi,pi/2,-pi/2,0,0]
const clay='b4a79a',pale='d0c1aa',fired='958676',base='766960',key='f3913c'
const steel='a3acb8',brass='edb84d',tool='de511b',black='242d38'
const ceramic=[clay,base,pale,fired],ferrous=['989491','586574','c3c5c1','bdc4c8']
const atFace=(dir,draw)=>group([0,0,0],turn[dir],draw)
export const memberKey=d=>[d.metal||'stone',d.shape,d.h,d.axis,d.faces,d.overlaps,+!!d.tie,+!!d.cracked,d.fiberTie?'fiber':+!!d.localTie].join(':')

// Twin crossing treads have no screws, powered contacts or motors moulded
// into the ceramic. Leave a clear middle for the lifting spreader.
function rim(h,slab,metal){
 const [clay,base,pale,fired]=metal?ferrous:ceramic
 for(const dir of [0,1,2,3])atFace(dir,()=>{
  B(.410,0,-.031,.055,.837,.062,clay,.005)
  B(.413,0,.002,.044,.98,.008,base)
  for(const y of [-.465,0,.465])B(.413,y,.011,.032,y?.070:.791,.012,pale)
  B(.403,0,-h+.030,.032,.824,.03,fired)
 })
 for(const i of both)for(const j of both){
  const x=FOOT.offset*i,y=FOOT.offset*j
  // A relief in the bottom of each shoe straddles the intersecting
  // treads when two members are stacked vertically.
  B(x-.022*i,y-.022*j,-h+.028,.148,.148,.020,base,.021,.005)
  for(const a of [.376,.464])for(const b of [.376,.464])
   B(a*i,b*j,-h+.009,.056,.056,.018,fired,.008,.003)
  B(.413*i,.413*j,.011,.032,.032,.012,pale)
  B(.420*i,.420*j,-.048,.118,.118,.087,fired,.015,.006)
 }
 if(slab){
  for(let x=-1;x<=1;x++)for(let y=-1;y<=1;y++)
   B(.253*x,.253*y,-.009,.251,.251,.018,(x+y)%2?clay:pale,.012,.004)
 }else for(const dir of [0,2])atFace(dir,()=>{
  for(const s of both)B(.215*s,0,-.023,.028,.790,.031,fired)
 })
}

// A sliding dovetail in an open-ended vertical chase. The receiving lips
// continue below both tenons so unlike heights use the actual overlap.
function sides(d,drive){
 const [clay,base,pale,fired]=d.metal?ferrous:ceramic
 for(let dir=0;dir<4;dir++)atFace(dir,()=>{
  const n=d.faces?.indexOf(dir)??-1,[drop,depth]=d.overlaps?.[n]||[0,d.h]
  for(const sign of both)group([0,sign*.306,0],0,()=>{
   B(.441,0,-d.h/2,.016,.084,d.h-.04,base)
   B(.435,0,-d.h+.036,.052,.085,.028,clay,.005)
   for(const s of both){
    B(.464,s*.034,-d.h/2,.030,.012,d.h-.05,clay)
    B(.487,s*.028,-d.h/2,.016,.024,d.h-.05,fired)
   }
   if(n<0)return
   for(const fraction of [.1,.9]){
    const z=-drop-fraction*depth
    B(.487,0,z,.076,.028,.043,base)
    B(.535,0,z,.026,.050,.040,pale,.004)
   }
   // Shoulder either side of the driven wedge.
   for(const s of both)B(.473,.031*s,-drop-.056,.054,.016,.064,fired,.003)
  })
 })
 // Vertical splices use a pair of end keys, aligned with the bearing strips.
 for(const s of both)for(const t of both){
  B(.459*s,.040*t,-.034,.056,.018,.057,clay,.005)
  B(.459*s,.040*t,-d.h+.047,.071,.018,.049,clay,.005)
 }
 for(const [index,dir] of (d.faces||[]).entries())if(dir>=4){
  const top=dir===4
  for(const s of both){
   const z=top?0:-d.h
   const stroke=keyStroke(index*2+Number(s>0),d.faces.length,drive)
   B(.457*s,0,z+(top?-1:1)*.045*(1-stroke),.037,.054,.09,base,.006)
   B(.456*s,0,z+(top?-.042:.042),.051,.09,.051,clay,.006)
   if(!top)B(.457*s,0,-d.h/2,.016,.035,d.h-.078,fired)
  }
 }
}

function post(x,y,h,w,d=w){
 B(x,y,-h/2,w,d,h-.044,clay,.012,.006)
 for(const end of [-h+.067,-.082])B(x,y,end,w+.031,d+.031,.046,fired,.012,.005)
}

// A pair of parabolic ribs. Neighbouring blocks share a radial face.
// Recess the bevel, not the joint, so each stone still bears on the next.
function voussoirs(h){
 const {t,rise,crown}=arcProfile(h)
 const ring=(u,y,side)=>{
  const slope=2*rise*u/.4,z=crown-rise*u*u
  const dz=side*t/2/Math.hypot(1,slope)
  return [.40*u+slope*dz,y,z+dz]
 }
 for(const side of both){
  const y=.387*side
  for(let i=-4;i<=4;i++){
   const section=(u,k)=>[ring(u,y-.025+k,-1),ring(u,y+.025-k,-1),ring(u,y+.025-k,1),ring(u,y-.025+k,1)]
   const a=(2*i-1)/9,b=(2*i+1)/9
   loft([section(a,.005),section(a+.016,0),section(b-.016,0),section(b,.005)],i===0?'ce8d56':i%2?pale:clay)
   if(i&&Math.abs(i)<4){
    const [x,,z]=ring(2*i/9,y,1)
    B(x,y,(z-.035)/2,.036,.043,-z-.025,fired)
   }
  }
  for(const s of both){
   const z=crown-rise,bottom=-h+.03
   B(.402*s,y,(bottom+z)/2,.104,.080,z-bottom+.024,clay,.008)
   B(.410*s,y,z,.147,.102,.053,fired,.009)
  }
 }
}

// Sheet webs register the hollow section to the same shoes and running
// heads as the ceramic members. Seats pick up the two rail reactions.
function steelCore({h,metal}){
 const alloy='989491',polished='c3c5c1'
 for(const i of both)for(const j of both){
  B(.412*i,.412*j,-h/2,.027,.027,h-.064,alloy,.003)
 }
 if(metal==='column'){
  B(0,0,-h/2,.1,.1,h-.081,alloy,.006,.002)
  for(const z of [-h+.055,-.077]){
   B(0,0,z,.165,.165,.032,polished,.015,.006)
   for(const i of both)for(const j of both){
    R([.060*i,.060*j,z],[.413*i,.413*j,z],.014,alloy,8)
    R([.041*i,.041*j,z+(z< -h/2?.13:-.13)],[.296*i,.296*j,z],.007,polished,8)
    C(.057*i,.057*j,z+.019,.008,.006,base,6)
   }
  }
 }else{
  B(0,0,-.075,.975,.1,.1,alloy,.003,.002)
  for(const x of [-.4,0,.4]){
   B(x,0,-.075,.039,.119,.12,polished,.004,.002)
   B(x,0,-.07,.034,.824,.028,alloy,.002)
   for(const s of both){
    B(x,.404*s,-.07,.091,.054,.051,polished,.005,.002)
    C(x,.404*s,-.042,.009,.012,base,6)
   }
  }
  for(const i of both)for(const j of both){
   R([0,0,-.115],[.411*i,.411*j,-h+.046],.008,polished,8)
   R([0,.409*j,-.06],[.411*i,.411*j,-h+.046],.005,alloy,8)
  }
 }
}

function core(d){
 if(d.metal)return steelCore(d)
 const {h,shape}=d
 if(shape==='column'){
  for(const z of [-h+.050,-.071])for(const dir of [0,2])atFace(dir,()=>{
   B(0,0,z,.83,.099,.046,clay,.008)
  })
  post(0,0,h,.14)
  for(const z of [-h+.101,-.120]){
   B(0,0,z,.237,.237,.070,fired,.028,.012)
   B(0,0,z,.25,.25,.018,pale,.026)
   for(const i of both)for(const j of both)
    R([.079*i,.079*j,z],[.413*i,.413*j,z< -h/2?-h+.042:-.049],.022,clay,6)
  }
 }else if(shape==='block'){
  for(const s of both){
   post(0,.283*s,h,.600,.050)
   for(let n=0;n<4;n++)B(0,.308*s,-.105-(h-.210)*n/3,.543,.006,.008,fired)
   B(.310*s,0,-h/2,.023,.611,h-.106,fired,.009)
   for(const z of [-h+.045,-.064])B(0,.295*s,z,.822,.097,.05,pale,.009)
  }
 }else if(shape==='arch')voussoirs(h)
 else if(shape==='buttress'||shape==='corbel'){
  for(const sign of both){
   const y=.365*sign
   post(-.371,y,h,.088,.062)
   if(shape==='buttress'){
    const tri=y=>[[-.39,y,-.045],[-.39,y,-h+.039],[.427,y,-h+.039]]
    loft([tri(y+.047),tri(y-.047)],clay)
    R([-.377,y,-.055],[.412,y,-h+.054],.064,fired,6)
    B(.032,y,-h+.070,.791,.133,.070,pale,.012,.006)
   }else for(let n=0;n<5;n++){
    const step=(h-.084)/5,width=.183+.155*n
    B(-.401+width/2,y,-h+.038+(n+.5)*step,width,.062,step,n%2?clay:pale,.008,.004)
   }
  }
 }else{
  for(const i of both)for(const j of both)post(.417*i,.417*j,h,.046)
  if(shape==='lintel'){
   for(const i of both){
    B(0,.413*i,-.063,.889,.05,.100,'bd8e62',.006,.004)
    B(0,.439*i,-.093,.762,.004,.009,base)
    for(const x of [-.19,0,.19])B(x,.439*i,-.068,.153,.004,.016,pale,.002)
    for(const j of both)B(.397*j,.413*i,-.115,.101,.081,.033,fired,.007)
   }
  }
 }
}

// Driver stroke includes the approach and withdrawal of the tool. A key
// stays at the end of its stroke while the next one is driven.
export const keyStroke=(n,count,f)=>clamp((clamp(2*count*f-n)*.33-.24)/JOINT.key)
function slot(d,index,draw){
 const n=index>>1,dir=d.faces[n],sign=index%2?1:-1
 const z=-(d.overlaps?.[n]?.[0]||0)
 const x=dir<4?.467:.457*sign,y=dir<4?.306*sign:0
 atFace(dir,()=>draw(x,y,z))
}
function keys(d,drive){
 const tint=d.metal?'c3c5c1':key
 for(let n=0;n<2*(d.faces?.length||0);n++)slot(d,n,(x,y,z)=>{
  const top=z-.018+JOINT.key*(1-keyStroke(n,d.faces.length,drive))
  const row=(w,h)=>[[-w,-.020],[w,-.020],[w,.020],[-w,.020]].map(([a,b])=>[x+a,y+b,h])
  loft([row(.006,top-.080),row(.0125,top-.014)],tint)
  B(x,y,top-.007,.036,.048,.014,tint,.004,.002)
 })
}

// Cut lunar threads take the same socket as an imported anchor.
export function stays(d,tighten){
 const brass=d.localTie||d.fiberTie?'c3c5c1':'edb84d'
 const cord=h=>{
  if(!d.fiberTie)return C(0,0,h/2,.005,h,steel,10)
  C(0,0,h/2,.008,h,'c8a678',12)
  for(let i=0;i<6;i++)group([0,0,0],i*pi/3,()=>C(.007,0,h/2,.002,h,'f3dcad',6))
  for(const z of [.09,h-.09])C(0,0,z,.011,.018,'377c94',10)
 }
 const dir=d.faces?.[0]??1
 for(const s of both)atFace(dir,()=>{
  const engaged=clamp(2*tighten-Number(s>0)),delta=.004*(1-engaged)
  const vertical=dir>=4
  const anchor=()=>{
   cord(1)
   for(const e of [0,1]){
    B(0,.014,e,.066,.057,.017,steel,.004)
    C(0,0,e?.954:.046,.011,.092,brass,10)
   }
   C(0,0,.5,.017,.126,brass,8)
   C(0,0,.5,.019,.023,black,8)
   group([0,0,-.018-delta],4*pi*engaged,()=>C(0,0,0,.022,.017,brass,6))
  }
  if(vertical)group([0,.481*s,-d.h+.015],s<0?0:pi,()=>{
   // Telescoping sleeves on vertical stacks follow the chosen height.
   cord(d.h)
   C(0,0,d.h/2,.013,.120,brass,8)
   for(const z of [0,d.h-.066])B(0,.012,z,.070,.058,.029,steel,.006)
   C(0,0,d.h-.038+delta,.02,.019,brass,6)
  })
  else group([-.470,.466*s,-tieDepth(d)],-pi/2,()=>tilt([0,0,0],-pi/2,anchor))
 })
}

export function member(d,{drive=1,tighten=1,print=false}={}){
 rim(d.h,d.shape==='slab',d.metal)
 const dir=d.faces?.[0],angle=d.shape==='buttress'||d.shape==='corbel'?
  turn[dir??1]+pi:d.axis==='y'?pi/2:0
 group([0,0,0],angle,()=>core(d))
 sides(d,drive)
 keys(d,drive)
 if(d.tie&&!print)stays(d,tighten)
}

const arcProfile=h=>{
 const t=Math.min(.120,.30*h)
 return {t,crown:-.046-t/2,rise:archRise(h)}
}

// Temporary centring hangs from the spreader, not the part. The two
// halves slide out from under the stones before the empty wrist rises.
function centring(d,release){
 const {t,rise,crown}=arcProfile(d.h)
 group([0,0,0],d.axis==='y'?pi/2:0,()=>{
  for(const s of both){
   const y=(.387+.17*release)*s,z=crown-t/2-.012-.026*release
   B(0,y,.115,.037,.316,.024,steel)
   B(0,y+.14*s,(.115+z)/2,.040,.028,.139-z,tool)
   B(0,y+.069*s,z,.040,.169,.022,black)
   const p=u=>{
    const slope=2*rise*u/.40,dz=t/2/Math.hypot(1,slope)
    return [.40*u-slope*dz,y,z+t/2-rise*u*u-dz]
   }
   for(let i=-4;i<=4;i++)R(p((2*i-1)/9),p((2*i+1)/9),.012,brass,8)
  }
 })
}

// An under-slung part travels in on two forks. The central wrist stays in
// the open side bay while its telescoping shoes slide under the top rim.
function fork(dir,travel,drive){
 atFace(dir,()=>{
  B(0,0,.096,.087,.569,.04,black,.010)
  for(const s of both){
   const y=.245*s
   B(0,y,.006,.033,.043,.196,steel,.005)
   B(-travel/2,y,-.085,.068+travel,.035,.026,steel,.005)
   B(-travel,y,-.075,.072,.071,.044,tool,.005)
  }
  B(-travel,0,-.087,.034,.55,.032,black,.004)
  for(const s of both){
   const f=keyStroke(Number(s>0),1,drive)
   const left=dir<2?s*.456:0,y=dir<2?0:s*.456
   R([-travel,0,-.085],[left-travel,y,-.085],.013,steel,8)
   C(left-travel,y,-.076+.045*(1-f),.022,.040,tool,8)
  }
 })
}

// Relative to the gripped member top. Each punch follows the same world
// work clock as its wedge, including partial power, a pause or a reload.
export function fittingTool(d,drive,tighten,release,travel=0){
 if(d.access!=null)return fork(d.access,travel,drive)
 B(0,0,.122,.18,.10,.055,black,.014)
 if(d.shape==='arch')centring(d,release)
 const count=2*d.faces.length
 for(let n=0;n<count;n++)slot(d,n,(x,y,z)=>{
  const f=clamp(count*drive-n),progress=keyStroke(n,d.faces.length,drive)
  const gap=.12*(1-clamp(f*.33/.24)+clamp((f*.33-.285)/.045))
  const height=z-.018+JOINT.key*(1-progress)+gap
  R([0,0,.137],[x,y,.17],.016,steel,8)
  C(x,y,.180,.036,.072,tool,10)
  C(x,y,(.19+height)/2,.012,.19-height,steel,8)
  C(x,y,height+.012,.022,.024,black,8)
 })
 if(d.tie)atFace(d.faces[0],()=>{
  for(const s of both){
   const f=clamp(2*tighten-Number(s>0))
   const x=d.faces[0]<4?-.52:0,y=(x?.466:.481)*s
   R([0,0,.137],[x,y,.145],.017,black,8)
   C(x,y,.054,.026,.204,steel,10)
   if(x)group([x,y,-tieDepth(d)],pi/2,()=>tilt([0,0,0],pi/2,()=>{
    C(0,0,0,.037,.048,tool,8)
    group([0,0,-.027],4*pi*f,()=>B(.025,0,0,.061,.014,.014,brass))
   }))
   else C(x,y,-.025,.036,.047,tool,8)
  }
 })
}

// A broken member is still one recoverable mass. Cut all its triangles
// along the same jagged section, retaining the two sides and a few chips
// caught on the bottom rim. These have no independent trajectory.
export function brokenMember(d){
 const g=pack(()=>member(d)),{position:p,color:c,surf:s}=g.attributes
 const axis=d.axis==='y'?1:0,other=1-axis
 const data=[],cut=v=>v[axis]-.027*Math.sin(v[other]*23)-.027*Math.sin(v[2]*83)
 for(let i=0;i<p.count;i+=3){
  const tri=[i,i+1,i+2].map(k=>[p.getX(k),p.getY(k),p.getZ(k)])
  for(const sign of both){
   const poly=[]
   for(let k=0;k<3;k++){
    const a=tri[k],b=tri[(k+1)%3],u=sign*cut(a),v=sign*cut(b)
    if(u>=0)poly.push([a,false])
    if((u<0)!==(v<0))poly.push([a.map((x,j)=>x+(b[j]-x)*u/(u-v)),true])
   }
   for(let k=1;k<poly.length-1;k++)for(const [src,edge] of [poly[0],poly[k],poly[k+1]]){
    const v=src.slice()
    if(edge){
     v[axis]+=.039*sign
     v[2]-=.081*clamp(1+v[2]/d.h)
    }
    data.push(...v,...(edge?[.033,.023,.017]:[c.getX(i),c.getY(i),c.getZ(i)]),s.getX(i),s.getY(i),s.getZ(i))
   }
  }
 }
 const chips=pack(()=>group([0,0,0],axis*pi/2,()=>{
  for(const y of both)for(let i=-3;i<=3;i++){
   const x=.035*i
   group([x,.404*y,-d.h+.045],i*2.3,()=>{
    const p=(r,z)=>[[-r,-r,z],[r,-.5*r,z],[r*.7,r,z],[-.8*r,r,z]]
    loft([p(.022,0),p(.008,.017+.008*((i+3)%3))],i%2?pale:fired)
   })
  }
 }))
 for(let i=0;i<chips.attributes.position.count;i++)
  for(const k of ['position','color','surf']){
   const a=chips.attributes[k]
   data.push(a.getX(i),a.getY(i),a.getZ(i))
  }
 for(const [i,name] of ['position','color','surf'].entries())
  g.setAttribute(name,new T.Float32BufferAttribute(data.filter((_,j)=>Math.floor(j%9/3)===i),3))
 g.setAttribute('dust',new T.Float32BufferAttribute(new Float32Array(data.length/9),1))
 g.setAttribute('finish',new T.BufferAttribute(new Uint8Array(data.length/3),3))
 g.deleteAttribute('normal') // Splitting the mesh increased the vertex count.
 g.computeVertexNormals()
 chips.dispose()
 return g
}

// Orthographic product views are rendered once, from the actual meshes.
// A render target leaves the live world camera and canvas untouched.
export function catalog(renderer){
 const w=420,h=345,canvas=document.createElement('canvas')
 canvas.width=w;canvas.height=h
 const ctx=canvas.getContext('2d'),img=ctx.createImageData(w,h)
 const rgba=new Uint8Array(w*h*4),pictures={}
 const scene=new T.Scene(),camera=new T.OrthographicCamera(-.90,.90,.90*h/w,-.90*h/w,.1,10)
 camera.up.set(0,0,1);camera.position.set(2,-5,1.45);camera.lookAt(0,0,-.49)
 const light=new T.DirectionalLight(0xfff1d9,2.3),fill=new T.DirectionalLight(0xb6d8ff,1.5)
 light.position.set(-2,-4,6);fill.position.set(4,.5,2)
 scene.add(light,fill,new T.AmbientLight(0xe4edff,.9))
 const mat=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.93})
 // Supersample on a single framebuffer. With MSAA a readback can leave
 // the previous resolve buffer bound while the next mesh is being drawn.
 const target=new T.WebGLRenderTarget(w,h)
 target.texture.colorSpace=T.SRGBColorSpace
 const previous=renderer.getRenderTarget(),alpha=renderer.getClearAlpha()
 renderer.setClearAlpha(0)
 try{
  for(const shape of Object.keys(shapes)){
   const mesh=new T.Mesh(pack(()=>member({shape,h:1,axis:'x',faces:[1]})),mat)
   scene.add(mesh)
   renderer.setRenderTarget(target)
   renderer.render(scene,camera)
   renderer.readRenderTargetPixels(target,0,0,w,h,rgba)
   for(let y=0;y<h;y++)img.data.set(rgba.subarray(4*w*y,4*w*(y+1)),4*w*(h-y-1))
   ctx.putImageData(img,0,0)
   pictures[shape]=canvas.toDataURL()
   scene.remove(mesh);mesh.geometry.dispose()
  }
 }finally{
  renderer.setRenderTarget(previous);renderer.setClearAlpha(alpha)
  target.dispose();mat.dispose()
 }
 return pictures
}
