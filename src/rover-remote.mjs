// The driver's side of the link. It knows only what reports have arrived and
// what it has ordered. From these it works out where the rover is by the time
// an order given now reaches it, so the picture answers the stick at once.
// That is a forecast: whatever nobody has reported yet cannot be in it.
import {V,QUIET,RAMP,clamp,planAt,readReport} from './rover-link.mjs'
const TAU=2*Math.PI,wrap=a=>a-TAU*Math.round(a/TAU),HORIZON=5
const median=a=>{const b=[...a].sort((x,y)=>x-y);return b.length?b[b.length>>1]:null}
// Small regularised least squares with fading memory.
function learner(first,trust){
 const n=first.length,A=first.map((_,i)=>first.map((_,j)=>i===j?trust[i]:0)),b=first.map((v,i)=>v*trust[i])
 let value=[...first]
 return {get value(){return value},add(x,y,w=1){
  for(let i=0;i<n;i++){for(let j=0;j<n;j++)A[i][j]=A[i][j]*.998+(i===j?trust[i]*.002:0)+w*x[i]*x[j];b[i]=b[i]*.998+first[i]*trust[i]*.002+w*x[i]*y}
  const M=A.map((r,i)=>[...r,b[i]])
  for(let i=0;i<n;i++){for(let j=i+1;j<n;j++){const k=M[j][i]/M[i][i];for(let c=i;c<=n;c++)M[j][c]-=k*M[i][c]}}
  const v=[];for(let i=n-1;i>=0;i--){let s=M[i][n];for(let j=i+1;j<n;j++)s-=M[i][j]*v[j];v[i]=s/M[i][i]}
  value=v}}
}
export function operator({wheel,track,rpm,volts=12,hail}){
 const top=rpm/60*Math.PI*wheel // m/s of a free wheel at full output
 let nonce=null,seq=0,live=false,latest=null,arrived=-Infinity,began=null
 let sent=[],offsets=[],trips=[],lost=0,got=0,forecasts=[],trail=[],errors=[],plan=null
 // Four wheels that cannot be steered scrub sideways in a turn. That ties the
 // two sides together, so their mean m and their difference d are learnt apart,
 // each over 0.1 s: Δm = a∫order − b∫m − c∫sign(m), Δd = a∫order − b∫d − c∫scrub(d).
 const pace=learner([top/.08,1/.08,.02*top/.08],[.002,.0002,.05]),skid=learner([top/.08,1/.08,.7*top/.08],[.002,.0002,.002]),bend=learner([1/(track*1.6)],[.02])
 // Direction of the scrubbing. The faster it rolls, the less a slow turn costs.
 const scrub=(m,d)=>1/Math.hypot(d,.3*m,.01)
 const rim=r=>{const m=(a,b)=>{const v=[r.rpm[a],r.rpm[b]].filter(q=>q!==null);return v.length?v.reduce((s,q)=>s+q,0)/v.length/60*Math.PI*wheel:null};return [m(0,2),m(1,3)]}
 function forget(){sent=[];offsets=[];trips=[];forecasts=[];trail=[];errors=[];plan=null;latest=null;lost=0;got=0;live=false}
 function learn(r){
  trail.push({t:r.t,u:rim(r),p:r.p,volt:r.volt??volts,gz:r.gyro[2]===null?null:r.gyro[2]*Math.PI/180})
  if(trail.length>12)trail.shift()
  const b=trail.at(-1),k=trail.findIndex(q=>b.t-q.t<=.125),a=trail[k],T=b.t-a.t
  if(T<.07||b.u.includes(null)||a.u.includes(null))return
  const sum=[0,0,0,0,0,0],parts=q=>{const m=(q.u[0]+q.u[1])/2,d=q.u[1]-q.u[0],v=q.volt/volts;return [(q.p[0]+q.p[1])/2*v,-m,-Math.sign(m),(q.p[1]-q.p[0])*v,-d,-d*scrub(m,d)]}
  for(let j=k+1;j<trail.length;j++){const q=parts(trail[j-1]),w=parts(trail[j]),h=(trail[j].t-trail[j-1].t)/2;for(let i=0;i<6;i++)sum[i]+=h*(q[i]+w[i])}
  const m=q=>(q.u[0]+q.u[1])/2,d0=q=>q.u[1]-q.u[0]
  if(Math.abs(sum[0])>.002||Math.abs(sum[1])>.002)pace.add(sum.slice(0,3),m(b)-m(a))
  if(Math.abs(sum[3])>.002||Math.abs(sum[4])>.002)skid.add(sum.slice(3),d0(b)-d0(a))
  const d=b.u[1]-b.u[0];if(b.gz!==null&&Math.abs(d)>.05)bend.add([d],b.gz)
 }
 // The orders as the rover lives them, in its own time.
 function orderAt(t,shift,r){
  if(r.run&&plan&&plan.id===r.run.id)return planAt(plan.steps,r.run.t+t-r.t)
  let m=null;for(let i=sent.length-1;i>=0;i--)if(sent[i].t+shift<=t){m=sent[i];break}
  if(!m)return r.p
  return m.go&&!m.stop&&!m.run?[m.l,m.r]:[0,0]
 }
 function run(r,until,shift){
  let [x,y,yaw]=r.odo;const u=rim(r).map(v=>v??0);let m=(u[0]+u[1])/2,d=u[1]-u[0],p=[...r.p],t=r.t
  const [a,b,c]=pace.value.map(v=>Math.max(0,v)),[e,f,g]=skid.value.map(v=>Math.max(0,v)),k=clamp(bend.value[0],.2/track,1.2/track),v=(r.volt??volts)/volts
  const awake=['ready','run'].includes(r.state)
  while(t<until-1e-9){
   const dt=Math.min(.01,until-t),want=awake?orderAt(t,shift,r):[0,0]
   for(let i=0;i<2;i++)p[i]+=clamp(want[i]-p[i],-dt/RAMP,dt/RAMP)
   const free=(m+a*(p[0]+p[1])/2*v*dt)/(1+b*dt),rub=c*dt
   d=(d+e*(p[1]-p[0])*v*dt)/(1+dt*(f+g*scrub(m,d)))
   m=Math.abs(free)<=rub?0:free-Math.sign(free)*rub
   const s=m*dt,w=d*k*dt
   x+=s*Math.cos(yaw+w/2);y+=s*Math.sin(yaw+w/2);yaw+=w;t+=dt
  }
  return {t,x,y,yaw,u:[m-d/2,m+d/2]}
 }
 return {
  // One order for this moment. Send it 30 times a second.
  order({l=0,r=0,go=false,stop=false,run=null},now){
   const m={v:V,n:nonce??'',hail,s:++seq,t:now,go:!!go,stop:!!stop,l:clamp(l,-1,1),r:clamp(r,-1,1)}
   if(run){m.run=run;plan=run}
   sent.push(m);while(sent.length&&now-sent[0].t>12)sent.shift()
   return nonce===null?null:m
  },
  take(message,now){
   const r=readReport(message);if(!r)return null
   if(r.n!==nonce){
    // The rover was started anew. Give up the old one only once it is silent.
    if(nonce!==null&&now-arrived<1)return null
    forget();nonce=r.n;seq=r.ack;began=now
   }
   if(latest&&r.t<=latest.t){lost=Math.max(0,lost-1);got++;return null}
   if(latest)lost+=Math.max(0,r.i-latest.i-1)
   got++;arrived=now
   live=r.hail===hail
   seq=Math.max(seq,r.ack)
   const m=sent.find(q=>q.s===r.ack)
   if(live&&m&&r.ackT!==null){
    if(offsets.at(-1)?.s!==m.s)offsets.push({s:m.s,v:r.ackT-m.t})
    trips.push(now-m.t-(r.t-r.ackT));if(offsets.length>25)offsets.shift();if(trips.length>50)trips.shift()
   }
   // How far off was what we had forecast for this very moment?
   const i=forecasts.findIndex(f=>f.t>=r.t)
   if(i>0){
    const a=forecasts[i-1],b=forecasts[i],k=(r.t-a.t)/(b.t-a.t||1),mix=q=>a[q]+(b[q]-a[q])*k
    errors.push({now,off:Math.hypot(mix('x')-r.odo[0],mix('y')-r.odo[1]),turn:Math.abs(wrap(mix('yaw')-r.odo[2]))})
    forecasts.splice(0,i-1)
   }
   errors=errors.filter(q=>now-q.now<5)
   latest=r;learn(r)
   return r
  },
  // Where the rover will be when an order given now takes hold. null: unknown.
  forecast(now){
   // A lifted, PWM-limited wheel cannot predict travel across the ground.
   if(!latest||latest.kind==='bench'||!live||!offsets.length||now-arrived>QUIET+.35)return null
   const shift=median(offsets.map(q=>q.v)),until=now+shift,s=run(latest,Math.min(until,latest.t+HORIZON),shift)
   if(!forecasts.length||s.t>forecasts.at(-1).t)forecasts.push(s)
   if(forecasts.length>900)forecasts.shift()
   return {...s,ahead:s.t-latest.t}
  },
  get latest(){return latest},get model(){return {pace:pace.value,skid:skid.value,bend:bend.value[0]}},
  status(now){
   const silent=now-arrived,rms=k=>errors.length?Math.sqrt(errors.reduce((s,q)=>s+q[k]**2,0)/errors.length):null
   return {live:live&&silent<1,silent,trip:median(trips),lost:got?lost/(lost+got):0,state:latest?.state??null,why:latest?.why??'',late:latest?.late??0,off:rms('off'),turn:rms('turn'),worst:errors.reduce((m,q)=>Math.max(m,q.off),0),since:began}
  }}
}
