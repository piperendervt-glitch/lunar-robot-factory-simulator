// View transforms are in CSS pixels. Keep the inverse with the forward
// transform so dragging, wheel zoom and navigation use identical axes.
import {ATLAS,surveyed} from './lola.mjs'
import {ground,ICE_BASIN,NEAR_ICE} from './terrain.mjs'
import {terrainLight,clamp} from './physics.mjs'

export function chartFrame({x,y,span,angle=0},width,height){
 const scale=Math.min(width,height)/span,c=Math.cos(angle),s=Math.sin(angle)
 return {x,y,span,width,height,scale,angle,
  pixel(p){
   const u=(p.x-x)*scale,v=(p.y-y)*scale
   return [width/2+c*u+s*v,height/2+s*u-c*v]
  },
  metres(i,j){
   const a=(i-width/2)/scale,b=(j-height/2)/scale
   return {x:x+c*a+s*b,y:y+s*a-c*b}
  }}
}

const mid=(ATLAS.n-1)/2
export function polarIndex(x,y){
 const i=mid+Math.round(x/ATLAS.step),j=mid-Math.round(y/ATLAS.step)
 return i<0||i>=ATLAS.n||j<0||j>=ATLAS.n?-1:i+j*ATLAS.n
}
export function bestRidge(){
 let key=0
 for(let i=1;i<ATLAS.light.length;i++)if(ATLAS.light[i]>ATLAS.light[key])key=i
 return {x:(key%ATLAS.n-mid)*ATLAS.step,y:(mid-Math.floor(key/ATLAS.n))*ATLAS.step,light:ATLAS.light[key]}
}
const ridge=bestRidge()
export function atlasPlaces(w,D){
 return [
  {x:-3,y:-1,name:D('Base','基地'),span:20,icon:'base'},
  {...w.port,name:D('Landing pad','着陸場')+(w.port.paved?'':D(' site','予定地')),span:34,icon:'pad',obj:{kind:'port',id:'port'}},
  {...NEAR_ICE,name:D('Near ice · model','近くの氷（仮定）'),span:42,icon:'ice'},
  {...ICE_BASIN,name:D('Ice in shadow · model','永久影の氷（仮定）'),span:110,icon:'ice'},
  {...ridge,name:D('Sunlit ridge','日照の長い尾根')+' '+Math.round(ridge.light*100)+'%',span:200,icon:'sun'},
  ...(w.fission?[{...w.fission,name:D('Reactor','原子炉'),span:38,icon:'power',obj:{kind:'equipment',id:'reactor'}}]:[]),
  {x:0,y:0,name:D('Polar survey','測量全域'),span:35000,icon:'extent'}
 ]
}

// Generate the current patch in small row groups. The relief is illuminated
// from the northwest for readability. Independent blue shading uses actual
// Sun visibility samples, including intervening terrain and edited heights.
// Bilinear interpolation is for the chart alone. Cursor readings use the
// unfiltered physics, and permanent shadow is the surveyed binary mask.
export function* relief(w,{x,y,span,n},pixels,preview=false){
 // Keep sub-grid craters and their shadows off the orbital chart. Only
 // the survey overlay can reveal detail recorded by a robot on the ground.
 if(w.terrain?.rough)w={...w,terrain:{...w.terrain,rough:undefined}}
 const step=span/n,m=n+2,heights=new Float32Array(m*m)
 const X=i=>x+(i-.5-n/2)*step,Y=j=>y-(j-.5-n/2)*step
 const t=w.terrain?.estimated,lights=n>300?16:10,s=lights+1
 const light=new Float32Array(s*s)
 for(let j=0;j<=lights;j++)for(let i=0;i<=lights;i++){
  const u=x+(i/lights-.5)*span,v=y+(.5-j/lights)*span
  light[i+s*j]=!w.sun||t?1:preview?w.sun.vis:surveyed(u,v)?terrainLight(w.sun,u,v,ground(u,v,w)+.02,w):0
  if(i%4===0)yield
 }
 for(let j=0;j<m;j++){
  const v=Y(j)
  for(let i=0;i<m;i++){
   const u=X(i)
   heights[i+m*j]=ground(u,v,w)
  }
  if(!(j%4))yield
 }
 const interval=step<.2?.25:step<.5?.5:step<2?1:step<6?5:step<18?20:step<50?50:step<100?100:250
 for(let j=1;j<=n;j++){
  const v=Y(j),b=(j-.5)*lights/n,row=Math.floor(b),t=b-row
  for(let i=1;i<=n;i++){
   const u=X(i),p=4*(i-1+(j-1)*n)
   if(!surveyed(u,v)){pixels[p+3]=0;continue}
   const a=(i-.5)*lights/n,col=Math.floor(a),k=col+row*s,f=a-col
   const sun=((1-f)*light[k]+f*light[k+1])*(1-t)+((1-f)*light[k+s]+f*light[k+s+1])*t
   const q=i+j*m,h=heights[q],dx=(heights[q+1]-heights[q-1])/(2*step),dy=(heights[q+m]-heights[q-m])/(2*step)
   const steep=clamp((Math.hypot(dx,dy)-.155)*8)
   const contour=Math.floor(h/interval)!==Math.floor(heights[q-1]/interval)||Math.floor(h/interval)!==Math.floor(heights[q-m]/interval)
   const shade=clamp(.92+1.4*(dx+dy),.5,1.35)*(contour?.69:1)
   const psr=span<5000&&ATLAS.psr[polarIndex(u,v)]
   pixels[p]=(psr?24:48+sun*89+steep*53)*shade
   pixels[p+1]=(psr?103:77+sun*61-steep*17)*shade
   pixels[p+2]=(psr?143:103+sun*29-steep*37)*shade
   pixels[p+3]=255
  }
  if(!(j%8))yield
 }
}
