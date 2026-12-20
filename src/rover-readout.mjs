// Instruments use the same report as the rest of the console. Never trace a
// route on undisclosed ground or charge a battery as a side effect of a preview.
import {roverModel} from './rover.mjs'
import {tripEstimate} from './sim.mjs'
import {maintenanceQuote} from './maintenance.mjs'
import {incidentLabel} from './station-panel.mjs'

const two=i=>String(i+1).padStart(2,'0')
const number=n=>Number(n.toFixed(2))
export function packReadout(r,light,D){
 const {pack}=roverModel(r.spec),stored=r.kwh??pack
 const level=Math.round(100*stored/pack)
 const label=D('Battery ','電池 ')+level+'%　'+number(stored)+' / '+pack+' kWh'
 return (stored<=.2*pack?'<strong class="red">'+label+'</strong>':label)+
  '　'+D('Solar ','発電 ')+Math.round(light.solar||0)+' W'
}

export function vehicleDetails(w,i,{D,button}){
 const r=w.rovers[i],a=roverModel(r.spec)
 const size={small:D('Small','小型'),medium:D('Medium','中型'),large:D('Large','大型')}[a.size]
 const mount={side:D('Side panels','側面'),top:D('Upward','上向き'),track:D('Tracking mast','追尾マスト')}[a.mount]
 const panels=mount?mount+' '+a.area+' m² × '+a.panels:D('No solar panels','太陽電池なし')
 const retreat=a.panels?D('During repeats and hauling, at 20% the rover tries the dock first, then looks for sunlight.',
  'お手本のくり返しや自動運搬中に残量が 20% になると、ドックを優先し、行けないときは日なたを探します。'):
  D('During repeats and hauling, at 20% the rover tries to reach the dock. It has no solar panels.',
   'お手本のくり返しや自動運搬中に残量が 20% になると、ドックを目指します。太陽電池はありません。')
 const tools=[a.relay?D('Relay antenna','中継アンテナ'):D('Basic antenna','通常アンテナ'),
  a.camera&&D('Camera','カメラ'),a.lamps&&D('Lights','照明'),a.heater&&D('Heater','保温'),a.arm&&D('Arm','ロボット腕')]
 const mass=r.machine?.mass??a.mass
 return '<div class="roverKit"><small>'+[size+' '+number(mass)+' kg',D('Tray ','荷台 ')+a.cap+' kg',
  a.width?D('Bucket ','バケット ')+Math.round(100*a.width)+' cm':D('No bucket','バケットなし')].join(' · ')+
  '<br>'+panels+' · '+D('Motor ','駆動 ')+a.pmax+' W<br>'+tools.filter(Boolean).join(' · ')+'</small></div>'+
  '<div class="roverReserve">'+button('autoCharge:'+i,r.autoCharge===false?
   D('Auto recharge trips · Off','自動退避 ・ 切'):D('Auto recharge trips · On','自動退避 ・ 入'),r.autoCharge===false?'':'sel')+
  '<small>'+(r.autoCharge===false?D('Off. The rover will not leave its task to recharge.','切っている間は充電のための移動をしません。'):retreat)+'</small></div>'+
  rescueOptions(w,i,D,button)
}

function rescueOptions(w,i,D,button){
 const r=w.rovers[i]
 if(r.kwh>.2*roverModel(r.spec).pack||r.stale)return ''
 const target='rover'+i
 const active=[w.maintenance?.active,...(w.maintenance?.queue||[])].find(j=>j?.target===target&&['jump','tow'].includes(j.action))
 if(active)return '<b>'+two(+active.actor.slice(5))+' → '+two(i)+' · '+incidentLabel(active.action,D)+'</b>'
 let actions=''
 for(const j of w.rovers.keys())if(j!==i){
  for(const action of r.kwh?['jump']:['jump','tow']){
   const actor='rover'+j
   const {err}=maintenanceQuote(w,{action,actor,target})
   const label=action==='jump'?D('Send ','')+two(j)+D(' to charge',' を現地充電に送る'):
    D('Tow with ','')+two(j)+D('',' で牽引する')
   actions+=button('rescue:'+i+':'+j+':'+action,label+(err?' · '+(incidentLabel(err,D)||err):''),'',!!err)
  }
 }
 return '<div class="roverRescue"><b>'+D('Recovery','救出')+'</b><small>'+
  D('On-site charging draws from the battery of a second rover with an arm.',
   '現地充電には、腕のある別のローバーの電池を使います。')+'</small>'+actions+'</div>'
}

export function tripNote(w,i,p,D,render=tripEstimate){
 const r=w.rovers[i]
 if(!p||!r||![p.x,p.y].every(Number.isFinite))return ''
 if(w.terrain.estimated||r.stale)return D('No estimate · route conditions not received','経路の地形・日照を未受信のため見積もれません')
 const e=render(w,r,p)
 if(!e)return D('No route found for this estimate','見積もりに使える経路がありません')
 if(!Number.isFinite(e.out+e.back))return D('Insufficient traction on the slope','坂を登る駆動力が足りません')
 const status=e.stranded?D('Insufficient charge even one way','片道分にも足りません'):
  e.short?D('Only enough charge for one way','片道分しかありません'):D('Enough for a round trip','往復できます')
 return D('Rover ','採掘ローバー ')+two(i)+D(' estimate · ',' の予測 ・ ')+status+'\n'+
  D('Outbound ','往路 ')+number(e.out)+' Wh · '+D('Return ','復路 ')+number(e.back)+' Wh · '+
  D('Available ','残り ')+number(r.kwh*1000)+' Wh\n'+
  D('One way ','片道 ')+number(e.distance)+' m · '+D('Total ascent ','往復の上り ')+number(e.climb)+' m · '+
  D('Sunlight ','日照 ')+Math.round(e.sun*100)+'%\n'+
  D('Battery needed for travel only, returning full.','満載で戻る場合の走行に必要な電池量です。作業分は別です。')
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
  for(const read of pending.values())read(tripEstimate)
  pending.clear()
 }
 return (w,i,p,D,show)=>{
  const r=w.rovers[i]
  if(disabled||!r||w.terrain.estimated||r.stale||![p.x,p.y].every(Number.isFinite))return show(tripNote(w,i,p,D))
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
    return show(tripNote(w,i,p,D))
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
