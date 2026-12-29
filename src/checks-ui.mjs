// The screens of the system tests: the list, the sheet of one test, and the
// guide that stays in view while a test runs. Only a page served together with
// the debug saves makes this desk (serve-vr.mjs --checks).
import {tests,testOf,scenes,sceneOf,ranks,manners,headsetSetup} from './checks-list.mjs'
import {verdicts,freshRun,readRun,stepNow,tick,pressed,moments,slower,nextTest,goesOn,count,usedBy,sheets} from './checks.mjs'
import {fold,expanded,restoreSections} from './panel.mjs'

const KEY='lrfs.check',PLACE='lrfs.checkGuide'
// Before the desk itself: whether there is one, and whether a test goes on
// after a reload, for the game reads its save early.
export const keptTest=()=>document.querySelector('meta[name=debug-saves]')?{slot:readRun(sessionStorage.getItem(KEY))?sessionStorage:null}:null
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'})[c])
const rich=s=>esc(s).replace(/\*([^*]+)\*/g,'<b>$1</b>')
const list=(items,tag='ul')=>'<'+tag+'>'+items.map(s=>'<li>'+rich(s)+'</li>').join('')+'</'+tag+'>'
const span=s=>{s=Math.max(0,Math.ceil(s));const h=Math.floor(s/3600),m=Math.floor(s/60)%60;return (h?h+'時間':'')+(h||m?m+'分':'')+(h?'':s%60+'秒')}

