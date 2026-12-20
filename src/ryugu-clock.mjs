// All choices below are absolute times on the 30 Hz world clock. The
// target is fixed when pressed. Failure or a late radio packet never
// reschedules a player's request.
import {DAY,ryuguSky} from './ryugu-orbit.mjs'

export const remainingTicks=(time,target)=>Math.max(0,Math.round(target*30)-Math.round(time*30))
export const warpTicks=(ticks,time,target,keepGoing)=>target&&!keepGoing?
 Math.min(ticks,remainingTicks(time,target)):ticks

export function reportTime(t,kit){
 const {delay,bps}=ryuguSky(t)
 return Math.ceil(t+delay+8192/(bps*(kit?.radio??1)))
}

export function warpTimes(w){
 const r=w.ryuguReport,m=r?.mission
 if(!m)return []
 const items=[]
 function add(t,en,ja){
  if(t>w.t&&Number.isFinite(t)&&!items.some(a=>a.t===t))items.push({t,en,ja})
 }
 const report=t=>reportTime(t,m.kit)
 if(m.phase==='preparing')add(m.start,'Launch','出発')
 if(m.phase==='preparing'||m.phase==='out')add(report(m.out.end),'Arrival report','到着の報告')
 if(m.phase==='surface'){
  const p=r.pending
  if(p)add(report(p.due),'Reply','受け付けの報告')
  const last=r.schedule?.findLast(a=>!a.reported&&a.end!=null)
  // The station receives the result only after an integration boundary
  // and the return signal. Waiting can span a full minute per sample.
  if(last)add(report(last.end+(last.action==='wait'?60:1)),'Last task report','最後の作業の報告')
  if(!items.length&&m.surface.job)add(report(w.t+60),'Next report estimate','次の報告の目安')
  if(m.back)add(report(m.back.start),'Report of departure for the Moon','月へ出発した報告')
  if(p?.action==='return')add((p.day+p.days)*DAY,'Planned lunar landing','月の着陸予定')
 }
 if(m.phase==='back'||m.phase==='surface'&&m.back)add(m.back.end,'Lunar landing','月に着く予定')
 return items.sort((a,b)=>a.t-b.t)
}

export function warpButtons(w,{D,elapsed,button,pauseAtEvent=true}){
 const times=warpTimes(w)
 if(!times.length)return ''
 return '<div class="ryGroup">'+times.map(({t,en,ja})=>button('ryWarp:'+t,
  D(en,ja)+' · '+(pauseAtEvent?D('Advance to '+elapsed(t),elapsed(t)+' まで進める'):
   D('Continue past '+elapsed(t),elapsed(t)+' を過ぎても進める')),'hot')).join('')+'</div>'+
  '<small>'+D('The lunar base keeps running. ','月の基地も動き続けます。')+
  (pauseAtEvent?D('Pauses at the chosen time even if the report is late.','報告が遅れても、選んだ時刻に一時停止します。'):
   D('Press Space to pause.','スペースキーで停止します。'))+'</small>'+
  button('stopOptions',D('Fast-forward settings','早送りの設定'))
}
