import {pose,selectSite} from './sim.mjs'
import {leadLabel} from './site-lead.mjs'
import {cargoSeconds} from './timing.mjs'
import {sky,SUPPLY,MOON} from './physics.mjs'
import {pickup,bigPads} from './supply.mjs'
import {returning,padLit} from './depot.mjs'
import {sheet,slabHolds,plumeForecast,supplyReach} from './deposition.mjs'
import {serviceQuote,reuseShip} from './services.mjs'
import {serviceError} from './services-panel.mjs'
import {slabAt} from './slabs.mjs'
import {guideAt,overlapAt} from './port-traffic.mjs'
import {apronAt,location,freightField,inLandingField,bermSections,BERM_LOADS} from './apron.mjs'

const field=k=>document.getElementById('land-'+k)
const percent=x=>!x?'0%':x<.00001?'&lt;0.001%':(100*x).toFixed(x<.01?3:1)+'%'
const reused=(w,tier)=>tier==='giant'?returning(w):tier==='small'&&w.port.reuse&&w.port.own?.ready&&reuseShip(w)
export function chooseLanding(w,value,point){
 if(value==='near')w.landing={x:-2,y:-13.5}
 else if(value==='far')w.landing={...freightField}
 else if(value==='auto')w.landing=null
 else if(value.startsWith('slab-')){
  const e=bigPads(w).find(e=>'slab-'+e.id===value)
  if(!e)return false
  w.landing={x:e.x,y:e.y}
 }
 else if(value==='pin')w.landing=point?{x:point.x,y:point.y}:{x:field('x').valueAsNumber,y:field('y').valueAsNumber}
 else return false
 return true
}
export function landingEditor(w,tier,D,button){
 const p=w.landing||selectSite(w,tier)||location(w)
 const input=(axis,min,max)=>'<label>'+axis.toUpperCase()+
  ' <input type="number" required style="width:76px" min="'+min+'" max="'+max+
  '" step="any" id="land-'+axis+'" value="'+p[axis]+'"></label>'
 return '<hr><div class="spread wrap" id="landingFields"><b>'+D('Cargo touchdown','補給便の着陸点')+'</b>'+
  '<div class="flex wrap">'+input('x',-610,610)+input('y',-610,-6)+' m</div>'+
  '<div class="flex wrap">'+button('landing:auto',D('Suggested','候補地'),w.landing?'':'sel')+
  bigPads(w).map(e=>button('landing:slab-'+e.id,D('Large pad ','大きな着陸場 ')+e.id)).join('')+
  button('landing:near',D('Nearby','近距離'))+button('landing:far','500 m')+
  '</div></div><div id="plumeQuote"></div>'
}

// A vertical cross section of the unobstructed outer envelope. The
// terrain-masked injury figures underneath use each actual receiver.
function trajectory(distance,q,D,{speed,slope}){
 const f=d=>slope*d-MOON.g*d*d/(2*speed**2)
 const x=6+88*distance/q.reach
 return '<svg class="surveyChart" viewBox="0 0 100 23" aria-label="'+D('Ballistic range','砂の到達範囲')+'">'+
  '<path d="M6 17Q50 -7 94 17Z" fill="#ef9d532a" stroke="#ffb56a" stroke-width=".35"/>'+
  '<path d="M6 17H94" stroke="#a3b3c8" stroke-width=".3"/>'+
  '<path d="M'+x+' 4V17" stroke="#86ffeb" stroke-dasharray="1 .6" stroke-width=".4"/>'+
  '<circle cx="'+x+'" cy="'+(17-12*f(distance)/f(q.reach/2))+'" r=".8" fill="#86ffeb"/>'+
  '<text x="'+x+'" y="3.5">'+D('Base ','基地 ')+distance.toFixed(1)+' m</text>'+
  '<text x="6" y="21">'+D('Landing','着陸点')+'</text>'+
  '<text x="94" y="21" text-anchor="end">'+D('Level range ','平地で ')+Math.round(q.reach)+' m</text>'+
  '<text x="94" y="6" text-anchor="end">'+speed+' m/s</text></svg>'
}

