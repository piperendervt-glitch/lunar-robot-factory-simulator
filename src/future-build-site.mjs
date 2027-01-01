import * as T from 'three'
import {solarShader} from './shadows.mjs'
import {glazing} from './future-glazing.mjs'

const steel=0xb9c4cb,iron=0x50565c,amber=0xe99433,red=0xae4328
const slab=0x888581,deck=[0x82807d,slab,0x8c8984,0x858483,0x807e7a,0x868381]
const skin=[0xb6b1aa,0xadaaa8,0xbab7ae,0xc0bdb8]
const {PI,cos,sin,sqrt}=Math
const sides=[-1,1]
const clamp=t=>Math.max(0,Math.min(1,t))

// All temporary works share one draw, including the crane and its load.
// Keep material and shadow passes on the same set of installed members.
function assembly(scene,kit){
 const material=new T.MeshStandardMaterial({roughness:.73,metalness:.14})
 material.onBeforeCompile=sh=>solarShader(sh)
 kit.install(material)
 const mesh=new T.InstancedMesh(new T.BoxGeometry(),material,16000)
 mesh.name='construction'
 mesh.castShadow=mesh.receiveShadow=true
 mesh.visible=false
 mesh.count=0
 scene.add(mesh)
 const pos=new T.Vector3(),size=new T.Vector3(),q=new T.Quaternion()
 const up=new T.Vector3(0,0,1),axis=new T.Vector3(0,1,0),dir=new T.Vector3()
 const across=new T.Vector3(1,0,0),pitch=new T.Quaternion()
 const matrix=new T.Matrix4(),tint=new T.Color()
 function part(w,l,h,c){
  mesh.setMatrixAt(mesh.count,matrix.compose(pos,q,size.set(w,l,h)))
  mesh.setColorAt(mesh.count++,tint.setHex(c))
 }
 function box(x,y,z,w,l,h,c,a=0){
  pos.set(x,y,z);q.setFromAxisAngle(axis,a)
  part(w,l,h,c)
 }
 function beam(x,y,z,X,Y,Z,w,c=steel){
  dir.set(X-x,Y-y,Z-z)
  const h=dir.length()
  if(h<.001)return
  q.setFromUnitVectors(up,dir.normalize())
  pos.set((x+X)/2,(y+Y)/2,(z+Z)/2)
  part(w,w,h,c)
 }
 function finish(){
  if(!mesh.count)return
  for(const [a,n] of [[mesh.instanceMatrix,16],[mesh.instanceColor,3]]){
   a.clearUpdateRanges()
   a.addUpdateRange(0,n*mesh.count)
   a.needsUpdate=true
  }
  mesh.boundingBox=mesh.boundingSphere=null
 }

 // Rail-mounted travelling bridge. The spreader traverses the span
 // with successive loads; its height clears the tallest installed rib.
 function gantry(p,t,wall){
  const {x,y,z,width,length,height}=p
  const r=width/2+3,top=z+height+6,span=r*2+3
  const Y=y+length*(clamp((t-.08)/.87)-.5)
  for(const s of sides){
   const X=x+s*r
   box(X,y,z+.16,.68,length+6,.32,iron)
   box(X,Y,z+.83,1.7,6,1.13,amber)
   for(const d of sides){
    box(X,Y+d*2.35,z+.55,1.84,1,.73,iron)
    beam(X,Y+d*2.2,z+1,X,Y+d*.8,top,.39,amber)
   }
   const n=Math.ceil((top-z)/3.5)
   for(let i=0;i<n;i++){
    const a=(i%2?1:-1)*(2.2-1.4*i/n)
    beam(X,Y+a,z+1+i*(top-z-1)/n,X,Y-a,z+1+(i+1)*(top-z-1)/n,.19,steel)
   }
   for(const sign of sides)box(x,Y+s*.8,top+sign*.77,span,.35,.31,amber)
  }
  const n=Math.ceil(span/2.3)
  for(let i=0;i<n;i++){
   const a=i%2?.77:-.77,X=x-span/2+i*span/n
   for(const s of sides)beam(X,Y+s*.8,top+a,X+span/n,Y+s*.8,top-a,.2,amber)
  }
  const phase=t*10*PI,X=x+.43*width*cos(phase)
  const load=top-3-Math.pow(cos(phase),6)*Math.max(0,height-wall)
  box(X,Y,top+1.16,3,2.46,1.13,red)
  for(const s of sides){
   beam(X+s*.84,Y,load,X+s*.84,Y,top,.065,iron)
   beam(X+s*.84,Y,load,X+s*1.75,Y,load-.92,.07,steel)
  }
  box(X,Y,load,2.39,.78,.48,amber)
  box(X,Y,load-1.13,4,2.36,.38,skin[3])
 }

 // Floors advance bay by bay. A second crew erects the bents, a third
 // ties them longitudinally and closes the roof behind the lead crew.
 function building(p,t,bridge=true){
  if(!(t>0))return
  const {x,y,z,width:w,length:l,height:h,radius:r=0,wall=h}=p
  const bays=Math.ceil(l/(r?3:5)),dy=l/bays,sections=r?Math.ceil(r*.47)*2:Math.ceil(w/4)
  const gauge=w>30?.46:.28
  function radius(Y){
   const end=Math.max(0,Math.abs(Y-y)-l/2+r)
   return r?sqrt(Math.max(.16,r*r-end*end)):w/2
  }
  for(let i=0;i<=bays;i++){
   const Y=y-l/2+i*dy,R=radius(Y),next=radius(Y+dy),mid=(R+next)/2
   const length=Math.hypot(next-R,dy),slope=Math.atan2(next-R,dy)
   const u=i/bays
   if(i<bays&&t>.18*u){
    const strips=Math.ceil(mid/3)
    for(let j=0;j<strips;j++){
     const shade=deck[((i*19+j*13+i*j*7)%43)%deck.length]
     box(x-mid+(j+.5)*2*mid/strips,Y+dy/2,z+.052,2*mid/strips-.072,dy-.073,.17,shade)
    }
   }
   if(t<.09+.33*u)continue
   const rise=clamp((t-.09-.33*u)*14)
   if(!rise)continue
   const portal=!p.aisle||i%6===0
   for(const s of sides){
    const X=x+s*R
    if(portal){
     box(X,Y,z+.42,1.65,1.25,.93,iron)
     box(X,Y,z+wall*rise/2,gauge,gauge,wall*rise,steel)
     if(p.aisle)box(x+s*(p.aisle/2+.68),Y,z+wall*rise/2,.64,.65,wall*rise,iron)
    }
    if(i===bays||t<.24+.33*u)continue
    const X1=x+s*next
    beam(X,Y,z+wall,X1,Y+dy,z+wall,gauge)
    if(!p.aisle&&i%3===1)beam(X,Y,z+.54,X1,Y+dy,z+wall,.18,iron)
    if(p.aisle&&s<0)continue
    const rows=Math.ceil(wall/3)
    for(let j=0;j<rows;j++)if(t>.36+.4*u+.12*j/rows){
     const a=z+wall*(j+.5)/rows
     if(p.aisle&&j<rows/3)continue
     q.setFromAxisAngle(up,-s*slope)
     pos.set((X+X1)/2,Y+dy/2,a)
     part(.28,length-.06,wall/rows-.076,j===1&&!r?red:skin[(i+j)%4])
    }
   }
   if(rise<1)continue
   const Z=z+wall
   for(let k=0;k<sections;k++){
    const v=k/sections,b=2*Math.abs(v-.5)
    if(t<.16+.33*u+.08*(1-b))continue
    if(r){
     const a=PI*(v-.5),a1=a+PI/sections
     beam(x+R*sin(a),Y,Z+R*cos(a),x+R*sin(a1),Y,Z+R*cos(a1),gauge)
     if(i===bays)continue
     if(t>.27+.33*u)beam(x+R*sin(a),Y,Z+R*cos(a),x+next*sin(a),Y+dy,Z+next*cos(a),.19)
     if(t>.48+.36*u+.15*(1-b)){
      const A=(a+a1)/2
      // At either rounded end the cladding tips with the contracting
      // ribs. The seam follows the chord, not a horizontal slice.
      q.setFromAxisAngle(axis,A).multiply(pitch.setFromAxisAngle(across,slope))
      pos.set(x+mid*sin(A),Y+dy/2,Z+mid*cos(A))
      part(2*Math.max(R,next)*sin(PI/sections/2),length-.04,.38,skin[(i*3+k)%4])
     }
    }else{
     const dx=w/sections,X=x-w/2+k*dx
     if(portal){
      for(const j of [0,1])box(X+dx/2,Y,Z-1.8*j,dx,.29,.29,steel)
      beam(X,Y,Z-(k%2)*1.8,X+dx,Y,Z-((k+1)%2)*1.8,.24,iron)
     }
     if(p.aisle&&Math.abs(X+dx/2-x)<w*.119)continue
     if(!portal)box(X+dx/2,Y,Z-.28,dx,.24,.46,steel)
     if(i<bays&&t>.57+.29*u+.13*v)
      box(X+dx/2,Y+dy/2,Z+.11,dx-.055,dy-.065,.31,skin[(k+i)%4])
    }
   }
  }
  if(bridge&&t>.055&&t<.992)gantry(p,t,wall)
 }

 const grid=glazing()
 function dome(p,t){
  const {x,y,z,height}=p
  for(const [a,b] of grid.edges){
   const [X,Y,Z]=grid.points[a],[U,V,W]=grid.points[b]
   if(Math.max(Z,W)>height*t)continue
   beam(x+X,y+Y,z+Z,x+U,y+V,z+W,(Z||W)?.16:.55,steel)
  }
  for(let i=-6;i<=6;i++)if(t>.36+.04*i){
   const l=2*sqrt(160-4*i*i)
   box(x+i*2,y,z+.3,1.7,l,.6,iron)
   box(x+i*2,y,z+.68,1.3,l,.17,0x50603c)
  }
 }
 function pad(p,t){
  const r=p.diameter/2
  for(let j=-r+2;j<r;j+=4){
   const d=sqrt(r*r-j*j)
   if(j+r<2*r*t)box(p.x,p.y+j,p.z+.09,2*d,3.92,.25,slab)
  }
 }
 return {mesh,finish,building,dome,pad}
}

