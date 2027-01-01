// A rover far away: its own safety, the forecast, and nothing leaking across.
import assert from 'node:assert/strict'
import * as L from '../src/rover-link.mjs'
import {onboard} from '../src/rover-onboard.mjs'
import {operator} from '../src/rover-remote.mjs'
import {standin} from '../src/rover-standin.mjs'
import {rover as kit,limits,prototype01} from '../src/earth-rover.mjs'
import {environment} from '../src/earth-env.mjs'
const still=environment('clear',{wind:0,field:{ground:'concrete',slope:0}})
// A machine of numbers only, to judge the rover's program by itself.
const bench=()=>{const h={v:[0,0],rpm:[0,0,0,0],drive(v){h.v=v},sense:()=>({volt:12,amp:.5,rpm:h.rpm,acc:[0,0,9.8],gyro:[0,0,0]})};return h}
const order=(s,t,x={})=>({v:1,n:'a',hail:'h',s,t,go:true,stop:false,l:0,r:0,...x})
{
 const h=bench(),o=onboard({hardware:h,nonce:'a',wheel:.12,track:.24});let t=0,s=0
 // Its clock is 100 s ahead of the driver's: only differences may matter.
 const go=(time,x)=>{for(const end=t+time;t<end-1e-9;t+=.01){if(x&&Math.round(t*100)%3===0)o.receive(order(++s,t-100,x),t);o.tick(t)}}
 go(.5);assert.deepEqual(h.v,[0,0]);assert.equal(o.state,'idle')
 go(.3,{l:1,r:1});assert.deepEqual(h.v,[0,0],'full stick at the start moves nothing')
 go(.1,{});assert.equal(o.state,'ready');go(.3,{l:.5,r:.5});assert.deepEqual(h.v,[.5,.5])
 // Silence: 0.4 s later it brakes, within 0.075 s from half output.
 go(.35);assert.deepEqual(h.v,[.5,.5]);go(.15);assert.deepEqual(h.v,[0,0]);assert.equal(o.why,'link')
 go(.5,{l:.5,r:.5});assert.deepEqual(h.v,[0,0],'stays put until the stick was let go');go(.1,{});go(.2,{l:.5,r:.5});assert.deepEqual(h.v,[.5,.5])
 go(.1,{stop:true,l:.5,r:.5});assert.equal(o.why,'order');go(.2,{});assert.equal(o.state,'ready')
 // Old, foreign and damaged orders.
 assert.equal(o.receive(order(s,t-100),t),false);assert.equal(o.receive(order(s+1,t-100,{n:'b'}),t),false)
 for(const bad of [{l:2},{l:NaN},{l:'1'},{r:null},{run:{id:1,steps:[[1,1,1e9]]}},{run:{id:1,steps:[]}},{v:2},{s:1.5}])assert.equal(o.receive(order(s+1,t-100,bad),t),false,JSON.stringify(bad))
 // A pile of orders let go at once after a jam: too late to drive by.
 go(.3,{l:.5,r:.5});const jam=[];for(let i=0;i<30;i++)jam.push(order(++s,t-100+i/30,{l:.5,r:.5}));go(1.4);assert.equal(o.why,'link')
 for(const m of jam)o.receive({...m,l:0,r:0},t);assert.notEqual(o.state,'run');assert.ok(o.tick(t+.05).late>=20)
 // A timed run is carried out aboard, once, and ends by itself.
 t+=.1;go(.1,{});const run={id:1,steps:[[.4,.4,1],[.2,-.2,.5]]};go(.5,{run});assert.equal(o.state,'run');assert.deepEqual(h.v,[.4,.4]);go(.8,{run});assert.deepEqual(h.v.map(v=>+v.toFixed(6)),[.2,-.2]);go(1.5,{run});assert.equal(o.state,'ready');assert.deepEqual(h.v,[0,0]);go(.5,{run});assert.deepEqual(h.v,[0,0],'not a second time')
 go(.1,{});go(.4,{run:{...run,id:2}});assert.equal(o.state,'run');go(.6);assert.equal(o.why,'link','a run needs the link too')
}
// Dead reckoning by hand: 60 1/min on 0.12 m wheels is 0.37699 m/s.
{const h=bench(),o=onboard({hardware:h,nonce:'a',wheel:.12,track:.24});h.rpm=[60,60,60,60];let r;for(let i=0;i<=200;i++)r=o.tick(i*.01)||r;assert.ok(Math.abs(r.odo[0]-.75398)<1e-3)}
// Set down with a bump, on the level and on a slope: it knows its tilt from the start.
for(const slope of [0,12]){const h=standin({p:kit,e:environment('clear',{wind:0,field:{ground:'concrete',slope}})}),o=onboard({hardware:h,nonce:'a',wheel:.12,track:.24});let first=0
 for(let i=0;i<150;i++){h.advance(.01);const r=o.tick(i*.01);if(r&&r.pitch!==null){first||=i;assert.ok(Math.abs(r.pitch-slope)<(i<40?8:i<100?2:1)&&Math.abs(r.roll)<1,`tilt ${r.pitch} ${r.roll} at ${i}`)}}assert.ok(first<40)}
// No sensor, no number.
{const o=onboard({hardware:{drive(){},sense:()=>({volt:null,amp:null,rpm:[null,null,null,null],acc:null,gyro:null})},nonce:'a',wheel:.12,track:.24}),r=o.tick(0);assert.ok(L.readReport(r));assert.equal(r.volt,null);assert.equal(r.pitch,null)}

