// Breath in the helmet: the calculated breath, the film on the shell, the
// motes, and the sound chain with its guard against howling. A real headset
// microphone and the look through lenses are not covered.
import assert from 'node:assert/strict'
import {breathing,ventilation,visorFilm,helmetMotes,haze,shellHit,shellPoint,sunlit,moteCount,MOTES,FILM,SHELL} from '../src/helmet-air.mjs'
import {helmetVoice} from '../src/helmet-voice.mjs'
import {heardFlow,pickMicrophone,suitBreath,breathControls,breathModes} from '../src/breath.mjs'

const close=(a,b,eps)=>assert.ok(Math.abs(a-b)<eps,a+' ≠ '+b)
let seed=7
const random=()=>(seed=seed*16807%2147483647)/2147483647

// 100 W at rest needs 0.41 L of oxygen a minute, and so 10 L of breath.
close(ventilation('rest'),10.2,.1);close(ventilation('walk')/ventilation('rest'),3,1e-9)
for(const activity of ['rest','walk','work']){
 const breathe=breathing(()=>.5)
 for(let i=0;i<300*50;i++)breathe(.02,activity)
 let out=0,back=0
 for(let i=0;i<120*50;i++){const f=breathe(.02,activity);if(f>0)out+=.02*f;else back-=.02*f}
 close(out/2/ventilation(activity),1,.06);close(back/out,1,.05)
}

// A line from inside meets the drawn shell.
for(const [az,el] of [[0,0],[.8,-.4],[-1.1,.7]]){
 const p=shellPoint(az,el),from=[.01,.02,-.05],d=p.map((v,i)=>v-from[i])
 shellHit(from,d).forEach((v,i)=>close(v,p[i],1e-9))
}
// Film: it comes with a breath, lies below the line of sight, follows the
// mouth to the side, and is gone again before the next breath.
const film=visorFilm(),most=()=>Math.max(...film.mass)
const centre=()=>{let s=0,x=0,z=0;film.mass.forEach((m,k)=>{const p=shellPoint(FILM.az*(2*(k%FILM.nu)/(FILM.nu-1)-1),FILM.low+(FILM.high-FILM.low)*Math.floor(k/FILM.nu)/(FILM.nv-1));s+=m;x+=m*p[0];z+=m*p[2]});return [x/s,z/s]}
for(let i=0;i<50;i++)film.step(.02,0)
assert.equal(most(),0,'a resting helmet is clear')
for(let i=0;i<75;i++)film.step(.02,.6)
assert.ok(haze(most())>.15&&haze(most())<.6,'some haze '+haze(most()))
assert.ok(Math.abs(centre()[0])<.01&&centre()[1]<-.03)
for(let i=0;i<100;i++)film.step(.02,0)
assert.equal(most(),0,'clear again after two seconds')
for(let i=0;i<75;i++)film.step(.02,.6,.8,0)
assert.ok(centre()[0]<-.05,'head turned left, film on the left')
for(const activity of ['rest','walk','work']){
 const f=visorFilm(),breathe=breathing(()=>.5);let low=1,high=0
 for(let i=0;i<180*30;i++){
  f.step(1/30,breathe(1/30,activity))
  if(i>165*30){const h=haze(Math.max(...f.mass));low=Math.min(low,h);high=Math.max(high,h)}
 }
 assert.ok(low<.05&&high>.15&&high<.65,activity+' '+low+' '+high)
}

// Motes: they sink when nothing moves, steps and turns raise them, and none
// leaves the shell or reaches the eyes' side of the head.
const motes=helmetMotes(random),airborne=()=>motes.up.reduce((a,b)=>a+b,0)
const run=(s,o,every)=>{let n=0;for(let i=0;i<s*72;i++){if(every&&i%every===0)motes.jolt(.42);motes.step(1/72,{film,...o});n+=airborne()
 for(let k=0;k<MOTES;k++)if(motes.up[k]){
  const [x,y,z]=motes.pos.subarray(3*k,3*k+3),h=z-SHELL.eye
  assert.ok((x/SHELL.x)**2+((y+SHELL.slope*h)/SHELL.y)**2+(h/SHELL.z)**2<.98)
  assert.ok(Math.hypot(x,y+.075,z+.01)>.098)
 }}return n/(s*72)}
run(20,{})
const still=run(5,{}),walk=run(12,{flow:.4},115)
run(12,{})
const calm=run(5,{}),look=run(4,{spin:2})
assert.ok(still<4&&calm<6&&walk>8&&look>8,[still,walk,calm,look]+'')
assert.equal(moteCount(1),MOTES);assert.ok(moteCount(0)<MOTES/2)
assert.equal(sunlit([0,.08,0],[0,1,0]),1);assert.equal(sunlit([0,.08,0],[0,-1,0]),0)

