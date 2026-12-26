// Layout in a single 2048 atlas: compressor panels, light wells, sectional
// doors and engraved bay numbers. A matching relief plane stores height,
// roughness and lamp radiance, converted to tangent slopes once at setup.
import * as T from 'three'
import {solarShader} from './shadows.mjs'
import {bindScans,scanCeramic} from './scan-finish.mjs'
import {SENSOR} from './exposure.mjs'
import {loadingBay} from './future-hangars.mjs'
import {serviceCourt} from './future-terraces.mjs'

const size=2048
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
  c.width=c.height=size
  return c.getContext('2d',{willReadFrequently:true})
 }
 const albedo=canvas(),bump=canvas()
 let seed=1824
 const rand=()=>((seed=Math.imul(1664525,seed)+1013904223)>>>0)/4294967296
 const palette=['#525350','#515252','#53504c','#565654','#51534f','#4c4e4d','#555451','#565653']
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
  for(const row of [0,1])tile(i,row,()=>{
   rect(0,0,256,512,frame)
   // 6 x 12 m sheet, either four large plates or a staggered
   // 2 x 3 m bond. There is no habitable floor behind these plates.
   const w=row?85:256,h=row?128:171
   for(let y=0;y<510;y+=h)for(let x=0;x<254;x+=w){
    rect(x+3,y+5,w-7,h-9,palette[(i+Math.floor(rand()*3))%8],148)
    rect(x+2,y+h-6,w-4,6,joint,100)
    rect(x+3,y+4,w-6,3,'#736f68',164)
    // Fines sift from the clamp line and are trapped on the lower lip.
    // Several widths of grains share an origin at a loose joint.
    if(rand()<.48){
     const u=x+4+(rand()<.5?0:w-32),run=h*(.11+.84*rand())
     const plume=albedo.createLinearGradient(u,y+4,u,y+run)
     plume.addColorStop(0,'rgba(43,45,44,.43)')
     plume.addColorStop(1,'rgba(56,58,57,0)')
     albedo.fillStyle=plume
     for(let j=0;j<9;j++)albedo.fillRect(u+rand()*21,y+5,2+rand()*9,run*(.4+.6*rand()))
    }
    albedo.fillStyle='rgba(130,130,127,.14)'
    albedo.fillRect(x+4,y+h-16,w-8,10)
    for(const u of [x+6,x+w-10])for(const v of [y+9,y+h-12])
     rect(u,v,3,3,frame,168)
    for(let k=0;k<10;k++)rect(x+rand()*w,y+h-7-rand()*4,rand()*7,4,'#545452',125)
   }
   if(i===2||i===5){
    rect(19,191,126,180,joint,101)
    rect(28,200,108,161,frame,143)
    rect(33,212,96,66,'#30363a',137)
    rect(37,221,87,46,'#41494b',156)
    rect(38,290,41,13,'#919085',154)
    rect(105,307,22,31,panel,175)
    for(const v of [221,324])rect(22,v,18,25,'#686660',187)
   }else if(!row&&i%3===1){
    rect(13,70,218,178,joint,90)
    for(let j=0;j<11;j++){
     rect(14,76+j*15,216,8,frame,155)
     rect(14,76+j*15,216,2,panel,198)
    }
   }else if(i===3||i===0){
    for(let j=0;j<3;j++){
     const x=21+j*21
     rect(x-4,0,23,512,joint,79)
     rect(x,0,14,512,frame,196,97)
     rect(x+8,0,5,512,'#898886',221,92)
     for(let k=0;k<6;k++)rect(x-2,33+k*88,18,6,panel,159,137)
    }
   }
  })
  tile(i,2,()=>{
   rect(0,0,256,512,palette[i])
   for(let j=0;j<12;j++){
    const y=j*43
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
  tile(i,3,()=>{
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
 const img=bump.getImageData(0,0,size,size).data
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
 const relief=new T.DataTexture(data,size,size)
 relief.flipY=relief.generateMipmaps=relief.needsUpdate=true
 relief.minFilter=T.LinearMipMapLinearFilter
 relief.magFilter=T.LinearFilter
 return {map,relief}
}

export function facades(cells,kit){
 const {map,relief}=paint(cells)
 const p=[],uv=[],idx=[]
 function sheet(x,y,z,w,h,col,top,bottom,side=false){
  const i=p.length/3
  const dx=side?0:w/2,dy=side?w/2:0
  p.push(x-dx,y-dy,z,x+dx,y+dy,z,x+dx,y+dy,z+h,x-dx,y-dy,z+h)
  const l=(256*col+2)/size,r=l+252/size
  const t=1-(top+2)/size,b=1-(bottom-2)/size
  uv.push(l,b,r,b,r,t,l,t)
  idx.push(i,i+1,i+2,i,i+2,i+3)
 }
 for(const {x,y,z,q,i,panel,lift,h} of cells){
  const col=Math.floor(panel*8)
  if(q.tier===1){
   if(lift<5)sheet(x,y+.285,z+lift,5,5-lift,col,1024+lift*100,1536)
   const top=1536+102*Math.floor(i/8)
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
    const nx=Math.ceil(q.length/6),ny=Math.round(h/12),step=q.length/nx
    for(let k=0;k<nx;k++)for(let j=0;j<ny;j++){
     const top=(j+nx)%2?512:0
     sheet(x+3.08,y+(k+.5)*step,z+h*j/ny,step,h/ny,(col+5*k+j)%8,top,top+512,true)
    }
   }
  }
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(p,3))
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 g.setIndex(idx)
 g.computeVertexNormals()
 const m=new T.MeshStandardMaterial({map})
 m.defines.PLANE_RECEIVER=1
 kit.slabs.push(m)
 m.onBeforeCompile=sh=>{
  solarShader(sh)
  sh.uniforms.finishMap={value:relief}
  sh.fragmentShader='uniform sampler2D finishMap;\n'+sh.fragmentShader
   .replace('#include <roughnessmap_fragment>',`$&
    vec4 finishLayer=texture2D(finishMap,vMapUv);
    roughnessFactor=finishLayer.b;`)
   .replace('#include <normal_fragment_maps>',`$&
    vec2 tiltFace=finishLayer.rg*2.-1.;
    vec3 sideN=normal*mat3(viewMatrix);
    normal=normalize(normal+mat3(viewMatrix)*vec3(vec2(-sideN.y,sideN.x)*tiltFace.x,tiltFace.y));`)
   .replace('#include <emissivemap_fragment>',`$&
    totalEmissiveRadiance+=diffuseColor.rgb*finishLayer.a*${(2050*SENSOR/136000).toFixed(4)};`)
  bindScans(sh,kit.scans)
  if(m.defines.SURFACE_SCANS)scanCeramic(sh,kit.scans)
 }
 const board=new T.Mesh(g,m)
 board.name='service-fronts'
 board.receiveShadow=true
 return board
}
