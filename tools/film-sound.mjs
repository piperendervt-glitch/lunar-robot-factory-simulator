// The trial already has a mixer for pressure, speech, motors and doors.
// Run it on the recorded clock. OfflineAudioContext renders the graph
// only after all its sources and gain curves have been scheduled.
import {mixer} from '../src/sound.mjs'

export async function soundtrack(T,head,start,frames,fps){
 const rate=48000,from=Math.round(start*rate),length=Math.round(frames/fps*rate)
 const duration=(from+length)/rate,volume=head.volume??.65
 const context=new OfflineAudioContext(1,from+length,rate)
 const cache=new Map()
 const files=__TRIAL_AUDIO__
 // Predecode even the first sentence. Real-time decoder latency depends
 // on processor load and is independent of the recorded clock.
 for(const [id,bytes] of Object.entries(files)){
  if(id.includes('/')&&!id.startsWith(head.ja?'ja/':'en/'))continue
  const raw=atob(bytes)
  cache.set(raw,await context.decodeAudioData(Uint8Array.from(raw,c=>c.charCodeAt(0)).buffer))
 }
 let time=0,boots,cues=0,steps=0
 const later=[]
 const bus={
  get currentTime(){return time},destination:context.destination,
  createGain:()=>context.createGain(),createBiquadFilter:()=>context.createBiquadFilter(),
  createBufferSource(){
   const s=context.createBufferSource(),start=s.start.bind(s)
   s.start=(t=time,...args)=>{if(t<duration){start(t,...args);cues++}}
   return s
  },
  decodeAudioData(buffer){
   const a=new Uint8Array(buffer),chunks=[]
   for(let i=0;i<a.length;i+=16384)chunks.push(String.fromCharCode(...a.subarray(i,i+16384)))
   const value=cache.get(chunks.join(''))
   if(!value)throw Error('No offline sound for the selected language')
   return Promise.resolve(value)
  }
 }
 const {sound}=T,{start:begin,event,update}=sound
 sound.start=()=>{
  const previous=globalThis.AudioContext
  // Only these two synchronous constructors borrow the offline bus.
  globalThis.AudioContext=function(){return bus}
  try{
   begin(volume)
   boots=mixer({effects:volume},{touchdown:'data:audio/ogg;base64,'+files.touchdown})
   boots.start()
  }finally{globalThis.AudioContext=previous}
 }
 sound.update=a=>update({...a,volume})
 sound.event=e=>{
  // Releasing and fastening the belt include a delayed second sound.
  const timer=globalThis.setTimeout
  globalThis.setTimeout=(fn,ms)=>later.push({at:time+ms/1000,fn})
  try{event(e)}finally{globalThis.setTimeout=timer}
 }
 function tick(t){
  for(let i=later.length-1;i>=0;i--)if(later[i].at<=t){
   const {at,fn}=later.splice(i,1)[0]
   time=at;fn()
  }
  time=t
 }
 function heel(){
  if(T.trial.stage!=='foot'||T.pass)return
  const s=T.u.helmet.tracking,e=T.walk.e
  if(T.vrOptions.mode==='feet'?s?.feet?.landing:(e.move.x||e.move.y)&&s?.lastPose?.landings.length){
   boots.footstep();steps++
  }
 }
 return {tick,heel,async finish(){
  tick(duration)
  const samples=(await context.startRendering()).getChannelData(0).subarray(from,from+length)
  const data=new Uint8Array(samples.buffer,samples.byteOffset,samples.byteLength)
  for(let i=0;i<data.length;i+=49152)await globalThis.saveSound(btoa(String.fromCharCode(...data.subarray(i,i+49152))))
  return {cues,steps,samples:length,rate}
 }}
}
