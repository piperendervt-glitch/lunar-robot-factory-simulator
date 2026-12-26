import * as T from 'three'
import {recentTracks} from './wheel-marks.mjs'
import {ROVER} from './power.mjs'
import {SCALE,STRIDE,eachNode} from './terrain.mjs'
import {lead} from './tread-profile.mjs'

// Constant, linear and quadratic coefficients in the three basis weights.
// The derivative is continuous even where the nearest node changes.
export const spline=[[.125,.75,.125],[-.5,0,.5],[.5,-1,.5]]

// Cache the 10 cm pressure archive in 16 m blocks. Moving the centre
// copies rows of bytes, without scanning the entire mission's tracks.
export function pressureMap(){
 const span=16*SCALE,half=4*span,n=2*half+1,tiles=new Map()
 const bytes=new Uint8Array(n*n),texture=new T.DataTexture(bytes,n,n,T.RedFormat)
 let source,rev,x0,y0
 function write(i,j,pa){
  const a=Math.floor(i/span),b=Math.floor(j/span),key=a+b*STRIDE
  let block=tiles.get(key)
  if(!block)tiles.set(key,block=new Uint8Array(span*span))
  const value=Math.round(255*clamp(pa/10000))
  block[i-a*span+(j-b*span)*span]=value
  const x=i-x0,y=j-y0
  if(x>=0&&x<n&&y>=0&&y<n)bytes[x+y*n]=value
 }
 function update(t,ox,oy,changes){
  const x=ox*SCALE-half,y=oy*SCALE-half
  let redraw=x!==x0||y!==y0
  if(source!==t.pressure||rev!==t.trackRev){
   if(source===t.pressure&&changes?.from===rev&&changes.to===t.trackRev){
    for(const k of [...changes.deletes,...Object.keys(changes.writes)]){
     const j=Math.round(k/STRIDE)
     write(k-j*STRIDE,j,source[k]||0)
    }
   }else{
    tiles.clear()
    eachNode(t.pressure,write)
    redraw=true
   }
   source=t.pressure;rev=t.trackRev
  }else if(!redraw)return
  if(redraw){
   x0=x;y0=y;bytes.fill(0)
   for(let b=Math.floor(y/span);b*span<y+n;b++)for(let a=Math.floor(x/span);a*span<x+n;a++){
    const block=tiles.get(a+b*STRIDE)
    if(!block)continue
    const u=a*span-x,v=b*span-y,left=Math.max(0,-u),right=Math.min(span,n-u)
    for(let j=Math.max(0,-v);j<Math.min(span,n-v);j++)
     bytes.set(block.subarray(j*span+left,j*span+right),(j+v)*n+u+left)
   }
  }
  texture.needsUpdate=true
 }
 return {texture,update}
}
const vec=a=>'vec3('+a.map(x=>x.toFixed(3)).join(',')+')'
export const trackShader=`
 uniform sampler2D uTrack,uPrint;
 uniform vec4 uWindow;
 uniform vec2 uPrintFocus;
 void basis(float t,out vec3 weight,out vec3 slope){
  const vec3 a=${vec(spline[0])},b=${vec(spline[1])},c=${vec(spline[2])};
  weight=a+t*(b+t*c);
  slope=b+(2.*t)*c;
 }
 // Return smoothed pressure and its two analytic gradients, in 10 kPa
 // and 10 kPa/metre. The texture border is zero and must never repeat.
 vec3 pressureField(vec2 p){
  ivec2 n=textureSize(uTrack,0);
  p*=${SCALE}.;
  vec2 node=floor(p+.5);
  ivec2 k=ivec2(node)+n/2;
  if(any(lessThan(k,ivec2(1)))||any(greaterThanEqual(k,n-1)))return vec3(0.);
  vec3 x,y,dx,dy;
  basis(p.x-node.x,x,dx);
  basis(p.y-node.y,y,dy);
  vec3 row,slope;
  for(int j=0;j<3;j++){
   ivec2 q=k+ivec2(0,j-1);
   vec3 v=vec3(texelFetchOffset(uTrack,q,0,ivec2(-1,0)).r,
               texelFetch(uTrack,q,0).r,texelFetchOffset(uTrack,q,0,ivec2(1,0)).r);
   row[j]=dot(v,x);slope[j]=dot(v,dx);
  }
  float fade=1.-smoothstep(52.,63.,max(abs(p.x),abs(p.y))/${SCALE}.);
  return fade*vec3(dot(row,y),${SCALE}.*vec2(dot(slope,y),dot(row,dy)));
 }
 // An additional shallow imprint is visible only inside the pressure
 // history. Suppress it beyond Nyquist and blend out at the cache edges.
 vec3 imprint(vec2 p,float pressure,float footprint){
  vec2 q=(p-uWindow.xy)*uWindow.z;
  // Fade about the actual (continuous) target. Keep the snapped cache
  // border and its last texel beyond the fade even on the smallest map.
  float fade=(1.-smoothstep(.29,.40,length(p-uPrintFocus)*uWindow.z))*
    smoothstep(.025,.32,pressure)*(1.-smoothstep(.009,.031,footprint));
  if(uWindow.z==0.||fade==0.)return vec3(0.);
  vec2 uv=q+.5,d=vec2(uWindow.w*uWindow.z,0.);
  float c=texture2D(uPrint,uv).r;
  vec2 grad=vec2(texture2D(uPrint,uv+d).r-texture2D(uPrint,uv-d).r,
                 texture2D(uPrint,uv+d.yx).r-texture2D(uPrint,uv-d.yx).r);
  return fade*vec3(grad*(.005/(2.*uWindow.w)),-.34*c);
 }
`

