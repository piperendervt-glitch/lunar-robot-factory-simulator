import {dock,PACK} from './realism.mjs'
import {switchPower} from './energy-ui.mjs'
import {PLANT,ROVER,rule,frameMass} from './power.mjs'

export const startPoint={x:-1,y:-5},endPoint={x:-1,y:-7}
export const lessons=17
export const newLesson=()=>({step:0})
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
  digging||cargo||accepted,ready||cargo||accepted,cargo||accepted,parked&&distance(dock)<.3||accepted,
  parked&&!r.aligning&&preview?.fraction>.999||accepted,accepted,!off,
  w.feed>=feed-1e-6||w.jobs.length||w.cells.length>1,
  u.mode==='build',lesson.face,lesson.placed||w.cells.length>1,lesson.power,lesson.warp]
 let step=retry&&lesson.step>=6&&!r.load&&!r.tipping?3:lesson.step
 while(facts[step])step++
 if(step>=lessons)return {step}
 const drive=step>=3&&step<=9&&u.mode!=='drive'
 const moving=!parked||r.aligning||r.tipping
 const tasks=[
  ['Drag the terrain to orbit','地面をドラッグして見回す','Find the vehicle beside the open bay.','開いた格納庫の前にいる車を探します。'],
  ['Select the marked collector 01','印のついた「回収車 01」を選択','Check its load before driving.','走る前に車の積載と給電を確認します。'],
  ['Choose Drive 01 or press '+key('m:drive'),'「運転」または '+key('m:drive')+' で 01 を操作','The controls now steer this vehicle.','地面を指してこの車に行き先を伝えます。'],
  ['Select A on the ground','地面の A を選び、停車を待つ','Leave room for a straight cut.','直進して掘るための助走路をとります。'],
  ['Lower the tool','「具を下ろす」を押す','Soil only enters when the tool bites.','掘削具を砂に当ててすくう準備をします。'],
  ['Drive through B · load ≥ '+rock+' kg','B へ前進し、砂を '+rock+' kg 以上積む','Half the soil becomes feed. Watch the load.','砂の半分が材料になります。積載を確認。'],
  ['Stop and lift the tool','停車して「具を上げる」','Clear the soil to carry your load.','運搬中に地面を削らないようにします。'],
  ['Select H at the hopper','投入口の H を指して運ぶ','Stop with the bin next to the hopper.','荷台を投入口の手前に寄せます。'],
  ['Align the bin at H','H で停車し「向きを合わせる」','Check predicted capture to avoid spills.','こぼさないよう受入予測を確認します。'],
  ['Tip the bin over the hopper','受入予測を見て「荷を空ける」','Gravity takes the grains into the hopper.','月の重力で荷台から真下へ落とします。'],
  ['Switch the sieve on','「ふるいを起動」を押す','Sort the fine grains for sintering.','ふるいで細かい粒を分けて焼結に使います。'],
  ['Use 1,000× until feed reaches '+feed+' kg','上の 1,000× で焼結材を '+feed+' kg ためる','A 1 m frame needs this much feed.','高さ 1 m の部材を１本作れる量です。'],
  ['Open Build','「建設」を開く','Sinter a frame to extend the powered rail.','砂を焼き固めて給電レールを延ばします。'],
  ['Pick a face such as +X in Build','建設で接合面を選ぶ（例 +X）','Check the outline and the predicted tilt.','輪郭で位置と向き、予測で傾きを確認。'],
  ['Confirm position, then assign a builder','「位置を確定」→ 結合機を指定','The kiln fires, then the builder carries it.','炉で焼結し、指定した結合機が運びます。'],
  ['Open Power ⚡','上の電力計を押して「電力」を開く','Check how much power the kiln draws.','炉の消費と蓄電の見通しを確認します。'],
  ['Close Power and choose 1,000×','電力を閉じ、上の 1,000× を選ぶ','Speed up while the frame is fired.','焼結を待つ間に時間を進めます。']
 ]
 let task=tasks[step]
 if(drive)task=tasks[2]
 else if(step===5&&!r.lowered&&r.lift===0)task=tasks[4]
 else if(step>=7&&step<=9&&!r.load&&!r.tipping&&!accepted)task=tasks[3]
 else if(step===5&&parked&&distance(endPoint)<.35&&!ready)task=['Pick fresh ground ahead','少し先の地面を選んで前進','The cut was short. Check the load.','砂が足りません。積載量を確認します。']
 else if(step===11&&off)task=tasks[10]
 else if(step>=13&&step<=14&&u.mode!=='build')task=tasks[12]
 else if(step>=3&&step<=9&&moving)task=[r.tipping?'Watch the falling grains':r.aligning?'Watch the heading':'Wait for the vehicle to stop',r.tipping?'落ちる砂を確認':r.aligning?'旋回中・向きを確認':'走行中・停車を待つ',task[2],task[3]]
 return {step,action:D(task[0],task[1]),why:D(task[2],task[3])}
}
export function drivePanel(w,r,p,{D,button,key}){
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
 return '<div class="machineRead"><b>'+D('Collector 01','回収車 01')+'　'+link+' · '+power+(status?' · '+status:'')+'</b><span>'+D('Load ','積載 ')+r.load.toFixed(1)+' / '+ROVER.cap+' kg · '+D('Tool ','掘削具 ')+Math.round(100*(r.lift||0))+'%</span>'+
 '<span>'+D('Hopper error ','投入口のずれ ')+Math.hypot(p.dx,p.dy).toFixed(2)+' m · '+D('Capture ','受入予測 ')+pct+'%</span>'+
 (r.spilled?'<span>'+D('Spilled ','こぼれ ')+r.spilled.toFixed(2)+' kg</span>':'')+'</div><div class="implements">'+
 button('tool:'+(r.lowered?'up':'down'),r.lowered?D('Lift tool','具を上げる'):D('Lower tool','具を下ろす'),'main',busy)+
 button('tool:align',D('Align bin','向きを合わせる'),'',busy||moving||!!r.lowered)+
 button('tool:dump',D('Tip bin','荷を空ける'),pct<100?'caution':'hot',busy||moving||!!r.lowered||!r.load)+
 (run?button('stop',D('Stop replay','再生停止'),'hot'):moving||r.grade||r.aligning?button('stop',D('Stop','停止'),'hot'):button('grade',D('Grade','整地')))+
 button('teachMenu',D('Teach','教示'))+button('track01',D('Follow','追尾視点'))+
 button('pointForm',D('Waypoint','目標点を入力'),'',!!run)+
 (off&&w.raw?button('sieveOn',D('Start sieve','ふるいを起動')+switchPower(w,'sieve',D),'hot'):button('point:H',D('H · Hopper','H 投入口へ'),'',!!run))+
 '</div>'
}
