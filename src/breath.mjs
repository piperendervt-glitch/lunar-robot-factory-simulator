// The wearer's breath: from the headset's microphone, or worked out from what
// the legs and hands are doing. Sound is made and heard on this computer. It
// is neither stored nor sent anywhere. A visit is recorded by play-log.mjs.
import {breathing} from './helmet-air.mjs'
import {helmetVoice} from './helmet-voice.mjs'

// Set by the motion-only launcher before any settings or XR code runs.
// A saved preference must not open the mic, even in a different activity.
export const vlogOnly=globalThis.document?.querySelector?.('meta[name="lunar-vlog"]')?.content==='on'
export const breathModes=vlogOnly?['auto','off']:['mic','auto','off']
const worklet=()=>`const make=${helmetVoice};registerProcessor('helmet',class extends AudioWorkletProcessor{
 constructor(){super();this.v=make(sampleRate);this.c={};this.n=0;this.port.onmessage=e=>{if(e.data==='end')this.over=true;else Object.assign(this.c,e.data)}}
 process([x],[y]){
  if(this.over)return false
  const s=this.v.process(x[0],y[0],this.c)
  for(let i=1;i<y.length;i++)y[i].set(y[0])
  if(this.c.live&&++this.n%7===0)this.port.postMessage({...s})
  return true
 }})`
// Over Quest Link the headset is one microphone among those of the PC.
export const ofHeadset=label=>/oculus|quest|meta\b|horizon|virtual desktop|steam streaming|valve index|vive|pico/i.test(label||'')
export function pickMicrophone(devices,current=''){
 const inputs=devices.filter(d=>d.kind==='audioinput'&&!['default','communications'].includes(d.deviceId))
 return ofHeadset(current)?null:inputs.find(d=>ofHeadset(d.label))||null
}
// Breath through the microphone as litres a second.
export const heardFlow=({level,out})=>level<.05?0:(out?1.15:-.8)*level**.8
const activityOf=e=>e?.task?'work':e&&(e.move?.x||e.move?.y||e.auto)&&!e.fallen?'walk':'rest'

