// Offline laboratory. No world object, command dispatch, score or campaign
// save is passed here. The test stand receives fresh option objects only.
import {alignment,lvdt,relayPulse,corePulse,magAmp} from './elements.mjs'
import {pages,translate,names,circuit,guide,commonSafety} from './experiment-guides.mjs'
import {fields,experimentOptions,readNotes,saveNotes,validateMeasurements,loadFraction} from './experiment-values.mjs'
import {fold,overview} from './panel.mjs'

const escape=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const num=(n,places=3)=>Number(n.toFixed(places))
let notebook
const notes=()=>notebook??=readNotes()

export function benchResults(id,values){
 const defaults={lvdt:{sensor:{}},relay:{relay:{volts:5,resetVolts:5}},core:{core:{}},amp:{amp:{current:.05}}}
 const opts=defaults[id],changed=experimentOptions(id,values)
 const run=options=>{
  const r=alignment('core',options)
  switch(id){
  case 'lvdt':r.signal=lvdt(2,options.sensor).volts;break
  case 'relay':r.set=relayPulse(options.relay).joules;r.reset=relayPulse({...options.relay,reset:true}).joules;break
  case 'core':r.pulse=corePulse({ferrite:true,...options.core});break
  case 'amp':r.ratio=magAmp(1,options.amp).ratio;break
  }
  return r
 }
 const key=Object.keys(opts)[0]
 return {reference:run(opts),measured:run({[key]:{...opts[key],...changed[key]}})}
}

const metricRows=(id,ja)=>{
 const d=translate(ja)
 const specific={
  lvdt:[[d('Signal','差電圧'),r=>num(r.signal*1000)+' mV'],[d('Reading error','読取誤差'),r=>num(r.error)+' mm']],
  relay:[[d('Set / reset','動作 / 復帰'),r=>num(r.set*1000)+' / '+num(r.reset*1000)+' mJ'],
   [d('Delay','切替待ち'),r=>num(r.delay*1000)+' ms']],
  core:[[d('Threshold','反転しきい値'),r=>num(r.pulse.threshold*1000)+' mA'],
   [d('Integrated signal','積分信号'),r=>num(r.pulse.integral,4)+' V·ms']],
  amp:[[d('Load fraction','出力比'),r=>num(r.ratio*100,2)+'%'],[d('Power-stage loss','変換・制御損'),r=>num(r.loss)+' W']]
 }
 return [...specific[id],
  [d('Command / updates','指令 / 更新数'),r=>r.ok?r.output+' / '+r.commands:d('No update','更新不可')],
  [d('Motor turns','回転数'),r=>num(r.turns)],
  [d('Controller','制御器入力'),r=>num(r.watts,6)+' W']]
}
const explain=(id,ja)=>{
 const d=translate(ja)
 return ({
  lvdt:d('The reader expects 0.05 V/mm. Weak signals can round to zero. Try ×20 as an assumed scale factor. Its power and noise are not modelled.',
   '読取側は 0.05 V/mm 固定。弱い信号は丸めると指令 0 になる。仮定の前段利得を 20 倍に変えて比較できる。追加の電力と雑音は未計算。'),
  relay:d('Rectangular pulses at the two thresholds, each lasting the measured switching time. The delay reduces running time. This omits contact bounce and the coil current ramp.',
   '動作・復帰しきい値で切替時間だけ通電する矩形波を仮定。動作待ちの分だけ実働は短くなる。接点跳ねと電流の立上りは省略。'),
  core:d('At 44 mA drive the threshold must be lower and the integrated signal at least 0.30 V·ms. Direct signal substitution keeps the reference read time, despite different winding turns.',
   '駆動 44 mA より低いしきい値と 0.30 V·ms 以上の信号が必要。巻数が違う試料の信号を直接代入し、読出し時間は基準のまま。'),
  amp:d('Compare the motor at half control current. The three readings replace the quadratic response at this setting. Converter losses are separate from controller input.',
   '制御電流 50% で比較。3 点から補間した値で二乗特性を置換する。変換・制御損は制御器入力と別に表示。')
 })[id]
}

function powerTrace({zero,current,middle,full},ja){
 if(current==null)return ''
 const d=translate(ja)
 const points=[[0,zero],[current,middle],[20,full]].map(([i,v])=>[44+15*i,74-64*loadFraction(v)])
 const label=d('Load fraction vs DC bias · dashed reference, three readings','制御電流と出力比　破線は基準、実線は測定 3 点')
 return '<svg viewBox="0 0 382 104" class="ex-curve" role="img" aria-label="'+label+'">'+
  '<path d="M44 10V74H344M194 10V74" stroke="#6f8491"/>'+
  '<path d="M44 74Q194 74 344 10" stroke="var(--gold)" stroke-dasharray="4 4"/>'+
  '<polyline points="'+points.join(' ')+'"/>'+points.map(([x,y])=>'<circle cx="'+x+'" cy="'+y+'" r="3"/>').join('')+
  '<text x="2" y="16">100%</text><text x="14" y="75">0%</text><text x="40" y="95">0</text>'+
  '<text x="175" y="95">10 mA</text><text x="322" y="95">20 mA</text></svg><small>'+label+'</small>'
}

