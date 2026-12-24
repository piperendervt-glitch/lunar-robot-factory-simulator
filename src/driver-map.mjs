// North-up range safety plot for the existing operations dialog.
// Raster data are the mission survey. Overlays use only the displayed
// world, or the last independent report when operated from Earth.
import {elevation,surveyLimit} from './lola.mjs'
import {driverAxis} from './driver-profile.mjs'
import {MOON,clamp} from './physics.mjs'
import {driverOptions,driverPrediction,driverSurvey} from './driver-physics.mjs'
import {assets,dangerRadius,dangerWidth} from './driver.mjs'

const white='#f0f7fd',faint='#99afc4',ice='#6befe0',gold='#ffd071',danger='#ff7b69',dark='#0a1723'
const rad=Math.PI/180,cos=Math.cos,sin=Math.sin
const fmt=(x,n=1)=>Number(x).toFixed(n)
const metres=m=>Number.isFinite(m)?m>=1000?fmt(m/1000,2)+' km':fmt(m,m>=100?0:1)+' m':'—'
const path=(d,c,width=1,dash='',fill='none')=>'<path d="'+d+'" stroke="'+c+'" stroke-width="'+width+'" '+
 (dash?'stroke-dasharray="'+dash+'" ':'')+'fill="'+fill+'"/>'
const dot=(x,y,r,c,fill=dark)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+fill+'" stroke="'+c+'" stroke-width="1.5"/>'
const text=(x,y,t,c=white,size=13,anchor='start')=>'<text x="'+x+'" y="'+y+'" fill="'+c+'" font-size="'+size+
 '" text-anchor="'+anchor+'">'+t+'</text>'
const graphic=(name,w,h,content)=>'<svg viewBox="0 0 '+w+' '+h+'" role="img" aria-label="'+name+
 '" style="display:block;width:100%;stroke:none;font:500 13px system-ui, sans-serif;font-variant-numeric:tabular-nums">'+content+'</svg>'

// Preserve the empty corners outside the finite, rotated LOLA raster.
// Contours and illumination are cartographic cues independent of sunlight.
let cached=''
// Shot edits and telemetry refreshes do not change the possible bearings.
// Invalidate even for a small edit to the surveyed terrain.
const bearings=new WeakMap()
function options(w,d){
 const key=[w.terrain.rev,d.x,d.y,d.z0,d.pitch,d.follow,d.rc,d.levelAt].join()
 const current=bearings.get(w.terrain)
 if(current?.key===key)return current.rows
 const rows=driverOptions(w,d)
 bearings.set(w.terrain,{key,rows})
 return rows
}
const sx=252,sy=179,scale=155/(Math.SQRT2*surveyLimit)
function relief(){
 if(typeof document==='undefined')return ''
 if(cached)return cached
 const canvas=document.createElement('canvas')
 const width=canvas.width=2*sx,height=canvas.height=2*sy
 const ctx=canvas.getContext('2d'),img=ctx.createImageData(width,height)
 const s=sin(MOON.lon),c=cos(MOON.lon),step=1/scale
 for(let j=0;j<height;j++)for(let i=0;i<width;i++){
  const x=(i-sx)*step,y=(sy-j)*step
  if(Math.max(Math.abs(c*x+s*y),Math.abs(s*x-c*y))>surveyLimit)continue
  const z=elevation(x,y),west=elevation(x-step,y),north=elevation(x,y+step)
  const line=Math.floor(z/150)!==Math.floor(west/150)||Math.floor(z/150)!==Math.floor(north/150)
  const f=clamp(.7+(2*z-west-north)/step,.25,1.5)*(line?.74:1)
  const t=clamp(.7+z/1800)
  const o=4*(j*width+i)
  img.data[o]=(20+68*t)*f;img.data[o+1]=(44+57*t)*f;img.data[o+2]=(63+47*t)*f;img.data[o+3]=255
 }
 ctx.putImageData(img,0,0)
 cached='<image width="'+width+'" height="'+height+'" href="'+canvas.toDataURL()+'"/>'
 return cached
}

