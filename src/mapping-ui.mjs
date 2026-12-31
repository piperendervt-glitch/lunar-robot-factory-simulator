import {parkMap} from './park-map.mjs'
import {refreshPage} from './windows.mjs'
import {cellAt,coverage} from './mapping-record.mjs'
import {mappedRoute} from './mapping-route.mjs'
import {pillarSpec,suggestPosts} from './pillar.mjs'
import {WORM,PILLAR,TENDER,CHARGER} from './mapping-spec.mjs'
import {groundOverlay,mapSlope,slopeColor,slipColor,postAt} from './mapping-chart.mjs'
import {nextStep,stepText,reason,estimate,freeWorms,freeTowers,sight,towers} from './mapping-next.mjs'
import {btn,select,train,tower,tender,machines,surveyPrices} from './mapping-fleet.mjs'
import {worksPanel,worksOrder} from './mapping-works-ui.mjs'
import {surveyArt} from './mapping-art.mjs'

const round=Math.round
const xy=p=>'X '+round(p.x)+' · Y '+round(p.y)+' m'
const point=p=>({x:round(p.x),y:round(p.y)})
const pct=n=>round(n*100)+' %'
const num=n=>n.toLocaleString('en-US',{maximumFractionDigits:2})
const box=(a,b)=>({x0:Math.min(a.x,b.x),y0:Math.min(a.y,b.y),x1:Math.max(a.x,b.x),y1:Math.max(a.y,b.y)})
const centre=a=>({x:(a.x0+a.x1)/2,y:(a.y0+a.y1)/2})
const size=a=>a.strip?round(a.strip.slice(1).reduce((s,p,i)=>s+Math.hypot(p.x-a.strip[i].x,p.y-a.strip[i].y),0))+' × 20 m':
 (a.x1-a.x0)+' × '+(a.y1-a.y0)+' m'
const areaName=(D,i)=>D('Area ','範囲 ')+(i+1)
const fraction=(w,a)=>a.t==null&&w.mapping?.tiles?coverage(w,a):a.known||0
function ago(s,D){
 const n=Math.max(0,Math.floor(s/60))
 if(n<1)return D('just now','たった今')
 if(n<60)return D(n+' min ago',n+' 分前')
 if(n<1440)return D(Math.floor(n/60)+' h ago',Math.floor(n/60)+' 時間前')
 return D(Math.floor(n/1440)+' d ago',Math.floor(n/1440)+' 日前')
}

export function groundReading(w,p,D){
 const c=cellAt(w,p.x,p.y)
 if(!c)return D('Not surveyed yet.','まだ測っていません。')
 const {worms=[],pillars=[],tenders=[]}=w.mapping
 const i=worms.findIndex(t=>t.id===c.by),j=pillars.findIndex(t=>t.id===c.by),k=tenders.findIndex(t=>t.id===c.by)
 const source=i>=0?train(D,i):j>=0?tower(D,j):k>=0?tender(D,k):c.by<0?D('Rover ','ローバー ')+(-c.by):
  w.mapping.feeds?.some(f=>f.id===c.by)?D('Pole on line #','電柱・送電線 #')+c.by:''
 const slope=mapSlope(w,p.x,p.y)
 return [D('Height ','高さ ')+c.z.toFixed(2)+' m',D('Slope ','傾き ')+(slope==null?'—':round(slope)+D('°',' 度')),
  D('Slip ','滑り ')+(c.slip==null?'—':pct(c.slip)),D('Rock ','岩 ')+num(c.rock)+' m',
  ago(w.t-c.t,D)+(source?D(' by ','に')+source:'')].join(D(' · ','、'))
}

