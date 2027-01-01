// Results of tests go back into the calculation, and only as far as they reach.
import assert from 'node:assert/strict'
import {onboard} from '../src/rover-onboard.mjs'
import {standin,quirks} from '../src/rover-standin.mjs'
import {rover as kit} from '../src/earth-rover.mjs'
import {environment} from '../src/earth-env.mjs'
import * as Rec from '../src/rover-record.mjs'
import * as F from '../src/rover-fit.mjs'
// One timed run of the stand-in, as the driver's side receives it.
export function trial({ground,steps,slope=0,wet=0,p=kit,seed=5,charge=.9}){
 const e=environment('clear',{wind:0,wet,field:{ground,slope}}),h=standin({p,e,seed,charge}),on=onboard({hardware:h,nonce:'x',wheel:p.wheel,track:p.track}),rec=Rec.record({kind:'standin',test:{ground,slope,wet,steps},rover:p})
 let s=0,from=null
 for(let i=0;!rec.whole&&i<9000;i++){
  const t=i*.01
  if(i%3===0)on.receive({v:1,n:'x',hail:'h',s:++s,t,go:true,stop:false,l:0,r:0,...(t>1.2?{run:{id:1,steps}}:{})},t)
  if(on.state==='run'&&!from)from=[...h.truth.pos]
  h.advance(.01);const r=on.tick(t);if(r&&(i*7)%50)rec.take(r,1)
 }
 // A tape measure, read to the centimetre.
 rec.hand.distance=Math.round(Math.hypot(...h.truth.pos.map((v,i)=>v-from[i]))*100)/100
 return rec
}
const only=process.argv[2],part=k=>!only||only===k
if(part('sheet')){
 const rec=trial({ground:'concrete',steps:[[.6,.6,2]]}),back=Rec.read(Rec.write(rec))
 assert.ok(rec.whole&&rec.rows.length>120);assert.deepEqual(back.test,rec.test);assert.deepEqual(back.hand,rec.hand);assert.deepEqual(back.rover,rec.rover);assert.equal(back.rows.length,rec.rows.length)
 assert.ok(Math.abs(F.score(back,{})-F.score(rec,{}))<1e-2)
 const t=Rec.write(rec),bad=(a,b,code)=>assert.throws(()=>Rec.read(t.replace(a,b)),q=>q.code===code,String(a))
 bad('whole=1','whole=0','incomplete')
 assert.throws(()=>Rec.read(t.split('\r\n').slice(0,60).join('\r\n')),q=>q.code==='incomplete')
 await assert.rejects(F.fit([{rec:{...rec,whole:false},use:'fit'}]),q=>q.code==='incomplete')
 bad('# rover-test','# other','format');bad('ground=concrete','ground=lava','test');bad('steps=0.6:','steps=6:','test');bad('mass=2.5','mass=900','rover');bad('time_s','when','columns');bad('\r\n0.','\r\nx.','rows')
 // Nothing in the sheet could say where it was driven.
 assert.ok(!/lat|lon|gps|place|address|memo|note/i.test(t.split('\r\n').slice(0,5).join(' ')))
 // A sheet without a current meter or hand measurement still compares.
 const poor={...rec,hand:{distance:null,turned:null},rows:rec.rows.map(r=>r.map((v,i)=>[3,4].includes(i)?null:v))};assert.ok(Number.isFinite(F.score(poor,{})));assert.equal(F.glance(poor).amps,null)
 // The calculation agrees with itself: a rover without quirks scores almost nothing.
 const m=F.measured(rec),same=F.replay(rec,{rover:quirks.rover,ground:quirks.ground},m);assert.ok(F.residuals(m,same,rec.test).reduce((s,v)=>s+v*v,0)<1.5,'true values fit')
 assert.equal(F.problems([rec,{...rec,kind:'measured'}]),'mixed');assert.equal(F.problems([rec,{...rec,rover:{...rec.rover,mass:3}}]),'rovers')
 await assert.rejects(F.fit([{rec,use:'check'}]),q=>q.code==='none')
 console.log('sheets: written, read back, and refused when damaged')
}
const show=r=>{for(const f of r.found)console.log(`  ${f.of} ${f.key}: ×${f.factor.toFixed(3)} (${f.low.toFixed(2)}–${f.high.toFixed(2)}) ${f.clear?'found':'open'}  truth ×${(f.of==='rover'?quirks.rover[f.key]:quirks.ground[f.of][f.key]??1)}`);console.log('  fit',r.fit,'check',r.check)}
for(const [ground,wet] of [['concrete',0],['sand',0],['clay',.6]])if(part(ground)){
 const t=performance.now(),run=(use,steps,slope=0,charge=.9)=>({use,rec:trial({ground,wet,steps,slope,charge,seed:use.length*10+steps[0][0]*100})})
 const r=await F.fit([run('fit',[[.4,.4,2],[1,1,2]]),run('fit',[[.8,.2,2.5]]),run('fit',[[.7,.7,2.5]],8),run('check',[[.6,.6,3]],0,.7),run('check',[[.3,.9,2.5]],0,.7)])
 console.log(ground,(performance.now()-t).toFixed(0)+' ms');show(r)
 assert.ok(r.good&&r.check.after<r.check.before*.35,'held-out runs improve')
 for(const f of r.found){const truth=f.of==='rover'?quirks.rover[f.key]:quirks.ground[ground][f.key]??1;if(f.clear)assert.ok(truth>f.low*.93&&truth<f.high*1.07,`${f.of} ${f.key} ${f.factor} for ${truth}`)}
}
console.log('Rover tests: compared, and fed back where they reach')