export function updateLanding(w,tier,D,button,duration){
 const output=document.getElementById('plumeQuote')
 if(!output)return ''
 const returning=reused(w,tier)
 const input=[field('x'),field('y')]
 for(const e of input)e.disabled=!!returning
 const point={x:input[0].valueAsNumber,y:input[1].valueAsNumber}
 if(!returning&&(!inLandingField(point)||input.some(e=>!e.validity.valid))){
  output.innerHTML='<div class="red">X ±610 m　Y −610 … −6 m</div>'
  return 'site'
 }
 if(!returning&&input.includes(document.activeElement))w.landing=point
 const l=returning||selectSite(w,tier)
 if(!l){
  output.innerHTML='<div class="red">'+D('Check footprint, slope and ramp access.','機体の干渉・勾配・ランプへの経路を確認してください。')+'</div>'
  return 'site'
 }
 if(!input.includes(document.activeElement)){
  field('x').value=l.x;field('y').value=l.y
 }
 const dist=Math.hypot(l.x,l.y),f=SUPPLY[tier]
 const q=plumeForecast(w,pose(w),l,sky(w.t+f.flight,undefined,w))
 const labels={pv:D('Solar panels','太陽電池'),film:D('Film tears','薄膜破断'),optics:D('Optics','光学'),radiator:D('Radiator','放熱板'),rover:D('Drive','車両')}
 const hazards=Object.entries(q.risk).map(([k,x])=>'<span style="white-space:nowrap">'+labels[k]+' '+percent(x)+'</span>').join(' · ')
 const trip=cargoSeconds(w,pickup(l))
 const a=apronAt(w,l),task=w.port.work
 const work=(k,text)=>{
  const issue=serviceQuote(w,k)
  return button('service:'+k,text,'',!!issue,issue?serviceError(issue,D):'')
 }
 const watch=button('watchLanding',D('View site','現地を見る'))
 const actions=tier==='giant'?(slabAt(w,l.x,l.y)?slabHolds(w,l)?'':'<p class="red">'+D('This pavement is too thin in the centre and will break.','中央の舗装が薄いので、着陸で割れます。')+'</p>':
   '<p class="red">'+D('Bare soil. Pave a pad with the paving machine first.','舗装していない地面です。先に舗装機で着陸場をつくってください。')+'</p>')+button('spaceport',D('Spaceport','宇宙港'))+watch:returning?D('Reused ship returns to its pad.','再使用機は元の着陸点に戻ります。')+watch:
  l.x!==location(w).x||l.y!==location(w).y?button('landing:pin',D('Select site for works','この地点で工事を計画'))+watch:
  '<div class="flex wrap">'+(a?.ready?work('freightLay',D('Lay tiles','敷設')):a?.paved&&!a.damage?
   '<span class="aqua">'+D('Paved','舗装済み')+'</span>':work('freightPrint',D('Sinter 180 kg','舗装材焼結 180 kg')))+
   (bermSections(a)===BERM_LOADS?'<span class="aqua">'+D('Berm built','土手完成')+'</span>':work('berm',D('Berm 800 kg','土手 800 kg')))+watch+'</div>'+
   '<small>'+leadLabel(w,D)+D(' · ','・')+(a?.tiles||0)+'/9 '+D('tiles','枚')+' · '+(a?.berm.reduce((sum,b)=>sum+b.kg,0)||0)+
   D(' / 800 kg of local soil',' / 800 kg 盛土')+(task?.phase==='print'?' · '+(task.joules/1e6).toFixed(1)+' MJ':'')+'</small>'
 output.innerHTML='<div style="display:grid;gap:6px 20px;margin-top:8px;grid-template-columns:repeat(auto-fit,minmax(min(100%,310px),1fr))"><div>'+trajectory(dist,q,D,sheet(l))+
  '<small>'+D('Minimum per trip ','運搬 1 往復の下限 ')+duration(trip)+
  ' · '+D('Fast sheet in ','高速粒子の到達 ')+q.seconds.toFixed(2)+' s · '+
  D('Slow fan ','低速砂 ')+supplyReach(f.scale).toFixed(1)+' m</small></div>'+
  '<div><div class="hazard"><b>'+D('Predicted loss · current layout','噴射による損傷予測・現在の配置')+'</b><br>'+hazards+'</div>'+
  '<small>'+D('Fast debris ','高速砂 ')+q.kg.toFixed(1)+' kg · '+D('Paving cut ','舗装低減 ')+percent(1-q.scour)+
  ' · '+D('Screened ','地形・土手遮蔽 ')+percent(q.shielded)+'</small>'+actions+'</div></div>'
 const guide=guideAt(w,l),overlap=overlapAt(w,l,w.t+f.flight)
 if(padLit(w,l))output.innerHTML+='<p class="aqua">'+D('Pad lights are on.','着陸灯が点灯しています。')+'</p>'
 if(guide||overlap)output.innerHTML+='<p class="'+(overlap?'red':'aqua')+'">'+
  (guide?.lit&&!guide.damage?D('Powered beacon · half baseline landing risk. ','誘導中・基本着陸失敗率が半減。'):
   guide?D('Beacon offline. ','誘導停止中。'):'')+
  (overlap?D('Overlapping slot · +15 percentage points if flight losses are enabled.','発着枠が重複・補給便の失敗が有効なら着陸失敗率に 15 ポイント加算。'):'')+'</p>'
 return ''
}