export function suitBreath(changed=()=>{}){
 const model=breathing()
 let mode='auto',context,node,starting,silent=false,stream,source,opening,lent=null,seen=null,seenAt=0,sent='',asked=0
 const state={mode,mic:'closed',name:'',error:'',flow:0,level:0,heard:false,howls:0}
 function closeMic(){
  source?.disconnect();source=null
  for(const t of stream?.getTracks()||[]){t.onended=null;t.stop()}
  stream=null;seen=null;Object.assign(state,{mic:'closed',name:'',level:0,heard:false})
 }
 const engine=()=>node?Promise.resolve():starting??=begin().finally(()=>{starting=null})
 async function begin(){
  const Context=globalThis.AudioContext
  if(!Context||!globalThis.AudioWorkletNode)throw Object.assign(Error('AudioWorklet'),{name:'NotSupportedError'})
  const mine=context??=new Context({latencyHint:'interactive'})
  // Not a blob: Chrome refuses those here when the game is opened as a file.
  await mine.audioWorklet.addModule('data:text/javascript;charset=utf-8,'+encodeURIComponent(worklet()))
  if(context!==mine)return // taken off meanwhile
  node=new AudioWorkletNode(context,'helmet',{numberOfInputs:1,numberOfOutputs:1,outputChannelCount:[2],channelCount:1,channelCountMode:'explicit'})
  node.port.onmessage=({data})=>{seen=data;seenAt=performance.now()}
  node.connect(context.destination)
  sent=''
 }
 const listen=device=>navigator.mediaDevices.getUserMedia({audio:{
  // These three are made to remove exactly this sound.
  echoCancellation:false,noiseSuppression:false,autoGainControl:false,channelCount:1,
  ...(device?{deviceId:{exact:device}}:{})}})
 async function openMic(){
  if(!navigator.mediaDevices?.getUserMedia)throw Object.assign(Error('getUserMedia'),{name:'NotSupportedError'})
  let next=await listen()
  // Names are readable only once one microphone has been allowed.
  const better=pickMicrophone(await navigator.mediaDevices.enumerateDevices().catch(()=>[]),next.getAudioTracks()[0]?.label)
  if(better){
   const headset=await listen(better.deviceId).catch(()=>null)
   if(headset){next.getTracks().forEach(t=>t.stop());next=headset}
  }
  return next
 }
 // Only one request at a time. A choice made meanwhile wins. `given` is a
 // microphone that is open already and stays its owner's.
 async function set(next,given=null){
  lent=given
  mode=state.mode=breathModes.includes(next)?next:'auto'
  state.error='';closeMic()
  const mine=opening={}
  try{
   // Calculated breath needs no sound yet. It begins with the first step.
   if(mode!=='mic')return changed()
   state.mic='asking';changed()
   await engine()
   if(mine!==opening)return
   wake()
   const got=given?given.clone():await openMic()
   if(mine!==opening){got.getTracks().forEach(t=>t.stop());return}
   stream=got
   const track=stream.getAudioTracks()[0]
   source=context.createMediaStreamSource(stream);source.connect(node)
   track.onended=()=>{if(stream===got)fail('gone')}
   Object.assign(state,{mic:'open',name:track.label,howls:0})
   changed()
  }catch(error){
   if(mine!==opening)return
   console.warn('Breath',error?.name,error?.message)
   fail({NotAllowedError:'denied',NotFoundError:'none',NotReadableError:'busy',NotSupportedError:'sound'}[error?.name]||'other')
  }
 }
 // A browser starts sound only after a press, so ask again now and then.
 function wake(){
  if(context?.state!=='suspended'||performance.now()-asked<900)return
  asked=performance.now();context.resume().catch(()=>{})
 }
 // Without a microphone the suit is still not silent.
 function fail(why){
  closeMic();mode=state.mode='auto';state.error=why
  changed()
 }
 // Once per picture. `active` is false while the clock is stopped.
 function tick(dt,{eva,active=true,volume=.65}={}){
  let flow=0
  if(mode==='mic'&&state.mic==='open'){
   // The latest report may be as old as a slow picture took to draw.
   const fresh=seen&&performance.now()-seenAt<400+1000*dt
   state.level=fresh?seen.level:0
   state.howls=seen?.howl||0
   if(state.level>.35)state.heard=true
   if(fresh)flow=heardFlow(seen)
  }else if(mode!=='off'&&active)flow=model(dt,activityOf(eva))
  state.flow=active?flow:0
  if(!node&&!starting&&!silent&&active&&mode==='auto')engine().catch(e=>{silent=true;console.warn('Breath',e?.name,e?.message)})
  if(node){
   if(active||mode==='mic')wake()
   const live=mode==='mic'&&state.mic==='open'
   const message={live,target:live?0:+state.flow.toFixed(2),loud:active&&mode!=='off'?volume:0},text=JSON.stringify(message)
   if(text!==sent){node.port.postMessage(message);sent=text}
  }
  return {flow:state.flow,active}
 }
 // The headset's microphone appears once Link has started.
 if(!vlogOnly)globalThis.navigator?.mediaDevices?.addEventListener?.('devicechange',async()=>{
  if(mode!=='mic'||state.mic!=='open'||lent)return
  const found=pickMicrophone(await navigator.mediaDevices.enumerateDevices().catch(()=>[]),state.name)
  if(found&&mode==='mic'&&state.mic==='open')set('mic')
 })
 return {state,set,tick,
  // Takes the suit off: the microphone is let go of at once.
  close(){
   if(!opening&&!context)return
   opening=null;closeMic()
   node?.port.postMessage('end');node?.disconnect();node=null
   context?.close().catch(()=>{});context=null
   state.flow=0
  }
 }
}
// The choice on the card and what the microphone is doing.
export function breathControls({D,button},s){
 const names={mic:D('My own (microphone)','自分の息（マイク）'),auto:D('Automatic','自動'),off:D('None','なし')}
 const errors={denied:D('The microphone was not allowed. Allow it with the icon beside the address, then press again.','マイクが許可されませんでした。アドレス欄の横の印から許可して、もう一度押してください。'),
  none:D('No microphone was found.','マイクが見つかりません。'),busy:D('Another app is using the microphone.','ほかのアプリがマイクを使っています。'),
  gone:D('The microphone was disconnected. Breathing is automatic now.','マイクの接続が切れました。いまは自動の息です。'),
  sound:D('This browser cannot make the sound of breath.','このブラウザーでは息の音を出せません。'),other:D('The microphone could not be opened.','マイクを開けませんでした。')}
 return '<div class="vrPictures"><small>'+D('Breath in the helmet','ヘルメットの中の息')+'</small>'+breathModes.map(k=>button('breath:'+k,names[k],k===s.mode?'sel':'')).join('')+'</div>'+
  (s.error?'<p class="refused">'+errors[s.error]+'</p>':'')+
  (s.mode==='mic'?'<div class="breathMeter"><meter id="breathLevel" min="0" max="1" value="0"></meter><span id="breathHeard">'+breathHint(D,s)+'</span></div>':'')+
  '<small>'+(vlogOnly?D('Vlog · microphone disabled','Vlog 撮影用　マイク不使用'):s.mode==='mic'?D('Earphones are best. Your breath is only played back here: it is not recorded or sent.','イヤホンがおすすめです。息はこの PC で鳴らすだけで、録音も送信もしません。'):
   D('With the microphone you hear your own breath.','マイクを使うと、自分の息が聞こえます。'))+'</small>'
}
export const breathHint=(D,s)=>s.mic!=='open'?D('Waiting for the microphone…','マイクの許可を待っています…'):
 s.heard?D('Your breath is heard.','息が聞こえています。'):D('Breathe out. The bar should move.','息を吐いてください。棒が動けば聞こえています。')
