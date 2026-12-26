import * as T from 'three'
import {tag} from './selection.mjs'
import {pack} from './assemblies.mjs'
import {box as B,cyl as C,rod as R,group,along,withDetail} from './mesh.mjs'
import {SENSOR} from './exposure.mjs'
import {dock} from './realism.mjs'
import {loadHeap,cargo} from './hardware.mjs'
import {routeAt,inkFor,laidRoute} from './line-chart.mjs'
import {installed} from './driver-chart.mjs'
import {car,wheel,railHeight,pipeJoint,ropeMast,gridMast,gridEnd,sleeper} from './line-hardware.mjs'
import {solarShader} from './shadows.mjs'
import {catenary} from './line-physics.mjs'
import {spanSag} from './line-grid.mjs'
import {coverage} from './deposition.mjs'

const sides=[-1,1]
const clamp=v=>Math.min(1,Math.max(0,v))
const at=(p,y=0,z=0)=>[p.x-y*Math.sin(p.az),p.y+y*Math.cos(p.az),p.z+z]
function beam(a,b,w,h,color){
 along(a,b,d=>B(0,0,d/2,w,h,d,color))
}
const station=(l,s)=>routeAt(l.points,s)
// Split at the exact waypoint as well as at metre stations. A short
// corner at the end of a cut must never be skipped by a drawing chord.
const stopAt=(l,s,hi)=>Math.min(Math.floor(s)+1,hi,l.corners?.find(p=>p.s>s)?.s??Infinity)

// A planning annotation, never an installed object or ray-cast target.
// The station uses the very same guide on its reference plane.
export function routeGuide(scene,gain){
 let group,cord,knots,prior
 return q=>{
  const marks=q?.waypoints||q?.corners
  const path=q?.points?.length?q.points:marks
  if(group)group.visible=!!path?.length
  if(!path?.length){prior=null;return}
  if(!group){
   group=new T.Group()
   scene.add(group)
   const style={depthTest:false,depthWrite:false,transparent:true,toneMapped:false}
   cord=new T.Line(new T.BufferGeometry(),new T.LineBasicMaterial(style))
   knots=new T.Points(new T.BufferGeometry(),new T.PointsMaterial({...style,size:19,sizeAttenuation:false}))
   knots.material.onBeforeCompile=sh=>{
    sh.fragmentShader=sh.fragmentShader.replace('#include <opaque_fragment>',`
     float r=length(gl_PointCoord-.5);
     if(r>.5)discard;
     if(r<.39&&r>.17)outgoingLight=vec3(.002);
     #include <opaque_fragment>`)
   }
   cord.renderOrder=7;knots.renderOrder=8
   group.add(cord,knots)
  }
  if(prior===q)return
  prior=q
  for(const [o,points] of [[cord,path],[knots,marks||[]]]){
   o.geometry.dispose()
   o.geometry=new T.BufferGeometry().setFromPoints(points.map(p=>new T.Vector3(p.x,p.y,(p.z??0)+.05)))
   o.material.color.set(q.err?'#ff5634':q.warn?'#ffb54a':'#4dfae8').multiplyScalar(gain)
  }
 }
}

