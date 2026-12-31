// A lab session owns its settings, DOM, rendering and evaluation jobs.
// No simulation, save slot, controller, clock or storage is passed in.
import {loadLab} from './luna-engine.mjs'
import {createView} from './luna-view.mjs'
import {terrainPanel} from './luna-terrain.mjs'
import layout from './luna.css'
import terrainStyle from './luna-terrain.css'

const defaults=()=>({mode:'boostsingle',seed:11,count:3,frequency:60,gain:1,boost:true,
 gap:25,gaps:[],quant:0,nonlinear:true,enabled:Array(8).fill(true),edits:{}})
const list=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('')
const percent=p=>(p*100).toFixed(3)+' %'
const button=(key,label,css='')=>`<button data-lu="${key}" class="${css}">${label}</button>`
const check=(key,label,value)=>`<label class="lu-check"><input type="checkbox" name="${key}" ${value?'checked':''}>${label}</label>`
const select=(name,label,entries,value)=>`<label>${label}<select name="${name}">${Object.entries(entries)
 .map(([k,text])=>`<option value="${k}" ${k==value?'selected':''}>${text}</option>`).join('')}</select></label>`
const numbers=(n,start=1)=>Object.fromEntries(Array.from({length:n},(_,i)=>[i+start,i+start]))
const range=(name,label,value,min,max,step,unit)=>`<label class="lu-range">${label}
 <output>${value} ${unit}</output><input type="range" name="${name}" min="${min}" max="${max}" step="${step}" value="${value}" data-unit="${unit}"></label>`
// The source UI compares received power, without the alternative trained cuts.
const exclude=r=>r.power[1]>r.power[0]
const direct=r=>r.angle>=5||r.rough>=.30
const correct=item=>item.cls!==0

