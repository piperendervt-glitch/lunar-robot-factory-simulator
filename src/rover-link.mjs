// What a rover far away and its driver say to each other, in plain numbers.
// Nothing here knows about the page, the network or the parts of the rover.
// The format is written down in docs/rover91.md.
export const V=1
export const REPORTS=50      // a second, from the rover
export const ORDERS=30       // a second, from the driver
export const QUIET=.4        // s without a usable order before the rover stops itself
export const LATE=.25        // s of extra lag relative to this driver's fastest order
export const RAMP=.15        // s from rest to full output
export const MAX_RUN=60      // s of a timed run
export const clamp=(x,a,b)=>Math.min(b,Math.max(a,x))
const num=(x,a,b)=>Number.isFinite(x)&&x>=a&&x<=b
const word=(x,n=40)=>typeof x==='string'&&x.length<=n
const list=(x,n,most)=>Array.isArray(x)&&x.length===n&&x.every(v=>v===null||num(v,-most,most))
// Orders for both sides over a span of time: [[left, right, seconds], …].
export const planOk=steps=>Array.isArray(steps)&&steps.length>0&&steps.length<=20&&steps.every(s=>Array.isArray(s)&&s.length===3&&num(s[0],-1,1)&&num(s[1],-1,1)&&num(s[2],.02,MAX_RUN))&&lengthOf(steps)<=MAX_RUN
export const lengthOf=steps=>steps.reduce((t,s)=>t+s[2],0)
export function planAt(steps,t){
 if(t<0)return [0,0]
 for(const [l,r,s] of steps){if(t<s)return [l,r];t-=s}
 return [0,0]
}
// Copies of known fields only. Anything else in a message is dropped, and a
// message with a bad field is dropped whole.
export function readOrder(m){
 if(typeof m?.go!=='boolean'||typeof m?.stop!=='boolean')return null
 if(!m||m.v!==V||!word(m.n)||!word(m.hail)||!Number.isSafeInteger(m.s)||m.s<1||!Number.isFinite(m.t)||!num(m.l,-1,1)||!num(m.r,-1,1))return null
 const o={v:V,n:m.n,hail:m.hail,s:m.s,t:m.t,go:m.go===true,stop:m.stop===true,l:m.l,r:m.r}
 if(m.run!==undefined){
  if(!m.run||!Number.isSafeInteger(m.run.id)||m.run.id<1||!planOk(m.run.steps))return null
  o.run={id:m.run.id,steps:m.run.steps.map(s=>[...s])}
 }
 return o
}
export const states=['idle','ready','run','stopped']
export const reasons=['','off','link','order']
export function readReport(m){
 if(m?.kind!==undefined&&!['measured','standin','bench'].includes(m.kind))return null
 if(!m||m.v!==V||!word(m.n)||!word(m.hail)||!num(m.t,0,1e9)||!Number.isSafeInteger(m.i)||m.i<1||!Number.isSafeInteger(m.ack)||m.ack<0||!states.includes(m.state)||!reasons.includes(m.why)||!num(m.late,0,1e12))return null
 if(!list(m.p,2,1)||m.p.includes(null)||!list(m.rpm,4,1e4)||!list(m.acc,3,1e3)||!list(m.gyro,3,1e4)||!list(m.odo,3,1e6)||m.odo.includes(null))return null
 for(const k of ['volt','amp','roll','pitch','ackT','way'])if(m[k]!==null&&!num(m[k],-1e9,1e9))return null
 if(m.run!==null&&!(m.run&&Number.isSafeInteger(m.run.id)&&num(m.run.t,0,1e6)))return null
 return {v:V,n:m.n,hail:m.hail,kind:m.kind,i:m.i,t:m.t,ack:m.ack,ackT:m.ackT,state:m.state,why:m.why,late:m.late,run:m.run&&{id:m.run.id,t:m.run.t},
  p:[...m.p],rpm:[...m.rpm],acc:[...m.acc],gyro:[...m.gyro],odo:[...m.odo],volt:m.volt,amp:m.amp,roll:m.roll,pitch:m.pitch,way:m.way}
}
// Repeatable dice for the practice link and the stand-in's sensors.
export function dice(seed=1){let a=seed>>>0;return ()=>{a=a+0x6D2B79F5>>>0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296}}
export const bell=roll=>Math.sqrt(-2*Math.log(1-roll()))*Math.cos(2*Math.PI*roll())
// A link inside the page: holds each message back, shakes and loses some.
// Messages may overtake one another, as they do on the internet.
export function wire({there=.05,back=.05,jitter=0,loss=0,seed=3}={}){
 const roll=dice(seed),lines={there:[],back:[]}
 const w={there,back,jitter,loss,cut:false,
  send(way,message,now){
   const lost=roll()<w.loss,shake=w.jitter*roll()
   if(!lost&&!w.cut)lines[way].push({at:now+w[way]+shake,text:JSON.stringify(message)})
  },
  take(way,now){
   const due=lines[way].filter(m=>m.at<=now).sort((a,b)=>a.at-b.at)
   lines[way]=lines[way].filter(m=>m.at>now)
   return due.map(m=>({at:m.at,message:JSON.parse(m.text)}))
  }}
 return w
}
