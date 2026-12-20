// Local seated reference space. A clutch binds the current controller
// pose to the displayed joint positions. It never writes a scene transform.
const clip=(x,lo,hi)=>Math.max(lo,Math.min(hi,x))
const round=(x,q=100)=>Math.round(q*x)/q||0
export function stick(v=0){
 return Math.abs(v)<=.12?0:round(clip(Math.sign(v)*(Math.abs(v)-.12)/.88,-1,1))
}
export function yaw({x,y,z,w}){
 return Math.atan2(2*(w*y+x*z),1-2*(x*x+y*y))
}
export function handTargets(base,pose){
 const da=yaw(pose.orientation)-base.yaw
 return {
  armTarget:round(clip(base.arm+base.y-pose.position.y,0,.6),1000),
  wristTarget:clip(round(base.wrist+Math.atan2(Math.sin(da),Math.cos(da))),-Math.PI/2,Math.PI/2)
 }
}
export function controllerInput(){
 let clutch,last='',previous={},lastSent=-Infinity,lastGrip=false
 return (frame,space,r,time)=>{
  if(!frame||!space)return
  const sources=Array.from(frame.session.inputSources)
  const left=sources.find(s=>s.handedness==='left')?.gamepad
  const right=sources.find(s=>s.handedness==='right')
  const pad=right?.gamepad
  const buttons={mode:pad?.buttons[4]?.pressed,resume:pad?.buttons[5]?.pressed,go:left?.buttons[4]?.pressed}
  if(buttons.mode&&!previous.mode)r.onMode?.('BCDA'['ABCD'.indexOf(r.mode)])
  if(buttons.resume&&!previous.resume)r.onResume?.()
  const go=r.mode==='D'&&buttons.go&&!previous.go
  previous=buttons
  if(!left&&!pad)return
  const axes=left?.axes||[]
  const c={drive:r.mode==='D'?0:stick(-axes.at(-1)||0),turn:stick(-axes.at(-2)||0),
   tool:0,grip:!!pad?.buttons[0]?.pressed}
  const pose=pad?.buttons[1]?.pressed&&right.gripSpace&&frame.getPose(right.gripSpace,space)?.transform
  const s=r.prediction?.state||r.obs
  if(pose&&s){
   clutch??={y:pose.position.y,yaw:yaw(pose.orientation),arm:s.arm||0,wrist:s.wrist||0}
   Object.assign(c,handTargets(clutch,pose))
  }else clutch=null
  // Analogue samples share the uplink. A release must survive between frames.
  const signature=JSON.stringify(c)
  const idle=!c.drive&&!c.turn&&!c.grip&&!pose
  if(!go&&(!last&&idle||signature===last||!idle&&c.grip===lastGrip&&time-lastSent<50))return
  // A waypoint is one command. Never follow it with an automatic neutral.
  last=signature
  lastGrip=c.grip
  if(go)c.waypoint=r.spacing??4.5
  lastSent=time
  r.onInput?.(c)
 }
}
