// A half-height strip for sectional
// doors and engraved bay numbers. A matching relief plane stores height,
// roughness and lamp radiance, converted to tangent slopes once at setup.
import * as T from 'three'
import {solarShader} from './shadows.mjs'
import {bindScans} from './scan-finish.mjs'
import {cladding} from './future-cladding.mjs'
import {SENSOR} from './exposure.mjs'
import {loadingBay} from './future-hangars.mjs'
import {serviceCourt,shelfLevels,envelope} from './future-terraces.mjs'

const size=2048,strip=1024
// A stencil with cut corners and an open bridge through each counter.
const strokes={
 D:['11110','10001','10001','10001','10001','10001','11110'],
 O:['01110','10001','10001','10001','10001','10001','01110'],
 C:['01111','10000','10000','10000','10000','10000','01111'],
 K:['10001','10010','10100','11000','10100','10010','10001'],
 0:['01110','10001','10011','10101','11001','10001','01110'],
 1:['00100','01100','10100','00100','00100','00100','11111'],
 2:['11110','00001','00001','01110','10000','10000','11111'],
 3:['11110','00001','00001','01110','00001','00001','11110'],
 4:['10010','10010','10010','11111','00010','00010','00010'],
 5:['11111','10000','10000','11110','00001','00001','11110'],
 6:['01110','10000','10000','11110','10001','10001','01110'],
 7:['11111','00001','00010','00100','00100','00100','00100'],
 8:['01110','10001','10001','01110','10001','10001','01110'],
 9:['01110','10001','10001','01111','00001','00001','01110']
}
function paint(cells){
 const canvas=()=>{
  const c=document.createElement('canvas')
  c.width=size;c.height=strip
  return c.getContext('2d',{willReadFrequently:true})
 }
 const albedo=canvas(),bump=canvas()
 let seed=1824
 const rand=()=>((seed=Math.imul(1664525,seed)+1013904223)>>>0)/4294967296
 // Enamelled roller doors, repaired in sections. Keep the identification
 // strip below independent of the shutter pigment.
 const palette=['#979995','#858b8b','#a6a29b','#a8a8a4','#909799','#6c7170','#aaa69f','#9c9d97']
 const frame='#464c50',panel='#a7a59b',joint='#222728',teal='#4f5556'
 function rect(x,y,w,h,c,height=127,rough=175,lamp=0){
  albedo.fillStyle=c;albedo.fillRect(x,y,w,h)
  bump.fillStyle='rgb('+height+','+rough+','+lamp+')';bump.fillRect(x,y,w,h)
 }
 function speckle(h,n){
  for(let j=0;j<n;j++){
   const y=rand()**.63*h
   albedo.fillStyle=rand()<.55?'rgba(61,51,42,.32)':'rgba(183,162,132,.25)'
   albedo.fillRect(255*rand(),y,rand()<.045?3+19*rand():1.4,rand()*1.7)
  }
 }
 function tile(i,j,draw){
  for(const ctx of [albedo,bump]){
   ctx.save();ctx.translate(256*i,512*j)
   ctx.beginPath();ctx.rect(0,0,256,512);ctx.clip()
  }
  draw()
  speckle(512,520)
  for(const ctx of [albedo,bump])ctx.restore()
 }
 for(let i=0;i<8;i++){
  tile(i,0,()=>{
   rect(0,0,256,512,palette[i])
   for(let j=0;j<12;j++){
    const y=j*43
    if((7*i+5*j)%9===0)rect(0,y,256,43,'#777a77',129,143)
    rect(0,y,256,5,joint,81)
    rect(0,y+5,256,3,'#a8abaa',161)
    for(const x of [11,124,236]){
     rect(x,y+2,11,10,frame,170)
     rect(x+2,y+4,7,3,panel,181)
    }
   }
   if(i%3!==0)for(const x of [19,94,169]){
    rect(x,188,65,53,frame,161)
    rect(x+4,192,57,44,'#132a2e',101,60)
    rect(x+4,224,57,4,teal,118,90,rand()>.5?42:0)
   }
   rect(0,361,256,17,i%2?teal:frame,149)
   rect(0,493,256,19,joint,144)
   for(let j=0;j<46;j++)rect(rand()*250,484-rand()*32,1+rand()*3,13,'#776652',120)
  })
  tile(i,1,()=>{
   for(let j=0;j<5;j++){
    const y=102*j,bay=i+8*j
    const text='DOCK '+String(bay+1).padStart(2,'0')
    rect(0,y,256,102,frame,127)
    rect(5,y+5,246,92,cells[bay]?.available?'#067448':'#0e4d90',114,161,88)
    for(let k=0;k<text.length;k++)strokes[text[k]]?.forEach((line,v)=>{
     for(let u=0;u<5;u++)if(line[u]==='1')
      rect(13+k*34+u*5.5,y+20+v*8,5.55,8.05,'#e4e6df',136,147,247)
    })
    for(const x of [9,243])for(const v of [9,83])rect(x,y+v,4,5,'#777974',159)
    rect(5,y+89,246,7,'#504c44',135)
    for(let k=0;k<74;k++)albedo.fillRect(5+246*rand(),y+82+9*rand(),rand()*7,2)
   }
  })
 }
 rect(40,24,134,72,'#504e4b')
 const img=bump.getImageData(0,0,size,strip).data
 const data=new Uint8Array(img.length)
 for(let i=0;i<img.length;i+=4){
  const dx=(img[i-4]-img[i+4])||0,dy=(img[i+4*size]-img[i-4*size])||0
  data[i]=128+Math.max(-115,Math.min(115,dx))
  data[i+1]=128+Math.max(-115,Math.min(115,dy))
  data[i+2]=img[i+1]
  data[i+3]=img[i+2]
 }
 const map=new T.CanvasTexture(albedo.canvas)
 map.colorSpace=T.SRGBColorSpace
 const relief=new T.DataTexture(data,size,strip)
 relief.flipY=relief.generateMipmaps=relief.needsUpdate=true
 relief.minFilter=T.LinearMipMapLinearFilter
 relief.magFilter=T.LinearFilter
 return {map,relief}
}

