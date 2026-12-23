// Notes every sound the game starts, stops or fades, at the time of the film
// clock, instead of playing it. mix.py lays the same recordings under the
// pictures afterwards. Loaded after tools/promo/shim.js.
(()=>{
 const files=new Map(),events=window.__heard={files:[],events:[]}
 let serial=0
 const speaking=new Set()
 window.__speaking=()=>speaking.size
 const now=()=>performance.now()
 const log=(id,op,...a)=>{events.events.push([now(),id,op,...a])}
 function known(bytes,url){
  if(files.has(url))return files.get(url)
  // Length of an Ogg file: the sample count of its last page over the rate.
  const v=new DataView(bytes.buffer),text=(i,n)=>String.fromCharCode(...bytes.subarray(i,i+n))
  let rate=48000,end=0,skip=0
  for(let i=0;i<200;i++){
   if(text(i,7)==='\x01vorbis'){rate=v.getUint32(i+12,true);break}
   if(text(i,8)==='OpusHead'){skip=v.getUint16(i+10,true);break}
  }
  for(let i=bytes.length-27;i>=0;i--)if(text(i,4)==='OggS'){end=Number(v.getBigInt64(i+6,true));break}
  const f={n:events.files.length,seconds:(end-skip)/rate}
  events.files.push({url,seconds:f.seconds});files.set(url,f)
  return f
 }
 const decode=url=>Uint8Array.from(atob(url.slice(url.indexOf(',')+1)),c=>c.charCodeAt(0))
 window.Audio=class{
  constructor(url){this.id=++serial;this.file=files.get(url)??known(decode(url),url);this.level=1;this.loop=false;this.at=0;this.paused=true}
  get volume(){return this.level}
  set volume(v){if(v===this.level)return;this.level=v;if(!this.paused)log(this.id,'level',v)}
  get currentTime(){return this.paused?this.at:this.at+(now()-this.since)/1000}
  set currentTime(v){this.at=v;if(!this.paused){this.pause();this.at=v;this.play()}}
  play(){
   if(!this.paused)return Promise.resolve()
   this.paused=false;this.since=now()
   log(this.id,'play',this.file.n,this.loop,this.at,this.level)
   clearTimeout(this.timer)
   if(!this.loop&&this.file.seconds>1.5)speaking.add(this)
   if(!this.loop)this.timer=setTimeout(()=>{speaking.delete(this);this.paused=true;this.at=0;this.onended?.()},Math.max(1,1000*(this.file.seconds-this.at)))
   return Promise.resolve()
  }
  pause(){
   if(this.paused)return
   this.at=this.currentTime;this.paused=true;speaking.delete(this);clearTimeout(this.timer);log(this.id,'stop',0)
  }
 }
 // The looped effects: one source, one gain, short ramps.
 window.AudioContext=class{
  get currentTime(){return now()/1000}
  resume(){return Promise.resolve()}
  decodeAudioData(buffer){
   const bytes=new Uint8Array(buffer),key='b'+bytes.length+':'+bytes.subarray(-600).join()
   if(!files.has(key)){
    let s='';for(let i=0;i<bytes.length;i+=32768)s+=String.fromCharCode(...bytes.subarray(i,i+32768))
    known(bytes,'data:audio/ogg;base64,'+btoa(s));files.set(key,files.get('data:audio/ogg;base64,'+btoa(s)))
   }
   return Promise.resolve(files.get(key))
  }
  createBufferSource(){
   const id=++serial
   return {connect(gain){gain.id=id;return gain},start(){log(id,'play',this.buffer.n,true,0,0)},
    stop(t){log(id,'stop',t-now()/1000);setTimeout(()=>this.onended?.(),1000*t-now())}}
  }
  createGain(){
   const g={connect(){},disconnect(){},gain:{value:0,cancelScheduledValues(){},
    setTargetAtTime(v,t,tc){log(g.id,'fade',v,tc)}}}
   return g
  }
 }
})()