function results(id,values,ja){
 const d=translate(ja)
 const {reference:a,measured:b}=benchResults(id,values)
 const rows=metricRows(id,ja).map(([name,val])=>'<tr><th scope="row">'+name+'</th><td>'+val(a)+'</td><td>'+val(b)+'</td></tr>').join('')
 return '<table><thead><tr><th>'+d('120 s stand','120 秒試験')+'</th><th>'+d('Reference','基準')+'</th><th>'+
  (Object.keys(values).length?d('With readings','実験値'):d('No entries','未入力'))+'</th></tr></thead><tbody>'+rows+'</tbody></table>'+
  (b.ok?'':'<div class="ex-error">'+(b.grade==='fail'?d('No reliable read at this drive.','この駆動では反転・検出が成立しません。'):
   d('Outside linear span or input code range.','線形範囲または入力符号の範囲外です。'))+'</div>')
}

// Export only notebook data and the reproducible comparison. Memo text never
// becomes markup in either the console or the Markdown file.
export function exportNotes(entries,format='json',ja=true){
 const d=translate(ja),title=d('Bench notebook','地上で確かめる実験ノート')
 const data={version:1,title,seconds:120,inputMm:2,controller:'core',pages:{}}
 let md='# '+title+'\n\n'+d('Isolated trials · ferrite memory + chip · one device at a time.','実験値の世界　フェライト＋地球基板。各ページの部品だけを置き換える。')+'　+2 mm / 120 s\n'
 for(const id of pages){
  const entry=entries[id]
  if(!entry)continue
  const {values,ok}=validateMeasurements(id,entry.values,ja)
  if(!ok)throw new RangeError('Invalid notebook')
  const {reference,measured}=benchResults(id,values),name=names(ja)[id],units={}
  md+='\n## '+name+'\n\n'
  for(const [k,label,u] of fields(id,ja)){
   if(values[k]==null)continue
   units[k]=u
   md+='- '+label+'　'+values[k]+' '+u+'\n'
  }
  const memo=entry.memo||''
  if(memo)md+='\n    '+memo.replace(/[\r\n]/g,' ')+'\n'
  md+='\n| '+d('Metric | Reference | With readings','項目 | 基準 | 実験値')+' |\n|---|---:|---:|\n'
  for(const [label,f] of metricRows(id,ja))md+='| '+label+' | '+f(reference)+' | '+f(measured)+' |\n'
  const limits=guide(id,ja).limits+' '+explain(id,ja)
  md+='\n'+limits+'\n'
  data.pages[id]={name,values,units,memo,reference,measured,limits}
 }
 return format==='md'?md:JSON.stringify(data,null,2)
}