function axis(w,d,shot,prediction,D){
 const x=p=>sx+scale*p.x,y=p=>sy-scale*p.y
 const X=x(d),Y=y(d),az=d.az*rad
 let art=w.terrain.estimated?'':relief()
 for(const r of [2500,5000,7500,10000,12500]){
  art+=dot(X,Y,r*scale,'#e5faff38','none')
 }
 let rays=''
 if(!w.terrain.estimated)for(const a of options(w,d)){
  const t=a.az*rad,bearing=a.az+'°'
  const u=X+160*sin(t),v=Y-160*cos(t)
  const end=x(a)+','+y(a)
  const ok=a.length>0
  const tint=ok?'#7de1d4':'#e28473'
  rays+='<g><title>'+bearing+' · '+metres(a.length)+'</title>'
  if(ok)rays+=path('M'+X+','+Y+'L'+end,tint+'90',1.2)+dot(x(a),y(a),2.5,ice)
  if(a.az%45===0)rays+=text(u,v+4,bearing,tint,12,'middle')
  rays+='</g>'
 }
 const ray=v=>'M'+X+','+Y+'l'+sin(az)*v+','+(-cos(az)*v)
 const run=driverAxis(d,d.length||0).d*scale
 art+=rays+path(ray(149),dark,4)+path(ray(149),gold,2,'8 4')
 if(run)art+=path(ray(run),white,3.2)
 const {nominal,short,long,failure}=prediction||{}
 const valid=p=>p?.impact&&Number.isFinite(p.x+p.y)
 if(valid(short)&&valid(long))art+=path('M'+x(short)+','+y(short)+'L'+x(long)+','+y(long),danger+'a0',10)
 for(const p of [...d.depots||[],d.net,d.delivery])if(p){
  const title=p===d.delivery?D('Receiving gear in transit','受け取り設備を輸送中'):D('Receiving site','受け取り場所')
  art+='<g><title>'+title+' · '+metres(p.range)+'</title>'+
   path('M'+x(p)+','+y(p)+'m-11,-11h22v22h-22Z',ice,2,p===d.delivery?'4 3':'')+'</g>'
 }
 for(const p of shot?.hazards||[])if(Math.hypot(p.x-d.x,p.y-d.y)*scale>12){
  art+=dot(x(p),y(p),3,p.kind==='habitat'?ice:white)
 }
 art+=dot(X,Y,4,white)
 for(const [p,col] of [[nominal,gold],[failure,danger]])if(valid(p)){
  const a=x(p),b=y(p)
  art+=dot(a,b,7,col,'none')+path('M'+(a-10)+','+b+'h20M'+a+','+(b-10)+'v20',col,2)
 }
 art+=text(16,25,'LOLA  /  A',white,14)+text(16,45,'↑ N',faint)+
  text(489,25,fmt(d.az)+'°',gold,17,'end')+text(489,45,D('Elevation ','仰角 ')+fmt(d.pitch,2)+'°',white,13,'end')+
  path('M16,331v6h'+5000*scale+'v-6',white,2)+text(70,340,'5 km')+
  text(489,340,shot?.speed?fmt(shot.speed,0)+' m/s':'',white,14,'end')
 return graphic(D('Surveyed bearings and firing line','敷地 A の建設可能方位と射線'),2*sx,2*sy,art)
}

function closeUp(w,d,q,D){
 const {failure,nominal}=q||{},az=d.az*rad
 const f=failure?.impact&&Number.isFinite(failure.x+failure.y)?failure:null
 const target=nominal?.impact&&Number.isFinite(nominal.x+nominal.y)?nominal:null
 const centre=f||target||d
 const envelope=q?dangerRadius(q,!f):0
 const radius=centre===d?Math.max(24,Math.min(200,d.length||100)):Math.max(20,envelope*1.18)
 const k=72/radius,x=p=>146+(p.x-centre.x)*k,y=p=>123-(p.y-centre.y)*k
 let pic=''
 for(let i=-3;i<=3;i++){
  pic+=path('M'+(146+24*i)+',51v144M25,'+(123+i*24)+'h242','#1e3344')
 }
 const u=sin(az),v=cos(az)
 const cross=(along,i)=>{
  const hw=q?dangerWidth(q,Math.max(0,(centre.range||0)+along/k))*k:0
  return [146+u*along+i*hw*v,123-v*along+i*hw*u]
 }
 const start=centre===d?0:-84
 pic+=path('M'+[cross(start,1),cross(84,1),cross(84,-1),cross(start,-1)].join('L')+'Z',gold+'66',1,'',gold+'20')
 pic+=path('M'+cross(start,0)+'L'+cross(84,0),gold,1.7,'6 4')
 if(centre!==d)pic+=dot(146,123,envelope*k,danger,danger+'33')
 if(f&&q.envelope){
  pic+=dot(146,123,q.failureMiss*k,danger,danger+'44')
  for(const p of q.envelope)if(p.impact)pic+=dot(x(p),y(p),1.25,danger,white)
 }
 for(const [p,kind] of assets(w)){
  const a=x(p),b=y(p)
  if(!Number.isFinite(a+b)||a<12||a>280||b<50||b>196)continue
  pic+=dot(a,b,4,kind==='habitat'?ice:white)
 }
 for(const [p,c] of [[f,danger],[target,gold]])if(p&&Math.abs(x(p)-146)<113&&Math.abs(y(p)-123)<71){
  pic+=dot(x(p),y(p),7,c,c+'35')+path('M'+(x(p)-10)+','+y(p)+'h20M'+x(p)+','+(y(p)-10)+'v20',c)
 }
 if(centre===d)pic+=dot(146,123,5,ice)
 else if(centre===target)pic+='<ellipse cx="146" cy="123" rx="'+Math.max(.5,k*(q.cross||0))+
  '" ry="'+Math.max(.5,k*(q.down||0))+'" fill="'+gold+'33" stroke="'+gold+'" transform="rotate('+d.az+' 146 123)"/>'
 if(centre!==d)pic+=text(276,41,D('Warning radius ','警戒半径 ')+metres(envelope),danger,12,'end')
 if(f?.err==='survey')pic+=text(15,41,D('Beyond DEM','測量範囲外'),faint,12)
 pic+=path('M26,207v4h72v-4',white,1.5)+text(106,215,metres(radius),faint,12)+text(266,214,'↑ N',faint,12,'end')
 pic+=text(15,24,f?D('Impact at ¼ energy','投入エネルギー ¼ の落下点'):
  target?D('Landing error','着弾誤差'):D('Launch area','発射地点周辺'),f?danger:white,15)
 const row=(y,label,val,c)=>text(15,y,label,faint)+text(276,y,val,c,14,'end')
 pic+=row(244,D('Nominal range','計画着弾距離'),target?metres(target.range):'—',gold)
 pic+=row(268,D('¼ energy','失敗時の距離'),f?metres(f.range):'—',danger)
 pic+=row(292,D('Speed / az.','速度 / 方位誤差'),metres(q?.down)+' / '+metres(q?.cross),white)
 pic+=text(15,320,'● '+D('Pad / lander','パッド・着陸機'),white)+text(168,320,'● '+D('Habitat','居住区'),ice)+
  text(15,343,'┄ '+D('Firing line','射線'),gold)+text(168,343,'━ '+D('Built','施工済み'),white)
 return graphic(D('Impact detail','落下地点の拡大図'),292,358,pic)
}

