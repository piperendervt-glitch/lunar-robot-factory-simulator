// Puts tests of a rover beside the calculation of earth-rover.mjs, and finds
// how the declared values must change for the two to agree. The changes are
// factors. Each starts from "the declared value is about right" and moves only
// as far as the tests really show; what they cannot show stays as it was.
import {start,advance,attitude} from './earth-rover.mjs'
import {environment,firm} from './earth-env.mjs'
import {lengthOf,planAt} from './rover-link.mjs'
import {column} from './rover-record.mjs'
// How far off a declared value may well be, as a share. Assumptions.
export const motors={rpm:.15,stall:.3,amps:.3,idle:.4,inner:.5}
export const grips={firm:{mu:.25,roll:.6},soil:{mu:.2,stiff:.8,friction:.2,cohesion:.6}}
export const BIN=.25
const mean=a=>a.length?a.reduce((s,v)=>s+v,0)/a.length:null
const kindOf=ground=>firm[ground]?'firm':'soil'
// Averages over quarter seconds, from a record or from the calculation.
function binned(times,series,end){
 const n=Math.round(end/BIN),out=series.map(()=>Array.from({length:n},()=>[]))
 times.forEach((t,i)=>{const b=Math.floor(t/BIN);if(b>=0&&b<n)series.forEach((s,k)=>{if(s[i]!==null)out[k][b].push(s[i])})})
 return out.map(s=>s.map(mean))
}
const pair=(a,b)=>a.map((v,i)=>v===null?b[i]:b[i]===null?v:(v+b[i])/2)
export function measured(rec){
 const c=k=>column(rec,k),yaw=c('yaw_deg'),volt=c('battery_V'),end=lengthOf(rec.test.steps),known=yaw.filter(v=>v!==null)
 return {series:binned(c('time_s'),[pair(c('rpm_fl'),c('rpm_rl')),pair(c('rpm_fr'),c('rpm_rr')),c('battery_A'),volt],end),distance:rec.hand.distance,turned:rec.hand.turned??(known.length?known.at(-1):null),
  volt:mean(volt.slice(0,3).filter(v=>v!==null)),amp:mean(c('battery_A').slice(0,3).filter(v=>v!==null))}
}
const cellCharge=v=>{let a=0,b=1;const f=q=>3.3+.9*q-(q<.1?3*(.1-q):0);for(let i=0;i<30;i++){const m=(a+b)/2;f(m)<v?a=m:b=m}return (a+b)/2}
export const corrected=(p,by)=>by?({...p,...Object.fromEntries(Object.keys(motors).map(k=>[k,p[k]*(by[k]??1)]))}):p
// The same orders on the same kind of ground, with the declared values times
// the factors {rover:{rpm:…}, ground:{sand:{…}}}.
export function replay(rec,by={},from=measured(rec)){
 const p=corrected(rec.rover,by.rover),e=environment('clear',{wind:0,wet:rec.test.wet,tuned:by.ground,field:{ground:rec.test.ground,slope:rec.test.slope}})
 // The battery starts as full as its voltage showed.
 const charge=from.volt===null?1:cellCharge((from.volt+(from.amp??p.electronics/12)*p.inner)/p.cells),o=start(p,[0,0,0],e,{charge})
 advance(o,e,.6);const zero=o.t,x=o.pos[0],y=o.pos[1],z=o.pos[2];let yaw=attitude(o).yaw,turned=0
 const times=[],s=[[],[],[],[]],end=lengthOf(rec.test.steps),RPM=30/Math.PI
 while(o.t-zero<end+1-1e-6){
  o.command=planAt(rec.test.steps,o.t-zero+1e-9);advance(o,e,.02)
  const a=attitude(o).yaw;turned+=((a-yaw+540)%360+360)%360-180;yaw=a
  times.push(o.t-zero-1e-9);const w=o.wheels.map(q=>q.omega*RPM);s[0].push((w[0]+w[2])/2);s[1].push((w[1]+w[3])/2);s[2].push(o.amps);s[3].push(o.volts)
 }
 // Straight from start to end along the ground, as a tape would show it.
 return {series:binned(times,s,end),distance:Math.hypot(o.pos[0]-x,o.pos[1]-y,o.pos[2]-z),turned}
}
// Differences, each in units of what instruments and formulas may be off by.
// A quarter-second bin says little new after its neighbour, so that a whole
// run counts as about six readings for each instrument.
export function residuals(real,calc,test){
 const out=[],n=real.series[0].length,share=Math.sqrt(n/Math.min(n,6)),most=k=>Math.max(...real.series[k].map(v=>Math.abs(v??0)))
 const off=[3+.03*most(0),3+.03*most(1),.05+.05*most(2),.04]
 real.series.forEach((s,k)=>s.forEach((v,i)=>{const c=calc.series[k][i];if(v===null||c===null)return out.push(0)
  // Clock and encoder may be 0.02 s behind, which matters while speeds change.
  const swing=Math.max(...[i-1,i+1].map(j=>s[j]==null?0:Math.abs(s[j]-v)),i?0:Math.abs(k<2?v:0))/BIN*.02
  out.push((c-v)/(off[k]+swing)/share)}))
 out.push(real.distance===null?0:(calc.distance-Math.abs(real.distance))/(.02+.03*Math.abs(real.distance)))
 out.push(real.turned===null?0:(calc.turned-real.turned)/(3+.05*Math.abs(real.turned)))
 return out
}
const square=a=>a.reduce((s,v)=>s+v*v,0)
export const score=(rec,by)=>{const m=measured(rec);return square(residuals(m,replay(rec,by,m),rec.test))}
// What a person can check with a glance: means over the ordered time.
export function glance(rec,by){
 const m=measured(rec),c=by===undefined?m:replay(rec,by,m),avg=k=>mean(c.series[k].filter((v,i)=>v!==null&&m.series[k][i]!==null))
 return {left:avg(0),right:avg(1),amps:avg(2),volts:avg(3),distance:c.distance===null?null:Math.abs(c.distance),turned:c.turned}
}
function solve(A,b){
 const n=b.length,M=A.map((r,i)=>[...r,...b.map((_,j)=>+(i===j)),b[i]])
 for(let i=0;i<n;i++){
  let q=i;for(let j=i+1;j<n;j++)if(Math.abs(M[j][i])>Math.abs(M[q][i]))q=j
  ;[M[i],M[q]]=[M[q],M[i]];const d=M[i][i];for(let c=i;c<=2*n;c++)M[i][c]/=d
  for(let j=0;j<n;j++)if(j!==i){const k=M[j][i];if(k)for(let c=i;c<=2*n;c++)M[j][c]-=k*M[i][c]}
 }
 return {x:M.map(r=>r[2*n]),inverse:M.map(r=>r.slice(n,2*n))}
}
export function problems(recs){
 if(!recs.length)return 'none'
 if(recs.some(r=>!r.whole))return 'incomplete'
 if(new Set(recs.map(r=>r.kind)).size>1)return 'mixed'
 const [a]=recs;if(recs.some(r=>Object.keys(a.rover).some(k=>Math.abs(r.rover[k]-a.rover[k])>1e-9)))return 'rovers'
 return ''
}
// recs: [{rec, use:'fit'|'check'}]. The check runs have no say in the result.
export async function fit(runs,{progress=()=>{},pause=()=>Promise.resolve(),rounds=6}={}){
 const bad=problems(runs.map(r=>r.rec));if(bad)throw Object.assign(Error(bad),{code:bad})
 const taught=runs.filter(r=>r.use==='fit').map(r=>r.rec),held=runs.filter(r=>r.use==='check').map(r=>r.rec)
 if(!taught.length)throw Object.assign(Error('none'),{code:'none'})
 const keys=Object.entries(motors).map(([k,s])=>['rover',k,s])
 for(const g of new Set(taught.map(r=>r.test.ground)))for(const [k,s] of Object.entries(grips[kindOf(g)]))keys.push([g,k,s])
 const from=taught.map(measured),n=keys.length,by=x=>{const out={rover:{},ground:{}};keys.forEach(([g,k],i)=>{(g==='rover'?out.rover:out.ground[g]??={})[k]=Math.exp(x[i])});return out}
 const jobs=(rounds*(n+1)+1)*taught.length;let did=0
 const all=async x=>{const out=[],f=by(x);for(const [i,rec] of taught.entries()){out.push(...residuals(from[i],replay(rec,f,from[i]),rec.test));progress(Math.min(1,++did/jobs));await pause()}return out}
 const cost=(r,x)=>square(r)+x.reduce((s,v,i)=>s+(v/keys[i][2])**2,0)
 let x=keys.map(()=>0),r=await all(x),c=cost(r,x),damp=.01,inverse=null
 for(let round=0;round<rounds;round++){
  const J=[];for(let i=0;i<n;i++){const h=.04,y=[...x];y[i]+=h;const q=await all(y);J.push(q.map((v,k)=>(v-r[k])/h))}
  const A=J.map((a,i)=>J.map((b,j)=>a.reduce((s,v,k)=>s+v*b[k],0)+(i===j?1/keys[i][2]**2:0))),g=J.map((a,i)=>-a.reduce((s,v,k)=>s+v*r[k],0)-x[i]/keys[i][2]**2)
  inverse=solve(A,g).inverse
  let better=false
  for(let tries=0;tries<3&&!better;tries++){
   const step=solve(A.map((row,i)=>row.map((v,j)=>i===j?v*(1+damp):v)),g).x,y=x.map((v,i)=>Math.min(3*keys[i][2],Math.max(-3*keys[i][2],v+step[i]))),q=await all(y),d=cost(q,y)
   if(d<c){better=true;const gain=(c-d)/c;x=y;r=q;c=d;damp=Math.max(1e-4,damp/5);if(gain<.002)round=rounds}else damp=Math.max(.1,damp*20)
  }
  if(!better)break
 }
 // A value counts as found once the tests halved the doubt about it.
 const found=keys.map(([g,k,s],i)=>{const sd=Math.sqrt(inverse[i][i]);return {of:g,key:k,factor:Math.exp(x[i]),low:Math.exp(x[i]-2*sd),high:Math.exp(x[i]+2*sd),clear:sd<s/2}})
 const factors=by(x),total=(list,f)=>list.reduce((s,q)=>s+score(q,f),0)
 progress(1)
 const check=held.length?{before:total(held,{}),after:total(held,factors),
  // Grounds that only a check run saw were never corrected at all.
  unseen:[...new Set(held.map(q=>q.test.ground))].filter(g=>!factors.ground[g])}:null
 return {kind:taught[0].kind,rover:{...taught[0].rover},factors,found,fit:{before:total(taught,{}),after:total(taught,factors)},check,good:!!check&&check.after<check.before*.8}
}
