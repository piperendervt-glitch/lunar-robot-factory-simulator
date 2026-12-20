import {ground,inField} from './terrain.mjs'
import {AIM_LIMIT,ejectaSample} from './impact.mjs'
import {OPTICAL_RANGE} from './prospecting.mjs'
import {impactForecast} from './sim.mjs'
import {surfaceControls,rotatePlane,planeView} from './ryugu-controls.mjs'

const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
const coord=h=>'X '+h.x+'　Y '+h.y+' m'
const fixed=x=>x.toFixed(1)

// A change to the draft can replace the SVG. The parent panel owns the
// camera, never the world or the selected impact coordinates.
const aimViews=new WeakMap()
export function bindAim(map,regional,D,select){
 if(!map)return
 const root=map.parentElement,scene=map.querySelector('[data-terrain]'),span=+map.dataset.span
 const info=root.querySelector('[data-coordinate]'),scale=map.querySelector('[data-distance]')
 let view=aimViews.get(root)
 const reset=()=>{
  view={x:0,y:0,k:1,regional}
  aimViews.set(root,view)
 }
 if(view?.regional!==regional)reset()
 function draw(){
  const k=view.k
  scene.setAttribute('transform','translate('+view.x+' '+view.y+') scale('+k+' '+k*Math.cos(view.tilt||0)+') rotate('+((view.angle||0)*180/Math.PI)+')')
  scale.textContent=Number((10*span/k).toFixed(1))+' m'
 }
 function point(x,y){
  const p=new DOMPoint(x,y).matrixTransform(scene.getScreenCTM().inverse())
  return {x:Math.round(p.x*span),y:-Math.round(p.y*span)}
 }
 const marker=(x,y)=>document.elementFromPoint(x,y)?.closest('#aimMap [data-mark]')
 const delta=(x,y)=>new DOMPoint(x,y,0,0).matrixTransform(map.getScreenCTM().inverse())
 map.style.touchAction='none'
 map.tabIndex=0
 map.oncontextmenu=e=>e.preventDefault()
 let pending
 function cancel(){clearTimeout(pending)}
 root.querySelector('[data-aim-reset]').onclick=()=>{cancel();reset();draw()}
 map.ondblclick=e=>{
  const mark=marker(e.clientX,e.clientY)
  if(!mark)return
  cancel()
  view.k=Math.min(10,view.k*2)
  const [x,y]=planeView(view).forward(+mark.dataset.x/span,-mark.dataset.y/span)
  view.x=-view.k*x;view.y=-view.k*y
  draw()
 }
 surfaceControls(map,{
  move(x,y){
   const p=point(x,y),mark=marker(x,y)
   map.style.cursor=mark?'pointer':'crosshair'
   info.textContent=(mark?mark.dataset.mark+' · ':'')+coord(p)
  },
  select(x,y,right){
   cancel()
   if(right){info.textContent=D('Left-click to aim the stage.','衝突地点は左クリックで指定します。');return}
   const p=point(x,y)
   if(marker(x,y))pending=setTimeout(()=>{if(map.isConnected)select(p)},235)
   else select(p)
  },
  pan(x,y){
   cancel()
   const d=delta(x,y)
   view.x+=d.x;view.y+=d.y;draw()
  },
  zoom(f,x,y){
   cancel()
   const p=new DOMPoint(x,y).matrixTransform(map.getScreenCTM().inverse())
   const k=Math.min(10,Math.max(.3,view.k*f)),step=1-k/view.k
   view.x+=(p.x-view.x)*step;view.y+=(p.y-view.y)*step
   view.k=k;draw()
  },
  rotate(x,y){cancel();rotatePlane(view,x,y);draw()}
 })
 draw()
}

