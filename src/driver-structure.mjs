// Static forecast. Each 100 m bank is checked separately, including a bank
// crossed during both acceleration and braking. Never sum the two impulses.
import {MOON,SOIL,footing,settle} from './physics.mjs'
import {bucklingLoad} from './architecture.mjs'
import {REGOLITH,sectionStress,jointStress,thermalStress,skinTemperature,strengthFactor} from './structure.mjs'

// Dynamics of the moving mass. Positive acceleration gives an opposing
// horizontal force on the line. Down is positive for the vertical load.
export function recoil(mass,acceleration,pitch){
 const force=mass*acceleration,angle=pitch*Math.PI/180
 return {force,horizontal:-force*Math.cos(angle),down:mass*MOON.g+force*Math.sin(angle)}
}

const radius=.18,feet=4*Math.PI*radius**2,stiffness=footing(radius)
const pierArea=100/REGOLITH.density
// 10 m tributary length per support. For elevated bays, check the tallest
// pier in the stage. The 300 kg footing is below the column cut.
export function driverSupport(h,deckKg,reaction,thermal=0,shock=0,factor=1){
 const axial=(deckKg+100*h)*MOON.g+reaction.down/10
 const normal=axial+300*MOON.g,shear=reaction.horizontal/10
 const moment=shear*(1+h),arm=(h?.75:5)-radius
 const out={normal,shear,moment,axial,stress:0,mode:'',settlement:0,tilt:0,buckling:0,mpa:0}
 function test(ratio,mode){
  if(ratio>out.stress){out.stress=ratio;out.mode=mode}
 }
 if(normal<=0){out.unstable=true;test(2,'uplift')}
 else{
  const pads=[]
  for(const x of [-arm,arm])for(const y of [-.57,.57])pads.push({x,y,k:stiffness})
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
  const s=sectionStress({area:pierArea,Z:.03*pierArea},axial,moment,shear,thermal,shock,factor)
  out.mpa=Math.max(s.tension,s.compression,s.shear)/1e6
  out.buckling=Math.max(0,axial-thermal*pierArea)/bucklingLoad(REGOLITH.modulus,pierArea**2/12,h,2)
  test(s.ratio,s.mode)
  test(jointStress(axial,moment,shear,.12,false,false,factor).ratio,'joint')
  test(out.buckling,'buckling')
 }
 return out
}

export function driverStructure(w,line,sections,shot,from=0){
 if(!sections?.length||w.terrain?.estimated)return null
 const out={stress:0,settlement:0,tilt:0,mpa:0,buckling:0,high:0}
 const core=w.temp??0,skin=skinTemperature(w),dead=recoil(0,0,0)
 if(shot){
  out.pulse=recoil(shot.kg+shot.bucket,shot.speed**2/(2*shot.length),line.pitch)
  out.brake=recoil(shot.bucket+(shot.target==='test'?shot.kg:0),-(shot.speed**2)/(2*shot.brake),line.pitch)
 }
 for(const [i,seg] of sections.entries()){
  const at=from+100*i,h=seg.pier?seg.high:0
  const deck=(seg.kg-(at?0:130))/10
  const {thermal,shock}=thermalStress(seg.reference??core,core,skin)
  const factor=w.realism?.scatter&&w.realism.structure?strengthFactor(w.seed,at/100+1):1
  out.high=Math.max(out.high,h)
  function check(phase,load){
   const r=driverSupport(h,deck,load,thermal,shock,factor)
   if(r.unstable)out.unstable=true
   if(r.stress>out.stress)Object.assign(out,{mode:r.mode,at,phase})
   for(const k of ['stress','settlement','tilt','mpa','buckling'])out[k]=Math.max(out[k],r[k])
  }
  check('dead',dead)
  if(shot&&at<shot.length)check('pulse',out.pulse)
  if(shot&&at<shot.total&&at+100>shot.length)check('brake',out.brake)
 }
 return out
}
