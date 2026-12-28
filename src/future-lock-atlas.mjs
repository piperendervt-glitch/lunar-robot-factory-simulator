// Packed local transport from tools/lock-bake. Decode once before upload,
// so trilinear filtering between door positions always blends linear light.
import {DataTexture,Data3DTexture,HalfFloatType,LinearFilter,DataUtils} from 'three'
import {unzlibSync} from 'three/examples/jsm/libs/fflate.module.js'
import {SENSOR} from './exposure.mjs'
const W=512,H=712,N=W*H
export function lockAtlas(compressed){
 const encoded=unzlibSync(compressed)
 if(encoded.length!==15*N)throw Error('Lock atlas size')
 const pixels=new Uint16Array(20*N),table=new Uint16Array(65536)
 for(let g=0;g<256;g++)for(let c=0;c<256;c++){
  const lux=Math.max(0,2**(g/14+(c-128)/24)-1)*.25
  table[256*g+c]=DataUtils.toHalfFloat(Math.min(65504,lux*SENSOR/136000))
 }
 let p=0
 for(let stage=0;stage<5;stage++)for(let y=0;y<H;y++){
  let g=0,r=0,b=0
  for(let x=0,i=3*stage*N+y*W;x<W;x++,i++){
   g=(g+encoded[i])&255
   r=(r+encoded[i+N])&255
   b=(b+encoded[i+N*2])&255
   pixels[p++]=table[g*256+r]
   pixels[p++]=table[g*256+128]
   pixels[p++]=table[g*256+b]
   p++
  }
 }
 const map=new Data3DTexture(pixels,W,H,5)
 map.type=HalfFloatType
 map.minFilter=map.magFilter=LinearFilter
 map.needsUpdate=true
 return map
}
// The three colour channels store one white fixture each at 0.75 lx
// per code. Keep this 2 cm chart separate from the 4 cm indirect map.
export function lockDirect(compressed){
 const w=1024,h=1200,n=w*h
 const deltas=unzlibSync(compressed),pixels=new Uint8Array(4*n)
 if(deltas.length!==3*n)throw Error('Lock direct map size')
 for(let l=0;l<3;l++)for(let y=0;y<h;y++){
  let code=0
  for(let i=y*w;i<(y+1)*w;i++){
   code=(code+deltas[l*n+i])&255
   pixels[4*i+l]=code
  }
 }
 const map=new DataTexture(pixels,w,h)
 map.minFilter=map.magFilter=LinearFilter
 map.needsUpdate=true
 return map
}
function binary(base64){
 const bytes=atob(base64)
 const data=new Uint8Array(bytes.length)
 for(let i=0;i<bytes.length;i++)data[i]=bytes.charCodeAt(i)
 return data
}
export function embeddedLock(){
 return lockAtlas(binary(__LOCK_ATLAS__))
}
export function embeddedDirect(){
 return lockDirect(binary(__LOCK_DIRECT__))
}

// The common hardware already has one visibility pair per vertex.
// Keep the coating and the near-field light transport independent.
export function fitVisibility(hull){
 if(typeof __LOCK_ESCAPE__==='undefined')return
 const bytes=atob(__LOCK_ESCAPE__),data=new Uint8Array(bytes.length)
 for(let i=0;i<bytes.length;i++)data[i]=bytes.charCodeAt(i)
 const pass=unzlibSync(data),g=hull.geometry.attributes
 if(g.visibility.count>pass.length)throw Error('Stale pressure shell bake')
 for(let i=0;i<g.visibility.count;i++){
  g.visibility.setX(i,pass[i]/255)
  g.stowed.setX(i,pass[i]/255)
 }
}

// The lit cabinet returns project 41.5 mm in front of the check plate.
// At the oblique approach they mask about 100 mm of its left margin.
// Set the lettering inboard on both sides, leaving the fired border
// and the other signs in the shared canvas exactly where they were.
function insetCheck(face){
 const canvas=face?.material?.map?.image
 if(!canvas)return
 const uv=face.geometry.attributes.uv
 const x=Math.round(canvas.width*uv.getX(0)-.5)
 const y=Math.round(canvas.height*(1-uv.getY(0))-.5)
 const w=1+Math.round(canvas.width*(uv.getX(2)-uv.getX(0)))
 const h=1+Math.round(canvas.height*(uv.getY(0)-uv.getY(1)))
 const ctx=canvas.getContext('2d'),edge=12,inset=32
 const left=x+edge,top=y+edge,width=w-2*edge,height=h-2*edge
 // Canvas self-copies snapshot their source before the overlapping draw.
 ctx.drawImage(canvas,left,top,width,height,left+inset,top,width-2*inset,height)
 for(const start of [left,left+width-inset]){
  ctx.drawImage(canvas,left,top,1,height,start,top,inset,height)
 }
 face.material.map.needsUpdate=true
}

// The status plate reuses the sign atlas. Blank its two lighting
// channels across the UV switch so a long shutter cannot mix legends.
export function changeover(signs){
 insetCheck(signs.root.getObjectByName('check')?.children[0])
 const face=signs.root.getObjectByName('lock').children[0]
 const {label,frontLux}=face.geometry.attributes
 const led=label.getZ(0),wash=frontLux.getX(0),update=signs.update
 let last=1
 signs.update=(eye,frame,...args)=>{
  update(eye,frame,...args)
  const t=Math.max(0,Math.min(1,(Math.abs(frame.time-7)-.055)/.095))
  if(t===last)return
  last=t
  for(let i=0;i<label.count;i++){
   label.setZ(i,led*t)
   frontLux.setX(i,wash*t)
  }
  label.needsUpdate=frontLux.needsUpdate=true
 }
 return signs
}
