// The title's playable visit to the projected base. Input, prompts and the
// order of things on screen. The rules are in trial.mjs, the walking in
// trial-walk.mjs. Shares the tour's scene, which is made only once.
import {scanSet,scansWhileWorn} from './scan-assets.mjs'
import {plan,futureGround} from './future-plan.mjs'
import {trialState,reach} from './trial.mjs'
import {lookoutStart} from './cinematic.mjs'
import {cinematicHeight} from './cinematic-soil.mjs'
import {moonWalk,seatPose} from './trial-walk.mjs'
import {trialGround} from './trial-ground.mjs'
import {trialMovers} from './trial-movers.mjs'
import {trialSound} from './trial-sound.mjs'
import {captions} from './trial-script.mjs'
import {annexRoom,annexScene,officeLift,liftWall,transfer} from './trial-annex.mjs'
import {docking,needsRoomNotice,finishRoomNotice} from './trial-pass.mjs'
import {headsetPictures} from './vr-demo.mjs'
import {walkOptions,vrOptions,helmetOption,modeName} from './vr-options.mjs'
import {preset} from './graphics.mjs'
import {rideDay,setSeen,seenUtc} from './future-date.mjs'
import {dateBoard,dateCard,describe,drawSky,presets,shiftDate,fields,iso} from './trial-date.mjs'
import {feel} from './trial-touch.mjs'
import {doors,nearDoor} from './trial-doors.mjs'
import {prepareVisit} from './visit-warm.mjs'
import {revealTime} from './visit-picture.mjs'
import {roomModel,roomScene,prepareRooms} from './room-view.mjs'
import {passageModel,cropModel} from './room-passage.mjs'
import {roomExits,rearSpawn} from './trial-passages.mjs'
import {domeRoom,visitorLight,openGround} from './room-dome.mjs'
import {liveRoom} from './room-live.mjs'
import {descent} from './room-pictures.mjs'
import {arrivalState,arrivalGround,bridgeDoor,cabinDoor,bridgeExits,cabinExits,bridgeAt,cabinAt} from './trial-arrival.mjs'
import {waitingRoom} from './trial-wait.mjs'
import {yieldToSign} from './xr-frames.mjs'
import {playLog} from './play-log.mjs'
import {readLog} from './play-lines.mjs'
import {made,painted} from './loading.mjs'

const smooth=()=>({...headsetPictures.smooth(),tourVR:true,aa:0,shadow:1,reach:8})
const waitWords=[['VR trial','Preparing the base','The first time takes longer. Please keep the headset on.'],
 ['VR 体験版','基地を準備しています','初めての時は少し長くかかります。そのままお待ちください']]