// Sound. Shaped noise as breath: loud and low out, softer and bright in.
const rate=48000,B=128
function speaker({coupling=0,delay=.09,seconds=9,breath=true,hum=0}={}){
 const v=helmetVoice(rate),lag=Math.round(delay*rate/B),played=[],log=[]
 let back=0,l=0,h=0
 for(let n=0;n<seconds*rate/B;n++){
  const x=new Float32Array(B),y=new Float32Array(B),t=n*B/rate,p=t%4,old=played[n-lag]
  const out=breath&&p>1.6&&p<3.2?Math.sin(Math.PI*(p-1.6)/1.6):0,inn=breath&&p<1.2?Math.sin(Math.PI*p/1.2):0
  for(let i=0;i<B;i++){
   const z=random()*2-1;l+=(z-l)*.08;h=z-l
   back+=((old?old[i]:0)-back)*.5
   x[i]=.12*out*l+.008*inn*h+.0004*(random()-.5)+hum*Math.sin(2*Math.PI*50*(t+i/rate))+coupling*back
  }
  const s=v.process(x,y,{live:true,loud:.65})
  played[n]=y
  log.push({t,p,level:s.level,out:s.out,rms:Math.sqrt(y.reduce((a,b)=>a+b*b,0)/B)})
 }
 return {log,seen:v.seen}
}
const mean=(log,f,k)=>{const a=log.filter(f).map(q=>+q[k]);return a.reduce((x,y)=>x+y,0)/a.length}
{
 const {log,seen}=speaker({seconds:13,hum:.001}),late=q=>q.t>4
 const blow=q=>late(q)&&q.p>2&&q.p<2.9,rest=q=>late(q)&&q.p>3.6,draw=q=>late(q)&&q.p>.4&&q.p<.9
 assert.ok(mean(log,blow,'level')>.5&&mean(log,blow,'out')===1)
 assert.ok(mean(log,rest,'level')<.03&&mean(log,rest,'rms')<.001,'silent between breaths')
 assert.ok(mean(log,draw,'level')>.05&&mean(log,draw,'out')<.35,'drawing breath is told apart '+mean(log,draw,'out'))
 assert.ok(mean(log,blow,'rms')>.01&&mean(log,blow,'rms')<.2);assert.equal(seen.howl,0)
}
// From speaker to microphone and round again, also far beyond a loop gain of 1.
for(const [coupling,delay] of [[1,.04],[4,.09],[2,.3]]){
 const {log,seen}=speaker({coupling,delay,seconds:13})
 assert.ok(seen.howl>0&&log.filter(q=>q.rms>.2).length*B/rate<.4,'no howl')
 assert.ok(mean(log,q=>q.t>9&&q.p>3.75,'rms')<.004,'quiet between breaths at '+coupling)
}
{ // Calculated breath makes its own sound, and none when it is turned off.
 const v=helmetVoice(rate),sum=(target,loud)=>{let e=0;for(let n=0;n<400;n++){const y=new Float32Array(B);v.process(null,y,{target,loud});if(n>200)for(const s of y)e+=s*s}return Math.sqrt(e/(200*B))}
 const out=sum(.6,.65),back=sum(-.6,.65)
 assert.ok(out>.005&&back>.002&&back<out);assert.ok(sum(.6,0)<1e-6)
}

// Choosing the microphone of the headset, and what the card says.
const mic=(deviceId,label,kind='audioinput')=>({deviceId,label,kind})
const devices=[mic('default','Default - Webcam'),mic('a','Webcam'),mic('b','Headset Microphone (Oculus Virtual Audio Device)'),mic('c','Oculus','audiooutput')]
assert.equal(pickMicrophone(devices,'Webcam').deviceId,'b')
assert.equal(pickMicrophone(devices,devices[2].label),null,'already the headset')
assert.equal(pickMicrophone(devices.slice(0,2),'Webcam'),null)
assert.equal(heardFlow({level:0,out:true}),0);assert.ok(heardFlow({level:.8,out:true})>.8&&heardFlow({level:.8,out:false})<0)
const ui=ja=>({D:(en,jp)=>ja?jp:en,button:(id,s,css='')=>'<button data-key="'+id+'" class="'+css+'">'+s+'</button>'})
for(const ja of [true,false])for(const mode of breathModes)for(const error of ['','denied','none','busy','gone','sound','other']){
 const html=breathControls(ui(ja),{mode,mic:'open',heard:false,error})
 assert.ok(!/undefined|NaN/.test(html));assert.equal(html.includes('breathLevel'),mode==='mic')
 if(!ja)assert.ok(!/[ぁ-んァ-ヶ一-龠]/.test(html))
}
// Without Web Audio (here) the breath still moves the film. Nothing throws.
const warn=console.warn;console.warn=()=>{}
const breath=suitBreath()
await breath.set('auto')
let flowed=0
for(let i=0;i<400;i++)flowed=Math.max(flowed,breath.tick(.02,{eva:{}}).flow)
assert.ok(flowed>.3);assert.deepEqual(breath.tick(.02,{eva:{},active:false}),{flow:0,active:false})
await breath.set('off');assert.equal(breath.tick(.02,{eva:{}}).flow,0)
await breath.set('mic');assert.equal(breath.state.mode,'auto');assert.equal(breath.state.error,'sound')
breath.close()
console.warn=warn
console.log('PASS 64 · breath: film clears between breaths, motes',still.toFixed(0),'still /',walk.toFixed(0),'walking /',look.toFixed(0),'turning, loop guard holds')