const clamp=x=>Math.max(0,Math.min(1,x))
// The centre of a V is 14 mm ahead of its ends. A fresh print replaces
// whatever the front and middle axles left in that particular footprint.
export function printDepth(old,x,y){
 const r=ROVER.b*.5
 const d=Math.abs(x+lead*Math.abs(y)/r)
 const area=clamp((r-Math.abs(y))/.012)*clamp((.035-d)/.011)
 return old+area*(.3+.7*clamp((.014-d)/.01)-old)
}

// Rasterise on the surface itself, without any transparent overlays or
// terrain displacement. Motion adds only newly crossed grousers.
export function printing(){
 const window=new T.Vector4(),focus=new T.Vector2(),map={value:null}
 let size,ppm,bytes,history,first,next
 function allocate(n,pixels){
  size=n;ppm=pixels
  bytes=new Uint8Array(n*n)
  map.value?.dispose()
  const texture=map.value=new T.DataTexture(bytes,n,n,T.RedFormat)
  texture.magFilter=texture.minFilter=T.LinearFilter
  texture.needsUpdate=true
  history=null
 }
 allocate(1,1)
 function stamp({x,y,c,s,scale}){
  const X=(x-window.x)*ppm+size/2-.5,Y=(y-window.y)*ppm+size/2-.5
  const r=Math.ceil(.09*ppm*scale)
  if(X< -r||X>=size+r||Y< -r||Y>=size+r)return false
  for(let j=Math.max(0,Math.ceil(Y-r));j<=Math.min(size-1,Y+r);j++)
   for(let i=Math.max(0,Math.ceil(X-r));i<=Math.min(size-1,X+r);i++){
    const u=(i-X)/ppm,v=(j-Y)/ppm,k=j*size+i
    bytes[k]=Math.round(255*printDepth(bytes[k]/255,(c*u+s*v)/scale,(c*v-s*u)/scale))
   }
  return true
 }
 function update(pressure,goal,quality){
  const current=quality>0?recentTracks.get(pressure):null
  if(!current?.marks.length){
   if(size>1)allocate(1,1)
   window.z=0
   return
  }
  const n=[0,1024,1536,2048][quality]
  if(size!==n)allocate(n,[0,120,160,200][quality])
  focus.set(goal.x,goal.y)
  let dirty=false
  if(current!==history||current.first!==first||
    Math.max(Math.abs(goal.x-window.x),Math.abs(goal.y-window.y))>.75){
   window.set(Math.round(goal.x),Math.round(goal.y),ppm/size,1/ppm)
   history=current;first=current.first;next=0
   bytes.fill(0);dirty=true
  }
  for(;next<history.marks.length;next++)if(stamp(history.marks[next]))dirty=true
  if(dirty)map.value.needsUpdate=true
 }
 return {update,bind(sh){
  sh.uniforms.uPrint=map;sh.uniforms.uWindow={value:window};sh.uniforms.uPrintFocus={value:focus}
 }}
}
