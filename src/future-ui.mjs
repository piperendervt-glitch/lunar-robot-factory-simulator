import {rideDay,setSeen} from './future-date.mjs'
import {rideState,speed} from './future-ride.mjs'
import {plan,futureGround,rideAt} from './future-plan.mjs'
import {headsetPictures} from './vr-demo.mjs'
import {preset} from './graphics.mjs'
import {made,painted} from './loading.mjs'
import {prepareVisit} from './visit-warm.mjs'
import {waitingRoom} from './trial-wait.mjs'

// Keep the original single-sample preview and the QA screen profile.
const smoothRide=()=>({...headsetPictures.smooth(),tourVR:true,aa:0,shadow:1,reach:8})
export function excursionDesk({D,button},stage,hud,dialog,home,settings,loading,enterHeadset){
 let connection
 const help=()=>D('Space or trigger to board · drag or use arrow keys to look · F for film colour · H for controls · Esc or B to leave',
  'スペースかトリガーで後席へ　ドラッグ・矢印で視線移動　F で映画の色調を切替　H で操作表示　Esc か B で終了')
 let active=false,mark=1,error='',ride,view,u,warm,entered=false,pending=false,vr=false,drag,notice
 const next=()=>new Promise(requestAnimationFrame)
 let blur=true,filmTone=true,fade=false,links,preview,first=false
 let outside,started,seconds,veiled=false,wait,chosen=false
 // Share the device's quality but never mutate its colour preference.
 const picture=g=>({...g,filmTone})
 function switchTone(){
  // F in the headset only overrides this visit, never the monitor or the saved preference.
  if(vr){u.graphics.filmTone=!u.graphics.filmTone;return}
  chosen=true
  filmTone=!filmTone
  u.graphics.filmTone=filmTone
  if(preview)preview.filmTone=filmTone
 }

 function card(){
  const label=D('Tour the base about 13 years from now','約 13 年後の基地を見学する')
  const steps=[D('Cargo airlock','貨物用エアロック'),D('Assembly works','組立工場'),D('First lander','最初の着陸機'),D('Lookout','展望の丘')]
  return [label,'<div class="vrCard"><p>'+D('Tour the projected base. After installing the three workshop machines and assembling a fleet of two rovers in a mission, open Menu → Long-term construction on PC to simulate the build month by month.','見学するのは将来の基地です。本編で工場の設備3種とローバー2台をそろえると、PCの「メニュー → 長期建設計画」で建設を月ごとにシミュレーションできます。')+'</p>'+
   '<small>'+D('Choose a starting point. Your driver takes about five minutes. You control where you look.','出発する所を選びます。運転は運転手に任せ、約5分、自由に見回せます。')+'</small>'+
   '<div class="row wrap">'+steps.map((x,i)=>button('future:'+(i+1),(i+1)+'　'+x,mark===i+1?'sel':'')).join('')+'</div>'+
   '<div class="row wrap">'+button('future:blur',D('Motion blur · screen only','走行時のぼけ・画面のみ')+' '+(blur?'ON':'OFF'),blur?'sel':'')+
   button('future:filmTone',D('Film colour','映画の色調')+' '+(filmTone?'ON':'OFF'),filmTone?'sel':'')+'</div>'+
   '<div class="row wrap"><span>'+D('Boarding','乗り方')+'</span>'+
   button('future:walk',D('Walk to the seat','歩いて席へ移る'),fade?'':'sel')+
   button('future:boarding',D('Briefly fade to black','一瞬暗くして席へ移る'),fade?'sel':'')+'</div>'+
   '<p>'+help()+'</p><div class="row wrap">'+button('future:flat',D('Enter on this screen','この画面で入る'),'hot',!stage.excursion)+
   button('future:vr',D('Enter in VR · smooth','VR で入る・なめらか優先'),'',!stage.excursion)+'</div>'+
   '<small id="futurePreparing" role="status">'+(stage.excursion?error:D('WebGL 2 is required.','WebGL 2 が必要です。'))+'</small></div>']
 }
 function reset(){
  first=false
  ride=rideState(plan.car,mark)
  u={frame:ride.frame,graphics:headsetPictures.smooth('visit'),renderScale:100,
   alt:-.075,az:ride.frame.car.yaw-Math.PI/2,helmet:{stable:true,action(k){
    if(entered&&(k==='inspect'||k==='visor'))ride.board(fade)
    if(k==='return')stage.endXR()
   }}}
  if(chosen)u.graphics.filmTone=filmTone
 }
 function stop(){
  if(connection)return connection.back()
  active=veiled=false
  loading?.close()
  view?.display?.clear()
  links?.return();links=preview=null
  warm?.return();warm=null
  wait?.dispose();wait=null
  notice?.remove();notice=null
  finishOutside()
  pending=entered=vr=false;drag=null
  hud.hidden=false
  document.getElementById('home').inert=false
 }
 function finishOutside(){
  outside?.remove();outside=null
  if(u)delete u.cabinPreview
 }
 function progress(){
  const elapsed=Math.floor((performance.now()-started)/1000)
  if(seconds===elapsed)return
  seconds=elapsed
  outside.textContent=D('Preparing the outside view. Depressurization starts when it is ready. Drag to look around.',
   '外の景色を準備しています。準備が終わると減圧が始まります。ドラッグで見回せます。')+
   D(' ('+seconds+' seconds elapsed)','（'+seconds+' 秒経過）')
 }
 function exit(){
  if(connection)return connection.back()
  stop();home()
 }
 function cardAgain(e){
  stop();reset()
  active=true
  document.getElementById('home').inert=true
  error=e?D('Could not enter. Try again. ','開始できませんでした。もう一度お試しください。')+
   String(e.message||e).replace(/[<>&]/g,''):''
  dialog('future')
  warm=cardPreview()
 }
 // The film landscape and the headset landscape cannot share a queue
 // of shader links. Start the right one after the entrance is chosen.
 const cardPreview=()=>stage.excursion&&!settings()?.cinematic?prepare():null
 function onScreen(){
  if(!entered){
   if(vr)cardAgain()
   return action('flat')
  }
  // Keep this ride's seat, time and direction. Prepare the monitor
  // programs against the same frame before the clock resumes.
  entered=first=false
  delete u.helmet
  return action('flat')
 }
 function* prepare(flat){
  // Let the card paint and dispatch its first input before committing
  // to one of two expensive programs for the same metal and suit.
  if(!flat&&!pending){yield;yield}
  const desktop=flat||picture(settings())
  // A saved photoreal preset already identifies the metal and suit
  // variants. Start those links while building the site. No change to
  // the headset preset or to the graphics used for the actual frames.
  const initial=(flat||!vr&&!desktop.cinematic&&desktop.level==='photoreal')?desktop:u.graphics
  let turns=0
  while(!(view=stage.excursion(true,initial,true))){made('build',++turns,10);yield}
  view.preload(vr?u.graphics:desktop)
  // Work shared by both views can be resumed after an early choice.
  // Do it ahead of the optional headset preview on an idle card.
  if(!flat&&!pending&&view.prepareLighting)yield* view.prepareLighting()
  if(flat){
   const screen={...u,graphics:flat,renderScale:flat.scale,blur,cabinPreview:true}
   delete screen.helmet
   yield* view.prepare(screen,flat,()=>{u.cabinPreview=first=true})
  }else yield* view.prepare(u,desktop,()=>{first=true})
  first=true
 }
 async function action(k){
  if(!active){
   active=true;chosen=false;error=''
   filmTone=settings().cinematic?settings().filmTone:true
   document.getElementById('home').inert=true
   reset();dialog('future')
   setSeen(__QA__&&globalThis.filmDay||rideDay)
   warm=cardPreview()
   return
  }
  if(entered||pending)return
  if(k==='boarding'||k==='walk'||k==='blur'||k==='filmTone'){
   if(k==='blur')blur=!blur
   else if(k==='boarding'||k==='walk')fade=k==='boarding'
   else switchTone()
   dialog('future');return
  }
  if(+k>=1&&+k<=4){
   mark=+k;reset();warm?.return();warm=cardPreview()
   dialog('future');return
  }
  pending=veiled=true;error=''
  if(!warm&&!first)warm=prepare()
  const title=D('The base 13 years on','約 13 年後の基地')
  vr=k==='vr'
  if(vr)return enterHeadset({title,scene:'visit',back:exit,ended:exit,failed:cardAgain,
   started:entry=>{connection=entry},cleanup:()=>{connection=null},
   reset:cardAgain,retry:()=>action('vr'),flat:onScreen,prepare:begin})
  loading?.open(title,{scene:'visit',hint:help(),back:exit})
  const request=u
  try{await begin(()=>active&&u===request)}
  catch(e){if(active&&u===request)cardAgain(e)}
 }
 async function begin(valid){
   const request=u
   let flat
   if(vr){
    // Finish every batch before handing over the first live frame. The
    // headset draws the waiting sign on its own clock between batches.
    if(stage.session){
     const pendingView=warm
     warm=(function*(){
      if(pendingView)yield* pendingView
      if(view.collectVisit)yield* prepareVisit(view,u,()=>wait)
     })()
    }
    while(stage.session&&valid()&&u===request&&warm){
     if(warm.next().done){warm=null;break}
     await new Promise(r=>setTimeout(r,0))
    }
    if(!valid()||u!==request)return
   }
   // Keep the instructions and exit control alive throughout a cold
   // start. The iterator can resume where the card left it, including
   // partially submitted programs. Never advance the ride while loading.
   else if(!first&&warm||settings().cinematic){
    if(settings().cinematic)first=false
    if(loading)await painted()
    if(!valid()||u!==request)return
    // A second set of exterior programs for the smooth preview can
    // starve the requested desktop links on a cold cache. Stop that
    // queue while the card is still visible. Preserve a ready cab.
    const desktop=picture(settings())
    if(desktop.cinematic||desktop.density>=2){
     flat=desktop
     warm?.return()
     warm=prepare(flat)
    }
    const status=document.getElementById('futurePreparing')
    const start=performance.now()
    let elapsed=-1
    while(!first&&warm&&active&&u===request){
     const seconds=Math.floor((performance.now()-start)/1000)
     if(status&&elapsed!==seconds){
      elapsed=seconds
      status.textContent=D('Preparing the view ('+seconds+' seconds elapsed)','見学の準備中（'+seconds+' 秒経過）')
     }
     // Pack short irradiance slices into one animation frame, but
     // don't busy-wait on an asynchronous shader link.
     const until=performance.now()+8
     do{
      const t=performance.now()
      if(warm.next().done){warm=null;break}
      if(performance.now()-t<1)break
     }while(!first&&performance.now()<until)
     if(!warm||first)break
     await next()
    }
    if(u!==request)return
   }
   if(!valid())return
   if(!u.cabinPreview){warm?.return();warm=null}
   view=stage.excursion(false,vr?u.graphics:flat||settings())
   if(!vr){
    preview=flat?null:picture(smoothRide())
    u.blur=blur
    u.graphics=flat||picture(settings())
    u.renderScale=u.graphics.scale
    delete u.helmet
    if(!flat){
     view.preload(u.graphics)
     if(u.graphics.density>=2)links=view.screenPrograms(u)
    }
   }
   entered=true
   dialog('');hud.hidden=true
   if(u.cabinPreview||links&&mark===1){
    outside=document.createElement('output')
    outside.className='rideHelp'
    outside.style.top='4%';outside.style.bottom='auto'
    document.body.append(outside)
    started=performance.now();seconds=-1
    progress()
   }
   if(!vr)screen(0)
   pending=false;wait?.dispose();wait=null
 }
 function screen(dt){
  if(links&&(u.manual||links.next().done)){
   links.return();links=preview=null
  }
  // photo() reads the light meter synchronously for a frozen frame.
  // Resume the normal asynchronous meter along with the ride clock.
  if(__QA__&&u.manual&&!u.freeze)u.manual=false
  view.draw(links?{...u,graphics:preview}:u,dt)
  if(veiled){veiled=false;loading?.close()}
 }
 function present(dt){
  if(!entered||vr||u.manual||u.freeze)return false
  screen(dt)
  return true
 }
 function tick(dt,frame,now){
  if(!entered){
   if(vr&&stage.xr&&frame){
    wait??=waitingRoom(stage.iconRenderer,D('The base 13 years on','約 13 年後の基地'),
     D('Preparing the tour','見学の準備をしています'),D('The first time takes longer. Please keep the headset on.','初めての時は少し長くかかります。そのままお待ちください'),
     loading?.words,loading&&(()=>loading.part))
    wait.draw(frame,stage.xrSpace,now)
   }
   if(!pending&&warm){
    try{if(warm.next().done)warm=null}
    catch(e){cardAgain(e);warm=null;return}
    const status=document.getElementById('futurePreparing')
    if(status&&!error)status.textContent=warm&&loading?D('Getting ready meanwhile: ','先に準備を進めています：')+loading.words():''
   }
   return
  }
  if(vr&&!stage.xr)return exit()
  if(__QA__&&u.freeze){view.display?.clear();return}
  dt=Math.min(dt,.25)
  if(outside){
   // The headset preview can already be warm when the visitor chooses
   // the desktop. Keep the same time hold while the latter links.
   if(links){
    progress()
    screen(dt)
    if(!links)finishOutside()
    return
   }
   if(!u.manual&&warm&&!warm.next().done){
    // A closed door hides everything still linking. Look controls and
    // the boarding request stay live, but the door clock must wait.
    progress();screen(dt);return
   }
   warm?.return();warm=null
   finishOutside()
  }
  ride.advance(dt)
  if(!vr&&!links&&!u.manual&&u.graphics.level==='photoreal'&&view.display){
   view.display.submit(dt,present)
  }else{
   view.display?.clear()
   screen(dt)
  }
 }
 function look(dx,dy){
  u.az-=dx;u.alt=Math.max(-1.51,Math.min(1.51,u.alt-dy))
 }
 function key(e){
  if(e.code==='Escape'){e.preventDefault();exit();return}
  if(!entered)return
  if(e.code==='KeyF'&&!e.altKey&&!e.metaKey&&!e.ctrlKey){
   if(!e.repeat)switchTone()
   e.preventDefault()
   return
  }
  if(vr)return
  if(e.code==='Space'||e.code==='Enter')ride.board(fade)
  else if(e.code==='KeyH'){
   if(notice){notice.remove();notice=null}
   else{
    notice=document.createElement('output');notice.className='rideHelp'
    notice.textContent=help();document.body.append(notice)
   }
  }else if(e.code.startsWith('Arrow'))look(.15*((e.code==='ArrowRight')-(e.code==='ArrowLeft')),.09*((e.code==='ArrowDown')-(e.code==='ArrowUp')))
  else return
  e.preventDefault()
 }
 window.addEventListener('pointerdown',e=>{if(entered&&!vr)drag={x:e.clientX,y:e.clientY,id:e.pointerId}})
 window.addEventListener('pointermove',e=>{
  if(!drag||drag.id!==e.pointerId)return
  look(.004*(e.clientX-drag.x),.004*(e.clientY-drag.y));drag.x=e.clientX;drag.y=e.clientY
 })
 for(const name of ['pointerup','pointercancel'])window.addEventListener(name,()=>{drag=null})
 return {card,action,stop,tick,key,get active(){return active},get entered(){return entered},
  get state(){return active?ride.frame:null},
  get view(){return __QA__?view:null},get u(){return __QA__?u:null},get ready(){return !!view&&!warm},
  ...(__QA__?{
   plan,futureGround,rideAt,
   // Revisit old time codes relative to the original departure cue.
   departure(){ride.sit()},
   distance(s){
    ride=rideState(plan.car,1)
    ride.advance(9)
    ride.sit()
    u.frame=ride.advance(2.7+s/speed)
    return u.frame
   },
   seek(n,seconds=0){
    ride=rideState(plan.car,n)
    u.frame=ride.advance(seconds)
    return u.frame
   },
   advance(dt){ride.advance(dt);view.draw(u,.2)},
   async photo(camera,level,n=6){
    u.freeze=u.manual=true;u.camera=camera
    u.graphics=picture(level==='smooth'?smoothRide():preset(level));u.renderScale=100
    await view.preload(u.graphics)
    for(const _ of view.prepare(u))await next()
    for(let i=0;i<n||view.ground.busy()&&i<70;i++)view.draw(u,2)
    return {calls:view.renderer.info.render.calls,triangles:view.renderer.info.render.triangles,
     ...Object.fromEntries(Object.entries(view.models).map(([key,o])=>[key,view.faces(o)]))}
   }}:{})}
}
