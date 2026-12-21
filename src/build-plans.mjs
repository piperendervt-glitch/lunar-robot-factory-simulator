import {builderLabel} from './builder-berths.mjs'
import {future} from './sim.mjs'
import {carriageSeconds,sinterSeconds} from './timing.mjs'
export const plans=w=>[...w.jobs.filter(j=>!j.fixed&&!j.salvage&&!j.retreat),...w.railPlans||[]]
// A and B are the original cradles. Include every commissioned siding
// and put the chosen builder first in the assignment dialog.
export function builderChoices(w,first){
 const indexes=Array.from({length:Math.max(2,w.equipment.builder)},(_,i)=>i)
 if(first==null)return indexes
 return [first,...indexes.filter(i=>i!==first)].filter(i=>i>=0&&i<w.equipment.builder&&!w.lost.includes(i))
}
export const sidingStatus=(j,D)=>j?.phase==='fetch'?D('To pickup bay','格納庫へ移動中'):
 j?.phase==='park'?D('Returning to siding','待機区画へ帰還中'):''
export const planToken=j=>[j.who,j.id,j.dir,j.k||'',j.waitRail?'waiting':j.dest.id]
export function railText(q,D){
 if(q.rail==='gap')return D('Rails do not connect. The builder cannot reach this point.','レールが繋がりません。結合ロボットはここへ来られません。')
 if(q.rail==='side')return D('A side joint is impassable. The builder can approach from the anchor only.','隣のレールと段差があります。結合ロボットは取り付け側から進入できます。')
 return q.rail==='connected'?D('Rails connected','レール接続可'):''
}
export function planStatus(w,eta,{D,duration,name}){
 const time=(j,i)=>{
  if(j.stuck||j.waitRail)return D('No arrival estimate','到着見込みなし')
  const current=eta.active.find(t=>t.kind==='print'&&t.who===j.who)
  const seconds=(current?.seconds??sinterSeconds(j.cost*(1-j.p)))+
   (eta.active.find(t=>t.kind==='place'&&t.who===j.who)?.seconds??carriageSeconds(i?future(w):w,j))
  return (w.jobs.indexOf(j)>0?D('After handoff ','順番待ち後 '):'')+D('≈','約')+duration(seconds)
 }
 return plans(w).map((j,i)=>{
  const {x,y,z}=j.dest
  const material=j.waitRail?D('No dispatch · track closed','レール不通・未手配'):
   j.stuck?D('Stopped','停止中'):j.p<1?D('Sintering ','焼結 ')+Math.floor(100*j.p)+'%':
   j.phase==='lock'?D('Delivered','到着済み'):j.phase==='out'?D('In transit','運搬中'):sidingStatus(j,D)||D('Ready for pickup','搬出待ち')
  const label=D('Plan ','予定 ')+builderLabel(j.who)+' · '+material+' · '+time(j,i)
  const title=(j.k?name(j.k):D('Frame','フレーム'))+'　X '+x+' / Y '+y+' / Z '+z.toFixed(2)+' m'
  return {j,label,title,token:planToken(j)}
 })
}
export function planList(rows,{D,button}){
 return rows.map(({j,title,label,token})=>'<article><b>'+title+'</b><p>'+label+'　'+
  (j.cost?j.cost+' kg':D('1 unit','1 組'))+'</p>'+
  (j.waitRail?button('retryPlan:'+token.join(':'),D('Retry','再指示')):'')+
  button('cancelPlan:'+token.join(':'),D('Cancel plan','予定を取り消す'))+'</article>').join('')+
  '<p>'+D('Estimates use current power for active work and rated power for future stages. A part already in transit returns by rail before its material is credited.',
   '進行中は現在の電力、次の工程は定格での目安です。運搬中の部材は、台車がレールを戻ってから在庫に戻ります。')+'</p>'
}
export function planMarks(rows,cam){
 return rows.map(({j,label},i)=>{
  const p=j.dest,[x,y,visible]=cam.post(p.x,p.y,p.z)
  return visible?'<span class="plannedLabel" style="left:'+Math.max(118,Math.min(innerWidth-118,x))+'px;top:'+(y+i*29)+'px">'+label+'</span>':''
 }).join('')
}
