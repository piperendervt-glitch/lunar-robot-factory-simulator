// Developer-only UI and session. The mission slot is a source, never a
// destination. No tag, image or headset state is attached to that slot.
import * as T from 'three'
import styles from './debug.css'
import {command} from './sim.mjs'
import {debugStarts,debugWorld} from './debug-suit.mjs'
import {debugStore,packWorld,worldFile} from './debug-store.mjs'
import {debugLabels} from './debug-keyboard.mjs'
import {debugView,screenshot} from './debug-view.mjs'
import {makeTag} from './debug-target.mjs'

const escape=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const button=(key,text,css='')=>'<button type="button" data-debug="'+key+'" class="'+css+'">'+escape(text)+'</button>'

export function debugMode({ja,D,stage,u,readSlot,start,exit,stop}){
 const style=document.createElement('style'),root=document.createElement('div')
 style.textContent=styles
 root.id='debugPanel'
 document.head.append(style)
 document.body.append(root)
 const hud=document.getElementById('hud')
 hud.inert=true
 const labels=debugLabels(ja),starts=debugStarts(D)
 const title=D('Developer mode','開発者モード'),listTitle=D('Tags','タグ一覧')
 const close=button('close',D('Close','閉じる'))
 const name=t=>t.target.name[ja?'ja':'en']
 const get=s=>root.querySelector(s)
 let w,worldName,startId,session,screen,draft,assets,shot,busy=false,all=false,returnTo,view
 let status='',alive=true,entering=false,wasInside=false,resting=false
 const store=debugStore(refresh)
 const storage=()=>store.online&&!store.dirty()?D('Connected to PC','PC に接続中'):D('Browser only','ブラウザの中だけ')
 const speedText=()=>D('Walk ','歩く速さ ')+w.crew.eva.speed+'×'
 const suffix=()=>'<output role="status"></output>'
 function message(s){
  status=s
  if(get('output'))get('output').textContent=s
  if(stage.xr)view?.board.message(s)
 }
 function flags(){
  if(view)view.setFlags([...store.tags().filter(t=>t.startId?t.startId===startId:t.start===worldName),...(assets?[draft]:[])])
 }
 function refresh(sent){
  if(!alive)return
  flags()
  if(screen==='list')listing()
  if(sent)message(D('Saved on PC','PC に保存しました'))
  else if(!status||status===D('Browser only','ブラウザの中だけ'))message(storage())
 }
 function panel(key,heading,content){
  screen=key
  stop()
  root.innerHTML='<div class="debugShade"><section role="dialog" aria-modal="true" aria-labelledby="debugTitle"><div class="spread"><h2 id="debugTitle">'+
   escape(heading)+'</h2>'+(key==='edit'?'':close)+'</div>'+content+suffix()+'</section></div>'
  get('output').textContent=status||storage()
 }
 function choose(){
  const mission=D('My saved mission (copy)','保存してある自分のミッション（複製）')
  panel('choose',title,'<p>'+D('Walk outside in an unlimited suit. Changes here stay in a copy.','制限のない宇宙服で外に立ちます。使うのは複製です。ふだんの保存は変わりません。')+'</p>'+
   '<label>'+D('Starting world','始まりの世界')+'<select name="start">'+
   starts.map(s=>'<option value="'+s.id+'">'+s.name+' · '+D('Day '+s.day,s.day+' 日目')+'</option>').join('')+
   '<option value="saved" '+(readSlot().world?'':'disabled')+'>'+mission+'</option>'+
   '<option value="file">'+D('Save file','保存ファイル')+'</option></select></label>'+
   '<label>'+D('Or choose a save','保存ファイルから開く')+' (.json / .json.gz)<input type="file" accept=".json,.gz" name="file"></label>'+
   '<div class="flex wrap">'+button('start',D('Walk on this screen','この画面で歩く'),'hot')+
   button('startVR',D('Enter in VR','VR で入る'))+button('list',listTitle)+'</div>'+
   '<small>'+D('Quest Link · Start Link on the headset first. On screen, use WASD, drag to look and click to tag.',
   'Quest 3 は先に Quest Link を起動してください。画面では WASD で歩き、ドラッグで見回し、クリックでタグを付けます。')+'</small>')
  get('[name=file]').onchange=()=>{get('[name=start]').value='file'}
 }
 async function launch(vr,tag){
  if(busy)return
  busy=true
  try{
   const key=get('[name=start]')?.value
   const source=tag?worldFile((await store.full(tag)).world):key==='saved'?readSlot().world:key==='file'?get('[name=file]').files[0]:key
   if(!source)return message(D('Choose a save file first.','保存ファイルを選んでください。'))
   message(D('Opening a copy…','複製を開いています…'))
   const base=await debugWorld(source)
   await store.ready
   if(!alive)return
   worldName=tag?.start||starts.find(s=>s.id===key)?.name||source.name||D('Saved mission','保存したミッション')
   startId=tag?.startId??(key==='file'?'file:'+source.name:key)
   view?.dispose()
   start(base);w=base
   view=debugView({ja,list,save,cancel,edit,remove,tag:create,capture,speed,busy:()=>busy,
    visor:()=>command(w,'eva',['visor'])})
   u.helmet.debug=session
   u.helmet.step=false;u.helmet.stable=true
   u.helmet.guide={}
   session.replay=tag?.camera.position
   resting=!!tag
   if(tag){
    const [x,y,z]=tag.camera.direction
    u.az=Math.atan2(-x,y);u.alt=-Math.asin(Math.max(-1,Math.min(1,z)))
   }
   flags()
   status=storage()
   toolbar()
   if(vr)await enter()
  }catch(error){
   console.warn('Developer mode',error)
   message(D('Cannot open this world. Check the file and try again.','この世界を開けません。ファイルを確認してください。'))
  }finally{busy=false}
 }
 function toolbar(){
  screen=''
  root.innerHTML='<div class="debugBar flex wrap"><strong>'+title+'</strong>'+
   button('vr',D('Enter in VR','VR で入る'))+button('speed',speedText())+button('list',listTitle)+
   button('choose',D('Worlds','世界を選ぶ'))+button('exit',D('Title','題名へ'))+suffix()+'</div>'+
   '<div class="debugHint">'+D('WASD to walk · Drag to look · Click to tag · V for visor','WASD で歩く　ドラッグで見回す　クリックでタグ　V で日よけ')+'</div>'
  get('output').textContent=status||storage()
 }
 async function enter(){
  if(entering||stage.xr)return
  entering=true
  stop()
  try{
   await stage.startXR()
   wasInside=true
   u.helmet.guide={}
  }catch{
   message(D('Start Quest Link, then try VR again.','Quest Link を起動して、もう一度 VR で入ってください。'))
  }finally{entering=false}
 }
 function watch(){
  if(!wasInside||stage.xr||entering)return
  wasInside=false
  const v=u.helmet
  u.az+=v.yaw||0
  v.yaw=v.body=v.across=v.forward=0
  const text=view.board.draft
  view.board.close()
  if(text)editor(text)
  else if(!busy)choose()
 }
 function speed(){
  command(w,'eva',['speed',w.crew.eva.speed===3?1:3])
  if(get('[data-debug=speed]'))get('[data-debug=speed]').textContent=speedText()
  message(speedText())
 }
 function list(){
  stop()
  if(stage.xr)view.board.list(store.tags())
  else listing()
 }
 function listing(){
  const tags=store.tags().filter(t=>all||t.status==='open')
  const rows=tags.map(t=>'<article data-id="'+t.id+'" data-uid="'+escape(t.uid)+'"><img alt="#'+t.id+'" loading="lazy" src="'+escape(store.image(t))+'"><div>'+
   '<b>#'+t.id+'　'+escape(name(t))+'</b>　'+labels.status[t.status]+'<br><small>'+labels.category[t.category]+' · '+labels.priority[t.priority]+' · '+escape(t.start)+'</small>'+
   '<p>'+escape(t.text)+'</p>'+(t.note?'<p class="aqua">'+escape(t.note)+'</p>':'')+
   '<div class="flex wrap">'+button('go',D('Go to this spot','この場所へ行く'))+button('edit',D('Edit','編集'))+
   button('done',t.status==='open'?labels.status.done:labels.status.open)+button('remove',D('Delete','削除'))+'</div></div></article>').join('')
  panel('list',listTitle,'<div class="flex wrap">'+button('open',labels.status.open,all?'':'sel')+button('all',D('All','全部'),all?'sel':'')+
   button('export',D('Export report','レポートを書き出す'))+'</div>'+ (rows||'<p>'+D('No matching tags.','該当するタグはありません。')+'</p>'))
 }
 function editor(tag){
  const select=(k,text)=>'<label>'+text+'<select name="'+k+'">'+Object.entries(labels[k]).map(([value,s])=>
   '<option value="'+value+'" '+(tag[k]===value?'selected':'')+'>'+s+'</option>').join('')+'</select></label>'
  panel('edit','#'+tag.id+'　'+name(tag),'<div class="flex wrap">'+select('category',D('Category','種類'))+
   select('priority',D('Priority','大事さ'))+select('status',D('Status','状態'))+'</div>'+
   '<label>'+D('Request','修正依頼')+'<textarea rows="4" name="text" maxlength="4000"></textarea></label>'+
   '<div class="flex wrap">'+[name(tag),...labels.phrases].map((s,i)=>button('insert'+i,s)).join('')+'</div>'+
   '<label>'+D('Resolution notes','対応の覚え書き')+'<textarea rows="2" name="note" maxlength="4000"></textarea></label>'+
   '<div class="flex wrap">'+button('save',D('Save','保存'),'hot')+button('cancel',D('Cancel','やめる'))+(!assets?button('remove',D('Delete','削除')):'')+'</div>')
  get('[name=text]').value=tag.text;get('[name=note]').value=tag.note
  get('[name=text]').focus()
 }
 function form(){
  return {...draft,...Object.fromEntries(Array.from(root.querySelectorAll('[name]'),el=>[el.name,el.value]))}
 }
 function edit(tag){
  stop()
  returnTo=screen
  draft=tag
  if(stage.xr)view.board.open(tag,!!assets)
  else editor(tag)
 }
 function cancel(){
  draft=assets=shot=null
  flags()
  view?.board.close()
  if(returnTo==='list')listing()
  else if(!w)choose()
  else toolbar()
  returnTo=''
 }
 function create(hit,camera){
  const id=1+store.tags().reduce((n,t)=>Math.max(n,t.id),0)
  const tag=makeTag(hit,id,{camera,w,start:worldName,quality:u.graphics})
  tag.startId=startId
  shot=tag
  assets={world:packWorld(w).catch(()=>null)}
  edit(tag)
  flags()
 }
 function capture(renderer,cam,viewport){
  if(!shot)return
  const p=new T.Vector3().fromArray(shot.position).project(cam)
  if(viewport?.eye===0&&(Math.abs(p.x)>1||Math.abs(p.y)>1))return
  try{assets.view=screenshot(renderer,cam,viewport,shot.position)}
  catch{message(D('Image capture failed. Try again.','撮影に失敗しました。もう一度お試しください。'))}
  shot=null
 }
 async function change(tag,deleting=false){
  if(busy)return
  busy=true
  try{
   const data=assets&&{view:assets.view,world:await assets.world}
   if(data&&(!data.view||!data.world))throw Error('Snapshot failed')
   const pc=await store.change(tag,data,deleting)
   if(!alive)return
   if(draft)cancel()
   else if(screen==='list')listing()
   message(pc?D('Saved on PC','PC に保存しました'):D('Browser only','ブラウザの中だけ'))
  }catch{
   message(D('Save failed. Check storage and try again.','保存できません。空き容量を確認してもう一度お試しください。'))
  }finally{busy=false}
 }
 const save=tag=>change(tag)
 function remove(tag){
  if(stage.xr||confirm(D('Delete this tag?','このタグを削除しますか？')))return change(tag,true)
 }
 function leave(){
  alive=false;store.dispose();view?.dispose()
  root.remove();style.remove();hud.inert=false
  if(location.hash==='#debug')history.replaceState(null,'',location.pathname+location.search)
  exit()
 }
 function back(){
  if(busy||entering)return
  if(screen==='edit'){
   const next=form()
   if(Object.keys(next).some(k=>next[k]!==draft[k])&&!confirm(D('Discard this draft?','書きかけを取り消しますか？')))return
   cancel()
  }else if(screen==='choose'&&!w)leave()
  else if(!w)choose()
  else if(screen)toolbar()
  else choose()
 }
 root.onclick=async e=>{
  const key=e.target.closest('button')?.dataset.debug
  if(!key||busy||entering||stage.xr)return
  const uid=e.target.closest('article')?.dataset.uid
  const tag=uid?store.tags().find(t=>t.uid===uid):draft
  switch(key){
   case 'start':case 'startVR':return launch(key==='startVR')
   case 'vr':return enter()
   case 'all':case 'open':all=key==='all';return list()
   case 'list':return list()
   case 'speed':return speed()
   case 'choose':return choose()
   case 'exit':return leave()
   case 'cancel':case 'close':return back()
   case 'save':return save(form())
   case 'edit':return edit(tag)
   case 'go':return launch(false,tag)
   case 'remove':return remove(tag)
   case 'done':return save({...tag,status:tag.status==='open'?'done':'open'})
   case 'export':
    try{await store.export()}catch{message(D('Export failed. Reconnect to the PC.','書き出せません。PC に接続し直してください。'))}
    break
   default:if(key.startsWith('insert')){
    const input=get('[name=text]'),s=e.target.textContent
    if(input.value.length+s.length-input.selectionEnd+input.selectionStart<=input.maxLength)
     input.setRangeText(s,input.selectionStart,input.selectionEnd,'end')
    input.focus()
   }
  }
 }
 choose()
 session={watch,
  get blocked(){return !!(busy||screen||view?.board.visible||entering)},
  get held(){
   if(session.blocked||view?.clicking)return true
   if(resting&&(u.helmet.across||u.helmet.forward))resting=false
   return resting
  },
  walkKey(e){
   if(e.isComposing||stage.xr)return false
   if(e.code==='Escape'){e.preventDefault();back();return false}
   if(session.blocked||e.metaKey||e.altKey||e.ctrlKey)return false
   if(e.code==='KeyV'&&!e.repeat)command(w,'eva',['visor'])
   if(/^(Key[WASD]|Arrow(Up|Down|Left|Right))$/.test(e.code)){resting=false;return true}
   return false
  },
  tap(e){if(!session.blocked&&!stage.xr)view.tap(e)},
  get guide(){return view.guide},get plot(){return view.plot},
  draw(...a){view.draw(...a)},frame(...a){view.frame(...a)},
  qa:()=>view.qa()}
 return session
}
