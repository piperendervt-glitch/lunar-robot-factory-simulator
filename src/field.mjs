import {dock,PACK} from './realism.mjs'
import {switchPower} from './energy-ui.mjs'
import {PLANT,ROVER,rule,frameMass} from './power.mjs'
import {logisticsOpen} from './teaching.mjs'

export const startPoint={x:-1,y:-5},endPoint={x:-1,y:-7}
export const lessons=17
export const newLesson=()=>({step:0})
export const fieldPoints=lesson=>lesson&&lesson.step<lessons?{A:startPoint,B:endPoint,H:dock}:{H:dock}
export const waypointNote=D=>D('Drive there and stop. No automatic unloading.','目標点まで走って停止。荷は空けません。')
// A valid placement can use the face that was already selected. Previewing
// it and assigning the builder are still separate player decisions.
export function lessonAction(lesson,cmd,value,u){
 if(!lesson)return
 if(lesson.step===13&&(['rotate','d','anchor','advise','prev','next'].includes(cmd)||
    cmd==='place'&&u.mode==='build'&&!u.k))lesson.face=true
 if(cmd==='builderStart'&&lesson.step===14&&!u.k)lesson.placed=true
 if(cmd==='power'&&lesson.step===15)lesson.power=true
 if(cmd==='speed'&&lesson.step===16&&+value>1)lesson.warp=true
}
export function fieldLaunch(w){
 w.fieldControl=true
 for(const r of w.rovers.slice(1))r.standby=true
 if(w.equipment.sieve)w.policy.sieve={rank:1,when:'off'}
 return w
}
export function instruction(w,u,lesson,{D,key},preview){
 const r=w.rovers[0]
 if(!lesson||!r||lesson.step>=lessons)return
 const feed=frameMass(1),rock=feed/PLANT.yield
 const distance=p=>Math.hypot(r.x-p.x,r.y-p.y)
 const off=rule(w,'sieve').when==='off'
 const parked=!r.goal&&Math.abs(r.v)<.04
 const digging=r.lift>.99
 const ready=r.load>=rock-.001
 const cargo=r.load>0&&!r.lowered&&r.lift<.01
 const short=w.raw<=0&&w.feed<feed-1e-6&&!w.jobs.length&&w.cells.length===1
 const retry=lesson.step<=11&&short&&(w.delivered>0||lesson.step>=6&&!r.load&&!r.tipping)
 const accepted=w.delivered>0&&!r.tipping&&!retry
 // Each check observes the same machine and store values as the instruments.
 // On a review, honour work that is already complete.
 const facts=[lesson.orbit,lesson.selected,u.mode==='drive',parked&&distance(startPoint)<.35||r.lowered||cargo||accepted,
  digging||cargo||accepted,ready&&parked||cargo||accepted,cargo||accepted,parked&&distance(dock)<.3||accepted,
  parked&&!r.aligning&&preview?.fraction>.999||accepted,accepted,!off,
  w.feed>=feed-1e-6||w.jobs.length||w.cells.length>1,
  u.mode==='build',lesson.face,lesson.placed||w.cells.length>1,lesson.power,logisticsOpen(w)]
 let step=retry&&lesson.step>=6&&!r.load&&!r.tipping?3:lesson.step
 while(facts[step])step++
 if(step>=lessons)return {step}
 const drive=step>=3&&step<=9&&u.mode!=='drive'
 const moving=!parked||r.aligning||r.tipping
 const tasks=[
  ['Drag the ground to look around','地面をドラッグして見回す','Find the vehicle beside the open bay.','開いた格納庫の前にいる車を探します。'],
  ['Click the Collector 01 label','「回収車 01」の印をクリック','Check its load and power before driving.','走る前に車の積載と給電を確認します。'],
  ['Choose Drive 01 or press '+key('m:drive'),'「01 を運転」または '+key('m:drive')+' で操作','You will give this vehicle a destination.','地面を指してこの車に行き先を伝えます。'],
  ['Click A on the ground or in Drive','地面か運転盤の A を押し、停車を待つ','Start a straight cut here.','ここからまっすぐ掘り始めます。'],
  ['Press Lower tool','「具を下ろす」を押す','The tool must touch the soil before cutting.','掘削具を砂に当ててすくう準備をします。'],
  ['Click B to collect at least '+rock+' kg','B をクリックし、砂を '+rock+' kg 以上積む','Half the dry soil becomes feed. Watch the load.','乾いた砂の半分が材料になります。積載を確認。'],
  ['Once stopped, press Lift tool','停車して「具を上げる」','Keep the tool clear during transport.','運搬中に地面を削らないようにします。'],
  ['Click H to drive to the hopper','H をクリックして投入口へ運ぶ','The vehicle stops there with its load.','投入口の手前で荷を積んだまま止まります。'],
  ['Once stopped at H, press Align bin','H で停車し「向きを合わせる」','Check predicted capture to avoid spills.','こぼさないよう受入予測を確認します。'],
  ['Check Capture, then press Tip bin','受入予測を見て「荷を空ける」','Gravity takes the grains into the hopper.','月の重力で砂が投入口へ落ちます。'],
  ['Check power, then press Start sieve','電力を確認し「ふるいを起動」を押す','Sort the fine grains for sintering.','ふるいで細かい粒を分けて焼結に使います。'],
  ['Use 1,000× until feed reaches '+feed+' kg','上の 1,000× で焼結材を '+feed+' kg ためる','A 1 m frame needs this much feed.','高さ 1 m の部材を１本作れる量です。'],
  ['Open Build','「建設」を開く','Sinter a frame to extend the powered rail.','砂を焼き固めて給電レールを延ばします。'],
  ['Click a face such as +X in Build','建設で接合面をクリック（例 +X）','Check the outline, cost, power and tilt.','輪郭で位置と向き、予測で材料・電力・傾きを確認。'],
  ['Confirm position, then assign a builder','「位置を確定」→ 結合機を指定','The kiln fires, then the builder carries it.','炉で焼結し、指定した結合機が運びます。'],
  ['Click Base power at the top','上の「基地の電力」を押す','Check furnace consumption and the battery outlook.','炉の消費と蓄電の見通しを確認します。'],
  ['Close Power and choose 1,000×','電力を閉じ、上の 1,000× を選ぶ','Wait for sintering, delivery and the final joint.','焼結、運搬、結合が終わるまで待ちます。']
 ]
 const hints=[
  ['Hold the left mouse button on bare ground, move sideways and release. A one-finger drag also works.','何もない地面で左ボタンを押し、横に動かして離します。指なら 1 本でなぞります。'],
  ['Click the vehicle or its yellow label. If it is out of view, press '+key('m:base')+' to centre the base.','車体か黄色の印を押します。見失ったら '+key('m:base')+' で基地に戻れます。'],
  ['Look for Drive 01 in the vehicle panel. Drive in the bottom bar also works.','車の情報欄に「01 を運転」があります。画面下の「運転」でも進めます。'],
  ['If A is off screen, choose Waypoint → A. Wait for Stopped.','A が画面外なら、下の「目標点を入力」→「A」。表示が「停止中」になるまで待ちます。'],
  ['Choose Lower tool below or press '+key('collect')+' once. Wait for Tool 100%.','画面下の「具を下ろす」か '+key('collect')+' を 1 回。掘削具の表示が 100% になるまで待ちます。'],
  ['Choose Waypoint → B with the tool down. For a long cut, speed up at the top.','具を下ろしたまま「目標点を入力」→「B」。時間がかかるときは上の倍率を上げられます。'],
  ['Wait for Stopped or press Stop, then Lift tool ('+key('collect')+'). Watch for 0%.','「停止中」を待つか「停止」を押し、「具を上げる」（'+key('collect')+'）。掘削具が 0% になるのを確認。'],
  ['Choose Waypoint → H with the tool raised. Wait for the vehicle to stop before turning.','具を上げたまま「目標点を入力」→「H」。向きを変えるのは停車後です。'],
  ['Align bin turns in place. If Capture stays below 100%, drive to H again, then align.','「向きを合わせる」はその場で旋回します。受入予測が 100% に届かなければ H へ移動し直してから旋回します。'],
  ['At 100% capture, choose Tip bin below. Wait for the tray to come back down.','受入予測が 100% なら下の「荷を空ける」を押し、荷台が下りるまで待ちます。'],
  ['Choose Drive below to find Start sieve. Its second line shows the change in power demand.','画面下の「運転」を開きます。「ふるいを起動」の下段が必要な電力の変化です。'],
  ['Watch Feed in Base stores. If speed returns to 1×, click 1,000× again.','上の「基地の倉庫」で焼結材を確認。倍率が 1× に戻ったら 1,000× をもう一度押します。'],
  ['Click Build in the bottom bar or press '+key('m:build')+'. The first frame can attach to the starter.','画面下の「建設」を押すか '+key('m:build')+' キー。最初の部材は初期セルにつなげます。'],
  ['Select +X beside the height controls. '+key('rotate')+' rotates the face. Suggest shows an available location.','高さ欄の近くにある「+X」を押します。'+key('rotate')+' で面を回転。「候補」で空き位置を探せます。'],
  ['Press Confirm position below ('+key('place')+'), then choose an available Assign builder button in the window.','画面下の「位置を確定」（'+key('place')+'）を押し、開いた窓で空いている「結合機に指示して開始」を選びます。'],
  ['Click the kWh reading at the top or press '+key('power')+'. Compare Generation with Consumption and find Sintering furnace.','上の kWh 表示を押すか '+key('power')+' キー。「発電」と「消費」を比べ、「焼結炉」を探します。'],
  ['Close the window with Esc. If speed returns to 1× after firing, select 1,000× again and watch the builder.','窓は Esc で閉じます。焼結後に 1× に戻ったら、もう一度 1,000× を選んで結合機の作業を見守ります。']
 ]
 let task=tasks[step]
 let hint
 if(drive)task=tasks[2]
 else if(step===5&&!r.lowered&&r.lift===0)task=tasks[4]
 else if(step>=7&&step<=9&&!r.load&&!r.tipping&&!accepted)task=tasks[3]
 else if(step===5&&parked&&distance(endPoint)<.35&&!ready){
  task=['Pick fresh ground ahead','少し先の地面を選んで前進','The cut was short. Check the load.','砂が足りません。積載量を確認します。']
  hint=D('Left-click fresh ground ahead or hold '+key('up')+' to move forward.','前方の掘っていない地面を左クリックするか、'+key('up')+' を押し続けて前進します。')
 }
 else if(step===11&&off)task=tasks[10]
 else if(step>=13&&step<=14&&u.mode!=='build')task=tasks[12]
 else if(step===5&&ready&&!parked){
  task=['Wait at B or press Stop now','B での停車を待つか「停止」を押す','You have enough soil. Stop before lifting the tool.','必要な量を積みました。停車してから具を上げます。']
  hint=D('Press Stop in Drive to end this cut here. Wait for Stopped, then press Lift tool.','ここで掘り終えるには運転盤の「停止」を押します。「停止中」になったら「具を上げる」を押します。')
 }
 else if(step>=3&&step<=9&&moving){
  task=[r.tipping?'Watch the falling grains':r.aligning?'Watch the heading':'Wait for the vehicle to stop',r.tipping?'落ちる砂を確認':r.aligning?'旋回中・向きを確認':'走行中・停車を待つ',task[2],task[3]]
  hint=D('Watch movement and load in Drive. If time is paused, choose 1×, or 100× to speed up.','運転盤の状態と積載を確認。時間が止まっていたら上の 1×、早送りなら 100× を押します。')
 }
 else if(step===16&&lesson.warp){
  task=['Wait for the first lunar frame to lock','最初の月産セルの結合を待つ',task[2],task[3]]
  if(!w.jobs.length)hint=D('Check notices. For a lunar frame, choose Build and use only locally sieved feed.','「知らせ」を確認します。月産セルには「建設」で月の砂から作った焼結材だけを使います。')
 }
 const prompt=tasks.indexOf(task)
 return {step,action:D(task[0],task[1]),why:D(task[2],task[3]),hint:hint||D(...hints[prompt<0?step:prompt])}
}
export function drivePanel(w,r,p,{D,button},lesson){
 const off=rule(w,'sieve').when==='off'
 const pending=[...(w.uplink||[]),...(w.radio?.queue||[])].find(a=>['tool','target','stop','teach'].includes(a.cmd))
 const teaching=w.teaching,run=teaching?.run?.i===0?teaching.run:null
 const status=run?D('Replay ','再生中 ')+run.pc+'/'+teaching.tape.length:teaching?.recording?D('Recording','記録中'):''
 const pct=Math.round(100*p.fraction)
 const busy=!!(r.tipping||r.aligning||pending||run)
 const moving=!!r.goal||Math.abs(r.v)>.04
 const what=r.tipping?D('Tipping','排出中'):r.aligning?D('Turning','旋回中'):moving?D('Moving','走行中'):D('Stopped','停止中')
 const power=w.realism.battery?((r.kwh??PACK).toFixed(2)+' kWh'):D('base supply','基地給電')
 const link=pending?D('Command in transit','指令送信中')+(pending.due?' · '+Math.max(0,pending.due/30-w.t).toFixed(1)+' s':''):what
 // The matching ground marker may be behind an instrument on a phone.
 const point=lesson?.step===3?'A':lesson?.step===5?'B':'H'
 const destination=point==='H'?D('H · Stop at hopper','H 投入口前で停止'):point+D(' · Drive and stop',' へ移動して停止')
 return '<div class="machineRead"><b>'+D('Collector 01','回収車 01')+'　'+link+' · '+power+(status?' · '+status:'')+'</b><span>'+D('Load ','積載 ')+r.load.toFixed(1)+' / '+ROVER.cap+' kg · '+D('Tool ','掘削具 ')+Math.round(100*(r.lift||0))+'%</span>'+
 '<span>'+D('Hopper error ','投入口のずれ ')+Math.hypot(p.dx,p.dy).toFixed(2)+' m · '+D('Capture ','受入予測 ')+pct+'%</span>'+
 (r.spilled?'<span>'+D('Spilled ','こぼれ ')+r.spilled.toFixed(2)+' kg</span>':'')+
 '<span class="pointNote">'+D('Left-click ground to drive. Right-click to inspect.','地面を左クリックで走行、右クリックで確認。')+'<br>'+waypointNote(D)+'</span></div><div class="implements">'+
 button('tool:'+(r.lowered?'up':'down'),r.lowered?D('Lift tool','具を上げる'):D('Lower tool','具を下ろす'),'main',busy)+
 button('tool:align',D('Align bin','向きを合わせる'),'',busy||moving||!!r.lowered)+
 button('tool:dump',D('Tip bin','荷を空ける'),pct<100?'caution':'hot',busy||moving||!!r.lowered||!r.load)+
 (run?button('stop',D('Stop replay','再生停止'),'hot'):moving||r.grade||r.aligning?button('stop',D('Stop','停止'),'hot'):button('grade',D('Grade','整地')))+
 button('teachMenu',D('Teach','教示'))+button('track01',D('Follow','追尾視点'))+
 button('pointForm',D('Waypoint','目標点を入力'),'',!!run)+
 (off&&w.raw&&point==='H'?button('sieveOn',D('Start sieve','ふるいを起動')+switchPower(w,'sieve',D),'hot'):button('point:'+point,destination,'waypointButton',!!run,point+' · '+waypointNote(D)))+
 '</div>'
}