// Contour the actual surface. Follow crossings on each triangle of a
// 1 m grid, interpolating the end points at half-metre elevation steps.
const charts=new WeakMap()
function contours(w){
 const cached=charts.get(w.terrain)
 if(cached?.rev===w.terrain.rev)return cached.path
 let path=''
 function face(a,b,c){
  const edge=(p,q,h)=>{
   const t=(h-p.z)/(q.z-p.z)
   return fixed(p.x+t*(q.x-p.x))+','+fixed(-p.y-t*(q.y-p.y))
  }
  const [l,m,r]=[a,b,c].sort((p,q)=>p.z-q.z)
  for(let z=Math.floor(l.z*2)/2+.5;z<=r.z;z+=.5)
   path+='M'+edge(l,r,z)+'L'+(z<=m.z?edge(l,m,z):edge(m,r,z))
 }
 let row
 for(let y=-31;y<=31;y++){
  const next=Array.from({length:93},(_,i)=>({x:i-46,y,z:ground(i-46,y,w)}))
  if(row)for(let i=1;i<next.length;i++){
   face(row[i-1],row[i],next[i]);face(row[i-1],next[i-1],next[i])
  }
  row=next
 }
 charts.set(w.terrain,{rev:w.terrain.rev,path})
 return path
}

export function surveyUI({D,button,tierName,elapsed,remaining}){
 const labels={base:D('Base','基地'),rover:D('Rover','採掘ローバー'),pv:D('PV','太陽電池')}
 const reason=k=>({
  camera:D('Install a spectral camera before impact','衝突前に分光カメラの設置が必要'),
  offline:D('Camera lacks power','カメラの電力不足'),dark:D('Ejecta in shadow','噴出物に日照なし'),
  mixed:D('No new layer exposed','新しい層の露出なし'),
  distant:D('Beyond camera range','カメラの観測範囲外'),obscured:D('Line of sight blocked','見通しなし')
 })[k]
 function chart(w,h,regional,aim=false){
  const scale=regional?100:1
  const height=aim?42:62
  const span=Math.max(scale,Math.abs(h.y)/(height/2-3),Math.abs(h.x)/40)
  const point=p=>fixed(p.x/span)+' '+fixed(-p.y/span)
  const north=height/2-4
  const cross=(a,chosen,i)=>'<g transform="translate('+point(a)+')" '+(aim?'':'data-key="survey:'+i+'"')+'>'+
   '<circle r="'+(chosen?2.1:1.25)+'" fill="#10212c" stroke="'+(chosen?'#ff9577':'#8bfff4')+'" stroke-width=".45"/>'+
   (chosen?'<path d="M-3.3 0h2.5M.8 0h2.5M0-3.3v2.5M0 .8v2.5" stroke="#ff9577" stroke-width=".45"/>':'')+'</g>'
  const circle=(radius,color,style)=>'<circle transform="translate('+point(h)+')" r="'+radius/span+'" stroke="'+color+'" stroke-width=".3" '+style+'/>'
  const grid=Array.from({length:9},(_,i)=>'M'+((i-4)*10)+' -31v62M-46 '+((i-4)*10)+'h92').join('')
  const dot=(p,r,color,name)=>'<circle transform="translate('+point(p)+')" r="'+r+'" fill="'+color+'" stroke="none"'+
   (aim?' data-mark="'+name+'" data-x="'+p.x+'" data-y="'+p.y+'"':'')+'/>'
  return '<svg class="surveyChart" '+(aim?'id="aimMap"':'')+' data-span="'+span+'" viewBox="-46 '+(-height/2)+' 92 '+height+'" aria-label="'+D('Local XY map','探査地点の地図')+'">'+
   '<g data-terrain>'+
   (regional?'':'<path transform="scale('+1/span+')" d="'+contours(w)+'" stroke="#7babc133" stroke-width=".17"/>')+
   '<path d="'+grid+'" stroke="#a6bcd635" stroke-width=".16"/>'+
   (regional?circle(h.reach,'#ff937c','fill="#ef694415" stroke-dasharray="1 .75"'):
    circle(ejectaSample(h,.1).range,'#ffcd76','stroke-dasharray="1 .75"')+
    circle(h.radius,'#ff997b','fill="#fa885822"'))+
   '<path d="M-1 -.1L'+point(h)+'" stroke="#a5f7e5" stroke-width=".23" stroke-dasharray=".5 .8"/>'+
   (regional?dot({x:0,y:0},1.2,'#93fff4',labels.base):'<rect transform="scale('+1/span+')" x="-8" y="-1.5" width="7.5" height="3" rx="1" fill="#96c9d3" stroke="none" data-mark="'+labels.base+'" data-x="-4" data-y="0"/>'+
    w.sites.map(s=>dot(s,.64,'#ffc05d',D('Dig site','採掘点'))).join('')+w.rovers.map((s,i)=>dot(s,.48,'white',labels.rover+' '+(i+1))).join(''))+
   '<text x="1" y="-2.5" fill="#a5f7e5">'+D('BASE','基地')+'</text>'+
   w.impacts.map((a,i)=>a===h?'':cross(a,false,i)).join('')+cross(h,true,w.impacts.indexOf(h))+
   '<text x="36" y="'+(3-north)+'">N ↑</text></g>'+
   '<path d="M-42 '+north+'v-1m0 .5h10m0 .5v-1" stroke="#d5e6f2" stroke-width=".4"/>'+
   '<text data-distance x="-42" y="'+(north-2)+'">'+Math.round(span*10)+' m</text></svg>'
 }
 function editor(point,impact){
  const input=k=>'<label>'+k.toUpperCase()+' <input type="number" id="aim-'+k+'" min="-'+AIM_LIMIT+'" max="'+AIM_LIMIT+'" required step="any" value="'+point[k]+'"></label>'
  return '<div id="destination"><div class="sectionTitle">'+D('Upper stage after injection','月遷移噴射後の上段')+'</div>'+
   '<div class="row">'+button('stage:sun',D('Solar orbit','太陽周回へ捨てる'),impact?'':'sel')+
   button('stage:moon',D('Lunar impact','月面へ衝突'),impact?'sel':'')+'</div>'+
   '<div id="aimFields" '+(impact?'':'hidden')+'>'+input('x')+input('y')+
   '<small>m　±'+AIM_LIMIT+'</small>'+button('region',D('Scale','縮尺切替'))+'</div>'+
   '<div id="predictionStage"></div></div>'
 }
 const brief=h=>fixed(h.dv)+' m/s　'+D('Fuel needed / left ','推進剤 必要 / 残量 ')+fixed(h.required)+' / '+fixed(h.available)+' kg'
 function preview(w,h,impact,regional){
  const info='<small>'+D('Spectral camera · 20 kg / 50 W · ','分光カメラ 20 kg・50 W・')+OPTICAL_RANGE+' m</small>'
  if(h.err==='aim')return '<div class="red">'+D('Enter X and Y within ±5 km.','X・Y を ±5 km 以内で指定してください。')+'</div>'
  const fuel='<div class="mono">Δv '+brief(h)+'</div>'
  if(h.err)return fuel+'<span class="red">'+D('Lunar targeting requires more fuel · choose a larger class','衝突には推進剤が不足。大きな等級で指定できます。')+'</span>'+info
  if(!impact)return '<div>'+D('The upper stage leaves for solar orbit.','使い終えた上段を太陽周回へ送ります。')+'</div><small>'+
   D('For a lunar survey, install the camera on a previous flight. The pod lands after impact.','衝突探査には前の便までにカメラを設置してください。今回の補給便は衝突後に着陸します。')+'</small>'+info
  const f=impactForecast(w,h)
  const risks=Object.entries(f.risk).map(([k,d])=>labels[k]+' '+fixed(d)+' m').join(' · ')
  return chart(w,h,regional,true)+
   '<div class="spread wrap"><output data-coordinate>'+coord(h)+'</output><button type="button" data-aim-reset>'+D('Reset view','視点を戻す')+'</button></div>'+
   '<small>'+D('Left drag to pan, middle or Alt + left drag to rotate, wheel or pinch to zoom.','左ドラッグで移動、中または Alt＋左ドラッグで回転、ホイールかピンチで拡大縮小。')+'</small>'+
   '<small>'+D('Tap to aim · ','地図で指定・')+(regional?D('Dashed ring = maximum range','破線は最大到達距離'):D('Solid rim · dashed 90% mass','実線はクレーター縁、破線は質量の90%'))+'</small>'+
   fuel+'<div>'+D('Impact in ','衝突まで ')+remaining(h.time)+'　'+Math.round(h.speed)+' m/s · '+fixed(h.angle*180/Math.PI)+'°</div>'+
   '<div>'+D('Diameter ','直径 ')+fixed(h.radius*2)+' m　'+D('Ejecta ','噴出物 ')+Math.round(h.ejecta/1000)+' t　'+D('90% within ','90% が ')+fixed(ejectaSample(h,.1).range)+' m'+D('',' 内')+'</div>'+
   '<div class="hazard"><b>'+D('Maximum reach ','最大到達距離 ')+Math.round(h.reach).toLocaleString('en-US')+' m</b>　'+D('Dust & damage','付着・損傷')+
   '<br>'+(risks||D('No equipment currently in range','現在、範囲内に機器なし'))+'</div>'+info+
   '<div class="'+(f.reason?'red':'aqua')+'">'+D('Forecast · ','観測予測　')+(reason(f.reason)||D('Sunlit, clear line of sight','日照・見通しあり'))+'</div>'
 }
 function atlas(w,index,regional){
  const h=w.impacts[index],o=h.observation
  const row=(key,unit)=>'<tr><th>'+key+'</th>'+o.layers.map(l=>{
   const v=l[unit]
   return '<td>'+fixed(v.value)+' <small>± '+fixed(v.error)+'</small></td>'
  }).join('')+'</tr>'
  const data=o?.layers?'<table><thead><tr><th>'+D('Depth','深さ')+'</th>'+o.layers.map(l=>'<th>'+l.from.toFixed(2)+'–'+l.to.toFixed(2)+' m</th>').join('')+'</tr></thead><tbody>'+
   row('H₂O · ppm','water')+row('Fe · %','fe')+row('Ti · %','ti')+row('FeTiO₃ · %','ore')+'</tbody></table>'+
   '<small>'+D('Estimate ± model error. Higher inferred ilmenite (FeTiO₃) raises oxygen yield. H₂O is hydration equivalent.',
    '推定値 ± モデル誤差。Ti から推定したイルメナイト（FeTiO₃）が多いほど酸素の収率が上がります。H₂O は水相当量です。')+'</small>':
   '<p class="red">'+(o?D('No spectrum · ','観測できませんでした。')+reason(o.reason):D('Exposing…','露光中…'))+'</p>'
  const damage=Object.entries(h.damage).map(([k,v])=>labels[k]+' '+fixed(100*v)+'%').join(' · ')
  const mean=h.ejecta*h.escaped/(Math.PI*(h.reach**2-h.radius**2))
  const nearby=w.sites.slice().sort((a,b)=>distance(a,h)-distance(b,h))
  const locks=!w.rovers.length||w.aiAuto||!!w.rovers[0]?.load||w.tip
  return '<div class="atlas"><div><div class="spread"><b>'+coord(h)+'</b>'+button('region',D('Scale','縮尺切替'))+'</div>'+
   chart(w,h,regional)+'<small>'+D('Gold · dig sites　Blue · past impacts','金色は採掘点、水色は過去の衝突地点')+'</small>'+
   '<div class="records">'+w.impacts.map((a,i)=>button('survey:'+i,'#'+(i+1)+'　'+coord(a),i===index?'sel':'')).join('')+'</div></div>'+
   '<div><div class="spread wrap"><span class="cap">'+tierName(h.tier)+'　T + '+elapsed(h.t)+'</span>'+
   (inField(h.x,h.y)?button('crater:'+index,D('View crater','クレーターを見る')):'')+'</div>'+
   '<div>'+Math.round(h.mass)+' kg　'+Math.round(h.speed)+' m/s　'+fixed(h.angle*180/Math.PI)+'°　Ø '+fixed(h.radius*2)+' m</div>'+data+
   '<small>'+D('Beyond rim · ','縁の外へ ')+fixed(h.ejecta*h.escaped/1000)+' t　'+D('Mean blanket ','平均堆積量 ')+fixed(1000*mean)+' g/m²</small>'+
   '<div class="hazard">'+D('Reach ','到達 ')+Math.round(h.reach)+' m　'+D('Peak damage so far','現在までの最大損傷率')+'<br>'+(damage||D('None recorded','記録なし'))+'</div>'+
   '<b>'+D('Dig sites by distance','衝突地点に近い採掘点')+'</b><small>'+D('Grades vary with position. Select a site to send Rover 01.','成分は場所で変わります。選択すると採掘ローバー 01 が向かいます。')+'</small>'+
   '<div class="sites">'+nearby.map(a=>button('digSite:'+a.id,coord(a)+'　'+fixed(distance(a,h))+' m'+D(' away',' 先'),'main',locks)).join('')+'</div></div></div>'
 }
 return {editor,preview,atlas,reason}
}
