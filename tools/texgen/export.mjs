// Run from the project root. The shared CPU rasterizer needs no WebGL context.
import {existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {Box3} from 'three'
import {model} from '../../src/assemblies.mjs'
import {cameras,directions,models,rasterize} from '../../src/projection.mjs'
import {png} from './png.mjs'

const size=1536,root='logs/texgen',manifest=root+'/views.json'
const selection=process.argv.length>2?process.argv.slice(2):models
const views=existsSync(manifest)?JSON.parse(readFileSync(manifest,'utf8')):{}

// Shallow, screen-space contact shadows on the white reference only.
// Compare with the local plane to avoid dark rings on grazing surfaces.
function slope(z,before,after){
 if(!isFinite(before)||!isFinite(after))return 0
 return Math.abs(z-before)<Math.abs(after-z)?z-before:after-z
}
function shade(depth,k,x,y,metersPerPixel,range){
 let hits=0
 const z=depth[k],dx=slope(z,depth[k-1],depth[k+1]),dy=slope(z,depth[k-size],depth[k+size])
 for(let r=1;r<=8;r*=2){
  const limit=z-2*r*metersPerPixel/range
  if(x>=r&&depth[k-r]<limit-r*dx)hits++
  if(x+r<size&&depth[k+r]<limit+r*dx)hits++
  if(y>=r&&depth[k-r*size]<limit-r*dy)hits++
  if(y+r<size&&depth[k+r*size]<limit+r*dy)hits++
 }
 return 1-.045*hits
}
for(const name of selection){
 if(!models.includes(name))throw new Error('Choose from '+models.join(', '))
 const body=model(name),viewsForBody=views[name]=cameras(new Box3().setFromObject(body,true))
 for(const dir of directions){
  const camera=viewsForBody[dir],path=root+'/'+name+'/'+dir+'/'
  mkdirSync(path,{recursive:true})
  Object.assign(camera,{size,pixelsPerMeter:size/camera.span,depthEncoding:'linear 16-bit, 0 = near, 65535 = far, alpha = coverage'})
  const {depth,white,color}=rasterize(body,camera,size,true)
  const gray=Buffer.alloc(size*size*4),clay=Buffer.alloc(size*size*4),rgb=Buffer.alloc(size*size*4)
  for(let k=0;k<depth.length;k++){
   if(!Number.isFinite(depth[k]))continue
   const j=4*k,z=Math.max(0,Math.min(65535,Math.round(65535*depth[k])))
   gray.writeUInt16BE(z,j);gray[j+2]=gray[j+3]=255
   const dark=shade(depth,k,k%size,Math.floor(k/size),camera.span/size,camera.far-camera.near)
   clay[j]=clay[j+1]=clay[j+2]=Math.round(white[k]*dark)
   rgb[j]=color[3*k];rgb[j+1]=color[3*k+1];rgb[j+2]=color[3*k+2]
   clay[j+3]=rgb[j+3]=255
  }
  png(path+'depth.png',size,true,gray)
  png(path+'white.png',size,false,clay)
  png(path+'color.png',size,false,rgb)
 }
 console.log(name,directions.join(' '))
}
writeFileSync(manifest,JSON.stringify(views,null,2)+'\n')
