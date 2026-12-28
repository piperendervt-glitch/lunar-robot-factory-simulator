import assert from 'node:assert/strict'

const {cos,sin,hypot,max,min}=Math
const hz=90

// Use the XR, EVA and helmet path in walk89. The rendered pelvis can lag
// the headset while a boot is held. Project on its right axis, including
// the automatic steps between release and the next manual stance.
export async function checkTurns(headset){
 for(const mode of ['stick','body','reverse']){
  const a=await headset(),{u,v,l,r,left,right,orientation,tick}=a
  const end=mode==='reverse'?3*hz:30*hz
  let prev=a.pose,minimum=Infinity,gap,body=0,manual=0,turn=0,slip=0,steps=0,transfers=0
  for(let i=0;i<end+5*hz;i++){
   if(mode==='reverse'){
    // Turn 180 degrees with the right trigger down. Change hands, pull
    // the left hand out, then snap back before letting go. A stale
    // heading used to leave the planted soles reversed by 222 mm.
    right.buttons[0].pressed=i<90
    left.buttons[0].pressed=i>=80&&i<188
    right.axes[2]=i%10?0:i>=10&&i<=60?1:i>=130&&i<=180?-1:0
    if(i===95)l.x-=.8
   }else{
    // Up to three 1 m swings per second, with presses that overlap. Hold
    // them for long enough to shift the weight off a boot.
    const t=min(i,end)/hz
    for(const [hand,pad,side] of [[l,left,-1],[r,right,1]]){
     hand.x=.25*side+sin(17*t)
     hand.y=1+.8*sin(19*t+1)
     hand.z=-.3+sin(18.8*t*(side>0?1:.93))
     pad.buttons[0].pressed=i<end&&sin(5*t+side)>-.6
    }
    if(mode==='stick')right.axes[2]=i>=end||i%37?0:cos(.5*t)>0?1:-1
    else{
     const angle=2.7*sin(t)
     orientation.y=sin(angle/2);orientation.w=cos(angle/2)
    }
   }
   const p=tick(),[lf,rf]=p.feet,feet=v.tracking.feet
   const controlled=feet&&!feet.turning
   gap=(rf.x-lf.x)*cos(p.yaw)+(rf.y-lf.y)*sin(p.yaw)
   minimum=min(minimum,gap)
   body=max(body,hz*hypot(p.x-prev.x,p.y-prev.y))
   assert.ok(lf.planted||rf.planted,mode+' lost support at '+i)
   if(controlled)steps+=p.landings.length
   else transfers+=p.landings.length
   for(const [j,f] of p.feet.entries()){
    const old=prev.feet[j],d=hypot(f.x-old.x,f.y-old.y,f.z-old.z)
    if(old.planted&&f.planted)slip=max(slip,d)
    if(controlled)manual=max(manual,hz*d)
    else turn=max(turn,hz*d)
   }
   prev=p
  }
  const result={mode,steps,transfers,minimum,gap,body,manual,turn,slip}
  const feet=v.tracking.feet
  assert.ok(feet&&!feet.turning&&!feet.active&&prev.feet.every(f=>f.planted),mode)
  assert.ok(cos(prev.yaw-u.az-v.body)>.9,mode+' did not finish turning')
  assert.ok(gap>=.18-1e-8&&minimum>0,JSON.stringify(result))
  assert.ok(body<=.800001&&manual<=1.600001&&turn<=1.200001,JSON.stringify(result))
  assert.equal(slip,0)
  if(mode!=='reverse')assert.ok(steps>0&&transfers>0,JSON.stringify(result))
  console.log('PASS 91 · turn with trigger input',result)
 }
}
