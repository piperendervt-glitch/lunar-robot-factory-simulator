// The projection shares the tour's landscape and lighting, not its VR
// controls. The optional handoff transfers material once, at commissioning.
import {projectFrame,projectGate,projectReady,projectPlans,projectSupplyFor,startProject,startAutoProject,advanceProject} from './future-project.mjs'
import {plan,futureGround} from './future-plan.mjs'
import {rideState} from './future-ride.mjs'
import {rideDay,seenUtc,setSeen} from './future-date.mjs'
import {made,painted} from './loading.mjs'

const shots=[
 [['Works','重工場'],[738,-2518,-146],[652,-2379,-190],45],
 [['Overview','全景'],[811,-2220,-98],[607,-2018,-180],47],
 [['Homes','居住区'],[787,-2121,-139],[721,-2027,-175],42],
 [['Hangars','格納庫'],[604,-2160,-101],[457,-1970,-180],42],
 [['Solar field','発電塔'],[900,-1820,-124],[660,-1680,-154],45],
 [['Domes','ドーム'],[545,-2210,-161],[584,-2146,-192],39]
]
const facilities={
 shop:['Heavy works','重工場'],tower:['Solar towers','発電塔'],home:['Homes','居住棟'],farm:['Greenhouses','温室'],
 hall:['Main hall','大ホール'],factory:['Factory','組立工場'],garage:['Vehicle bays','車庫'],plant:['Hangars & plants','格納庫・工場'],
 canopy:['Upper terrace','上段の施設'],dome:['Domes','ドーム'],pad:['Landing pads','着陸場'],road:['Roads','道路'],
 line:['Railway','鉄道'],airlock:['Airlock','エアロック'],apron:['Apron','駐機場'],comms:['Antenna','通信塔'],
 driver:['Mass driver','マスドライバー'],tubes:['Passages','与圧通路'],tanks:['Tanks','タンク'],
 lights:['Lighting','照明'],work:['Service vehicles','作業車'],control:['Control tower','管制塔'],store:['Warehouse','倉庫']
}
const rates=[1,4,12]
const number=n=>n.toLocaleString('en-US',{maximumFractionDigits:1})
const frameAt=(project,months)=>projectFrame({project:{...project,months}})
const lengthLabel=(n,D)=>D(Math.floor(n/12)+' y '+n%12+' mo',Math.floor(n/12)+'年'+n%12+'か月')
const title=D=>D('Long-term construction','長期建設計画')
export function projectLink(w,{D,button}){
 const current=projectFrame(w)
 const hint=current?current.complete?D('Complete','完成'):D('Resume · ','再開　')+lengthLabel(current.months,D):
  projectReady(w)?D('Ready','着工できます'):D('Requirements','開始条件')
 return button('project',title(D)+'　'+hint+' ›','planLink')
}
export function projectCard(w,{D,button},choice,trial){
 const project=w.project||{months:0,plan:choice}
 const state=projectFrame({project}),ready=projectReady(w)
 const options=Object.entries(projectPlans).map(([key,label])=>
  button('projectPlan:'+key,D(...label),key===project.plan?'sel':'')).join('')
 return [title(D),'<div class="projectCard"><p>'+D(
  'Build the large base from the tour in a separate monthly simulation. While it runs, your mission clock, inventory and automated work stay paused.',
  '見学版の大基地を月単位で建設します。本編の時計と自動進行は止まり、基地の在庫も変わりません。')+'</p>'+
  (project.transferKg?'<p>'+transferLabel(project,D)+'</p>':'')+
  (ready?'':'<p class="warning">'+D('To unlock this plan, ','開始条件　')+D(...projectGate)+'</p>')+
  '<h3>'+D('Supply plan','補給計画')+'</h3>'+
  (w.project?'<b>'+D(...(Object.hasOwn(projectPlans,project.plan)?projectPlans[project.plan]:projectPlans.standard))+'</b>':'<div class="buttons wrap">'+options+'</div>')+
  '<p>'+D(...projectSupplyFor({project}))+'</p><div class="projectDates">'+D('Estimated duration','完成までの見積もり')+
  ' <b>'+lengthLabel(state.total,D)+'</b>'+(w.project?'　'+D('Elapsed','経過')+' <b>'+lengthLabel(state.months,D)+'</b>':'')+'</div>'+
  '<small>'+(trial?D('Trial · Save this mission from the pause menu to keep the plan.','体験中です。計画を残すには本編に戻ってメニューから保存してください。'):
   D('Progress is saved with this mission. The supply plan is fixed after you start.','進捗は本編と一緒に保存されます。着工後は補給計画を変更できません。'))+'</small>'+
  button('projectStart',state.complete?D('View the finished base','完成した基地を見る'):w.project?D('Continue construction','建設を再開'):D('Start construction','建設を開始'),'hot',!ready)+'</div>']
}

