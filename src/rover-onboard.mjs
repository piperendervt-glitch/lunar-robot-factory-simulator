// What runs on the rover itself, whatever it is built from. It takes orders,
// keeps the motors still unless a driver is really there, and reports what its
// sensors read. `hardware` is the only part that knows the electronics:
//   sense() → {volt,amp,rpm:[fl,fr,rl,rr],acc:[x,y,z],gyro:[x,y,z]}
//             V, A, 1/min, m/s² and °/s; x ahead, y left, z up; null = no such sensor
//   drive([left,right]) each from −1 to 1; 0 brakes
import {V,REPORTS,QUIET,LATE,RAMP,clamp,readOrder,planAt,lengthOf} from './rover-link.mjs'
import {transition} from './rover-guard.mjs'
const DEG=180/Math.PI
export const COAST=1 // s recorded after the last order of a timed run
export function onboard({hardware,nonce,wheel,track,g=9.81,kind='standin'}){
 let heard=-Infinity,hail='',ack=0,ackT=null,late=0,state='idle',why='off',last=null,run=null,done=0,next=0,count=0
 let quickest=Infinity,seen=0,zero=false
 let was=null,yaw=0,x=0,y=0,way=0,roll=null,pitch=null,known=0,still=0,bias=[0,0,0],sum=[0,0,0],read=null
 const power=[0,0]
 // Check silence before renewing the deadline, even between two ticks.
 const expired=now=>now>=heard+QUIET
 function change(event,now){
  const before=state
  state=transition(before,event,expired(now),zero)
  if(state!=='run')run=null
  if(state==='idle')why='off'
  else if(state==='stopped'){
   if(event==='stop')why='order'
   else if(before!=='stopped')why='link'
  }else why=''
 }
 return {
  get state(){return state},get why(){return why},
  // Returns true if this message counted as a sign of life from the driver.
  receive(message,now){
   const m=readOrder(message)
   // Meant for this very start of this rover, and newer than all before.
   if(!m||m.n!==nonce||!m.hail||m.s<=seen||!Number.isFinite(now))return false
   const centred=!m.l&&!m.r,neutral=centred&&!m.run
   if(hail&&hail!==m.hail&&!m.stop){
    // A new desk has a different clock. No transfer at speed or mid-run.
    if(!neutral||!zero||!expired(now))return false
   }
   const took=now-m.t,baseline=m.hail===hail?quickest:Infinity
   seen=m.s
   // Do not discard the reference during a long outage. A late order
   // advances the replay fence, never the heartbeat or the accepted ack.
   if(!m.stop&&took>=baseline+LATE){late++;return false}
   const event=m.stop||(kind==='bench'&&m.run)?'stop':!m.go?'off':
    state==='run'?(centred&&m.run?.id===run.id?'keep':'cancel'):
    neutral?'neutral':centred&&m.run?.id>done?'start':'drive'
   change(event,now)
   if(state==='run'&&event==='start'){run={...m.run,from:now};done=run.id}
   quickest=Math.min(baseline,took)
   heard=now;last=event==='cancel'?null:m;hail=m.hail;ack=m.s;ackT=now
   return true
  },
  // Call often, at least 100 times a second. Returns a report when one is due.
  tick(now){
   if(!Number.isFinite(now)||(was!==null&&now<was)){
    change('stop',now);power.fill(0);hardware.drive([0,0]);zero=true
    throw Error('Rover clock must be finite and monotonic')
   }
   const dt=was===null?0:now-was;was=now
   change(run&&now-run.from>=lengthOf(run.steps)+COAST?'finish':'tick',now)
   const want=state==='run'?planAt(run.steps,now-run.from):state==='ready'&&last&&!last.run?[last.l,last.r]:[0,0]
   for(let i=0;i<2;i++)power[i]+=clamp(clamp(want[i],-1,1)-power[i],-dt/RAMP,dt/RAMP)
   hardware.drive([power[0],power[1]])
   zero=!power[0]&&!power[1]
   read=hardware.sense()
   const [gx,gy,gz]=(read.gyro||[]).map((v,i)=>v===null?null:v-bias[i]),turning=read.rpm.some(v=>v)
   // A resting gyroscope shows its own error. Learn it whenever at rest.
   if(!turning&&!power[0]&&!power[1]&&read.gyro&&!read.gyro.includes(null)){
    still+=dt;for(let i=0;i<3;i++)sum[i]+=read.gyro[i]*dt
    if(still>=.5){bias=sum.map(v=>v/still);still=0;sum=[0,0,0]}
   }else{still=0;sum=[0,0,0]}
   // Dead reckoning. It cannot see the wheels slip.
   const side=(a,b)=>{const v=[read.rpm[a],read.rpm[b]].filter(q=>q!==null);return v.length?v.reduce((s,q)=>s+q,0)/v.length/60*Math.PI*wheel:0}
   const l=side(0,2),r=side(1,3),turn=Number.isFinite(gz)?gz/DEG:(r-l)/track,quiet=!turning&&!power[0]&&!power[1]
   const step=(l+r)/2*dt,by=quiet?0:turn*dt
   x+=step*Math.cos(yaw+by/2);y+=step*Math.sin(yaw+by/2);yaw+=by;way+=Math.abs(step)
   // Level from gravity, smoothed by the gyroscope. A knock or a drop says
   // nothing about level, so only readings about as strong as gravity count.
   if(read.acc&&!read.acc.includes(null)&&pitch!==null){pitch+=-(gy||0)*dt;roll+=-(gx||0)*dt}
   if(read.acc&&!read.acc.includes(null)&&Math.abs(Math.hypot(...read.acc)/g-1)<.15&&(pitch!==null||!read.gyro||Math.hypot(...read.gyro)<5)){
    const [ax,ay,az]=read.acc,p=Math.atan2(ax,Math.hypot(ay,az))*DEG,q=Math.atan2(-ay,az)*DEG,k=dt/(Math.min(.5,known)+dt)
    // A plain average at first, then the last half second counts most.
    known+=dt
    if(pitch===null){pitch=p;roll=q}
    else{pitch+=(p-pitch)*k;roll+=(q-roll)*k}
   }
   if(now<next-1e-6)return null
   next=Math.max(next+1/REPORTS,now-1/REPORTS)
   const f=(v,n=4)=>v===null||v===undefined?null:+v.toFixed(n)
   return {v:V,n:nonce,hail,kind,i:++count,t:f(now),ack,ackT:f(ackT),state,why,late,run:run&&{id:run.id,t:f(now-run.from)},p:power.map(v=>f(v)),
    volt:f(read.volt,3),amp:f(read.amp,3),rpm:read.rpm.map(v=>f(v,2)),acc:(read.acc||[null,null,null]).map(v=>f(v,3)),gyro:(read.gyro||[null,null,null]).map((v,i)=>v===null?null:f(v-bias[i],3)),
    roll:f(roll,2),pitch:f(pitch,2),odo:[f(x),f(y),f(yaw,5)],way:f(way)}
  }}
}
