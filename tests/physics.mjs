// Hand-calculated reference values for the world layer. Each expected number is derived in the comment.
import assert from 'node:assert/strict'
import * as P from '../src/physics.mjs'
import {cratering,ejectaSample,fallout} from '../src/impact.mjs'
import {PLANT} from '../src/power.mjs'
import {origin,spareMass} from '../src/contracts.mjs'
import {economy} from '../src/economy.mjs'
const referenceEconomy=economy({preset:'standard'})
import {PRELUDE,flightFrame} from '../src/opening.mjs'
import {HATCH_AREA,hatchView,hatchBeam,noseDepth} from '../src/hatch.mjs'
import {coverage,envelope,plumeSeconds,supplyReach} from '../src/deposition.mjs'
import {mirrorBeam,sunFactor,thermalSight} from '../src/solar.mjs'
let n=0
const close=(got,want,tol,title)=>{assert.ok(Math.abs(got-want)<=tol,title+': got '+got+', want '+want+' ± '+tol);console.log('PASS '+(++n)+'  '+title+'  ('+(+got.toPrecision(5))+')')}
const deg=Math.PI/180
{
 // Frame 30 + device 30, of which 10 + 5 kg were imported.
 // L=45, E=135, share 45/180 = 1/4.
 const base={accounts:{imported:135},rovers:[],cells:[{cost:30,packedFeed:10,k:'belt',devicePacked:5}]}
 close(origin(base).share,.25,1e-15,'mixed frame and machine share')
 // Add 60 local rover kg. 105 / (135+105) = 7/16.
 base.rovers.push({local:60})
 close(origin(base).share,.4375,1e-15,'collector only contributes its local kit')
 // 120 kg of a paved pad are local. 225/360 = 5/8.
 base.port={paved:true,localKg:120}
 close(origin(base).share,.625,1e-15,'paving share')
 // Non-printed Earth stock is machine mass less feed less precision cores.
 close(spareMass('belt'),46-30,0,'16 kg of conveyor hardware')
 close(spareMass('battery'),160-30-60,0,'70 kg of cells beyond one core')
 close(spareMass('reactor'),1500-60-4*60,0,'1200 kg of reactor components')
}
{
 // Δv = 9.80665 Isp ln(m0/m1). ln 2 = .693147, ln 1.5 = .405465, ln 4 = 1.386294.
 close(P.rocketDV(300,2000,1000),2039.24,.01,'2:1, 300 s')
 close(P.rocketDV(350,1500,1000),1391.69,.01,'3:2, 350 s')
 close(P.rocketDV(450,4000,1000),6117.71,.01,'4:1, 450 s')
 const f=P.mission(PLANT.lander),ship=P.ROCKET
 const at=t=>P.flightState(f,t)
 // 446500 + 94000 + 1600 + 9850 kg. Initial ground-relative velocity is zero.
 close(f.m,551950,.001,'gross launch mass')
 close(at(0).speed,0,1e-7,'pad co-rotates with Earth')
 // At 13.35 km, rho = 1.225 exp(-13.35/8.5) = .255.
 // q = .5 × .255 × (404² + (785 - 466)²) ≈ 33.8 kPa.
 // With about 7.4 m/s² average acceleration, 515 m/s takes about 70 s.
 close(f.maxq.t,70,8,'maximum q time, s')
 close(f.maxq.q,33800,2500,'maximum dynamic pressure, Pa')
 close(at(f.second).firstGap-2.8,5.2,.001,'upper bell clear after 4 s at 2 m/s')
 assert.ok(at(f.fairing).altitude>100000&&at(f.fairing).q<50)
 assert.equal(at(f.separation).engine,0)
 assert.equal(at(f.second).engine,2)
 // r = 6371 + 188 km. sqrt(398600.44 / 6559) = 7.7956 km/s.
 close(at(f.park.t).altitude,188000,1000,'parking altitude')
 close(f.park.u,0,.01,'parking radial speed')
 close(f.park.v,7795.6,1,'circular speed at 188 km')
 // 315 g0 ln(551950/133950) + 450 g0 (ln(105450/98085) + ln(96485/38501)).
 close(f.dv.ascent,8748,1,'ascent with hardware discarded between burns')
 // 450 g0 ln(38501/18821) = 3158.4. Independent impulsive check,
 // sqrt(398600.44 × (2/6559 - 1/255000)) - 7.7956 = 3.158 km/s.
 close(f.dv.tli,3158,2,'finite prograde TLI')
 close(f.end.m-ship.upper.dry-ship.payload,1971,5,'remaining upper stage propellant')
 for(const t of [f.tli,f.tli+35,f.end.t-.1]){
  const s=at(t),i=f.trace.find(v=>v.t>=t)
  close(Math.sin(s.axis-s.theta-Math.PI/2),-i.u/Math.hypot(i.u,i.v),.0001,'TLI follows radial speed')
  assert.ok(Math.cos(s.axis-s.theta-Math.PI/2)>.999,'TLI points prograde')
 }
 // At the Moon's sphere, r ≈ 333,000 km and e ≈ .974. E ≈ 1.89.
 // sqrt(255000³/398600) (E - e sin E) ≈ 197 ks. Hyperbolic leg
 // about 66,000 km / 1.22 km/s ≈ 54 ks. Include the coast and landing.
 close(f.patch.t-f.end.t,197000,1800,'elliptic transfer time')
 close(f.loi-f.patch.t,54000,1800,'hyperbolic approach time')
 close(f.touchdown,PLANT.flight,3600,'launch through touchdown within an hour of three days')
 // The two conics must meet in both position and velocity (moving Moon).
 const step=.01,t=f.patch.t,a=at(t-step),b=at(t),c=at(t+step)
 for(let i=0;i<2;i++)close((a.earth[i]+c.earth[i]-2*b.earth[i])/step,0,.02,'continuous at sphere crossing')
 // sqrt(4902.8/1837.4) = 1.634 km/s. 2533 - 1634 = 899 m/s
 // plus about 9 m/s for radial steering during capture.
 close(at(f.orbit).speed,1634,1,'100 km lunar orbit')
 close(f.captureBurn.dv,908,2,'capture impulse')
 // 4200 exp(1823.2/(325 g0)) exp(927.9/(342 g0)) ≈ 9814 kg.
 close(f.captureBurn.mass,9814,3,'required wet mass before capture')
 assert.ok(f.captureBurn.mass<ship.payload&&f.captureBurn.mass>PLANT.lander)
 for(const burn of [f.captureBurn,f.doi])assert.ok(burn.peak<=ship.main.thrust)
 for(const burn of [f.descent,f.vertical])assert.ok(burn.peak<=ship.belly.thrust)
 const last=at(f.handoff),touch=flightFrame(PRELUDE,3.85)
 // h = 8.6(1 - t/3.85)², initial speed 17.2/3.85 = 4.468 m/s.
 close(last.altitude,8.6,1e-6,'height at handoff')
 close(last.speed,4.468,.001,'vertical speed at handoff')
 close(Math.sin(last.axis-last.theta-Math.PI/2),0,.00001,'level attitude')
 close(Math.sin(last.theta-f.moonAngle(f.handoff)-Math.PI-P.MOON.lon),0,1e-8,'landing longitude')
 close(touch.altitude+touch.speed,0,0,'touchdown at rest')
 let previous=-Infinity
 for(let i=0;i<=PRELUDE*10;i++){
  const s=flightFrame(i/10)
  assert.ok(s.time>previous&&s.altitude>=0&&Number.isFinite(s.speed))
  previous=s.time
 }
 const view=flightFrame(61)
 flightFrame(10)
 assert.deepEqual(flightFrame(61),view)
 assert.deepEqual(P.mission(PLANT.lander).trace,f.trace)
}
{
 const {small,medium,large}=P.SUPPLY
 // The launch stack has identical mass ratios at each cutoff. At the
 // reference TLI cutoff 18820.76 - 7000 - 1970.76 = 9850 kg can separate.
 // Multiplying by 70/446.5, 150/446.5 and 320/446.5 keeps the same Δv.
 close(small.tli,1544.233,.001,'small wet mass at injection, kg')
 close(medium.tli,3309.071,.001,'medium wet mass at injection, kg')
 close(large.tli,7059.351,.001,'large wet mass at injection, kg')
 // 1544.233 × .996 = 1538.056 kg at capture. The axial burns leave
 // exp(-927.896/(342 g0)) = .758309, then the belly jets leave
 // exp(-1823.199/(325 g0)) = .564370. 1166.322 × .564370 = 658.237.
 close(small.landed,658.237,.001,'small touchdown after two exhaust regimes, kg')
 // 1544.233 - 658.237 = 885.996, of which .004 × 1544.233 = 6.177 for trim.
 close(small.prop,885.996,.001,'small total propellant, kg')
 close(small.trim,6.177,.001,'small attitude allocation, kg')
 // Each dry mass is 60 + .2 × wet. Gross touchdown scales with the
 // booster, giving 658.237 - 368.847, 1410.509 - 721.814, 3009.085 - 1471.870.
 close(small.cargo,289.391,.001,'small payload at the surface, kg')
 close(medium.cargo,688.695,.001,'medium payload at the surface, kg')
 close(large.cargo,1537.215,.001,'large payload at the surface, kg')
 // 1.5 m³ × 320/70 = 6.857143 m³, cube root of 320/70 = 1.659653.
 close(large.volume,6.857143,1e-6,'large bay volume, m³')
 close(large.scale,1.659653,1e-6,'large linear scale')
 const f=P.mission()
 close(f.touchdown,3*86400,3600,'reference orbit stays within an hour of three days')
 for(const vehicle of Object.values(P.SUPPLY)){
  const k=vehicle.booster/446500
  // 18820.76 k - 7000 k - payload ≈ 1970.76 k stays on the upper stage.
  close(f.end.m*k-7000*k-vehicle.tli,1970.76*k,.004,'upper stage propellant reserve, kg')
  // For the same acceleration curve, thrust scales with instantaneous
  // mass. The ratio to the 4200 kg flight is constant after trim.
  const ratio=vehicle.landed/4200
  assert.ok(Math.max(f.captureBurn.peak,f.doi.peak)*ratio<=P.ROCKET.main.thrust*k)
  assert.ok(Math.max(f.descent.peak,f.vertical.peak)*ratio<=P.ROCKET.belly.thrust*k)
  assert.ok(vehicle.flight>=f.touchdown&&vehicle.flight<f.touchdown+1/30)
  assert.equal(vehicle.flight*30,Math.ceil(f.touchdown*30))
  assert.ok(Math.abs(vehicle.prop+vehicle.dry+vehicle.cargo-vehicle.tli)<1e-9)
  assert.ok(Math.abs(vehicle.volume-1.5*vehicle.scale**3)<1e-12)
 }
 // h = 8.6 × (1/2)² = 2.15 m halfway through the vertical leg.
 close(P.supplyHeight(1.925),2.15,1e-10,'supply height at half terminal time')
 close(P.supplyHeight(0),0,0,'supply legs reach the ground at contact')
 close(P.supplyHeight(7),P.flightState(f,f.touchdown-7).altitude,1e-8,'supply approach follows the braking arc')
}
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
// One-sided liners. For the two doors, each interval of length L swept
// through angle a on n facets contributes 4 L r n sin(a/2n), r=1.449.
// (L,a,n) = (2.60, π-.628,23), (.42,1.91,18), (1.17,π,29).
close(HATCH_AREA,18.9300+2.3237+10.6469,.001,'radiating liner area, m²')
// Mouth areas 4 L r sin(a/2) = 14.3328, 1.9872, 6.7813 m².
// Normals at -cos(a/2 - 225°) = .89093, .98565, .70711 give
// 19.5233 m² vertical projection, so ground sees (23.1013-19.5233)/2.
close(hatchView().ground,1.789,.001,'equivalent area facing ground, m²')
close(hatchView().sky,21.3123,.001,'equivalent area facing space, m²')
// Deck normal z=.8 reduces the vertical projection to 15.6186 m².
close(hatchView(.8).ground,3.7413,.001,'inclined doors see more warm ground')
// Ogive at the split: x=0 on the 1.48 m barrel and x=2.76 at zero radius.
close(noseDepth(1.48),0,1e-7,'nose shadow boundary at the rim')
close(noseDepth(0),2.76,1e-9,'nose shadow boundary at the apex')
// Night: .9 σ 330^4 × 23.1013 = 13981.25 W emitted, minus
// .9 × .95 σ 100^4 × 1.789 = 8.67 W from the cold ground.
close(P.radiator(100,dark),13972.6,.5,'door radiator at night, W')
// At zenith the opening projects to 19.5233 m². Allow for midpoint
// integration along the curved lip (one sample per drawn facet).
close(hatchBeam(0,0,1).lit,19.5233,.14,'beam through both open lips, m²')
// Noon: subtract ground IR (1.789 × .855 σ 386.1^4 = 1927.4 W),
// reflected light (1.789 × .012 × 1361 = 29.2 W), and direct solar
// heating (19.5233 × 136.1 = 2657.1 W), giving 9367.5 W.
close(P.radiator(386.1,{vis:1,z:1}),9367.5,20,'door radiator at noon, W')
close(P.panel({vis:1})*6,2.45,.005,'6 m² tracking array, kW')
{
 // PVL-136: 5.486 × .394 = 2.161484 m². 7.7 / 2.161484 = 3.562 kg/m².
 // 136 / 2161.484 = 6.292 %. 1361 × 2.4 × .06292 = 205.52 W.
 close(P.FILM.areal,3.562,.001,'laminate gross areal density')
 close(P.filmPower({vis:1},1),.20552,.00001,'fixed film at normal incidence')
 // 60° incidence, half visible solar disc, transmission e^-ln2 = .5.
 close(P.filmPower({vis:.5},.5,[Math.log(2)]),.02569,.00001,'partial sunset and dust')
 close(P.filmPower(dark,1),0,0,'dark roll')
 // 25 µm × 1420 + .1 µm × 2700 = 35.77 g/m², or 143.08 g per mirror.
 close(1000*P.MIRROR.areal*P.MIRROR.area,143.08,1e-8,'aluminised mirror skin, g')
 // 120 kg × 900 J/kg K = 108 kJ/K. At 300 K, loss = .95σ300⁴
 // = 436.34 W/m². (880 − 436.34) × .04 / 108000 = .00016432 K/s.
 close(P.blockRate(300,1000,0),.00016432,1e-8,'illuminated heat store')
 // At night −436.34 × .04 / 108000 = −.00016161 K/s.
 close(P.blockRate(300,0,0),-.00016161,1e-8,'radiative cooling of store')
 // 100 K across .08 W/K = 8 W by contact even behind a baffle.
 // .95σ × .04 × (300⁴ − 200⁴) / π = 4.458 W at d=1, 1.115 W at d=2.
 close(P.blockLink(300,200,1,0,true),8,1e-10,'contact path despite shade')
 close(P.blockLink(300,200,1,1,true),12.458,.001,'contact plus radiation')
 close(P.blockLink(300,200,2,1,false),1.115,.001,'distant radiative link')
 close(P.blockRate(300,0,10)-P.blockRate(300,0,0),-10/108000,1e-13,'heat delivered leaves the store')
}
{
 // Put the mirror axis level with the receiver: .51 + 1.94 = 2.45 m.
 // With the Sun overhead and the outgoing ray due west, the bisector
 // points 45° up. 1361 × 4 × .88 / √2 = 3387.55 W at the receiver.
 const c={k:'mirror',x:2,y:0,h:.3,z:.51},skyward={x:0,y:0,z:1,vis:1}
 const w={cells:[c],sun:skyward},a=mirrorBeam(w,c)
 close(a.normal[0],-Math.SQRT1_2,1e-10,'mirror axis faces west')
 close(a.cosine,Math.SQRT1_2,1e-10,'normal bisects incident and outgoing directions')
 close(a.kw,3.38755,.00001,'unblocked reflected heat, kW')
 // Turn 36.87° towards the east. Direction dot product is −.6.
 // cos(θ/2)=√((1−.6)/2)=.447214, hence 2.14248 kW.
 close(mirrorBeam(w,c,{x:.6,y:0,z:.8,vis:1}).kw,2.14248,.00001,'mirror follows oblique Sun')
 // A metre-wide roof masks the centre row (|y| ≤ .5). The two
 // remaining rows at ±2/3 m carry 6/9 × 3387.55 = 2258.37 W.
 w.cells.push({x:2,y:0,z:5,h:1})
 close(mirrorBeam(w,c).kw,2.25837,.00001,'partial shadow on the incident path')
 // At the returned beam's crossing of x=0, |y| is already below .5 m.
 w.cells[1]={x:0,y:0,z:3.4,h:1.5}
 close(mirrorBeam(w,c).kw,0,0,'raised frame intercepts the reflected rays')
 w.cells.pop()
 close(mirrorBeam(w,c,dark).kw,0,0,'no reflected power at night')
 // A low western Sun passes above the bus but behind the open port door.
 Object.assign(c,{x:1,y:1,z:1.18,h:1})
 close(mirrorBeam(w,c,P.sky(0,1.3)).visible,0,0,'open door hides the low Sun')
 close(mirrorBeam(w,c,P.sky(0,0)).visible,1,0,'noon clears the door')
 // A 3:4:5 tilt exposes 4/5 of the fixed roll to a vertical beam.
 c.k='film'
 close(sunFactor({...w,roll:Math.asin(.6)},c),.8,1e-10,'roll lies in the tilted deck plane')
 // From z=1.23 to z=.5 over 2 m, the midpoint z=.865 lies inside
 // the intervening 1 m frame. Removing that frame restores the view.
 const store={x:2,y:0,z:1,h:1,k:'block'},target={x:4,y:0,z:1,h:1}
 w.cells=[store,target,{x:3,y:0,z:1,h:1}]
 close(thermalSight(w,store,target),0,0,'intervening frame blocks thermal radiation')
 w.cells.pop()
 close(thermalSight(w,store,target),1,0,'direct thermal sight')
 target.x=3
 close(thermalSight(w,store,target),1,0,'adjacent frames expose their thermal interfaces')
}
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
{
 const {ilmenite,mixOre,cutOre}=await import('../src/geology.mjs')
 const {extraction,oxygenYield,cryoMass,computeRevenue,sellablePower,E_EXTRACT,E_ICE}=await import('../src/industry.mjs')
 // 2 × Ti wt% yields 7, 10 and 13% ilmenite. Each percentage point
 // contributes .001 kg/kg to a base yield of .100 kg/kg.
 for(const [ti,grade,yieldKg] of [[3.5,7,.107],[5,10,.11],[6.5,13,.113]]){
  close(ilmenite(ti),grade,1e-12,'ilmenite wt% from Ti '+ti)
  close(oxygenYield(grade),yieldKg,1e-12,'oxygen recovered per kg of '+grade+'% ore')
 }
 // Seed 0 gives 10 and 11% on each side of 15 cm. Mixing equal-density
 // cuts from 0, 5, 10 cm to 20 cm adds .25, 1/3 or .5 percentage point.
 for(const [a,y] of [[0,10.25],[.05,10+1/3],[.1,10.5]])
  close(cutOre({seed:0},0,0,a,.2),y,1e-12,'cross-layer cut from '+a+' m')
 // 7% and 13% in mass ratios 1:3, 1:1, 3:1 give 11.5, 10, 8.5%.
 for(const [a,b,y] of [[1,3,11.5],[1,1,10],[3,1,8.5]])
  close(mixOre(a,7,b,13),y,1e-12,'hopper blend '+a+' to '+b)
 // 6 MJ/kg × 1, 2, 100 kg ÷ 4000 W.
 for(const [kg,s] of [[1,1500],[2,3000],[100,150000]])
  close(E_EXTRACT*kg/4000,s,1e-10,'electrolysis and liquefaction of '+kg+' kg of rejects')
 // Filled by 1, 10 or 100 kg of 10% ore before 250 kg LOX capacity.
 for(const [oxygen,kg] of [[249.89,1],[248.9,10],[239,100]]){
  const input=extraction({equipment:{tank:1},tailings:300,tailingsOre:10,oxygen})
  close(input.kg,kg,1e-10,'LOX headroom at '+oxygen+' kg')
 }
 // .0011 and .0022 kg of LOX room admit .01 and .02 kg/min of ore.
 // At 6 MJ/kg the valve limits draw to 1 and 2 kW. .055 kg exceeds 4 kW.
 for(const [oxygen,kw] of [[249.9989,1],[249.9978,2],[249.945,4]])
  close(extraction({equipment:{tank:1},tailings:100,oxygen}).kw,kw,1e-9,'tank fill valve kW')
 // 9 kg water splits as 8 kg O2 and 1 kg H2. 25 MJ/kg ÷ 4000 W =
 // 6250 s/kg. At 0, 2 and 4 kg H2 the 5 kg vessel accepts 5, 3 and 1 kg.
 for(const [hydrogen,kg,lo,lh,s] of [[0,45,40,5,281250],[2,27,24,3,168750],[4,9,8,1,56250]]){
  const input=extraction({equipment:{tank:1},feedIce:true,ice:90,oxygen:0,hydrogen})
  close(input.kg,kg,1e-12,'ice throughput before full hydrogen tank')
  close(input.kg*input.oxygen,lo,1e-12,'oxygen from ice')
  close(input.kg*input.hydrogen,lh,1e-12,'hydrogen from ice')
  close(input.kg*E_ICE/4000,s,1e-10,'ice processing seconds')
 }
 // One day keeps .998, two days .998². Two days at 1% lose .0199.
 close(cryoMass(100,0,86400,.002),99.8,1e-10,'one-day LOX boil-off')
 close(cryoMass(100,0,172800,.002),99.6004,1e-10,'two-day LOX boil-off')
 close(cryoMass(5,0,172800,.01),4.9005,1e-10,'two-day hydrogen boil-off')
 // Uniform inflow for 1 day retains −.002/ln(.998) ≈ .9989996663
 // or −.01/ln(.99) ≈ .9949916247 of the new stock.
 close(cryoMass(10,5,86400,.002),14.97499833,1e-7,'incoming and stored oxygen')
 close(cryoMass(0,10,86400,.002),9.98999666,1e-7,'incoming oxygen only')
 close(cryoMass(1,2,86400,.01),2.97998325,1e-7,'incoming and stored hydrogen')
 // 2.5 Mbit/s per kW limits a 4 kW rack to 0, 3.2 or 4 kW.
 // 1 hour at two dollars per kWh divided by USD 700,000 per Cr.
 for(const [mbps,kw,usd] of [[0,0,0],[8,3.2,6.4],[10,4,8]]){
  close(sellablePower(4,mbps),kw,1e-12,'useful rack power over '+mbps+' Mbit/s')
  close(computeRevenue(kw,referenceEconomy),usd/700000,1e-15,'paid rack hour over '+mbps+' Mbit/s')
 }
}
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
// At v = 1.624 m/s, maximum height at launch is v²/(2g) = 0.812 m.
// With a 45° launch the level range is v²/g = 1.624 m.
close(envelope(1.624,0),.812,1e-12,'vertical dust reach')
close(envelope(1.624,1.624),0,1e-12,'edge of the ballistic footprint')
// At launch level .05 + .25d - 1.624d²/162 = 0 gives d = 25.136845 m.
// Add .6 m for the small ring or .6 × 1.659653 m for the large ring.
close(supplyReach(1),25.736845,1e-6,'small supply plume range')
close(supplyReach(P.SUPPLY.large.scale),26.132637,1e-6,'large supply plume range')
// Independent grains cover 1-exp(-tau). Two half-covering doses leave 1/4 clear.
close(coverage(2*Math.log(2)),.75,1e-12,'overlapping grain coverage')
// Engine dust reaches full rate at t = 3 s, then cuts off at t = 3.85 s.
close(plumeSeconds(9)-plumeSeconds(3),.85,1e-12,'terminal plume exposure')
{
 const q=P.impactOrbit('medium',0,0)
 // 3000 s before nominal LOI, r=5531.38 km, u=−1464.73, v=841.50 m/s.
 // For d=0.59758 rad and latitude .011765 rad the positive root of
 // 4.26126e-7 h² − 824.24 h − 8.4993e11 = 0 is 2.67883e9 m²/s.
 // h/r=484.30 m/s. Its east and north projections are 484.19 and
 // 10.13 m/s, giving sqrt((484.19−841.50)²+10.13²)=357.45 m/s.
 close(q.dv,357.45,.02,'aim the separated stage at Tranquility')
 // v∞²=1464.73²+484.30²−2μ/r≈607250 m²/s². a=8073.77 km,
 // e=1.08687, H1=1.006219, H2=.481272. Flight after the burn takes
 // 10360.77 × [1.08687(sinh H1−sinh H2)−(H1−H2)] ≈ 2272.0 s.
 close(q.time,251761.64+2272,.1,'hyperbolic arrival time from liftoff')
 // h/R=1541.86 m/s, downward speed sqrt(v∞²+2μ/R−(h/R)²)=1968.19.
 // Lunar rotation removes about 4.63 m/s eastward. The resulting
 // components give hypot(1968.19,1537.23)=2497.37 and atan2=52.01°.
 close(q.speed,2497.37,.02,'surface-relative stage speed')
 close(q.angle/deg,52.01,.01,'impact angle above horizontal')
 // k=150/446.5. 1970.76k − 87000 × .0035 × k^(2/3) ×
 // (251761.64−3571.80)/86400 = 662.07−422.71 = 239.36 kg.
 close(q.available,239.36,.01,'upper reserve after venting')
 // (7000k+239.36) × (1−exp(−357.45/4412.99)) = 201.59 kg.
 close(q.required,201.59,.01,'correction propellant')
 close(q.mass,2351.62+239.36-201.59,.02,'impact retains unspent propellant')
 assert.ok(P.impactOrbit('medium',5000,0).time>q.time)
 assert.ok(P.impactOrbit('medium',0,5000).dv>q.dv)
}
{
 // LCROSS-scale vertical shot. At δ=150 kg/m³, a=∛(3×2300/(4π×150))=
 // 1.54117 m. ga/U²=4.00456e−7. Transient radius .59×∛(2300/1500)
 // ×10^(.01/7.23)×(4.00456e−7)^(−.41/2.41)=8.3652 m.
 const h=cratering(2300,2500,90*deg)
 assert.ok(2*h.radius>=20&&2*h.radius<=30,'LCROSS crater diameter, 20–30 m')
 close(2*h.radius,2*1.3*8.3652,.001,'rim diameter for a 2.3 t stage at 2.5 km/s')
 // R scales with U^(.82/2.41), m^(2/7.23) and ρ^(−2.4/7.23).
 // At 30° the normal velocity halves. Doubling mass or bulk density
 // separately gives factors 2^.27663 and 2^(−.33195).
 close(cratering(2300,2500,30*deg).radius/h.radius,.78990,.00001,'oblique incidence')
 close(cratering(4600,2500,90*deg).radius/h.radius,1.21136,.00001,'double stage mass')
 close(cratering(2300,2500,90*deg,{rho:3000}).radius/h.radius,.79446,.00001,'denser target')
 // Inner radius 1.2a=1.8494. Excavated mass .3×1500×(10.87475³−1.8494³)
 // =450×(1286.05−6.32545) kg. The paraboloid volume is πR² depth/2.
 close(h.ejecta,575876,1,'total excavated mass, kg')
 close(h.depth,2.0667,.0001,'depth from excavated volume')
 // Fastest ejecta speed .55×2500×(1.2×10^.4)^(−1/.41)×(1−.17006)^.3
 // =88.162 m/s. At 45° add v²/g to launch radius and use √2 v/g for time.
 close(ejectaSample(h,0).speed,88.162,.001,'fastest grains')
 close(h.reach,4787.89,.02,'outermost ballistic range, m')
 close(h.fallTime,76.773,.001,'last return to launch level, s')
 // At 10% by mass, x³=6.32545+.1×1279.725=134.298 m³.
 // v=.55×2500×(5.121×10^.4/1.54117)^(−1/.41)×(1−5.121/10.87475)^.3.
 const tenth=ejectaSample(h,.1)
 close(tenth.origin,5.121,.0001,'source of the tenth mass percentile')
 close(tenth.speed,6.4237,.0001,'speed at the tenth mass percentile')
 close(tenth.range,30.530,.001,'5.121 + 6.4237²/1.624 m')
 close(tenth.time,5.5939,.0001,'arrival of the tenth mass percentile')
 // At 9.9%, x=5.1047 and v=6.4794 give 30.956 m after 5.6424 s.
 // A metre-wide ring centred at 30.7 m receives this entire 0.1%:
 // 575.876/(2π×30.7)=2.98546 kg/m². Multiply by (6.4237²+6.4794²)/4
 // for energy per unit area. Earlier and later rings miss the receiver.
 const end=ejectaSample(h,.099).time,hit=fallout(h,end,end-tenth.time)(30.7)
 close(hit.kg,2.98546,.0001,'annular deposition, kg/m²')
 close(hit.joules,62.132,.001,'annular impact energy, J/m²')
 assert.equal(fallout(h,5.5,1/30)(30.7),null)
 assert.equal(fallout(h,5.8,1/30)(30.7),null)
 assert.ok(fallout(h,h.fallTime,1/30)(h.reach).kg>0)
 assert.equal(fallout(h,h.fallTime,1/30)(h.reach+.1),null)
 assert.equal(fallout(h,h.fallTime+.1,1/30)(h.reach),null)
}
{
 const {scoopRate,storedEnergy,packPower,roverSupply,rimAtSlip,sieveWork,assemblyWork,armTime,driveRates,realism,dock}=
  await import('../src/realism.mjs')
 const live={realism:realism('realistic')},intro={realism:realism()}
 // 3 m / .03 m/s = 100 s. With 100 N of resistance, 100 N, 50 N
 // and 0 N of holding force permit 5, 2.5 and 0 kg in that cycle.
 close(scoopRate(100,100,500,1.624),.05,1e-12,'full bite, kg/s')
 close(scoopRate(50,100,500,1.624),.025,1e-12,'half traction, kg/s')
 close(scoopRate(0,100,500,1.624),0,0,'no purchase')
 // 0.8 × 2 W / (100 + 5×1.624) N = .014799 m/s. 5 × .014799 / 3.
 close(scoopRate(100,100,2,1.624),.024664,.000002,'power-limited wrist, kg/s')
 // For rim speeds below .15, add .15 × slip to ground speed.
 // At .15 and above divide ground speed by 1 − slip.
 close(rimAtSlip(.03,.2),.06,1e-12,'slow blade, 20% slip')
 close(rimAtSlip(.09,.4),.15,1e-12,'slip crossover')
 close(rimAtSlip(.135,.25),.18,1e-12,'cruising at 25% slip')
 // 1.2 kWh − 160 W × 4,000 s / 3.6 MJ. 500 W × .9 × 720 s = 90 Wh.
 close(storedEnergy(1.2,-.16,4000),1.02222222,1e-8,'40 strokes on one pack')
 close(storedEnergy(.8,.45,720),.89,1e-12,'twelve minutes of charging')
 close(storedEnergy(.02,-.56,180),0,0,'28 Wh requested from 20 Wh')
 close(storedEnergy(1.1,.45,3600),1.2,0,'full pack')
 // A 500 W converter at 90% supplies 450 W or 225 W at half allocation.
 // A 160 W tool uses .16 kW. A parked pack away from dock sleeps.
 close(packPower({...dock,kwh:.8},1),.45,1e-12,'charger at full allocation')
 close(packPower({...dock,kwh:.8},.5),.225,1e-12,'charger at half allocation')
 close(packPower({x:0,y:0,dig:1,watts:160},1),-.16,1e-12,'active tool')
 close(packPower({x:0,y:0,watts:60},1),0,0,'parked vehicle')
 // 60 W / 30 = 2 J per tick. 0 J, 1 J and 2 J supply 0%, 50%, 100%.
 for(const j of [0,1,2])close(roverSupply(live,{x:0,y:0,kwh:j/3.6e6,watts:60},{enabled:true}),
  j/2,1e-12,j+' J left on the vehicle')
 // One fifth of the feed needs a second 30 kJ/kg pass. 36 kJ/kg at
 // 1.5 kW for 200 kg, 100 kg and at 2.5 kW for 200 kg.
 close(sieveWork(live)*200/1500,4800,0,'one hopper')
 close(sieveWork(live)*100/1500,2400,0,'half hopper')
 close(sieveWork(live)*200/2500,2880,0,'one additional mill')
 // Kit is 60 × .8 MJ. Add 1.2 × 3.6 / .9 = 4.8 MJ for a charged pack.
 close(assemblyWork(intro,60),48e6,0,'kit without pack charge')
 close(assemblyWork(live,60),52.8e6,1e-6,'kit and pack')
 close(assemblyWork(live,60)/3500,15085.714286,1e-6,'assembly seconds with charging')
 // 2.4 m at .03 m/s. A 0.9 m retraction adds 30 s. Turning a .6 m
 // radius chassis with wheels at .18 m/s gives .3 rad/s.
 close(armTime(live)*4,80,0,'grip stroke, s')
 close(armTime(live)*5.5,110,0,'lock and release, s')
 close(driveRates(live).yaw,.3,1e-12,'collector yaw rate')
}
{
 const {roundTrip,reusePlan,serviceMeter,tileCentre,padSlope,payOut}=await import('../src/services.mjs')
 // On the same flat patch two 3-4-5 triangles in metres followed by a
 // 5-12-13 cm triangle scaled by 5. Reserve 3 m for the ends.
 const line=[{x:-3,y:0}],trail={port:{line,work:{}}}
 for(const [x,y,length] of [[-2.7,.4,.5],[-2.4,0,1],[-2.15,.6,1.65]]){
  payOut(trail,{x,y,service:'connect',goal:{}})
  close(line.at(-1).length,length,1e-10,'measured cable payout, m')
 }
 // The 1.6 m landing checks start inside the analytic flat patch at
 // (-3,0). Put 16, 32 and 48 cm under the centre node only.
 for(const [dz,grade] of [[.16,.1],[.32,.2],[.48,.3]]){
  const w={port:{x:-3,y:0},terrain:{dz:{'-30':dz}}}
  close(padSlope(w),grade,1e-10,'apron slope over '+dz+' m elevation change')
 }
 // Choose delta-v = 300g0 ln(1, 1.5, 2), dry mass 100 kg, 40 kg cargo
 // coming back and a 3:1 mixture. Burn 0, 1/2 or 1 times the final mass.
 for(const [ln,up,down,oxygen,methane] of [
  [0,0,0,0,0],[.405465108108,50,70,37.5,12.5],[.69314718056,100,140,75,25]
 ]){
  const trip=roundTrip(40,100,ln*300*9.80665,300,3)
  for(const [key,kg] of Object.entries({up,down,oxygen,methane}))
   close(trip[key],kg,1e-8,'reusable vehicle '+key+' kg for '+up+' kg ascent burn')
 }
 // M=368.84658, exp(1900/3530.394)-1=.71289266. At TLI compare
 // (M+C)*2.34601205 with (100+C+descent)*1.32401933. Savings are
 // 35 Cr * saved/TLI. E.g. 35*(1099.9197-707.3405)/1544.2329.
 for(const [payload,down,all,tug,saved] of [
  [0,262.94802,865.31853,480.55020,8.72076],
  [100,334.23729,1099.91974,707.34050,8.89780],
  [289,468.97400,1543.31601,1135.97417,9.23239]
 ]){
  const q=reusePlan(payload,referenceEconomy)
  close(q.down,down,.00001,'descent fuel at '+payload+' kg payload')
  close(q.newTli,all,.00001,'all-Earth TLI mass')
  close(q.tugTli,tug,.00001,'tug TLI mass')
  close(q.discount,saved,.00001,'variable launch price avoided')
 }
 // At 1 kW and 2 Mbit/s, 24 h gives 24 kWh and 2*86400/8000 =
 // 21.6 GB. Bill .72 + .54 + 1 Cr. 12 h in darkness requires 6 kWh
 // of heat too. With no heat, 6 h only earns .03*6=.18 Cr.
 for(const [hours,heat,night,gb,days,earned] of [
  [24,0,false,21.6,1,2.26],[12,.5,true,10.8,.5,1.13],[6,0,true,0,0,.18]
 ]){
  const q=serviceMeter(hours*3600,1,heat,2,night,referenceEconomy.service)
  for(const [key,value] of Object.entries({kwh:hours,heat:hours*heat,gb,days,earned}))
   close(q[key],value,1e-10,'service meter '+key+' over '+hours+' h')
 }
 // 3 by 3 apron, 1.2 m pitch, centre (2,3). Reverse the middle row.
 for(const [i,x,y] of [[0,.8,1.8],[3,3.2,3],[8,3.2,4.2]]){
  const p=tileCentre({x:2,y:3},i)
  close(p.x,x,1e-12,'apron tile '+i+' east')
  close(p.y,y,1e-12,'apron tile '+i+' north')
 }
}
{
 const {chassis,roverContact}=await import('../src/sim.mjs')
 // Axle span 0.836 m plus tyre diameter 0.32 m.
 close(chassis,1.156,1e-12,'wheel envelope')
 const rover={x:2,y:0},w={rovers:[rover,{x:0,y:0}]}
 // 3:4:5 triangles scaled by 0.25 and 0.2 give 1.25 m and 1 m.
 close(+roverContact(w,rover,.75,1),0,0,'1.25 m clears the parked rover')
 close(+roverContact(w,rover,.6,.8),1,0,'1 m enters the parked rover')
 rover.x=1
 close(+roverContact(w,rover,.66,.88),0,0,'separation increasing from 1 m to 1.1 m')
}
console.log(n+' physics checks complete')