function profile(w,d,shot,D){
 const len=Math.max(100,d.length||0,Math.ceil((shot?.total||0)/100)*100)
 const survey=driverSurvey(w,d,len)
 const {points:p}=survey
 if(p.length<2)return ''
 const hi=Math.max(...p.map(a=>Math.max(a.ground,a.z)))
 const lo=Math.min(...p.map(a=>Math.min(a.ground,a.z)))
 const x=s=>55+722*s/p.at(-1).s,y=z=>93-54*(z-lo)/Math.max(1,hi-lo)
 const curve=k=>'M'+p.map(a=>fmt(x(a.s))+','+fmt(y(a[k]))).join('L')
 let pic=path('M55,39h722M55,93h722','#203447')+
  path(curve('ground')+'V98H55Z','#829cb4',1,'','#2b4356')+path(curve('z'),gold,2)+
  text(13,21,D('Axis and terrain','射線軸と地表'),gold,14)+
  text(777,21,D('Cut / fill ','切土 / 盛土 ')+fmt(survey.cut,0)+' / '+fmt(survey.fill,0)+' m³    ·   '+
   D('Piers ','橋脚延長 ')+metres(survey.pier),faint,13,'end')
 for(const z of [lo,hi])pic+=text(49,y(z)+4,fmt(z,1),faint,11,'end')
 const step=5
 for(let i=0;i<=step;i++){
  const s=p.at(-1).s*i/step
  pic+=path('M'+x(s)+',36v64','#b3c7d632')+text(x(s),115,metres(s),white,12,'middle')
 }
 return graphic(D('Height above local datum, m','縦断図・高さ m'),810,125,pic)
}

export function driverMap(w,d,shot,{D}){
 if(!d||![d.x,d.y,d.az,d.pitch].every(Number.isFinite))return ''
 const remote=w.terrain.estimated
 const q=shot?.prediction||(!remote&&shot?.speed?driverPrediction(w,d,shot):null)
 let note=remote?D('Unsampled terrain. Only reported positions are shown.','未観測地形。受信した位置だけを表示。'):
  D('Teal rays show how far the terrain survey extends every 15°. Strength is checked separately.',
    '水色は15° ごとに地形から測量できる長さです。支えの強度は別に計算します。')
 if(q?.failure?.impact)note+=D(' At ¼ energy, largest miss among eight corner cases ',' ¼ エネルギー時の誤差 8 通りで最大 ')+metres(q.failureMiss)+
  D('. Red shading shows the warning area.','。赤の網掛けは警戒域。')
 if(d.net||d.delivery)note+=D(' Teal squares mark receiving sites. A dashed square means in transit.',' 水色の四角は受け取り場所。破線は輸送中。')
 return '<div class="driverMap" style="background:'+dark+';border:1px solid #2a4054;border-radius:7px;overflow:hidden;margin:12px 0">'+
  '<div style="display:flex;flex-wrap:wrap;align-items:center"><div style="flex:1.72 1 365px">'+axis(w,d,shot,q,D)+
  '</div><div style="flex:1 1 220px">'+closeUp(w,d,q,D)+'</div></div>'+
  (remote?'':profile(w,d,shot,D))+'<small style="display:block;padding:8px 14px;color:'+faint+'">'+note+'</small></div>'
}
