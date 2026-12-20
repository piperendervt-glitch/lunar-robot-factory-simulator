import {mayRoute,canSavePath,logisticsOpen,canRecord} from './teaching.mjs'

// Also works with an Earth report. Read only the received program and
// measured positions. Do not run the path finder for a preview.
export function teachingPanel(w,D,button,selected=0){
 const t=w.teaching||{},run=t.run,d=t.recording,i=d?.i??selected,r=w.rovers[i]
 const tape=d?.steps||t.tape||[],num=i=>String(i+1).padStart(2,'0')
 const act=(op,label,style='',disable=false)=>button('teach:'+op,label,style,disable)
 const row=(a,b)=>'<div class="spread wrap"><b>'+a+'</b><span>'+b+'</span></div>'
 const move=s=>D('Drive','移動')+'　X '+s.x.toFixed(2)+'　Y '+s.y.toFixed(2)+' m'
 const label=s=>s.op==='move'?move(s):({
  down:D('Lower bucket','バケットを下ろす'),up:D('Raise bucket','バケットを上げる'),
  align:D('Align cargo bed','荷台の向きを合わせる'),dump:D('Tip cargo bed','荷台を傾ける')
 })[s.op]
 const opened=logisticsOpen(w)
 let html='<div class="teachPanel"><h3>'+D('Show a rover a route and it can repeat it','お手本を見せると、ローバーが走り方や作業を覚えます')+'</h3>'
 if(!r)return html+D('A mining rover is required.','採掘ローバーが必要です。')+'</div>'
 if(d){
  const ok=canSavePath(w)
  html+='<p>'+D('Recording rover ','記録中の採掘ローバー ')+num(i)+D('. Steering and tool movements are recorded.','。走った道とバケットや荷台の動きを記録します。')+'</p>'+
   '<div class="flex wrap">'+button('rover:'+i,D('Drive ','運転する ')+num(i))+
   act('savePath',D('Save example','お手本を保存'),'hot',!ok)+act('cancel',D('Discard recording','記録を破棄'))+'</div>'+
   (ok?'':'<small>'+D('Drive or operate the bucket. Stop with the bucket raised to save.','走行や作業のあと、バケットを上げて停車すると保存できます。')+'</small>')
 }else if(run){
  html+=row(D('Mining rover ','採掘ローバー ')+num(run.i),run.adaptive?D('Rerouting enabled','迂回あり'):D('Fixed route','固定経路'))+
   row(D('Completed trips','完了した往復'),run.laps)+
   row(D('Payload','積載'),w.rovers[run.i].load.toFixed(1)+' kg')+
   (w.rovers[run.i].goal?.id===-2?act('endMove'+run.i,D('End leg here and continue','ここで走行を終えて次の動作へ')):'')+
   act('stop'+run.i,D('Stop repeating','くり返しを止める'),'hot')
 }else{
  const issue=canRecord(w,i)
  html+='<p>'+D('Park with the bucket raised to record a route or operation.','停車してバケットを上げたら、走る道や作業のお手本を記録できます。')+'</p>'+
   (issue&&issue!=='busy'?'<p>'+({failed:D('Needs repair','修理が必要です。'),power:D('Check the battery and power switch.','電池と電源を確認してください。')})[issue]+'</p>':'')+
   '<div class="flex wrap">'+act('record'+i,num(i)+D(' · Record example',' でお手本を記録'),'hot',!!issue)+
   button('rover:'+i,D('Drive ','運転する ')+num(i))+'</div>'
  if(t.last){
   const result=t.last.reason==='done'?D('Complete','完了'):t.last.reason==='stop'?D('Stopped','停止'):
    t.last.reason==='override'?D('Manual control','手動に切替'):D('Route or action blocked. Check the vehicle and site.','経路か動作が停止。機体と現場を確認してください。')
   html+=row(D('Last trip','前の往復'),num(t.last.i)+'　'+result+'　× '+t.last.laps)
  }
 }
 if(!opened)html+='<p>'+D('A working rover controller is required.','使えるローバーの制御器が必要です。')+'</p>'
 if(tape.length){
  html+='<h3>'+D('Recorded actions','記録した手順')+'　'+tape.length+D(' actions',' 件')+'</h3><ol>'+
   tape.map((s,i)=>'<li'+(run?.pc===i+1?' class="aqua"':'')+'>'+(run?.pc===i+1?'▶ ':'')+label(s)+'</li>').join('')+'</ol>'
 }
 if(t.tape&&!run&&!d&&opened){
  html+='<p>'+D('Lunar controllers follow the recorded track. An Earth chip can plan a detour. A new cut may block the next trip. Move other vehicles clear.',
   '月で作った制御器は同じ道をたどります。地球製チップなら障害物を迂回できます。掘った跡で通れなくなる場合があります。ほかの車は退避させてください。')+'</p>'
  for(const [i,v] of w.rovers.entries()){
   const chip=mayRoute(w,v)
   html+='<article>'+row(D('Mining rover ','採掘ローバー ')+num(i),chip?D('Earth chip','地球製チップ'):D('Fixed route only','固定経路のみ'))+
    '<div class="flex wrap">'+act('once'+i,D('Run once','1 回動かす'))+act('play'+i,D('Repeat','くり返す'),'hot')+
    act('avoid'+i,D('Repeat with detours','迂回してくり返す'),'',!chip)+'</div></article>'
  }
 }
 return html+'</div>'
}
