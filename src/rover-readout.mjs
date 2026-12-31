// Instruments use the same report as the rest of the console. Never trace a
// route on undisclosed ground or charge a battery as a side effect of a preview.
import {roverModel,capacity,parkedHours,sleepHeat,SETPOINT,RECEIVER} from './rover.mjs'
import {docked} from './realism.mjs'
import {tripEstimate,rates} from './sim.mjs'
import {mapTrip} from './mapping-trip.mjs'
import {surveyWarning} from './route-report.mjs'
import {maintenanceQuote,actors} from './maintenance.mjs'
import {incidentLabel} from './station-panel.mjs'

const two=i=>String(i+1).padStart(2,'0')
const number=n=>Number(n.toFixed(2))
export function packReadout(r,light,D){
 const pack=capacity(r),stored=r.kwh??pack
 const level=Math.round(100*stored/pack)
 const label=D('Battery ','電池 ')+level+'%　'+number(stored)+' / '+pack+' kWh'
 return (stored<=.2*pack?'<strong class="red">'+label+'</strong>':label)+
  '　'+D('Solar ','発電 ')+Math.round(light.solar||0)+' W'
}

export const durationLabel=(hours,D)=>Number.isFinite(hours)?
 D('About ','約 ')+Number(hours.toFixed(1))+D(' h',' 時間'):D('No drain','減りません')
export function vehicleDetails(w,i,{D,button},light=rates(w).lights.rovers[i]){
 const r=w.rovers[i],a=roverModel(r.spec)
 const size={small:D('Small','小型'),medium:D('Medium','中型'),large:D('Large','大型')}[a.size]
 const mount={side:D('Side panels','側面'),top:D('Upward','上向き'),track:D('Tracking mast','追尾マスト')}[a.mount]
 const panels=mount?mount+' '+a.area+' m² × '+a.panels:D('No solar panels','太陽電池なし')
 const retreat=D('At 20% while asleep, repeating or hauling, the rover tries the dock',
  '休眠中やお手本のくり返し・自動運搬中は、残り 20% でドックを目指します')+
  (a.panels?D(', then looks for sunlight.','。行けないときは日なたを探します。'):D('.','。'))
 const external=docked(r)&&light.supply===1
 const hours=external?Infinity:parkedHours(a,r.kwh,light.surface,light.solar,light.cover)
 const thermal=r.stale||w.terrain.estimated&&r.surface==null?'':
  '<br>'+D('Inside ','機内 ')+number(r.inside??SETPOINT)+' K · '+D('Heater ','保温 ')+number(light.heat)+' W'+
  '<br>'+D('Parked here with lights and camera off · ','現在地で照明とカメラを切って休眠すると、電池は ')+
  (external?D('No drain while the dock supplies power','ドックから給電中は減りません'):
   hours===0?D('Battery empty','空です'):durationLabel(hours,D)+(Number.isFinite(hours)?D(' to empty','で尽きます'):''))+
  '<br>'+D('At current sunlight and ground temperature. Receiver ','今の日照と地表温度が続く場合。待機 ')+RECEIVER+
  ' W · '+D('Heat at 293 K ','293 K の保温 ')+number(sleepHeat(a,light.surface,SETPOINT,light.cover))+' W'
 const damage=(r.damage?(r.damage>=1?D('Wrecked in a collision · cannot drive','衝突で走行不能'):D('Chassis damage ','車体の損傷 ')+Math.round(100*r.damage)+'%'+D(' · slower',' ・ 動きが遅くなる'))+(r.coldPack||r.coldBoard?' ・ ':''):'')+(r.coldPack?D('Cold damage · usable capacity halved','低温で電池の容量が半減'):'')+
  (r.coldBoard?D(' · Controller failed',' ・ 制御基板が故障'):'')
 const tools=[a.relay?D('Relay antenna','中継アンテナ'):D('Basic antenna','通常アンテナ'),
  a.camera&&D('Camera','カメラ'),a.lamps&&D('Lights','照明'),a.heater&&D('Heater','保温'),a.arm&&D('Arm','ロボット腕')]
 const mass=r.machine?.mass??a.mass
 return '<div class="roverKit"><small>'+[size+' '+number(mass)+' kg',D('Tray ','荷台 ')+a.cap+' kg',
  a.width?D('Bucket ','バケット ')+Math.round(100*a.width)+' cm':D('No bucket','バケットなし')].join(' · ')+
  '<br>'+panels+' · '+D('Motor ','駆動 ')+a.pmax+' W<br>'+tools.filter(Boolean).join(' · ')+thermal+
  (damage?'<br><strong class="red">'+damage+'</strong>':'')+'</small></div>'+
  '<div class="roverReserve">'+button('autoCharge:'+i,r.autoCharge===false?
   D('Auto recharge trips · Off','自動退避 ・ 切'):D('Auto recharge trips · On','自動退避 ・ 入'),r.autoCharge===false?'':'sel')+
  '<small>'+(r.autoCharge===false?D('Off. The rover will not leave its task to recharge.','切っている間は充電のための移動をしません。'):retreat)+'</small></div>'+
  rescueOptions(w,i,D,button)
}

