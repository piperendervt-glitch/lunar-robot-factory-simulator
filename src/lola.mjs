// LRO / LOLA LDEM_875S_20M (PDS pixel registration). See tools/terrain.
import {SITES,LOCAL,REGIONAL,SKYLINE,ATLAS_BYTES} from './lola-data.mjs'
export {SITES}
const site=SITES[0],lon=site.lon*Math.PI/180,c=Math.cos(lon),s=Math.sin(lon)
// The last measured cell is in stereographic raster axes, not local
// east / north. Keep the same registration for walking, driving and maps.
export const surveyLimit=12500
export const surveyRadius=(x,y)=>Math.max(Math.abs(c*x+s*y),Math.abs(s*x-c*y))
export const surveyed=(x,y)=>surveyRadius(x,y)<=surveyLimit
export const surveyCorner=(u,v)=>({x:c*u+s*v,y:s*u-c*v})
function bytes(data){
 const str=atob(data),out=new Uint8Array(str.length)
 for(let i=0;i<out.length;i++)out[i]=str.charCodeAt(i)
 return new DataView(out.buffer)
}
function heights(data){
 const input=bytes(data),out=new Float32Array(input.byteLength/2)
 for(let i=0;i<out.length;i++)out[i]=input.getInt16(i*2,true)*.5
 return out
}
const local=heights(LOCAL),regional=heights(REGIONAL)
function sample(field,n,u,v){
 const i=Math.floor(u),j=Math.floor(v),t=u-i,r=v-j,k=i+j*n
 return (field[k]*(1-t)+field[k+1]*t)*(1-r)+(field[k+n]*(1-t)+field[k+n+1]*t)*r
}
const limit=(a,b)=>Math.max(0,Math.min(b,a))
// Same raster, same posts as elevation(). The regional DEM is spaced
// ten times further apart. A continuous derivative matters at a rim.
function cubic(field,n,u,v){
 const i=Math.floor(u),j=Math.floor(v),k=i+j*n
 const blend=(a,b,c,d,t)=>b+.5*t*(c-a+t*(2*a-5*b+4*c-d+t*(3*(b-c)+d-a)))
 const row=k=>blend(field[k-1],field[k],field[k+1],field[k+2],u-i)
 return blend(row(k-n),row(k),row(k+n),row(k+2*n),v-j)
}
export function regionalElevation(x,y){
 const a=c*x+s*y,b=s*x-c*y,d=Math.max(Math.abs(a),Math.abs(b))
 if(d<=2790)return elevation(x,y)
 const u=62.5+a/200,v=62.5+b/200
 if(u<1||v<1||u>=124||v>=124)return elevation(x,y)
 const h=cubic(regional,126,u,v)
 if(d>=2990)return h
 const t=(d-2790)/200
 return elevation(x,y)+t*(h-sample(regional,126,u,v))
}
// Optional interpolation for the sub-pixel relief in the title ride.
// Keep the original pixel registration and all measured sample values.
export function cubicElevation(x,y){
 const u=149.5+(c*x+s*y)/20,v=149.5+(s*x-c*y)/20
 if(u<1||v<1||u>=298||v>=298)return elevation(x,y)
 return cubic(local,300,u,v)
}
// The source raster remains in polar stereographic axes. Map local east,
// north into increasing sample, line respectively. No re-levelling.
export function elevation(x,y){
 const a=c*x+s*y,b=s*x-c*y,d=Math.max(Math.abs(a),Math.abs(b))
 if(d<=2790)return sample(local,300,149.5+a/20,149.5+b/20)
 const outer=sample(regional,126,limit(62.5+a/200,124.999999),limit(62.5+b/200,124.999999))
 if(d>=2990)return outer
 const t=(d-2790)/200
 return (1-t)*sample(local,300,149.5+a/20,149.5+b/20)+t*outer
}

// At each station and bearing store two supporting rays, chosen from
// z=-60 m and +40 m. Re-evaluate both at the actual receiver height.
const rays=bytes(SKYLINE)
function slope(k,z){
 return Math.max(rays.getInt16(k,true)/32768-rays.getUint8(k+2)*z/(255*1800),
                 rays.getInt16(k+3,true)/32768-rays.getUint8(k+5)*z/(255*1800))
}
function bearing(k,z,odd){
 const left=slope(k,z)
 if(!odd)return left
 const next=k%2160===2154?k-2154:k+6
 return (left+slope(next,z))*.5
}
// i is a half-degree index from 0 through 719 clockwise from north.
export function farSlope(x,y,z,i){
 const u=limit(x/150+8,15.999999),v=limit(y/150+8,15.999999)
 const a=Math.floor(u),b=Math.floor(v),t=u-a,r=v-b
 const k=((a+17*b)*360+(i>>1))*6,q=i&1,l=k+17*2160
 return (bearing(k,z,q)*(1-t)+bearing(k+2160,z,q)*t)*(1-r)
       +(bearing(l,z,q)*(1-t)+bearing(l+2160,z,q)*t)*r
}

function atlas(){
 const n=129,input=bytes(ATLAS_BYTES)
 const light=new Float32Array(n*n),dark=new Uint16Array(n*n),psr=new Uint8Array(n*n)
 for(let i=0;i<n*n;i++){
  light[i]=input.getUint8(4*i)/255
  dark[i]=input.getUint16(4*i+1,true)
  psr[i]=input.getUint8(4*i+3)
 }
 return {n,step:10,light,dark,psr}
}
export const ATLAS=atlas()
