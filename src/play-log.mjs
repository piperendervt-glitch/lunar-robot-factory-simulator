// Records a visit in the headset: where the head and hands were in every
// picture, what was pressed and what happened. Only the --record launcher
// adds a microphone track. Kept on this computer by the page's own server (tools/
// play-http.mjs). Without that server nothing here is offered.
import {VERSION,voice,poseOf,handOf,eyesOf} from './play-lines.mjs'
import {playMicrophone} from './play-mic.mjs'
import {vlogOnly} from './breath.mjs'
import {vrDust} from './vr-options.mjs'

const two=n=>String(n).padStart(2,'0')
const nameOf=d=>''+d.getFullYear()+two(d.getMonth()+1)+two(d.getDate())+'-'+two(d.getHours())+two(d.getMinutes())+two(d.getSeconds())
const escape=s=>s.replace(/[&<>"]/g,c=>'&#'+c.charCodeAt(0)+';')
const text=new TextEncoder()

// One file on its way to the disk. What is not yet confirmed stays here and
// is sent again, from wherever the server says it has got to.
export function pieces(send,most=4<<20){
 let list=[],kept=0,waiting=0,busy=false
 return {
  get waiting(){return waiting},get kept(){return kept},
  add(bytes){if(bytes.length){list.push(bytes);waiting+=bytes.length}},
  async flush(last=false){
   // A final keepalive may overtake an unfinished request. Both writes
   // start at the same byte, so the server appends only the missing suffix.
   if(!waiting||busy&&!last)return true
   const backup=busy
   busy=true
   try{
    let n=0,k=0
    while(k<list.length&&(!k||n+list[k].length<=most))n+=list[k++].length
    const piece=new Uint8Array(n)
    let at=0
    for(const b of list.slice(0,k)){piece.set(b,at);at+=b.length}
    if(backup){await send(kept,piece,true);return true}
    let done=await send(kept,piece,last)-kept
    if(!(done>=0))throw Error('The file on the disk is shorter than before')
    kept+=done;waiting-=done
    while(done>0&&list.length){
     if(list[0].length<=done)done-=list.shift().length
     else{list[0]=list[0].subarray(done);done=0}
    }
    return true
   }catch{return false}
   finally{if(!backup)busy=false}
  }
 }
}

// changed(): draw the card again. tell(text): a line on the page, when no card
// is open.
export function playLog({D,button},changed=()=>{},tell=()=>{}){
 // The page itself knows that this is a motion-only session. A fast VR
 // click must not miss the first frames while the free-space probe runs.
 let server=vlogOnly?{folder:'recordings'}:null,asked=false,on=true,id='',lines=[],files=null,failed=0,sent=0
 let space,floorNow='',eyesNow='',options='',watched=null,saved=null,shown=''
 let armed=false
 const now=()=>performance.now()
 const write=v=>{if(files)lines.push(JSON.stringify(v))}
 const mark=(name,data)=>write(['e',+now().toFixed(1),name,data])
 const visibility=()=>mark('headset',watched?.visibilityState),reset=()=>mark('reset')
 const mic=vlogOnly?null:playMicrophone({changed:()=>changed(),say:mark,block(bytes,sample,at){
  if(!files)return
  files.voice.add(bytes)
  write(['a',sample,+at.toFixed(1)])
  // Goes on when the headset is laid down and sends no pictures.
  keep()
 }})
 const post=(name,folder)=>async(at,piece,last)=>{
  const r=await fetch((vlogOnly?'/record/vlog/':'/record/')+folder+'/'+name+'/'+at,{method:'POST',headers:{'Content-Type':'application/octet-stream'},body:piece,keepalive:(last||vlogOnly)&&piece.length<6e4})
  if(!r.ok)throw Error(r.status)
  return (await r.json()).size
 }
 async function flush(f,last=false){
  if(!f)return true
  if(f===files&&lines.length){f.moves.add(text.encode(lines.join('\n')+'\n'));lines=[]}
  const ok=(await Promise.all([f.moves.flush(last),f.voice?.flush(last)??true])).every(Boolean)
  failed=ok?0:failed+1
  return ok
 }
 function keep(){
  if(!files||now()-sent<(vlogOnly?250:1000))return
  sent=now()
  if(mic?.state.heard)files.heard=true
  flush(files)
 }
 const place=()=>server.folder+'\\'+saved.id
 // After the visit the rest goes out, however long the server is away.
 async function finish(f){
  for(;;){
   const ok=await flush(f)
   if(!f.moves.waiting&&!f.voice?.waiting)break
   if(!ok){changed();tell(unsaved())}
   // A periodic write can still be in flight. Let its network callback
   // run instead of starving it with an unbounded microtask loop.
   await new Promise(r=>setTimeout(r,ok?16:2000))
  }
  saved={id:f.id,seconds:f.voice?f.voice.kept/voice.rate/voice.bytes:f.seconds,heard:f.heard}
  if(leaving===f)leaving=null
  changed();tell(keptText())
 }
 let leaving=null
 const launcher=vlogOnly?'start-vr-trial.cmd':'start-vr-trial-record.cmd'
 const unsaved=()=>D('Saving the recording. If this stays, restart '+launcher+' and leave this page open.','記録を保存しています。終わらない時は、この画面を開いたまま '+launcher+' をもう一度実行してください。')
 const keptText=()=>D('Recording saved: ','記録を保存しました：')+place()+'（'+Math.floor(saved.seconds/60)+D(' min ',' 分 ')+Math.floor(saved.seconds%60)+D(' s',' 秒')+(vlogOnly?D(', motion only','、動きのみ'):saved.heard?'':D(', the microphone heard nothing','、マイクには何も聞こえませんでした'))+'）'
 globalThis.addEventListener?.('pagehide',()=>{flush(files||leaving,true)})
 if(vlogOnly)globalThis.document?.addEventListener?.('visibilitychange',()=>{
  if(document.hidden)flush(files||leaving,true)
 })
 globalThis.addEventListener?.('beforeunload',e=>{if(files||leaving)e.preventDefault()})
 const soundState=()=>{
  if(vlogOnly)return 'motion'
  const s=mic.state
  return s.error?'failed':s.mic!=='open'?'asking':s.asleep?'asleep':s.heard?'heard':s.muted?'muted':'quiet'
 }
 const words={
  motion:()=>D('Vlog · recording motion only. B twice to finish.','Vlog 撮影用　動きのみ記録中　右手の B を 2 回で終了'),
  heard:()=>D('Recording. The microphone hears you.','記録中　マイクに音が届いています'),
  quiet:()=>D('Recording. Breathe out to test the microphone.','記録中　息を吐いてマイクを確かめてください'),
  muted:()=>D('Recording, but the microphone gives no sound.','記録中　マイクの音が届いていません'),
  asleep:()=>D('Recording the movements. Sound has not started.','動きだけ記録中　音が始まっていません'),
  asking:()=>D('Recording the movements. The microphone is not open yet.','動きだけ記録中　マイクの許可を待っています'),
  failed:()=>D('Recording the movements only. The microphone cannot be used.','動きだけ記録中　マイクを使えません')
 }
 return {
  mic,mark,
  get offered(){return !!server},get running(){return !!files},get stream(){return files&&mic?.state.mic==='open'?mic.stream:null},
  // The card is open: ask the server, then the microphone, before the
  // headset goes on and hides the browser's question.
  async arm(){
   armed=true
   if(!asked){
    asked=true
    if(!/^http/.test(globalThis.location?.protocol))return
    const info=await fetch('/record/').then(r=>r.ok?r.json():null).catch(()=>null)
    if(info&&!!info.vlog===vlogOnly)server=info
    if(!server||!armed)return
    changed()
   }
   if(server&&on&&mic?.state.mic==='closed')await mic.open()
  },
  close(){armed=false;if(!files)mic?.close()},
  async press(k){
   if(!server)return
   if(k==='record'){on=!on;changed();if(!mic)return;if(on)await mic.open();else mic.close();changed()}
   else if(mic&&k.startsWith('record-mic:')){const m=mic.state.list[+k.slice(11)];if(m)await mic.choose(m.id)}
  },
  // What the visitor chose, on the first line.
  begin(head){
   if(!server||!on||files)return false
   const start=new Date()
   id=nameOf(start);saved=null;lines=[];failed=0;floorNow=eyesNow=options='';shown=''
   files={id,moves:pieces(post('moves.jsonl',id)),voice:mic?pieces(post('voice.wav',id)):null,heard:false,seconds:0}
   write({v:VERSION,recenter:true,id,started:start.toISOString(),now:+now().toFixed(1),dustTier:vrDust,build:typeof __BUILD_STAMP__==='undefined'?'':__BUILD_STAMP__,...head,...(vlogOnly?{vlog:true,voice:null}:{voice})})
   sent=now()
   if(!mic)return true
   const {name,mic:m,error}=mic.state
   mark('mic',{name,state:error||m,settings:{...mic.stream?.getAudioTracks()[0]?.getSettings?.(),deviceId:undefined,groupId:undefined}})
   mic.record(true)
   return true
  },
  // At the end of a picture, when the world has taken the input in.
  picture({now:t,dt,frame,space:local,floor,choice,world,recenter,resumed}){
   if(!files)return
   const viewer=frame?.getViewerPose(local)
   if(!viewer)return
   if(watched!==frame.session){
    watched?.removeEventListener?.('visibilitychange',visibility)
    watched=frame.session
    frame.session.addEventListener?.('visibilitychange',visibility)
   }
   if(space!==local){
    space?.removeEventListener?.('reset',reset)
    space=local;local.addEventListener?.('reset',reset)
   }
   const eyes=JSON.stringify(eyesOf(viewer))
   if(eyes!==eyesNow){eyesNow=eyes;mark('eyes',JSON.parse(eyes))}
   if(floor){
    let at=null
    try{at=frame.getPose(floor,local)?.transform.matrix}catch{}
    const room=JSON.stringify([at?Array.from(at):null,Array.from(floor.boundsGeometry||[],p=>[p.x,p.z])])
    if(room!==floorNow){floorNow=room;mark('floor',JSON.parse(room))}
   }
   const o=JSON.stringify(choice)
   if(o!==options){options=o;mark('options',JSON.parse(o))}
   const hands={}
   for(const s of frame.session.inputSources)if(s.handedness==='left'||s.handedness==='right')hands[s.handedness]??=s
   const hand=s=>{
    const p=s?.gripSpace&&frame.getPose(s.gripSpace,local)
    return handOf(s,p?.transform,p?.emulatedPosition)
   }
   if(resumed)write(['e',t,'tracking-resumed'])
   if(recenter)write(['e',t,'recenter',recenter])
   const first=files.first==null
   files.first??=t
   files.seconds=Math.max(0,t-files.first)/1000
   write(['f',t,dt,poseOf(viewer.transform),hand(hands.left),hand(hands.right),world])
   if(vlogOnly&&first){sent=now();flush(files)}
  },
  // Every picture, before, during and after.
  tick(){mic?.tick();keep()},
  end(){
   watched?.removeEventListener?.('visibilitychange',visibility)
   space?.removeEventListener?.('reset',reset)
   watched=space=null
   armed=false
   if(!files)return
   mark('end');mic?.record(false)
   if(mic?.state.heard)files.heard=true
   const f=files
   if(lines.length){f.moves.add(text.encode(lines.join('\n')+'\n'));lines=[]}
   files=null;leaving=f;mic?.close()
   finish(f)
  },
  // For the sign before the base is ready.
  status(){return files?words[soundState()]():''},
  // For the visor: said once when it changes, not at every breath.
  news(){
   if(!files)return ''
   const s=failed>3?'disk':soundState()
   if(s===shown||shown==='heard'&&(s==='quiet'||s==='asleep'))return ''
   shown=s
   return s==='disk'?D('Cannot save the recording. Check the black window on the PC.','記録を保存できません。PC の黒い窓を確かめてください'):words[s]()
  },
  meter(){
   if(!mic)return
   const bar=globalThis.document?.getElementById('recordLevel'),line=bar&&document.getElementById('recordHeard')
   if(!bar)return
   bar.value=mic.state.level
   const t=this.hint()
   if(line.textContent!==t)line.textContent=t
  },
  hint(){
   if(!mic)return words.motion()
   const s=soundState()
   return s==='asking'?D('Waiting for the microphone…','マイクの許可を待っています…'):
    s==='asleep'?D('Click this page once.','この画面を一度クリックしてください。'):
    s==='heard'?D('The microphone hears you.','マイクに音が届いています。'):
    s==='muted'?D('No sound at all. The headset\'s microphone may start only when it is worn.','音がまったく届いていません。ヘッドセットのマイクは、かぶるまで始まらないことがあります。'):
    D('Breathe out and whistle. The bar should move.','息を吐いて、口笛を吹いてください。棒が動けば録音できます。')
  },
  card(){
   if(!server)return ''
   const result=leaving?'<p class="refused">'+unsaved()+'</p>':saved?'<output>'+escape(keptText())+'</output>':''
   if(vlogOnly)return '<div class="playRecord" data-vlog><div class="flex wrap">'+
    button('trial:record',D('Vlog · record motion','Vlog 用に動きを記録する')+' · '+(on?D('On','入'):D('Off','切')),on?'sel':'')+
    '<small>'+D('VR only. Head, hands and buttons stay on this PC. The microphone is disabled.','VR での頭と両手の動き、ボタン操作をこの PC に保存します。マイクは使用しません。')+'</small></div>'+
    (on?'<strong>'+D('Press B twice on the right controller to finish.','終了は右手の B ボタンを 2 回。')+'</strong>':
     '<p class="refused">'+D('Recording is off. This visit will not be saved.','記録が切れています。この見学は保存されません。')+'</p>')+
    (on&&server.free<3e9?'<p class="refused">'+D('Little room is left on the disk.','ディスクの空きが少なくなっています。')+'</p>':'')+result+'</div>'
   const s=mic.state
   const errors={denied:D('The microphone was not allowed. Allow it with the icon beside the address, then switch the recording off and on.','マイクが許可されませんでした。アドレス欄の横の印から許可して、記録を切って入れ直してください。'),
    none:D('No microphone was found.','マイクが見つかりません。'),busy:D('Another app is using the microphone.','ほかのアプリがマイクを使っています。'),
    gone:D('The microphone was disconnected. It is looked for again.','マイクの接続が切れました。探し直しています。')}
   return '<div class="playRecord"><div class="flex wrap">'+button('trial:record',D('Record this visit','この体験を記録する')+' · '+(on?D('On','入'):D('Off','切')),on?'sel':'')+
    '<small>'+D('On entering in VR, the movements of head and hands and the sound of the microphone are kept on this PC only.','VR で入ると、頭と手の動きと、マイクの音を、この PC の中だけに保存します。')+'</small></div>'+
    (on?(s.error?'<p class="refused">'+(errors[s.error]||D('The microphone could not be opened. Only movements are recorded.','マイクを開けませんでした。動きだけを記録します。'))+'</p>':
     '<div class="breathMeter"><meter id="recordLevel" min="0" max="1" value="0"></meter><span id="recordHeard">'+this.hint()+'</span></div>')+
     (s.list.length>1?'<div class="flex wrap"><small>'+D('Microphone','使うマイク')+'</small>'+s.list.map((m,i)=>button('trial:record-mic:'+i,escape(m.name||D('Microphone ','マイク ')+(i+1)),m.name===s.name?'sel':'')).join('')+'</div>':
      s.name?'<small>'+D('Microphone: ','使うマイク：')+escape(s.name)+'</small>':'')+
     '<small>'+D('Earphones keep the sound of the game out of the recording.','イヤホンを使うと、ゲームの音が録音に混ざりません。')+'</small>'+
     (server.free<3e9?'<p class="refused">'+D('Little room is left on the disk.','ディスクの空きが少なくなっています。')+'</p>':''):'')+
    result+'</div>'
  }
 }
}
