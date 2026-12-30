async manual => {
 const T=window.T=lab.trial,S=window.S=fakeHeadset,F=T.trial.frame
 const pause=ms=>new Promise(r=>setTimeout(r,ms))
 const runner={dt:0,due:()=>true}
 const follow=()=>T.follow(runner)
 follow()
 const passLog=[],activeFrames=S.frames,checkpoints=[]
 let checkpoint=0
 const info=()=>T.view.renderer.info
 const status=()=>{
  const t=globalThis.rtPicture?.target,a=F.arrival
  const r=info(),e=T.walk.e
  return {frames:S.frames-activeFrames,programs:r.programs.length,geometries:r.memory.geometries,
   textures:r.memory.textures,stage:T.trial.stage,leg:F.leg,run:F.run,time:F.elapsed,
   room:T.inside?.door.room||null,name:T.inside?.door.name[0]||null,guide:!!T.u.helmet.guide,
   rails:T.u.helmet.lockRails?.length,arrival:a?.t,height:a?.p.height,landed:a?.landed,
   eye:F.eye,feet:[e.x,e.y,e.z],az:T.u.az,ev:T.u.exposure?.ev,fade:F.fade,
   target:t&&[t.width,t.height,t.samples],gl:S.gl.getError(),counts:{...window.counts}}
 }
 const head=(yaw=0,pitch=-.03,x=0,y=0,z=0)=>{S.pose=()=>({yaw,pitch,x,y,z})}
 const idle=async()=>{
  if(manual)return
  const start=S.frames
  while(S.frames-start<3)await pause(16)
 }
 const step=(dt=.1)=>{
  if(manual){
   runner.dt=dt
   S.clock+=1000*dt
   const f=S.step
   S.step=null
   f()
   if(S.session.before){S.gl.deleteSync(S.session.before);S.session.before=null}
   if(T.pass){
    const pass=T.pass
    passLog.push({phase:window.phase,dt,t:pass.t,at:pass.at,room:pass.door.room,
     hold:pass.way.hold,out:pass.out,loaded:!!pass.scene||!pass.job,moved:!!pass.moved,
     fade:F.fade,n:pass.pictureFrames,guide:!!T.u.helmet.guide})
   }
   if(S.frames-activeFrames>=checkpoint){
    checkpoints.push({phase:window.phase,...status()})
    checkpoint+=50
   }
  }else T.quiet(dt)
 }
 const neutral=async()=>{
  head()
  if(manual)step(.001)
  else await idle()
 }
 if(manual){
  S.manual=true
  while(!S.step)await pause(5)
  S.hands()
  S.clock=performance.now()
  S.session.inputSources.forEach((q,i)=>{
   q.gripSpace.pose=q.targetRaySpace.pose={x:(i?1:-1)*.28,y:-.75,z:.05,yaw:0,pitch:-1.3}
  })
 }
 await neutral()
 const until=async(ok,dt=.2,pan=false)=>{
  for(let i=0;!ok();i++){
   if(i>=5000)throw Error('advance timed out '+JSON.stringify(status()))
   if(pan&&manual)head(2.9*Math.sin(.45*(F.arrival?.t??F.run??0)),.17*Math.sin(.6*F.elapsed))
   step(typeof dt==='function'?dt():dt)
   // Room loading and compileAsync also need animation ticks and promises.
   if(T.pass?.job&&!T.pass.scene)await pause(12)
   else if(i%16===15)await pause(0)
  }
 }
 const run=async(s,dt=.1)=>{
  for(let i=0;s>1e-7;i++,s-=dt){
   step(Math.min(s,dt))
   if(i%16===15)await pause(0)
  }
 }
 const walk=async seconds=>{
  if(!manual)return
  const pad=S.session.inputSources[0].gamepad
  pad.axes[3]=-1
  pad.buttons[0].pressed=true
  await run(seconds)
  pad.axes[3]=0
  pad.buttons[0].pressed=false
  await run(.2)
 }
 const put=async place=>{
  await neutral()
  T.walk.put(T.u,place)
  if(manual)await run(.4)
  else await idle()
 }
 const local=async(x,y,angle=0)=>{
  const s=T.inside.scene,[X,Y,Z]=s.out(x,y,0)
  await put({x:X,y:Y,z:Z,yaw:s.door().yaw+angle})
 }
 const exit=where=>T.inside.scene.exits.find(e=>e.from===where)
 const pass=async(d,to,at)=>{
  await neutral()
  // Use the same nearDoor and multi-exit selection as A in the headset.
  // Reposition the boots at each rail before pressing it.
  if(manual){
   const inside=T.inside
   const r=(inside?(d.to!==undefined?d.rails:inside.exits?.find(x=>x.to===null)?.rails||d.back||[inside.scene.room.grip]):d.rails)[0]
   const z=inside?T.walk.e.z:d.out.z
   await put(at||{x:r[0]-.35,y:r[1]-.35,z})
   if(!T.use())throw Error('rail not reached '+d.name[0]+' '+JSON.stringify(status()))
   if(!T.pass)throw Error('no passage '+d.name[0])
  }else if(!T.go(d))throw Error('door '+d.name[0])
  await until(()=>!T.pass,.1)
  if((T.inside?.door.room||null)!==to)throw Error('expected '+to+' '+JSON.stringify(status()))
  await run(.2)
  await idle()
 }
 const outside=async()=>{
  const o=T.arrivalDoor.out
  await put({...o,x:o.x-.8*Math.cos(o.yaw),y:o.y-.8*Math.sin(o.yaw),yaw:o.yaw+Math.PI})
 }
 const home10=T.doors.find(d=>d.name[0]==='Home 10')
 const enter=async room=>{
  const d=room==='home'&&F.arrival?home10:T.doors.find(d=>d.room===room)
  await pass(d,room,{...d.out,y:d.out.y+1,yaw:d.out.yaw+Math.PI})
 }
 const board=async leg=>{
  await neutral()
  if(manual){
   const [x,y,z]=F.handles[1]
   await put({x:x-.3,y:y+.4,z:z-1.6})
   if(!T.use())throw Error('boarding rail')
  }else if(!T.trial.board())throw Error('board')
  await until(()=>T.trial.stage==='seat'&&!T.trial.busy&&F.run>=0,.1)
  if(F.leg!==leg)throw Error('wrong leg '+F.leg+' instead of '+leg)
 }
 const stop=async()=>{
  if(!manual)T.trial.skip('drive')
  await until(()=>T.trial.canLeave()&&F.run>0,.2,true)
  await neutral()
 }
 const leave=async()=>{
  await neutral()
  if(!T.trial.leave())throw Error('leave '+JSON.stringify(status()))
  await until(()=>T.trial.stage==='foot'&&!T.trial.busy,.1)
 }
 const ride=async t=>{
  await until(()=>F.run>=t-1e-7,()=>Math.min(.2,t-F.run),true)
  await neutral()
 }
 const flight=async t=>{
  await until(()=>F.arrival.t>=t-1e-7,()=>Math.min(.2,t-F.arrival.t),true)
  await neutral()
  if(T.inside?.door.room!=='cabin'||T.pass)throw Error('flight '+JSON.stringify(status()))
 }
 const open=async()=>{
  if(!manual)T.trial.skip('lock')
  await until(()=>T.trial.stage==='foot')
  await walk(11)
  const a=T.plan.airlock
  await put({x:a.x+a.length/2+5,y:a.y+1.65,z:a.z,yaw:0})
 }
 const dock=async()=>{
  await neutral()
  await until(()=>T.trial.stage==='foot'&&!T.pass,.1)
  if(T.inside?.door.room!=='bridge')throw Error('not on bridge')
 }
 const aim=(rider,eye,corner)=>{
  // The P5c corner calculation uses the real asymmetric frusta.
  const seat=T.view.scene.userData.drive.root.children.find(o=>o.visible&&o.getObjectByName('passenger'))
  const cap=seat.getObjectByName(['EVA','passenger'][rider]).children[0].children.find(o=>o.userData.seatCount&&o.name==='helmet')
  const centre=cap.boundingSphere.center.clone().applyMatrix4(cap.matrixWorld)
  const fx=corner[1]==='L'?.09:.91,fy=corner[0]==='T'?.09:.91
  const u=2.22*fx-(eye?.84:1.38),v=1-2.43*fy,d=(eye-.5)*S.ipd
  const r=centre.sub(T.view.camera.position),az=T.u.az
  const x=r.x*Math.cos(az)+r.y*Math.sin(az),f=r.y*Math.cos(az)-r.x*Math.sin(az)
  const a=1+u*u+v*v,b=d*u,z=(Math.sqrt(b*b+a*(r.lengthSq()-d*d))-b)/a
  const pitch=Math.asin(r.z/(z*Math.hypot(1,v)))-Math.atan(v)
  const yaw=Math.atan2(u*z+d,(Math.cos(pitch)-v*Math.sin(pitch))*z)-Math.atan2(x,f)
  return [yaw,pitch]
 }
 const pose=angles=>{
  head(...angles)
  for(let i=0;i<8;i++)step(0)
 }
 window.J={F,T,S,follow,status,run,walk,put,local,exit,pass,outside,home10,enter,
   board,stop,leave,ride,flight,open,dock,aim,pose,neutral,passLog,checkpoints}
 return status()
}
