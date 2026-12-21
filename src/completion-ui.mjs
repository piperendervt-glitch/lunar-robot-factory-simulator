import {contracts} from './contracts.mjs'
import {failure as railFailure} from './driver-ui.mjs'
import {routeReport} from './route-report.mjs'
import {hazardText} from './safety.mjs'
import {PACK_LIMIT,BOARD_LIMIT} from './rover.mjs'

const number=i=>String(i+1).padStart(2,'0')
function label(item,{D,txt,ja,credits,workNotice}){
 const {type,id,cr,where,detail}=item
 if(type==='stalled'&&item.x!=null)return routeReport(item,D)
 if(type==='broken'&&id==='driver')return D('Broken rail · ','レール破損 ・ ')+railFailure(item,D)
 if(type==='contractPaid'){
  const contract=contracts.find(c=>c.id===id)
  return D('Contract · ','契約 ・ ')+(contract?D(...contract.label):id)+'　+'+credits(cr)
 }
 if(type==='ryuguUpdate'&&item.phase)return workNotice(item,D)
 const [kind,key]=where.split(':')
 const prefix=kind==='rover'?D('Rover ','ローバー ')+number(+key)+' · ':
  kind==='cell'||kind==='lander'?'#'+key+' · ':''
 return prefix+(type==='crewWarning'&&detail?hazardText(detail,ja).name:txt(type))
}

// Use the same forecast already shown while placing the part, and the
// warnings actually received from residents. No intervention or timer.
function risk(w,{D,ja,txt}){
 const crew=w.crew?.warnings?.find(a=>a.danger!=null&&!a.reported)
 if(crew)return hazardText(crew.key,ja).name
 for(const job of w.jobs)if(!job.fixed&&!job.retreat){
  const key=job.warnings?.find(k=>['tip','load','slide'].includes(k))
  if(key)return D('Build risk · ','建設の見込み ・ ')+txt(key)
 }
 const i=w.rovers.findIndex(r=>!r.stale&&!r.kwh&&!r.coldBoard)
 if(i>=0){
  const r=w.rovers[i],limit=r.coldPack?BOARD_LIMIT:PACK_LIMIT
  return D('Rover ','ローバー ')+number(i)+D(' · No charge. Damage below ',' 電池切れ ・ 低温損傷の境界 ')+limit+' K'
 }
}

export function workSummary(w,rows,ui){
 const {D,button}=ui
 let total=0,alarm
 for(const item of rows){
  if(!item.alarm)total+=item.count
  else if(!alarm||item.t>alarm.t)alarm=item
 }
 const warning=risk(w,ui)||alarm&&label(alarm,ui)
 const labelText=D('Completed tasks','完了した作業があります')+' ('+total+')'
 return (total?button('workList','<span>'+labelText+'</span><b>'+D('Done','完了')+' '+total+'</b>','workCount',false,labelText):'')+
  (warning?button('workList','⚠ <span>'+warning+'</span>','workAlert',false,warning):'')
}

export function workList(w,rows,ui){
 const {button,D,elapsed}=ui
 const render=(item,index)=>button('workVisit:'+index,
  '<time>'+elapsed(item.t)+'</time><b>'+(item.alarm?'⚠ ':'')+label(item,ui)+'</b>'+
  '<small>'+(item.count>1?'×'+item.count:'')+' ›</small>',item.alarm?'alarm':'')
 const active=risk(w,ui)
 return '<div class="spread">'+button('workClear',D('Dismiss all','一覧を消す'),'',!rows.length)+
  button('workList',D('Close','閉じる'))+'</div>'+
  (active?'<p class="red">⚠ '+active+'</p>':'')+
  '<small>'+D('Select a row to see its latest location.','項目を押すと直近の作業場所を表示します。')+'</small>'+
  '<div class="noticeRows">'+rows.map((item,index)=>({item,index})).sort((a,b)=>b.item.t-a.item.t)
   .map(({item,index})=>render(item,index)).join('')+'</div>'
}