// Presentation only. A new stage appears at the end of the previous
// month. Repeated units (e.g. two domes) keep their place in the queue.
export function projectImage(project,month){
 const current=frameAt(project,Math.floor(month))
 const fraction=month-current.t
 if(fraction<=0||current.t===current.total)return current
 const next=frameAt(project,current.t+1),active=[]
 const image={...current,t:month,active}
 for(const k of ['tower','shop','head','digger','carrier','paver','crane','rover','car'])
  image[k]+=fraction*(next[k]-current[k])
 const together=new Set([...current.active,...next.active].map(a=>a.id))
 for(const id of together){
  const from=current.active.filter(a=>a.id===id),to=next.active.filter(a=>a.id===id)
  const done=id==='tower'?0:next[id]-current[id]
  for(let i=0;i<Math.max(from.length,to.length+done);i++){
   const start=from[i]?.progress||0,end=i<done?1:to[i-done]?.progress||0
   active.push({id,progress:start+fraction*(end-start)})
  }
 }
 return image
}

function transferLabel(project,D){
 const amount=number(project.transferKg)+' kg'
 return D('Starter workshop → Pad 1 · '+amount+' of local feed transferred.',
  '最初の工房から第1着陸場へ　焼結材 '+amount+' を移管済み')
}

export function handoffHint(kg,D){
 return D('Workshop ready. At the start, '+number(kg)+' kg of your locally sifted feed goes to Pad 1. Earth sends four solar towers, heavy works and machinery. Standard resupply starts at 38 t/year in a separate monthly budget. Cancel to stay here and keep the stock. Once construction begins, select “Follow works” to see the active site.',
  '工房の準備が完了しました。着工時に本編の焼結材 '+number(kg)+' kg を第1着陸場へ移します。地球から発電塔4基と重工場・重機を搬入し、以降は別会計で年38 tからの標準補給を受けます。取り消すと在庫はそのままです。着工後は「工事を追う」で現場に視点を切り替えられます。')
}

function ledger(m,D,project){
 const row=(label,n,unit)=>'<div><span>'+label+'</span><b>'+number(n)+' '+unit+'</b></div>'
 const pending=m.active.map(a=>D(...facilities[a.id])+' '+Math.floor(100*a.progress)+'%').join('　')
 const built=['tower','shop','home','farm','hall','pad','plant','dome'].map(k=>row(D(...facilities[k]),m[k],'')).join('')
 return (project.transferKg?'<small>'+D('The first shipment from Earth includes 4 solar towers, a heavy workshop, a print head, an excavator and a carrier. The stock from your workshop replaces the first '+number(project.transferKg)+' kg of digging. Hauling and sintering still use power.',
  '地球から発電塔4基、重工場・焼結ヘッド・掘削機・運搬車各1台を先に搬入。本編の備蓄で初月の採掘が '+number(project.transferKg)+' kg 減ります。運搬と焼結には電力を使います。')+'</small>':'')+
  '<h3>'+D('Completed','完成数')+'</h3>'+built+'<h3>'+D('Earth & materials','補給と資材')+'</h3>'+
  row(D('Delivered from Earth','補給累計'),m.supply,'t')+row(D('Supplies left','補給在庫'),m.imports,'t')+
  row(D('Metal produced','製錬累計'),m.smelted,'t')+row(D('Metal left','金属在庫'),m.metal,'t')+
  row(D('Hauled this month','今月の運搬'),m.moved,'t')+'<h3>'+D('Power','電力')+'</h3>'+
  row(D('Generation','発電'),m.power,'kW')+row(D('Operating load','設備の消費'),m.use,'kW')+
  row(D('Energy left this month','今月の余剰'),m.free,'MWh')+
  (pending?'<h3>'+D('Under construction','工事中')+'</h3><small>'+pending+'</small>':'')
}

