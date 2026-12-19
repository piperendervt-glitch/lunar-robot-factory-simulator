// Hand-calculated reference values for the world layer. Each expected number is derived in the comment.
import assert from 'node:assert/strict'
import * as P from '../src/physics.mjs'
let n=0
const close=(got,want,tol,title)=>{assert.ok(Math.abs(got-want)<=tol,title+': got '+got+', want '+want+' ± '+tol);console.log('PASS '+(++n)+'  '+title+'  ('+(+got.toPrecision(5))+')')}
const deg=Math.PI/180
// Sky. Start is defined as 12° morning Sun, in the east. A quarter synodic period later it is past noon.
let s=P.sky(0)
close(s.el/deg,12,1e-9,'start elevation 12 deg');assert.ok(s.x>0.97,'morning Sun is in the east')
close(P.sky(-P.START_HOUR/(2*Math.PI)*P.MOON.synodic).el/deg,90-.6741,1e-6,'noon elevation = 90 deg - latitude')
close(P.sky(P.MOON.synodic).el,s.el,1e-9,'one synodic period repeats')
// Earth direction: 23.47° from the sub-Earth point, so 66.5° above the western horizon.
close(Math.asin(P.EARTH_DIR[2])/deg,66.52,.02,'Earth elevation from Tranquility Base');assert.ok(P.EARTH_DIR[0]<0)
// At local midnight the sub-solar longitude is lon+180: phase angle 23.47°, Lambert phase (0.3983+2.7319*0.9172)/pi = 0.9244.
close(P.sky((Math.PI-P.START_HOUR)/(2*Math.PI)*P.MOON.synodic).earth,.9244,.001,'nearly full Earth at local midnight')
// Heat. Noon equilibrium (0.88*1361/(0.95*5.670e-8))^(1/4) = 386 K.
close(P.equilibrium(.88*1361),386.1,.3,'subsolar equilibrium temperature')
// A 14.77 day night from 240 K: (240^-3 + 3*0.95*sigma*t/C)^(-1/3) with t=1.2757e6 s gives ~97 K before the 2 W/m² floor.
let T=240,dark={vis:0,z:-1};for(let t=0;t<P.MOON.synodic/2;t+=20)T=P.heat(T,dark,20)
close(T,100,6,'pre-dawn surface temperature')
// Radiator. Night: 0.9*sigma*330^4 = 605.2 W/m², minus 0.73 from 100 K ground. Noon: 605.2-136.1-161.5 = 307.6.
close(P.radiator(100,dark),604.5,.5,'radiator at night')
close(P.radiator(386.1,{vis:1,z:1}),307.3,1.5,'radiator at noon')
close(P.panel({vis:1})*6,2.45,.005,'6 m² tracking array, kW')
// Wheel. 380 kg on six 0.32 m × 0.144 m wheels: W=102.9 N, z=(3W/(2*119480*sqrt(.32)))^(2/3)=17.4 mm,
// L=sqrt(D z)=74.5 mm, Hmax=b L c + W tan35=73.9 N, Rc=119480 z²/2=18.0 N.
let w=P.wheel(380*P.MOON.g/6,1,.32,.144)
close(w.z,.01735,.0002,'Bekker sinkage');close(w.L,.0745,.0005,'contact length')
close(w.Hmax,73.85,.3,'Mohr-Coulomb shear limit');close(w.Rc,18,.3,'compaction resistance')
// Slip 0.5: j/K=2.07, H=Hmax*(1-(1-e^-2.07)/2.07)=0.578 Hmax = 42.7 N. Zero slip gives no thrust.
close(P.wheel(380*P.MOON.g/6,.5,.32,.144).H,42.7,.4,'thrust at 50 % slip')
close(P.wheel(100,0,.32,.144).H,0,1e-12,'no slip, no thrust');assert.ok(P.wheel(100,-.3,.32,.144).H<0,'braking slip pushes back')
// Blade. Kp=tan²(62.5°)=3.690. 0.5*1500*1.624*0.15²*0.6*3.690 + 2*170*0.15*0.6*1.921 = 60.7+58.8 N.
close(P.blade(.15,.6),119.5,.5,'scoop cutting force')
// Footing. (1400/0.29+820000)*pi*0.29² = 217.9 kN/m.
close(P.footing(.29),217900,400,'landing pad stiffness')
// Statics. 1000 N at x=0.5 on four 1e5 N/m springs at (±1,±1): z=2.5 mm, a=1.25 mrad, reactions 375 and 125 N.
let pads=[[1,1],[1,-1],[-1,1],[-1,-1]].map(([x,y])=>({x,y,k:1e5})),r=P.settle(pads,1000,.5,0)
close(r.z,.0025,1e-9,'mean settlement');close(r.a,.00125,1e-9,'tilt towards the load');close(r.b,0,1e-12,'no roll')
close(r.forces[0],375,1e-6,'near reaction');close(r.forces[2],125,1e-6,'far reaction')
assert.ok(!P.settle(pads,1000,1.5,0).ok,'load outside the support polygon tips');console.log('PASS '+(++n)+'  overhung load lifts two pads and tips')
close(P.settle(pads,4200*P.MOON.g,0,0).z*4e5,4200*P.MOON.g,1e-6,'centred load is shared equally')
// Rail move. 4 m at 0.6 m/s with 0.487 m/s²: d/v + v/a = 6.667 + 1.232 = 7.90 s.
let p=0,v=0,t=0;while(p<4&&t<20){[p,v]=P.cruise(p,v,4,.6,.487,1/30);t+=1/30}
close(t,7.9,.2,'trapezoid travel time');close(v,0,1e-12,'stops at the goal')
// Launch. 0.5*5*2376² = 14.11 MJ. He-3: 200 kg regolith → 1.7 mg → 994.5 MJ fusion heat.
close(P.launch(5)/1e6,14.11,.01,'escape energy of a 5 kg canister, MJ')
close(200*P.HE3_YIELD*P.HE3_FUSION/1e6,994.5,.1,'fusion energy from one rover load, MJ')
// k/b + kφ = 829722 Pa/m. p = 5827 and 9590 Pa for an empty and a
// loaded rover give 7.02 and 11.56 mm, or 2.19 and 3.61 % of D.
close(P.reloadFactor(0,.144,.32),1,1e-12,'virgin ground has unit stiffness multiplier')
close(P.reloadFactor(5827,.144,.32),1.0219,.0001,'reloading after an empty wheel')
close(P.reloadFactor(9590,.144,.32),1.0361,.0001,'reloading after a laden wheel')
// 0.6 m blade: F ≈ 2697 d² + 392 d. At d = 0.05, 0.10 and 0.15 m,
// F ≈ 6.74+19.6, 26.97+39.2 and 60.68+58.8 N.
close(P.cutDepth(26.34,.6),.05,.0001,'shallow cut under low thrust')
close(P.cutDepth(66.17,.6),.10,.0001,'ten-centimetre cut')
close(P.cutDepth(119.48,.6),.15,.0001,'scoop depth at full cutting force')
// With all four gaps 20 mm the plate travels 20 + 2.5 mm.
// A central fifth spring with 3 mm clearance stays unloaded. At 1 mm it
// engages: 4kz + k(z-.001) = 1000 gives z=.0022 and 120 N at the centre.
close(P.settle(pads.map(p=>({...p,gap:.02})),1000,0,0).z,.0225,1e-10,'travel before compression')
const fifth=gap=>P.settle([...pads,{x:0,y:0,k:1e5,gap}],1000,0,0)
close(fifth(.003).forces[4],0,1e-10,'no force through a gap')
close(fifth(.001).forces[4],120,1e-8,'a previously clear foot begins to carry load')
// Raise the NE pad by 100 mm. With 750 N on the east and 500 N on the
// north, NW lifts, leaving NE/SE/SW at 500/250/250 N. The loaded east
// heights are 95 and -2.5 mm so b=−97.5/2 mm per metre.
const corner=P.settle(pads.map((s,i)=>({...s,gap:i?0:-.1})),1000,.5,0)
close(corner.forces[0],500,1e-6,'high corner reaction')
close(corner.forces[1],250,1e-6,'a pad re-engages after rocking on two supports')
close(corner.b,-.04875,1e-10,'uneven footing tilt')
// 80 mm tread, 90 mm flange. At μ=.3, 80(1-1/√1.09)=3.37 mm.
// Even infinite thrust is capped by 10 mm engagement. 2 atan(10/220) = 90.85 mrad.
close(P.railLimit(.3).step,.00337,.00001,'sharp step at nominal adhesion')
close(P.railLimit(1).step,.01,1e-9,'flange engagement cap')
close(P.railLimit(0).step,0,1e-9,'no step with zero available traction')
close(P.railLimit(.3).kink,.09085,.00001,'wheelbase breakover')
// A 3:4:5 slope has sin=.6, cos=.8. At μ=.3 the acceleration is
// 1.624(.6-.24)=.58464 m/s². At μ=.8 it sticks. On the flat 0.4872 m/s is lost per second.
close(P.slideSpeed(0,0,.6,0,.8,.3,1)[0],.58464,1e-9,'downhill slip')
close(P.slideSpeed(0,0,0,.6,.8,.8,1)[1],0,1e-9,'static friction holds')
close(P.slideSpeed(0,1,0,0,1,.3,1)[1],.5128,1e-9,'sliding friction on the flat')
// Gravity moment m g d with I/m=2 m². At d=.5 this adds .0406 rad/s
// in .1 s. At π/2 the horizontal arm is the original 1 m height.
close(P.overturn(.5,1,2,0,0,.1)[1],.0406,1e-10,'initial angular impulse')
close(P.overturn(.5,1,2,0,0,.1)[0],.00406,1e-10,'semi-implicit angle')
close(P.overturn(.5,1,2,Math.PI/2,0,.1)[1],.0812,1e-10,'rotating lever arm')
// For a square of half-width 1, outside distances from three different edges.
close(P.overhang(pads,1.2,0).d,.2,1e-9,'over east edge')
close(P.overhang(pads,-1.5,0).d,.5,1e-9,'over west edge')
close(P.overhang(pads,.5,-1.1).d,.1,1e-9,'over south edge')
assert.equal(P.overhang(pads,0,0),null)
console.log(n+' physics checks complete')
