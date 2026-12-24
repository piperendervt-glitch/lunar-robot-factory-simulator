// Read-only surface instruments. The world passed here can be an old
// station packet. No hidden terrain samples or authoritative plant state.
import {fold} from './panel.mjs'
import {builderLabel} from './builder-berths.mjs'
import {icon,vehicleIcon} from './icons.mjs'
import {rule,scheduled,PLANT} from './power.mjs'
import {dock,docked,mobileWatts} from './realism.mjs'
import {vehicle,trackerWatts,capacity} from './rover.mjs'
import {packReadout,vehicleDetails} from './rover-readout.mjs'
import {pose} from './sim.mjs'
import {builderPoint} from './selection.mjs'
import {bladeContact} from './collector.mjs'
import {groundTemperature,MOON} from './physics.mjs'
import {available} from './reliability.mjs'
import {localDesk} from './residency.mjs'
import {flightTicks} from './radio.mjs'

const num=i=>String(i+1).padStart(2,'0')
const kg=x=>x.toFixed(1)+' kg'
const range=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
const coords=p=>'X '+p.x.toFixed(2)+' · Y '+p.y.toFixed(2)+' m'
export const delaySeconds=w=>localDesk(w)||!w.radio&&w.realism.preset==='intro'?0:flightTicks(MOON.distance)/30
export function routeLength(from,points){
 let length=0
 for(const point of points){length+=range(from,point);from=point}
 return length
}
export const projectedFix=(r,seconds)=>({x:r.x+r.v*seconds*Math.cos(r.a),y:r.y+r.v*seconds*Math.sin(r.a)})
export function roverState(w,r,i,D){
 if(r.stale)return D('Last known position','通信が途切れた地点')
 if(!available(w,'rover'+i))return D('Needs repair','故障・修理が必要')
 if(r.damage>=1)return D('Wrecked in a collision','衝突で走行不能')
 if(r.sliding)return D('Sliding downhill','斜面を滑っています')
 if(!scheduled(w,'rover'+i))return D('Power off','電源が切れています')
 if(r.jumpIn!=null)return D('Receiving charge from rover ','現地充電中 ・ 採掘ローバー ')+num(r.jumpIn)+D('',' から')
 if(r.jumpOut)return D('Charging another rover','救出先で給電中')
 if(r.kwh===0&&!docked(r))return D('Battery empty','電池切れ')
 if(r.retreat==='dock')return D('Heading to charger','充電ドックへ退避中')
 if(r.retreat==='sun')return D('Seeking sunlight','日なたへ退避中')
 if(r.retreat==='wait')return D('Waiting for charge','充電待ち')
 if(r.stalled)return D('Route blocked','経路を通れません')
 if(r.tipping)return D('Tilting tray','荷台を傾けています')
 if(r.aligning)return D('Aligning tray','荷台の向きを調整中')
 if(r.lowered&&r.lift<1)return D('Lowering bucket','バケットを下ろしています')
 if(!r.lowered&&r.lift)return D('Raising bucket','バケットを上げています')
 if(r.operation==='park'||r.operation==='approach')return D('Approaching hopper','ホッパーに接近中')
 if(r.grade)return D('Grading','整地中')
 if(r.cutDepth&&r.v>0)return D('Cutting','掘削中')
 if(r.operation==='cut'&&r.lift===1)return D('No soil cut · check blade and traction','砂を削れません ・ 刃と車輪を確認')
 if(r.goal||r.motor)return D('Driving','走行中')
 if(Math.abs(r.v)>(w.terrain.estimated ? .001 : 0))return D('Coasting','惰性走行中')
 if(r.service||r.loading||r.ramp||r.installing)return D('On assignment','作業中')
 return D('Parked','停車中')
}

