import {mayRoute,completeTape,logisticsOpen} from './teaching.mjs'

// Also works with an Earth report. Read only the received program and
// measured positions. Do not run the path finder for a preview.
export function teachingPanel(w,D,button){
 const t=w.teaching||{},run=t.run,d=t.recording,r=w.rovers[0]
 const tape=d?.steps||t.tape||[],num=i=>String(i+1).padStart(2,'0')
 const act=(op,label,style='',disable=false)=>button('teach:'+op,label,style,disable)
 const row=(a,b)=>'<div class="spread wrap"><b>'+a+'</b><span>'+b+'</span></div>'
 const move=s=>D('Drive','移動')+'　X '+s.x.toFixed(2)+'　Y '+s.y.toFixed(2)+' m'
 const label=s=>s.op==='move'?move(s):({
  down:D('Lower tool','掘削具を下ろす'),up:D('Raise tool','掘削具を上げる'),
  align:D('Align tray','荷台の向きを合わせる'),dump:D('Tip load','荷を空ける')
 })[s.op]
 const opened=logisticsOpen(w)
 let html='<div class="teachPanel"><h3>'+D('Logistics 4 · Teach a haul','物流 4　往復の教示')+'</h3>'
 if(!r)return html+D('A collector is required.','回収車が必要です。')+'</div>'
 if(d){
  const ok=completeTape(w)
  html+='<p>'+D('Recording 01. Drive out, lower the tool, dig forward, lift, return, align and tip into the hopper.',
   '回収車 01 を記録中。移動 → 具を下ろす → 前進して掘る → 上げる → 運ぶ → 位置合わせ → 投入。')+'</p>'+
   '<div class="flex wrap">'+button('helm',D('Drive 01','01 を運転'))+
   act('finish',D('Save this trip','往復を保存'),'hot',!ok)+act('cancel',D('Discard recording','記録を破棄'))+'</div>'+
   (ok?'':'<small>'+D('Finish unloading at the hopper before saving.','投入口へ荷を空け終えると保存できます。')+'</small>')
 }else if(run){
  html+=row(D('Collector ','回収車 ')+num(run.i),run.adaptive?D('Rerouting enabled','迂回あり'):D('Fixed route','固定経路'))+
   row(D('Completed trips','完了した往復'),run.laps)+
   row(D('Payload','積載'),w.rovers[run.i].load.toFixed(1)+' kg')+
   (w.rovers[run.i].goal?.id===-2?act('endMove'+run.i,D('End leg here and continue','ここで走行を終えて次の動作へ')):'')+
   act('stop'+run.i,D('Stop replay','再生を停止'),'hot')
 }else{
  html+='<p>'+D('Start with 01 parked and empty. Drive one haul yourself. Save it here after unloading.',
   '空の回収車 01 を停車させて記録開始。自分で 1 往復し、投入後にここで保存します。')+'</p>'+
   '<div class="flex wrap">'+act('record',t.tape?D('Record replacement','録り直す'):D('Record 01','01 の記録開始'),'hot')+
   button('helm',D('Drive 01','01 を運転'))+'</div>'
  if(t.last){
   const result=t.last.reason==='done'?D('Complete','完了'):t.last.reason==='stop'?D('Stopped','停止'):
    t.last.reason==='override'?D('Manual control','手動に切替'):D('Route or action blocked. Check the vehicle and site.','経路か動作が停止。機体と現場を確認してください。')
   html+=row(D('Last replay','前の再生'),num(t.last.i)+'　'+result+'　× '+t.last.laps)
  }
 }
 if(!opened)html+='<p class="hint">'+D('Join a frame made from local feed to enable replay. You can record now.',
  '月の材料だけで最初のセルを結合すると再生できます。先に記録しても構いません。')+'</p>'
 if(tape.length){
  html+='<h3>'+D('Program','記録した手順')+'　'+tape.length+'</h3><ol>'+
   tape.map((s,i)=>'<li'+(run?.pc===i+1?' class="aqua"':'')+'>'+(run?.pc===i+1?'▶ ':'')+label(s)+'</li>').join('')+'</ol>'
 }
 if(t.tape&&!run&&!d&&opened){
  html+='<p>'+D('Lunar controllers follow the recorded track. An Earth chip can plan a detour. A new cut may block the next trip. Move other vehicles clear.',
   '月産制御器は同じ道をたどります。地球製チップなら障害物を迂回できます。掘った跡で通れなくなる場合があります。ほかの車は退避させてください。')+'</p>'
  for(const [i,v] of w.rovers.entries()){
   const chip=mayRoute(w,v)
   html+='<article>'+row(D('Collector ','回収車 ')+num(i),chip?D('Earth chip','地球製チップ'):D('Fixed route only','固定経路のみ'))+
    '<div class="flex wrap">'+act('once'+i,D('Once','1 往復'))+act('play'+i,D('Repeat','繰り返す'),'hot')+
    act('avoid'+i,D('Repeat with detours','迂回して繰り返す'),'',!chip)+'</div></article>'
  }
 }
 return html+'</div>'
}
