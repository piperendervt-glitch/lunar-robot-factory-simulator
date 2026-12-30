// The microphone of a recorded visit, kept as it comes: 48 kHz, 24 bit, one
// channel, no filter of ours. Runs on while a microphone is missing, with
// silence in its place, so that the file never loses its time.
import {ofHeadset,pickMicrophone} from './breath.mjs'
import {voice} from './play-lines.mjs'

// One block is a tenth of a second: its loudness always, its samples while
// recording. Date is the one clock the audio thread shares with the page.
export function voiceBlocks(rate,block=Math.round(rate/10)){
 let n=0,sum=0,peak=0,total=0,at=0,bytes=null
 return {
  on:false,
  take(x,length,clock,send){
   for(let i=0;i<length;i++){
    if(!n){sum=peak=0;at=clock()+1000*i/rate;bytes=this.on?new Uint8Array(3*block):null}
    const v=x?x[i]:0,a=v<0?-v:v
    sum+=v*v;if(a>peak)peak=a
    if(bytes){
     const s=Math.max(-8388608,Math.min(8388607,Math.round(v*8388608)))
     bytes[3*n]=s&255;bytes[3*n+1]=s>>8&255;bytes[3*n+2]=s>>16&255
    }
    if(++n===block){
     send({rms:Math.sqrt(sum/n),peak,at,...(bytes?{bytes,sample:total}:{})},bytes)
     if(bytes)total+=n
     n=0
    }
   }
  }
 }
}
const worklet=()=>`const make=${voiceBlocks};registerProcessor('voice',class extends AudioWorkletProcessor{
 constructor(){super();this.b=make(sampleRate);this.port.onmessage=({data})=>{if(data==='end')this.over=true;else this.b.on=data==='on'}}
 process([x],[y]){
  if(this.over)return false
  this.b.take(x[0],y[0].length,Date.now,(m,bytes)=>this.port.postMessage(m,bytes?[bytes.buffer]:[]))
  return true
 }})`
const decibels=x=>x>1e-7?20*Math.log10(x):-140