function rescueOptions(w,i,D,button){
 const r=w.rovers[i]
 if(r.kwh>.2*capacity(r)&&!r.coldPack&&!r.coldBoard&&!r.damage||r.stale)return ''
 const target='rover'+i
 const active=[w.maintenance?.active,...(w.maintenance?.queue||[])].find(j=>j?.target===target&&['jump','tow','refit','mend'].includes(j.action))
 const name=id=>id.startsWith('builder')?D('Builder ','組立ロボット ')+two(+id.slice(7)):two(+id.slice(5))
 if(active)return '<b>'+name(active.actor)+' → '+two(i)+' · '+incidentLabel(active.action,D)+'</b>'
 let actions=''
 for(const actor of actors(w))if(actor!==target){
  const fixed=actor.startsWith('builder'),j=fixed?actor:+actor.slice(5)
  const jobs=[]
  if(!fixed&&r.kwh<=.2*capacity(r))jobs.push('jump')
  if(!fixed&&(!r.kwh||r.coldBoard||r.damage>=1))jobs.push('tow')
  if(r.coldPack||r.coldBoard)jobs.push('refit')
  if(r.damage)jobs.push('mend')
  for(const action of jobs){
   const {err,spares}=maintenanceQuote(w,{action,actor,target})
   if(fixed&&err==='range')continue
   const label=action==='refit'?name(actor)+D(' · Replace damaged parts',' で低温故障の部品を交換')+' · '+spares+' kg':
    action==='mend'?name(actor)+D(' · Repair the chassis',' で車体を修理')+' · '+spares+' kg':
    action==='jump'?D('Send ','')+two(j)+D(' to charge',' を現地充電に送る'):
    D('Tow with ','')+two(j)+D('',' で牽引する')
   actions+=button('rescue:'+i+':'+j+':'+action,label+(err?' · '+(incidentLabel(err,D)||err):''),'',!!err)
  }
 }
 return '<div class="roverRescue"><b>'+D('Recovery','救出')+'</b><small>'+
  (r.damage?D('Chassis repair uses spare parts from the store.','車体の修理には、倉庫の交換部品を使います。')+' ':'')+
  D('On-site charging draws from the battery of a second rover with an arm.',
   '現地充電には、腕のある別のローバーの電池を使います。')+'</small>'+actions+'</div>'
}

