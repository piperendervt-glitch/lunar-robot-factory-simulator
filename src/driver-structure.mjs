// Static calculation. Each 100 m bank is checked separately, including a bank
// crossed during both acceleration and braking. Never sum the two impulses.
import {G0,MOON,SOIL,footing,settle} from './physics.mjs'
import {bucklingLoad} from './architecture.mjs'
import {REGOLITH,sectionStress,jointStress,thermalStress,skinTemperature,strengthFactor} from './structure.mjs'
import {arcPoint,verticalAcceleration,bore,headKg} from './driver-profile.mjs'

// Dynamics of the moving mass. Positive acceleration gives an opposing
// horizontal force on the line. Down is positive for the vertical load.
export function recoil(mass,acceleration,pitch,curve=0){
 const force=mass*acceleration,angle=pitch*Math.PI/180
 const normal=mass*curve
 return {force,horizontal:-force*Math.cos(angle)+normal*Math.sin(angle),
  down:mass*MOON.g+force*Math.sin(angle)+normal*Math.cos(angle)}
}

// A brace set has ten buried stays, one per seat. They take the
// moving load first, up to yield. The deck and pier always bear their
// full own weight, including while a section is being assembled.
export function bracedLoad(load,supports,size=1){
 const capacity=(supports-1)*100000*size**2
 if(!capacity)return {reaction:load,use:0}
 const force=Math.hypot(load.horizontal,load.down)
 const residual=force?Math.max(0,1-capacity/force):0
 return {reaction:{horizontal:load.horizontal*residual,down:load.down*residual},
  use:Math.min(1,force/capacity)}
}

// 10 m tributary length per support. For elevated bays, check the tallest
// pier in the stage. The 300 kg footing is below the column cut.
export function driverSupport(h,deckKg,reaction,thermal=0,shock=0,factor=1,size=1){
 const radius=.18*size,feet=4*Math.PI*radius**2,stiffness=footing(radius)
 const pierArea=100*size**2/REGOLITH.density
 const axial=(deckKg+100*size**2*h)*MOON.g+reaction.down/10
 const normal=axial+300*size**2*MOON.g,shear=reaction.horizontal/10
 const moment=shear*(size+h),arm=(h?.75*size:5)-radius
 const out={normal,shear,moment,axial,stress:0,mode:'',settlement:0,tilt:0,buckling:0,mpa:0}
 function test(ratio,mode){
  if(ratio>out.stress){out.stress=ratio;out.mode=mode}
 }
 if(normal<=0){out.unstable=true;test(2,'uplift')}
 else{
  const pads=[]
  for(const x of [-arm,arm])for(const y of [-.57*size,.57*size])pads.push({x,y,k:stiffness})
  const r=settle(pads,normal,moment/normal,0)
  if(!r.ok){out.unstable=true;test(2,'tilt')}
  else{
   out.tilt=Math.atan(Math.hypot(r.a,r.b))*180/Math.PI
   out.settlement=Math.max(...r.forces)/stiffness
   test(out.settlement/.06,'settlement')
   test(out.tilt/3,'tilt')
  }
  test(Math.abs(shear)/(normal*Math.tan(SOIL.phi)+feet*SOIL.c),'slide')
 }
 if(h){
  const s=sectionStress({area:pierArea,Z:.03*size*pierArea},axial,moment,shear,thermal,shock,factor)
  out.mpa=Math.max(s.tension,s.compression,s.shear)/1e6
  out.buckling=Math.max(0,axial-thermal*pierArea)/bucklingLoad(REGOLITH.modulus,pierArea**2/12,h,2)
  test(s.ratio,s.mode)
  test(jointStress(axial/size**2,moment/size**2,shear/size**2,.12*size,false,false,factor).ratio,'joint')
  test(out.buckling,'buckling')
 }
 return out
}

export function driverStructure(w,line,sections,shot,from=0){
 if(!sections?.length||w.terrain?.estimated)return null
 const out={stress:0,settlement:0,tilt:0,mpa:0,buckling:0,high:0,rows:[],first:null,curve:0,payloadG:0}
 const core=w.temp??0,skin=skinTemperature(w),dead=recoil(0,0,0)
 const peak={pulse:-1,brake:-1},size=bore(line)
 if(shot){
  out.pulse=recoil(shot.kg+shot.bucket,shot.speed**2/(2*shot.length),line.pitch)
  out.brake=recoil(shot.bucket+(shot.target==='test'?shot.kg:0),-(shot.speed**2)/(2*shot.brake),line.pitch)
  out.payloadG=shot.g
 }
 for(const [i,seg] of sections.entries()){
  const at=from+100*i,h=seg.pier?seg.high:0
  // Wreckage carries no guideway load. A test that turns around
  // earlier cannot fail again on an already collapsed extension.
  if(seg.broken){
   out.rows.push({at,broken:true,stress:0,curve:0,high:0})
   continue
  }
  const deck=(seg.kg-(at?0:headKg(line)))/10
  const {thermal,shock}=thermalStress(seg.reference??core,core,skin)
  const factor=w.realism?.scatter&&w.realism.structure?strengthFactor(w.seed,at/100+1):1
  const row={at,stress:0,curve:0,high:h}
  out.rows.push(row)
  out.high=Math.max(out.high,h)
  function check(phase,load){
   const {reaction,use}=bracedLoad(load,seg.supports??line.supports??1,size)
   const r=driverSupport(h,deck,reaction,thermal,shock,factor,size)
   if(use>r.stress){r.mode='anchor';r.stress=use}
   if(r.unstable)out.unstable=true
   if(r.stress>row.stress)Object.assign(row,{phase,mode:r.mode,stress:r.stress})
   if(!out.first&&r.stress>1)out.first={at,phase,mode:r.mode,stress:r.stress}
   if(r.stress>out.stress)Object.assign(out,{mode:r.mode,at,phase})
   for(const k of ['stress','settlement','tilt','mpa','buckling'])out[k]=Math.max(out[k],r[k])
  }
  function moving(phase,start,end){
   if(!seg.arc){check(phase,out[phase]);return}
   const pulse=phase==='pulse',loaded=pulse||shot.target==='test'
   const mass=shot.bucket+(loaded?shot.kg:0)
   const a=shot.speed**2/(2*(pulse?shot.length:-shot.brake))
   // v² varies linearly with station. Use both ends of each arc
   // including the release station on both sides of a change of load.
   for(const s of [start,end]){
    const {beta,k}=arcPoint(seg.arc,s-at)
    const curve=verticalAcceleration(Math.sqrt(2*a*(pulse?s:s-shot.total)),k)
    row.curve=Math.max(row.curve,Math.abs(curve))
    out.curve=Math.max(out.curve,row.curve)
    if(loaded)out.payloadG=Math.max(out.payloadG,Math.hypot(a,curve)/G0)
    const load=recoil(mass,a,beta,curve)
    if(Math.abs(load.horizontal)>peak[phase]){
     out[phase]=load
     peak[phase]=Math.abs(load.horizontal)
    }
    check(phase,load)
   }
  }
  check('dead',dead)
  if(shot&&at<shot.length)moving('pulse',at,Math.min(at+100,shot.length))
  if(shot&&at<shot.total&&at+100>shot.length)moving('brake',Math.max(at,shot.length),Math.min(at+100,shot.total))
 }
 return out
}