// Points on the base are recorded in deck coordinates. The hatch and
// generator/battery cabinet labels follow roll, pitch and settlement.
export function instruments(w,D,bus){
 const body=pose(w),e=w.equipment,items=[]
 const add=(id,name,p,description,flow,circuit,nominal,waiting,status)=>{
  const line=bus.loads.find(l=>l.id===circuit),power=line?.kw*line?.fraction||0
  const state=status||(w.tip?D('Base overturned','基地が転倒'):w.health?.[circuit]?.failed?D('Needs repair','故障中'):
   line&&!line.enabled?rule(w,circuit).when==='off'?D('Switched off','電源が切れています'):D('Paused by schedule or inspection','給電時間外または点検中'):
   line?.kw&&!line.fraction?D('No power','電力不足'):power?D('Running','稼働中'):waiting)
  items.push({id,name,state,description,flow,circuit,power,nominal,deck:p,...body.point(...p)})
 }
 if(e.sieve){
  add('hopper',D('Hopper','ホッパー'),[-2.7,-1.54,1.245],D('The open grate catches soil falling from the tray.','荷台から落ちる砂を受ける、格子のついた投入口です。'),
   D('Rover → sieve','荷台 → ふるい')+' · '+kg(w.raw),null,0,w.raw?D('Holding soil','砂を貯めています'):D('Empty','空です'))
  add('sieve',D('Sieve','ふるい'),[-2.7,-1.55,.74],D('Separates dry soil into fine grains and coarse residue.','砂をふるって、焼き固める細かい粒と残りの粗い粒に分けます。'),
   D('Soil ','砂 ')+kg(w.raw)+D(' → feed ',' → 焼結材 ')+kg(w.feed)+D(' · residue ',' ・ 粗い粒 ')+kg(w.tailings),'sieve',PLANT.sieve,
   w.raw?D('Waiting for power','給電待ち'):D('No soil in hopper','ホッパーが空です'))
 }
 if(e.furnace)add('furnace',D('Sintering furnace','焼結炉'),[-2.7,0,1.65],D('Heats fine grains into parts ordered in Build.','建設で指定した部材を、砂の細かい粒を焼き固めて作ります。'),
  D('Sinter feed ','焼結材 ')+kg(w.feed)+D(' → parts',' → 部材'),'furnace',PLANT.print,D('No part being fired','焼き固める部材がありません'))
 for(let i=0;i<e.builder;i++)if(!w.lost.includes(i)){
  const p=builderPoint(w,i)
  const b=w.rovers.find(v=>v.lineBuilder===i)
  add('builder'+i,D('Builder ','結合ロボット ')+builderLabel(i),[p.x,p.y,p.z+.28],D('Carries and fastens parts. Contacts on the rail supply electricity while it travels.',
   '部材を運び、取り付けます。レールの接点から走行中も電気を受け取れます。'),
   D('Parts → base · orders ','部材 → 基地 ・ 担当件数 ')+w.jobs.filter(j=>j.who===i).length,'builder'+i,.3,D('Waiting for an assignment','作業の指示待ち'))
  if(b)Object.assign(items.at(-1),{deck:null,x:b.x,y:b.y,z:1.4})
 }
 const onboard=e.reactor&&!w.realism.remote
 add('generator',onboard?D('Onboard generator','船内発電機'):D('Service solar array','船内用太陽電池'),[-5.85,.74,1.6],
  onboard?D('The onboard reactor supplies electricity to the base.','船内の原子炉から基地へ電力を送ります。'):D('The service array converts sunlight to electricity.','船内用の太陽電池が日光を電力に変えます。'),
  (onboard?D('Fission','核分裂'):D('Sunlight','日光'))+D(' → base grid',' → 基地の電力網'),null,0,'',
  w.lunarOnly||(onboard?w.onboardOff:w.serviceIsolated)?D('Disconnected','切り離し中'):bus.serviceKW?D('Generating','発電中'):D('No output · check sunlight or damage','発電なし ・ 日照や損傷を確認'))
 if(bus.cap)add('battery',D('Base battery','基地の蓄電池'),[-4.67,-.85,1.48],D('Stores surplus generation and supplies shortfalls.','余った電力を蓄え、発電が足りないときに補います。'),
  D('Stored ','蓄電量 ')+w.store.toFixed(2)+' / '+bus.cap.toFixed(2)+' kWh',null,0,'',
  w.batteryIsolated?D('Disconnected','切り離し中'):bus.gen>bus.draw&&w.store<bus.cap?D('Charging','充電中'):bus.gen<bus.draw&&w.store?D('Discharging','放電中'):D('Standing by','待機中'))
 add('lander',D('First lander','初便の着陸船'),[-6.52,0,1.33],D('Houses the base systems and the first shipment.','基地の機器と地球から届いた資材を収めています。'),
  D('Earth cargo → base · parts ','地球の積荷 → 基地 ・ 予備品 ')+kg(w.spares),'base',PLANT.base,D('Waiting for power','給電待ち'))
 for(const [i,r] of w.rovers.entries()){
  const m=vehicle(r),light=bus.lights.rovers[i]
  items.push({id:'rover'+i,name:D('Mining rover ','採掘ローバー ')+num(i),state:roverState(w,r,i,D),x:r.x,y:r.y,z:1.22,a:r.a,circuit:'rover'+i,nominal:m.pmax/1000,
   description:m.width?D('The bucket cuts soil and a screw conveyor feeds the tray.','バケットで削った砂を、筒の中のねじで荷台に送ります。'):D('Cargo tray without a bucket.','荷台を備えた運搬用の機体です。バケットはありません。'),
   flow:D('Tray ','積載 ')+r.load.toFixed(1)+' / '+m.cap+' kg',power:(mobileWatts(r,i===w.camera,light.aux,light.standby)*light.supply+light.backup+trackerWatts(m,light.solar))/1000})
 }
 return items
}
export const machineId=o=>o?.kind==='equipment'?o.id:o?.kind==='builder'||o?.kind==='rover'?o.kind+o.id:o?.kind==='base'?'lander':null
// `jobs` are the buttons for whole jobs. With them the single controls move
// into a section of their own.
export function instrumentPanel(w,item,{button,D},bus,preview,jobs=''){
 const {id,name,description,state,circuit,flow,power,nominal}=item
 const rover=id.startsWith('rover'),i=rover?+id.slice(5):0,r=w.rovers[i]
 const row=(a,b)=>'<div class="spread wrap"><small>'+a+'</small><b>'+b+'</b></div>'
 const action=(k,t,off=false)=>button(k,t,'',off)
 let controls='',detail='',watts='',where=''
 if(circuit){
  const {rank,when}=rule(w,circuit)
  controls=button('supplySwitch:'+circuit,when==='off'?D('Turn on','電源を入れる'):D('Turn off','電源を切る'),when==='off'?'hot':'')+
   button('rank:'+circuit,D('Priority · ','給電優先度 ・ ')+[D('Low','低'),D('Normal','中'),D('High','高')][rank])
  watts=row(D('Current draw','消費電力'),power.toFixed(3)+' kW')+
   row(rover?D('Motor rating','駆動の定格'):D('Rated power','定格電力'),nominal.toFixed(2)+' kW')
  detail=button('schedule',D('Power schedule','給電時間を設定'))+(w.health?.[circuit]?button('asset:'+circuit,D('Inspect wear','摩耗を調べる')):'')
 }
 if(id==='battery'){
  const net=w.batteryIsolated?0:bus.gen-bus.draw*bus.grid
  watts=row(D('Net charging','充電電力'),(w.store>=bus.cap&&net>0?0:net).toFixed(2)+' kW')
  controls=button('isolate',w.batteryIsolated?D('Connect','接続する'):D('Disconnect','切り離す'))
  detail=button('power',D('See power forecast','電力の見通しを見る'))
 }
 if(id==='generator'){
  const onboard=w.equipment.reactor&&!w.realism.remote
  watts=row(D('This source','この電源の発電量'),bus.serviceKW.toFixed(2)+' kW')+row(D('Total base generation','基地の総発電'),bus.gen.toFixed(2)+' kW')
  controls=onboard?button('switchGenerator',w.onboardOff?D('Start generator','発電機を動かす'):D('Stop generator','発電機を止める')):button('serviceArray',w.serviceIsolated?D('Connect','接続する'):D('Disconnect','切り離す'))
  detail=button('power',D('Check power sources','電源の内訳を見る'))+(w.realism.remote?button('fission',D('Inspect reactor','原子炉を調べる')):'')
 }
 if(id==='hopper'){
  controls=D('Passive inlet · gravity only','重力で砂を受けます。電源は不要です。')
  detail=button('pinDock',D('Show unloading position','砂を降ろす位置を示す'))
 }
 if(id==='lander')detail+=button('earth',D('View cargo and supplies','積荷と補給便を見る'))+button('machine:generator',D('Inspect generator','発電機を見る'))+(bus.cap?button('machine:battery',D('Inspect battery','蓄電池を見る')):'')
 if(rover){
  const disabled=!!(r.operation||w.teaching?.run?.i===i||r.unloading||r.aligning)
  const a=vehicle(r),g=w.terrain.estimated||!a.width?null:bladeContact(w,r)
  const circuit=bus.loads.find(l=>l.id===id)
  watts='<p class="packLevel">'+packReadout(r,bus.lights.rovers[i],D)+'</p>'+
   (circuit?.kw*circuit?.fraction>0?row(D('Base power via dock','ドックで基地から給電'),(circuit.kw*circuit.fraction).toFixed(3)+' kW'):'')+watts
  where=row(D('Position','現在地'),coords(r))+row(D('Speed','速度'),r.v.toFixed(2)+' m/s')+
   row(D('Sun elevation','太陽高度'),(w.sun.el*180/Math.PI).toFixed(2)+'°')+
   row(D('Ground temperature','地表温度'),w.terrain.estimated?'—':Math.round(groundTemperature(w.sun,r.x,r.y,w))+' K')+
   row(D('Slip','車輪の滑り'),Math.round(100*Math.abs(r.slip||0))+' %')+row(D('Sinkage','沈み込み'),(1000*r.sink).toFixed(1)+' mm')+
   (a.width?row(D('Bucket lowered','バケットの下降量'),Math.round(100*(r.lift||0))+' %'):'')+
   (g?row(D('Hardness factor (assumed)','地層の硬さ（仮定）'),'× '+g.hardness.toFixed(2)):'')+
   row(D('Predicted capture','ホッパーに入る割合'),Math.round(preview.fraction*100)+' %')+
   row(D('Spilled','地面にこぼれた砂'),kg((r.spilled||0)+(r.overflowKg||0)))
  controls=vehicleDetails(w,i,{D,button},bus.lights.rovers[i])+'<div class="pilotTools">'+action('tool:'+(r.lowered?'up':'down'),r.lowered?D('Raise bucket','バケットを上げる'):D('Lower bucket','バケットを下ろす'),disabled||!a.width)+
   action('tool:align',D('Align tray','向きを合わせる'),disabled)+action('tool:dump',D('Tilt here','ここで荷台を傾ける'),disabled||!r.load)+
   action('pointForm',D('Enter coordinates','座標で移動する'))+action('grade',D('Grade ground','整地する'),!a.width)+
   action('teachMenu',D('Record or repeat','お手本を記録・くり返す'))+action('track01',D('Follow rover','追尾する'))+'</div>'+controls
 }
 const device=id==='hopper'?'cargo:sieve':id==='lander'?'route:base':
  id==='generator'?(w.equipment.reactor&&!w.realism.remote?'kit:reactor':'cargo:solar'):'cargo:'+id
 const picture=rover?vehicleIcon(w,'rover',i,name):id.startsWith('builder')?
  vehicleIcon(w,'builder',+id.slice(7),name):icon(device,name)
 const head='<div class="spread"><h2>'+picture+name+'</h2>'+button('deselect','×','',false,D('Close','閉じる'))+'</div><p>'+description+'</p><h3>'+state+'</h3><p>'+flow+'</p>'
 if(jobs)return head+watts+jobs+fold('hands',D('Detailed controls','詳細操作'),'<div class="flex wrap">'+controls+'</div>'+where+detail)
 return head+watts+
  '<div class="flex wrap">'+controls+'</div>'+where+'<details><summary>'+(rover?D('Power & maintenance','給電と保守'):D('Details','詳細'))+'</summary>'+detail+'</details>'
}
export function cockpit(w,i,eta,{D,key,button,duration},pending){
 const r=w.rovers[i],cut=r.operation==='cut',run=w.teaching?.run?.i===i
 const active=run||r.grade||r.goal||r.aligning||r.operation&&!cut||pending
 const delay=delaySeconds(w),path=r.goal?[...(r.path||[]),r.goal]:[]
 const arrival=eta.find(a=>a.kind==='travel'&&a.who===i)
 const goal=r.goal?routeLength(r,path).toFixed(1)+' m · '+D('ETA ','到着まで約 ')+duration(arrival?.seconds??Infinity):''
 const status=run&&!r.retreat?D('Repeating','くり返し中'):(w.teaching?.recording?.i??0)===i&&w.teaching?.recording?D('Recording','お手本を記録中'):roverState(w,r,i,D)
 const a=vehicle(r),kwh=r.kwh??capacity(r)
 const power='<span'+(kwh<=.2*capacity(r)?' class="red"':'')+'>'+D('Battery ','電池 ')+Math.round(100*kwh/capacity(r))+'% · '+kwh.toFixed(2)+' kWh</span>'
 const hint=pending?D('Waiting for confirmation','受信確認待ち')+(pending.dest?' · '+coords(pending.dest):''):r.load&&!r.unloading&&!r.operation&&range(r,dock)<=1.12?D('Unload here','ここで砂を降ろせます'):goal
 const line=delay?D('Delay ','片道 ')+delay.toFixed(1)+' s · '+D('Predicted ','予測 ')+coords(projectedFix(r,delay)):D('Left · Move menu / Right · Dig','左で移動メニュー・右で掘る')
 const title=D('Mining rover ','採掘ローバー ')+num(i)
 return '<div class="pilotRead"><b>'+title+'　'+status+'</b><span>'+D('Tray ','積載 ')+r.load.toFixed(1)+' / '+a.cap+' kg · '+power+'</span><small>'+(hint||line)+'</small></div>'+
  (active?button('stop',D('Cancel','取り消す'),'main'):button('collect',a.width?(cut?D('Finish cut','掘るのをやめる'):D('Dig forward','前へ掘る'))+'　'+key('collect'):D('No bucket','バケットなし'),'hot',!!r.unloading||r.load>=a.cap||!a.width))+
  button('unload',D('Unload at hopper','砂を降ろす')+'　'+key('unload'),'main',!!(active||!r.load||r.unloading||!w.equipment.sieve))+
  button('details35',D('Details','詳細'))
}