export function trialDesk({D,button,ja},stage,hud,dialog,home,settings,{breath,volume=()=>.65,footstep=()=>{},loading,enterHeadset}={}){
 let connection,stock
 let paved,active=false,entered=false,pending=false,vr=false,first=false,error='',more=false
 let trial,walk,ground,movers,view,warm,wait,u,note,noteText='',caption,drag,keys={},leaving=0,time=0,stockReady=true,veiled=false
 // Desktop film lighting is local to one walk. It never selects a headset profile.
 let landing=false,cinematic=false,meter,frames=0,since=0
 const japanese=()=>D('en','ja')==='ja'
 const sound=trialSound()
 const next=()=>new Promise(requestAnimationFrame)
 // Movements and microphone, where the launcher keeps them. What has to load
 // takes its own time, so the log says in which picture it was there. A
 // replay (tests/play-replay.js) waits for the same picture.
 const log=playLog({D,button},()=>{if(active&&!entered&&!pending)dialog('trial')},text=>{
  if(active)return
  noted?.remove()
  const o=noted=document.createElement('output')
  o.className='rideHelp';o.textContent=text;document.body.append(o)
  setTimeout(()=>o.remove(),30000)
 })
 let noted
 let script=null
 const due=name=>!__QA__||!script||script.due(name)
 // A job that is over keeps its answer for whoever asks again.
 const kept=job=>{let q;return {next:()=>q?.done?q:q=job.next(),return:()=>job.return()}}

 // Day under choice, and the way through the dark to it.
 // The first visit opens on the day of the ride, later ones on the day
 // the visitor chose.
 let day=0,dated=false,field=2,choosing=false,move=null,change=null,board,stickHeld=0
 // The room the visitor is in, {door, scene}, and the way through a lock.
 let inside=null,pass=null
 const rooms=new Map(),greeted=new Set()
 function card(){
  if(entered)return dateCard({D,button,ja:japanese()},day)
  if(more)return [D('VR trial · detailed settings','VR 体験版の詳細設定'),'<div class="vrCard">'+walkOptions({D,button})+helmetOption({D,button})+
   '<div class="row wrap">'+button('trial:more',D('Done','決定'),'hot')+'</div></div>']
  if(landing)return [D('VR trial · arriving by shuttle','VR 体験版：連絡艇で月面基地に着く'),'<div class="vrCard"><p>'+
   D('You sit at a window of the crew shuttle, 900 m over the Moon, two minutes before touchdown. It lands at the port of the base 13 years on. The bridge comes up to the hatch, and from there you walk where you like, indoors and out. There is no guide and no ride. Lit handrails open the doors.',
    '人を運ぶ定期便の連絡艇の窓ぎわの席から始まります。高さ 900 m から約 2 分で、約 13 年後の基地の宇宙港に着陸します。移動式の通路がつながったら、あとは基地の中も外も自由に歩けます。案内も車もありません。光る手すりを握ると扉が開きます。')+'</p>'+
   '<div class="row wrap">'+button('trial:vr',D('Enter in VR','VR で入る'),'hot',!stage.excursion)+
   button('trial:flat',D('Fly in on this screen','この画面で始める'),'',!stage.excursion)+'</div>'+
   '<small id="trialPreparing" role="status">'+(stage.excursion?error:D('WebGL 2 is required.','WebGL 2 が必要です。'))+'</small>'+
   log.card()+button('trial:more',D('VR settings · walking: ','VR の詳細設定 ・ 歩き方：')+modeName(japanese()),'toDetail')+
   '<small>'+D('Headset: left stick walks, right stick turns, left trigger walks faster. Screen: WASD, Shift to walk faster, drag to look, E to open doors, T outdoors to choose the day, Esc to leave. Your saved mission is kept.',
    'ヘッドセット：左スティックで歩く、右スティックで向きを変える、左トリガーで速く歩く。画面：WASD で歩く、Shift で速く、ドラッグで見回す、E で扉、外で T を押すと日付、Esc で終わる。保存中の記録は変わりません。')+'</small></div>']
  return [D('VR trial · a day at the base 13 years on','VR 体験版：約 13 年後の基地を歩く'),'<div class="vrCard"><p>'+
   D('You begin in the airlock. The air is let out, the doors open, and the Moon is yours to walk. Your driver waits. Take the lit handrail to board. The guide takes you up to the lookout. Board once more there for a round by way of the landing pad and the works.',
    '減圧室から始まります。空気が抜けて扉が開いたら、自由に歩けます。車は待っています。光る手すりを握ると乗れます。案内を聞きながら丘の展望台まで走ります。そこでもう一度乗ると、着陸場と工場を回って戻ります。')+'</p>'+
   '<div class="row wrap">'+button('trial:vr',D('Enter in VR','VR で入る'),'hot',!stage.excursion)+
   button('trial:flat',D('Walk on this screen','この画面で歩く'),'',!stage.excursion)+'</div>'+
   '<small id="trialPreparing" role="status">'+(stage.excursion?error:D('WebGL 2 is required.','WebGL 2 が必要です。'))+'</small>'+
   log.card()+button('trial:more',D('VR settings · walking: ','VR の詳細設定 ・ 歩き方：')+modeName(japanese()),'toDetail')+
   '<small>'+D('Headset: left stick walks, right stick turns, left trigger walks faster. Screen: WASD, Shift to walk faster, drag to look, E to board and get off, T to choose the day, Esc to leave. Your saved mission is not touched.',
    'ヘッドセット：左スティックで歩く、右スティックで向きを変える、左トリガーで速く歩く。画面：WASD で歩く、Shift で速く、ドラッグで見回す、E で乗り降り、T で日付、Esc で終了。いままでの記録には触れません。')+'</small></div>']
 }
 function reset(){
  view=null
  ground??=trialGround();paved??=arrivalGround(ground)
  movers=trialMovers(()=>trial.frame)
  inside=pass=null;greeted.clear()
  const floor=()=>inside?.scene.ground||(landing?paved:ground)
  const support=(x,y,z)=>u?.graphics.cinematic&&!inside?floor().support(x,y,z,cinematicHeight):floor().support(x,y,z)
  walk=moonWalk({support,solid:(x,y,z,r)=>!inside&&liftWall(x,y,r)||floor().solid(x,y,z,r),movers:()=>inside?[]:movers()})
  trial=(landing?arrivalState:trialState)({lookout:cinematic,free:(x,y,z)=>walk.free(x,y,z)})
  leaving=time=0;first=choosing=opened=false;change=null
  u={frame:trial.frame,graphics:headsetPictures.smooth('visit',landing),renderScale:100,alt:-.04,az:-Math.PI/2,walker:walk,grips:false,
   helmet:{ja:japanese(),stable:true,step:false,stereo:false,visit:true,action}}
  if(cinematic){walk.put(u,lookoutStart);u.alt=-.08}
  else walk.put(u,{x:plan.airlock.x-5,y:plan.airlock.y+1.65,z:plan.airlock.z})
  if(landing){walk.sit();u.az=trial.facing-Math.PI/2;u.alt=-.10;u.frame.eye=trial.frame.rear}
 }
 function stop(){
  if(connection)return connection.back()
  stock=null;stockReady=true;feel(null)
  meter?.remove();meter=null;flash=null;cinematic=false
  active=entered=pending=vr=choosing=veiled=false
  loading?.close()
  change?.job?.return();change=null
  pass?.job?.return();inside?.scene.leave?.();pass=inside=null
  // The tour opens the same scene with the eye of the film.
  if(view)view.scene.userData.room=null
  if(u)u.helmet.panel=null
  view?.display?.clear()
  warm?.return();warm=null
  wait?.dispose();wait=null
  drag=null;keys={}
  for(const o of [note,caption])o?.remove()
  note=caption=null;noteText=''
  sound.stop();log.end();breath?.close();log.close();scansWhileWorn(false)
  document.body.classList.remove('visiting')
  hud.hidden=false
  const title=document.getElementById('home')
  if(title)title.inert=false
 }
 function exit(){
  if(connection)return connection.back()
  stop();home()
 }
 function cardAgain(reason){
  stop()
  active=true;more=false
  document.getElementById('home').inert=true
  reset()
  error=reason?D('Could not start. Please try again. ','開始できませんでした。もう一度お試しください。')+
   String(reason.message||reason).replace(/[<>&]/g,''):''
  dialog('trial');log.arm()
 }
 function failed(e){
  if(connection)return connection.fail(e)
  console.warn('Visit',e)
  cardAgain(e||Error(D('Preparation failed','基地の準備に失敗しました')))
 }
 function onScreen(){
  if(!entered){
   if(vr)cardAgain()
   return act('flat')
  }
  if(choosing)closeDay()
  vr=veiled=false
  feel(null);log.end();log.close();breath?.set('auto')
  const v=u.helmet
  if(v.tracking)u.az+=v.yaw||0
  v.yaw=v.body=v.across=v.forward=0
  delete v.tracking;delete v.session;delete v.gait;delete v.guide
  u.helmet.lowered=1;u.handWorld=null;keys={}
  scansWhileWorn(false)
  // Keep the same walk and clock. Detach the cabin before the desktop
  // site can dispose the headset scene it was attached to.
  inside?.scene.leave?.()
  entered=false
  return act('flat',true)
 }
 function* prepare(resume=false){
  yield;yield
  let turns=0
  while(!(view=stage.excursion(true,u.graphics,true))){made('build',++turns,10);yield}
  const preload=view.preload(u.graphics)
  stockReady=false;scansWhileWorn(true)
  const ticket=stock={}
  const materials=()=>u.graphics.cinematic?preload:scanSet(view.host.renderer).prepare()
  // The card and the chosen entrance share this attempt. The loader
  // itself handles missing optional scans. A failed job must be retried.
  const job=__QA__&&globalThis.__xrPrepare?globalThis.__xrPrepare(materials,pending):materials()
  Promise.resolve(job).then(()=>{if(stock===ticket)stockReady=true},
   e=>{if(stock===ticket)failed(e)})
  // The card may be interrupted at any yield. Give the chosen entrance
  // sole ownership of the cabin decoder and its first picture.
  if(landing&&!u.cabinPreview)return
  if(u.cabinPreview&&view.prepareLighting)yield* view.prepareLighting()
  if(resume){
   if(inside){
    const {door,scene}=inside
    if(!scene.outlook&&scene.prepare)yield* scene.prepare(view)
    scene.enter(view,door.dome,door)
   }
  }else if(landing)yield* embark()
  yield* view.prepare(u,u.cabinPreview?u.graphics:settings(),()=>{first=true})
  first=true
 }
 function* embark(){
  const scene=yield* load('cabin')
  inside={door:cabinDoor,scene};scene.enter(view)
  aboard()
  scene.update(u,0)
 }
 async function act(k,resume=false){
  if(!active){
   active=true;more=false;error='';landing=k==='arrive'
   document.getElementById('home').inert=true
   cinematic=k==='cinematic'&&!!stage.excursion
   if(cinematic){reset();dialog('');return act('flat')}
   if(!dated)setSeen(__QA__&&globalThis.filmDay||rideDay)
   dated=true
   reset();dialog('trial')
   // A film visit uses a different site. Wait for the choice instead
   // of linking a headset scene that will immediately be discarded.
   if(stage.excursion&&!settings()?.cinematic)warm=prepare()
   log.arm()
   return
  }
  if(entered)return dayAction(k)
  if(pending)return
  if(k==='more'){more=!more;return dialog('trial')}
  if(k.startsWith('record'))return log.press(k)
  pending=veiled=true;error=''
  const title=cinematic?D('Cinematic · the lookout','シネマティック　月面基地の展望台'):landing?D('Crew shuttle to the base','月面基地行きの連絡艇'):D('The base 13 years on','約 13 年後の基地')
  vr=k==='vr'
  if(!resume)sound.start(volume())
  if(vr){
   // The wearer can still change the film preference on the open card.
   u.graphics=headsetPictures.smooth('visit',landing)
   u.helmet.waitForBridge=landing
   if(!view&&!warm&&stage.excursion)warm=prepare()
   return enterHeadset({title,scene:'visit',back:exit,ended:exit,failed,
    started:entry=>{connection=entry},cleanup:()=>{connection=null},
    reset:cardAgain,retry:()=>act('vr'),flat:onScreen,prepare:begin})
  }
  loading?.open(title,{scene:'visit',back:exit,
   hint:cinematic?D('WASD to walk, drag to look, E to interact, F for FPS, Esc to exit','WASD で歩く　ドラッグで見回す　E で乗降と扉　F で FPS 表示　Esc で終了'):
    D('WASD to walk, drag to look, E to board and open doors, Esc to leave','WASD で歩く　ドラッグで見回す　E で乗り降りと扉　Esc で終わる')})
  const request=u
  try{
   await painted()
   if(active&&request===u)await begin(()=>active&&request===u,resume)
  }catch(e){if(active&&request===u)failed(e)}
 }
 async function begin(valid,resume=false){
   const request=u
   if(vr){
    feel(stage.session)
    log.begin({utc:seenUtc(),visit:landing?'arrival':'tour',ja:japanese(),volume:volume(),rate:stage.session?.frameRate||0})
   }
   else{
    // Its own programs for the settings of this screen.
    const g=cinematic?preset('cinematic'):settings()
    u.graphics={...g,filmTone:g.cinematic?g.filmTone:true,lookout:cinematic}
    u.renderScale=u.graphics.scale
    u.cabinPreview=true
    // The card may already have finished a headset frame. Wait for the
    // newly selected screen profile and ignore any earlier scan callback.
    warm?.return();first=false;stock=null;stockReady=false
    warm=prepare(resume)
   }
   const status=document.getElementById('trialPreparing'),begun=performance.now()
   // The monitor may start after twenty seconds. In a headset finish
   // the surface transfers before taking the waiting sign down.
   const stocked=()=>stockReady||!vr&&!u.graphics.cinematic&&performance.now()-begun>20000
   // Decode the rooms alongside the outdoor links. Keep the waiting
   // sign up through the last batch and the first tracked picture.
   if(vr&&stage.session){
    const pendingView=warm
    first=false
    warm=(function*(){
     // Overlap the native gzip and bitmap decoders with the first
     // exterior assembly. No room is attached until the view exists.
     const indoor=prepareRooms(rooms,()=>view,live,u,corridor,stage.iconRenderer)
     indoor.next()
     while(!view&&pendingView&&!pendingView.next().done)yield
     // A card may be waiting for only the closed cabin. Reuse all
     // its links, but don't block the outdoor queue on that subset.
     pendingView?.return()
     // Let the waiting room draw between the indoor and outdoor jobs.
     yield
     yield* prepareVisit(view,u,()=>wait,indoor,landing?embark:null)
    })()
   }
   while(valid()&&request===u&&((vr||!first)&&warm||!stocked())){
    if(status)status.textContent=D('Preparing the base ('+Math.floor((performance.now()-begun)/1000)+' s)','基地を準備しています（'+Math.floor((performance.now()-begun)/1000)+' 秒）')
    const until=performance.now()+12
    let build=!view,short=0
    if(warm&&(vr||!first))do{
     const started=performance.now()
     const step=warm.next()
     if(step.done){warm=null;break}
     if(step.value==='build')build=true
     // Several cheap pieces can share a turn. Never spin on readiness
     // polls, run a second full build, or suppress the next XR sign.
     if(vr&&(build||++short>=4||performance.now()-started<.12||performance.now()>=until-8))break
    }while(!first&&performance.now()<until)
    if(!vr)await next()
    else{
     // Give each build, and any later batch that used the screen's
     // work budget, a chance to show progress. Keep short polls cheap.
     if(build||performance.now()>=until)await yieldToSign(stage.iconRenderer)
     if(valid()){
      if((build||short>1)&&globalThis.scheduler?.yield)await globalThis.scheduler.yield()
      else await new Promise(r=>setTimeout(r,0))
     }
    }
   }
   if(!valid()||request!==u)return
   view=stage.excursion(false,u.graphics)
   wait?.dispose();wait=null;entered=true
   document.body.classList.add('visiting')
   if(!vr){u.helmet.lowered=1;log.close()}
   dialog('');hud.hidden=true
   log.mark('entered')
   // Recorded breath also fogs the visor. It is not played back, and no
   // other breath is, or the microphone would hear that one too.
   breath?.set(log.stream?'mic':'auto',log.stream)
   // The controls, on the visor until the first steps. Aboard the shuttle
   // they would hang in the window, so there they wait for the bridge.
   if(vr&&!landing)u.helmet.guide={}
   if(!resume&&!landing&&!cinematic)sound.say('lock-start',japanese()?'ja':'en')
   pending=false
 }
 // Another day. The scene is made again for its Sun, in the dark.
 function* renew(){
  let next,turns=0
  loading?.open(D('Another day at the base','別の日の基地へ'),{scene:'visit'})
  while(!(next=stage.excursion(true,u.graphics,true))){made('build',++turns,10);yield}
  let loaded=!next.preload
  Promise.resolve(next.preload?.(u.graphics)).then(()=>{loaded=true})
  while(!loaded)yield
  if(vr){
   const a=u.frame.arrival
   if(a)a.prepare=true
   try{yield* prepareVisit(next,u)}finally{if(a)a.prepare=false}
  }else{
   if(next.prepareLighting)yield* next.prepareLighting()
   yield* next.prepare(u,u.graphics,()=>{})
  }
  view=next
  stage.retire()
 }
 function openDay(){
  if(cinematic){flash=[D('Cinematic uses a fixed Sun.','シネマティックでは太陽の位置を固定しています。'),time+3];return}
  if(change||pass||trial.busy||warm)return
  if(inside){flash=[D('The day can be changed outdoors.','日付は、外にいる時に変えられます。'),time+3];return}
  day=Date.parse(seenUtc());field=2;choosing=true;keys={}
  if(vr){board=null;u.helmet.guide=null;return}
  drag=null;hud.hidden=false;dialog('trial');sketch()
 }
 function closeDay(){
  choosing=false
  u.helmet.panel=null
  if(!vr){dialog('');hud.hidden=true}
 }
 function goDay(){
  closeDay()
  if(iso(day)===seenUtc())return
  change={t:0,job:null}
 }
 function sketch(){
  const c=document.getElementById('trialSky')
  if(!c)return
  const q=describe(iso(day),japanese())
  drawSky(c.getContext('2d'),0,0,c.width,c.height,q)
  document.getElementById('trialSkyText').innerHTML=q.lines.join('<br>')
  document.getElementById('trialDate').value=iso(day).slice(0,16)
  const d=new Date(day)
  document.getElementById('trialDay').value=Math.floor((day-Date.UTC(d.getUTCFullYear(),0,1))/864e5)
  document.getElementById('trialHour').value=d.getUTCHours()
 }
 function dayAction(k){
  if(!choosing)return
  if(k==='date-go')goDay()
  else if(k==='date-close')closeDay()
  else if(k.startsWith('day-')){day=Date.parse(presets.find(p=>p[0]===k.slice(4))[1]);sketch()}
 }
 document.addEventListener('input',e=>{
  if(!choosing||vr)return
  const {id,value}=e.target
  if(id==='trialDate'){const t=Date.parse(value+':00Z');if(t>=Date.UTC(2020,0,1)&&t<Date.UTC(2100,0,1))day=t;else return}
  else if(id==='trialDay')day=Date.UTC(new Date(day).getUTCFullYear(),0,1)+864e5*value+day%864e5
  else if(id==='trialHour')day=day-day%864e5+36e5*value
  else return
  sketch()
 })
 // The card opens on the visor. The left stick edits it and does not walk
 // meanwhile.
 function dayBoard(dt){
  if(!choosing||!vr)return
  const s=u.helmet.tracking,x=s?.left?.axes.at(-2)||0,y=s?.left?.axes.at(-1)||0
  if(Math.max(Math.abs(x),Math.abs(y))<.5)stickHeld=0
  else{
   const first=!stickHeld
   stickHeld+=dt
   if(first||stickHeld>.45){
    if(!first)stickHeld-=.09
    if(Math.abs(x)>Math.abs(y)){if(first)field=(field+Math.sign(x)+4)%4}
    else day=shiftDate(day,fields[field],-Math.sign(y))
   }
  }
  board??=dateBoard()
  board.paint(day,field,japanese())
  u.helmet.panel=board
 }
 function changing(dt){
  change.t+=dt
  if(change.t<.4)return Math.min(1,change.t/.36)
  if(!change.job){setSeen(iso(day));change.job=renew()}
  if(!change.done){
   if(!due('day'))return 1
   const until=performance.now()+(vr?6:24)
   do if(change.job.next().done){loading?.close();change.done=true;change.t=.4;log.mark('day',seenUtc());break}while(performance.now()<until)
   return 1
  }
  const f=1-(change.t-.4)/.8
  if(f<=0){change=null;return 0}
  return f
 }
 // One notice for both: on the visor in VR, at the foot of the screen.
 function say(text,seconds=0){
  const s=u.helmet.tracking
  if(vr&&s){
   if(text){s.notice=text;s.until=s.time+(seconds||.4)}
   return
  }
  if(text===noteText)return
  noteText=text
  if(!text){note?.remove();note=null;return}
  if(!note){note=document.createElement('output');note.className='rideHelp';document.body.append(note)}
  note.textContent=text
 }
 function subtitle(text){
  if(!text){caption?.remove();caption=null;return}
  if(vr){
   // With the sound off, the words pass over the visor a clause at a time.
   if(volume()>0||choosing)return
   const n=japanese()?24:46,rows=['']
   for(const q of text.match(/[^。、.,?:]+[。、.,?:]*\s*/g)){if(rows.at(-1)&&(rows.at(-1)+q).length>n)rows.push('');rows[rows.length-1]+=q}
   say(rows[Math.min(rows.length-1,Math.floor(sound.part*rows.length))])
   return
  }
  if(!caption){caption=document.createElement('output');caption.className='rideHelp trialCaption';document.body.append(caption)}
  if(caption.textContent!==text)caption.textContent=text
 }
 const boardable=()=>!inside&&!pass&&trial.stage==='foot'&&!trial.busy&&trial.near(walk.e.x,walk.e.y)<reach
 // Door within reach, from outside or from the room behind it.
 function doorway(){
  if(pass||trial.stage!=='foot'||trial.busy)return null
  const {x,y,z}=walk.e
  if(!inside)return nearDoor(x,y,z,landing?[...doors,officeLift,bridgeDoor]:[...doors,officeLift])
  const own=inside.exits??inside.scene.exits
  if(own){
   // Keep the lock's original reach. Never activate a ground-floor
   // passage from the gallery directly overhead.
   let best=null,reach=inside.door.stop?1.7:1.5
   for(const door of own)for(const [a,b,c] of door.rails){
    if(inside.door.stop&&Math.abs(c-z-1.2)>.9)continue
    const d=Math.hypot(a-x,b-y)
    if(d<reach){best=door;reach=d}
   }
   return best
  }
  return rails(inside.door,true).some(p=>Math.hypot(p[0]-x,p[1]-y)<1.7)?inside.door:null
 }
 const rails=(d,from)=>!from||d.to!==undefined?d.rails:d.back||[inside.scene.room.grip]
 // Out of the windows and on the screens there is one picture per turn.
 function* outside(s){
  let n=0
  for(const _ of s.outlook(u)){made('light',++n,n+3);yield}
 }
 // Through a lock. The room is read, drawn once for its mirrors and its
 // programs linked, all behind the black visor and with the boots still.
 function live(name,model){
  return name==='dome'?domeRoom(model):name==='cabin'?
   liveRoom(model,{at:()=>cabinAt(trial.frame.arrival.p),doors:cabinExits(model.room),share:.35}):
   liveRoom(model,{at:bridgeAt,doors:bridgeExits(doors),share:.25})
 }
 const corridor=name=>name==='crop'?cropModel():passageModel(name==='arrival-passage'?bridgeDoor:null)
 function* load(name){
  if(annexRoom(name))return annexScene(name,landing,visitorLight,openGround)
  if(rooms.has(name)){const s=rooms.get(name);if(s.outlook)yield* outside(s);else yield* s.prepare(view);return s}
  let model,failed
  made('build')
  if(name==='crop'||name.endsWith('passage'))model=corridor(name)
  else roomModel(name,view.host.renderer).then(m=>{model=m},e=>{failed=e})
  while(!model){if(failed)throw failed;yield}
  made('light')
  if(name==='dome'||name==='cabin'||name==='bridge'){
   const s=live(name,model)
   yield* s.prepare(view)
   rooms.set(name,s)
   return s
  }
  const s=roomScene(model,()=>({...view.host,capture:view.capture}))
  yield* s.prepare(u)
  yield* outside(s)
  rooms.set(name,s)
  return s
 }
 function go(door){
  if(!door||pass)return false
  sound.event({type:'grab'})
  // to: another room behind this door, null: the Moon. Doors without it
  // lead from the Moon in, or back out the way one came.
  const next=door.to||(inside?null:door),out=!next
  pass={t:0,cue:0,door:next||inside.door,out,back:out&&door.out,at:next?.at||door.from,job:next?kept(load(next.room)):null,
   way:transfer(inside,next,u.helmet.off,vrOptions.bare),vacuum:out||next?.room==='kiln'}
  log.mark(out?'door-out':'door-in',pass.door.room)
  return true
 }
 function arrive(scene){
  const {door,out}=pass
  inside?.scene.leave?.()
  if(out){inside=null;walk.put(u,pass.back||door.out)}
  else{
   trial.stand?.()
   inside={door,scene}
   scene.enter(view,door.dome,door)
   if(door.stop&&!annexRoom(door.room)){
    inside.exits=roomExits(door,scene.room,landing)
    inside.arrived=time
   }
   const entry=door.room==='home'&&pass.at==='passage'?rearSpawn:scene.door?.(door.dome??pass.at)||scene.room.door
   walk.put(u,entry)
  }
  aboard()
  walk.w.room=!!inside&&!inside.scene.vacuum
  if(vr)u.helmet.lockRails=inside&&((inside.exits??scene.exits)?.flatMap(d=>d.rails)??rails(door,true))
  u.alt=-.03
  if(inside&&!landing&&!scene.model.network&&!greeted.has(door.room)){greeted.add(door.room);pass.line='in-'+door.room}
 }
 // What the site, the screens and the doors of the bridge have to know.
 function aboard(){
  const a=trial.frame.arrival
  if(!a)return
  a.inside=inside?.door.room==='cabin'||inside?.door.room==='bridge'?inside.door.room:null
  const {p}=a
  Object.assign(descent,{height:p.height,fall:p.fall,speed:p.speed,t:a.t,landed:a.landed!==null})
 }
 function passing(dt){
  const was=pass.t,{hold,cues}=pass.way
  if(was<.4){pass.t=Math.min(.4,was+dt);if(pass.t<.4)return Math.min(1,pass.t/.36)
  }
  for(;cues[pass.cue]?.[0]<=pass.t-.4;pass.cue++){
   const [,type,off]=cues[pass.cue]
   sound.event({type})
   if(off!==undefined)u.helmet.off=off
  }
  // The first visit makes the room, which can hold the page for seconds. Say
  // so first: the words need two pictures to reach the screen.
  if(needsRoomNotice(pass)){
   if(!pass.told)loading?.open(pass.door.name[japanese()?1:0],{over:true})
   pass.told=vr?2:(pass.told||0)+1;pass.late=true
   if(!vr)return 1
  }
  if(pass.job&&!pass.scene&&due('room')){
   const until=performance.now()+(vr?6:20)
   try{do{const q=pass.job.next();if(q.done){pass.scene=q.value;log.mark('room',pass.door.room);break}}while(performance.now()<until)}
   catch(e){console.warn(e);flash=[D('This door will not open today.','この扉は、いま開きません。'),time+4];log.mark('room-failed',pass.door.room);pass.job=null;pass.failed=true}
  }
  pass.t+=dt
  const loaded=!pass.job||pass.scene
  if(!pass.moved){
   pass.t=Math.min(pass.t,.4+hold)
   // A room that is there at once needs no words. Others keep them until the
   // door opens.
   pass.slow||=!loaded
   if(pass.late&&(!pass.slow||loaded&&pass.t>=hold)){finishRoomNotice(pass,u.helmet.tracking);loading?.close()}
   if(pass.t>=.4+hold-.4&&loaded){pass.moved=true;if(!pass.failed)arrive(pass.scene);if(pass.at!=='landing')sound.event({type:'hatch',air:!pass.vacuum});if(pass.failed)u.helmet.off=false}
   return 1
  }
  const f=1-(vr?revealTime(pass,dt):pass.t-.4-hold)/.62
  // The first eye after leaving the chair may still be at the old
  // anchor. Pin the list to the bridge only once the visor opens.
  if(vr&&f<1&&pass.at==='landing'&&!pass.failed&&u.helmet.waitForBridge){
   u.helmet.waitForBridge=false;u.helmet.guide={}
  }
  if(f<=0){if(pass.line)sound.say(pass.line,japanese()?'ja':'en');pass=null;tellBare();return 0}
  return Math.min(1,f)
 }
 // Nobody sees their own back, so say once where the helmet went.
 let told=false
 function tellBare(){
  if(told||!u.helmet.off)return
  told=true;flash=[D('Helmet off. It hangs on the back of your pack.','ヘルメットを外し、背中のバックパックに付けました。'),time+5]
 }
 // Air round the helmet, 0 to 1.
 function air(){
  if(!pass)return inside?inside.scene.vacuum?0:1:trial.frame.pressure
  return pass.way.air(pass.t-.4)
 }
 function use(){
  if(pass)return false
  if(boardable())return trial.board()
  const door=doorway()
  if(door)return go(door)
  if(trial.canLeave())return trial.leave()
  return false
 }
 // A glove within a hand's breadth of either lit grip.
 function held(side){
  const h=u.helmet.tracking?.grips?.[side]&&u.handWorld?.[side]
  const door=doorway(),list=boardable()?trial.frame.handles:door?rails(door,!!inside):[]
  return !!h&&list.some(p=>Math.hypot(p[0]-h[0],p[1]-h[1],Math.max(0,Math.abs(p[2]-h[2])-.25))<.30)
 }
 function action(k){
  if(!entered)return
  log.mark('press',k)
  if(change)return
  if(k==='sample'){choosing?closeDay():openDay();return}
  if(choosing){
   if(k==='visor')goDay()
   if(k==='return')closeDay()
   if(k==='rise'){
    const i=presets.findIndex(p=>Date.parse(p[1])===day)
    day=Date.parse(presets[(i+1)%presets.length][1])
   }
   return
  }
  if(k==='inspect'){use();return}
  if(k==='visor'){if(!use()&&!u.helmet.off)u.helmet.visor=walk.e.visor=!walk.e.visor;return}
  if(k==='part'||k==='patch'){
   if(trial.stage==='foot'?(boardable()||doorway())&&held(k==='part'?'right':'left'):true)use()
   return
  }
  if(k==='return'){
   if(time<leaving)exit()
   else{leaving=time+3;flash=[D('Press B once more to leave.','もう一度 B を押すと終わります。'),time+3]}
  }
 }
 const percent=()=>loading?'　'+Math.round(100*loading.part)+'%':''
 let flash=null
 function prompt(){
  if(flash&&time<flash[1])return flash[0]
  flash=null
  const f=trial.frame
  // Behind the black visor, for as long as the room is not there yet.
  if(pass?.late&&vr)return pass.roomNotice=D('Preparing the room','部屋を準備しています')+percent()
  if(trial.busy||pass)return ''
  if(landing&&trial.stage==='seat')return ''
  // The list of controls hangs where the notice would.
  if(vr&&u.helmet.guide&&trial.stage==='lock')return ''
  if(trial.stage==='lock')return f.pressure>=1?D('Cargo airlock · suits sealed, doors closed','貨物用エアロック　宇宙服の気密よし、扉は閉鎖中'):
   f.pressure>0?D('Letting the air out · ','減圧中　')+(56*f.pressure).toFixed(f.pressure<.1?1:0)+' kPa':D('Vacuum · doors opening','真空　扉が開きます')
  if(boardable())return vr?D('Grip the lit handrail, or press A, to board','光る手すりを握るか、A を押すと乗れます'):D('E: board','E で車に乗る')
  const door=doorway()
  if(door){
   const name=door.name[japanese()?1:0]
   if(door.to!==undefined)return name+D(' · ','　')+(vr?D('grip the lit handrail, or press A','光る手すりを握るか、A を押すと進めます'):D('E: go through','E で進む'))
   return inside?vr?D('Grip the lit handrail, or press A, to go out','光る手すりを握るか、A を押すと外へ出ます'):D('E: go outside','E で外へ出る'):
    name+D(' · ','　')+(vr?D('grip the lit handrail, or press A, to go in','光る手すりを握るか、A を押すと中へ入れます'):D('E: go in','E で中へ入る'))
  }
  if(inside?.door.stop&&time-inside.arrived<7){
   const location=inside.door.name[japanese()?1:0]
   if(inside.door.room==='crop')return location+D(' · Return through the passage','　出入りは連絡通路から')
   return location+(inside.door.room==='home'?D(' · Indoor passage at the back','　奥の扉から連絡通路へ'):D(' · Use the HOMES handrail at the lock','　気密扉の「連絡通路」の手すりへ'))
  }
  if(trial.canLeave())return vr?D('A or grip: get off','A か、握るボタンで降ります'):D('E: get off','E で降りる')
  return ''
 }
 const input=()=>{
  const on=(a,b)=>Number(!!(keys[a]||keys[b]))
  return {x:on('KeyD','ArrowRight')-on('KeyA','ArrowLeft'),y:on('KeyW','ArrowUp')-on('KeyS','ArrowDown')}
 }
 function hands(){
  const s=u.helmet.tracking,p=s?.viewer?.transform.position
  u.handWorld=null
  if(!p||trial.stage==='seat')return
  const eye=s.applied?[s.eye.x,s.eye.y,s.eye.z]:u.frame.eye
  if(!eye)return
  u.handWorld=seatPose({tracking:s,seat:p},eye,u.az)
 }
 // What the picture showed, so that a film can be made from the log alone:
 // eye, heading and tilt of the view, feet, clock of the base, breath.
 const place=()=>{
  const e=u.frame.eye||u.frame.rear,s=n=>+n.toFixed(4)
  return [...e.map(s),+u.az.toFixed(5),+u.alt.toFixed(5),s(walk.e.x),s(walk.e.y),s(walk.e.z),s(trial.frame.elapsed),+(u.helmet.breath?.flow||0).toFixed(2)]
 }
 let turned=0,opened=false
 function tick(dt,frame,now=performance.now()){
  if(__QA__&&script)dt=script.dt
  picture(dt,frame,now)
  if(!active)return
  log.tick()
  if(!entered)return log.meter()
  if(vr&&frame)log.picture({now,dt,frame,space:stage.xrSpace,floor:u.helmet.tracking?.floor,choice:vrOptions,world:place(),
   recenter:u.helmet.tracking?.applied,resumed:u.helmet.tracking?.frame===frame&&u.helmet.tracking.resumed})
 }
 function picture(dt,frame,now){
  if(!entered){
   if(!pending&&warm){
    try{if(warm.next().done)warm=null}
    catch(e){failed(e);return}
    const status=document.getElementById('trialPreparing')
    if(status&&!error)status.textContent=warm&&loading?D('Getting ready meanwhile: ','先に準備を進めています：')+loading.words():''
   }
   if(vr&&stage.xr&&frame){
    wait??=waitingRoom(stage.iconRenderer,...waitWords[japanese()?1:0],()=>log.status()||loading?.words()||'',loading&&(()=>loading.part))
    wait.draw(frame,stage.xrSpace,now)
   }
   return
  }
  if(vr&&!stage.xr)return exit()
  if(__QA__&&u.freeze)return
  dt=Math.min(dt,.25)
  if(!u.manual&&warm){if(warm.next().done)warm=null}
  if(!warm&&(opened||due('open'))){
   if(!opened){opened=true;log.mark('open')}
   trial.open()
  }
  if(change){
   // The base stands still while its day is changed.
   if(vr&&frame)walk.sample(u,frame,stage.xrSpace,now)
   const f=changing(dt)
   u.frame.fade=f
   // The screen has the loading picture for it.
   u.frame.blackNotice=vr&&f>=1?D('Changing the day…','日付を変えています…')+(change?.done?'':percent()):''
   say(u.frame.blackNotice)
   if(!vr||view)draw(0)
   return
  }
  advance(dt,frame,now)
  draw(dt)
  if(meter){
   frames++
   const t=performance.now()
   if(t-since>=750){
    const gl=view.host.renderer.getContext()
    meter.textContent=(1000*frames/(t-since)).toFixed(1)+' FPS   '+gl.drawingBufferWidth+' × '+gl.drawingBufferHeight
    since=t;frames=0
   }
  }
  if(veiled){veiled=false;loading?.close()}
  heel()
 }
 // A boot coming down is heard through the suit, air or none.
 let paced=0
 function heel(){
  if(trial.stage!=='foot'||pass)return
  const s=u.helmet.tracking
  if(vr){if(vrOptions.mode==='feet'?s?.feet?.landing:walk.e.move.x||walk.e.move.y?s?.lastPose?.landings.length:0)footstep()}
  else if(u.graphics.cinematic){if(u.helmet.touchdown)footstep()}
  else{
   const n=Math.floor(walk.e.distance/.62)
   if(n!==paced){paced=n;footstep()}
  }
 }
 function advance(dt,frame,now){
  time+=dt
  const seated=trial.stage==='seat'
  if(vr&&frame)walk.sample(u,frame,stage.xrSpace,now)
  const before=trial.frame.car.yaw
  trial.advance(dt)
  for(const e of trial.take())event(e)
  const v=u.helmet,f=trial.frame
  if(trial.stage==='seat'){
   if(seated){
    // The cabin carries the view round with it.
    turned=Math.atan2(Math.sin(f.car.yaw-before),Math.cos(f.car.yaw-before))
    u.az+=turned
   }
   if(vr){
    u.hands=seatPose(v,f.rear,u.az)
    f.eye=u.hands.eye
   }else{u.hands=null;f.eye=f.rear}
  }else{
   u.hands=null
   // Where the triggers move the feet, they do not hurry the stick.
   const fast=!!(keys.ShiftLeft||keys.ShiftRight||vrOptions.mode==='stick'&&v.tracking?.left?.buttons[0]?.pressed)
   if(trial.busy||choosing||pass)keys={}
   if((choosing||pass)&&v.across!==undefined)v.across=v.forward=0
   walk.play(u,dt,{xr:vr,keys:input(),fast})
   if(vr)hands()
  }
  u.grips=!landing&&!inside&&trial.stage==='foot'&&!trial.busy&&!f.moving
  if(pass)f.fade=passing(dt)
  aboard()
  if(breath)v.breath=breath.tick(dt,{eva:walk.e,active:!v.off,volume:log.stream?0:volume()})
  if(log.running&&trial.stage!=='lock'){const line=log.news();if(line)flash=[line,time+4]}
  v.marks=landing?[]:[{name:'LTV',x:f.car.x,y:f.car.y}]
  dayBoard(dt)
  say(choosing?'':prompt())
  f.blackNotice=pass?.late?pass.roomNotice:''
  sound.update({dt,frame:f,stage:trial.stage,volume:volume(),room:pass?.door.room||inside?.door.room||'lock',pressure:air(),bare:v.off})
  const line=sound.line
  subtitle(line&&!(vr&&landing)?captions[line][japanese()?1:0]:'')
 }
 function event(e){
  log.mark('trial',e)
  // Docking begins the fade. Contact itself belongs to the timed cues.
  sound.event(e,japanese()?'ja':'en')
  if(e.type==='say')sound.say(e.id,japanese()?'ja':'en')
  if(e.type==='belt'){
   // On the saddle, facing the way the tender points.
   walk.sit()
   const v=u.helmet
   v.seat=null
   if(vr&&v.tracking)v.body=v.yaw
   u.az=trial.frame.car.yaw-Math.PI/2-(vr?v.yaw||0:0)
   u.alt=-.05
   if(e.leg<2)sound.say(e.leg?'tour-loop':'tour-start',japanese()?'ja':'en')
  }
  if(e.type==='chair'){
   // In the seat by the window, facing out of it.
   walk.sit()
   const v=u.helmet
   v.seat=null
   if(vr&&v.tracking)v.body=v.yaw
   u.az=e.yaw-Math.PI/2-(vr?v.yaw||0:0)
   u.alt=-.10
  }
  if(e.type==='dock')pass={t:0,cue:0,door:bridgeDoor,out:false,at:'landing',way:docking(vrOptions.bare),job:kept(load('bridge'))}
  if(e.type==='out')sound.say('lock-open',japanese()?'ja':'en')
  if(e.type==='stand'){walk.put(u,e);u.alt=-.05}
  if(e.type==='arrive')sound.say(['ride-end','tour-pad-end','tour-stop-end','tour-top'][e.leg],japanese()?'ja':'en')
 }
 function draw(dt){
  if(inside?.scene.draw)inside.scene.draw(u,dt)
  else{
   // Under the grow lamps the eye opens as it does in any lit room.
   // A passenger at the window looks out, so the eye is set for the Moon.
   view.scene.userData.room=landing&&trial.stage==='seat'?null:inside?.scene.light||null
   inside?.scene.update(u,time)
   view.draw(u,dt)
  }
 }
 function look(dx,dy){u.az-=dx;u.alt=Math.max(-1.51,Math.min(1.51,u.alt-dy))}
 function key(e){
  if(e.code==='Escape'){e.preventDefault();choosing?closeDay():exit();return}
  if(choosing)return
  if(!entered||vr)return
  if(/^(Key[WASD]|Arrow|Shift)/.test(e.code))keys[e.code]=true
  else if((e.code==='KeyE'||e.code==='Space'||e.code==='Enter')&&!e.repeat)use()
  else if(e.code==='KeyF'&&u.graphics.cinematic&&!e.repeat){
   if(meter){meter.remove();meter=null}
   else{
    meter=document.createElement('output')
    meter.className='visitFps';meter.textContent='… FPS'
    document.body.append(meter);since=performance.now();frames=0
   }
  }
  else if(e.code==='KeyT'&&!e.repeat)openDay()
  else if(e.code==='KeyV'&&!e.repeat&&!u.helmet.off)u.helmet.visor=walk.e.visor=!walk.e.visor
  else return
  e.preventDefault()
 }
 window.addEventListener('keyup',e=>{delete keys[e.code]})
 window.addEventListener('blur',()=>{keys={}})
 window.addEventListener('pointerdown',e=>{if(entered&&!vr&&!choosing)drag={x:e.clientX,y:e.clientY,id:e.pointerId}})
 window.addEventListener('pointermove',e=>{
  if(!drag||drag.id!==e.pointerId)return
  look(.004*(e.clientX-drag.x),.004*(e.clientY-drag.y));drag.x=e.clientX;drag.y=e.clientY
 })
 for(const name of ['pointerup','pointercancel'])window.addEventListener(name,()=>{drag=null})
 return {card,action:act,stop,tick,key,get active(){return active},get entered(){return entered},
  get side(){return entered?'':more?'detail':'easy'},
  get trial(){return __QA__?trial:null},get walk(){return __QA__?walk:null},get view(){return __QA__?view:null},
  get u(){return __QA__?u:null},get ready(){return !!view&&!warm},
  get pass(){return __QA__?pass:null},get inside(){return __QA__?inside:null},
  get landing(){return __QA__&&landing},
  ...(__QA__?{sound,plan,movers:()=>movers(),futureGround,use,press:action,
   arrivalDoor:bridgeDoor,
   step(dt=1/60){advance(dt);draw(dt)},
   quiet(dt=1/60){advance(dt)},
   load,doors,go,log,readLog,vrOptions,
   // For a replay: {dt, due(name)}, and the work that is under way.
   follow(s){script=s;u.helmet.replayView=s?.recenter},
   jobs:()=>[warm,pass&&!pass.scene&&pass.job,change&&!change.done&&change.job].filter(Boolean),
   async enterRoom(name){
    trial.skip('lock')
    const job=load(name);let q;while(!(q=job.next()).done)await next()
    pass={door:doors.find(d=>d.room===name),out:false};arrive(q.value);pass=null
   },
   async photo(level,n=6){
    u.manual=u.freeze=true
    u.graphics=level==='smooth'?smooth():{...preset(level),filmTone:true};u.renderScale=100
    await view.preload(u.graphics)
    for(const _ of view.prepare(u))await next()
    for(let i=0;i<n||view.ground.busy()&&i<70;i++)view.draw(u,i?0.0001:0)
    return view.renderer.info.render
   }}:{})}
}
