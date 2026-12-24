// The sound of breath inside a helmet. This one function runs in the audio
// thread, from its own source text, and in the tests. It may not use anything
// outside itself. Samples in and out are blocks of any length up to 1024.
export function helmetVoice(rate){
 const {PI,sin,cos,exp,log10,min,max,abs,sqrt}=Math
 const clip=(x,lo,hi)=>x<lo?lo:x>hi?hi:x
 function filter(kind,f,q=.707){
  const w=2*PI*min(f,.45*rate)/rate,c=cos(w),a=sin(w)/(2*q),n=1/(1+a)
  const b=kind==='low'?[(1-c)/2,1-c,(1-c)/2]:kind==='high'?[(1+c)/2,-1-c,(1+c)/2]:[a,0,-a]
  const [b0,b1,b2]=b.map(v=>v*n),a1=-2*c*n,a2=(1-a)*n
  let x1=0,x2=0,y1=0,y2=0
  return x=>{
   const y=b0*x+b1*x1+b2*x2-a1*y1-a2*y2
   x2=x1;x1=x;y2=y1;y1=y
   return y
  }
 }
 // 90 Hz: puffs on the microphone are heard as breath, not as thumps.
 const rumble=filter('high',90),rumble2=filter('high',90)
 const low=filter('band',320,.8),high=filter('band',3000,.8)
 // A shell 254 mm wide and 330 mm high holds oxygen, where sound runs at
 // 326 m/s. These are its first standing waves across, deep and high.
 const rooms=[494,562,642].map(f=>filter('band',f,3.2)),dull=filter('low',5200)
 const outMouth=filter('band',430,.7),outNose=filter('band',1250,.9),inMouth=filter('band',1500,.9),inNose=filter('band',2900,1.1)
 // First reflections from the far side of the shell, damped by the hood.
 const line=new Float32Array(1+Math.ceil(.004*rate)),taps=[.00078,.00101,.00136].map(t=>Math.round(t*rate))
 let write=0,damp=0
 // Move everything down by 4 Hz. A loop from speaker to microphone then never
 // meets itself in phase, so that it can be louder before it starts to howl.
 const chain=c=>{
  const s=c.map(a=>({a:a*a,x1:0,x2:0,y1:0,y2:0}))
  return x=>{
   for(const p of s){
    const y=p.a*(x+p.y2)-p.x2
    p.x2=p.x1;p.x1=x;p.y2=p.y1;p.y1=y;x=y
   }
   return x
  }
 }
 const real=chain([.6923878,.9360654322959,.988229522686,.9987488452737])
 const imag=chain([.4021921162426,.856171088242,.9722909545651,.9952884791278])
 let held=0,turn=0
 const seen={level:0,out:true,db:-100,snr:0,guard:1,howl:0}
 let floor=-60,peak=18,top=-42,rms=0,lo=0,hi=0,tilt=0,open=0,heard=false,last=0
 let seed=22222,flow=0,volume=0,heardNow=0
 const noise=()=>(seed=(seed*1664525+1013904223)>>>0)/2147483648-1
 const blockGain=t=>1-exp(-1/(t*rate))
 const fast=blockGain(.012),slow=blockGain(.02)
 function listen(n){
  const dt=n/rate,db=10*log10(rms+1e-10)
  // The room without breath. It drops at once and creeps up in between.
  floor=clip(db<floor?floor+(db-floor)*min(1,dt/.15):floor+min(1.2*dt,db-floor),-75,-28)
  const snr=db-floor
  peak=clip(max(snr,peak-1.1*dt),14,34)
  // How loud this voice and this microphone are: up at once, down slowly.
  top=clip(db>top?top+(db-top)*min(1,dt/.05):top-1.5*dt,floor+14,0)
  const level=clip((snr-7)/(peak-7),0,1),lean=10*log10((lo+1e-10)/(hi+1e-10))
  if(level>.12){
   if(!heard){heard=true;seen.out=true}
   // Drawing breath hisses and is softer. Everything else counts as out.
   if(level>.25){
    seen.out=!(lean<tilt-4&&(level<.85*last||lean<tilt-7))
    if(seen.out)last=max(level,last-.25*dt)
    tilt+=(lean-tilt)*min(1,dt/3)
   }
  }else if(level<.05)heard=false
  Object.assign(seen,{level,db,snr})
  open+=((level>.04?1:0)-open)*min(1,dt/(level>.04?.012:.16))
 }
 // Does the microphone hear the speaker? Compare its last 85 ms, at 6 kHz,
 // with what was played 10 to 410 ms before. Breath never repeats itself. A
 // voice may, but not three times at one and the same delay. A loop does. The
 // ratio of the two is then known, and with it how much of every sound comes
 // round again. Turn down until that is less than a third.
 const step=max(1,Math.round(rate/6000)),size=4096,span=512,longest=2460
 const heardLow=[filter('low',2100),filter('low',2100)],playedLow=[filter('low',2100),filter('low',2100)]
 const inputs=new Float32Array(size),outputs=new Float32Array(size),piece=new Float32Array(span)
 let at=0,skip=0,lag=0,start=0,energy=0,best=0,where=0,ratio=0,before=0,times=0,guard=1,boost=1
 function remember(a,b){
  a=heardLow[1](heardLow[0](a));b=playedLow[1](playedLow[0](b))
  if(++skip<step)return
  skip=0;at=(at+1)%size;inputs[at]=a;outputs[at]=b
 }
 function compare(n){
  guard=min(1,guard*(1+.01*n/rate))
  if(!lag){
   lag=60;best=energy=0;start=at-span+1+size
   for(let i=0;i<span;i++){piece[i]=inputs[(start+i)%size];energy+=piece[i]**2}
  }
  // A few delays at a time, so that no block of sound comes late.
  for(const end=min(longest,lag+Math.ceil(n/2));lag<end;lag++){
   let xy=0,yy=0
   for(let i=0,k=(start-lag+size)%size;i<span;i++){const v=outputs[k];xy+=piece[i]*v;yy+=v*v;if(++k===size)k=0}
   const match=abs(xy)/sqrt(energy*yy+1e-12)
   if(match>best){best=match;where=lag;ratio=abs(xy)/(yy+1e-12)}
  }
  if(lag<longest)return
  lag=0
  if(best>.42&&energy/span>1e-8&&ratio*boost*guard>.33){
   times=abs(where-before)<=2?times+1:1;before=where
   if(times>=3){guard=max(.02,guard*.6);times=1;seen.howl++}
  }else times=0
  seen.guard=guard
 }
 // `live` is the microphone, otherwise `target` (L/s, out is positive) is a
 // calculated breath. `loud` 0 to 1. The microphone is analysed at any volume.
 function process(x,y,{live=false,target=0,loud=0}){
  const n=y.length,gain=clip(10**((-25-top)/20),.1,4)
  for(let i=0;i<n;i++){
   let v=0
   if(live){
    v=rumble2(rumble(x?x[i]:0))
    rms+=(v*v-rms)*fast
    const a=low(v),b=high(v);lo+=(a*a-lo)*slow;hi+=(b*b-hi)*slow
    heardNow=v
    v*=open*gain*guard
   }else{
    flow+=(target-flow)*slow
    const a=abs(flow),z=noise()
    if(a>.01)v=flow>0?a**1.4*(.34*outMouth(z)+.1*outNose(z)):a**1.4*(.1*inMouth(z)+.11*inNose(z))
   }
   // The shell answers.
   let back=0
   for(const t of taps)back+=line[(write-t+line.length)%line.length]
   damp+=(back/3-damp)*.45
   line[write]=v+.42*damp;write=(write+1)%line.length
   let wet=.62*v+.5*damp
   for(const r of rooms)wet+=.42*r(v)
   wet=dull(wet)
   if(live){
    const a=held,b=imag(wet);held=real(wet)
    turn+=2*PI*4/rate;if(turn>PI)turn-=2*PI
    wet=a*cos(turn)+b*sin(turn)
   }
   volume+=(loud-volume)*slow
   const s=wet*volume*1.6
   y[i]=.6*s/sqrt(1+s*s) // never louder than -4 dB
   if(live)remember(heardNow,y[i])
  }
  if(live){listen(n);boost=1.6*gain*loud;compare(n)}
  return seen
 }
 return {process,seen}
}