// Received alignment only. The range camera does not see chart symbols.
export function stationLines(scene){
 const guide=routeGuide(scene,1),cache=new Map()
 return frame=>{
  guide(frame?.linePreview)
   const d=frame?.report?.driver,n=installed(d)
   const lines=frame?.report?.lines?.slice()
   if(n&&lines){
    const theta=d.az*Math.PI/180,l=n*Math.cos(d.pitch*Math.PI/180)
    lines.push({kind:'driver',id:'driver',built:n,points:[{x:d.x,y:d.y,s:0},
     {x:d.x+l*Math.sin(theta),y:d.y+l*Math.cos(theta),s:n}]})
   }
  for(const [id,m] of cache)if(!lines?.some(l=>l.id===id&&l.built)){
   remove(m);m.material.dispose()
   cache.delete(id)
  }
  for(const l of lines||[]){
   if(!l.built)continue
   const points=laidRoute(l)
   let mesh=cache.get(l.id)
   if(!mesh){
    mesh=tag(new T.Mesh(new T.BufferGeometry(),new T.MeshBasicMaterial({toneMapped:false})),l.kind==='driver'?'driver':'line',l.id)
    cache.set(l.id,mesh)
    scene.add(mesh)
   }
   mesh.material.color.set(inkFor(l))
   const key=points.map(p=>[p.x,p.y]).join()
   if(mesh.userData.path===key)continue
   mesh.geometry.dispose()
   mesh.geometry=pack(()=>{
    for(let i=1;i<points.length;i++){
     const a=points[i-1],b=points[i]
     beam([a.x,a.y,.04],[b.x,b.y,.04],l.kind==='road'?1.6:l.kind==='driver'?1:.12,.08,'ffffff')
    }
   })
   mesh.userData.path=key
  }
 }
}