export function sizeError(a,D){
 const errors=[]
 for(const [n,side] of [[a.x1-a.x0,D('Width','横')],[a.y1-a.y0,D('Height','縦')]]){
  if(n<20)errors.push(D(side+' is '+(20-n)+' m short.',side+'が '+(20-n)+' m 足りません。'))
  if(n>200)errors.push(D(side+' is '+(n-200)+' m too long.',side+'が '+(n-200)+' m 長すぎます。'))
 }
 return errors.join(' ')
}
function legend(D){
 const mark=(color,label)=>'<span><i style="background:'+color+'"></i>'+label+'</span>'
 return '<div class="gmKey"><div><b>'+D('Slope','傾き')+'</b>'+mark(slopeColor(10),'8–12°')+mark(slopeColor(14),'12–17.5°')+
  mark(slopeColor(18),'>17.5°')+'</div><div><b>'+D('Slip','滑り')+'</b>'+mark(slipColor(.2),'≤40 %')+
  mark(slipColor(.5),'40–60 %')+mark(slipColor(.8),'>60 %')+'</div><div><span class="gmHatch"><i></i>'+D('Not surveyed','未測量')+
  '</span><span>'+D('● Rock','● 岩')+'</span><span>'+D('Faded · older reading','薄い色は古い測量')+'</span></div></div>'
}
function coordinates(D){
 const input=(name,title)=>'<label>'+title+'<input type="number" step="1" name="'+name+'" inputmode="numeric"></label>'
 return '<details data-section="gmCoords"><summary>'+D('Enter corners in metres','数字で範囲を囲む（m）')+'</summary>'+
  '<div class="gmCoords">'+[0,1].map(i=>input('x'+i,D('East','東')+' X'+(i+1))+input('y'+i,D('North','北')+' Y'+(i+1))).join('')+'</div></details>'
}
function bill(d,plan,max,simple,D){
 const {count,longest,hours,kwh}=plan
 const summary=d.n+D(d.n===1?' train':' trains',' 匹')+' · '+hours.toFixed(2)+' h · '+kwh.toFixed(4)+' kWh'
 if(simple)return '<small>'+size(d.area)+' · '+summary+'</small>'
 return '<div class="gmBill"><div>'+select('n',D('Survey trains','ミミズ型の数'),d.n,Array.from({length:max},(_,i)=>[i+1,i+1+D('',' 匹')]))+
  '<div><b>'+size(d.area)+'</b> · '+count+D(' passes',' 列')+'<br>'+D('Longest trip ','最長 ')+num(longest)+' m · '+hours.toFixed(2)+D(' h',' 時間')+
  '<br>'+D('Total energy ','電気の合計 ')+kwh.toFixed(4)+' kWh</div></div><small>'+
  D('Allow extra time and energy for detours around rocks and walking on spikes uphill.',
   '岩をよける分と、坂でスパイクで歩く分は、これに加わります。')+'</small></div>'
}
function changes(w,news,D){
 if(!news.length)return ''
 return '<h3>'+D('Changes found','見つかった変化')+'</h3>'+news.map((e,i)=>{
  const by=w.mapping.pillars.findIndex(p=>p.id===e.by)
  const cm=round(e.max*100)
  return btn('news:'+i,ago(w.t-e.t,D)+' · '+(by<0?D('Pole on line #','電柱・送電線 #')+e.by:tower(D,by))+' · '+e.n+D(e.n===1?' square':' squares',' マス')+
   (Number.isFinite(cm)?D(' · largest ',' · 最大 ')+(cm<0?'−':'+')+Math.abs(cm)+' cm':''))
 }).join('')
}
function practice(w,d,D){
 const {areas,worms,pillars,news}=w.mapping
 const done=d.done??=[]
 const checks=[
  [areas.some(a=>fraction(w,a)>=.5),D('Outline an area and survey half of it.','範囲を囲んで、ミミズ型に半分以上測らせる')],
  [pillars.some(p=>p.mast>=1),D('Put up a tower on surveyed ground.','測った所に塔を立てる')],
  [worms.some(t=>t.cars.length<10&&t.phase==='survey'),D('Break a car and watch the train reconnect and resume.','車を故障させ、つなぎ直して測量に戻るのを見る')],
  [news.length>0,D('Use a rover to dig across the centre of a square in sight of a tower. Wait an hour for the next scan.','塔から見えるマスの中央をローバーで掘り、次の見回りまで 1 時間待つ')]
 ]
 const t=worms.find(t=>t.id===d.train)||worms[0]
 const cars=t?.cars.map((c,i)=>[i,D('Car ','車 ')+(i+1)]).slice(1)||[]
 d.train=t?.id
 if(!cars.some(([i])=>i===d.car))d.car=cars[0]?.[0]
 return '<div class="gmTrial"><h3>'+D('Try these in any order','試すこと・順番は自由')+'</h3><ul>'+
  checks.map(([ok,text],i)=>{
   done[i]||=ok
   return '<li class="'+(done[i]?'done':'')+'"><b>'+(done[i]?'✓':'○')+'</b>'+text+'</li>'
  }).join('')+'</ul>'+(cars.length?'<div class="gmControls">'+select('train',D('Train','ミミズ型'),d.train,worms.map((t,i)=>[t.id,train(D,i)]))+
   select('car',D('Car','車'),d.car,cars)+btn('break',D('Try breaking one car','試しに車を1台故障させる'),'',t.phase==='repair')+'</div>':'')+
  '<small>'+D('Use View in 3D below to follow a robot. Drag to stop following.',
   '機体の「立体で見る」で追いかけます。ドラッグすると追従をやめます。')+'</small></div>'
}

