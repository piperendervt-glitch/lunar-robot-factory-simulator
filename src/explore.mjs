import {canRecord} from './teaching.mjs'
import {available} from './reliability.mjs'
import {frameMass} from './power.mjs'
import {roverModel} from './rover.mjs'
import {quote,future,rates,outlook,builderIssue} from './sim.mjs'
import {onDeck} from './building-space.mjs'
import {bladeContact} from './collector.mjs'
import {origin} from './contracts.mjs'
import {regionPlaces} from './region.mjs'
import {machineSymbol} from './atlas.mjs'
import {instruments,delaySeconds,projectedFix,routeLength} from './cockpit.mjs'
import {canAssign} from './dispatch-ui.mjs'

export function basics({D,key}){
 const row=(a,b)=>'<div><kbd>'+a+'</kbd><span>'+b+'</span></div>'
 return '<div class="surfaceKeys">'+row('1 – 9',D('Select a rover to follow','走らせるローバーを選ぶ'))+
  row(['up','left','down','right'].map(key).join(' ')+' / ↑←↓→',D('Pan or drive the selected rover','視点を移動、選択中は運転'))+
  row(D('Left drag','左ドラッグ'),D('Pan · wheel to zoom at cursor','視点移動 ・ ホイールで指した所を拡大'))+
  row(D('Middle / Alt + drag','中 / Alt＋左ドラッグ'),D('Orbit and tilt · also Alt + arrows','回転・傾き ・ Alt＋矢印でも操作'))+
  row(D('Left-click','左クリック'),D('Select or open move menu · double-click to focus','選択・移動メニュー。ダブルクリックで寄る'))+
  row(D('Right-click','右クリック'),D('Dig soil, unload at hopper, charge at dock or rescue','掘る・ホッパーに降ろす・ドックで充電・救出'))+
  row('Shift',D('Left-click or box to add rovers · right-click to queue','左クリック・枠で追加選択、右クリックで予約'))+
  row('Esc',D('Dismiss menu, clear selection or exit build','メニューを閉じる・選択解除・配置をやめる'))+
  row(D('Touch','タッチ'),D('One finger to pan, two to turn and zoom. Hold for right-click.','1本で移動、2本で回転・拡大。長押しで右クリック。'))+
  row(key('collect')+' / '+key('unload'),D('Dig forward or stop / return and unload at hopper','前へ掘る・やめる ／ ホッパーへ戻って砂を降ろす'))+
  row(key('atlas')+' / '+key('guide'),D('Map / field guide','地図 ／ 案内を開く'))+
  row(key('pause')+' / '+key('faster'),D('Pause / speed up','一時停止 ／ 時間を速める'))+'</div>'
}
export function possibilities(w,i,{D,key,txt}){
 const bus=rates(w),all=instruments(w,D,bus),items=[],r=w.rovers[i]
 const add=(id,name,p,why,help,cmd)=>items.push({id,name,x:p.x,y:p.y,why,help:why?why+'　'+help:help,cmd})
 const home=all.find(a=>a.id==='lander')
 const rover=all.find(a=>a.id==='rover'+i)
 if(rover){
  const blade=!w.terrain.estimated&&bladeContact(w,r)
  const a=roverModel(r.spec)
  const why=!a.width?D('No bucket','バケットなし'):!canAssign(w,i)||r.grade||r.quarry||r.hold||r.operation?rover.state:!bus.rovers[i]?D('No power','給電なし'):r.load>=a.cap?D('Full tray','満載'):
   blade&&(!blade.depth||onDeck(blade.x,blade.y,w)||onDeck(r.x,r.y,w))?D('Blade cannot cut here','刃が砂を削れません'):null
  add('dig',D('Cut the ground ahead','前方の砂を掘る'),blade||r,why,
   D('Drive to a patch of soil. Press ','砂のある場所まで走り、')+key('collect')+D(' to cut, again to lift. The bucket lifts clear at capacity.',' で掘ります。もう一度押すか満載になるとバケットが上がります。'),'rover:'+i)
 }
 if(rover){
  const problem=canRecord(w,i)
  add('record',D('Record a route or task','お手本を記録する'),r,problem?(problem==='power'?D('Check power','給電を確認'):D('Check rover · ','機体を確認 ・ ')+rover.state):null,
   D('Park and raise the bucket. The onboard controller stores steering and tool use.','停車してバケットを上げます。ローバーの制御器が走った道や作業を覚えます。'),'teachMenu')
 }
 for(const a of all)if(!a.id.startsWith('rover')){
  let why=w.tip?D('Base overturned','基地が転倒'):a.circuit&&!available(w,a.circuit)?D('Needs repair','修理が必要'):null
  let help=a.description
  if(a.id==='hopper'){
   why=why||(!r||!r.load?D('No soil on rover','ローバーに砂がありません'):!canAssign(w,i)||!bus.rovers[i]?rover.state:null)
   help=D('Press ','ローバーを選んで ')+key('unload')+D(' with a loaded rover. It approaches, turns and tips.',' を押すと、ホッパーに近づき、向きを合わせて砂を降ろします。')
  }else if(a.id==='sieve'){
   if(!w.raw)why=D('Empty hopper','ホッパーが空です')
   else if(!bus.grid)why=D('No power','給電なし')
   help=D('Click the sieve below the grate. Use its power switch to start or stop sorting.','ホッパーの下にあるふるいをクリックします。電源を入れると砂を粒の大きさで分けます。')
  }else if(a.id==='furnace'&&!w.jobs.some(j=>j.p<1))why=a.state
  else if(a.id.startsWith('builder')&&!w.jobs.length)why=a.state
  add(a.id,a.name,a,why,help,'machine:'+a.id)
 }
 if(home){
  add('energy',D('Choose what gets power','電力の使い道を決める'),home,null,
   D('Open a machine to change its priority. The power panel shows demand and the forecast through the night.','機械を開くと給電優先度を変えられます。電力画面で消費電力と夜間の見通しを確認できます。'),'power')
  add('cargo',w.order?D('Track a delivery','補給便の現在地を見る'):D('Choose supplies','補給便の積荷を選ぶ'),home,null,
   D('On the Earth desk, compare mass and price against your funds. A landed shipment still needs transport.','地球との窓口で積荷の重さ・費用と残高を比べられます。着陸した荷物の運搬には機体が必要です。'),'earth')
 }
 const b=future(w)
 const idle=all.filter(a=>a.id.startsWith('builder')&&!builderIssue(w,+a.id.slice(7)))
 for(const [id,name] of [['',D('Extend by one frame','部材をつなぐ')],['film',D('Unroll solar film','薄膜太陽電池を広げる')]]){
  let choice,err
  outer:for(const c of b.cells)for(let dir=0;dir<6;dir++){
   const q=quote(b,c.id,dir,1,id)
   if(!q.err){choice={...q.dest,sel:c.id,dir};break outer}
   if(!err||['space','taken','blocked'].includes(err))err=q.err
  }
  add('build'+id,name,choice||home,choice?idle.length?null:D('No free builder','結合ロボットに空きがありません'):txt(err||'starter'),D('Build previews the footprint and material cost. Choose the side and a robot to carry the part.','建設で向きと必要な材料を確認できます。位置と取り付けを担当するロボットを選べます。'),'m:build')
  if(choice)Object.assign(items.at(-1),{placement:{who:-1,sel:choice.sel,dir:choice.dir,k:id,h:1,shape:'frame',tie:false,metal:''}})
 }
 for(const [index,a] of regionPlaces(w,D).entries()){
  add('area'+index,a.name,a,null,a.help,'atlas')
  items.at(-1).span=a.span
 }
 return items
}
export function guideList(w,i,ui){
 const {D,button}=ui,items=possibilities(w,i,ui)
 const group=(title,list,more='')=>'<details class="guideGroup"><summary>'+title+'</summary><div class="places">'+list.map(a=>{
  const area=a.id.startsWith('area')
  return button('pin:'+a.id,'<b>'+a.name+'</b><small>'+(area?a.help:a.why||a.help)+'</small>'+(area?'<em>'+D('Visit on map','行ってみる（地図）')+'</em>':''))
 }).join('')+'</div>'+more+'</details>'
 const area=items.filter(a=>a.id.startsWith('area'))
 return '<p>'+D('Select a place to see it on the map. Send the rover only if you choose to.','行ってみる場所を選ぶと地図に印がつきます。走らせるかは地図で決められます。')+'</p>'+
  group(D('Explore the region','周辺を調べる'),area,button('atlas',D('Open map','地図を開く')))+
  group(D('Here and now','いま、ここでできること'),items.filter(a=>!a.why&&!a.id.startsWith('area')))+
  group(D('What is missing','足りないもの・止まっている理由'),items.filter(a=>a.why))+
  '<details><summary>'+D('Controls and goals','操作と目標')+'</summary><div class="row wrap">'+button('tutorial',D('Controls','操作を見る'))+button('goals',D('Long-term questions','長い目で考える'))+button('contracts',D('Earth contracts','地球の契約一覧'))+'</div></details>'
}
export function questions(w,{D,button}){
 const p=origin(w),night=outlook(w,true),frame=frameMass(1)
 return '<h3>'+D('Can the base grow using only local soil?','月の砂だけで基地を広げられるか')+'</h3><p>'+
  D('One 1 m frame needs ','高さ 1 m の部材に必要な焼結材 ')+frame+' kg · '+D('Short of local feed ','月の砂から作った焼結材の不足 ')+Math.max(0,frame-w.feed+w.packedFeed).toFixed(1)+' kg</p>'+
  '<h3>'+D('How much can we make here?','地球からの補給をどこまで減らせるか')+'</h3><p>'+D('Locally made mass ','月で作った材料 ')+p.local.toFixed(1)+' kg · '+(p.share*100).toFixed(2)+' %</p>'+
  '<h3>'+D('Can the base last through darkness?','日が当たらない間も電力が持つか')+'</h3><p>'+D('Stored ','蓄電量 ')+w.store.toFixed(2)+' kWh · '+D('Predicted at sunrise ','次の日の出の予測 ')+(night.night?.store??0).toFixed(2)+' kWh · '+D('Forecast shortfall ','夜間に不足する電力量 ')+(night.night?.unmet??0).toFixed(2)+' kWh</p>'+
  '<div class="row wrap">'+button('power',D('View forecast','電力の見通しを見る'))+button('winter:task',D('Annual projects','年間の取り組み'))+button('contracts',D('Earth contracts','地球の契約一覧を見る'))+'</div>'
}
// The hopper label is always shown, while the machines beside it have only an
// icon. Leave the label where the style sheet puts it unless it covers one of
// them, then take the first side that is clear.
export function labelSide([x,y],text,others,driving=false,compact=false){
 const width=[...text].reduce((n,c)=>n+(c>'\u2e7f'?12:7),18)
 const sides={
  '':!driving?[-5-.97*width,-59]:compact?[43,29]:[-width/2,-59],
  ' labelRight':[-5-.03*width,-59],
  ' labelHigh':[-width/2,-91],
  ' labelBelow':[-width/2,40]
 }
 const covers=([left,top])=>others.some(([a,b])=>a+12>x+left&&a-12<x+left+width&&b+12>y+top&&b-12<y+top+26)
 return Object.keys(sides).find(side=>!covers(sides[side]))??''
}
// An icon that would sit on the hopper pin moves just far enough to be seen.
export function besidePin([x,y,shown],pin,gap=21){
 const dx=x-pin[0],dy=y-pin[1],d=Math.hypot(dx,dy)
 if(!shown||!pin[2]||d>=gap)return [x,y,shown]
 // Straight above both, the map shows them at one point.
 return d<2?[pin[0],pin[1]+gap,shown]:[pin[0]+dx*gap/d,pin[1]+dy*gap/d,shown]
}
export function groundMarks(cam,w,u,items,{D,duration},arrival){
 const i=u.rover||0,r=w.rovers[i],path=[],markers=[]
 const xy=([x,y])=>x.toFixed(1)+','+y.toFixed(1)
 const svg=(pts,kind)=>'<polyline class="'+kind+'" points="'+pts.map(xy).join(' ')+'"/>'
 function marker(p,text,cmd,style='',title=text){
  const [x,y,shown]=p
  if(!shown||x<4||x>innerWidth-4||y<4||y>innerHeight-4)return
  const icon=/^(spot|screen)\b/.test(style)?machineSymbol(cmd.slice(8)):''
  markers.push('<button class="objectPin '+style+'" data-key="'+cmd+'" style="left:'+x.toFixed(1)+'px;top:'+y.toFixed(1)+'px" aria-label="'+title+'" title="'+title+'">'+icon+'<span>'+text+'</span></button>')
 }
 function targetPin(p,label,style){
  const [x,y,shown]=p
  if(shown&&x>=52&&x<=innerWidth-52&&y>=105&&y<=innerHeight-108)return marker(p,label,'stop',style)
  // Keep a direction when the endpoint is behind or outside the camera.
  const cx=innerWidth/2,cy=innerHeight/2
  const dx=(x-cx)*(shown?1:-1),dy=(y-cy)*(shown?1:-1)
  const f=Math.min(Math.max(30,cx-78)/Math.abs(dx||.001),Math.max(24,cy-126)/Math.abs(dy||.001))
  if(Number.isFinite(f*dx+f*dy))marker([cx+f*dx,cy+f*dy,true],D('Off screen · ','画面外 ・ ')+label,'stop',style+' offView')
 }
 const project=a=>a.deck?cam.post(...a.deck):cam.ground(a.x,a.y,(a.z||.05)+(w.terrain.estimated&&a.id.startsWith('rover')?w.rovers[+a.id.slice(5)].z||0:0))
 const hopper=items.find(a=>a.id==='hopper')
 let inlet
 const place=a=>inlet&&u.dist<40&&!a.id.startsWith('rover')?besidePin(project(a),inlet):project(a)
 if(hopper&&Math.hypot(hopper.x-(u.subject?.x??0),hopper.y-(u.subject?.y??0))<u.dist*2){
  const corners=[[-1,-1],[1,-1],[1,1],[-1,1],[-1,-1]].map(([x,y])=>cam.post(-2.7+x*.4405,-1.54+y*.2545,1.245))
  if(corners.every(p=>p[2]))path.push(svg(corners,'rim'))
  inlet=project(hopper)
  // Vehicles pass by. Only what stands still moves the label.
  const others=items.filter(a=>!/^(hopper|rover|builder)/.test(a.id)&&(a.id!=='dock'||u.mode==='drive')).map(place).filter(p=>p[2])
  marker(inlet,hopper.name,'machine:hopper','inlet'+labelSide(inlet,hopper.name,others,u.mode==='drive',innerWidth<=1440||innerHeight<=680)+(u.pin?.id==='hopper'?' pointed':u.selected?.id==='hopper'?' chosen':''),hopper.name+' · '+hopper.state)
 }
 for(const a of items){
  if(a.id==='hopper')continue
  const rover=a.id.startsWith('rover')
  if(rover&&u.mode==='drive'&&(u.group||[i]).includes(+a.id.slice(5)))continue
  if(a.id==='dock'&&u.mode!=='drive'&&u.pin?.id!=='dock')continue
  const style=a.id==='sieve'?'screen':rover?'vehiclePin':u.pin?.id===a.id?'pointed':'spot'
  const pin=u.pin?.id===a.id?'pointed':a.id==='dock'?'dockPin':style
  marker(place(a),a.id==='sieve'||a.id==='dock'?a.name:a.name+' · '+a.state,'machine:'+a.id,pin+(u.selected?.id===a.id?' chosen':''),a.name+' · '+a.state)
 }
 if(r?.goal){
  const points=[r,...(r.path||[]),r.goal],target=cam.ground(r.goal.x,r.goal.y,.04)
  let segment=[]
  for(const p of points){
   const v=cam.ground(p.x,p.y,.04)
   if(v[2])segment.push(v)
   else{if(segment.length>1)path.push(svg(segment,'track'));segment=[]}
  }
  if(segment.length>1)path.push(svg(segment,'track'))
  targetPin(target,routeLength(r,points).toFixed(1)+' m · '+D('ETA ','約 ')+duration(arrival?.seconds??Infinity),'destination')
 }
 const sent=u.sent?.[i]?.dest
 if(sent)targetPin(cam.ground(sent.x,sent.y,.04),D('Sent · route pending','送信済み ・ 経路の受信待ち'),'destination prediction')
 const delay=delaySeconds(w)
 if(delay&&r&&u.follow){
  const p=projectedFix(r,delay)
  marker(cam.ground(p.x,p.y,.25),D('Predicted','予測')+' +'+delay.toFixed(1)+' s','details35','prediction')
 }
 if(u.pin&&!items.some(a=>a.id===u.pin.id))marker(cam.ground(u.pin.x,u.pin.y,.25),u.pin.name,'unpin','destination')
 return '<svg class="groundPath">'+path.join('')+'</svg>'+markers.join('')
}