// The pads are kilometres from the workshop. Cut to a new site only
// when the viewer has explicitly enabled tracking. Never orbit by time.
export function workSite(m){
 const active=m.active.find(a=>['pad','home','farm','hall','garage','factory','plant','dome','canopy','store','airlock'].includes(a.id))
 if(!active)return m.complete?shots[1]:m.pad?shots[4]:siteShot(plan.pads[0],155,103)
 const k=active.id
 if(['garage','plant','canopy'].includes(k))return shots[3]
 if(k==='factory')return shots[0]
 const spots={pad:plan.pads,home:plan.homes,farm:plan.greenhouses,dome:plan.domes,hall:[plan.hall],store:[plan.store],airlock:[plan.airlock]}
 const p=spots[k][m[k]]
 if(!p)return shots[1]
 return k==='pad'?siteShot(p,155,103):k==='hall'?siteShot(p,142,78):siteShot(p,68,42)
}
function siteShot({x,y,z},distance,rise){
 return [null,[x+distance*.55,y-distance,z+rise],[x,y,z+3],44]
}
function cameraAt(index,turn=0,tilt=0,zoom=1){
 const [,eye,target,fov]=shots[index]||index
 const [x,y,z]=eye.map((a,i)=>a-target[i])
 const pitch=Math.min(1.48,Math.max(.08,Math.atan2(z,Math.hypot(x,y))+tilt))
 const azimuth=Math.atan2(y,x)+turn,d=Math.hypot(x,y,z)
 const X=target[0]+d*Math.cos(pitch)*Math.cos(azimuth),Y=target[1]+d*Math.cos(pitch)*Math.sin(azimuth)
 return {eye:[X,Y,Math.max(target[2]+d*Math.sin(pitch),futureGround(X,Y)+4)],target,focus:target,fov:fov*zoom}
}