export async function mountLab(root,ja,close,graphics){
 const {Sim,DB}=await loadLab()
 if(!root.isConnected)return
 const t=(jp,en)=>ja?jp:en
 const $=selector=>root.querySelector(selector)
 const calc=`<span class="lu-tag">${t('計算結果','Calculated')}</span>`
 const assume=`<span class="lu-tag lu-assume">${t('仮定','Assumed')}</span>`
 const measured=`<span class="lu-tag lu-measured">${t('実測値','Measured')}</span>`
 const types=[t('基準内','Within limits'),t('急斜面','Steep slope'),t('岩','Rock'),t('くぼみ','Hollow')]
 const split=a=>a.split==='fresh'?t('独立評価','Fresh'):t('難条件','Stress')
 const candidate=t('候補','Candidate'),reject=t('除外','Exclude')
 const verdict=out=>out?reject:candidate
 const match=(item,out)=>out===correct(item)?t('一致','Match'):out?t('過剰除外','False exclusion'):t('見逃し','Miss')
 const modes={
  linear:t('線形','Linear'),single:t('非線形 1 セル','1 nonlinear cell'),
  sparse1:t('各板の 1 % が非線形','1% nonlinear per plate'),sparse5:t('各板の 5 % が非線形','5% nonlinear per plate'),
  full:t('全セル非線形','All nonlinear'),boostlinear:t('強調 ＋ 線形','Boost + linear'),
  boostsingle:t('強調 ＋ 非線形 1 セル','Boost + 1 nonlinear cell'),boost5:t('強調 ＋ 各板の 5 % が非線形','Boost + 5% nonlinear per plate')}
 const info=t('仕組みと限界','How it works'),settings=t('設定','Settings'),edit=t('セルを編集','Edit cell')
 const choose=t('例を選ぶ','Examples'),stats=t('全体の成績','All results')
 const plate=t('板','Plate '),total=DB.items.length
 let opts=defaults(),index=0,layer=0,cell=189,result,frame,answers=[]
 const model=()=>opts.mode+'_'+opts.seed
 const run=item=>Sim.calc(item,model(),opts)
 const changed=l=>Object.keys(opts.edits).some(k=>k.startsWith(l+':'))
 const edited=t('変更あり','Edited')
 const enabled=l=>check('plate'+l,plate+(l+1)+(changed(l)?' · '+edited:''),opts.enabled[l])
 const names={settings,edit,choose,stats,info}
 root.innerHTML=`<style>${layout+terrainStyle}</style>
  <div class="lu-top">
   <h2>${t('波で判定する板の実験室','Wave plate lab')}</h2>
   <small class="lu-physical">${measured} ${t('なし','None')}</small>
   <div class="lu-nav">${button('settings',settings)}${button('edit',edit)}${button('stats',stats)}${button('info',info)}</div>
   ${button('close',t('閉じる','Close')+' ×')}
  </div>
  <div class="lu-body">
   <div class="lu-examples">
    ${button('prev','‹','lu-arrow')}<strong id="lu-case"></strong>${button('next','›','lu-arrow')}
    ${button('choose',choose)}${button('rock',t('岩の例 #139','Rock #139'))}
   </div>
   <div class="lu-model">${assume}<span id="lu-model"></span></div>
   <div class="lu-scene">
    <div id="lu-view"></div>
    <div class="lu-tools">
     ${button('home',t('視点を戻す','Reset view'))}${button('front',t('正面','Front'))}${button('top',t('真上','Top'))}
     <small>${t('中ドラッグか Alt＋左で回転 ・ 左で移動 ・ ホイールで拡大縮小','Middle or Alt + drag to rotate · Drag to pan · Scroll to zoom')}</small>
    </div>
   </div>
   <div class="lu-side">
    <div id="lu-result" aria-live="polite"></div>
    <div id="lu-terrain"></div>
   </div>
   <div class="lu-note">${t('未造形・未測定です。世界の時計は止まります。着陸や保存に影響せず、設定と編集は閉じると消えます。','No fabrication or measurements yet. World time is paused. Landings and saves are unaffected. Settings and edits are discarded on close.')}</div>
  </div>
  <dialog aria-labelledby="lu-title"><div class="lu-head"><h3 id="lu-title"></h3>${button('done',t('戻る','Back')+' ×')}</div>
   <div id="lu-pane"></div><div id="lu-live" aria-live="polite"></div></dialog>`
 $('button[data-lu=prev]').ariaLabel=t('前の例','Previous example')
 $('button[data-lu=next]').ariaLabel=t('次の例','Next example')
 const dlg=$('dialog'),pane=$('#lu-pane'),live=$('#lu-live')
 const view=createView($('#lu-view'),Sim,t,(l,i)=>{layer=l;cell=i;open('edit')},graphics)
 if(!view.is3D)$('.lu-tools').hidden=true

 function refresh(conditions=false){
  if(conditions)answers=[]
  const item=DB.items[index]
  result=run(item)
  const out=exclude(result),truth=correct(item),power=result.power
  $('#lu-case').innerHTML=`#${item.id} · ${types[item.cls]} <small>${split(item)}</small>`
  const changes=[]
  for(let l=0;l<8;l++){
   if(changed(l))changes.push(plate+(l+1)+' '+edited)
   if(l<opts.count&&!opts.enabled[l])changes.push(plate+(l+1)+' '+t('無効','off'))
  }
  if(!opts.nonlinear)changes.push(t('非線形の遮りなし','Nonlinear response off'))
  if(opts.quant)changes.push(opts.quant+t(' 段階',' phase levels'))
  $('#lu-model').textContent=[opts.frequency+' GHz',opts.count+t(' 枚',' plates'),t('学習時 ','Trained with ')+modes[opts.mode],
   t('種 ','Seed ')+opts.seed,t('現在の入力強調','Input boost ')+(opts.boost?t('あり','on'):t('なし','off')),...changes].join(' · ')
  $('#lu-result').innerHTML=`<div class="lu-verdict">${calc}<span>${t('板の判定','Plate decision')}</span>
   <strong>${verdict(out)}</strong><b class="${out===truth?'':'lu-error'}">${match(item,out)}</b></div>
   <div class="lu-power">${power.map((p,i)=>`<div>${verdict(i)}<b>${percent(p)}</b>
    <div><i style="width:${100*p/Math.max(...power,1e-20)}%"></i></div></div>`).join('')}</div>
   <small>${t('受信電力は総入力の割合。大きい方を採用します。','Power as a share of total input. The larger share sets the decision.')}</small>
   <div class="lu-answer">${t('正解（元地形）','Reference · ground truth')}<b>${verdict(truth)}</b>
    ${t('直接計算（観測）','Direct · observed heights')}<b>${verdict(direct(result))}</b></div>
   <small>${t('着陸の可否や成功確率を示すものではありません。','This does not give landing clearance or odds of success.')}</small>`
  terrainPanel($('#lu-terrain'),item,Sim.heights(item),result,t)
  view.update(result,opts)
  live.innerHTML=`${calc}<b>${verdict(out)}</b><span>${candidate} ${percent(power[0])}</span><span>${reject} ${percent(power[1])}</span>`
 }
 function selectCase(i){
  index=(i+total)%total
  if(dlg.open)dismiss()
  refresh()
 }
 function dismiss(){
  cancelAnimationFrame(frame)
  dlg.close()
 }
 function open(name){
  cancelAnimationFrame(frame)
  dlg.dataset.pane=name
  $('#lu-title').textContent=names[name]
  live.hidden=!['settings','edit'].includes(name)
  if(name==='choose')examples()
  if(name==='settings')config()
  if(name==='edit')editor()
  if(name==='info')pane.innerHTML=explanation(t,calc,assume,measured)
  if(name==='stats')statistics()
  dlg.showModal()
  dlg.scrollTop=0
  if(name==='choose')$('input[name=number]').focus()
 }
 // Keep only two decisions per case. A setting change invalidates the cache.
 // Interrupt between short batches, including when the user closes the dialog.
 function evaluateAll(done){
  let i=answers.length
  function advance(){
   const until=performance.now()+8
   while(i<total){
    const r=run(DB.items[i++])
    answers.push({wave:exclude(r),direct:direct(r)})
    if(performance.now()>=until)break
   }
   if(i===total)return done()
   $('#lu-progress').textContent=t('計算中 ','Calculating ')+i+' / '+total
   frame=requestAnimationFrame(advance)
  }
  frame=requestAnimationFrame(advance)
 }
 function examples(){
  const all=t('すべて','All')
  pane.innerHTML=`<div class="lu-filters">
   <label>${t('例の番号','Number')}<input type="search" name="number" inputmode="numeric" placeholder="#139"></label>
   ${select('class',t('正解','Reference'),{all,candidate,reject,...Object.fromEntries(types.map((v,i)=>['type'+i,v]))},'all')}
   ${select('match',t('板の判定','Plate decision'),{all,hit:t('一致','Match'),wrong:t('不一致','Mismatch'),miss:t('見逃し','Miss'),excess:t('過剰除外','False exclusion')},'all')}
   </div><div id="lu-progress"></div><div class="lu-list"></div>`
  filter()
  evaluateAll(filter)
 }
 function filter(){
  const num=$('[name=number]').value.normalize('NFKC').trim().replace(/^#/,'')
  const cls=$('[name=class]').value,m=$('[name=match]').value
  const ready=answers.length===total
  let count=0
  $('.lu-list').innerHTML=DB.items.map((item,i)=>{
   const truth=correct(item),out=answers[i]?.wave
   if(!String(item.id).includes(num))return ''
   if(cls!=='all'&&!(cls==='candidate'?!truth:cls==='reject'?truth:cls==='type'+item.cls))return ''
   if(m!=='all'&&(!ready||!({hit:out===truth,wrong:out!==truth,miss:truth&&!out,excess:!truth&&out})[m]))return ''
   count++
   return button('pick-'+i,`<b>#${item.id}</b><small>${split(item)}</small><span>${types[item.cls]}</span>
    <span class="${ready&&out!==truth?'lu-error':''}">${ready?match(item,out):'…'}</span>`,i===index?'sel':'')
  }).join('')
  if(ready)$('#lu-progress').innerHTML=calc+' '+count+' / '+total
 }
 function statistics(){
  pane.innerHTML='<div id="lu-progress" role="status"></div>'
  evaluateAll(()=>{
   const ratio=(n,d)=>`<b>${n} / ${d}</b> ${(100*n/d).toFixed(1)} %`
   const rows=['wave','direct'].map(k=>{
    let hit=0,miss=0,keep=0,unsafe=0
    DB.items.forEach((a,i)=>{
     const truth=correct(a),out=answers[i][k]
     if(truth)unsafe++
     if(out===truth)hit++
     if(!out)truth?miss++:keep++
    })
    return [ratio(hit,total),ratio(miss,unsafe),ratio(keep,total-unsafe)]
   })
   pane.innerHTML=`<div id="lu-summary">${calc} ${t('現在の設定・抜粋した 103 例','Current settings · 103 selected examples')}
    <table><thead><tr><th></th><th>${t('板','Plates')}</th><th>${t('直接計算','Direct')}</th></tr></thead>
    <tbody>${[t('一致','Matches'),t('見逃し','Misses'),t('候補を保持','Retained')].map((s,i)=>`<tr><th>${s}</th><td>${rows[0][i]}</td><td>${rows[1][i]}</td></tr>`).join('')}</tbody></table>
    <p>${t('一致は全例中の正答。見逃しは除外すべき地点を候補に残した割合、保持は基準内の地点を候補に残した割合です。','Matches use all examples. Misses are the share of excluded sites mistakenly kept. Retention is the share of sites within limits kept as candidates.')}</p>
    <p>${t('難しい例を含む抜粋です。元の評価全体の正答率とは別です。','This selection includes stress cases. It has a different distribution from the original evaluation.')}</p></div>`
  })
 }
 function distances(){
  gapLabel()
  $('#lu-gaps').innerHTML=list(opts.count+1,i=>range('gap'+i,
   (i?plate+i:t('送信','TX'))+' → '+(i===opts.count?t('受信','RX'):plate+(i+1)),opts.gaps[i]??opts.gap,10,50,.5,'mm'))
 }
 function gapLabel(){
  const custom=opts.gaps.slice(0,opts.count+1).some(x=>x!==opts.gap)
  $('[name=gap]').previousElementSibling.textContent=custom?t('区間別','Individual'):opts.gap+' mm'
 }
 function config(){
  pane.innerHTML=`${assume} ${t('学習済みの板を使います。変更しても再学習しません。','Uses trained plates. Changes do not retrain them.')}
   <div class="lu-fields lu-training">
    ${select('mode',t('学習方式','Training method'),modes,opts.mode)}
    ${select('seed',t('学習の種','Seed'),numbers(5,11),opts.seed)}
   </div>
   <small>${t('方式・種を変えるとセルの編集を消去し、方式どおりの入力強調に戻します。','Changing method or seed clears cell edits and restores the trained input boost.')}</small>
   <div class="lu-checks">${check('boost',t('入力の凹凸を強調','Boost input relief'),opts.boost)}
    ${check('nonlinear',t('非線形の遮りを有効にする','Enable nonlinear attenuation'),opts.nonlinear)}</div>
   <div class="lu-fields">${select('quant',t('位相の段数','Phase levels'),{0:t('連続','Continuous'),2:2,4:4,8:8,16:16,32:32},opts.quant)}
    ${select('count',t('板の枚数','Plates'),numbers(8),opts.count)}</div>
   <div class="lu-checks">${list(opts.count,enabled)}</div>
   <small>${t('無効な板にも波の通る窓は残ります。4 枚目からは未学習です。','Disabled plates keep their apertures. Plates after the third are untrained.')}</small>
   ${range('gain',t('入力電力','Input power'),opts.gain,.1,4,.1,'×')}
   ${range('frequency',t('周波数','Frequency'),opts.frequency,10,60,1,'GHz')}
   ${range('gap',t('全区間の間隔をそろえる','Set all gaps'),opts.gap,10,50,.5,'mm')}
   <details><summary>${t('区間ごとの間隔','Individual gaps')}</summary><small>${t('上のつまみを動かすと全区間を上書きします。','Moving the slider above replaces all individual gaps.')}</small><div id="lu-gaps"></div></details>
   ${button('reset',t('初期設定に戻す','Reset settings'))}`
  distances()
 }
 function editor(){
  pane.innerHTML=`<div class="lu-cell-select">${select('layer',plate,numbers(opts.count),layer+1)}
   ${select('row',t('行','Row'),numbers(20),Math.floor(cell/20)+1)}
   ${select('column',t('列','Column'),numbers(20),cell%20+1)}</div>
   <div class="lu-edit">
    <canvas id="lu-grid" width="400" height="400" role="img" aria-label="${t('板の位相','Plate phase')}"></canvas>
    <div>${assume} <strong id="lu-change"></strong>
     ${range('phase',t('位相','Phase'),0,0,360,.1,'°')}
     ${check('mask',t('強い波ほど遮る（非線形）','Attenuate stronger waves more'),false)}
     <p id="lu-actual"></p>
     <div class="lu-checks">${button('undo',t('このセルを戻す','Reset cell'))}${button('undoPlate',t('この板を戻す','Reset plate'))}</div>
    </div>
   </div>
   <small>${t('色は適用後の位相。× は非線形セル、白枠は選択中。板の無効化・段数・非線形の設定が優先されます。','Colour shows applied phase. × marks nonlinear cells. White outlines the selection. Plate, phase level and nonlinear settings take precedence.')}</small>`
  drawEditor()
 }
 function drawEditor(){
  const original=Sim.original(model(),layer,cell),c=opts.edits[layer+':'+cell]??original
  const L=result.layers[layer],degrees=a=>+(a*180/Math.PI).toFixed(1)
  const phase=$('[name=phase]')
  phase.value=degrees(c.phase)
  phase.previousElementSibling.textContent=phase.value+' °'
  $('[name=mask]').checked=!!c.mask
  $('#lu-change').textContent=plate+(layer+1)+(changed(layer)?' · '+edited:'')+(opts.enabled[layer]?'':' · '+t('無効','off'))
  $('#lu-actual').innerHTML=calc+' '+t('適用位相 ','Phase ')+degrees(L.phase[cell])+'°<br>'+t('電力透過率 ','Transmission ')+(100*L.trans[cell]).toFixed(2)+' %'
  const ctx=$('#lu-grid').getContext('2d')
  ctx.clearRect(0,0,400,400)
  for(let i=0;i<400;i++){
   const x=i%20*20,y=Math.floor(i/20)*20,p=L.phase[i]/(2*Math.PI)
   ctx.fillStyle=`hsl(${30+p*12} 65% ${28+p*53}%)`
   ctx.fillRect(x,y,19,19)
   if(L.mask[i]){
    ctx.fillStyle='#151a17';ctx.font='bold 18px Arial';ctx.fillText('×',x+4,y+16)
   }
  }
  ctx.strokeStyle='#fff';ctx.lineWidth=4
  ctx.strokeRect(cell%20*20+2,Math.floor(cell/20)*20+2,16,16)
 }
 function updateInput(e){
  const el=e.target,k=el.name
  if(!k)return
  const v=el.type==='checkbox'?el.checked:k==='mode'?el.value:Number(el.value)
  if(el.type==='range')el.previousElementSibling.textContent=v+' '+el.dataset.unit
  if(dlg.dataset.pane==='choose')return filter()
  if(dlg.dataset.pane==='edit'){
   if(k==='layer')layer=v-1
   else if(k==='row'||k==='column')cell=(+$('[name=row]').value-1)*20+Number($('[name=column]').value)-1
   else{
    const key=layer+':'+cell
    const c=opts.edits[key]??=Sim.original(model(),layer,cell)
    if(k==='phase')c.phase=v*Math.PI/180
    else c.mask=+v
    refresh(true)
   }
   return drawEditor()
  }
  if(k.startsWith('plate'))opts.enabled[+k.slice(5)]=v
  else if(/^gap\d/.test(k)){opts.gaps[+k.slice(3)]=v;gapLabel()}
  else opts[k]=v
  if(k==='gap'){opts.gaps=[];distances()}
  if(k==='mode'||k==='seed'){
   opts.edits={}
   opts.boost=!!DB.models[model()].boost
  }
  if(['count','mode','seed'].includes(k)){
   layer=Math.min(layer,opts.count-1)
   config()
   $('[name='+k+']').focus()
  }
  refresh(true)
 }
 function action(e){
  if(e.target.id==='lu-grid'){
   const r=e.target.getBoundingClientRect()
   const at=f=>Math.min(19,Math.max(0,Math.floor(f*20)))
   cell=20*at((e.clientY-r.top)/r.height)+at((e.clientX-r.left)/r.width)
   $('[name=row]').value=Math.floor(cell/20)+1
   $('[name=column]').value=cell%20+1
   return drawEditor()
  }
  const k=e.target.closest('button')?.dataset.lu
  if(!k)return
  if(k in names)return open(k)
  if(k==='close')return close()
  if(k==='done')return dismiss()
  if(k==='prev'||k==='next')return selectCase(index+(k==='prev'?-1:1))
  if(k==='rock')return selectCase(DB.items.findIndex(a=>a.id===139&&a.split==='fresh'))
  if(k.startsWith('pick-'))return selectCase(+k.slice(5))
  if(['home','front','top'].includes(k))return view.camera(k)
  if(k==='reset'){
   opts=defaults();layer=0;cell=189;config();refresh(true)
   $('[name=mode]').focus()
  }
  if(k==='undo'||k==='undoPlate'){
   for(const key of Object.keys(opts.edits)){
    if(k==='undo'?key===layer+':'+cell:key.startsWith(layer+':'))delete opts.edits[key]
   }
   refresh(true);drawEditor()
  }
 }
 function keydown(e){
  e.stopPropagation()
  if(dlg.open||e.altKey||e.ctrlKey||e.metaKey)return
  if(e.key==='Escape'){e.preventDefault();close()}
  if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
   e.preventDefault();selectCase(index+(e.key==='ArrowLeft'?-1:1))
  }
 }
 root.addEventListener('click',action)
 root.addEventListener('keydown',keydown)
 root.addEventListener('input',updateInput)
 dlg.addEventListener('cancel',()=>cancelAnimationFrame(frame))
 refresh()
 root.dataset.ready=view.is3D?'3d':'2d'
 $('[data-lu=choose]').focus({preventScroll:true})
 return ()=>{cancelAnimationFrame(frame);if(dlg.open)dlg.close();view.dispose()}
}