// Sintered strip follows the same ground sampler as the tyres, including
// across the lane. A few millimetres of relief prevent coincident faces.
function pavement(l,lo,hi,near,road){
 const xyz=[],uv=[],index=[],lanes=near?16:2,n=Math.ceil((hi-lo)*(near?10:1))
 for(let i=0;i<=n;i++){
  const s=lo+(hi-lo)*i/n,p=station(l,s)
  for(let j=0;j<=lanes;j++){
   const y=1.6*j/lanes-.8,[x0,y0]=at(p,y),a=xyz.length/3
   xyz.push(x0,y0,road(x0,y0)+.006)
   uv.push(s,y)
   if(i&&j)index.push(a-lanes-2,a-1,a,a-lanes-2,a,a-lanes-1)
  }
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 g.setIndex(index);g.computeVertexNormals()
 return g
}

function pavers(){
 const mat=new T.MeshStandardMaterial({color:0x989494,roughness:.85,polygonOffset:true,polygonOffsetFactor:-1})
 mat.onBeforeCompile=sh=>{
  sh.vertexShader='varying vec2 paving;\n'+sh.vertexShader.replace('#include <begin_vertex>','$&\npaving=uv;')
  sh.fragmentShader='varying vec2 paving;\n'+sh.fragmentShader.replace('#include <color_fragment>',`$&
   vec2 p=paving;
   float y=abs(p.y);
   float ds=fwidth(p.x)+.0005,dy=fwidth(p.y)+.0005;
   vec2 q=vec2(p.x*2.+.5*mod(floor(2.5*p.y),2.),2.5*p.y);
   vec2 r=abs(fract(q+.5)-.5);
   vec2 f=vec2(ds*2.,dy*2.5);
   vec2 grout=1.-smoothstep(.012-f,.012+f,r);
   float joint=max(grout.x,grout.y);
   float tread=1.-smoothstep(.052,.10,abs(y-.457));
   float stripe=1.-smoothstep(.012,.014+dy,abs(.716-y));
   float fleck=fract(52.982*fract(dot(floor(p*770.),vec2(.06711,.00584))))-.5;
   float dust=sin(p.x*5.+sin(11.*p.y))*cos(17.*p.y);
   float near=1.-smoothstep(.04,.15,ds+dy);
   diffuseColor.rgb*=1.+near*(.08*dust+.26*fleck-.57*joint-.19*tread+1.35*stripe);
  `)
  solarShader(sh)
 }
 return mat
}

export function railSection(strip,near){
 if(near){
  strip(.067,.073,.009,'989491')
  strip(.09,.011,.04,'586574')
 }
 strip(near?.115:.093,.036,near?.014:.058,'c3c5c1')
}
function rail(l,lo,hi,near,road){
 const third=!l.options.battery
 const offset=s=>l.fault==='buckled'?.17*clamp(1-Math.abs(s-(l.faultAt??l.length/2))/2):0
 for(let a=lo,b;a<hi;a=b){
  b=stopAt(l,a,hi)
  const p=station(l,a),q=station(l,b),y=offset(a),z=offset(b)
  const gap=near?Math.min(l.options.gap*.0005,(b-a)*.1):0
  const r=gap&&Number.isInteger(a)?{...station(l,a+gap),az:p.az}:p
  const t=gap&&Number.isInteger(b)?{...station(l,b-gap),az:q.az}:q
  for(const d of sides){
   const edge=.4*d
   const strip=(h,w,thick,color)=>beam(at(r,y+edge,h),at(t,z+edge,h),w,thick,color)
   railSection(strip,near)
  }
  if(third)beam(at(p,y+.487,.092),at(q,z+.487,.092),.018,.019,'bdc4c8')
  if(!Number.isInteger(a))continue
  const h=dy=>road(...at(p,dy+y).slice(0,2))-p.z
  group(at(p,y),p.az,()=>{
   sleeper(h(.5),h(-.5),near)
   if(third)C(0,.487,.069,.019,.04,'e4d1bc',8)
  })
 }
 if(l.options.signals&&near)for(const s of [0,l.length])if(s===0?lo===0:hi===s){
  const p=station(l,s),[x,y]=at(p,.74)
  group([x,y,road(x,y)],p.az,()=>{
   C(0,0,.38,.028,.78,'989491')
   C(0,0,.025,.132,.058,'b4a79a')
   B(0,0,.77,.114,.174,.248,'242d38',.016)
   B(0,0,.812,.119,.127,.095,l.fault?'de511b':'edb84d')
  })
 }
}

function pipe(l,lo,hi,near){
 const {fluid,insulated,buried,wrap}=l.options
 const r=insulated?.04:wrap?.015:.01
 for(let s=lo,b;s<hi;s=b.s){
  const p=station(l,s)
  b=station(l,stopAt(l,s,hi))
  if(!buried){
   const color=insulated?'d9d7cf':wrap?'d4bb91':'bdc4c8'
   R(at(p,0,.155),at(b,0,.155),r,color,near?16:6)
   if(insulated&&near){
    for(let j=1;j<4;j++){
     const mid=s+.25*j
     if(mid+.005>b.s)break
     R(at(station(l,mid-.005),0,.155),at(station(l,mid+.005),0,.155),r+.0017,'989491')
    }
   }
  }
  if(!buried||s%10===0)group(at(p),p.az,()=>pipeJoint(fluid,r,buried,near,s===0,s%5===0,p.pitch))
 }
 if(hi===l.length){
  const p=station(l,hi)
  group(at(p),p.az,()=>pipeJoint(fluid,r,buried,near,true,true,p.pitch))
 }
}

function aerialPoint(l,span,s){
 const {a,b,sag}=span,t=clamp((s-a.s)/(b.s-a.s))
 const rope=l.kind==='rope'
 return {x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t,z:a.z+(b.z-a.z)*t+(rope?4:3)-4*t*(1-t)*sag,
  az:Math.atan2(b.y-a.y,b.x-a.x)}
}

// The terminal allowance in gridQuote includes the run from the post to
// the source and from the receiving post to the lander's existing socket.
function jumper(l,p,sending,road,w,base){
 const fission=l.source==='fission'
 const unit=sending&&w.park?.units.find(t=>t.id===l.source)
 const source=sending?(fission?w.fission:unit||w.winter?.towers.find(t=>t.id===l.source)):dock
 if(!source)return
 const {x,y}=source
 const plug=!sending?base?.localToWorld(new T.Vector3(-2.7,-1.8,.91)):
  fission?new T.Vector3(x,y+.64,.43+Math.max(...sides.flatMap(i=>sides.map(j=>road(x+i*.46,y+j*.46))))):
  unit?new T.Vector3(x,y+1.06,unit.baseZ+.48):new T.Vector3(x,y+.19,road(x,y)+.204)
 if(!plug)return
 const box=sending||l.options.ac
 for(const d of sides){
  let from=at(p,box?.535:d*.225,l.options.overhead?3:.15)
  if(box){
   from[0]+=.15*d*Math.cos(p.az)
   from[1]+=.15*d*Math.sin(p.az)
   from[2]=road(from[0],from[1])+.31
  }
  const [a,b]=from,dr=plug.x-a+d*.025,dy=plug.y-b
  const n=Math.ceil(Math.hypot(dr,dy)/.6)
  for(let i=0;i<=n;i++){
   const t=i/(n||1),u=a+t*dr,v=b+t*dy
   const toe=[u,v,road(u,v)+.056]
   R(from,toe,.007,'bdc4c8',6)
   C(u,v,toe[2]-.03,.016,.065,'e4d1bc',6)
   from=toe
  }
  R(from,[plug.x+d*.025,plug.y,plug.z],.007,'bdc4c8',6)
 }
}

function wires(l,lo,hi,near,road,w,base){
 const rope=l.kind==='rope',high=rope||l.options.overhead
 const tint=rope?'d8c090':'bdc4c8'
 const broken=l.fault==='snap'||l.fault==='break'
 const x=l.faultAt??l.length/2
 // Show each severed half hanging from its support. Lay any excess on
 // the soil. Split the cut span across render sections like the live run.
 function fallen(post,d,h,side,top){
  const t=Math.max(0,d-h)
  const [u,v]=at(station(l,post+Math.sign(x-post)*t),side)
  return [u,v,d<h?top-d:road(u,v)+.012]
 }
 function run(a,b,s0,s1,side,span){
  const p=at(a,side),q=at(b,side)
  const left=span?.a.s??s0,right=span?.b.s??s1
  if(broken&&left<=x&&x<right&&side>=0){
   const h=rope?4:high?3:.15
   for(const s of [left,right]){
    const start=Math.max(s0,Math.min(s,x)),stop=Math.min(s1,Math.max(s,x))
    if(stop<=start)continue
    const tip=t=>fallen(s,Math.abs(s-t),h,side,station(l,s).z+h)
    R(tip(start),tip(stop),rope?.012:.006,tint,6)
   }
   return
  }
  if(l.fault==='short'&&s0<=x&&s1>x)R(q,at(b,-side),.008,'292622',6)
  if(near)R(p,q,rope?.012:.006,tint,8)
  else beam(p,q,.012,.012,tint)
 }
 function mast(s){
  const p=station(l,s),[x,y]=at(p,rope?-.63:.535)
  const end=s===0||s===l.length
  group(at(p),p.az,()=>{
   if(rope)ropeMast(road(x,y)-p.z,end,near)
   else{
    gridMast(high,near)
    if(end)gridEnd(l,l.grid.reverse?s===0:s===l.length,road(x,y)-p.z)
   }
  })
  if(end&&!rope)jumper(l,p,l.grid.reverse?s===0:s===l.length,road,w,base)
 }
 if(!lo)mast(0)
 if(!high){
  const contact=s=>{const p=station(l,s);p.z+=.15;return p}
  for(let s=lo,b;s<hi;s=b){
   b=stopAt(l,s,hi)
   const p=contact(s),q=contact(b)
   for(const side of [-.225,.225])run(p,q,s,b,side)
   if(Number.isInteger(b)||b===l.length)mast(b)
  }
  return
 }
 for(const span of l.spans){
  const {a,b}=span
  if(b.s<=lo||a.s>=hi)continue
  const installed=b.s<=l.built
  const point=s=>{
   if(!installed){
    // Paid out on the ground until the next support has been seated.
    const p=station(l,s)
    p.z+=.013
    return p
   }
   const p=aerialPoint(l,span,s)
   if(s===a.s||s===b.s)p.az=station(l,s).az
   return p
  }
  if(!installed&&lo<=a.s){
   const top=aerialPoint(l,span,a.s)
   top.az=station(l,a.s).az
   for(const side of rope?[0]:[-.225,.225])run(top,point(a.s),a.s,a.s,side)
  }
  const stop=Math.min(b.s,hi)
  for(let s=Math.max(lo,a.s);s<stop;){
   const last=Math.min(stop,s+(near||!installed?1:4))
   for(const side of rope?[0]:[-.225,.225])run(point(s),point(last),s,last,side,span)
   s=last
  }
  if(b.s<=hi)mast(b.s)
 }
}

// Ready lines retain their meshes across worker snapshots. Each changing
// end rebuilds just its current section. Detail follows the inspection eye.
const block=32
function transfer(parent,l,road,metal,soil){
 const p=station(l,l.length),[x,y]=at(p,l.kind==='rope'?1.1:-1.1)
 const root=new T.Group()
 root.position.set(x,y,road(x,y))
 root.rotation.z=p.az
 const bin=new T.Mesh(pack(()=>{
  B(0,0,.115,.95,.82,.29,'b4a79a',.06)
  B(0,0,.29,.97,.84,.066,'586574')
  for(const d of sides){
   B(0,.407*d,.532,.97,.034,.436,'a3acb8')
   B(.469*d,0,.532,.034,.79,.436,'586574')
   B(0,.407*d,.736,1.02,.072,.066,'edb84d')
   B(.469*d,0,.736,.084,.786,.066,'edb84d')
   for(const x of [-.43,0,.43])B(x,.429*d,.519,.058,.019,.363,'989491')
  }
 }),metal)
 const fill=new T.Mesh(pack(()=>{
  B(0,0,.177,.898,.775,.357,'989491')
  C(0,0,.36,.362,.052,'989491',12)
 }),soil)
 fill.position.z=.318
 bin.castShadow=fill.castShadow=bin.receiveShadow=fill.receiveShadow=true
 root.add(bin,fill)
 parent.add(root)
 return fill
}
// Fired blocks set below the supports that a repair has shored up.
function shims(l,lo,hi){
 for(const p of l.kind==='rope'?[l.points[0],...l.spans.map(a=>a.b)]:l.points){
  if(!(p.shim>.01)||p.s<lo||p.s>=hi&&hi!==l.length)continue
  const a=station(l,p.s)
  group(at(a),a.az,()=>B(0,0,-p.shim/2,.3,.3,p.shim,'b4a79a',.02))
 }
}
function section(l,lo,hi,near,road,w,base){
 if(l.kind==='road')return pavement(l,lo,hi,near,road)
 const build=()=>{
  if(l.kind==='rail')rail(l,lo,hi,near,road)
  else if(l.kind==='pipe')pipe(l,lo,hi,near)
  else wires(l,lo,hi,near,road,w,base)
  if(near)shims(l,lo,hi)
 }
 const g=pack(near?()=>withDetail(build):build)
 if(l.kind==='rail'&&near){
  const {position:p,dust,surf}=g.attributes
  for(let i=0;i<p.count;i++){
   // Polished running heads wipe clean. Rough iron and sintered ties
   // retain a variable film of regolith between attachment shoes.
   const v=.5+.25*Math.sin(29*p.getX(i))+.25*Math.sin(31*p.getY(i))
   dust.setX(i,(surf.getY(i)<.3?.08:.44)*v)
  }
 }
 return g
}

// Charged deposits are optical depths for the third rail and the grid
// insulators. Keep the legacy rail film in dust for the other presets.
function lineDeposit(g,rail,q){
 const {position:p,finish,color}=g.attributes
 let weather=g.attributes.weather
 if(!weather){
  weather=new T.BufferAttribute(new Uint16Array(4*p.count),4,true)
  g.setAttribute('weather',weather)
 }
 // The rail's only aluminium strip is the pickup. Group its 40 mm
 // ceramic support separately from the adjacent, darker sleeper.
 // The grid shafts (including skirts) stand 144 mm, jumper posts 65 mm.
 // Exclude the similarly coloured mast feet and transformer ceramics.
 for(let i=0,j;i<p.count;i=j){
  const id=finish.getX(i)
  j=i+1
  while(j<p.count&&finish.getX(j)===id&&(!rail||color.getX(j)===color.getX(i)))j++
  if(id===16){
   let lo=Infinity,hi=-Infinity
   for(let k=i;k<j;k++){lo=Math.min(lo,p.getZ(k));hi=Math.max(hi,p.getZ(k))}
   const h=hi-lo
   if(rail?Math.abs(h-.04)>.0005:Math.min(Math.abs(h-.144),Math.abs(h-.065))>.0005)continue
  }else if(!rail||id!==1)continue
  for(let k=i;k<j;k++)weather.setXY(k,q/65535,1)
 }
 weather.needsUpdate=true
}

function rig(parent,metal,soil,rope){
 const root=new T.Group()
 parent.add(root)
 const add=(g,m=metal)=>{
  const o=new T.Mesh(g,m)
  o.castShadow=o.receiveShadow=true
  root.add(o)
  return o
 }
 add(withDetail(()=>pack(()=>car(rope))))
 const bins=add(withDetail(()=>pack(loadHeap)),soil)
 let parcel
 const axles=[]
 if(!rope)for(const d of sides){
  const axle=add(withDetail(()=>pack(wheel)))
  axle.position.set(d*.283,0,.09)
  axles.push(axle)
 }
 return {root,update(l,c){
  bins.visible=c.load>0&&!c.freight
  if(c.freight&&!parcel){
   parcel=add(withDetail(()=>pack(cargo)))
   parcel.position.z=.255
   parcel.scale.set(1.3,1.3,2.03)
  }
  if(parcel)parcel.visible=!!c.freight
  bins.scale.set(1.43,1.11,clamp(c.load/100)*1.48)
  bins.position.z=.255
  if(rope){
   const span=l.spans.find(a=>a.b.s>=c.s)||l.spans.at(-1)
   const p=aerialPoint(l,span,c.s)
   root.position.set(p.x,p.y,p.z-1.128)
   root.rotation.z=p.az
  }else{
   // Keep both wheelsets on the rail, even at a terminal stop.
   const s=Math.max(.283,Math.min(l.length-.283,c.s))
   const a=station(l,s-.283),b=station(l,s+.283)
   const pitch=Math.atan2(b.z-a.z,Math.hypot(b.x-a.x,b.y-a.y))
   root.position.set((a.x+b.x)/2,(a.y+b.y)/2,(a.z+b.z)/2+railHeight)
   root.rotation.set(0,-pitch,Math.atan2(b.y-a.y,b.x-a.x),'ZYX')
   for(const axle of axles)axle.rotation.y=s/.09
  }
 }}
}

// A flat survey profile cropped to a few stations. Use the same sleepers,
// terminals, sagging cable, hanging bin, wheel pose and paving shader.
export function sampleLine(kind,options,metal){
 const root=new T.Group(),rope=kind==='rope'||kind==='gondola'
 const n=kind==='pipe'?1:kind==='rail'?3:4
 const a={x:0,y:0,z:0,s:0},b={x:n,y:0,z:0,s:n}
 const sag=rope?catenary(n,options.tension||1200,120).sag:spanSag(n)
 const l={kind:rope?'rope':kind,points:[a,b],length:n,built:n,grid:{reverse:true},
  spans:[{a,b,sag}],options:{overhead:true,gap:4,fluid:'water',insulated:true,...options}}
 if(kind!=='cart'&&kind!=='gondola'){
  const surface=section(l,0,n,true,()=>0,{},null)
  root.add(new T.Mesh(surface,kind==='road'?pavers():metal))
 }
 if(rope||kind==='rail'||kind==='cart')rig(root,metal,metal,rope).update(l,{s:n/2,load:0})
 return root
}

function remove(o){
 o.removeFromParent()
 o.traverse(m=>m.geometry?.dispose())
}

export function lineView(scene,metal,soil,base){
 const rigs=new Map(),guide=routeGuide(scene,SENSOR/6)
 let paving
 return (w,preview,eye,road)=>{
  guide(preview)
  if(!rigs.size&&!w?.lines?.length)return
  for(const [id,r] of rigs){
   const l=w?.lines?.find(a=>a.id===id)
   if(!l||r.points!==l.points){
    remove(r.root)
    rigs.delete(id)
   }
  }
  for(const l of w?.lines||[]){
   if(!l.built)continue
   if(!rigs.has(l.id)){
    const root=tag(new T.Group(),'line',l.id)
    scene.add(root)
    rigs.set(l.id,{points:l.points,root,cars:[],chunks:[]})
   }
   const layout=rigs.get(l.id),{root,cars,chunks}=layout
   if(l.ready&&l.hopper){
    const fill=layout.fill??=transfer(root,l,road,metal,soil)
    fill.visible=l.hopper.kg>0
    fill.scale.z=l.hopper.kg/400
   }
   const key=[l.fault,l.faultAt,l.grid?.mode,l.grid?.relay?.closed,l.grid?.burned].join()
   let q=null
   if(metal.defines?.WEATHERED&&(l.kind==='grid'||l.kind==='rail'&&!l.options.battery)){
    const tau=l.kind==='grid'?l.grid.dust:l.dust
    q=tau?Math.round(65535*coverage(tau)):0
   }
   const raising=l.ready?null:l.spans.find(a=>a.b.s>l.built)?.a.s
   const count=Math.ceil(l.built/block)
   for(let i=0;i<count;i++){
    const chunk=chunks[i]??={centre:station(l,(i+.5)*block)}
    const p=chunk.centre
    chunk.close=Math.hypot(p.x-eye.x,p.y-eye.y,p.z-eye.z)<(chunk.close?45:40)
   }
   for(let i=0;i<count;i++){
    const lo=i*block,chunk=chunks[i],near=chunk.close
    // Merge groups of distant spans to keep the cost of shadow passes
    // proportional to visible runs rather than the number of sleepers.
    if(l.ready&&!near)while((i+1)%8&&i+1<count&&!chunks[i+1].close){
     const hidden=chunks[++i]
     if(hidden.mesh){
      remove(hidden.mesh)
      hidden.mesh=hidden.end=null
     }
    }
    const hi=Math.min((i+1)*block,l.built)
    const active=raising!=null&&hi>raising?raising:null
    if(chunk.end!==hi||chunk.near!==near||chunk.key!==key||chunk.active!==active){
     if(chunk.mesh)remove(chunk.mesh)
     const geometry=section(l,lo,hi,near,road,w,base)
     const mesh=new T.Mesh(geometry,l.kind==='road'?(paving??=pavers()):metal)
     mesh.receiveShadow=true;mesh.castShadow=l.kind!=='road'
     root.add(mesh)
     Object.assign(chunk,{mesh,end:hi,near,key,active,charge:0})
    }
    if(q!=null&&chunk.charge!==q){
     lineDeposit(chunk.mesh.geometry,l.kind==='rail',q)
     chunk.charge=q
    }
   }
   // A route that is being taken up gets shorter from its far end.
   for(const chunk of chunks.splice(count))if(chunk.mesh)remove(chunk.mesh)
   while(cars.length>l.carts.length)remove(cars.pop().root)
   l.carts.forEach((c,i)=>{
    cars[i]??=rig(root,metal,soil,l.kind==='rope')
    cars[i].update(l,c)
   })
  }
 }
}