function candidates(w,d,choice,D){
 const {posts,site}=d
 const pillars=w.mapping.pillars,available=freeTowers(w),prices=surveyPrices(w)
 const options=pillars.flatMap((p,i)=>{
  if(p!==choice&&!available.includes(p))return []
  const size=p.size??3,item=towers.find(([n])=>n===size)?.[1]||'watchPillar'
  return [[p.id,tower(D,i)+' · '+size+' m · '+sight(size).toFixed(1)+' m · '+prices[item]+' Cr']]
 })
 const sizes=choice.rack?'':select('tower',D('Tower · height · range · order price','塔・高さ・見える距離・注文価格'),choice.id,options)
 return '<div class="gmPosts">'+sizes+posts.map((p,i)=>{
  const n=p.seen.toLocaleString('en-US'),a=round(p.grade*180/Math.PI)
  return btn('site:'+i,'<b>'+(i+1)+'</b><span>'+D(n+(p.seen===1?' new square':' new squares')+' in sight','ここから新たに '+n+' マスが見える')+
   '<small>'+(p.link?D('Radio link to base','基地まで電波が届く'):D('No radio link','電波が届かない'))+
   ' · '+D('Slope '+a+'°','傾き '+a+' 度')+'</small></span>',site===p?'sel':'')
 }).join('')+btn('cancel',D('Cancel siting','場所選びをやめる'))+'</div>'
}
function areaList(w,d,D){
 const areas=w.mapping?.areas||[]
 return areas.map((a,i)=>btn('area:'+a.id,areaName(D,i)+' · '+size(a)+' · '+pct(fraction(w,a)),a.id===d.selectedArea?'sel':'')).join('')
}
function drawings(D){
 return '<details data-section="gmArt"><summary>'+D('How the robots work','しくみの絵')+'</summary>'+
  surveyArt(D).map(({svg,text})=>'<figure>'+svg+'<figcaption>'+text+'</figcaption></figure>').join('')+'</details>'
}