// Hide only for the lifetime of a PC render. In particular, never leave
// the shared excursion with a partial factory or an unlit survey atlas.
export function buildSite(scene,kit,plan,m,works,dust){
 const parts=assembly(scene,kit)
 const saved=[],atlas=scene.userData.siteSun?.surveyLight
 const plots=[['hall',[plan.hall]],['home',plan.homes],['farm',plan.greenhouses],['store',[plan.store]]]
 const yards=['garage','plant','canopy'].map((id,i)=>[id,plan.terraces.filter(p=>p.tier===i+1)])
 const sites=new Map()
 for(const [id,list] of plots)list.forEach(({x,y},i)=>sites.set(x+','+y,{id,i}))
 let survey,lastFrame
 function visible(o,on){
  if(!o||o.visible===on)return
  saved.push([o,o.visible])
  o.visible=on
 }
 function requirePart(o,built){if(!built)visible(o,false)}
 function residential(root,p){
  for(const o of root.children){
   // A moduleRows instance contains several addresses. Draw its
   // original meshes independently while only some plots are occupied.
   if(o.isInstancedMesh){
    requirePart(o,/junctions/i.test(o.name)&&p.tubes)
    continue
   }
   const site=sites.get(o.position.x+','+o.position.y)
   if(!site){requirePart(o,p.hall);continue}
   if(p[site.id]<=site.i){visible(o,false);continue}
   if(root===m.shells||o.name==='vestibule'||o.name==='greenhouseEnd'){
    visible(o.children[0],true)
    visible(o.children.at(o.name==='greenhouseEnd'?-1:1),true)
   }
  }
 }
 function stage(p){
  const jobs={}
  for(const {id,progress} of p.active)(jobs[id]??=[]).push(progress)
  parts.mesh.count=0
  const shell=(q,t)=>parts.building(q,t)
  const lock={...plan.airlock,width:plan.airlock.diameter,height:plan.airlock.diameter}
  for(const [id,list,draw=shell] of [...plots,['factory',[plan.factory]],['airlock',[lock]],['pad',plan.pads,parts.pad]]){
   jobs[id]?.forEach((t,i)=>{
    const q=list[p[id]+i]
    if(q)draw(q,t)
   })
  }
  if(!p.factory){
   const n=Math.floor(p.shop)
   if(plan.shops[n])parts.building(plan.shops[n],p.shop-n,false)
  }
  if(p.dome<plan.domes.length)plan.domes.forEach((q,i)=>{
   const t=i<p.dome?1:jobs.dome?.[i-p.dome]
   if(t>0)parts.dome(q,t)
  })
  if(!(p.garage&&p.plant&&p.canopy))for(const [id,list] of yards){
   const t=p[id]||jobs[id]?.[0]||0
   list.forEach((q,i)=>{
    const progress=clamp(t*(list.length+1)/2-i/2)
    parts.building(q,progress,progress<1)
   })
  }
  parts.finish()
 }
 function apply(p){
  if(atlas){survey=atlas.value;atlas.value=null}
  if(lastFrame!==p){stage(p);lastFrame=p}
  visible(parts.mesh,parts.mesh.count>0)
  for(const [key,ready] of Object.entries({
   airlock:p.airlock,car:p.car>=1,arrival:p.pad,concourse:p.tubes,crew:p.work,
   train:p.line,haul:p.carrier>=1,signs:p.road,domes:p.dome>=plan.domes.length,
   terraces:p.garage&&p.plant&&p.canopy,stage2:p.shop>=2,stage3:p.shop>=4,
   stage4:p.head>=5,stage5:p.paver>=1,stage6:p.line
  }))requirePart(m[key],ready)
  // Door plates, greenhouse numbers and plant names are merged into
  // one sheet with batched rims. Install them at final handover. The
  // separate roadside cabinets can open as soon as their road does.
  if(p.road)for(const o of m.signs.children){
   if(o.isMesh)requirePart(o,p.complete)
   else if(o.name.startsWith('pad'))requirePart(o,Number(o.name.slice(3))<=p.pad)
  }
  requirePart(dust,p.digger>=plan.excavators.length&&p.car>=2)
  for(const [i,o] of m.fleet.children.entries())requirePart(o,p.car>=i+2)
  for(const o of m.excavators.children){
   const id=o.name.match(/^heavy-(\d+)-/)?.[1]
   if(id)requirePart(o,p.digger>=Number(id))
  }
  for(const o of m.field.children){
   if(o.name==='pads')o.children.forEach((pad,i)=>requirePart(pad,p.pad>i))
   else if(o.name==='driver')requirePart(o,p.driver)
   else if(o.name==='depot')requirePart(o,p.tanks)
   else if(o.name==='relay')requirePart(o,p.comms)
  }
  residential(m.shells,p)
  residential(m.docks,p)
  if(!p.factory){
   visible(works.getObjectByName('dispatchLighting'),false)
   let i=0
   for(const o of m.factory.children){
    if(o.name!=='workshop'||++i>p.shop){visible(o,false);continue}
    for(const part of o.children)visible(part,true)
   }
  }
 }
 function restore(){
  if(atlas)atlas.value=survey
  for(let i=saved.length-1;i>=0;i--){
   const [o,on]=saved[i]
   o.visible=on
  }
  saved.length=0
 }
 return {apply,restore,dispose:()=>parts.mesh.dispose()}
}