const action=(key,s,cls='')=>'<button type="button" data-ex-action="'+key+'" class="'+cls+'">'+s+'</button>'
export function experimentPanel({ja=true}={},page='lvdt'){
 const id=pages.includes(page)?page:pages[0],d=translate(ja),g=guide(id,ja)
 const book=notes(),{values={},memo=''}=book.pages[id]||{}
 const nav=pages.map((key,i)=>action(key,'0'+(i+1)+'　'+names(ja)[key],key===id?'sel':'')).join('')
 const inputs=fields(id,ja).map(([key,label,u,min,max])=>'<label>'+label+' <b>'+u+'</b>'+
  '<input type="text" inputmode="decimal" autocomplete="off" data-ex-field="'+key+'" maxlength="25" placeholder="'+
   min+' – '+max+'" value="'+(values[key]??'')+'"><small class="ex-error"></small></label>').join('')
 const section=(en,jp,s)=>'<h4>'+d(en,jp)+'</h4><p>'+s+'</p>'
 return '<section id="experiments" lang="'+(ja?'ja':'en')+'" data-ex-page="'+id+'">'+
  overview('<b>'+names(ja)[id]+'</b>　'+g.goal+
   '<small>'+d('Saved on this device. Measurements change only this comparison.','この端末に保存します。測定値を入力すると、ここでの試算だけが変わります。')+'</small>')+
  fold('notebooks',d('Choose another experiment','ほかの実験を選ぶ'),'<nav>'+nav+'</nav>')+
  '<details class="panelFold" data-section="measure"><summary>'+d('Check wiring and safety, then compare measurements','配線と安全を確認し、測定値を比べる')+'</summary><div class="ex-grid"><div><div class="ex-figure">'+
  '<b>'+g.goal+'</b>'+circuit(id,ja)+'<small>'+g.wiring+'</small></div>'+
  '<details><summary>'+d('Before power-on · parts, safety and steps','通電前に確認　部品・安全・測り方')+'</summary>'+
  section('Safety','安全',commonSafety(ja)+' '+g.safety)+section('Materials','用意するもの',g.kit)+
  '<ol>'+g.steps.map(s=>'<li>'+s+'</li>').join('')+'</ol>'+section('If it fails','うまくいかないとき',g.trouble)+'</details>'+
  '<p class="ex-hint">'+d('Estimate · ','試算　')+g.expected+'</p>'+
  (id==='amp'?'<div class="ex-plot">'+powerTrace(values,ja)+'</div>':'')+'</div>'+
  '<div><h3>'+d('Estimate with your measurements','測定値を使った試算')+'</h3><small>'+d('Ferrite + chip · +2 mm. Swap only this device. Empty fields keep defaults.',
   'フェライト＋地球基板・偏差 +2 mm。この部品だけを置換。空欄は基準値。')+'</small>'+
  '<div class="ex-fields">'+inputs+'</div><div class="ex-results" aria-live="polite">'+results(id,values,ja)+'</div>'+
  '<p>'+explain(id,ja)+'</p></div></div>'+
  '<div class="ex-limits"><b>'+d('What transfers','換算の限界')+'</b>　'+g.limits+'</div></details>'+
  '<label class="ex-memo">'+d('Sample, date and observations','試料・日付・気付いたこと')+
  '<input data-ex-memo maxlength="240" autocomplete="off" type="text" value="'+escape(memo)+'"></label>'+
  '<footer><small class="ex-state" role="status">'+(book.invalid?d('Storage unavailable or unreadable.','端末の保存領域またはノートを読み取れません。'):
   d('Auto-save · export all entries','自動保存・全ページを書き出す'))+'</small><div>'+action('json',d('Save JSON','JSON で保存'))+action('md',d('Save Markdown','Markdown で保存'))+'</div></footer></section>'
}

function update(root){
 const id=root.dataset.exPage,ja=root.lang==='ja',d=translate(ja),raw={}
 const inputs=root.querySelectorAll('[data-ex-field]')
 for(const el of inputs)raw[el.dataset.exField]=el.value
 const {values,ok,errors}=validateMeasurements(id,raw,ja)
 for(const el of inputs){
  const issue=errors[el.dataset.exField]
  el.setAttribute('aria-invalid',String(!!issue))
  el.nextElementSibling.textContent=issue||''
 }
 const status=root.querySelector('.ex-state')
 if(id==='amp')root.querySelector('.ex-plot').innerHTML=ok?powerTrace(values,ja):''
 root.querySelector('.ex-results').innerHTML=ok?results(id,values,ja):
  '<p class="ex-error">'+d('Check units and range. Last saved values retained.','単位と範囲を確認してください。前回の保存値を維持します。')+'</p>'
 for(const b of root.querySelectorAll('footer button'))b.disabled=!ok
 if(!ok){status.textContent=d('Not saved','未保存');return}
 const memo=root.querySelector('[data-ex-memo]').value,entries=notes().pages
 if(Object.keys(values).length||memo)entries[id]={values,memo}
 else delete entries[id]
 status.textContent=saveNotes(entries)?d('Saved locally · export all','端末に保存済み・全ページを書き出す'):
  d('Session only · use export','この画面だけで保持・書き出し推奨')
}

export function bindExperiments(hud){
 hud.addEventListener('input',e=>{
  const root=e.target.closest('#experiments')
  if(root)update(root)
 })
 hud.addEventListener('click',e=>{
  const b=e.target.closest('[data-ex-action]'),root=b?.closest('#experiments')
  if(!root)return
  const ja=root.lang==='ja',key=b.dataset.exAction
  if(pages.includes(key)){
   if(key===root.dataset.exPage)return
   root.outerHTML=experimentPanel({ja},key)
   const next=hud.querySelector('#experiments')
   next.querySelector('summary').focus({preventScroll:true})
   next.scrollIntoView({block:'nearest'})
   return
  }
  if(key!=='json'&&key!=='md')return
  const body=exportNotes(notes().pages,key,ja),link=document.createElement('a')
  const blob=new Blob([body],{type:key==='json'?'application/json':'text/markdown;charset=utf-8'})
  link.href=URL.createObjectURL(blob)
  link.download='lunar-experiments.'+key
  link.click()
  setTimeout(()=>URL.revokeObjectURL(link.href),1000)
 })
}
