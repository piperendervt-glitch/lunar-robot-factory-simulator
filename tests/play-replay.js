// Plays a recorded visit again in the game itself, picture by picture: the
// recorded head, hands and buttons go in through the pretend headset, and what
// had to load is waited for until the picture in which it was there. Needs the
// page built with --qa, fake-headset.js before it, and the visit entered in VR.
// each(i,frame) runs after a picture and may be asynchronous, e.g. to film it.
window.replayVisit=async(text,{from=0,count=Infinity,before,each,filmEnd}={})=>{
 const H=fakeHeadset,T=lab.trial,log=typeof text==='string'?T.readLog(text):text
 const now={off:0,last:0,at:-1,frames:0,parted:-1,events:[],eventMismatch:null}
 const peak=now.peak={metres:0,radians:0,seconds:0,combined:0}
 if((log.head?.visit==='arrival')!==T.landing)throw Error('Wrong visit. Open '+(log.head?.visit==='arrival'?'#arrival':'#visit'))
 const pause=()=>new Promise(r=>setTimeout(r,0))
 const spot=(p,guessed)=>({x:Math.fround(p[0]),y:Math.fround(p[1]),z:Math.fround(p[2]),q:p.slice(3).map(Math.fround),guessed:!!guessed})
 while(!H.step)await pause()
 const first=log.events.find(e=>e.name==='options')
 if(first)Object.assign(T.vrOptions,first.data)
 // Older recordings always used the light cut. Film uses a separate
 // photoreal profile and keeps its own budget at every sample.
 if(T.u.graphics?.tourVR){
  const tier=log.head?.dustTier
  T.u.graphics.dustTier=tier===2||tier===3?tier:1
 }
 // Compare the events the game actually emits with the ones on disk. The
 // microphone, lenses and other session metadata are not gameplay events.
 const watched=new Set(['open','trial','press','door-in','door-out','room','room-failed','day'])
 const mark=T.log.mark
 let index,floor
 const applyFloor=()=>{
  if(floor!==undefined&&T.u.helmet.tracking){
   T.u.helmet.tracking.floor=floor
   floor=undefined
  }
 }
 T.log.mark=(name,data)=>{
  if(watched.has(name))now.events.push([index,name,data??null])
  mark(name,data)
 }
 try{for(const [i,f] of log.frames.entries()){
  if(i>=count)break
  index=i
  const start=now.events.length
  const has=name=>f.events.some(e=>e.name===name)
  if(has('open')||has('room')||has('day'))for(const job of T.jobs())while(!job.next().done)await pause()
  if(has('reset'))H.local.dispatchEvent(new Event('reset'))
  // A bounded floor is optional in WebXR. Restore the recorded polygon in
  // local coordinates for room walking with redirection enabled.
  for(const {name,data} of f.events){
   if(name==='test-put')T.walk.put(T.u,data)
   if(name==='floor'){
    const [m,points]=data
    floor=m&&{pose:{x:0,y:0,z:0,yaw:0,pitch:0},boundsGeometry:points.map(([x,z])=>({
     x:m[0]*x+m[8]*z+m[12],z:m[2]*x+m[10]*z+m[14]}))}
   }
  }
  applyFloor()
  const kind=f.events.find(e=>e.name==='recenter')?.data
  T.follow({dt:f.dt,due:has,recenter:{kind,resumed:has('tracking-resumed'),legacy:!log.head?.recenter}})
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
  // A real XR preview can already know its floor at frame zero, while
  // the single-step player creates tracking on that very first step.
  applyFloor()
  if(H.session.before){H.gl.deleteSync(H.session.before);H.session.before=null}
  while(!H.step)await pause()
  // Check the world *after* the reader returns, including the last frame.
  if(i>=from)await each?.(i,f)
  // The recorder rounds metres and seconds to four places and heading
  // to five. Check each independently, without adding unlike units.
  const e=T.u.frame.eye||T.u.frame.rear
  const metres=Math.hypot(e[0]-f.world[0],e[1]-f.world[1],e[2]-f.world[2])
  const half=Math.abs(Math.sin((T.u.az-f.world[3])/2)),radians=2*Math.asin(half)
  const seconds=Math.abs(T.trial.frame.elapsed-f.world[8]),combined=metres+half+seconds
  peak.metres=Math.max(peak.metres,metres)
  peak.radians=Math.max(peak.radians,radians)
  peak.seconds=Math.max(peak.seconds,seconds)
  peak.combined=Math.max(peak.combined,combined)
  const d=log.head?.vlog?Math.max(metres,radians,seconds):combined
  if(!Number.isFinite(d))throw Error('Invalid replay position at '+i)
  if(d>now.off){now.off=d;now.at=i}
  now.last=d
  if(d>.001&&now.parted<0){now.parted=i;now.there=[...e,T.u.az,T.trial.frame.elapsed]}
  now.frames++
  if(!now.eventMismatch){
   const expected=f.events.filter(e=>watched.has(e.name)).map(e=>[i,e.name,e.data??null])
   const got=now.events.slice(start)
   if(JSON.stringify(got)!==JSON.stringify(expected)){
    // On session shutdown WebXR can remove both sources between action()
    // and log.picture(). Keep this final exit as metadata only if BOTH B
    // presses are outside the edit and the first was actually replayed.
    const prior=now.events.findLast(a=>a[1]==='press')
    const first=prior&&log.frames[prior[0]],stop=log.events.at(-1)
    if(log.head?.vlog&&Number.isFinite(filmEnd)&&i===log.frames.length-1&&
     !f.left&&!f.right&&stop?.name==='end'&&log.events.at(-2)===f.events.at(-1)&&
     expected.length===1&&expected[0][1]==='press'&&expected[0][2]==='return'&&!got.length&&
     prior?.[2]==='return'&&first.right?.[2]&32&&first.now>=log.frames[0].now+1000*filmEnd&&
     f.now>first.now&&f.now-first.now<=3000){
     now.terminalExit={first:prior[0],last:i,detached:true}
    }else now.eventMismatch={i,expected,got}
   }
  }
  if(i%30===0)await pause()
 }}finally{T.log.mark=mark;T.follow(null)}
 return now
}