export function mountGroundMap(root,world,draft,ui,{issue,simple=false,trial=false}){
 const {D,button,txt}=ui,d=draft,find=s=>root.querySelector(s)
 const view=d.view??=trial?{x:52,y:14,span:150}:{x:0,y:0,span:140}
 let w=world,hover,frame,choice,step,preview,plan,team,news,error=''
 const coords=['x0','y0','x1','y1']
 const fields=d.fields??={}
 const help=D('Point or hold to inspect. Drag to pan.','指すか長押しで地面の情報、ドラッグで移動。')
 root.innerHTML='<div class="gmSplit"><div class="gmMap"><div class="gmTools">'+btn('in','＋')+btn('out','−')+
  btn('base',D('Base','基地'))+btn('fit',D('Fit area','範囲を表示'))+'<small id="gmXY"></small></div>'+
  '<canvas aria-label="'+D('Ground survey map','地面の測量の地図')+'"></canvas><div id="gmRead">'+help+'</div>'+legend(D)+
  '</div><div class="gmPanel"><div class="gmNext"><strong>'+D('Next step','次の一手')+'</strong><div id="gmStep" aria-live="polite"></div>'+
  '<div id="gmMessage" role="status"></div></div><div id="gmPosts"></div>'+
  (!world.terrain?.rough&&!(world.terrain?.estimated&&world.realism?.rough)?'<small>'+D('This world has smooth ground without rocks or hollows.',
   'この世界の地面は、岩やくぼ地の無い設定です。')+'</small>':'')+
  (simple?'':'<div id="gmNews"></div><div id="gmTrial"></div><div class="gmAreas"><h3>'+D('Survey areas','測る範囲')+'</h3><small>'+
    D('Tap opposite corners. Each side must be 20–200 m.','向かい合う角を 2 か所押します。縦横ともに 20～200 m。')+'</small>'+
    coordinates(D)+'<div id="gmAreas"></div></div><div id="gmWorks"></div>')+
  '<div id="gmFleet"></div>'+(simple?'':drawings(D))+'</div></div>'
 const canvas=find('canvas')
 const map=parkMap(canvas,view,{D,cursor:inspect,task:inspect,pick,overlay(g,F){
  frame=F
  const area=d.corner?box(d.corner,hover||d.corner):preview
  groundOverlay(g,F,w,{D,area,posts:d.posts,selected:d.site,choice,unit:d.selected,simple,unknown:true})
 }})
 const cache={}
 function paint(id,html){
  if(html===cache[id])return
  const live=find('#'+id)
  if(!html)live.replaceChildren()
  else{
   const next=live.cloneNode(false)
   next.innerHTML=html
   refreshPage(live,next)
  }
  cache[id]=html
 }
 function note(text='',bad=false){
  const live=find('#gmMessage')
  live.className=bad?'red':'aqua'
  live.textContent=text
 }
 function inspect(p){
  hover=point(p)
  find('#gmXY').textContent=xy(hover)
  find('#gmRead').textContent=groundReading(w,hover,D)
  return !!d.corner
 }
 function readCorners(){
  const {x0,y0,x1,y1}=fields
  d.area=coords.every(k=>Number.isFinite(fields[k]))?box({x:x0,y:y0},{x:x1,y:y1}):null
 }
 function writeCorners(){
  if(!simple)for(const name of coords)find('[name="'+name+'"]').value=fields[name]??''
 }
 function clear(){
  for(const key of coords)delete fields[key]
  d.area=d.corner=null
  writeCorners()
 }
 function siteIssue(p){
  if(choice.rack){
   const unknown=[choice,p].every(a=>Math.hypot(a.x,a.y)<=CHARGER.radius)
   return mappedRoute(w,choice,p,{...TENDER,turn:0,unknown})?'':'route'
  }
  const c=cellAt(w,p.x,p.y)
  if(!c)return 'unknown'
  if(mapSlope(w,p.x,p.y)>PILLAR.level*180/Math.PI)return 'steep'
  if(c.rock>PILLAR.rock)return 'rock'
  const {half,rock,grade}=pillarSpec(choice.size)
  return mappedRoute(w,choice,p,{half,rock,grade,unknown:false})?'':'route'
 }
 function pick(p){
  note()
  inspect(p)
  if(choice){
   d.site=postAt(frame,d.posts,p)||point(p)
   d.siteIssue=d.site.grade==null?siteIssue(d.site):''
  }else{
   if(d.corner){
    fields.x1=hover.x
    fields.y1=hover.y
    d.corner=null
   }else{
    clear()
    d.corner=hover
    fields.x0=hover.x
    fields.y0=hover.y
   }
   readCorners()
   writeCorners()
  }
  refresh(w)
  if(d.area||d.site)find('.gmNext').scrollIntoView({block:'nearest'})
 }
 function endChoice(){
  delete d.tower
  delete d.site
  delete d.siteIssue
  delete d.posts
 }
 function focus(p,span){
  view.x=p.x
  view.y=p.y
  if(span)view.span=span
  find('.gmMap').scrollIntoView({block:'nearest'})
 }
 function fit(a){
  if(a)focus(centre(a),Math.max(40,a.x1-a.x0,a.y1-a.y0)*1.45)
 }
 function choose(id,area){
  const t=[...w.mapping.pillars,...w.mapping.tenders||[]].find(t=>t.id===id)
  if(!t)return
  clear()
  d.selected=d.tower=id
  d.selectedArea=area?.id
  d.site=null
  d.siteIssue=''
  d.posts=t.rack?[]:suggestPosts(w,area,Math.max(1,freeTowers(w).length),t.size)
  if(area)fit(area)
  else focus(t,65)
  refresh(w)
  find('.gmNext').scrollIntoView({block:'nearest'})
 }
 function nextCard(max){
  let {text,label}=stepText(step,D,txt),action=step.action,extra=''
  error=''
  if(d.sent?.length)return '<div>'+D('Order sent. Waiting for the reply from the Moon.','指示を送りました。月からの返事を待っています。')+'</div>'
  if(choice){
   const site=d.site,service=!!choice.rack
   const title=service?tender(D,w.mapping.tenders.indexOf(choice)):tower(D,w.mapping.pillars.indexOf(choice))
   text=title+' · '+(site?xy(site):service?D('Tap a standby point on the map.','地図で待機場所を選びます。'):
    d.posts.length?D('Choose a number or tap surveyed ground.','番号か、測った地面を押します。'):
    w.mapping.pillars.some(p=>p.phase==='watch'&&!p.sleep&&!p.fault)&&d.selectedArea!=null?
    D('No useful additional site found. You can choose surveyed ground manually.','いまの塔で足りています。測った場所を直接選ぶこともできます。'):
    D('No suggestions here. Tap a measured spot connected to the base.','候補がありません。基地から道がつながる、測った所を押します。'))
   if(d.siteIssue)error=reason(d.siteIssue,D)
   action=simple&&(!site||error)?'cancel':site?'post':''
   label=action==='post'?service?D('Wait here','ここで待つ'):D('Place tower here','ここに立てる'):D('Cancel','やめる')
  }else if(d.corner||d.area&&sizeError(d.area,D)){
   text=d.corner?D('Now tap the opposite corner. Each side must be 20–200 m.','次は向かいの角を押します。縦横ともに 20～200 m。'):
    size(d.area)+' · '+D('Tap again to start over.','押し直すと最初から囲めます。')
   if(!d.corner)error=sizeError(d.area,D)
   action=''
  }else if(action==='send'&&plan)extra=bill(d,plan,max,simple,D)
  if(step.kind==='survey'&&!choice&&!d.corner&&!error)extra='<progress max="1" value="'+step.known+'"></progress>'
  const press=action==='order'?button('item:'+(step.unit==='worm'?'groundWorm':'watchPillar'),label,'hot'):
   action?btn(action,label,'hot',!!error&&action!=='cancel'):''
  return '<div>'+text+'</div>'+extra+(error?'<div class="red">'+error+'</div>':'')+press
 }
 function refresh(current){
  w=current
  // A successful send is not an acknowledgement. Read the same receipts
  // as the station log, even after a trip to another window.
  if(d.sent?.length){
   for(const e of w.history.slice(d.since)){
    if(e.id!=='mapping'||!['command','commandFailed'].includes(e.type))continue
    const p=d.sent.shift()
    if(e.type==='commandFailed')note(reason(e.detail,D,txt),true)
    else complete(p)
    if(!d.sent.length)break
   }
   d.since=w.history.length
  }
  const {areas=[],pillars=[],tenders=[]}=w.mapping||{}
  choice=[...pillars,...tenders].find(t=>t.id===d.tower)
  if(!choice&&d.tower!=null)endChoice()
  const a=d.area,valid=a&&!sizeError(a,D)
  team=freeWorms(w)
  const max=valid?Math.min(team.length,Math.ceil((a.y1-a.y0)/WORM.lane)):0
  if(max)d.n=Math.min(d.n||max,max)
  plan=max?estimate(a,d.n):null
  step=nextStep(w,d)
  preview=a?{...a,lanes:plan?.work.flat()}:areas.find(t=>t.id===d.selectedArea)||step.area||areas.at(-1)
  find('[data-map="fit"]').disabled=!preview
  paint('gmStep',nextCard(max))
  paint('gmPosts',choice&&!simple?candidates(w,d,choice,D):'')
  if(!simple){
   paint('gmWorks',worksPanel(w,D,trial,button))
   const selected=d.selected!=null&&find('#gmWorks [data-section="gmUnit'+d.selected+'"]')
   const previous=find('#gmWorks .gmSelected')
   if(selected!==previous){
    previous?.classList?.remove('gmSelected')
    selected?.classList?.add('gmSelected')
   }
   if(trial)paint('gmTrial',practice(w,d,D))
   paint('gmAreas',areaList(w,d,D))
   news=[...(w.mapping?.news||[])].sort((a,b)=>b.t-a.t)
   paint('gmNews',changes(w,news,D))
  }
  paint('gmFleet',machines(w,d,simple,ui))
  if(hover)inspect(hover)
  // parkMap supplies gestures, compass and scale. Its background must not
  // trace real relief, even while a measured tile is being redrawn.
  map.update({...w,terrain:{estimated:true,rev:0}},[])
 }
 function complete(p){
  if(p.do==='area'){
   d.selectedArea=w.mapping?.areas.at(-1)?.id
   if(coords.every(k=>p[k]===d.area?.[k]))clear()
  }
  if(p.do==='post'&&d.tower===p.id)endChoice()
 }
 function order(p){
  const {err,w:current}=issue(p)
  if(err){
   note(reason(err,D,txt),true)
   find('#gmMessage').scrollIntoView({block:'nearest'})
   return false
  }
  w=current
  if(p.do!=='break'&&(w.uplink||w.radio?.queue)?.some(c=>c.cmd==='mapping')){
   d.sent??=[]
   if(!d.sent.length)d.since=w.history.length
   d.sent.push(p)
  }else complete(p)
  refresh(w)
  return true
 }
 root.oninput=e=>{
  const el=e.target,key=el.name
  if(!key)return
  note()
  if(key==='tower')return choose(+el.value,w.mapping.areas.find(a=>a.id===d.selectedArea))
  if(key.startsWith('length:')){
   d.lengths??={}
   d.lengths[key.split(':')[1]]=+el.value
   refresh(w)
   return
  }
  if(key.startsWith('night:')){
   const id=+key.split(':')[1]
   if(!order({do:'night',id,mode:el.value}))el.value=w.mapping.pillars.find(p=>p.id===id).night
   return
  }
  if(coords.includes(key)){
   endChoice()
   d.corner=null
   fields[key]=Number.isFinite(el.valueAsNumber)?round(el.valueAsNumber):null
   readCorners()
  }else d[key]=+el.value
  refresh(w)
 }
 root.onclick=e=>{
  const token=e.target.closest('[data-map]')?.dataset.map
  if(token?.startsWith('works:')){
   note()
   return order(worksOrder(token,w))
  }
  if(!token)return
  note()
  const [k,value]=token.split(':'),id=value==null?step.id:+value
  const {worms=[],pillars=[],areas=[],tenders=[]}=w.mapping||{}
  if(k==='in'||k==='out')return map.zoom(k==='in'?.5:2)
  if(k==='base')focus({x:0,y:0})
  else if(k==='fit')fit(preview)
  else if(k==='area'){
   clear()
   d.selectedArea=id
   const a=areas.find(a=>a.id===id)
   if(choice)return choose(choice.id,a)
   fit(a)
  }else if(k==='locate'){
   const p=[...worms,...pillars,...tenders].find(t=>t.id===id)
   d.selected=id
   if(p)focus(p,p.cars?30:65)
  }else if(k==='news')focus(news[id],32)
  else if(k==='cancel')endChoice()
  else if(k==='site'){
   d.site=d.posts[id]
   d.siteIssue=''
  }else if(k==='standby')return choose(id)
  else if(k==='move'||k==='choose')return choose(id,k==='choose'?step.area:areas.find(a=>a.id===d.selectedArea)||areas.at(-1))
  else if(k==='send'&&plan&&!error)return order({do:'area',...d.area,worms:team.slice(0,d.n).map(t=>t.id)})
  else if(k==='post'&&choice&&d.site&&!error)return order({do:'post',id:choice.id,x:d.site.x,y:d.site.y})
  else if(k==='unpack')return order({do:k,kind:step.unit,...(step.size&&step.size!==3?{size:step.size}:{})})
  else if(k==='length')return order({do:k,id,n:d.lengths[id]})
  else if(k==='break'&&trial&&d.car>0)return order({do:k,id:d.train,k:d.car})
  else if(['hold','go','home','mend'].includes(k))return order({do:k,id})
  refresh(w)
  if(k==='site')find('.gmNext').scrollIntoView({block:'nearest'})
 }
 writeCorners()
 refresh(world)
 return {refresh,dispose(){
  root.onclick=root.oninput=null
  map.dispose()
 }}
}
