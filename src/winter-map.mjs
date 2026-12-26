// Preflight survey. The basemap belongs to the original LOLA surface.
// Lander tracks, excavations and unreported rover positions never enter it.
import {ATLAS,elevation} from './lola.mjs'
import {ICE_BASIN,NEAR_ICE} from './terrain.mjs'
import {clamp,MOON} from './physics.mjs'

const schemes={
 light:['#0f1529','#234e7a','#248998','#a5d1a0','#efbb51','#fff5ba'],
 dark:['#ffefb2','#f7a563','#a96074','#5f4880','#293861','#0d192f'],
 height:['#122744','#155271','#367878','#9b926d','#c9b89a','#fff2db'],
 psr:['#72757c','#38e4ff']
}
const ice='#76efff',white='#f4f8fb',muted='#9ab5c7',gold='#ffd078',ink='#0d1926'
const rasterSize=660,margin=15
const span=(ATLAS.n-1)*ATLAS.step
const mid=margin+rasterSize/2,scale=rasterSize/span
const pixel=({x,y})=>[mid+scale*x,mid-scale*y]
const metres=(a,b)=>({x:(a-mid)/scale,y:(mid-b)/scale})
const nearest=v=>clamp(Math.round(v),0,ATLAS.n-1)
const centre=(ATLAS.n-1)/2
// No interpolation of the binary PSR mask or the longest uninterrupted
// darkness. Readouts and colours both refer to the nearest computed cell.
export function surveyPoint(x,y){
 const i=nearest(centre+x/ATLAS.step),j=nearest(centre-y/ATLAS.step),k=i+ATLAS.n*j
 const X=(i-centre)*ATLAS.step,Y=(centre-j)*ATLAS.step
 return {x:X,y:Y,height:elevation(X,Y),light:ATLAS.light[k],dark:ATLAS.dark[k],psr:!!ATLAS.psr[k]}
}

const tiles=new Map()
function backdrop(layer){
 if(tiles.has(layer))return tiles.get(layer)
 const tile=document.createElement('canvas'),n=rasterSize
 tile.width=tile.height=n
 const g=tile.getContext('2d'),image=g.createImageData(n,n),pixels=image.data
 const ramp=schemes[layer].map(c=>[1,3,5].map(i=>parseInt(c.slice(i,i+2),16)))
 const low=layer==='height'?Math.floor(minElevation/10)*10:0
 const high=layer==='height'?Math.ceil(maxElevation/10)*10:layer==='dark'?MOON.year/3600:1
 const contour=Math.max(2,Math.ceil((maxElevation-minElevation)/80)*5)
 const tint=(x,y)=>{
  const i=nearest(centre+x/ATLAS.step),j=nearest(centre-y/ATLAS.step)
  return ATLAS[layer][i+j*ATLAS.n]
 }
 // Compute the cartographic shading once per layer. The light source is
 // north-west on the page, independent of mission date and electrical power.
 const z=new Float32Array((n+2)**2),s=n+2
 for(let j=0;j<s;j++)for(let i=0;i<s;i++)z[i+s*j]=elevation((i-n/2-.5)/scale,(n/2+.5-j)/scale)
 for(let j=0;j<n;j++)for(let i=0;i<n;i++){
  const k=i+1+(j+1)*s,p=4*(i+j*n),h=z[k]
  const u=layer==='height'?h:tint((i+.5-n/2)/scale,(n/2-j-.5)/scale)
  // Square-root spacing expands the low end of the shadow duration scale.
  const f=clamp((u-low)/(high-low)),q=(layer==='dark'?Math.sqrt(f):f)*(ramp.length-1)
  const a=Math.min(ramp.length-2,Math.floor(q)),t=q-a
  const dx=(z[k+1]-z[k-1])*scale/2,dy=(z[k+s]-z[k-s])*scale/2
  const shade=clamp(1+1.1*(dx+dy),.62,1.35)
  const line=Math.floor(h/contour)!==Math.floor(z[k-1]/contour)||Math.floor(h/contour)!==Math.floor(z[k-s]/contour)
  const light=shade*(line?.78:1)
  for(let c=0;c<3;c++)pixels[p+c]=light*(ramp[a][c]*(1-t)+ramp[a+1][c]*t)
  pixels[p+3]=255
 }
 g.putImageData(image,0,0)
 const out={tile,low,high,contour}
 tiles.set(layer,out)
 return out
}
let minElevation=Infinity,maxElevation=-Infinity
function extent(){
 if(Number.isFinite(minElevation))return
 for(let j=0;j<ATLAS.n;j++)for(let i=0;i<ATLAS.n;i++){
  const z=elevation((i-centre)*ATLAS.step,(centre-j)*ATLAS.step)
  minElevation=Math.min(minElevation,z)
  maxElevation=Math.max(maxElevation,z)
 }
}

