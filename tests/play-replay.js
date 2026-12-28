// Plays a recorded visit again in the game itself, picture by picture: the
// recorded head, hands and buttons go in through the pretend headset, and what
// had to load is waited for until the picture in which it was there. Needs the
// page built with --qa, fake-headset.js before it, and the visit entered in VR.
// each(i,frame) runs after a picture and may be asynchronous, e.g. to film it.
window.replayVisit=async(text,{from=0,count=Infinity,before,each}={})=>{
 const H=fakeHeadset,T=lab.trial,log=T.readLog(text),now={off:0,at:-1,frames:0,parted:-1}
 const pause=()=>new Promise(r=>setTimeout(r,0))
 const spot=(p,guessed)=>({x:Math.fround(p[0]),y:Math.fround(p[1]),z:Math.fround(p[2]),q:p.slice(3).map(Math.fround),guessed:!!guessed})
 while(!H.step)await pause()
 const first=log.events.find(e=>e.name==='options')
 if(first)Object.assign(T.vrOptions,first.data)
 for(const [i,f] of log.frames.entries()){
  if(i>=count)break
  const has=name=>f.events.some(e=>e.name===name)
  if(has('open')||has('room')||has('day'))for(const job of T.jobs())while(!job.next().done)await pause()
  if(has('reset'))H.local.dispatchEvent(new Event('reset'))
  T.follow({dt:f.dt,due:has})
  H.pose=()=>spot(f.head)
  H.session.inputSources=['left','right'].flatMap(side=>{
   const h=f[side]
   if(!h)return []
   const pose=h[0]&&spot(h[0],h[1]),pad=h[5]&&{axes:h[5],hapticActuators:[],
    buttons:h[4].map((v,k)=>({pressed:!!(h[2]>>k&1),touched:!!(h[3]>>k&1),...(v===null?{}:{value:v})}))}
   return [{handedness:side,gamepad:pad||undefined,gripSpace:pose?{pose}:undefined}]
  })
  H.clock=f.now;before?.(f)
  const go=H.step;H.step=null;go()
  while(!H.step)await pause()
  const e=T.u.frame.eye||T.u.frame.rear,d=Math.hypot(e[0]-f.world[0],e[1]-f.world[1],e[2]-f.world[2])+
   Math.abs(Math.sin((T.u.az-f.world[3])/2))+Math.abs(T.trial.frame.elapsed-f.world[8])
  if(d>now.off){now.off=d;now.at=i}
  if(d>.001&&now.parted<0){now.parted=i;now.there=[...e,T.u.az,T.trial.frame.elapsed]}
  now.frames++
  if(i>=from)await each?.(i,f)
  if(i%30===0)await pause()
 }
 T.follow(null)
 return now
}