// The whole way round, with the driver steering by a fixed list of wishes.
export function drive({trip=.6,jitter=.03,loss=.03,time=20,e=still,cut=null,want,p=kit}){
 const real=standin({p,e}),on=onboard({hardware:real,nonce:'r1',wheel:p.wheel,track:p.track}),wire=L.wire({there:trip*.35,back:trip*.65,jitter,loss}),op=operator({...p,hail:'me'})
 const log=[];let next=0
 for(let i=0;i<time*100;i++){
  const t=i*.01,far=t+500 // the rover's clock
  if(cut)wire.cut=t>=cut[0]&&t<cut[1]
  for(const m of wire.take('back',t))op.take(m.message,t)
  if(t>=next){next+=1/L.ORDERS;const m=op.order(want(t),t);if(m)wire.send('there',m,t)}
  for(const m of wire.take('there',t))on.receive(m.message,far)
  real.advance(.01);const r=on.tick(far);if(r)wire.send('back',r,t)
  log.push({t,far,f:op.forecast(t),late:op.latest,odo:r?.odo,status:op.status(t),truth:[...real.truth.pos],state:on.state,why:on.why,speed:Math.hypot(real.truth.vel[0],real.truth.vel[1])})
 }
 return log
}
const jitter2=.03
const weave=t=>t<2?{go:true}:{go:true,l:clip(.55+.35*Math.sin(t*.9)),r:clip(.55+.35*Math.sin(t*.9+1.4))},clip=v=>Math.round(v*100)/100
const on=(ground,slope=0,more={})=>environment('clear',{wind:0,field:{ground,slope},...more})
for(const [trip,e,loss,where] of [[.1,still,.03,'concrete'],[.6,still,.03,'concrete'],[2.6,still,.03,'concrete'],[.6,on('sand'),.03,'sand'],[.6,on('grass',5),.03,'grass, 5° up'],[.6,on('clay',0,{wet:.8}),.03,'wet clay'],[.6,still,.25,'concrete, a quarter lost']]){
 const log=drive({trip,e,loss,want:weave,time:26}),at=log.filter(q=>q.odo)
 // Compare with what the rover itself reckoned at the moment meant.
 let near=0,old=0,n=0
 for(const q of log){if(q.t<12||!q.f)continue;const a=at.find(r=>r.far>=q.f.t);if(!a)continue;near+=Math.hypot(q.f.x-a.odo[0],q.f.y-a.odo[1])**2;old+=Math.hypot(q.late.odo[0]-a.odo[0],q.late.odo[1]-a.odo[1])**2;n++}
 near=Math.sqrt(near/n);old=Math.sqrt(old/n);const s=log.at(-1).status
 console.log(`${where}, ${trip} s: forecast off by ${(near*1000).toFixed(1)} mm, last report by ${(old*1000).toFixed(1)} mm, measured trip ${s.trip.toFixed(3)} s, own figure ${(s.off*1000).toFixed(1)} mm`)
 assert.ok(n>800&&near<old*.25,`forecast ${where} ${trip}`);assert.ok(Math.abs(s.trip-trip-jitter2)<.05);assert.ok(Math.abs(s.off-near)<near*.8+.002)
}

// The stick is felt at once in the forecast, though the rover is 0.6 s away.
{const log=drive({trip:.6,time:4,jitter:0,loss:0,want:t=>({go:true,l:t<2?0:.6,r:t<2?0:.6})});const first=log.find(q=>q.t>2&&q.f&&q.f.u[0]>.05).t,seen=log.find(q=>q.late&&q.late.rpm[0]>8).t;assert.ok(first<2.12,'answer '+first);assert.ok(seen>2.6)}
// The link breaks while driving: the rover stops itself, the forecast admits it.
{const log=drive({trip:.2,time:9,cut:[5,7],want:t=>({go:true,l:t<2||t>7.5&&t<8?0:.6,r:t<2||t>7.5&&t<8?0:.6})}),q=t=>log.find(r=>r.t>=t)
 assert.ok(q(5).speed>.5);assert.ok(q(5.9).speed<.03,'stopped '+q(5.9).speed);assert.equal(q(5.9).why,'link');assert.equal(q(6.5).f,null);assert.equal(q(6.5).status.live,false)
 assert.ok(q(7.4).speed<.03,'still waiting for a neutral stick');assert.ok(q(8.9).speed>.4)
 console.log('link cut at full stride: rolled on for',((q(6.5).truth[0]-q(5).truth[0])*100).toFixed(1),'cm')}
// Try the proposed geometry at the desk. All remaining parameters (including
// inertia, supply and faults) are those of the practice rover, not bench data.
{
 const design=prototype01
 assert.deepEqual(design,{wheel:.08,width:.01,base:.11,track:.18,rpm:75})
 for(const [name,x] of Object.entries(design)){
  const [lo,hi,step]=limits[name],n=(x-lo)/step
  assert.ok(lo<=x&&x<=hi&&Math.abs(n-Math.round(n))<1e-8,name)
 }
 const forward={go:true,l:.6,r:.6}
 const log=drive({p:{...kit,...design},trip:.2,time:10,loss:0,jitter:0,cut:[3,5],
  want:t=>t<1?{go:true}:t>=7?{...forward,stop:true}:t>=6&&t<6.5?{go:true}:forward})
 const at=t=>log[Math.round(t*100)]
 assert.ok(at(3).speed>.05)
 assert.equal(at(4).why,'link')
 assert.ok(log.filter(q=>q.t>=4&&q.t<6).every(q=>q.state==='stopped'&&q.speed<.03))
 assert.ok(at(7).speed>.05)
 assert.ok(at(8).speed<.03&&at(8).why==='order')
 console.log('Prototype 01 practice geometry: link loss, held input, neutral and stop passed')
}
console.log('Rover link: stops by itself, refuses old orders, and the forecast beats the delay')