export function projectDesk({D,button},stage,hud,loading,{save,back}){
 let panel,view,u,ride,w,m,run,elapsed,autosave,shot,drag,turn,tilt,zoom,day,manual
 let follow=false,automatic=false
 const find=id=>panel.querySelector('#'+id)
 const pick=(cmd,s,sel=false)=>button('project:'+cmd,s,sel?'sel':'')
 function tracking(on){
  follow=on
  const b=panel.querySelector('[data-key="project:follow"]')
  b.classList.toggle('sel',on)
  b.setAttribute('aria-pressed',String(on))
  b.textContent=on?D('Stop following','追跡をやめる'):D('Follow works','工事を追う')
 }
 function choose(index){
  shot=index
  turn=tilt=0;zoom=1
  u.camera=cameraAt(shot)
  for(const [i,b] of find('projectShots').querySelectorAll('[data-key^="project:shot:"]').entries())b.classList.toggle('sel',i===shot)
 }
 function update(frame=m){
  const {t,total,complete}=frame
  find('projectTime').textContent=lengthLabel(Math.floor(t),D)+' / '+lengthLabel(total,D)
  find('projectPhase').textContent=complete?D('Complete','完成'):run?D('Building','建設中'):D('Paused','一時停止')
  find('projectBar').value=t/total
  const settled=frameAt(w.project,Math.floor(t))
  find('projectNumbers').innerHTML=ledger(settled,D,w.project)
  find('projectWork').textContent=settled.active.map(a=>D(...facilities[a.id])+' '+Math.floor(100*a.progress)+'%').join('　')||
   (complete?D('Base complete','大基地が完成しました'):!settled.t?D('First landing pad · preparing the site','第1着陸場　整地を準備中'):
    D('Earthworks · ','造成・資材運搬　')+number(settled.moved)+' t')
  find('projectFocus').textContent=D('Solar towers ','発電塔 ')+settled.tower+D('　Homes ','　居住棟 ')+settled.home+
   D('　Greenhouses ','　温室 ')+settled.farm
  const pause=panel.querySelector('[data-key="project:pause"]')
  pause.textContent=complete?D('Complete','完成'):run?D('Pause','一時停止'):D('Resume','再開')
  for(const b of find('projectRates').querySelectorAll('button')){
   b.disabled=complete
   b.classList.toggle('sel',b.dataset.key==='project:rate:'+w.project.rate)
  }
 }
 function mount(){
  panel=document.createElement('section')
  panel.id='buildProject'
  panel.innerHTML='<div class="projectTop"><article><div class="spread"><b>'+title(D)+'</b><em id="projectPhase"></em></div>'+
   '<strong id="projectTime"></strong><progress id="projectBar" max="1"></progress><b id="projectWork"></b>'+
   '<small id="projectFocus"></small><small id="projectOrigin"></small></article>'+
   '<div class="buttons wrap">'+pick('report',D('Monthly report','月次収支'))+pick('hide',D('Hide · H','表示を消す H'))+
   pick('back',D('Back to base','基地へ戻る'))+'</div></div>'+
   '<aside id="projectNumbers" hidden></aside>'+
   '<div class="projectBottom"><div id="projectShots" class="buttons wrap">'+shots.map(([name],i)=>pick('shot:'+i,D(...name))).join('')+pick('follow',D('Follow works','工事を追う'))+'</div>'+
   '<div id="projectRates" class="buttons wrap">'+pick('pause','')+pick('step',D('+1 month','1か月進む'))+
   rates.map(n=>pick('rate:'+n,n+D(' mo/s','か月/秒'))).join('')+'</div>'+
   '<small>'+D('Drag to orbit · scroll to zoom · Space to pause · Esc to return','ドラッグで視点回転　ホイールでズーム　スペースで一時停止　Esc で戻る')+
   '</small><output id="projectSave" role="status"></output></div>'
  hud.append(panel)
  tracking(false)
  panel.onpointerdown=e=>{
   if(e.target!==panel)return
   panel.setPointerCapture(e.pointerId)
   drag={x:e.clientX,y:e.clientY,id:e.pointerId}
  }
  panel.onpointermove=e=>{
   if(!drag||e.pointerId!==drag.id||!u)return
   if(follow)tracking(false)
   turn-=(e.clientX-drag.x)*.005
   tilt=Math.max(-.25,Math.min(.95,tilt+(e.clientY-drag.y)*.005))
   drag.x=e.clientX;drag.y=e.clientY
   u.camera=cameraAt(shot,turn,tilt,zoom)
  }
  panel.onlostpointercapture=()=>{drag=null}
  panel.onwheel=e=>{
   if(!u||e.target.closest('aside'))return
   if(follow)tracking(false)
   e.preventDefault()
   zoom=Math.max(.36,Math.min(1.6,zoom*Math.exp(.001*e.deltaY)))
   u.camera=cameraAt(shot,turn,tilt,zoom)
  }
 }
 function checkpoint(){
  autosave=performance.now()
  find('projectSave').textContent=save()?'':D('Not saved · check available storage','未保存　ブラウザの空き容量を確認してください')
 }
 function stop(error){
  if(!panel)return
  if(view){
   view.display?.clear()
   checkpoint()
  }
  setSeen(day)
  panel.remove()
  panel=view=u=drag=w=ride=null
  loading.close()
  back(error,automatic)
 }
 async function open(world,graphics,planId,handoff){
  if(panel||!stage.excursion||stage.xr||!projectReady(world))return
  automatic=!!handoff
  day=seenUtc()
  setSeen(rideDay)
  mount()
  const token=panel
  const next=()=>new Promise(requestAnimationFrame)
  let warm
  try{
   if(handoff){
    const options={over:true,hint:handoffHint(handoff.kg,D),way:D('Cancel · stay here','取り消して本編を続ける'),back:()=>stop()}
    let left=9,shown=0,then=performance.now()
    while(left>0){
     if(document.hidden||stage.xr)return stop()
     const seconds=Math.ceil(left)
     if(shown!==seconds){
      shown=seconds
      loading.open(D('Large base · starting in '+seconds+' s','大基地の建設開始まで '+seconds+' 秒'),options)
     }
     await next()
     if(panel!==token)return
     const now=performance.now()
     left-=Math.min(.25,(now-then)/1000);then=now
    }
    loading.close(true)
   }
   loading.open(title(D),{scene:'visit',hint:D('Preparing construction views and lighting.','建設現場の地形と照明を準備しています。'),
    way:D('Back to base','基地へ戻る'),back:()=>stop()})
   await painted()
   if(panel!==token)return
   // Only commit the plan after the first image has succeeded. Cancelling
   // a cold shader compile must still allow another supply choice.
   const project=world.project||{plan:planId,months:0,transferKg:handoff?.kg}
   m=projectFrame({project})
   ride=rideState(plan.car,4)
   u={graphics:{...graphics},renderScale:graphics.scale,construction:m,frame:ride.frame,az:0,alt:0}
   choose(Number.isInteger(project.view)&&shots[project.view]?project.view:project.transferKg?1:0)
   let output,turns=0
   while(!(output=stage.excursion(true,u.graphics,true))){
    made('build',++turns,10)
    await next()
    if(panel!==token)return
   }
   await output.preload(u.graphics)
   if(panel!==token)return
   warm=output.prepare(u,u.graphics)
   while(!warm.next().done){
    await next()
    if(panel!==token)return
   }
   if(handoff){
    if(document.hidden||stage.xr||!handoff.allowed())return stop()
    if(!startAutoProject(world,handoff.report,save))return stop('storage')
   }else if(startProject(world,planId))return stop()
   view=output;w=world
   if(w.autoBase)w.autoBase.enabled=false
   if(Number.isInteger(shot))w.project.view=shot
   if(!rates.includes(w.project.rate))w.project.rate=1
   if(w.project.transferKg)find('projectOrigin').textContent=transferLabel(w.project,D)+D(
    ' Separate budget · Earth resupply 38 / 80 / 120 t per year.',
    '　別会計　地球からの標準補給 年38 → 80 → 120 t')
   run=!m.complete;elapsed=0;manual=false
   update()
   checkpoint()
   loading.close()
  }catch(e){if(panel===token)stop(e)}
  finally{warm?.return()}
 }
 function advance(){
  m=advanceProject(w)
  if(follow)choose(workSite(m))
  if(m.complete)run=false
  update()
  if(m.complete||performance.now()-autosave>15000)checkpoint()
 }
 function tick(dt){
  if(!view||manual||document.hidden)return
  dt=Math.min(dt,.25)
  try{
   if(run){
    elapsed+=dt*w.project.rate
    while(run&&elapsed>=1){elapsed--;advance()}
    if(m.complete)elapsed=0
   }
   if(u.construction.t!==m.t+elapsed)u.construction=projectImage(w.project,m.t+elapsed)
   if(run||m.complete)ride.advance(dt)
   view.draw(u,dt)
  }catch(e){stop(e)}
 }
 function action(key){
  const [cmd,value]=key.split(':')
  if(cmd==='back')return stop()
  if(!view)return
  if(cmd==='hide')panel.classList.toggle('noOverlay')
  if(cmd==='report')find('projectNumbers').hidden=!find('projectNumbers').hidden
  if(cmd==='follow'){
   tracking(!follow)
   if(follow){choose(workSite(m));delete w.project.view}
  }
  if(cmd==='shot'&&shots[+value]){
   tracking(false)
   choose(+value)
   w.project.view=shot
  }
  if(!m.complete){
   if(cmd==='pause'){run=!run;if(!run)checkpoint()}
   if(cmd==='step'){run=false;elapsed=0;advance();if(!m.complete)checkpoint()}
   if(cmd==='rate'&&rates.includes(+value))w.project.rate=+value
  }
  update(manual?u.construction:m)
 }
 function key(e){
  if(e.ctrlKey||e.metaKey||e.altKey||e.repeat)return
  if(e.code==='Escape')action('back')
  else if(e.code==='Space')action('pause')
  else if(e.code==='KeyH')action('hide')
  else if(/^Digit[1-6]$/.test(e.code))action('shot:'+(Number(e.code.slice(-1))-1))
  else return
  e.preventDefault()
 }
 return {open,stop,key,tick,action,get active(){return !!panel},get entered(){return !!view},
  ...(__QA__?{draw(month,camera=shot,dt=1/30){
   if(!view)return
   manual=true
   if(typeof camera==='number'&&shot!==camera)choose(camera)
   u.camera=typeof camera==='number'?cameraAt(camera):{focus:camera.target,...camera}
   u.construction=projectImage(w.project,Math.max(0,Math.min(m.total,month)))
   update(u.construction)
   ride.advance(dt)
   view.draw(u,dt)
   return u.construction.t
  }}:{})}
}