// host: what the desk needs from the game (see game.mjs).
export function checkDesk(host){
 const {D,button,ico}=host
 let run=readRun(sessionStorage.getItem(KEY)),saves=null,results={},trouble='',reading='',tab='tests',hits=[],shownStep='',card=null,parts={},ring=null,busy=false
 const text=D
 const keepRun=()=>{try{if(run)sessionStorage.setItem(KEY,JSON.stringify(run));else sessionStorage.removeItem(KEY)}catch{}}
 // The mission of a test lives in the tab, apart from the saved mission.
 const emptySlot=()=>{for(const k of Object.keys(sessionStorage))if(/^lrfs\d+\.world$/.test(k))sessionStorage.removeItem(k)}
 const mark=id=>results[id]?'<i class="verdict '+results[id].verdict+'">'+D(...verdicts[results[id].verdict])+'</i>':'<i class="verdict">'+text('To do','未実施')+'</i>'
 async function talk(o){
  const r=await fetch('/checks/',o?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(o)}:{cache:'no-store'})
  if(!r.ok)throw Error((await r.json().catch(()=>({}))).error||r.status)
  return r.json()
 }
 const ready=talk().then(o=>{saves=o.saves;results=o.results||{}},error=>{
  saves=[];trouble=text('The black window of the game does not answer. Start it again.','ゲームの黒い窓から返事がありません。start-checks.cmd を開き直してください。');console.warn('Checks',error)
 }).then(()=>{if(/^checks?$/.test(host.modal))host.dialog(host.modal);refresh()})

 // ---- screens ----
 const row=id=>{
  const t=testOf(id)
  return '<button type="button" class="checkRow" data-key="check:open:'+id+'"><b>'+id+'</b><span>'+esc(t.name)+'<small>'+esc(sceneOf(t.scene).name)+(t.wait==='なし'?'':'　待ち '+t.wait)+(t.headset?'　Quest 3':'')+'</small></span>'+mark(id)+'</button>'
 }
 function listing(){
  const n=count(results),next=nextTest({test:''},results)
  const head='<p>'+text('Try the game from saves made for testing. Your own mission is not touched.','用意した場面から始めて、手順と合格の条件を見ながら確かめます。ふだんのセーブは変わりません。')+
    (D(true,false)?' <small>The texts of the tests are in Japanese.</small>':'')+'</p>'+(trouble?'<p class="refused">'+esc(trouble)+'</p>':'')+
   '<div class="checkCount"><b>'+(n.all-n.left)+' / '+n.all+'</b><span class="pass">'+D(...verdicts.pass)+' '+n.pass+'</span><span class="fail">'+D(...verdicts.fail)+' '+n.fail+'</span><span class="hold">'+D(...verdicts.hold)+' '+n.hold+'</span><i style="--part:'+((n.all-n.left)/n.all).toFixed(3)+'"></i></div>'+
   '<nav class="neighbours">'+button('check:tab:tests',text('Tests ','試験項目 ')+tests.length,tab==='tests'?'sel':'')+button('check:tab:scenes',text('Saves only ','場面だけを開く ')+scenes.length,tab==='scenes'?'sel':'')+'</nav>'
  if(tab==='scenes')return head+'<p>'+text('Opens a save without a test.','試験をせずに、その場面で自由に遊んで確かめます。選ぶたびに最初の状態に戻ります。')+'</p><div lang="ja">'+
   [...new Set(scenes.map(s=>s.group))].map(g=>'<h3>'+g+'</h3><div class="checkRows">'+scenes.filter(s=>s.group===g).map(s=>
    '<button type="button" class="checkRow scene" data-key="check:scene:'+s.id+'"'+(saves?.includes(s.id)?'':' disabled')+'><span>'+esc(s.name)+'<small>'+esc(s.text)+'</small></span></button>').join('')+'</div>').join('')+'</div>'
  return head+(next?'<div class="row wrap">'+button('check:open:'+next,ico('play')+text('Next: ','次に見る試験：')+next+'　'+esc(testOf(next).name),'hot')+'</div>':'<p><b>'+text('Every test has a result.','すべての試験に結果が付きました。')+'</b></p>')+
   '<div lang="ja">'+['A','B','C'].map(r=>{
    const rows='<div class="checkRows">'+ranks[r].order.map(row).join('')+'</div>'
    return '<h3>'+ranks[r].name+'　'+ranks[r].order.length+'件</h3><p>'+ranks[r].text+'</p>'+rows}).join('')+
   fold('checkManners','不具合と間違えやすい表示',list(manners))+fold('checkHeadset','VR の準備（Quest 3）',list(headsetSetup,'ol'))+'</div>'
 }
 function sheet(id){
  const t=testOf(id),s=sceneOf(t.scene),r=results[id],on=run?.test===id
  const missing=saves&&scenes.includes(s)&&!saves.includes(s.id)
  return '<div class="checkSheet" lang="ja"><p class="checkFacts"><span>優先順位 <b>'+t.rank+'</b></span><span>場面 <b>'+esc(s.name)+'</b></span><span>待ち時間 <b>'+t.wait+'</b></span>'+(t.headset?'<span><b>Quest 3 が必要</b></span>':'')+'<span>結果 '+mark(id)+'</span></p>'+
   (t.focus?'<div class="checkFocus"><b>重点的に見る所</b><p>'+rich(t.focus)+'</p>'+(t.why?'<small>'+rich(t.why)+'</small>':'')+'</div>':'')+
   '<p>'+esc(s.text)+(t.after?'　試験 '+t.after+' の続きから始められます。':'')+'</p>'+
   '<h3>手順</h3>'+list(t.steps.map(s=>s.text),'ol')+'<h3>合格の条件</h3>'+list(t.pass)+
   (t.at.length?'<h3>速さを落として見る所</h3>'+list(t.at.map(([,from,,,where,what])=>'始めてから '+span(from)+'　'+what+'　（'+where+'）')):'')+
   (t.notes.length?'<h3>不具合ではないこと</h3>'+list(t.notes):'')+
   (t.headset?fold('checkHeadset','VR の準備（Quest 3）',list(headsetSetup,'ol')):'')+
   (r?'<h3>前回の結果</h3><p>'+mark(id)+'　'+new Date(r.at).toLocaleString('ja-JP')+(r.clock?'　経過 '+esc(r.clock):'')+'</p>'+(r.memo?'<p class="checkMemo">'+esc(r.memo)+'</p>':''):'')+
   (missing?'<p class="refused">この場面のセーブが private/debug-saves/saves にありません。</p>':'')+
   '</div><div class="row wrap">'+button('check:list',text('All tests','一覧へ'))+
   (run&&!on&&goesOn(run,id)&&host.world?button('check:goon:'+id,text('Go on from here','いまの続きで始める')):'')+
   button('check:start:'+id,(on?text('Start over','最初の状態からやり直す'):text('Start this test','この試験を始める'))+ico('go'),'hot',!!missing)+'</div>'
 }

 // ---- the guide beside the game ----
 const headline=()=>{
  const t=testOf(run.test)
  return '<div class="checkTitle"><span class="cap">'+(t?'試験 '+t.id+'　優先順位 '+t.rank:'デバッグ用の場面')+'</span><strong>'+esc(t?t.name:sceneOf(run.scene).name)+'</strong></div>'+
   '<button type="button" data-key="check:fold" aria-expanded="'+!run.small+'" title="'+(run.small?text('Open','開く'):text('Fold','たたむ'))+'" aria-label="'+(run.small?text('Open the guide','案内を開く'):text('Fold the guide','案内をたたむ'))+'">'+(run.small?'＋':'－')+'</button>'
 }
 const steps=()=>{
  const t=testOf(run.test)
  if(!t)return '<p>'+esc(sceneOf(run.scene).text)+'</p>'+(usedBy(run.scene).length?'<p>この場面を使う試験：</p><div class="checkRows">'+usedBy(run.scene).map(t=>row(t.id)).join('')+'</div>':'')
  const now=stepNow(run)
  return (t.focus?'<div class="checkFocus"><b>重点的に見る所</b><p>'+rich(t.focus)+'</p></div>':'')+
   '<h4>手順</h4><div class="checkSteps">'+t.steps.map((s,i)=>'<button type="button" role="checkbox" aria-checked="'+run.done.includes(i)+'" class="'+(i===now?'now':'')+'" data-key="check:tick:'+i+'"><i>'+(run.done.includes(i)?'✓':i+1)+'</i><span>'+rich(s.text)+'</span></button>').join('')+'</div>'
 }
 const timing=()=>{
  const all=moments(run,host.world?.t)
  if(!all.length)return ''
  return '<h4>速さを落として見る所</h4>'+all.map(m=>'<div class="checkMoment '+m.state+'"><b>'+(m.state==='wait'?'始めてから '+span(m.from):m.state==='later'?'あと '+span(m.left)+'（ゲーム内）':m.state==='now'?'いま':'済み')+'</b><span>'+rich(m.what)+'<small>'+rich(m.where)+'</small></span></div>').join('')
 }
 const criteria=()=>{
  const t=testOf(run.test)
  return t?'<h4>合格の条件</h4>'+list(t.pass)+(t.notes.length?fold('checkNotes','不具合ではないこと',list(t.notes)):'')+
   fold('checkManners','不具合と間違えやすい表示',list(manners))+(t.headset?fold('checkHeadset','VR の準備（Quest 3）',list(headsetSetup,'ol')):''):''
 }
 const foot=()=>{
  const t=testOf(run.test),r=results[run.test],next=t?nextTest(run,results):'',on=next&&goesOn(run,next)&&host.world
  return (t?'<div class="checkVerdicts" role="group" aria-label="'+text('Result','結果')+'">'+Object.entries(verdicts).map(([k,name])=>'<button type="button" data-key="check:result:'+k+'" aria-pressed="'+(r?.verdict===k)+'" class="'+k+(r?.verdict===k?' sel':'')+'">'+D(...name)+'</button>').join('')+'</div>':'')+
   (trouble?'<p class="refused">'+esc(trouble)+'</p>':'')+
   '<div class="checkGo">'+button('check:list',text('All tests','一覧'))+button('check:start:'+(run.test||'scene/'+run.scene),text('Start over','最初から'))+
   (next?button((on?'check:goon:':'check:open:')+next,(on?text('Go on: ','続けて '):text('Next: ','次へ '))+next+ico('go'),r?'hot':'',false,esc(testOf(next).name)):'')+
   button('check:leave',text('End','終える'))+'</div>'
 }
 function build(){
  host.root.insertAdjacentHTML('beforeend','<aside id="checkGuide" lang="ja" aria-label="'+text('Guide of the test','試験の案内')+'"><div class="checkHead"></div><div class="checkBody"><div></div><div></div><div></div></div><label class="checkNote"><span></span><textarea rows="1" maxlength="4000"></textarea></label><div class="checkFoot"></div></aside>')
  card=host.root.querySelector('#checkGuide')
  const [a,b,c]=card.querySelector('.checkBody').children
  parts={head:card.querySelector('.checkHead'),steps:a,timing:b,criteria:c,foot:card.querySelector('.checkFoot')}
  const memo=card.querySelector('textarea')
  memo.addEventListener('input',()=>{run={...run,memo:memo.value};keepRun()})
  // A remark written after the verdict belongs to it too.
  memo.addEventListener('change',()=>{if(results[run?.test])judge(results[run.test].verdict)})
  for(const type of ['keydown','keyup'])card.addEventListener(type,e=>{if(e.target===memo){if(e.key==='Escape')memo.blur();e.stopPropagation()}})
  card.addEventListener('wheel',e=>e.stopPropagation(),{passive:true})
  // The next key press is for the game, not for the button just used.
  card.addEventListener('click',e=>{const b=e.target.closest('button');if(b&&e.detail)b.blur()})
  drag(parts.head)
  place()
 }
 let place=()=>{}
 function drag(bar){
  let at=null
  try{at=JSON.parse(localStorage.getItem(PLACE))}catch{}
  if(!(at?.x>=0&&at?.y>=0))at=null
  place=()=>{
   card.classList.toggle('home',!at)
   if(!at){card.style.left=card.style.top='';return}
   card.style.left=Math.max(0,Math.min(innerWidth-120,at.x*innerWidth))+'px'
   card.style.top=Math.max(0,Math.min(innerHeight-60,at.y*innerHeight))+'px'
  }
  bar.addEventListener('pointerdown',e=>{
   if(e.target.closest('button')||e.button)return
   const r=card.getBoundingClientRect(),dx=e.clientX-r.x,dy=e.clientY-r.y,box=card.offsetParent?.getBoundingClientRect()||{x:0,y:0}
   bar.setPointerCapture(e.pointerId);e.preventDefault()
   const move=e=>{at={x:Math.max(0,e.clientX-dx-box.x)/innerWidth,y:Math.max(0,e.clientY-dy-box.y)/innerHeight};place()}
   bar.addEventListener('pointermove',move)
   bar.addEventListener('lostpointercapture',()=>{bar.removeEventListener('pointermove',move);try{localStorage.setItem(PLACE,JSON.stringify(at))}catch{}},{once:true})
  })
  bar.addEventListener('dblclick',()=>{at=null;place();try{localStorage.removeItem(PLACE)}catch{}})
  addEventListener('resize',()=>card&&place())
 }
 const put=(name,html)=>{
  const e=parts[name]
  if(e.shown===html)return false
  const open=expanded(e)
  e.innerHTML=e.shown=html;restoreSections(e,open)
  return true
 }
 function refresh(){
  if(host.u.helmet)host.u.helmet.pages=run?sheets(run,D(false,true)):null
  if(!run){card?.remove();card=null;ring?.remove();ring=null;return}
  if(host.stage.xr)return
  if(!card?.isConnected)build()
  card.classList.toggle('small',run.small)
  put('head',headline());put('steps',steps());put('timing',timing());put('criteria',criteria());put('foot',foot())
  const memo=card.querySelector('textarea'),label=card.querySelector('.checkNote span')
  card.querySelector('.checkNote').hidden=!run.test
  label.textContent=text('Remark','気づいたこと');memo.placeholder=text('Time, speed, what you saw','例：10× の時、2分ごろに画面が止まった')
  if(document.activeElement!==memo&&memo.value!==run.memo)memo.value=run.memo
  // Keep the step at hand in view, but only when it has changed.
  const step=run.test+'/'+stepNow(run)
  if(step!==shownStep){shownStep=step;hits=[];brought={};wandered=false;parts.steps.querySelector('.now')?.scrollIntoView({block:'nearest'})}
  if(card.classList.contains('home'))beside()
 }
 // The usual place is the left edge, right of a card that is already there.
 function beside(){
  let x=0
  for(const id of ['firstSteps','lesson','challengeGoal','orderQueue','ryWork']){
   const e=document.getElementById(id),r=e?.checkVisibility()?e.getBoundingClientRect():null
   if(r?.width&&r.left<innerWidth/3&&r.right<innerWidth/2)x=Math.max(x,r.right+8)
  }
  const left=host.world&&x?Math.round(x)+'px':''
  if(card.style.left!==left)card.style.left=left
 }

 // ---- the ring round the next button ----
 const seen=e=>{
  const b=e.getBoundingClientRect()
  if(!b.width||e.disabled||e.closest('#checkGuide'))return null
  const top=document.elementFromPoint(b.x+b.width/2,b.y+Math.min(b.height/2,30))
  return top&&(e.contains(top)||top===ring)?b:null
 }
 const folds=(key,open)=>[...host.root.querySelectorAll(':is(#modal,#inspect) summary')].filter(e=>e.textContent.includes(key.slice(1))&&e.parentElement.open===open)
 const buttons=key=>key[0]==='@'?folds(key,false):
  [...host.root.querySelectorAll('[data-key="'+CSS.escape(key)+'"]')]
 // The way to a button is shown by scrolling, until the player scrolls.
 let brought={},wandered=false
 for(const type of ['wheel','touchmove','keydown'])addEventListener(type,()=>{wandered=true},{passive:true,capture:true})
 function target(){
  const s=testOf(run?.test)?.steps[stepNow(run)]
  if(!s?.keys.length||run.small||host.stage.xr)return null
  // The way to a button: the last one of it that can be seen is next.
  for(let i=s.keys.length-1;i>=0;i--){
   const key=s.keys[i]
   if(s.later.includes(i)&&!hits.includes(s.keys[i-1]))continue
   for(const e of buttons(key)){
    const b=seen(e)
    if(b)return b
    // In an open window or panel but scrolled away. Some lists go back to
    // their top once more after they open.
    if(e.closest('#modal,#inspect')&&e.checkVisibility()&&!e.disabled&&(brought[key]?brought[key]<8&&!wandered:true)){
     brought[key]=(brought[key]||0)+1
     e.scrollIntoView({block:'center'})
     return null
    }
   }
  }
  return null
 }
 function circle(){
  const b=target()
  if(!b){ring?.remove();ring=null;return}
  if(!ring){ring=document.createElement('div');ring.className='guideRing checkRing';document.body.append(ring)}
  const css='left:'+(b.x-6)+'px;top:'+(b.y-6)+'px;width:'+(b.width+12)+'px;height:'+(b.height+12)+'px'
  if(ring.at!==css)ring.style.cssText=ring.at=css
 }
 // By the clock of the wall: the guide also lives on the title, in the film
 // and behind an open window, where the game draws nothing.
 setInterval(()=>{
  if(!run||document.hidden&&!host.stage.xr)return
  if(host.world&&run.test){
   const slow=slower(run,host.world.t,host.speed)
   if(slow){run=slow.run;keepRun();host.press('speed:'+slow.to)}
  }
  // A step may end with a fold, which is no button of the game.
  const last=testOf(run.test)?.steps[stepNow(run)]?.keys.at(-1)
  if(last?.[0]==='@'&&folds(last,true).length)press(last)
  refresh();circle()
 },150)

 // ---- running a test ----
 // Every button of the game passes here before it does its work.
 function press(key){
  if(!run?.test)return
  hits.push(key);brought={};wandered=false
  const next=pressed(run,key,host.world?.t)
  if(next!==run){run=next;keepRun()}
 }
 async function begin(next){
  if(busy||host.occupied)return
  busy=true
  try{
   run=next;hits=[];shownStep='';brought={};wandered=false;trouble=''
   keepRun();emptySlot();host.plain(true)
   if(run.scene==='title'||run.scene==='moonwalk'){
    host.home()
    refresh()
    if(run.scene==='moonwalk')await host.launch({baseStart:'moonwalk'})
    return
   }
   const s=sceneOf(run.scene)
   await host.open(s.name,async()=>{
    const r=await fetch('/checks/saves/'+s.id,{cache:'no-store'})
    if(!r.ok)throw Error(s.id+' '+r.status)
    return new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).text()
   })
  }catch(error){
   console.error(error)
   trouble=text('This save could not be opened.','この場面を開けませんでした。')
   run=null;keepRun();host.home();host.dialog('checks')
  }finally{busy=false;refresh()}
 }
 function leave(){
  run=null;hits=[]
  keepRun();emptySlot()
  host.plain(false);host.home();refresh()
  host.dialog('checks')
 }
 async function judge(verdict){
  const id=run.test,old=results[id]
  results={...results,[id]:{verdict,memo:run.memo,at:new Date().toISOString(),clock:host.clock}}
  refresh()
  try{
   results=(await talk({id,verdict,memo:run.memo,clock:host.clock,speed:host.world?host.speed+'×':'',build:host.build,done:run.done})).results
   trouble=''
  }catch(error){
   // Do not show a result that is not on file.
   results={...results};if(old)results[id]=old;else delete results[id]
   trouble=text('The result could not be saved. Is the black window still open?','結果を保存できませんでした。黒い窓が開いているか確かめて、もう一度押してください。')
   console.warn('Checks',error)
  }
  refresh()
 }
 refresh()
 return {
  ready,refresh,
  get run(){return run},
  // Where the mission is kept while a test runs.
  get slot(){return run?sessionStorage:null},
  title:(k)=>k==='checks'?text('Debug saves','デバッグ用セーブデータ'):reading+'　'+testOf(reading).name,
  html:k=>k==='checks'?listing():sheet(reading),
  press,
  action(name,value){
   if(name==='list'||name==='tab'){if(value)tab=value;return host.dialog('checks')}
   if(name==='open'&&testOf(value)){reading=value;return host.dialog('check')}
   if(name==='start'&&value?.startsWith('scene/'))return begin(freshRun({scene:value.slice(6)}))
   if(name==='scene'&&sceneOf(value))return begin(freshRun({scene:value}))
   if(name==='start'&&testOf(value))return begin(freshRun({test:value,scene:testOf(value).scene}))
   if(!run)return
   if(name==='goon'&&goesOn(run,value)){run={...freshRun({test:value,scene:run.scene}),small:run.small};keepRun();if(/^checks?$/.test(host.modal))host.back();return refresh()}
   if(name==='leave')return leave()
   if(name==='fold')run={...run,small:!run.small}
   else if(name==='tick')run=tick(run,Number(value))
   else if(name==='result'&&Object.hasOwn(verdicts,value)&&run.test)return judge(value)
   keepRun();refresh()
  }
 }
}