export function tripNote(w,i,p,D,render=tripEstimate){
 const r=w.rovers[i]
 if(!p||!r||![p.x,p.y].every(Number.isFinite))return ''
 if(w.terrain.estimated||r.stale)return D('No estimate · route conditions not received','経路の地形・日照を未受信のため見積もれません')
 const e=render(w,r,p)
 const warning=surveyWarning(e?.unknown??0,D)
 const prefix=warning?warning+'\n':''
 if(!e||!Number.isFinite(e.out)){
  const line=D('Straight line ','直線 ')+number(Math.hypot(p.x-r.x,p.y-r.y))+' m\n'
  return prefix+line+(e?D('Insufficient traction on the outbound slope','往路の坂を登る駆動力が足りません'):D('No route found for this estimate','見積もりに使える経路がありません'))
 }
 if(!Number.isFinite(e.back))return prefix+D('One way ','片道 ')+number(e.distance)+' m · '+number(e.outSeconds)+' s · '+number(e.out)+' Wh\n'+
  D('Insufficient traction on the return slope with a full load','満載では復路の坂を登る駆動力が足りません')
 const status=e.stranded?D('Insufficient charge even one way','片道分にも足りません'):
  e.short?D('Only enough charge for one way','片道分しかありません'):D('Enough for a round trip','往復できます')
 return prefix+D('Rover ','採掘ローバー ')+two(i)+D(' estimate · ',' の予測 ・ ')+status+'\n'+
  D('Outbound ','往路 ')+number(e.out)+' Wh · '+D('Return ','復路 ')+number(e.back)+' Wh · '+
  D('Available ','残り ')+number(r.kwh*1000)+' Wh\n'+
  D('One way ','片道 ')+number(e.distance)+' m · '+number(e.outSeconds??e.seconds)+' s · '+D('Total ascent ','往復の上り ')+number(e.climb)+' m · '+
  D('Sunlight ','日照 ')+Math.round(e.sun*100)+'%\n'+
  (e.stranded||e.stay==null?'':(e.psr?D('In permanent shadow with lights off · ','永久影の中で休眠すると、電池は '):
   D('At destination with lights off and no dock power · ','目的地で給電を受けずに休眠すると、電池は '))+durationLabel(e.stay,D)+
   (Number.isFinite(e.stay)?D(' to empty','で尽きます'):'')+'\n')+
  D('Driving only, returning full. Leave charge for work and return.','往復は満載で戻る場合の走行分です。作業と帰りの電池を見込んでください。')
}

// A pointer can sweep the entire 25 km map while the surface keeps moving.
// Trace long routes on a separate copy of the same worker bundle. The live
// integrator cannot receive an estimate or let a forecast delay its commits.
export function tripReader(source){
 let worker,id=0,disabled=false
 const pending=new Map()
 function fallback(){
  disabled=true
  worker?.terminate()
  for(const read of pending.values())read(mapTrip)
  pending.clear()
 }
 return (w,i,p,D,show)=>{
  const r=w.rovers[i]
  if(disabled||!r||w.terrain.estimated||r.stale||![p.x,p.y].every(Number.isFinite))return show(tripNote(w,i,p,D,mapTrip))
  if(!worker){
   const url=URL.createObjectURL(new Blob([source],{type:'text/javascript'}))
   try{
    worker=new Worker(url)
    worker.onmessage=({data})=>{
     pending.get(data.id)?.(()=>data.estimate)
     pending.delete(data.id)
    }
    worker.onmessageerror=worker.onerror=fallback
   }catch{
    fallback()
    return show(tripNote(w,i,p,D,mapTrip))
   }finally{URL.revokeObjectURL(url)}
  }
  // Keep the height edits and the road and traffic layers. Neither the
  // wheel pressure history nor a pending downlink is used by the route.
  const world={...w,history:null,journal:null,downlink:null,terrain:{...w.terrain,pressure:null}}
  const snapshot={...world,rovers:world.rovers.map(v=>({...v}))}
  pending.set(++id,reader=>show(tripNote(snapshot,i,p,D,reader)))
  try{worker.postMessage({experiment:'trip',id,world,index:i,point:p})}
  catch{fallback()}
 }
}