function explanation(t,calc,assume,measured){
 return `<div class="lu-guide">
 <p>${t('別プロジェクト「LUNA 60 3D」の計算を使い、波の重なりで合成地形を候補と除外に分ける実験です。','This experiment uses the separate LUNA 60 3D project to sort synthetic terrain into candidates and exclusions using wave interference.')}</p>
 <h4>${calc} ${t('高さから波へ','From heights to waves')}</h4>
 <p>${t('観測した高さを送信面で波のずれ（位相）に変えます。入力強調は平面から外れた所の波を強めます。板の小さな区画（セル）で位相をずらすと、波は強め合ったり弱め合ったりします。','The transmitter converts observed heights into phase shifts. Boost raises the amplitude where heights deviate from a fitted plane. Small cells in each plate shift the waves so they reinforce or cancel each other.')}</p>
 <p>${t('セルを押して位相を変えると、受信電力の変化を試せます。断面は中央近くの行か列です。強さの色は面ごとの相対値で、板の色と凹凸は位相を示します。','Select a cell and change its phase to compare power. The section follows a central row or column. Intensity colours are relative to each plane. Plate colour and relief show phase.')}</p>
 <p>${t('左右キーで例を切り替えます。立体図の上で中ドラッグか Alt＋左ドラッグ、図を選んで Alt＋矢印、または指 2 本で回転します。','Left and right arrows change examples. Rotate with middle drag, Alt + drag or two fingers. With the 3D view focused, use Alt + arrows.')}</p>
 <h4>${assume} ${t('学習時の条件','Training conditions')}</h4>
 <ul><li>${t('10 m 四方の地形から 0.5 m ごとに 20 × 20 点を観測。傾き 5° 以上か平面からの最大のずれ 30 cm 以上で除外。','20 × 20 samples, 0.5 m apart on a 10 m square. Exclude at 5° slope or 30 cm maximum deviation from the plane, including equality.')}</li>
 <li>${t('60 GHz、50 mm 角の板 3 枚。各板 20 × 20 セル、刻み 2.5 mm、間隔 25 mm。間隔は表示上 1.6 倍。','60 GHz, three 50 mm square plates, 20 × 20 cells each, 2.5 mm pitch. Gaps of 25 mm appear at 1.6× scale.')}</li>
 <li>${t('レイリー・ゾンマーフェルトのスカラー回折で前進波を計算。通常の電力透過率は 0.95、非線形セルは強さ I に応じて','Forward waves use scalar Rayleigh–Sommerfeld diffraction. Power transmission is 0.95, or for a nonlinear cell at intensity I,')} 0.95 − 0.90 I³ / (I³ + 0.064).</li></ul>
 <h4>${calc} ${t('見逃しと限界','Misses and limits')}</h4>
 <p>${t('元の新規評価（2,400 地点、5 試行平均）で、2 枚目の 1 セルだけを非線形にしたときの正答率は 70.13 %、電子的な強調つきで 94.82 %。同じ観測から傾きとずれを直接計算する方が正確でした（98.46 %）。#139 の岩のように観測点の間の特徴を見逃します。まずセンサーで特徴を捉える必要があります。','On 2,400 fresh sites, one nonlinear cell on the second plate averaged 70.13% accuracy over five runs, or 94.82% with electronic boost. Direct calculation from the same observations was more accurate at 98.46%. A rock between samples can escape both methods, as in #139. Sensors must capture the feature first.')}</p>
 <h4>${measured} ${t('なし','None')}</h4>
 <p>${t('造形も測定も未実施です。比誘電率などの材料特性は未確認で、表示から厚さは決まりません。月での製造や着陸の安全性は検証していません。試験片の 3D 電磁場比較（FDTD）は含みません。','No plates have been printed or tested. Material properties such as relative permittivity remain unknown. The display cannot specify thickness. Lunar fabrication and landing safety are unverified. The 3D electromagnetic comparison of test pieces (FDTD) is omitted.')}</p></div>`
}
