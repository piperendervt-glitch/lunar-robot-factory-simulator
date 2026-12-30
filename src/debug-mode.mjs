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
import {destinations,warpDestination} from './debug-destinations.mjs'
import {chooseWalk,walkOptions} from './vr-options.mjs'

const escape=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const button=(key,text,css='',off=false,label='')=>'<button type="button" data-debug="'+key+'" class="'+css+'"'+(off?' disabled':'')+
 (label?' aria-label="'+escape(label)+'"':'')+'>'+escape(text)+'</button>'

// A slot or file name can be reused for an unrelated mission. Compare the
// starting copy once, before the first tick, without altering the save.
async function startKey(key,base){
 if(key!=='file'&&key!=='saved')return key
 const bytes=new TextEncoder().encode(JSON.stringify(base))
 const digest=await crypto.subtle.digest('SHA-256',bytes)
 return key+':'+Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('')
}

export function debugMode({ja,D,stage,u,readSlot,start,exit,stop,enterXR}){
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
 let transit,places=[],notice
 const store=debugStore(refresh)
 const storage=()=>store.online&&!store.dirty()?D('Connected to PC','PC に接続中'):D('Browser only','ブラウザの中だけ')
 const speedText=()=>D('Walk ','歩く速さ ')+w.crew.eva.speed+'×'
 const suffix=()=>'<output role="status"></output>'
 function message(s){
  status=s
  if(get('output'))get('output').textContent=s
  if(stage.xr)view?.board.message(s)
 }
 const sameWorld=t=>!!w&&(t.startId?t.startId===startId:t.start===worldName)
 function flags(){
  if(view)view.setFlags([...store.tags().filter(sameWorld),...(assets?[draft]:[])])
 }
 function refresh(sent){
  if(!alive)return
  flags()
  if(screen==='list')listing()
  if(sent)message(D('Saved on PC','PC に保存しました'))
  else if(!status||status===D('Browser only','ブラウザの中だけ'))message(storage())
 }
 function panel(key,heading,content){
  view?.cancelAim()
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
   walkOptions({D,button,debug:true})+
   '<div class="flex wrap">'+button('start',D('Walk on this screen','この画面で歩く'),'hot')+
   button('startVR',D('Enter in VR','VR で入る'))+button('list',listTitle)+'</div>'+
   '<small>'+D('Quest Link · Start Link on the headset first. On screen, use WASD, drag to look and click to tag.',
   'Quest 3 は先に Quest Link を起動してください。画面では WASD で歩き、ドラッグで見回し、クリックでタグを付けます。')+'</small>')
  get('[name=file]').onchange=()=>{get('[name=start]').value='file'}
 }
 async function launch(vr,tag,valid){
  if(busy)return
  // Ask for the session on the click, before reading a file or waiting
  // for the tag store. Install the world before Three starts drawing.
  if(vr)return enter(async(signal,xr)=>{
   let ended=false
   const end=()=>{ended=true}
   xr.addEventListener('end',end)
   try{await launch(false,tag,()=>!signal.aborted&&!ended)}
   finally{xr.removeEventListener('end',end)}
  })
  busy=true
  try{
   const key=get('[name=start]')?.value
   const source=tag?worldFile((await store.full(tag)).world):key==='saved'?readSlot().world:key==='file'?get('[name=file]').files[0]:key
   if(!source){
    const text=D('Choose a save file first.','保存ファイルを選んでください。')
    if(valid)throw Error(text)
    return message(text)
   }
   message(D('Opening a copy…','複製を開いています…'))
   const base=await debugWorld(source)
   const id=tag?tag.startId:await startKey(key,base)
   await store.ready
   if(!alive||valid&&!valid())return
   worldName=tag?.start||starts.find(s=>s.id===key)?.name||source.name||D('Saved mission','保存したミッション')
   startId=id
   view?.dispose()
   start(base);w=base
   view=debugView({ja,list,save,cancel,edit,remove,tag:create,capture,speed,busy:()=>busy||!!transit,
    stop,warp,warpTag,sameWorld,places:()=>destinations(w,ja),visit,heading:()=>u.az+(stage.xr?u.helmet.yaw:0),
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
  }catch(error){
   if(valid)throw error
   console.warn('Developer mode',error)
   message(D('Cannot open this world. Check the file and try again.','この世界を開けません。ファイルを確認してください。'))
  }finally{busy=false}
 }
 function toolbar(){
  screen=''
  root.innerHTML='<div class="debugBar flex wrap"><strong>'+title+'</strong>'+
   button('vr',D('Enter in VR','VR で入る'))+button('speed',speedText())+button('list',listTitle)+
   button('choose',D('Worlds','世界を選ぶ'))+button('exit',D('Title','題名へ'))+suffix()+'</div>'+
   '<div class="debugHint">'+D('WASD to walk · Drag to look · Click to tag · Hold T and click to warp · V for visor','WASD で歩く　ドラッグで見回す　クリックでタグ　T を押しながらクリックでワープ　V で日よけ')+'</div>'
  get('output').textContent=status||storage()
 }
 async function enter(beforeSetup){
  if(entering||stage.xr)return
  view?.cancelAim()
  entering=true
  stop()
  try{
   if(!await enterXR({beforeSetup,retry:()=>enter(),reset:()=>watch(true),flat:()=>watch(true),back:()=>{entering=false},
    failed(error){message(D('Could not start VR. ','VR を始められませんでした。')+(error?.message||error))}}))return
   wasInside=true
   u.helmet.guide={}
  }catch{
   message(D('Start Quest Link, then try VR again.','Quest Link を起動して、もう一度 VR で入ってください。'))
  }finally{entering=false}
 }
 function watch(onScreen=false){
  if(transit)fade()
  if(!wasInside||stage.xr||entering)return
  wasInside=false
  transit=null;view.shade(0)
  view.cancelAim()
  const text=view.board.draft
  view.board.close()
  if(text)editor(text)
  else if(!busy&&!onScreen)choose()
 }
 function warn(text=D('You cannot stand there.','そこには立てません')){
  if(stage.xr)return view.board.message(text,1600)
  clearTimeout(notice)
  message(text)
  notice=setTimeout(()=>{if(alive&&status===text)message(storage())},1800)
 }
 function visit(point){
  const {site,angle,error}=warpDestination(w,point,ja)
  if(error)return warn(error)
  view.board.close()
  if(screen)toolbar()
  const height=Number.isFinite(point.z)?point.z:site.z+.9
  warp(site,angle,Math.atan2(site.z+1.57-height,Math.hypot(site.x-point.x,site.y-point.y)))
 }
 function warpTag(t){
  if(!sameWorld(t))return
  const [x,y,z]=t.position
  visit({x,y,z})
 }
 function warp(site,angle,tilt){
  if(!site)return warn()
  if(transit||!w.crew.eva.unlimited)return
  stop()
  transit={site,angle,tilt,start:performance.now()}
 }
 // One timestamp and one opacity for the entire eye pair. Commit before
 // the camera, wrist and scene are placed, and show that frame fully black.
 function fade(){
  const now=performance.now(),t=transit
  if(t.moved){
   if(t.align&&stage.xr)return
   view.shade(Math.max(0,1-(now-t.start)/150))
   if(now-t.start>=150)transit=null
   return
  }
  view.shade(Math.min(1,(now-t.start)/100))
  if(now-t.start<100)return
  t.start=now;t.moved=true
  if(command(w,'eva',['warp',t.site]))return warn()
  session.replay=null;resting=false;u.snap=true
  if(stage.xr)t.align=true
  else if(t.angle!=null){u.az=t.angle;u.alt=t.tilt}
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
   '<div class="flex wrap">'+(sameWorld(t)?button('warp',D('Warp · current world','ワープ（今の世界）'),'hot'):'')+
   button('go',D('Go to this spot · saved world','この場所へ行く（記録時の世界）'))+button('edit',D('Edit','編集'))+
   button('done',t.status==='open'?labels.status.done:labels.status.open)+button('remove',D('Delete','削除'))+'</div></div></article>').join('')
  panel('list',listTitle,'<div class="flex wrap">'+button('open',labels.status.open,all?'':'sel')+button('all',D('All','全部'),all?'sel':'')+
   (w?button('places',D('Places','場所')):'')+button('export',D('Export report','レポートを書き出す'))+'</div>'+ (rows||'<p>'+D('No matching tags.','該当するタグはありません。')+'</p>'))
 }
 function showPlaces(){
  places=destinations(w,ja)
  panel('places',D('Places · warp in this world','場所・今の世界でワープ'),'<div>'+button('list',listTitle)+'</div><div class="flex wrap">'+
   places.map((p,i)=>button('place'+i,p.name)).join('')+'</div>')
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
  clearTimeout(notice)
  alive=false;store.dispose();view?.dispose()
  root.remove();style.remove();hud.inert=false
  if(location.hash==='#debug')history.replaceState(null,'',location.pathname+location.search)
  exit()
 }
 function back(){
  if(busy||entering||transit)return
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
  if(!key||busy||entering||stage.xr||transit)return
  if(key.startsWith('vrWalk:')){chooseWalk(key);get('.vrWalk').outerHTML=walkOptions({D,button,debug:true});return}
  if(/^place\d+$/.test(key))return visit(places[Number(key.slice(5))])
  const uid=e.target.closest('article')?.dataset.uid
  const tag=uid?store.tags().find(t=>t.uid===uid):draft
  switch(key){
   case 'start':case 'startVR':return launch(key==='startVR')
   case 'vr':return enter()
   case 'all':case 'open':all=key==='all';return list()
   case 'list':return list()
   case 'places':return showPlaces()
   case 'warp':return warpTag(tag)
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
  align(v,{position:{x,y,z}}){
   if(!transit?.align)return
   transit.align=false;transit.start=performance.now()
   v.anchor={x,y,z};v.body=v.yaw
   if(transit.angle!=null)u.az=transit.angle-v.yaw
   if(v.guide)v.guide={}
  },
  get aiming(){return !!view?.aiming},
  get blocked(){return !!(busy||screen||view?.board.visible||entering||transit||session.aiming)},
  get held(){
   if(session.blocked||view?.clicking)return true
   const triggers=u.helmet.tracking?.footTriggers
   if(resting&&(u.helmet.across||u.helmet.forward))resting=false
   if(resting&&(triggers?.left||triggers?.right)){
    resting=false
    session.replay=null
   }
   return resting
  },
  walkKey(e){
   if(e.isComposing||stage.xr)return false
   if(e.code==='Escape'){e.preventDefault();back();return false}
   if(session.blocked||e.metaKey||e.altKey||e.ctrlKey)return false
   if(e.code==='KeyT'&&!e.repeat){view.aimMouse();return false}
   if(e.code==='KeyV'&&!e.repeat)command(w,'eva',['visor'])
   if(/^(Key[WASD]|Arrow(Up|Down|Left|Right))$/.test(e.code)){resting=false;return true}
   return false
  },
  tap(e){if((!session.blocked||view?.aiming)&&!stage.xr)view.tap(e)},
  get guide(){return view.guide},placeGuide(board){view.placeGuide(board)},get plot(){return view.plot},
  draw(...a){view.draw(...a)},frame(...a){view.frame(...a)},
  qa:()=>view.qa()}
 return session
}
