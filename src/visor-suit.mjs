import {propagation} from './remote-clock.mjs'

// The flat instrument and the headset use exactly the same work order.
export function suitJob(e,q){
 const target=q.target?.replace(/^rover(\d+)$/,(_,id)=>'ROVER '+String(Number(id)+1).padStart(2,'0')).replace('habitat','HAB ')
 return e.fallen?'RISE':e.task?.action==='replace'?'FIT '+(1+e.task.stage)+'/3':e.task?.action||e.auto||target||'EVA'
}

// Indoors the rails of the pressure door are in the same frame as the
// room, unlike the outdoor lock. At a pair use the one nearer the wearer.
export function suitDetails({eva:e,pos:{x,y},state:q,suit:s,endless,inside,radio,teleop},{off,ja,lockRails}){
 const visor=off?(ja?'ヘルメットなし':'HELMET OFF'):e.visor?(ja?'日よけ 下':'VISOR DOWN'):(ja?'日よけ 上':'VISOR UP')
 const title=suitJob(e,q).toUpperCase()+'   /   '+visor
 const amount=(k,u)=>endless?'∞':s[k].toFixed(2)+' '+u
 const home=q.entrance
 const d=inside?Math.min(...(lockRails||[]).map(([a,b])=>Math.hypot(x-a,y-b))):home?Math.hypot(x-home.x,y-home.y):Infinity
 const distance=Number.isFinite(d)?d.toFixed(1)+' m':'--'
 const link=radio&&!radio.mbps?(ja?'通信なし':'NO SIGNAL'):(ja?'通信 ':'LINK ')+propagation(teleop||{},radio?.mbps===4).toFixed(2)+'s / 0s'
 return [title,'O2 '+amount('oxygen','kg'),'BATT '+amount('kwh','kWh'),'H2O '+amount('water','kg'),
  (ja?'握力 ':'GRIP ')+Math.round(q.grip)+' N','X '+x.toFixed(1)+' m','Y '+y.toFixed(1)+' m','LOCK '+distance,link]
}