export function facades(cells,kit){
 const {map,relief}=paint(cells)
 const p=[],uv=[],idx=[],course=[],edges=[],shelf=[]
 const shutters=[]
 let floor,stock,levels
 let state=376329
 const sample=()=>((state=Math.imul(state,1664525)+1013904223)>>>0)/4294967296
 function plate(x,y,z,w,h,side,run,lot,back){
  const i=p.length/3
  const u=side?-run:w,v=side?w:-run
  const l=side?x+run:x-w/2,r=side?y-w/2:y
  p.push(l,r,z,l+u,r+v,z,l+u,r+v,z+h,l,r,z+h)
  uv.push(.03,.94,.05,.94,.05,.97,.03,.97)
  idx.push(i,i+1,i+2,i,i+2,i+3)
  const length=Math.hypot(u,v)
  const level=side?null:levels.reduce((a,b)=>!a||Math.abs(z+.5*h-b.z)<Math.abs(z+.5*h-a.z)?b:a,null)
  for(let k=0;k<4;k++){
   const s=k===1||k===2?length:0,t=k>=2?h:0
   edges.push(s,t,length,h)
   // Fired backers are overlapped by coated access panels and
   // removable bare covers in the recessed equipment courts.
   course.push(lot,back>0?2:lot>.84?2:lot>.38?1:0,floor,1)
   shelf.push(level?z+t-level.z:100,level?.reach||0,back>0?-back:run*s/length)
  }
  // Close the folded leaf against the backing. The return flange is
  // steel, with a horizontal cap above and below the ventilation space.
  const j=i+4,X=side?x:l+w,Y=side?r:y
  const a=side?X:l+w,b=side?r:r-run
  const c=side?l:X,d=side?r:Y
  p.push(a,b,z,c,d,z,c,d,z+h,a,b,z+h,l,r,z+h,l+u,r+v,z+h,X,Y,z+h,l,r,z,X,Y,z,l+u,r+v,z)
  idx.push(j,j+1,j+2,j,j+2,j+3,j+4,j+5,j+6,j+7,j+8,j+9)
  for(let k=0;k<10;k++){
   uv.push(.03,.93)
   if(k<4)edges.push(k===1||k===2?run:0,k<2?0:h,run,h)
   else edges.push(1,1,2,2)
   course.push(lot,2,floor,2)
   shelf.push(100,0,0)
  }
 }
 function sheet(x,y,z,w,h,col,top,bottom,side=false){
  if(stock){
   // On the service line the folded shields run west of the fixed
   // solar azimuth. Keep their 35 cm return inside the pipe supports.
   // The exposed ends and the access courts remain flush.
   const layout=sample(),shade=!side&&y<stock&&layout>.24
   const cols=shade?4:layout<.17?1:layout<.70?2:4
   const rows=Math.max(1,Math.round(h/(cols===1?3:6)))
   for(let j=0;j<rows;j++){
    const lot=sample()
    for(let k=0;k<cols;k++){
     const a=w*((k+.5)/cols-.5)
     const reach=w/cols*Math.tan(((shade?12.5:0)+.2+.3*sample())*Math.PI/180)
     plate(x+(side?0:a),y+(side?a:0),z+h*j/rows,w/cols,h/rows,side,
       reach,lot+.54*(sample()-.5),side?0:Math.max(0,y-stock-.2))
    }
   }
   return
  }
  const i=p.length/3
  const dx=side?0:w/2,dy=side?w/2:0
  p.push(x-dx,y-dy,z,x+dx,y+dy,z,x+dx,y+dy,z+h,x-dx,y-dy,z+h)
  const l=(256*col+2)/size,r=l+252/size
  const t=1-(top+2)/strip,b=1-(bottom-2)/strip
  uv.push(l,b,r,b,r,t,l,t)
  idx.push(i,i+1,i+2,i,i+2,i+3)
  for(let k=0;k<4;k++){
   course.push(0,0,0,0);edges.push(0,0,1,1);shelf.push(100,0,0)
  }
 }
 for(const {x,y,z,q,i,panel,lift,h} of cells){
  const col=Math.floor(panel*8)
  stock=q.tier===1?0:y
  floor=z
  levels=shelfLevels(q)
  if(q.tier===1){
   if(lift<5){
    shutters.push([p.length,x+.98,y-.76,z+5.43])
    sheet(x,y+.285,z+lift,5,5-lift,col,lift*100,512)
   }
   const top=512+102*Math.floor(i/8)
   sheet(x-1.36,y-.607,z+5.055,1.96,.69,i%8,top,top+102)
  }else{
   const shed=loadingBay(q),base=shed?h-22.5:h
   const rows=Math.max(1,Math.round(base/12)),inset=serviceCourt(q)
   for(let j=0;j<rows;j++){
    const top=(Math.floor(q.x/6)+j)%3===0?512:0
    const mid=base*(j+.5)/rows
    const setback=inset&&Math.abs(x-q.x)<inset.width/2&&mid>inset.low&&mid<inset.high?inset.depth:0
    sheet(x,y+setback-(shed?.69:.09),z+base*j/rows,5.99,base/rows,(col+j)%8,top,top+512)
   }
   if(x===q.x+q.width/2-3){
    const {length}=envelope(q),nx=Math.ceil(length/6),ny=Math.round(h/12),step=length/nx
    for(let k=0;k<nx;k++)for(let j=0;j<ny;j++){
     const top=(j+nx)%2?512:0
     sheet(x+3.08,y+(k+.5)*step,z+h*j/ny,step,h/ny,(col+5*k+j)%8,top,top+512,true)
    }
   }
  }
 }
 const g=new T.BufferGeometry()
 // The doors below the lintel see the same exterior strip that lights
 // the apron. Interpolate the vector to the diffuser over each leaf.
 const toStrip=new Float32Array(p.length)
 for(const [i,u,v,w] of shutters)for(let j=i;j<i+12;j+=3){
  toStrip.set([u-p[j],v-p[j+1],w-p[j+2]],j)
 }
 g.setAttribute('towardStrip',new T.BufferAttribute(toStrip,3))
 g.setAttribute('position',new T.Float32BufferAttribute(p,3))
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 g.setAttribute('course',new T.Float32BufferAttribute(course,4))
 g.setAttribute('panelEdge',new T.Float32BufferAttribute(edges,4))
 g.setAttribute('overhang',new T.Float32BufferAttribute(shelf,3))
 g.setIndex(idx)
 g.computeVertexNormals()
 const m=new T.MeshStandardMaterial({map})
 m.defines.PLANE_RECEIVER=1
 m.defines.SERVICE_COURTS=1
 if(kit.cinematic)m.defines.CINEMATIC_STOCK=1
 kit.slabs.push(m)
 m.onBeforeCompile=sh=>{
  solarShader(sh)
  sh.uniforms.finishMap={value:relief}
  sh.vertexShader='attribute vec3 towardStrip; varying vec3 stripRay;\n'+sh.vertexShader
   .replace('#include <begin_vertex>','$&\nstripRay=towardStrip;')
  sh.fragmentShader='uniform sampler2D finishMap; varying vec3 stripRay;\n'+sh.fragmentShader
   .replace('#include <lights_fragment_maps>',`$&
    if(stripRay.z>0.){
     // Integrate the 2.07 m, 400 W, 120 lm/W downlight along its
     // length. The 5 m frame masks rays above the opening.
     float pass=smoothstep(.00,.14,.76*stripRay.z/1.045-.43);
     for(int i=-1;i<=1;i++){
      vec3 d=stripRay+vec3(.69*float(i),0.,0.);
      float r2=dot(d,d)+.69*.055*RECIPROCAL_PI;
      float cosines=max(0.,dot(d,geometryNormal*mat3(viewMatrix)))*d.z;
      irradiance+=vec3(1.,.81,.54)*pass*cosines*${(16000*SENSOR/(136000*Math.PI)).toFixed(6)}/(r2*r2);
     }
    }`)
   .replace('#include <roughnessmap_fragment>',`$&
    vec4 finishLayer=texture2D(finishMap,vMapUv);
    roughnessFactor=finishLayer.b;`)
   .replace('#include <normal_fragment_maps>',`$&
    vec2 tiltFace=finishLayer.rg*2.-1.;
    #ifdef SURFACE_SCANS
     if(courseInfo.w!=0.&&stockReady)tiltFace=vec2(0.);
    #endif
    vec3 sideN=normal*mat3(viewMatrix);
    normal=normalize(normal+mat3(viewMatrix)*vec3(vec2(-sideN.y,sideN.x)*tiltFace.x,tiltFace.y));`)
   .replace('#include <emissivemap_fragment>',`$&
    if(vMapUv.y<.5){
     vec3 field=diffuseColor.b>diffuseColor.g?vec3(.004,.19,1.):vec3(.004,.83,.26);
     vec3 opal=mix(field,vec3(1.),smoothstep(.36,.95,finishLayer.a));
     totalEmissiveRadiance+=opal*smoothstep(.01,.34,finishLayer.a)*${(500*SENSOR/136000).toFixed(5)};
    }else totalEmissiveRadiance+=diffuseColor.rgb*finishLayer.a*${(2050*SENSOR/136000).toFixed(4)};`)
  bindScans(sh,kit.scans)
  if(m.defines.SURFACE_SCANS)cladding(sh,kit.scans)
 }
 const board=new T.Mesh(g,m)
 board.name='service-fronts'
 board.castShadow=board.receiveShadow=true
 return board
}
