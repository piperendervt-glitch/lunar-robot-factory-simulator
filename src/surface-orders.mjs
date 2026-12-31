import {machineId} from './cockpit.mjs'
import {recovery} from './field-orders.mjs'
import {canAssign,locate} from './dispatch-ui.mjs'
import {vehicle} from './rover.mjs'
import {frameMass,rule} from './power.mjs'
import {dock} from './realism.mjs'
import {seedAside} from './seed-guide.mjs'

export const selectedRovers=u=>u.mode==='drive'?u.group||[u.rover]:[]
export const terrainHit=p=>!p?.kind||p.kind==='ground'||p.kind==='site'
export function rightOrder(w,i,p){
 const id=machineId(p)
 if(id==='hopper')return {kind:'unload'}
 if(id==='dock')return {kind:'charge'}
 if(id?.startsWith('rover')){
  const target=+id.slice(5)
  if(recovery(w,i,target))return {kind:'rescue',target}
 }
 if(terrainHit(p))return {kind:'dig',x:p.x,y:p.y}
}
export const actionName=(kind,D)=>({
 move:D('Move here','ここへ移動'),dig:D('Dig here','ここを掘る'),unload:D('Unload at hopper','ホッパーに降ろす'),
 charge:D('Charge at dock','ドックで充電'),rescue:D('Recover rover','ローバーを救出')
})[kind]||D('No rover task','ここでは作業できません')
export function labelOf(p,items,{D,name}){
 const id=machineId(p),a=items.find(a=>a.id===id)
 return a?.name||name(id)||({site:D('Soil','砂地'),cell:D('Frame','フレーム'),debris:D('Debris','落下部材'),
  line:D('Line','搬送線'),tower:D('Solar tower','発電塔'),park:D('Solar park ','太陽光発電所 ')+p.id,lander:D('Supply lander','補給船'),port:D('Pad','着陸場'),
  samplePod:D('Sealed pod','密閉容器'),heavy:D('Heavy equipment','重機')+' #'+p.id,driver:D('Mass driver','射出機')})[p.kind]||
  (p.kind==='equipment'?String(p.id):D('Ground','地面'))
}
export function queuePanel(w,u,{D,button,txt}){
 return selectedRovers(u).map(i=>{
  const r=w.rovers[i]
  if(!r?.queue?.length&&!r?.fieldTask&&!r?.orderError)return ''
  const line=o=>actionName(o.kind,D)+(o.x!=null?' ('+o.x.toFixed(1)+', '+o.y.toFixed(1)+')':'')
  return '<section><b>'+D('Rover ','採掘ローバー ')+String(i+1).padStart(2,'0')+'</b> '+
   (r.orderError?txt(r.orderError):r.fieldTask?line(r.fieldTask):'')+
   (r.queue||[]).map((o,k)=>'<div>'+(k+1)+' · '+line(o)+button('cancelOrder:'+i+':'+o.seq,'×','',false,D('Remove order','予約を消す'))+'</div>').join('')+'</section>'
 }).join('')
}
export function surfaceMarks(cam,w,u,items,ui){
 const marks=[],tags=[]
 const hopper=items.find(a=>a.id==='hopper')
 const inlet=hopper&&(hopper.deck?cam.post(...hopper.deck):cam.ground(hopper.x,hopper.y,hopper.z))
 const ring=(obj,hot=false)=>{
  const id=machineId(obj)
  const a=items.find(a=>a.id===id)||locate(w,obj)||obj
  if(!Number.isFinite(a.x))return
  const rover=id?.startsWith('rover'),size=rover?1:obj.kind==='park'?6:.68
  const [x,y,visible]=a.deck?cam.post(...a.deck):cam.ground(a.x,a.y,rover?1.38:a.z||.2)
  if(!visible||x<0||x>innerWidth||y<0||y>innerHeight)return
  const points=[]
  for(let i=0;i<32;i++){
   const angle=i*Math.PI/16
   const [px,py]=cam.ground(a.x+size*Math.cos(angle),a.y+size*Math.sin(angle),.04)
   points.push(px.toFixed(1)+','+py.toFixed(1))
  }
  marks.push('<svg class="groundPath"><polygon class="selectRing '+(hot?'hoverRing':'')+'" points="'+points.join(' ')+'"/></svg>')
  if(!hot){
   const nearInlet=inlet?.[2]&&Math.abs(x-inlet[0])<125&&Math.abs(y-inlet[1])<94
   const offset=nearInlet?(x>inlet[0]+20&&x<innerWidth-170?105:-105):0
   const tx=Math.max(72,Math.min(innerWidth-72,x+offset))
   let ty=y
   while(ty>44&&tags.some(t=>Math.abs(tx-t.x)<142&&Math.abs(ty-t.y)<28))ty-=29
   tags.push({x:tx,y:ty})
   if(tx!==x||ty!==y)marks.push('<svg class="groundPath"><path d="M'+x+','+(y+6)+' L'+tx+','+(ty-12)+'" fill="none" stroke="#61ffeb"/></svg>')
   marks.push('<span class="selectedName" style="left:'+tx+'px;top:'+ty+'px">◆ '+labelOf(obj,items,ui)+'</span>')
  }
 }
 if(u.hover?.kind&&!terrainHit(u.hover))ring(u.hover,true)
 const selected=selectedRovers(u)
 for(const id of selected)ring({kind:'rover',id})
 if(u.selected&&!selected.length)ring(u.selected)
 return marks.join('')
}
export function firstChoices(w,i,D){
 const items=[],r=w.rovers[i]
 const add=(id,title)=>items.push({id,title})
 if(w.raw>0&&w.equipment.sieve&&rule(w,'sieve').when==='off')add('sieve',D('Switch on the sieve','ふるいの電源を入れる'))
 if(w.feed>=frameMass(1)&&w.equipment.starter&&w.equipment.builder>w.lost.length+w.jobs.length&&w.equipment.rails&&w.equipment.furnace)add('build',D('Plan a frame','フレームを建てる'))
 if(r&&canAssign(w,i)&&!r.quarry){
  if(r.load&&!r.freight&&w.equipment.sieve)add('hopper',D('Unload at the hopper','ホッパーに降ろす'))
  if(vehicle(r).width&&r.load<vehicle(r).cap&&!r.operation)add('rover'+i,D('Select rover · dig soil','ローバーを選んで砂を掘る'))
 }
 if(!w.raw&&w.equipment.sieve&&rule(w,'sieve').when==='off')add('sieve',D('Switch on the sieve','ふるいの電源を入れる'))
 if(!w.raw&&w.equipment.sieve&&!r?.load)add('hopper',D('Locate the hopper','砂の投入口を確認'))
 add('generator',D('Check power output','発電量を確認'))
 add('lander',D('Check equipment','初便の装備を確認'))
 return items.slice(0,3)
}
// Offer a single real action on the first trip. Never start a job without
// a click, or replace another order while the rover or radio is busy.
export function firstHaul(w,u,{D,button}){
 const i=u.rover,r=w.rovers[i]
 if(!r||!w.equipment.sieve||!vehicle(r).width||w.raw>0||w.feed>0||r.freight||r.quarry||w.tip)return ''
 const busy=u.sent?.[i]||[...(w.uplink||[]),...(w.radio?.queue||[])].some(c=>c.rover===i)
 const cut=r.operation==='cut'||r.fieldTask?.kind==='dig'
 const waiting=busy||cut||r.operation||r.fieldTask||r.goal||r.dig||r.grade||r.queue?.length||!canAssign(w,i)
 const driving=u.mode==='drive',full=r.load>0
 const next=!driving?'rover:'+i:full?'unload':'collect'
 const prompt=!driving?D('Select the rover','ローバーを選ぶ'):full?D('Unload at the hopper','投入口に砂を降ろす'):D('Dig straight ahead','前へ進んで砂を掘る')
 const help=busy?D('Waiting for the Moon to confirm.','月からの応答を待っています。'):
  cut?D('Digging. Wait until the rover stops.','採掘中です。止まるまで待ちましょう。'):
  waiting?D('The rover is busy.','ローバーは作業中です。'):
  !driving?D('Send your first load of soil to the factory.','最初の砂を工場へ届けましょう。'):
  full?D('The rover will drive to the hopper.','ローバーが投入口まで自動で走ります。'):D('The rover will dig until its tray is full.','荷台がいっぱいになるまで掘ります。')
 return '<section class="firstHaul"><small>'+help+'</small>'+
  (waiting?'':button(next,prompt,'hot'))+'</section>'
}
export function firstSteps(w,u,{D,button,beginner}){
 const row=(cmd,label)=>'<div><b>'+label+'</b>'+button(cmd,D('Where?','どこ？'))+'</div>'
 const head=(label,cmd)=>'<div><strong>'+label+'</strong>'+button(cmd,'×','',false,D('Close','閉じる'))+'</div>'
 return (u.first==='seed'?seedAside(w,u.seedMemory?.seen||new Set(),{D,button}):u.first?'<section>'+head(D('First steps','はじめの一歩'),'hideFirst')+
  (beginner?firstHaul(w,u,{D,button}):'')+
  firstChoices(w,u.rover,D).map(({id,title})=>row('where:'+id,title)).join('')+'</section>':'')+
  (u.mouseHelp?'<section>'+head(D('Mouse · K for help','マウス操作　K で案内'),'hideMouse')+
   D('Drag left · pan<br>Left-click · select / move menu<br>Right-click · dig / unload','左ドラッグ　視点移動<br>左クリック　選択・移動メニュー<br>右クリック　掘る・降ろす')+'</section>':'')
}
export function flowGuide(w,i,{D,button},items=[]){
 const step=(id,title,stat,ok)=>button('where:'+id,title+'<small>'+stat+'</small>','flowNode',!ok)
 const r=w.rovers[i],e=w.equipment,j=w.jobs.find(j=>j.p<1)
 const builder=items.find(a=>a.id==='builder'+w.jobs[0]?.who)||items.find(a=>a.id.startsWith('builder'))
 const state=id=>items.find(a=>a.id===id)?.state
 const kg=x=>x.toFixed(1)+' kg'
 const stages=[step('rover'+i,D('Dig','砂を掘る'),r?kg(r.load):'—',!!r),
 step('hopper',D('Hopper','ホッパー'),kg(w.raw),e.sieve),
 step('sieve',D('Sieve','ふるい'),state('sieve')||'—',e.sieve),
 step('furnace',D('Sinter','焼き固める'),e.furnace?D('Feed ','焼結材 ')+kg(w.feed)+(j?' · '+Math.floor(100*j.p)+'%':''):'—',e.furnace),
 step('build',D('Frame','フレーム'),String(w.cells.length),w.cells.length),
 step(builder?.id||'builder0',D('Fit equipment','設備を取り付ける'),String(w.jobs.length)+D(' jobs',' 件'),!!builder)]
 return '<h3>'+D('Material flow in this world','この世界の物の流れ')+'</h3><div class="materialFlow">'+stages.join(' → ')+'</div>'+
  '<p>'+D('Select a stage to locate it. Explore in any order.','工程を押すと場所に印がつきます。どこからでも始められます。')+'</p>'+
  button('firstSteps',D('Show first steps','はじめの一歩を表示'))+button('tutorial',D('Controls','操作を見る'))
}
export const dockInstrument=D=>({id:'dock',name:D('Charging dock','充電ドック'),state:D('Stop to charge','停車して充電'),...dock,z:.1,
 description:D('The rover draws power from the base while parked here.','ここに停車したローバーは基地から給電を受けます。'),flow:D('Base → rover','基地 → ローバー')})
