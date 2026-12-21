// The same radial field serves mechanics and rendering. Longitude runs
// east from +X and the first row is the south pole.
import {STEP,SCALE,VOLUME,RYUGU_BYTES} from './ryugu-data.mjs'
export {STEP,VOLUME}
const width=360/STEP,height=180/STEP

function unpack(){
 const bytes=atob(RYUGU_BYTES),field=new Uint16Array(width*(height+1))
 let pending=0,n=0,pos=4,k
 function take(length){
  while(n<length){
   if(pos>=bytes.length)throw Error('Truncated Ryugu grid')
   pending|=bytes.charCodeAt(pos++)<<n
   n+=8
  }
  const x=pending&((1<<length)-1)
  pending>>>=length;n-=length
  return x
 }
 for(let i=width;i<height*width;i++){
  if(i%24===0)k=take(4)
  let q=0
  while(!take(1))q++
  const x=(q<<k)|take(k)
  const predicted=field[i-width]+(i%width?field[i-1]-field[i-width-1]:0)
  field[i]=predicted+((x>>1)^-(x&1))
 }
 // Only the decoder expands each single pole into a full row.
 field.fill(bytes.charCodeAt(0)+256*bytes.charCodeAt(1),0,width)
 field.fill(bytes.charCodeAt(2)+256*bytes.charCodeAt(3),height*width)
 return field
}
const grid=unpack()
export function radius(lat,lon){
 if(!Number.isFinite(lon)||!Number.isFinite(lat)||Math.abs(lat)>90)throw RangeError('Ryugu latitude and longitude required')
 const u=(lon-360*Math.floor(lon/360))/STEP,v=(lat+90)/STEP
 const i=Math.min(width-1,Math.floor(u)),j=Math.min(height-1,Math.floor(v))
 const p=j*width+i,q=p+(i===width-1?1-width:1),x=u-i,y=v-j
 const a=grid[p],b=grid[q],c=grid[p+width],d=grid[q+width]
 return ((a+(b-a)*x)*(1-y)+(c+(d-c)*x)*y)/SCALE
}