// changed(): the choice or the state is another. block(): a tenth of a second.
export function playMicrophone({changed=()=>{},block=()=>{},say=()=>{}}={}){
 const state={mic:'closed',name:'',error:'',list:[],level:0,db:-140,heard:false,muted:true,asleep:false}
 let context,node,source,stream,opening=null,wanted='',floor=0,asked=0,again=0,running=false
 async function engine(){
  if(node)return
  if(!globalThis.AudioContext||!globalThis.AudioWorkletNode)throw Object.assign(Error('AudioWorklet'),{name:'NotSupportedError'})
  // Long buffers: nobody listens to this, and a busy computer drops less.
  const mine=context??=new AudioContext({sampleRate:voice.rate,latencyHint:'playback'})
  await mine.audioWorklet.addModule('data:text/javascript;charset=utf-8,'+encodeURIComponent(worklet()))
  if(context!==mine||node)return
  node=new AudioWorkletNode(mine,'voice',{numberOfInputs:1,numberOfOutputs:1,outputChannelCount:[1],channelCount:1,channelCountMode:'explicit'})
  node.port.onmessage=({data})=>heard(data)
  // Silent. A node is run only if it leads to the speakers.
  node.connect(mine.destination)
  if(running)node.port.postMessage('on')
 }
 function heard({rms,peak,at,bytes,sample}){
  const db=decibels(rms)
  Object.assign(state,{db,level:Math.max(0,Math.min(1,(db+70)/50))})
  if(source){
   if(peak>2e-5)state.muted=false
   floor=Math.min(db,floor+.1)
   if(db>-62&&db>floor+10)state.heard=true
  }
  if(bytes)block(bytes,sample,at-Date.now()+performance.now())
 }
 function drop(){
  source?.disconnect();source=null
  for(const t of stream?.getTracks()||[]){t.onended=null;t.stop()}
  stream=null
 }
 const listen=id=>navigator.mediaDevices.getUserMedia({audio:{
  // Each of these would take the breath away.
  echoCancellation:false,noiseSuppression:false,autoGainControl:false,voiceIsolation:false,channelCount:1,
  ...(id?{deviceId:{exact:id}}:{})}})
 const devices=async()=>(await navigator.mediaDevices.enumerateDevices().catch(()=>[])).filter(d=>d.kind==='audioinput')
 async function open(id=wanted){
  const mine=opening={}
  state.error='';if(state.mic!=='open'){state.mic='asking';changed()}
  try{
   if(!navigator.mediaDevices?.getUserMedia)throw Object.assign(Error('getUserMedia'),{name:'NotSupportedError'})
   await engine()
   if(mine!==opening||!node)return
   let next=await listen(id)
   if(!id){
    // Names are readable only once one microphone has been allowed.
    const better=pickMicrophone(await devices(),next.getAudioTracks()[0]?.label)
    if(mine!==opening){next.getTracks().forEach(t=>t.stop());return}
    const other=better&&await listen(better.deviceId).catch(()=>null)
    if(other){next.getTracks().forEach(t=>t.stop());next=other}
   }
   if(mine!==opening||!node){next.getTracks().forEach(t=>t.stop());return}
   drop()
   stream=next
   source=context.createMediaStreamSource(stream);source.connect(node)
   const track=stream.getAudioTracks()[0],s=track.getSettings?.()||{}
   track.onended=()=>{if(stream===next)lost()}
   floor=0
   const list=(await devices()).filter(d=>!['default','communications'].includes(d.deviceId)).map(d=>({id:d.deviceId,name:d.label}))
   if(mine!==opening)return
   Object.assign(state,{mic:'open',name:track.label,heard:false,muted:true,list})
   say('mic',{name:track.label,headset:ofHeadset(track.label),settings:{...s,deviceId:undefined,groupId:undefined}})
  }catch(e){
   if(mine!==opening)return
   console.warn('Microphone',e?.name,e?.message)
   drop()
   Object.assign(state,{mic:'closed',name:'',level:0,
    error:{NotAllowedError:'denied',NotFoundError:'none',OverconstrainedError:'none',NotReadableError:'busy',NotSupportedError:'sound'}[e?.name]||'other'})
   say('mic-failed',state.error)
  }finally{if(mine===opening)opening=null}
  wake();changed()
 }
 function lost(){
  drop();Object.assign(state,{mic:'closed',error:'gone',level:0})
  say('mic-failed','gone');again=performance.now()+1500;changed()
 }
 // A browser may hold sound back until the first press.
 function wake(){
  state.asleep=!!context&&context.state!=='running'
  if(!state.asleep||performance.now()-asked<900)return
  asked=performance.now();context.resume().catch(()=>{})
 }
 // The headset's microphone appears when Link starts.
 globalThis.navigator?.mediaDevices?.addEventListener?.('devicechange',async()=>{
  if(!node||opening)return
  if(state.mic!=='open'){again=0;return}
  if(wanted)return
  const found=pickMicrophone(await devices(),state.name)
  if(found&&!opening&&node)open()
 })
 return {state,open,
  get stream(){return stream},
  choose(id){wanted=id;return open()},
  // Every picture, on the card and in the headset.
  tick(){
   if(!context)return
   wake()
   // One that was unplugged is asked for again, any other mistake is not.
   if(state.error==='gone'&&!opening&&performance.now()>again){again=performance.now()+4000;wanted='';open().then(()=>{if(state.mic!=='open')state.error='gone'})}
  },
  record(on){running=on;node?.port.postMessage(on?'on':'off')},
  close(){
   opening=null;running=false;drop()
   if(node)node.port.onmessage=null
   node?.port.postMessage('end');node?.disconnect();node=null
   context?.close().catch(()=>{});context=null
   Object.assign(state,{mic:'closed',name:'',error:'',level:0,heard:false,muted:true})
  }
 }
}