export function drawWinterMap(canvas,layer='light',ja=true,w=null){
 if(!Object.hasOwn(schemes,layer))layer='light'
 const D=(en,jp)=>ja?jp:en
 const title={
  light:D('Mean solar visibility','年間の平均日照率'),
  dark:D('Longest shadow','最長の連続日陰'),
  psr:D('Permanent shadow','永久影と採氷地点'),
  height:D('Relative elevation','基地からの標高差')
 }[layer]
 const note={
  light:D('Mean visible fraction of the Sun','太陽の見える割合の年平均'),
  dark:D('Hours with no visible solar disc','太陽全体が隠れる時間'),
  psr:D('Ice location is assumed','氷の分布は仮定'),
  height:D('LOLA · 20 m grid','LOLA 標高 20 m 格子')
 }[layer]
 Object.assign(canvas.style,{position:'static',display:'block',width:'100%',height:'auto',touchAction:'pan-y'})
 const narrow=canvas.clientWidth<560
 canvas.width=narrow?690:1080
 canvas.height=narrow?1090:690
 const g=canvas.getContext('2d')
 extent()
 const {tile,low,high,contour}=backdrop(layer)
 const label=(x,y,s,size=22,color=white,align='left',bold=false)=>{
  g.fillStyle=color;g.textAlign=align;g.textBaseline='middle'
  g.font=(bold?'700 ':'500 ')+size+'px system-ui, sans-serif'
  g.fillText(s,x,y)
 }
 const line=(points,color,width=2)=>{
  g.beginPath()
  for(const [x,y] of points)g.lineTo(x,y)
  g.lineWidth=width;g.strokeStyle=color;g.stroke()
 }
 const box=(x,y,width,height,color)=>{g.fillStyle=color;g.fillRect(x,y,width,height)}
 const frame=(x,y,color)=>{
  g.strokeStyle=color;g.lineWidth=2;g.strokeRect(x-4,y-4,8,8)
 }
 function marker(p,text,color,right,above){
  const [x,y]=pixel(p)
  const w=ja?114:108,a=x+(right?35:-35-w),b=y+(above?-55:55)
  const points=[[x,y],[x+(right?35:-35),b],[a+w/2,b]]
  line(points,ink,6);line(points,color)
  box(x-6,y-6,12,12,ink);frame(x,y,color)
  box(a,b-20,w,40,ink)
  label(a+w/2,b,text,23,color,'center',true)
 }
 function paint(cursor){
  const p=cursor||surveyPoint(0,0)
  box(0,0,canvas.width,canvas.height,ink)
  g.drawImage(tile,margin,margin)
  g.save()
  g.beginPath();g.rect(margin,margin,rasterSize,rasterSize);g.clip()
  for(let i=-Math.floor(span/400);i<=Math.floor(span/400);i++){
   line([[mid+scale*i*200,margin],[mid+scale*i*200,margin+rasterSize]],'#ffffff2b',1)
   line([[margin,mid+scale*i*200],[margin+rasterSize,mid+scale*i*200]],'#ffffff2b',1)
  }
  // Installed lines are identifiable overlays only in the received world.
  for(const tower of [...(w?.winter?.towers||[]),...(w?.park?.units||[])]){
   if(tower.line?.length)line(tower.line.map(pixel),gold,2)
   if(tower.ready)frame(...pixel(tower),gold)
  }
  g.restore()
  box(30,30,62,92,ink+'e6')
  label(61,51,'N',22,white,'center',true)
  line([[49,101],[61,72],[73,101],[61,94],[49,101]],white,3)
  const d=200*scale
  box(30,594,d+32,64,ink+'e6')
  label(46+d/2,614,'200 m',20,white,'center')
  line([[46,630],[46,640],[46+d,640],[46+d,630]],white,4)
  marker({x:0,y:0},D('Base','基地'),white,false,true)
  marker(NEAR_ICE,D('Mirror','鏡の照点'),gold,true,true)
  marker(ICE_BASIN,D('Ice','採氷地点'),ice,true,false)
  if(cursor){
   canvas.setAttribute('data-x',cursor.x)
   canvas.setAttribute('data-y',cursor.y)
   const [x,y]=pixel(p)
   g.beginPath();g.arc(x,y,12,0,Math.PI*2)
   g.strokeStyle=ink;g.lineWidth=6;g.stroke()
   g.strokeStyle=gold;g.lineWidth=3;g.stroke()
  }
  // Switch to two columns below the map on a phone, keeping the type
  // and every tap target approximately the same physical size.
  const x=narrow?22:714,y=narrow?708:40,b=narrow?314:336
  label(x,y,'LRO / LOLA   ·   '+D('Surface 0 m','地表 0 m'),20,ice)
  label(x,y+51,title,narrow?27:30,white,'left',true)
  label(x,y+98,note,narrow?19:21,muted)
  if(layer==='psr'){
   for(const [index,s] of [D('Sun reaches ground','日照あり'),D('Permanent shadow','永久影')].entries()){
    const yy=y+145+index*39
    box(x,yy-12,24,24,schemes.psr[index]);label(x+40,yy,s,23)
   }
  }else{
   const ramp=g.createLinearGradient(x,0,x+b,0)
   schemes[layer].forEach((c,i,list)=>ramp.addColorStop(i/(list.length-1),c))
   box(x,y+132,b,24,ramp)
   const unit=layer==='light'?'%':layer==='dark'?' h':' m'
   for(const t of [0,.5,1]){
    const v=layer==='light'?100*t:low+(high-low)*(layer==='dark'?t*t:t)
    label(x+b*t,y+187,Math.round(v)+unit,22,white,t===0?'left':t===1?'right':'center')
   }
  }
  label(x,y+237,D('Contour interval  ','等高線の間隔　')+contour+' m',22,muted)
  label(x,y+281,D('Ice · assumed','採氷地点・仮定')+'   '+Math.round(Math.hypot(ICE_BASIN.x,ICE_BASIN.y))+' m',23,ice)
  label(x,y+319,D('Mirror · modelled pit','鏡の照点・仮定の穴')+'   '+Math.round(Math.hypot(NEAR_ICE.x,NEAR_ICE.y))+' m',22,gold)
  const a=narrow?364:x,c=narrow?y:y+381,xx=a+(narrow?299:b)
  if(narrow)line([[347,y-10],[347,y+342]],'#344859',1)
  else line([[x,c-31],[xx,c-31]],'#344859',2)
  label(a,c,(cursor?D('Point','測点'):D('Base','基地'))+'   X '+p.x+'   Y '+p.y+' m',23,gold,'left',true)
  const rows=[
   [D('Visibility','日照率'),(p.light*100).toFixed(1)+'%'],
   [D('Darkness','連続日陰'),Math.round(p.dark)+' h'],
   [D('Shadow','永久影'),p.psr?D('Permanent','あり'):D('Seasonal','なし')],
   [D('Elevation','標高差'),(p.height>0?'+':'')+p.height.toFixed(1)+' m']
  ]
  for(const [i,[name,value]] of rows.entries()){
   const yy=c+(i+1)*(narrow?57:43)
   label(a,yy,name,22,muted)
   label(xx,yy,value,24,white,'right',true)
  }
  label(a,c+(narrow?296:228),D('Pick a point · arrow keys','タップ・矢印キーで測点を移動'),21,muted)
  canvas.setAttribute('aria-label',title+' '+note+'  '+p.x+', '+p.y+' m. '+rows.map(r=>r.join(' ')).join(', '))
 }
 let cursor
 canvas.tabIndex=0
 canvas.onpointerdown=e=>{
  const box=canvas.getBoundingClientRect()
  const {x,y}=metres((e.clientX-box.left)*canvas.width/box.width,(e.clientY-box.top)*canvas.height/box.height)
  if(Math.max(Math.abs(x),Math.abs(y))<=span/2)paint(cursor=surveyPoint(x,y))
 }
 canvas.onkeydown=e=>{
  const move={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,1],ArrowDown:[0,-1]}[e.key]
  if(!move)return
  e.stopPropagation();e.preventDefault()
  paint(cursor=surveyPoint((cursor?.x||0)+move[0]*ATLAS.step,(cursor?.y||0)+move[1]*ATLAS.step))
 }
 paint()
}
