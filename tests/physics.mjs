// Hand-calculated reference values for the world layer. Each expected number is derived in the comment.
import assert from 'node:assert/strict'
// Initialise the simulation dependency graph in the same order as run.mjs
// when this collection is invoked directly.
import '../src/sim.mjs'
import * as P from '../src/physics.mjs'
import './driver-physics.mjs'
import './driver31-physics.mjs'
import './terrain43-physics.mjs'
import {driverShot as sizeShot,bucketMass} from '../src/driver-physics.mjs'
import {driverRate as launchRate} from '../src/driver.mjs'
import {loadingSeconds} from '../src/driver-load.mjs'
import {dock as feeder} from '../src/realism.mjs'
import './lines31-physics.mjs'
import './terrain31-physics.mjs'
import './compute30-physics.mjs'
import './safety30-physics.mjs'
import './surface34-physics.mjs'
import './cinema34-physics.mjs'
import {cameraTime,screenTime,playbackTime,filmLength} from '../src/flight-edit.mjs'
import {vorbisSeconds} from '../tools/voice-length.mjs'
import {mixer} from '../src/sound.mjs'
import {digging,ductility,plateKg,rejection,roofStress,capacity,rockK,seamRate,vessel,weldLimit,shellParts,proofRatio} from '../src/deep.mjs'
import {deployTools,siteInterval} from '../src/site-work.mjs'
import {roomHeat as undergroundHeat} from '../src/habitat-physics.mjs'
import {spaceDoseRate as skyDose} from '../src/reactor.mjs'
{
 const eq=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,a+' != '+b)
 // 20 m² × 7800 kg/m³ × thickness. pr and pr/t for r=.96 m.
 for(const [mm,kpa,kg,hoop,stress] of [[1,34.45,156,33.072,33.072],[1.5,70,234,67.2,44.8],[2,101.325,312,97.272,48.636]]){
  eq(plateKg(20,mm),kg)
  const v=vessel({kind:'pod',mm,shell:'iron'},kpa,293)
  eq(v.hoop,hoop);eq(v.stress,stress)
 }
 // Lower shelf, midpoint, upper shelf. 0.8 weld efficiency × remaining area.
 for(const [K,d,f,limit] of [[180,0,.25,24],[230,.1,.625,54],[293,.25,1,72]]){
  eq(ductility(K),f);eq(weldLimit(120,d,K,7.5),limit)
 }
 eq(ductility(230,10),.5)
 // 24 m seam on a room, 18 m otherwise. 180 kJ per mm per metre.
 // Test at 125% of the nominal dry pressure.
 for(const [kind,mm,kpa,MJ,proof] of [['pod',1,34.45,4.32,43.0625],['tunnel',1.5,70,4.86,87.5],['lock',2,101.325,6.48,126.65625]]){
  const j={}
  deployTools({},j,{kind,shell:'iron',mm})
  eq(j.weldJ/1e6,MJ);eq(proofRatio*kpa,proof)
 }
 // 0.06 m × 2200 kg/m³ × (20 or 15) m², plus 12 kg base
 // and a 24 kg collar or 120 kg enclosing support.
 for(const [kind,method,support,total] of [['pod','cut',false,2772],['tunnel','adit',false,2016],['lock','adit',true,2112]]){
  const parts={feed:12}
  shellParts({shell:'glass',mm:60,kind,method,support},parts)
  eq(parts.feed,total)
 }
 // 4000 J/kg at 4 kW gives 1 kg/s. Half wear loses 20% of
 // the feed, full wear loses 40%. Last case has half the power.
 for(const [wear,fraction,rate] of [[0,1,1],[.5,1,.8],[1,.5,.3]]){
  const j={town:true,phase:'excavate',wear,excavated:0,sent:0,builderKg:60,dig:{kg:1000,back:0,Jkg:4000}}
  const s={rates:{loads:[{id:'site30',kw:4,fraction}]}}
  siteInterval({lineWork:j,lines:[]},s,()=>{})
  eq(s.site.rate,rate)
 }
 eq(seamRate('iron')*86400,.0005);eq(seamRate('glass')*86400,.001)
 eq(seamRate('iron',.28)*86400,.0125)
 // 145+100×exp(0,−1,−5). 13 µGy/h halves every .5 m, storm every .125 m.
 for(const [z,T] of [[0,245],[.06,181.7879441171],[.3,145.6737946999]])eq(rockK(245,z,145),T)
 for(const [z,base,storm] of [[0,13,30000],[.5,6.5,1875],[2,.8125,.457763671875]]){
  eq(1e6*skyDose(false,1500*z),base);eq(1e6*skyDose(true,1500*z),base+storm)
 }
 // 4×2.8×1500=16800 kg displaced. Add 6000 kg/m of fill, or
 // 135 kg/m for a riser, 1500 kg/m for a shaft. Lift costs 3.248 J/kg/m.
 for(const [method,z,shaft,hard,kg,back,Jkg,kWh,wear] of [
  ['cut',1,false,1,22800,6000,4007.7952,25.3827029333,.456],
  ['cut',2,false,1,28800,12000,4011.0432,32.0883456,.576],
  ['adit',2,false,1,17070,0,12011.0432,56.9523631733,.3414],
  ['adit',3,true,1.5,21300,0,18014.2912,106.5845562667,.639]]){
  const q=digging(method,z,hard,shaft)
  eq(q.kg,kg);eq(q.spoil,kg-back);eq(q.back,back);eq(q.Jkg,Jkg);eq(q.energy,kWh)
  eq(q.wear,wear);eq(q.seconds/900,kWh)
 }
 // 1.5 × rho × g × z / 1000. Fractured, half-jointed and shored rock.
 eq(roofStress(1),3.654);eq(roofStress(2),7.308);eq(roofStress(4),14.616)
 eq(capacity(14,1,false),2.4);eq(capacity(15,.5,false),8.6);eq(capacity(16,0,true),30.8)
 // The riser caps heat flow at 20 ΔT /(1+z/5). No sky sink below 245 K.
 eq(rejection(240,90,1,1.8),0);eq(rejection(260,90,1,1.8),250);eq(rejection(280,90,5,1.8),350)
 // One minute in a 90 kJ/K cabin. U=0.55 W/K, 115 W pumps/fans,
 // +2×(95+60) W occupants, and a third case with net forced rejection.
 for(const [K,T,P,expected] of [[280,145,115,280.0271616867],[290,145,425,290.2301244746],[300,100,-500,299.5934078798]])
  eq(undergroundHeat(K,T,P,60,90000,.55),expected)
 console.log('PASS iron pressure, weld and transition, cover dose and temperature, roof, spoil, wear, energy and heat')
}
import './port29-physics.mjs'
import './radio-physics.mjs'
import './line-grid-physics.mjs'
import './road26-physics.mjs'
import './pipe26-physics.mjs'
import './logistics-physics.mjs'
import './terrain19-physics.mjs'
import './mobility19-physics.mjs'
import './plant19-physics.mjs'
import './metal-physics.mjs'
import './metal-view-physics.mjs'
import './glass-physics.mjs'
import './solar22-physics.mjs'
import './view22-physics.mjs'
import './drives-physics.mjs'
import './steel-physics.mjs'
import './elements-physics.mjs'
import './experiments-physics.mjs'
import './switchboard-physics.mjs'
import './machine-view-physics.mjs'
import './actuation-physics.mjs'
import './predict-physics.mjs'
import './remote-view-physics.mjs'
import {propagation,frameTicks} from '../src/remote-clock.mjs'
import {quantize,terrainDepth} from '../src/remote-sensor.mjs'
import './reliability-physics.mjs'
import {cratering,ejectaSample,fallout} from '../src/impact.mjs'
import {PLANT} from '../src/power.mjs'
import {origin,spareMass} from '../src/contracts.mjs'
import {economy} from '../src/economy.mjs'
const referenceEconomy=economy({preset:'standard'})
import {PRELUDE,flightFrame} from '../src/opening.mjs'
import {HATCH_AREA,hatchView,hatchBeam,noseDepth} from '../src/hatch.mjs'
import {coverage,envelope,plumeSeconds,supplyReach} from '../src/deposition.mjs'
import {mirrorBeam,sunFactor,thermalSight,trackingLight} from '../src/solar.mjs'
import {iceGrade,ground,STRIDE} from '../src/terrain.mjs'
let n=0
const close=(got,want,tol,title)=>{assert.ok(Math.abs(got-want)<=tol,title+': got '+got+', want '+want+' ± '+tol);console.log('PASS '+(++n)+'  '+title+'  ('+(+got.toPrecision(5))+')')}
const deg=Math.PI/180
// Divide 363300, 384400, 405500 km by 299792.458 km/s. Arrival is
// rounded up once per receiver (37,39,41). The ideal 2d spans 73,77,82 ticks.
for(const [path,seconds,one,both] of [['near',1.211838358,37,73],['moon',1.282220382,39,77],['far',1.352602406,41,82]]){
 const d=propagation({delay:true,path,processing:0,relay:0})
 close(d,seconds,1e-9,'one way '+path)
 assert.equal(Math.ceil(d*30),one)
 assert.equal(Math.ceil(2*d*30),both)
}
// From a surface observation at 12 s, add 60 min/s × minutes plus
// station and relay processing per leg. Round trip = 2 × (180,603,1325).
for(const [minutes,processing,relay,arrival] of [[3,0,0,372],[10,2,1,1218],[22,3,2,2662]])
 assert.equal(12+2*propagation({path:'mars',delay:true,minutes,processing,relay},true),arrival)
// At 2.564 s the 0.18 m/s rim and 0.03 m/s wrist travel .46152 and
// .07692 m. Free fall = .812 t² at one and two legs.
close(.18*2.564,.46152,1e-6,'wheel arc')
close(.03*2.564,.07692,1e-6,'arm stroke')
close(P.MOON.g*1.282**2/2,1.3346,.0001,'one leg fall')
close(P.MOON.g*2.564**2/2,5.338,.001,'round trip fall')
// 640×360×4 bits at 30 ticks/s needs 27.648 / Mbps ticks per frame,
// ceil(2.7648, 6.912, 13.824). A 16-frame recorder on a 180, 600,
// 1320 s path imposes ceil(337.5,1125,2475) ticks between launches.
assert.deepEqual([10,4,2].map(m=>frameTicks(m,1.282)),[3,7,14])
assert.deepEqual([180,600,1320].map(d=>frameTicks(10,d)),[338,1125,2475])
// Value .0044 m is 2.2 counts at 2 mm per count. Dither −.9, 0, +.9
// gives 1.3, 2.2, 3.1 counts → 2, 4, 6 mm.
assert.deepEqual([-.9,0,.9].map(d=>quantize(.0044,.002,d)),[.002,.004,.006])
// Directly over the level pad z=0. Vertical ranges .5 and 1, slant
// range 1.2 / .8=1.5 m. The binary refinement must bracket to 2 mm.
for(const [height,dx,dz,range] of [[.5,0,-1,.5],[1,0,-1,1],[1.2,.6,-.8,1.5]])
 close(terrainDepth({},[-2,0,height],[dx,0,dz]),range,.002,'camera range')
import {flightRisk} from '../src/incidents.mjs'
// P(loss) = p + (1-p) q, both conditional rates scaled by 10/(10+min(n,10)).
// Small n=0: .02 + .98 × .07 = .0886. Medium n=5: .01 + .99 / 30 = .043.
// Large n=20: cap at .5, then .005 + .995 × .02 = .0249.
for(const [tier,landed,a,b,total] of [['small',0,.02,.07,.0886],['medium',5,.01,1/30,.043],['large',20,.005,.02,.0249]]){
 const r=flightRisk(tier,landed)
 for(const [key,value] of Object.entries({launch:a,landing:b,loss:total}))close(r[key],value,1e-14,tier+' '+key)
}
import {mapProjection,mapDeckPoint} from '../src/map-view.mjs'
assert.equal(mapDeckPoint(()=>[1,1],5,2,0),null)
// Plan view with a tilted deck. Screen deltas per metre are (4, 3)
// east, (2, -4) north and (0, -5) up. From (100, 80), positions
// (1,0,1), (0,-2,2), (3,1,0) give offsets (4,-2), (-4,-2), (14,5).
for(const [x,y,z,u,v] of [[1,0,1,104,78],[0,-2,2,96,78],[3,1,0,114,85]]){
 const p=mapDeckPoint((e,n,h)=>[100+4*e+2*n,80+3*e-4*n-5*h],u,v,z)
 close(p.x,x,1e-12,'plan view: frame easting')
 close(p.y,y,1e-12,'plan view: frame northing')
}
import {reduceScale} from '../src/graphics.mjs'
import {axis} from '../src/ground-grid.mjs'
// 10 cm × 130 nodes, then d/2 + (d/31)² m. At d = 0, 31 and 62,
// add 0, 15.5 + 1 and 31 + 4 m to the 13 m local extent.
for(const [i,r] of [[130,13],[161,29.5],[-192,-48]])
 close(axis(i),r,1e-12,'signed work-zone coordinate')
// Local displacement (+3,+2) m × 10 pixels/m. At yaw 0°, 90°, 180°
// the screen offsets are (+30,-20), (+20,+30), (-30,+20).
for(const [yaw,x,y] of [[0,130,60],[90,120,110],[180,70,100]]){
 const m=mapProjection({x:2,y:-3},yaw*deg,10,100,80)
 const [u,v]=m.project({x:5,y:-1})
 close(u,x,1e-10,'map easting projected to screen')
 close(v,y,1e-10,'map northing projected to screen')
 close(m.point(x,y).x,5,1e-10,'map reverse projection')
}
// 60 fps with 15% tolerance gives 19.167 ms, 30 fps gives 38.333 ms.
close(reduceScale(85,20,60),80,0,'miss at 60 fps costs 5 points')
close(reduceScale(85,20,30),85,0,'same latency meets 30 fps')
close(reduceScale(52,40,30),50,0,'resolution floor')
{
 // Only a render pose. Linear interpolation on two adjacent 30 Hz samples.
 const {motionBetween}=await import('../src/sim-batch.mjs')
 const a={t:1,terrain:{rev:0},rovers:[{x:-1,a:0,wheel:1}],jobs:[{s:2}]}
 const b={t:31/30,terrain:{rev:0},rovers:[{x:-.96,a:.04,wheel:1.2}],jobs:[{s:2.02}]}
 // 1/4 through the signed 4 cm step gives -1 + .04/4 = -.99 m.
 close(motionBetween(a,b,.25).rovers[0].x,-.99,1e-14,'quarter-tick render pose')
 // At half time the unwrapped wheel phase is 1 + .2/2 = 1.1 rad.
 close(motionBetween(a,b,.5).rovers[0].wheel,1.1,1e-14,'half-tick wheel phase')
 // Three quarters of a 2 cm rail step give 2 + .02 × 3/4 = 2.015 m.
 close(motionBetween(a,b,.75).jobs[0].s,2.015,1e-14,'three-quarter-tick carriage pose')
}
import {penumbra,shadowLength,rimBounce,contactField,basinShadows} from '../src/shadows.mjs'
import {DataUtils} from 'three'
{
 const basin=basinShadows(),sh={fragmentShader:'#include <shadowmap_pars_fragment>',uniforms:{}}
 basin.bind(sh)
 const world={terrain:{rev:0,dz:{}},sun:{x:1,y:0,z:0}}
 basin.update(world,{x:24,y:-11},true)
 // Radii 0, 5 and 10 m span 0, 10 and 20 half-metre texels.
 // Subtract 1.32525, .77805 and 0 from the measured profile (below).
 const h=sh.uniforms.uBasin.value.image.data
 for(const [i,z] of [[0,-1.523631],[10,-1.084868],[20,-.438423]])
  close(DataUtils.fromHalfFloat(h[100*201+100+i]),z,.002,'basin half-float height at '+i/2+' m')
 // At 5 m south, DEM = −.5 × .255371 × .921322 = −.117639.
 // −.1 m, +.3 m and −.2 m change exactly these half-metre samples.
 world.terrain.dz[240-110*STRIDE]=-.1
 world.terrain.dz[240-160*STRIDE]=.3
 world.terrain.dz[340-110*STRIDE]=-.2
 world.terrain.rev++
 basin.update(world,{x:24,y:-11},true)
 for(const [i,j,z] of [[100,100,-1.623631],[100,90,-.595689],[120,100,-.638423]])
  close(DataUtils.fromHalfFloat(h[j*201+i]),z,.002,'incremental basin height at '+i+','+j)
}
// The eight rim samples share the same prescribed beam. At z=.025,
// .04 × .12 × .025 = .00012, falling linearly to zero over 9.9 m.
for(const [x,expected] of [[24,.00012],[28.95,.00006],[33.9,0]])
 close(rimBounce({sun:{z:.025,vis:1}},{x,y:-11}),expected,1e-12,'cold trap secondary light')
// Reactor pad radius .12 m, occlusion .8(1−(rho/.24)²)².
// Place its first pad on a receiver texel. Five pixels = .15625 m.
{
 const field=contactField(),shader={uniforms:{},fragmentShader:''}
 field.bind(shader)
 const p=.5/32+.46
 field.update({fission:{modules:1,x:p,y:p},cells:[]},{x:0,y:0},[],true)
 const map=shader.uniforms.uFeet.value.image.data
 // 255×.8 = 204, 204×(1−(.15625/.24)²)² = 67.8, beyond .24 m = 0.
 for(const [offset,shade] of [[0,204],[5,68],[8,0]])
  close(map[256*512+256+offset],shade,0,'pad occlusion at pixel '+offset)
}
// At 2°, tan = .03492077. A 2 m panel casts a 57.27 m shadow.
close(shadowLength(2,2*deg),57.2725,.0001,'polar shadow length')
// Disc diameter = 2 tan(.2666°) = .00930626 m per metre.
close(penumbra(0),0,0,'hard edge at contact')
close(penumbra(10),.093063,.00001,'disc at 10 m')
close(penumbra(500),4.6531,.0002,'disc at remote station')
import {lunarDisk} from '../src/regolith.mjs'
// At opposition 2i/(i+e) = 1, no hidden slopes and surge = 1+.70.
close(lunarDisk(1,1,1),1.7,1e-12,'full Moon centre')
close(lunarDisk(.01,.01,1),1.7,1e-12,'full Moon near limb')
// Phase 90°, tan(45°)=1, sin(45°)=√2/2. 2×.2/.8=.5.
close(lunarDisk(.2,.6,0),.5*(1+.7*3/53)/(1+.28*1.2/Math.sqrt(2)),1e-12,'rough oblique regolith')
close(lunarDisk(0,.6,0),0,0,'no direct light on unlit grains')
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
 // At the Moon's sphere, r ≈ 337,000 km and e ≈ .974. E ≈ 1.907.
 // sqrt(255000³/398600) (E - e sin E) ≈ 201 ks. Hyperbolic leg
 // about 66,000 km / 1.22 km/s ≈ 54 ks. Include the coast and landing.
 close(f.patch.t-f.end.t,201000,1800,'elliptic transfer time')
 close(f.loi-f.patch.t,54000,1800,'hyperbolic approach time')
 close(f.touchdown,PLANT.flight,1/30,'launch through touchdown rounds to a supply tick')
 // The two conics must meet in both position and velocity (moving Moon).
 const step=.01,t=f.patch.t,a=at(t-step),b=at(t),c=at(t+step)
 for(let i=0;i<3;i++)close((a.earth[i]+c.earth[i]-2*b.earth[i])/step,0,.02,'continuous at sphere crossing')
 // Polar plane: h perpendicular to lunar Z. The reference geometry
 // requires about 24.27° of lunar orbit inclination (cos ≈ .91165).
 const {pole,lunarAxis}=at(f.orbit)
 close(pole.reduce((n,x,i)=>n+x*lunarAxis[i],0),0,1e-12,'polar orbital plane')
 close(lunarAxis[2],.91165,.00001,'inclination of lunar orbit to launch plane')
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
 // The stereographic radius hypot(19520,8660)=21355 m gives a
 // colatitude 2 atan(21355/3474800)=.704226°. atan2(−19520,−8660)
 // gives −113.92435°. Southbound approach is 2π+89.295774°.
 close(last.theta,2*Math.PI+89.2957738463*deg,1e-8,'southbound polar approach')
 close(last.latitude/deg,-89.2957738463,1e-8,'landing latitude')
 close(last.longitude,-113.92434991*deg,1e-8,'landing longitude')
 close(f.moonAngle(f.handoff),.161,.001,'Moon rotation to handoff')
 close(last.downrange,0,1e-7,'arrive above the polar site')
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
 // 6.8 s take plus .7 s of room spans 3.5 camera seconds.
 // Original cut: ignition 3.5, injection 38.5 and first contact 76+3.85.
 // 6.25 s of screen time covers the last 5 of deployment.
 for(const [clock,position,rate] of [[3.75,1.75,7/15],[7.5,3.5,1],[42.5,38.5,1],
  [83.85,79.85,1],[87.125,82.5,.8],[90.25,85,0]]){
  close(cameraTime(clock).position,position,1e-9,'flight edit at '+clock)
  close(cameraTime(clock).rate,rate,1e-9,'camera clock slope')
  close(screenTime(position),clock,1e-9,'inverse camera clock')
 }
 // Repeat clips last 5, 4 and 10.25 s. All use the original trajectory.
 for(const [t,clock] of [[0,7.5],[2,9.5],[5,55],[7,57],[9,80],[19.25,90.25]]){
  close(playbackTime(t,true),clock,1e-9,'short edit')
 }
 close(filmLength(true),19.25,1e-9,'total screen time on repeat')
 // Header and final granule position only. These reference calculations
 // still exercise the reader when one of the optional recordings is absent.
 // 299880 / 44100 = 6.8, 130536 / 44100 = 2.96, 18067200 / 192000 = 94.1.
 for(const [n,hz,seconds] of [[299880,44100,6.8],[130536,44100,2.96],[18067200,192000,94.1]]){
  const meta=Buffer.alloc(96)
  meta.write('vorbis',29);meta.writeUInt32LE(hz,40)
  meta.write('OggS',64);meta.writeBigInt64LE(BigInt(n),70)
  close(vorbisSeconds(meta),seconds,1e-9,'seconds of recorded sound')
  assert.equal(vorbisSeconds(meta.subarray(0,76)),undefined)
 }
 // Linear volume controls. At 25%, 45%, 100%, a factor .48 gives
 // .12, .216, .48. The hull vibration factor .58 gives .145, .261, .58.
 const prior=globalThis.Audio,levels={}
 globalThis.Audio=class {
  constructor(name){levels[name]=this}
  play(){return Promise.resolve()}
  pause(){}
 }
 try{
  for(const [v,bgm,hull] of [[.25,.12,.145],[.45,.216,.261],[1,.48,.58]]){
   const m=mixer({voice:1,music:v,effects:v},{flight:'score',voice:'voice',engine:'hull'})
   m.start();m.update('flight',null,false,false,{thrust:true});m.say('voice')
   close(levels.score.volume,bgm,1e-9,'score under radio')
   close(levels.hull.volume,hull,1e-9,'engine vibration')
   m.stop()
  }
 }finally{if(prior)globalThis.Audio=prior;else delete globalThis.Audio}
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
 // 259155 s to capture + 112 s burn + 2410 s parking arc + 2 s
 // departure + π sqrt(1794.9³/4902.8) ≈ 3412 s coast + 336+4 s.
 close(f.touchdown,265431,2,'reference polar trajectory through touchdown')
 for(const vehicle of Object.values(P.SUPPLY)){
  const k=vehicle.booster/446500
  // 18820.763 k - 7000 k - payload = 1970.763 k stays on the upper stage.
  // The third decimal matters for the giant class, where k is 8.96.
  close(f.end.m*k-7000*k-vehicle.tli,1970.763*k,.004,'upper stage propellant reserve, kg')
  // For the same acceleration curve, thrust scales with instantaneous
  // mass. The ratio to the 4200 kg flight is constant after trim.
  const ratio=vehicle.landed/4200
  assert.ok(Math.max(f.captureBurn.peak,f.doi.peak)*ratio<=P.ROCKET.main.thrust*k)
  assert.ok(Math.max(f.descent.peak,f.vertical.peak)*ratio<=P.ROCKET.belly.thrust*k)
  assert.ok(vehicle.flight>=f.touchdown&&vehicle.flight<f.touchdown+1/30)
  assert.equal(vehicle.flight,Math.ceil(f.touchdown*30)/30)
  assert.ok(Math.abs(vehicle.prop+vehicle.dry+vehicle.cargo-vehicle.tli)<1e-9)
  assert.ok(Math.abs(vehicle.volume-1.5*vehicle.scale**3)<1e-12)
 }
 // h = 8.6 × (1/2)² = 2.15 m halfway through the vertical leg.
 close(P.supplyHeight(1.925),2.15,1e-10,'supply height at half terminal time')
 close(P.supplyHeight(0),0,0,'supply legs reach the ground at contact')
 close(P.supplyHeight(7),P.flightState(f,f.touchdown-7).altitude,1e-8,'supply approach follows the braking arc')
}
// At −89.295774° in southern summer, declination −1.54°: the meridian
// altitudes are 1.54°±.704226°. At quadrature z=sin(89.295774°)sin(1.54°).
let s=P.sky(0)
close(P.sky(0,0).el/deg,2.2442261537,1e-9,'upper culmination')
close(P.sky(0,Math.PI).el/deg,.8357738463,1e-9,'lower culmination')
close(P.sky(0,Math.PI/2).el/deg,1.53988,.00001,'western quadrature')
// H=−30°, x=.5 cos(1.54°)=.49982, h≈1.54+.704226 cos 30°=2.1499°.
close(s.el/deg,2.14985,.0001,'low Sun at landing')
close(s.x,.49982,.00001,'Sun east of the meridian')
close(P.sky(P.MOON.synodic).H-s.H,2*Math.PI,1e-9,'azimuth cycle with changing declination')
for(const [part,expected] of [[.25,0],[.5,1.54],[1,-1.54]])
 close(P.sky(part*P.MOON.year).declination/deg,expected,1e-9,'seasonal declination from cosine')
// Libration in latitude 6.68 cos(2πt/27.212d), plus .704226 cos(lon)
// degrees, minus lunar parallax 1737/384400 ≈ .259°. The changing
// longitude term is −.286°, −.371°, −.289° at these three dates.
for(const [part,expected] of [[0,6.14],[.25,-.63],[.5,-7.23]])
 close(P.sky(part*27.212*86400).earthEl/deg,expected,.02,'libration and terrestrial parallax')
// At landing cos(phase angle) ≈ −.108095, α≈1.6791. Lambert integral
// (sin α + (π−α)cos α)/π ≈ .266124.
close(s.earth,.266124,.0003,'Earth phase from local vectors')
// Circular partial-disc mask: centre on the horizon passes half the
// beam, either limb exactly touches at ±0.2666°.
for(const f of [0,.5,1])close(P.discFraction((2*f-1)*P.SUN_RADIUS,0),f,1e-15,'solar limb on terrain')
// A horizontal ledge 0.15 m ahead of a receiver gives a slope
// h/0.15 less 0.15/(2×1737400) = 4.32e−8 from lunar curvature.
for(const [h,q] of [[.0375,.25],[.075,.5],[.15,1]]){
 const terrain={rev:1,dz:{[STRIDE]:h,[STRIDE*2]:h}}
 close(Math.tan(P.horizon(0,0,0,0,{terrain})),q-4.32e-8,1e-10,'curved terrain horizon tangent')
}
// At x=168,y=−244, 2 W/m² floor alone gives (2/5.387e−8)^.25=78.06 K.
// At a flat pad under a prescribed beam at 0°, 1° and 2°, absorbed
// totals of 2, 22.90 and 43.80 W/m² yield 78.06, 143.61, 168.84 K.
for(const [a,k] of [[0,78.06],[1,143.61],[2,168.84]]){
 const sun={x:Math.cos(a*deg),y:0,z:Math.sin(a*deg),vis:1}
 close(P.groundTemperature(sun,0,0),k,.1,'polar surface at grazing incidence')
 close(P.groundTemperature(P.sky(0,a),168,-244),78.06,.01,'shadowed crater floor')
}
// Seed 0, sin(168/3) cos(−244/4)≈.13461. At x=172.5 the
// radial taper halves (.056 + .026 × −.21014) to .025268.
close(iceGrade(168,-244,0),.05950,.00002,'interior ice fraction')
close(iceGrade(172.5,-244,0),.025268,.00001,'marginal ice fraction')
close(iceGrade(173,-244,0),0,0,'outside conservative ice boundary')
// Three points across the assumed 19.8 m crater. At offset 0 the
// four LOLA heights are [−.5,0,0,0] at pixel (2815,4223), giving
// −.5×.483891×.819940 = −.198381 m. At +5/+10 m the row above
// gives [−1,0,−.5,0], i.e. −.585274×.52423, −.686656×.63849 m.
// Subtract .171 × [7.75,7.75−.5−2.7,0] m for the cut.
close(ground(24,-11),-1.523630768,1e-9,'polar microcrater centre')
close(ground(29,-11),-1.084868,.00001,'microcrater wall')
close(ground(34,-11),-.438423,.00001,'natural grade outside the cut')
{
 // Upright tracker at z=3 m. Six rays run east at y=−1,0,1 and
 // z=2.5,3.5. A frame at x=12, top z=3, blocks one lower ray
 // when centred on y=0, two spanning y=0…1, none out at y=2.
 const c={x:10,y:0,z:1.06,h:1,k:'solar'},beam={x:1,y:0,z:0,vis:1}
 for(const [y,lit] of [[0,5],[.5,4],[2,6]]){
  const world={cells:[c,{x:12,y,z:3,h:1.1}]}
  close(trackingLight(world,c,beam),lit/6,1e-12,'upright tracker projected clear area')
 }
}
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
 const [x,y,z]=P.localDirection(1.3,0,.6741*deg)
 close(mirrorBeam(w,c,{x,y,z,vis:1}).visible,0,0,'open door hides the low western test beam')
 close(mirrorBeam(w,c,P.sky(0,0)).visible,1,0,'northern polar Sun clears the door')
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
 // Transfer angle 89.295774°−.56926 rad ≈ .98925. The positive root of
 // (1/R−cos(d)/r) h² + u sin(d) h − μ(1−cos d)=0 gives
 // h ≈ 3.79304e9 m²/s, h/r=685.73. Lateral correction <.3 m/s.
 close(q.dv,155.77,.02,'aim the separated stage at the polar rim')
 // v∞²=1464.73²+685.73²−2μ/r≈842939 m²/s². a=5816.32 km,
 // e=1.22659, H1=1.03940, H2=.34126. Flight after the burn takes
 // 6335.05 × [1.22659(sinh H1−sinh H2)−(H1−H2)] ≈ 2485.27 s.
 close(q.time,256154.67+2485.27,.1,'hyperbolic arrival time from liftoff')
 // h/R=2183.17 m/s, downward speed sqrt(v∞²+2μ/R−(h/R)²)=1311.69.
 // Rotation is .057 m/s, nearly orthogonal. The components give
 // hypot(1311.69,2183.17)=2546.92 and atan2=30.998°.
 close(q.speed,2546.92,.02,'surface-relative stage speed')
 close(q.angle/deg,30.998,.01,'impact angle above horizontal')
 // k=150/446.5. 1970.76k − 87000 × .0035 × k^(2/3) ×
 // (256154.67−3571.80)/86400 = 662.07−430.19 = 231.88 kg.
 close(q.available,231.88,.01,'upper reserve after venting')
 // (7000k+231.88) × (1−exp(−155.765/4412.99)) ≈ 89.60 kg.
 close(q.required,89.60,.01,'correction propellant')
 close(q.mass,2351.62+231.88-89.60,.02,'impact retains unspent propellant')
 assert.ok(P.impactOrbit('medium',5000,0).time<q.time)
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
 close(packPower({x:0,y:0,dig:1,watts:160},1),-.16/.95,1e-12,'active tool including discharge losses')
 close(packPower({x:0,y:0,watts:60},1),-.008/.95,1e-12,'parked receiver, heater disconnected')
 // 60 W / 30 = 2 J per tick at the load, 2/.95 J in the battery. 0 J, 1 J and 2 J supply 0%, 50%, 100%.
 for(const j of [0,1,2])close(roverSupply(live,{x:0,y:0,kwh:j/(.95*3.6e6),watts:60,goal:{}},{enabled:true}),
  j/2,1e-12,j+' J left on the vehicle')
 // One fifth of the feed needs a second 30 kJ/kg pass. 36 kJ/kg at
 // 1.5 kW for 200 kg, 100 kg and at 2.5 kW for 200 kg.
 close(sieveWork(live)*200/1500,4800,0,'one hopper')
 close(sieveWork(live)*100/1500,2400,0,'half hopper')
 close(sieveWork(live)*200/2500,2880,0,'one additional mill')
 // Kit is 60 × .8 MJ. Add 1.2 × 3.6 / .9 = 4.8 MJ for a charged pack.
 close(assemblyWork(intro,60),52.8e6,0,'intro includes the initial battery charge too')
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
{
 const {roadSoil,coldLoad}=await import('../src/traverse.mjs')
 // 1400 and 820000 multiplied by 1, 1.5 and 2. A swept strip
 // changes the bearing modulus, never the soil shear angle.
 for(const [f,kc,kphi] of [[0,1400,820000],[.5,2100,1230000],[1,2800,1640000]]){
  close(roadSoil(f).kc,kc,0,'road cohesive modulus')
  close(roadSoil(f).kphi,kphi,0,'road frictional modulus')
  close(roadSoil(f).phi,P.SOIL.phi,0,'same grains')
 }
 // Cabin heat 0.45 W/K below 140 K plus the fraction of a 15 W lamp.
 for(const [t,s,p] of [[180,1,0],[120,.5,16.5],[80,0,42],[40,0,60]])
  close(coldLoad(t,s),p,1e-12,'polar auxiliaries')
 const {cargoSeconds}=await import('../src/timing.mjs')
 // Ramp 9 m south of the intake. A waypoint 6 m east and 4.5 m
 // south makes each leg 7.5 m. Handling is 4 s or 80 + 80 s.
 const ramp={x:-2.7,y:-11.38},via={x:3.3,y:-6.88}
 for(const [slow,stop,total] of [[false,null,16],[false,via,24],[true,null,260],[true,via,326+2/3]]){
  const w={realism:{drive:slow,arm:slow},freightRoute:{via:stop}}
  close(cargoSeconds(w,ramp),total,1e-9,'two-way cargo time with handling')
 }
 const {extraction}=await import('../src/industry.mjs')
 // 5 MJ/kg / 4 kW to melt, then 20 MJ/kg / 4 kW to split, cool and store.
 for(const [kg,heat,gas] of [[.5,625,2500],[1,1250,5000],[9,11250,45000]]){
  const batch={equipment:{tank:1},feedIce:true,oxygen:0,hydrogen:0}
  for(const [water,t] of [[0,heat],[kg,gas]]){
   const q=extraction({...batch,ice:kg-water,water})
   close(q.kg*q.energy/(1000*q.kw),t,1e-9,'ice process time')
  }
 }
}
{
 const {weibullFactor,section,thermalStress,sectionStress,jointStress,archRise,eccentricity,
  spanMoment,archSection,dryBed,spreadLoad,memberLoads}=await import('../src/structure.mjs')
 // F=1-2^(-s^8). For s=1/2,1,sqrt(2), the exponents are 1/256,1,16.
 for(const [p,s] of [[1-2**(-1/256),.5],[.5,1],[65535/65536,Math.SQRT2]])
  close(weibullFactor(p),s,1e-12,'Weibull strength quantile')
 // Rectangles bd and bd²/6. The 0.5 m frame has two 1,250 mm²
 // chords 0.4 m apart. Column stem = 44 kg/m ÷ 2,200 kg/m³.
 for(const [shape,area,Z] of [['lintel',.010,1/6000],['slab',.0162,.0000486],
  ['arch',.012,.00024],['frame',.0025,.00050],['column',.020,.000471404521]])
 {
  const s=section({shape,h:.5},shape==='column')
  close(s.area,area,1e-12,shape+' net m²')
  close(s.Z,Z,1e-12,shape+' section modulus m³')
 }
 // Rise limited by 102 mm of seats and half the rib depth (45, 60,
 // 60 mm), otherwise 70 % of the cell. P e uses 3,000 N in two rods.
 for(const [h,rise] of [[.30,.153],[.40,.238],[1,.70]])
  close(archRise(h),rise,1e-12,'arch rise at '+h+' m')
 for(const [shape,M] of [['lintel',99],['slab',0],['frame',1287]])
  close(3000*eccentricity({shape,h:1}),M,1e-9,shape+' prestress couple, N m')
 // 15 GPa × 8 ppm/K gives 120 kPa/K before restraint. 3 % and 6 %
 // transfer 3,600 Pa/K and 7,200 Pa/K to axial and surface stresses.
 for(const [t,skin,axial,shock] of [[150,150,0,0],[100,80,180000,144000],[200,210,-180000,-72000]]){
  const s=thermalStress(150,t,skin)
  close(s.thermal,axial,1e-8,'restrained thermal stress')
  close(s.shock,shock,1e-8,'thermal gradient')
 }
 // A=.01, Z=.0002. In MPa, 10 kN compresses by 1, 600 N m
 // bends by 3. Next case: 0.5 direct + 1 bending, utilisation
 // 0.5/2+1/4. Last: 24 kN × 1.5 / .01 = 3.6 MPa shear.
 for(const [N,M,V,T,B,t,c,v,u] of [
  [10000,600,2000,0,0,2,4,.3,.5],[-5000,-200,4000,0,0,1.5,.5,.6,.5],
  [0,0,24000,.8e6,.2e6,1,0,3.6,1.2]
 ]){
  const s=sectionStress({area:.01,Z:.0002},N,M,V,T,B)
  close(s.tension,t*1e6,1e-7,'tensile extreme fibre')
  close(s.compression,c*1e6,1e-7,'compressed extreme fibre')
  close(s.shear,v*1e6,1e-7,'peak shear')
  close(s.ratio,u,1e-12,'member utilisation')
  // K=0.8 MPa sqrt(m) and unit geometry factor, π a = (K/σ)².
  close(s.criticalFlaw*Math.PI,.64/(t*t),1e-12,'critical flaw size')
 }
 // Squeeze 2000, 0, 4000 N. Couples M/0.4 = 1500, 3000,
 // (1699-99)/0.4 = 4000 N. Bearing face 60 kN, key shear
 // 3 kN each, halved for slack. Two 10 mm ties yield at 10500π N.
 for(const [N,M,V,loose,tie,pressure,opening,pull,resistance,slip] of [
  [500,600,3300,false,false,2500/60000,500,1/6,6600,.5],
  [0,-1200,6000,true,false,.1,3000,2,3000,2],
  [-500,1699,1800,false,true,.1,2000,2000/(10500*Math.PI),7200,.25]
 ]){
  const j=jointStress(N,M,V,.4,loose,tie,1,.033)
  close(j.bearing,pressure,1e-12,'bearing pressure ratio')
  close(j.opening,opening,1e-8,'tension at opening key')
  close(j.pull,pull,1e-12,'key and rod capacity ratio')
  close(j.resistance,resistance,1e-8,'friction plus dowel shear')
  close(j.slip,slip,1e-12,'dry splice sliding ratio')
 }
 // A 2 m span, 200 N uniformly plus 400 N at midspan.
 // M at .5, 1, 1.5 m = 300x - 50x² - 400 max(x-1,0).
 for(const [x,M] of [[.5,137.5],[1,250],[1.5,137.5]])
  close(spanMoment(x,2,0,300,200,400,1),M,1e-12,'beam moment at '+x)
 // Unit tangent (4/5, ±3/5) and its normal. With V=30 N and a
 // 40 N thrust the force follows the rib exactly on the left.
 for(const [s,v,N,Q] of [[.75,30,50,0],[-.75,30,14,48],[0,20,40,20]]){
  const section=archSection(40,v,s)
  close(section.normal,N,1e-9,'arch compression')
  close(section.shear,Q,1e-9,'arch transverse force')
 }
 const body={point:(x,y,z)=>({x,y,z}),gx:0,gy:0,normal:1}
 const joined=(w,a,b)=>a.links.includes(b.id)||b.links.includes(a.id)
 // A return path via the row behind the 1 m arch closes the thrust.
 const cells=[[0,0],[0,1],[1,1],[2,1],[2,0],[1,0]].map(([x,y],id)=>({
  x,y,id,z:1,h:1,links:id===5?[0,4]:id?[id-1]:[],anchor:0,shape:id===5?'arch':'frame'
 }))
 const c=cells[5]
 // 100 × 120 mm dry bed under 1200 N. At e=0 full pressure
 // 0.1 MPa, at 20 mm 0.2 MPa, at 40 mm a 60 mm triangle gives
 // 0.4 MPa. At 60 mm or with zero compression there is no seat.
 for(const [M,p] of [[0,1e5],[24,2e5],[48,4e5]])
  close(dryBed(1200,M,.12).pressure,p,1e-8,'partial voussoir bearing')
 assert.ok(dryBed(1200,72,.12).open&&dryBed(0,1,.12).open)
 // Of 120 N at x=0,1/4,1/2 the rails carry 0,30,60 N as UDL.
 // Preserve moment: (120 × .25 - 30 × .5) / 90 = 1/6.
 for(const [x,w,a] of [[0,0,0],[.25,30,1/6],[.5,60,.5]]){
  const r=spreadLoad(120,x,1)
  close(r.share,w,1e-12,'distributed rail load')
  close(r.centre,a,1e-12,'point load preserving moment')
  close(r.railMoment,w/8,1e-12,'rail bending')
 }
 // Arch weight = 88×1.624 = 142.912 N. Half of the crown load
 // is spread, so H = (142.912/8+3P/16)/0.7.
 for(const [P,H] of [[0,25.52],[280,100.52],[560,175.52]]){
  const result=memberLoads({cells},body,[{c,x:1,y:0,z:.5,m:88+P/1.624}],[],joined)
  close(result.members.find(b=>b.id===5).thrust,H,1e-9,'arch thrust with '+P+' N at crown')
 }
 // 42 kg lintels. About the first splice, lever arms .5, 1.5, …
 // sum to n²/2. Reactions on a grounded end can reverse that moment.
 for(const [length,M] of [[1,34.104],[2,136.416],[4,545.664]]){
  const row=Array.from({length:length+1},(_,id)=>({id,x:id,y:0,z:1,h:.5,
   shape:'lintel',links:id?[id-1]:[],anchor:id-1}))
  const masses=row.map(c=>({c,x:c.x,y:0,z:.75,m:42}))
  const result=memberLoads({cells:row},body,masses,[],joined)
  close(result.members.find(b=>b.id===1).moment,M,1e-9,'cantilever root at '+length+' m')
 }
 // Between two rigid seats the same load is sagging. At the centre
 // M = −42 × 1.624 × L² / 8. The 9 m span crosses 666 2/3 N m.
 for(const [L,M] of [[2,-34.104],[4,-136.416],[6,-306.936],[8,-545.664],[9,-690.606]]){
  const row=[]
  const add=(x,y,shape,links)=>row.push({id:row.length,x,y,h:.5,z:1,shape,links,axis:'x',anchor:links[0]})
  add(0,0,'frame',[])
  for(let x=0;x<=L+1;x++)add(x,1,'frame',[row.length-1])
  add(L+1,0,'frame',[row.length-1])
  for(let x=1;x<=L;x++)add(x,0,'lintel',x===L?[row.length-1,L+3]:[x===1?0:row.length-1])
  const masses=row.filter(c=>c.shape==='lintel').map(c=>({c,x:c.x,y:0,z:.75,m:42}))
  const span=memberLoads({cells:row},body,masses,[],joined).members.filter(m=>m.shape==='lintel')
  const worst=span.sort((a,b)=>b.ratio-a.ratio)[0]
  close(worst.moment,M,1e-9,'simply supported span of '+L+' m')
  assert.equal(worst.side,'bottom')
  assert.equal(worst.ratio>1,L===9)
 }
}
{
 const {ceramicMass,memberMass,fitting,fitProgress,clearance}=await import('../src/masonry.mjs')
 // Mass budget m0 + λh, plus two rods and shoes (3 kg).
 // 40 + 132×.50 = 106, 20 + 44×1 = 64, 32 + 20×1.50 = 62.
 for(const [shape,h,kg] of [['block',.5,106],['column',1,64],['lintel',1.5,62]]){
  close(ceramicMass(shape,h),kg,1e-9,shape+' ceramic only')
  close(memberMass({shape,h,tie:true}),kg+3,1e-9,shape+' with steel pair')
 }
 // 30×1.624=48.72 N. 50×1.624+0.1 mm×2000 N/mm=281.2 N.
 // 100×1.624+0.4 mm×2000 N/mm=962.4 N. Single-key force:
 // 750×(.1+.3)/(1-.03)=309.27835 N. A 4.6 mm gap exceeds
 // 45×.1=4.5 mm, leaving no squeeze. The ratchet requires
 // 1500×.002/(2π×.05×.25)=38.19719 N per rod.
 const a=fitting(30,1,false),b=fitting(50,2,true,-.0001),c=fitting(100,3,true,-.0004)
 for(const [f,force] of [[a,48.72],[b,281.2],[c,962.4]]){
  close(f.insert,force,1e-8,'wrist insertion load')
  close(f.drive,309.27835051546,1e-8,'self-locking wedge force')
  close(f.tighten,f===a?0:38.197186342,1e-8,'socket force')
 }
 close(fitting(30,1,false,.0046).drive,0,0,'gap exceeds the key taper')
 // 60 mm / 30 mm/s = 2 s. Each face adds two 240 mm tool
 // motions and two 45 mm presses at half speed = 22 s. Four
 // ratchet turns add 4×2π×50/30=41.887902 s per pair.
 for(const [f,t] of [[a,24],[b,87.887902048],[c,109.887902048]])
  close(f.seconds,t,1e-8,'powered seating and tightening')
 // Face one at 1 s, 13 s, 24 s after alignment. q uses 20 s/unit.
 for(const [q,insert,drive] of [[4.05,.5,0],[4.65,1,.5],[5.2,1,1]]){
  const p=fitProgress({phase:'lock',q,fit:a})
  close(p.insert,insert,1e-10,'tenon travel')
  close(p.drive,drive,1e-10,'key driver travel')
 }
 // Uniform error subtraction, millimetres. Seed 554, first three
 // batches have signed sample differences +.315081, −.292157, +.100605.
 // Nominal 2 mm plus three times each difference.
 for(const [i,gap] of [[1,2.945243],[2,1.123529],[3,2.301815]])
  close(clearance(554,i)*1000,gap,.000002,'reproducible ceramic clearance')
}
{
 const {SIDEREAL_MONTH,skyMatrix,equatorial,starFlux,ZERO_FLUX,starTemperature,starRGB}=await import('../src/stars.mjs')
 // 1/(1/2551443 + 1/31557600) s. A quarter turn changes hour angle
 // by 90°, while the Sun advances only 83.27° in the observer's frame.
 close(SIDEREAL_MONTH,2360588.58693,.00001,'lunar sidereal period')
 // Independent spherical reduction. Rotate (cos δ cos α, cos δ sin α,
 // sin δ) by −21.8993° about X. For Sirius, lunar RA=103.78282°,
 // δ=−38.11055°, H=−223.78282°, so ENU is (−.544423,−.575602,
 // +.610152). Az=atan2(E,N), elevation=asin(U).
 // Angular separation is acos(E·Ex+N·Ny+U·Uz) for each unit direction.
 for(const [name,t,ra,dec,az,el,solar,earth] of [
  ['Sirius',0,101.28708333,-16.71611111,223.40539,37.60052,138.35727,101.33404],
  ['Canopus',0,95.98791667,-52.69583333,221.86444,73.81373,103.68590,88.98998],
  ['Acrux A',0,186.64958333,-63.09916667,339.97590,54.55352,66.24648,108.27806],
  ['Alpha Cen A',0,219.89958333,-60.83527778,358.71926,44.62161,50.64351,103.12699],
  ['Sirius after 90°',590147.14673,101.28708333,-16.71611111,134.17683,37.62153,139.82886,39.95969]
 ]){
  const m=skyMatrix(t),d=equatorial(ra*deg,dec*deg),s=P.sky(t)
  const [e,n,u]=[0,3,6].map(i=>d[0]*m[i]+d[1]*m[i+1]+d[2]*m[i+2])
  const separation=([x,y,z])=>Math.acos(e*x+n*y+u*z)/deg
  close((Math.atan2(e,n)/deg+360)%360,az,1e-5,name+' azimuth from north through east')
  close(Math.asin(u)/deg,el,1e-5,name+' altitude')
  close(separation([s.x,s.y,s.z]),solar,1e-5,name+' separation from Sun')
  close(separation(s.earthDir),earth,1e-5,name+' separation from Earth with parallax')
 }
 // Pogson ratio 10^(-0.4 V). For the Sun, 10^(-0.4 × 26.74)
 // gives the irradiance of a zero-magnitude star in solar units.
 for(const [v,f] of [[-1.46,3.83707245],[0,1],[5,.01],[6,.0039810717]])
  close(starFlux(v),f,1e-8,'relative V irradiance at magnitude '+v)
 close(ZERO_FLUX,2.01372425e-11,1e-19,'zero point in solar units')
 // 4600(1/(1.7+x)+1/(.62+x)) K, x = 0, .598, 1.656.
 for(const [bv,t] of [[0,10125.237],[.65,5778.424],[1.8,3391.769]])
  close(starTemperature(bv),t,.001,'B−V '+bv+' colour temperature')
 // Bλ(T)/Bλ(6500) at λ=640,545,445 nm, divided by weighted mean
 // .2126R+.7152G+.0722B. At the reference all three ratios are 1.
 for(const [t,rgb] of [[10125.237,[.834942,1.011791,1.369231]],
  [6500,[1,1,1]],[3391.769,[1.542429,.899947,.393875]]])
  starRGB(t).forEach((v,i)=>close(v,rgb[i],1e-6,t+' K linear '+'RGB'[i]))
}
{
 const {surfaceBrightness,cloudProfile,LMC,SMC}=await import('../src/galaxy.mjs')
 // 1 square arcsecond = (π/648000)² = 2.35044e-11 sr.
 // At μ=21 divide 10^(-.4×47.74) by this angle. Each step loses a factor 2.51189.
 for(const [mu,b] of [[21,3.41075],[22,1.35785],[23,.54057]])
  close(surfaceBrightness(mu),b*1e-9,6e-15,'solar units per sr at V='+mu+' per square arcsecond')
 // 2πab × 3600² in square arcseconds: 187.371, 53.744 and 81.430 million.
 // Add 2.5 log10(area) to V=0.91, 2.70 and 1.00 respectively.
 const round=cloudProfile(0,0,0,1,1,1)
 close(LMC.mu,21.59175,.00001,'large cloud reference surface brightness')
 close(SMC.mu,22.02582,.00001,'small cloud reference surface brightness')
 close(round.mu,20.77696,.00001,'one degree reference cloud')
 // At (0,0) north is +Z and east is +Y. A degree spans π/180 rad.
 close(round.major[2],57.29578,.00001,'north axis at zero position angle')
 close(round.minor[1],57.29578,.00001,'east axis at zero position angle')
 close(cloudProfile(0,0,90,2,1,1).major[1],28.64789,.00001,'two degree east axis after rotation')
}
{
 const {lampRequest,lightingBudget,lampIntensity,cameraRate}=await import('../src/lighting.mjs')
 const {packPower,roverDemand,dock}=await import('../src/realism.mjs')
 // A linked 15 W lamp supplies only the shaded share, 1 − V.
 for(const [vis,watts] of [[0,15],[.25,11.25],[1,0]])
  close(15*lampRequest('linked',true,vis),watts,0,'linked lamp input W')
 // 12 W / 4π for a point light. 4.5 W spread over 2π and π sr
 // for 90° and 60° half angles respectively.
 close(lampIntensity('base'),.954929659,1e-9,'isotropic lamp W/sr')
 close(lampIntensity('head',Math.PI/2),.716197244,1e-9,'forward hemisphere W/sr')
 close(lampIntensity('work',Math.PI/3),1.432394488,1e-9,'60 degree cone W/sr')
 // 40 B + 15 H + 15 W, 70% conducted to the lamp housing.
 for(const [b,h,w,watts,heat] of [[0,0,1,15,10.5],[.5,1,0,35,24.5],[1,1,1,70,49]]){
  const a=lightingBudget(b,[{head:h,work:w}])
  close(a.watts,watts,0,'electrical lamp power')
  close(a.heat,heat,1e-12,'housing heat W')
 }
 // Half speed at zero signal, half the lit fraction added up to 1.
 for(const [vis,lamp,f] of [[0,0,.5],[.25,.25,.75],[0,.75,.875],[.75,1,1]])
  close(cameraRate(vis,lamp),f,0,'stereo controller sampling rate')
 // At rest, forced lamps each draw 15 W. The camera wakes the
 // existing 60 W controller. The shore connection also draws 500 W
 // to recharge a partly discharged pack, independently of auxiliaries.
 const live={realism:{battery:true}}
 for(const [aux,camera,offboard,docked] of [[15,false,-.023,.523],[0,true,-.06,.56],[30,true,-.09,.59]]){
  const r={x:0,y:0,watts:60,kwh:.9,aux}
  close(packPower(r,1,camera),offboard/.95,1e-12,'stationary battery kW')
  close(roverDemand(live,{...r,...dock},aux,camera),docked,1e-12,'charger and accessories kW')
 }
}
{
 const {optics,sensorBin,histogram,exposureTarget,adapt,mapLuminance,response}=await import('../src/exposure.mjs')
 // 90° field: f = H/2.  Variance is .51² + (.00031f)², and a centred
 // zero-magnitude image has Y = 2.01372e-11 f² / (2π variance).
 for(const [h,v,y] of [[1000,.284125,2.82001e-6],[2000,.3562,8.99759e-6],[4000,.6445,1.98910e-5]]){
  const lens=optics(h,90)
  close(lens.f,h/2,1e-10,'pinhole focal length, pixels')
  close(lens.sigma**2,v,1e-12,'sampled point image variance')
  close(lens.peak,y,5e-11,'V=0 central luminance per steradian')
 }
 // 8 bins per stop, offset 30 stops. For a 3 by 1 image, x=−2/3,
 // 0, 2/3: outer pixels weigh 1/(1+4/3)=3/7 each, centre weighs 1.
 for(const [y,bin] of [[0,0],[2**-20,80],[1/64,192],[1,240]])
  close(sensorBin(y),bin,0,'logarithmic meter bin')
 const bins=histogram([80,0,0,0,192,0,0,0,240,0,0,0],3,1)
 for(const [i,w] of [[80,3/7],[192,1],[240,3/7]])close(bins[i],w,1e-14,'centre weight')
 // Y=1 is clipped to unit response. Bright area 3/4, 3/8, 3/16:
 // log₂(.75/area) = 0,1,2 and 2.25 stops per doubling.
 for(const [area,ev] of [[.75,0],[.375,2.25],[.1875,4.5],[0,21]]){
  const b=new Float64Array(256)
  b[0]=1-area;b[240]=area
  close(exposureTarget(b),ev,1e-12,'area of bright surfaces controls exposure')
 }
 // A visible fraction 1, 1/2, 1/4 of the solar disc contributes
 // 3/32, 3/64, 3/128. The ratios to 3/4 are 8, 16, 32.
 const night=new Float64Array(256)
 night[0]=1
 for(const [disc,ev] of [[1,6.75],[.5,9],[.25,11.25],[0,21]])
  close(exposureTarget(night,disc),ev,1e-12,'veiling glare in an otherwise black field')
 // One time constant leaves 1/e of the initial distance to target.
 close(adapt(0,10,2.6),6.32120559,1e-8,'dark adaptation')
 close(adapt(10,0,.16),3.67879441,1e-8,'light adaptation')
 close(adapt(0,10,2.6,2),8.64664717,1e-8,'twice the rate leaves e^-2')
 // 6·2^EV, threshold factor = 10^(-.4m)·2^(-EV/3).
 for(const [ev,limit,g,k] of [[0,0,6,1],[3,5,48,.005],[6,2.5,384,.025]]){
  const a=response(ev,{limit,photo:false},1)
  close(a.gain,g,0,'sensor gain')
  close(a.knee,k,1e-14,'common shadow threshold')
 }
 // Photo at gain 6, x/(.78+x) at x=0,.39,.78,1.56.
 for(const [y,out] of [[0,0],[.065,1/3],[.13,.5],[.26,2/3]])
  close(mapLuminance(y,y,{gain:6,knee:1,eye:0}),out,1e-12,'photographic shoulder')
 // In a uniform field the extra gain 6 is divided by 1+100Y. At
 // Y=.01,.02,.03 we get x=.09,.16,.225. Threshold=1 => zero toe.
 for(const [y,out] of [[.01,9/87],[.02,16/94],[.03,225/1005]])
  close(mapLuminance(y,y,{gain:12,knee:1,eye:1}),out,1e-12,'local adaptation')
 // At Y=.001 the shoulder contributes 6/786 and 1+100x=1.6.
 // With Y/knee=.24, .74 and 1.24 the cubic weights are 0, 1/2, 1.
 for(const [r,extra] of [[.24,0],[.74,.0075*37/174],[1.24,.0075*31/56]])
  close(mapLuminance(.001,0,{gain:6,knee:.001/r,eye:1}),6/786+extra,1e-12,'common shadow toe')
}
{
 const {foilHeight,slopeByte,finishMap}=await import('../src/finish.mjs')
 const {data}=finishMap(128).image
 // v=0 and u=0 or ±π/2. The two folded waves have heights
 // 0 or 1.2 + .6 mm. The remaining sine adds 0 or ±.2 mm.
 // Heights 0, 2, 1.6 mm give ridge values -1, 1, .6.
 // Foil channels B,A are rounded from 128-90r and 128+75r.
 // On the brushed layer g=.3 sin(3u+2 sin(5u)) is 0 or
 // ±.3 sin(3π/2+2) ≈ ±.12484. G,B,A add 16g,96g,-80|g|.
 for(const [x,u,h,b,a,d] of [[0,0,0,218,53,0],[32,Math.PI/2,.002,38,203,1],[96,-Math.PI/2,.0016,74,173,-1]]){
  close(foilHeight(u,0),h,1e-12,'folded blanket relief, m')
  const i=4*x,k=4*128*128+i
  assert.deepEqual([...data.slice(k+2,k+4)],[b,a])
  assert.deepEqual([...data.slice(i,i+4)],[128,128+2*d,128+12*d,128-10*Math.abs(d)])
 }
 // 128 samples over 320 mm separate the two neighbours by 5 mm.
 // Differences 0 and ±1.25 mm give slopes 0 and ±.25, or 128 ±127.
 for(const [a,b,value] of [[0,0,128],[.00125,0,255],[0,.00125,1]])
  close(slopeByte(a,b,128),value,0,'packed tangent-space slope')
}
{
 const {towStep,towResistance,maintenanceQuote}=await import('../src/maintenance.mjs')
 // Passive tow axle at (0,0). Cable = 2 m. Along the axes subtract
 // 2 m from 3 and 4. Along (3,4), leave 2/5 of the original gap.
 for(const [x,y,X,Y] of [[3,0,1,0],[0,-4,0,-2],[3,4,1.8,2.4]]){
  const b=towStep({x,y},{x:0,y:0},2)
  close(b.x,X,1e-12,'towed easting')
  close(b.y,Y,1e-12,'towed northing')
 }
 // Flat ground. Six free wheels, k = 1400 + .144 * 820000 = 119480.
 // W = 1.624 m / 6, z = (3W/(2k sqrt(.32)))^(2/3), R = 3k z².
 // For 180, 270, 360 kg the sinkages are 10.535, 13.804, 16.723 mm.
 for(const [load,W,R] of [[0,48.72,39.779],[90,73.08,68.303],[180,97.44,100.237]]){
  const state=towResistance({rovers:[{load,x:0,y:0}]},{x:1,y:0,towing:0})
  close(state.W,W,1e-10,'passive wheel normal load, N')
  close(state.force,R,.001,'tow drag, N')
 }
 // Rated service stroke = 2.4/.03 = 80 s. One inspection sweep,
 // two cleaning passes, one pickup plus four replacement strokes.
 // Sintering adds 2 kg * 1.5 MJ/kg / 8 kW = 375 s for a cutting edge.
 const w={realism:{arm:true}}
 for(const [action,t] of [['inspect',80],['clean',160],['replace',400],['forge',775]])
  close(maintenanceQuote(w,{action,part:'blade'}).seconds,t,1e-10,'rated '+action+' time, s')
}
{
 const {crease,pit,scuff,useByte}=await import('../src/microstructure.mjs')
 // (1 - 5 gap)^2 until the ridge vanishes 1/5 of a cell away.
 for(const [a,b,h] of [[.25,.25,1],[.1,.2,.25],[.1,.3,0],[.1,.7,0]])
  close(crease(a,b),h,1e-12,'blanket fold at boundary distance difference')
 // (1 - (d/r)^2)^2 is 1 at the centre, (3/4)^2 at half radius.
 for(const [d,h] of [[0,1],[1,.5625],[2,0],[3,0]])close(pit(d,2),h,0,'sinter pore profile')
 // sqrt(wear) at 0, 1/16, 1/4 and full wear, rounded to one byte.
 for(const [wear,v] of [[0,0],[.0625,64],[.25,128],[1,255]])
  close(useByte(scuff({used:1,wear})),v,0,'visible fraction of abrasion')
}
{
 const {pack}=await import('../src/assemblies.mjs')
 const {withDetail,lathe}=await import('../src/mesh.mjs')
 const {loadHeap}=await import('../src/hardware.mjs')
 const ring=withDetail(()=>pack(()=>lathe([[0,1],[1,1]],'c3c5c1',12)))
 // Neighbouring facet normals straddle the vertex by 15 degrees.
 // Their sum has length 2 cos(15 deg). Unit normals at 0, 90, 180 deg.
 for(const [i,x,y] of [[0,1,0],[3,0,1],[6,-1,0]]){
  close(ring.attributes.normal.getX(i*6),x,1e-6,'turned band normal X')
  close(ring.attributes.normal.getY(i*6),y,1e-6,'turned band normal Y')
 }
 // On the floor the drop is limited by z=0. Base radius .268*.984
 // = .263712, last course .0136*.984 = .0133824, cap height .216.
 const heap=withDetail(()=>pack(loadHeap)).attributes.position
 for(const [z,r] of [[0,.263712],[.213,.0133824],[.216,0]]){
  let error=Infinity
  for(let i=0;i<heap.count;i++)
   error=Math.min(error,Math.hypot(heap.getX(i)-r,heap.getY(i),heap.getZ(i)-z))
  close(error,0,1e-7,'inscribed heap course at '+z+' m')
 }
}
{
 const {perHour,utilization,samplePower}=await import('../src/production-ui.mjs')
 // 1.5 kW × 3,600 s = 5.4 MJ. At 30 and 36 kJ/kg, screen 180 and
 // 150 kg/h. Half of this is feed. A mill adds 3.6 MJ / 36 kJ = 100 kg/h.
 for(const [kw,j,feed] of [[1.5,30000,90],[1.5,36000,75],[1,36000,50]])
  close(perHour(kw,j)*PLANT.yield,feed,1e-10,'displayed feed kg per hour')
 // 8, 4 and 0 kW useful heat make 28.8, 14.4 and 0 MJ per hour.
 // Divide by 1.5 MJ/kg for 19.2, 9.6 and 0 kg/h of fired material.
 for(const [kw,kg] of [[8,19.2],[4,9.6],[0,0]])
  close(perHour(kw,P.E_SINTER),kg,1e-10,'displayed sintering kg per hour')
 // A 3.5 kW line delivers 12.6 MJ/h. A collector needs 48 MJ or
 // 52.8 MJ with charging. Half the line delivers 6.3 MJ/h.
 for(const [kw,j,rate] of [[3.5,48e6,.2625],[3.5,52.8e6,.23863636363636],[1.75,48e6,.13125]])
  close(perHour(kw,j),rate,1e-10,'displayed collector equivalents per hour')
 // The same ratio locates a time on the chart and measures production
 // against rated capacity. 0/8, 2/8, 4/8, 8/8 correspond to 0, 25, 50, 100%.
 for(const [x,value] of [[0,0],[2,.25],[4,.5],[8,1]])
  close(utilization(x,8),value,0,'fraction of displayed range')
 assert.equal(utilization(0,0),null)
 // Actual draw after dispatch. At zero, quarter and full supply, a
 // 6 kW demand is met with 0, 1.5 and 6 kW, even on a 0 kW generator.
 for(const [grid,used] of [[0,0],[.25,1.5],[1,6]]){
  const samples=[]
  samplePower(samples,{t:0,gen:0,store:0,draw:6,grid})
  close(samples[0].used,used,0,'charted electrical consumption')
 }
}
{
 const {panBy}=await import('../src/console-ui.mjs')
 // Pan 55% of the orbit radius per display second. At 10 m and 2 s
 // the displacement is 11 m. A 3,4 direction has unit vector .6,.8.
 for(const [az,r,t,x,y,dx,dy] of [[0,10,2,1,0,11,0],[Math.PI/2,10,2,0,1,-11,0],
  [0,10,2,3,4,6.6,8.8],[Math.PI,20,.5,-1,0,5.5,0],[1,20,1,0,0,0,0]]){
  const p=panBy(az,r,t,x,y)
  close(p.x,dx,1e-12,'display pan east')
  close(p.y,dy,1e-12,'display pan north')
 }
}
{
 const {envelope,builderPoint}=await import('../src/selection.mjs')
 const {reportSymbols}=await import('../src/remote-view.mjs')
 // A preview is centred on its box. The received chart places the same
 // box from its lower face. A cell uses the top face as its datum.
 const symbols=extra=>reportSymbols({cells:[],sites:[],landers:[],rovers:[],
  equipment:{},port:{tiles:0},debris:[],...extra})
 // Tops 1, 1.5, 2.25 m less half a .25, .5, 1 m lift; lower faces
 // are a full lift below the tops at .75, 1 and 1.25 m.
 for(const [z,h,mid,low] of [[1,.25,.875,.75],[1.5,.5,1.25,1],[2.25,1,1.75,1.25]]){
  const c={id:2,x:1,y:0,z,h}
  close(envelope(c).z,mid,1e-12,'preview frame centre')
  close(symbols({cells:[c]})[0].z,low,1e-12,'reported frame base')
  close(symbols({debris:[c]}).find(s=>s.type==='debris').z,low,1e-12,'reported fallen part base')
 }
 // A 3 m blanket starts 1.34 m north on #0 and .54 m on other cells.
 // Centre offsets 1.34 + 1.5 = 2.84 and .54 + 1.5 = 2.04 m.
 // Its .07 m envelope is centred .2 m above the frame (.165 m clear).
 for(const [id,y,z,north,mid,low] of [[0,0,1,2.84,1.2,1.165],
  [1,-3,.5,-.96,.7,.665],[2,4,2,6.04,2.2,2.165]]){
  const c={id,x:0,y,z,h:1,k:'film'},b=envelope(c)
  close(b.y,north,1e-12,'preview blanket northing')
  close(b.z,mid,1e-12,'preview blanket height')
  close(symbols({cells:[c]})[1].z,low,1e-12,'reported blanket lower face')
 }
 // From the deck add .15, 1.94 and .389 m to reach the centres.
 // Subtract half the .30, .05 and .75 m symbol heights for the bases:
 // net offsets 0, 1.915 and .014 m, respectively.
 for(const [k,cases] of [
  ['block',[[1,1.15,1],[1.5,1.65,1.5],[2,2.15,2]]],
  ['mirror',[[1,2.94,2.915],[1.5,3.44,3.415],[2,3.94,3.915]]],
  ['mill',[[1,1.389,1.014],[1.5,1.889,1.514],[2,2.389,2.014]]]
 ])for(const [z,mid,low] of cases){
  const c={id:3,x:0,y:1,z,h:.5,k}
  close(envelope(c).z,mid,1e-12,k+' preview centre')
  close(symbols({cells:[c]})[1].z,low,1e-12,k+' reported lower face')
 }
 // Park the carriage .00, .25 and .60 m west of x = -1.23 m.
 // The two rails are on opposite sides of y = 0 at a .79 m offset.
 for(const [i,shift,x,y] of [[0,0,-1.23,-.79],[1,.25,-1.48,.79],[0,.6,-1.83,-.79]]){
  const p=builderPoint({jobs:[],maintenance:{parks:{['builder'+i]:shift}}},i)
  close(p.x,x,1e-12,'parked builder easting')
  close(p.y,y,1e-12,'parked builder northing')
 }
 // The connected reel sits .36 m east and .67 m north of the plant.
 // Apply those offsets to two negative, mixed and positive coordinates.
 for(const [x,y,east,north] of [[-3,-12,-2.64,-11.33],[4,-8,4.36,-7.33],[1,6,1.36,6.67]]){
  const list=symbols({fission:{x,y,modules:8,ready:true}})
  const reel=list.find(s=>s.type==='cable'&&s.id==='fission')
  close(reel.x,east,1e-12,'reported HV reel easting')
  close(reel.y,north,1e-12,'reported HV reel northing')
 }
}
// 21. Three hand calculations per relation. 10 mm² Al pair over 600 m
// gives 3.384 Ω, then +0.01128 Ω and 0.037 kg for each metre of bare pair.
// At 10 kW / 2 kV the current is 5 A. A visitor draws 0.5 A over 3 m of slack + route.
{
 const {mixedWire}=await import('../src/reactor.mjs')
 const {lineLoss}=await import('../src/services.mjs')
 for(const [length,R,kg,loss] of [[600,3.384,60,.0846],[650,3.948,61.85,.0987],[700,4.512,63.7,.1128]]){
  const line=mixedWire(length,2000)
  close(line.ohms,R,1e-10,'series Al R '+length)
  close(line.kg,kg,1e-10,'payout mass '+length)
  close(line.loss,loss,1e-10,'I²R at 5 A '+length)
 }
 for(const [length,kW] of [[0,.00000846],[7,.0000282],[17,.0000564]])
  close(lineLoss({localLine:true,line:[{length}]}),kW,1e-12,'bare line loss at 0.5 A '+length)
 // 0.9 σ (330⁴ − 0.5 ε T⁴) − 0.1 S vis, one square metre, W → kW.
 const {panelExtension}=await import('../src/power.mjs')
 for(const [vis,T,kW] of [[0,0,.60521540440086],[1,200,.43033004624086],[.5,300,.34081452871586]])
  close(panelExtension({vis},T),kW,1e-10,'radiator extension '+T)
}
{
 const {section,thermalStress,sectionStress,jointStress,tieStrength,LUNAR_IRON:iron}=await import('../src/structure.mjs')
 const s=section({metal:'beam',h:1})
 // 1250 mm² × 120 MPa = 150 kN. 37500 mm³ × 120 MPa = 4500 N m.
 // E α = 1.92 MPa/K, axial restraint 3%, skin gradient 6%.
 // Two 10 mm rods give 6000π N, preload cancels key shear capacity.
 // With 2250 N seat compression, the applied couples below open by 3/6/9 kN.
 for(const [N,M,dT,MPa,torque,pull,ratio] of [
  [-75000,2250,10,.576,5250,.159154943091895,.5],
  [-150000,4500,20,1.152,8250,.318309886183791,1],
  [-225000,6750,30,1.728,11250,.477464829275686,1.5]
 ]){
  close(sectionStress(s,N,0,0,0,0,1,iron).ratio,ratio,1e-12,'lunar iron tension '+N)
  close(sectionStress(s,0,M,0,0,0,1,iron).ratio,ratio,1e-12,'lunar iron bending '+M)
  const t=thermalStress(300,300-dT,300-2*dT,iron)
  close(t.thermal/1e6,MPa,1e-10,'iron contraction '+dT)
  close(t.shock/1e6,2*MPa,1e-10,'iron gradient '+dT)
  close(jointStress(0,torque,0,1,false,true,1,0,iron.tension).pull,pull,1e-12,'local tie opening '+torque)
  // 22. Two braids at 180 MPa give 9,000π N. As above the seats take 2,250 N.
  const braid=tieStrength({fiberTie:true,localTie:true})
  close(jointStress(0,torque,0,1,false,true,1,0,braid).pull,(torque-2250)/(9000*Math.PI),1e-12,'braid opening '+torque)
 }
}
{
 // 22. No output for 1 h, 2 kW for 1 h, then 0.5 kW for 1 h.
 // Half a kWh takes 15 min of sunlight or 30 min with a 1 kW cap.
 // The cap leaves at most 1.5 kWh for the entire interval.
 const {payback}=await import('./solar22-yield.mjs')
 for(const [kWh,h,limitedH] of [[.5,1.25,1.5],[1,1.5,2],[1.25,1.625,2.5],[2.25,2.5,null]]){
  const r=payback([0,2,.5],kWh)
  close(r.paybackDays*24,h,1e-12,'recovery in hours '+kWh)
  if(limitedH==null)assert.equal(r.baseOnlyDays,null)
  else close(r.baseOnlyDays*24,limitedH,1e-12,'recovery at 1 kW cap '+kWh)
 }
}
{
 const {stockDose,shelfLife}=await import('../src/chip-store.mjs')
 const {MOON}=await import('../src/physics.mjs')
 // At 0, 1 and 2 half-value layers of 0.5 m the 13 µGy/h
 // space term is 13, 6.5 and 3.25 above the 2 µGy/h direct source.
 for(const [m,uGy] of [[0,15],[.5,8.5],[1,5.25]])
  close(stockDose(2e-6,true,false,m)*1e6,uGy,1e-10,'stock dose, m '+m)
 // Annual draws 2, 8 and 1 from counts and elapsed years.
 for(const [count,drawn,years,left] of [[10,2,1,5],[4,4,.5,.5],[8,3,3,8]])
  close(shelfLife(count,drawn,years*MOON.year),left,1e-10,'remaining stock, units '+count)
 assert.equal(shelfLife(3,0,1000),null)
}
{
 const {townQuote}=await import('../src/town.mjs')
 const {commissioned}=await import('./rig-fixture.mjs')
 // From (-2.7,-2.38) to (8,-10) the two-way travel time at 1.5 m/s
 // is 2 sqrt(10.7²+7.62²)/1.5 = 17.514661795 s. Firing is 187.5 s/kg.
 // Base 6000 + 10 + 12 + travel. Hangar 688 kg × 187.5 = 129000,
 // 428 s erection incl. 88 × 4 s per panel, plus 48 s rig and 7 × 12 s
 // handling. The rig replaces one direct return with 3 × 7 m trips to
 // and from (8,-3) and sqrt(10.7²+.62²) m back to the dock.
 // Store adds 24 shovel cycles and 3 loaded round trips (480 kg cover).
 const w=commissioned()
 w.feed=688;w.tailings=480
 for(const [kind,seconds] of [['base',6039.514661795],['hangar',129677.475938247],['store',129790.019923630]]){
  const q=townQuote(w,{kind,x:8,y:-12})
  assert.equal(q.err,'')
  close(q.eta,seconds,1e-8,'construction seconds '+kind)
 }
}
console.log(n+' physics checks complete')
await import('./architecture-physics.mjs')
await import('./habitat-physics.mjs')
await import('./crew-physics.mjs')
await import('./safety-physics.mjs')
await import('./eva-physics.mjs')
await import('./residency-physics.mjs')
await import('./reactor-physics.mjs')
await import('./landing-physics.mjs')
await import('./plant24-physics.mjs')
await import('./terrain24-physics.mjs')
await import('./view24-physics.mjs')
await import('./winter24-physics.mjs')
{
 const {parcelAt,throat,fallTime,trayPose,cutMass,bite}=await import('../src/collector.mjs')
 const {pose}=await import('../src/sim.mjs')
 const eq=(x,y)=>assert.ok(Math.abs(x-y)<1e-10,x+' != '+y)
 // Lunar drop = 1.624 t²/2 m. At 0.25, 0.50, 1.00 s the drop
 // is 0.05075, 0.203, 0.812 m and a 4 cm/s cross speed moves
 // the parcel 1, 2, 4 cm east. The intake grate is 1.245 m up.
 for(const [s,h,dx] of [[.25,.05075,.01],[.5,.203,.02],[1,.812,.04]]){
  const p={x:-2.7,y:-1.54,z:1.245+h,vx:.04,vy:-.02}
  eq(fallTime(h),s)
  eq(throat(pose({}),p),s)
  const q=parcelAt(p,s)
  eq(q.z,1.245);eq(q.x,-2.7+dx);eq(q.y,-1.54-dx/2)
  // 44.05 and 25.45 cm half-aperture. Beyond the rim is a miss.
  assert.equal(throat(pose({}),{...p,x:-2.25}),null)
  assert.equal(throat(pose({}),{...p,y:-1.8}),null)
 }
 // Jack lift through the first 32% of a cycle. Zero, half and
 // full stroke add 0, 0.515 and 1.03 m. Extension is the last 20%.
 for(const [u,x,z,a] of [[0,-.53,.6,0],[.16,-.53,1.115,0],[.288,-.685,1.527,-.462],[.5,-.84,1.63,-.77]]){
  for(const t of [u,1-u]){
   const p=trayPose(t)
   eq(p.x,x);eq(p.z,z);eq(p.angle,a)
  }
 }
 // Swept volume × 1500 kg/m³. A 60 cm wide bite, 10 cm deep
 // yields 90 kg per metre, capped at 20.25 kg in one intro second
 // or 0.1 kg in two seconds of rated slow work. No reverse pickup.
 for(const [d,kgps,s,kg] of [[.1,20.25,1,9],[1,20.25,1,20.25],[1,.05,2,.1],[-1,20.25,1,0]])
  eq(cutMass(d,.1,kgps,s),kg)
 // With zero slip there is no thrust. Grade assistance above the
 // rolling force by 0, blade(5 cm), blade(15 cm)+1 N gives depths
 // 0, 5 and 15 cm (geometric stop), including worn bearings.
 const rolling=6*P.wheel(50,0,.32,.144).Rc
 for(const [d,drag,extra] of [[0,1,0],[.05,1.1,0],[.15,1.2,1]])
  eq(bite(50,-rolling*drag-P.blade(d,.6)-extra,P.SOIL,.1,.1,drag),d)
 console.log('PASS 33 · lunar drops, aperture, tray motion, feed limit and thrust-limited bite')
}
{
 const {rubbleBands,rockRadius}=await import('../src/gravel.mjs')
 // The optical rock radius spans 11, 16.5 and 33 percent of the
 // lattice at hash 0, 1/2 and 1. For a 0.24 m lattice this gives
 // 0.0264, 0.0396 and 0.0792 m, three times that at 0.72 m.
 for(const [h,expected] of [[0,[.0264,.0792,.209]],[.5,[.0396,.1188,.3135]],[1,[.0792,.2376,.627]]]){
  for(const [i,{pitch}] of rubbleBands.entries())assert.ok(Math.abs(rockRadius(pitch,h)-expected[i])<1e-12)
 }
}
{
 const {batteryClock,balanceKW}=await import('../src/energy.mjs')
 // 6 kWh left to store. 5 − 4.25 = 0.75 kW spare means 6 / 0.75 = 8 h.
 assert.deepEqual(batteryClock(14,20,balanceKW({gen:5,draw:4.25})),{state:'charge',hours:8})
 // At 4 kW demand and 2 kW generation a 4 kWh reserve lasts 4 / 2 = 2 h.
 assert.deepEqual(batteryClock(4,20,balanceKW({gen:2,draw:4})),{state:'discharge',hours:2})
 // 1.2 − 0.3 = 0.9 kWh to fill at 0.5 × 0.90 = 0.45 kW after charger heat, 2 h.
 assert.ok(Math.abs(batteryClock(.3,1.2,.45).hours-2)<1e-12)
 // 10 − (8 + 1.5 + 1 + 0.06) = −0.56 kW. 2.8 / 0.56 = 5 h.
 assert.ok(Math.abs(batteryClock(2.8,20,balanceKW({gen:10,draw:10.56})).hours-5)<1e-12)
}
{
 const {frameMass}=await import('../src/power.mjs')
 // Gross dry soil to supply a frame. Frame mass = 14 + 16h kg.
 // h = .5 → (14+8)/.5 = 44 kg. h = 1 → 30/.5 = 60 kg (first contract).
 // h = 1.5 → (14+24)/.5 = 76 kg.
 for(const [h,kg] of [[.5,44],[1,60],[1.5,76]])assert.equal(frameMass(h)/PLANT.yield,kg)
}

await import('./atlas35-physics.mjs')

await import('./dig35-physics.mjs')

await import('./flight35-physics.mjs')

{
 const {routeLength,projectedFix}=await import('../src/cockpit.mjs')
 const zero={x:0,y:0}
 // Legs in metres. A 3/4/5 triangle, then a 5/12/13, then a 6/8/10.
 const legs=[{x:3,y:4},{x:8,y:16},{x:2,y:8}]
 for(const [index,metres] of [5,18,28].entries())
  assert.equal(routeLength(zero,legs.slice(0,index+1)),metres)
 // Dead reckoning from (2,3). East 1.5*2, north 0.18*5, NE
 // (cos,sin)=(3/5,4/5) while reversing at 0.5 for 4 seconds.
 for(const [a,v,t,x,y] of [[0,1.5,2,5,3],[Math.PI/2,.18,5,2,3.9],[Math.atan2(4,3),-.5,4,.8,1.4]]){
  const p=projectedFix({x:2,y:3,v,a},t)
  assert.ok(Math.abs(p.x-x)<1e-10&&Math.abs(p.y-y)<1e-10)
 }
 const {holdsGrade}=await import('../src/realism.mjs')
 // Six braked wheels with shear limit 20 N each, rolling drag 12 N.
 // 12 + 6 * 20 = 132 N supports 50 and -132 N. 133 N exceeds it.
 for(const [force,stopped] of [[50,true],[-132,true],[133,false]])
  assert.equal(holdsGrade(force,12,6,20),stopped)
 console.log('PASS 35 route distance, predicted position and static wheel shear')
}

{
 const {init,advanceTicks}=await import('../src/sim.mjs')
 const {configure}=await import('../src/power.mjs')
 // 200 kg batch at 0.05 kg/s. 600, 2400, 4000 s process 30, 120, 200 kg.
 // A 50% yield puts 15, 60, 100 kg each into the two bins.
 for(const [seconds,remaining,each] of [[600,170,15],[2400,80,60],[4000,0,100]]){
  const w=init()
  w.raw=200
  configure(w,'sieve',2,'all')
  advanceTicks(w,30*seconds)
  assert.deepEqual([w.raw,w.feed,w.tailings],[remaining,each,each])
  assert.equal(w.raw+w.feed+w.tailings,200)
 }
 console.log('PASS 35 dry sieve mass balance at 600, 2400 and 4000 seconds')
}

{
 // The loads from range36.md now draw 1/.95 times their energy from storage.
 // At 60 W a camera uses 30 Wh. Waiting with that controller, at 80 K,
 // adds 0.45*(140-80)+15=42 W, totalling 51 Wh. A parked rover at
 // the dock gains 0.5*0.9*0.5=0.225 kWh. The charger caps it at 1.2.
 const {packPower,storedEnergy,dock}=await import('../src/realism.mjs')
 const {coldLoad}=await import('../src/traverse.mjs')
 const rover={x:90,y:440,kwh:1.2,watts:60}
 for(const [vehicle,camera,expected] of [
  [rover,true,1.2-.030/.95],
  [{...rover,waitDock:{index:0},aux:coldLoad(80,0)},false,1.2-.051/.95],
  [{...rover,...dock,kwh:.8},false,1.025],
  [{...rover,...dock,kwh:1.1},false,1.2]
 ]){
  close(storedEnergy(vehicle.kwh,packPower(vehicle,1,camera),1800),expected,1e-12,'36 half-hour rover energy')
 }
}

{
 const {scoopLoad,scoopRidge,formRidge}=await import('../src/scoop-view.mjs')
 // The triangular ridge weighs 0.56 × 0.08 × 1500 / 2 = 33.6 kg per
 // metre of crest height. A 5 cm cut gives 8 cm and 2.688 kg, a 10 cm
 // cut gives 16 cm and 5.376 kg, a 12.5 cm cut gives 20 cm and 6.72 kg.
 // A 3.36 kg load can fill only a 10 cm crest. At 198.32 kg, the last
 // 1.68 kg of spare room limits the dying wave to 5 cm.
 for(const [cutDepth,load,height,lip,pipe,bed,phase] of [
  [.05,24,.08,2.688,5,16.312,.8],
  [.10,100,.16,5.376,5,89.624,0],
  [.125,51.25,.20,6.72,5,39.53,.25],
  [.10,3.36,.10,3.36,0,0,.672],
  [.10,198.32,.05,1.68,0,196.64,.664]
 ]){
  const part=scoopLoad({load,cutDepth})
  for(const [key,value] of Object.entries({height,lip,pipe,bed,phase}))
   assert.ok(Math.abs(part[key]-value)<1e-10,key)
 }
 // For a 16 cm ridge on a lip at -10.5 cm and zero screw phase:
 // at 0, π/2, π and 3π/2 the height factors are 1-.18,
 // 1-.10-.04, 1+.18 and 1+.10+.04. A quarter turn brings the
 // first two sine peaks together at the left end (1-.18+.14).
 const ridge=scoopRidge()
 for(const [phase,row,z] of [[0,0,.0262],[0,6,.0326],[0,12,.0838],[0,18,.0774],[.25,0,.0486]]){
  formRidge(ridge,{height:.16,phase})
  assert.ok(Math.abs(ridge.attributes.position.getZ(3*row+2)-z)<1e-7)
 }
 console.log('PASS 36 · active scoop, feed screw and tray share one inventory')
}
{
 const {bedDepth,bedSoil,loadBed}=await import('../src/rover-view.mjs')
 const {scoopLoad}=await import('../src/scoop-view.mjs')
 const {Vector3}=await import('three')
 // Bed 0.540 × 0.534 × 1,500 = 432.54 kg per metre in depth.
 // Ridge 0.08 × 0.16 × 1,500 / 2 = 9.6 kg per metre of clear
 // bucket width (20 mm reserved at each end for the edge plates).
 for(const [cap,h,width,lip] of [[100,.23119249,.4,3.456],
  [200,.46238498,.6,5.376],[300,.69357747,.8,7.296]]){
  close(bedDepth(cap),h,1e-8,'37 bin depth')
  const part=scoopLoad({spec:{width},load:50,cutDepth:.10})
  close(part.lip,lip,1e-8,'37 variable blade width')
 }
 // On a 300 kg tray tipped 45°, a 1/6 fill has 0.115596 m
 // mean depth and room to rise that much. At 1/2 the slope
 // limits the rise to 0.270 m. At 5/6 the remaining freeboard
 // is again 0.115596 m. Each volume must still match the load.
 const g=bedSoil(),p=g.attributes.position
 const f={fill:{geometry:g},tray:{rotation:{y:-Math.PI/4}},walls:{scale:{}},gate:{position:{},scale:{}}}
 for(const [kg,rise] of [[50,.11559625],[150,.27],[250,.11559625]]){
  loadBed(f,{tipping:{progress:.5}},{cap:300},kg,false)
  close(g.userData.rise,rise,1e-8,'37 soil head at rear edge')
  let volume=0
  for(let i=0;i<g.index.count;i+=3){
   const [a,b,c]=[0,1,2].map(j=>new Vector3().fromBufferAttribute(p,g.index.getX(i+j)))
   volume+=a.dot(b.cross(c))/6
  }
  close(1500*volume,kg,.00005,'37 drawn soil mass during unloading')
 }
}
{
 // Project the local viewing ray onto the centre plane of the new frame.
 // z = 1, t = (1 - 5) / -2 = 2. z = 3, t = 3. z = 0, t = 1/2.
 const {deckPoint,attachmentSeconds}=await import('../src/construction.mjs')
 // A 30 kg frame needs 45 MJ / 8 kW = 5625 s, then 16 s to fit in
 // this example. A 60 kg print with a 30 s trip takes 11250 + 30 s.
 // An imported roll with a 42 s trip needs no firing.
 for(const [print,place,total] of [[5625,16,5641],[11250,30,11280],[0,42,42]])
  assert.equal(attachmentSeconds({print,place}),total)
 assert.equal(attachmentSeconds({print:0}),null)
 for(const [o,d,z,x,y] of [
  [[1,2,5],[3,-1,-2],1,7,0],
  [[-2,0,6],[1,2,-1],3,1,6],
  [[3,-4,1],[-2,.5,-2],0,2,-3.75]
 ]){
  const vector=([x,y,z])=>({x,y,z})
  assert.deepEqual(deckPoint(vector(o),vector(d),z),{x,y})
 }
}
{
 const {roverModel,solarWatts,panelHeight,dustDepth,trackerWatts,batteryKW}=await import('../src/rover.mjs')
 const {packPower,storedEnergy,dock}=await import('../src/realism.mjs')
 // A 3:4:5 ray from behind illuminates the rear by .6 and one side
 // by .8. The other side sees no direct sun. 1361 × .30 = 408.3 W/m².
 // Turn 90° and the ray is ahead, with only the .6 side component.
 const sun={x:-.6,y:.8,z:0,vis:1}
 for(const [panels,area,yaw,watts] of [
  [1,.2,0,48.996],[2,.4,0,130.656],[3,.6,0,342.972],
  [1,.2,90,0],[2,.4,90,97.992],[3,.6,90,146.988]
 ])close(solarWatts(roverModel({panels,area}),sun,yaw*deg),watts,1e-9,'37 side generation, W')
 const roof=roverModel({mount:'top'}),rear=roverModel({panels:1}),mast=roverModel({mount:'track',area:.6})
 assert.deepEqual([panelHeight(rear),panelHeight(roof),panelHeight(mast)],[.85,1.4,1.9])
 close(solarWatts(roverModel({mount:'none'}),sun,0),0,0,'37 no collector')
 // Horizontal roof × .8, then align roof or rear normal with the ray
 // by a 3:4:5 pitch/roll. Dot product .6² + .8² = 1.
 const pitch=Math.atan(3/4),up={x:.6,y:0,z:.8,vis:1}
 close(solarWatts(roof,up,0),130.656,1e-9,'37 horizontal roof')
 close(solarWatts(roof,up,0,1,0,pitch),163.32,1e-9,'37 tilted roof')
 close(solarWatts(roof,{...up,x:0,y:-.6},0,1,0,0,pitch),163.32,1e-9,'37 cross slope')
 close(solarWatts(rear,{...up,x:-.8,z:.6},0,1,0,pitch),163.32,1e-9,'37 rear on incline')
 // A tracking receiver has 244.98 W before masking. Optical depth is
 // the mean over two windows. (0 + 2 ln n)/2 gives transmission 1/n.
 for(const [n,vis,watts] of [[1,1,244.98],[2,.5,61.245],[4,.25,15.31125],[1,0,0]]){
  const dust=dustDepth({dust:{front:0,rear:2*Math.log(n)}})
  close(solarWatts(mast,sun,0,vis,dust),watts,1e-9,'37 visible disc and dust')
 }
 // Sleeping off the dock, tracking takes at most 8 W, then 90% of
 // the remaining power after the 8 W receiver reaches the cells.
 const parked={x:8,y:0,spec:mast,kwh:.1,watts:60}
 for(const [pv,motor,kw] of [[4,4,-.008/.95],[108,8,.0828],[208,8,.1728]]){
  close(trackerWatts(mast,pv),motor,0,'37 solar tracking motor')
  close(packPower(parked,1,false,false,.5,pv),kw,1e-12,'37 parked charging, kW')
 }
 // Net PV after a 160 W tool. A 95 W deficit takes 100 W from
 // storage, while a 100 W excess stores 90 W. Integrate for 30 min.
 for(const [pv,kw,left] of [[65,-.1,.45],[160,0,.5],[260,.09,.545]]){
  const net=packPower({x:8,y:0,kwh:.5,dig:1,watts:160},1,false,false,.5,pv)
  close(net,kw,1e-12,'37 power after diversion to load')
  close(storedEnergy(.5,net,1800),left,1e-12,'37 net battery energy')
 }
 // Dock allocation × 500 W plus 100 W onboard, at 90%. Separately,
 // each 95 W of unserved demand takes .100 kW from the battery.
 for(const [fraction,kw,W,draw] of [[0,.09,95,-.1],[.5,.315,190,-.2],[1,.54,475,-.5]]){
  close(packPower({...dock,kwh:.2},fraction,false,false,.5,100),kw,1e-12,'37 charger plus sunlight')
  close(batteryKW(-W),draw,1e-12,'37 discharge losses')
 }
 // The donor's 500 W converter and 60 W controller run off its own
 // pack. Subtract local PV first, then draw (560 − PV)/.95 W.
 const donor={x:8,y:0,kwh:1,watts:60,jumpOut:true}
 for(const [pv,kw] of [[0,-.589473684],[85,-.5],[180,-.4]])
  close(packPower(donor,1,false,false,.5,pv),kw,1e-9,'37 field charger donor')
}
{
 const {hubGround,chassisPlane}=await import('../src/chassis.mjs')
 // At 0, 14 and 21 cm the cubic q²(3−2q) spans 0, 1/2 and 27/32
 // of the 14 cm drop below the −2 mm floor. At 28 cm the garage
 // ends and raw ground is exposed.
 for(const [y,h] of [[-2.87,-.002],[-3.01,-.072],[-3.08,-.120125],[-3.15,-.5]])
  close(hubGround(-1,y,-.5),h,1e-9,'37 wheel on garage ramp')
 // All six wheels straddle the middle of a one-metre ramp rising
 // northwards. The centre is rise/2 − .02 − sink above the approach.
 // Yaw 0 puts the incline across the vehicle. At ±90° the pitch
 // is ∓atan(rise), with no roll. Angles in radians.
 for(const [rise,yaw,sink,z,pitch,roll] of [
  [.1,0,0,.03,0,.099668652],[.2,90,.01,.07,-.197395560,0],[.3,-90,.02,.11,.291456794,0]
 ]){
  const w={buildings:[{kind:'door',x:0,y:1.5,rot:0,approach:0,z:rise}]}
  const r=chassisPlane(w,{x:0,y:0,a:yaw*deg,sink})
  close(r.z,z,1e-9,'37 chassis centre on ramp')
  close(r.pitch,pitch,1e-9,'37 chassis pitch')
  close(r.roll,roll,1e-9,'37 chassis roll')
 }
}
{
 const {roverModel,roverPreview,controlWatts,roadPoint}=await import('../src/rover.mjs')
 const {roverCargo,packing}=await import('../src/supply.mjs')
 const {assemblyWork}=await import('../src/realism.mjs')
 const {cutMass}=await import('../src/collector.mjs')
 // One 20 cm pass, 10 cm deep: .2 × .1 × 1500 = 30 kg/m of blade.
 for(const [width,kg] of [[0,0],[.4,12],[.6,18],[.8,24]])
  close(cutMass(.2,.1,50,1,width),kg,1e-10,'37 cut mass at width '+width)
 // kg in order: local kit + frame + bed (payload / 20) + blade (20/m)
 // + cells (200 Wh/kg) + PV (5 kg/m²) + tracker + drive (50 W/kg)
 // + optional hardware (3 relay + 2 camera + 1 lamps + 2 heat + 18 arm).
 // Small   45 + 39 +  7.5 +  8 +  3   + 0 + 0 +  6 +  2 = 110.5
 // Medium  60 + 50 + 10   + 12 +  6   + 6 + 0 + 10 + 26 = 180
 // Large   85 + 65 + 10   + 12 + 27.1 + 3 + 4 + 16 + 26 = 248.1
 // Freight 85 + 65 + 15   +  0 + 12   + 6 + 0 + 16 + 26 = 225
 const small={size:'small',cap:150,width:.4,mount:'none',pmax:300,pack:.6,relay:false,lamps:false,heater:false,arm:false}
 const medium={size:'medium',cap:200,width:.6,mount:'side',panels:3,area:.4,pmax:500,pack:1.2}
 const large={...medium,size:'large',pack:5.42,mount:'track',area:.6,pmax:800}
 const freight={...medium,size:'large',cap:300,width:0,pack:2.4,pmax:800}
 // Standard tariff 110 Cr per 180 kg. Kit × .4 + hardware × .2 MJ/kg plus 3.6 MJ
 // per kWh / .90 gives 31.1 + 2.4, 48 + 4.8, 66.62 + 21.68, 62 + 9.6 MJ.
 for(const [spec,kg,kit,parts,volume,price,mj,seconds] of [
  [small,110.5,45,65.5,.9,67.52777778,33.5,9571.428571],
  [medium,180,60,120,1.2,110,52.8,15085.714286],
  [large,248.1,85,163.1,1.6,151.61666667,88.3,25228.571429],
  [freight,225,85,140,1.6,137.5,71.6,20457.142857]
 ]){
  const m=roverModel(spec),cargo=roverCargo(spec,referenceEconomy)
  assert.deepEqual([m.mass,m.kit,m.parts,cargo.mass,cargo.volume],[kg,kit,parts,kg,volume])
  close(cargo.price,price,1e-8,'37 purchase price')
  const joules=assemblyWork({roverSpec:spec},m.kit)
  close(joules,mj*1e6,1e-6,'37 assembly and initial charge')
  close(joules/3500,seconds,1e-6,'37 seconds per unit at 3.5 kW')
 }
 // Mixed flights at the same Standard tariff. Sum the two unrounded
 // invoices above, and reserve both packed volumes before departure.
 // 110.5 + 180, 110.5 + 248.1, 180 + 225 kg × (110 Cr / 180 kg).
 for(const [list,mass,volume,goods] of [
  [[small,medium],290.5,2.1,177.52777778],
  [[small,large],358.6,2.5,219.14444444],
  [[medium,freight],405,2.8,247.5]
 ]){
  const q=packing({rover:2},referenceEconomy,list)
  assert.ok(q.valid)
  close(q.mass,mass,1e-9,'38 mixed rover mass, kg')
  close(q.volume,volume,1e-9,'38 mixed packed volume, m³')
  close(q.goods,goods,1e-8,'38 mixed goods price, Cr')
 }
 // Removing the camera saves 5 W, removing the relay saves 3 W.
 for(const [camera,relay,w] of [[false,true,55],[true,false,57],[false,false,52]])
  close(controlWatts({camera,relay}),w,0,'37 electronics load')
 // W = loaded kg × 1.624 / 6. With n = 1, k = 1400 + 820000 b,
 // L³ = 1.5 D W / k, z = L²/D, pressure = W/(bL), Rc = k z²/2.
 // D,b            W (N)      k       L (m)       Rc (N)
 // .28,.126       70.50867   104720  .06563781   12.39652
 // .32,.144      102.85333   119480  .07448259   17.95496
 // .36,.162      121.28573   134240  .07872400   19.89187
 // .36,.162      142.10000   134240  .08299182   24.56904
 // For grade q divide W by √(1+q²). At the limit H(1) = Rc + qW
 // = 34.90953, 52.44507, 62.42127, 74.06400 N per wheel respectively.
 for(const [spec,D,b,z,pa,q] of [
  [small,.28,.126,.015386863,8525.46163,.352564434],
  [medium,.32,.144,.017336428,9589.61300,.373496138],
  [large,.36,.162,.017215191,9510.15347,.392813491],
  [freight,.36,.162,.019132340,10569.24014,.390731134]
 ]){
  const m=roverModel(spec),r=roverPreview(spec)
  close(m.D,D,1e-10,'37 tyre diameter')
  close(m.b,b,1e-10,'37 tread width')
  close(r.sink,z,1e-9,'37 loaded sinkage')
  close(r.pressure,pa,1e-5,'37 loaded ground pressure')
  close(r.grade,q,4e-6,'37 full-slip grade limit')
  close(roadPoint(m,m.mass+m.cap,q).margin,0,1e-6,'37 tractive balance at limit')
 }
 // Solve (170 bL + W tan 35°) × [1 − (1 − exp(−u))/u] = Rc,
 // u = slip × L/.018. Empty/loaded slip and resulting powers:
 // .149609/.161407    95.89255/179.02824 W     rim 1.3125 m/s
 // .132766/.141543   134.58569/261.99331 W         1.5000
 // .118325/.124176   174.45896/311.75651 W         1.6875
 // .117421/.125908   160.47487/370.95188 W         1.6875
 // v = rim × (1 − slip), P = controller + 6 Rc × rim/.8.
 // Round trip Wh = 100 (Pout/vout + Pback/vback)/(3600 × .95).
 // Realistic drive multiplies rim by .12, keeping controller W fixed.
 // Cold usable Wh = 570,1140,5149,2280. Divide by Pback + 27 + 15
 // or controller + 27 at rest (.45 × (140−80) W, small has neither
 // heat nor lamps, 570 / (57 + 122.028244/2) = 4.82993 h).
 // Side PV = 408.3 × .4 × √2 cos 2°, mast = 408.3 × .6.
 for(const [spec,v,wh,slowWh,hours,dark,solar] of [
  [small,1.10065282,7.268158,29.323137,4.829930,71.25,0],
  [medium,1.28768489,8.974281,28.855523,3.750083,34.599311,230.828659],
  [large,1.47795323,9.596361,26.948474,14.555209,130.105373,244.98],
  [freight,1.47503065,10.503969,27.864480,5.521224,57.611235,230.828659]
 ]){
  const r=roverPreview(spec),slow=roverPreview(spec,true)
  // The simulation resolves slip to 1/2^18. At most 6.44 µm/s here.
  close(r.speed,v,7e-6,'37 loaded flat speed')
  close(slow.speed,.12*v,1e-6,'37 loaded slow speed')
  close(r.wh,wh,6e-5,'37 100 m out empty, 100 m back full, Wh')
  close(slow.wh,slowWh,.00015,'37 slower round trip, Wh')
  close(r.hours,hours,1e-6,'37 dark driving hours')
  close(r.dark,dark,1e-6,'38 parked in 78 K darkness')
  close(r.solar,solar,1e-6,'37 preview generation')
 }
 // No headlamps in deep shade. With the lamps' 1 kg removed,
 // loaded draw in full daylight is 261.284868, 311.007678, 370.162409 W.
 // Half rim speed, controls stay on. Divide usable Wh by
 // 60 + (daylight watts − 60)/2 + 27, giving 187.642, 212.504, 242.081 W.
 for(const [spec,wh,power,hours] of [[medium,1140,261.284868,6.075385],
    [large,5149,311.007678,24.230151],[freight,2280,370.162409,9.418327]]){
  const p=roverPreview({...spec,lamps:false})
  close(p.watts,power,1e-6,'37 unlit full-speed draw in sunlight')
  close(p.hours,wh/(60+(power-60)/2+27),1e-6,'37 half rim speed without headlamps')
  close(p.hours,hours,1e-6,'37 driving hours without headlamps')
 }
 // 525 kg on a 300 W drive. F = Rc + Wq = 38.5461, 45.2865,
 // 51.8031 N. Rim = .8 × 300/(6F), slip .227830, .292404, .370688.
 for(const [q,v] of [[.1,.80129564],[.15,.62499575],[.2,.48592643]]){
  const r=roadPoint(roverModel({...freight,pmax:300}),525,q)
  close(r.speed,v,5e-6,'37 drive limited speed')
  close(r.watts,360,1e-8,'37 rated motor plus controller')
 }
 // Compare at fixed gross mass. The camera-free controller draws
 // 52 or 55 W and halves rim speed BEFORE slip. Mechanical power is
 // halved too, e.g. 52 + (179.028244 − 57)/2 = 113.014122 W.
 // At slow drive the rims turn at .07875 or .09 m/s, so subtract
 // .15 × slip. With a camera at 75% rate, v = .75 × full-lit v.
 for(const [spec,kg,slip,rim,v,watts,slowV,dimV] of [
  [small,260.5,.161407373,.65625,.55032641,113.014122,.05453889,.82548962],
  [medium,180,.132765595,.75,.65042580,92.292846,.07008516,.97563871],
  [medium,380,.141543406,.75,.64384245,155.996653,.06876849,.96576367]
 ]){
  const m=roverModel({...spec,camera:false}),r=roadPoint(m,kg,0)
  close(r.slip,slip,4e-6,'37 camera absent, same slip')
  close(r.rim,rim,1e-10,'37 camera absent, half rim speed')
  close(r.speed,v,3e-6,'37 camera absent, translation')
  close(r.watts,watts,1e-6,'37 camera absent, electrical load')
  close(roadPoint(m,kg,0,true).speed,slowV,1e-6,'37 camera absent, slow drive')
  close(roadPoint(roverModel(spec),kg,0,false,undefined,.8,.75).speed,dimV,5e-6,'37 reduced camera rate')
 }
 // Two metres over a known rise, same small rover, no PV or heat.
 // (Pout/vout, Pback/vback) in W/(m/s), integrate 2P/(3420 v) Wh.
 // 0%: 95.89255/1.116138, 179.02824/1.100653
 // 10%: 124.93064/.922916, 109.15893/1.231091
 // 20%: 152.62803/.664322, 57/1.3125 (downhill F < 0, no regeneration)
 const {estimatePath}=await import('../src/rover-field.mjs')
 const {ground}=await import('../src/terrain.mjs')
 for(const [rise,out,back,time] of [[0,.050242456,.095120712,3.608997],[.2,.079160900,.051852894,3.791620],[.4,.134356791,.025396825,4.534398]]){
  const w={t:0,realism:{},terrain:{dz:{20:rise+ground(0,0)-ground(2,0)}}}
  const r=estimatePath(w,{spec:small,kwh:.6,load:0},[{x:0,y:0},{x:2,y:0}])
  close(r.climb,rise,1e-9,'37 total ascent')
  close(r.out,out,1.2e-6,'37 outbound Wh')
  close(r.back,back,1e-6,'37 return Wh')
  close(r.seconds,time,.00004,'37 estimated time both ways')
 }
}

{
 // Forward travel deposits on the trailing end. Two capture paths × 3/2
 // divided over front and rear optics gives an average 1.5 times the
 // existing shear dose .001 × 1500 × 6 × b × z × |s u| dt × f.
 // 1.5 × 9 × .144 × .010 × .5, × .126 × .02 × 2 × .1,
 // × .162 × .015 × 4 respectively. f = .1 for the paved case.
 const {shearDust}=await import('../src/deposition.mjs')
 for(const [b,z,d,f,tau] of [[.144,.01,.5,1,.00972],[.126,.02,2,.1,.006804],[.162,.015,4,1,.13122]]){
  close(1.5*shearDust({wheels:6,b},z,d,f),tau,1e-12,'37 predicted panel optical depth from travel')
 }
}

{
 const {roverModel,heatLeak,sleepHeat,thermalRate,parkedHours,capacity}=await import('../src/rover.mjs')
 const m=roverModel(),bare=roverModel({heater:false})
 // 38: 2*(.875,1,1.125)^2. At 78 K the radiative loss per m²
 // is .03 * 5.670374e-8 * (293^4 - 78^4) = 12.47431657 W.
 for(const [size,area,watts] of [['small',1.53125,19.10129725],['medium',2,24.94863314],['large',2.53125,31.57561381]]){
  const v=roverModel({size})
  close(v.skin,area,0,'38 insulated area')
  close(sleepHeat(v,78),watts,1e-7,'38 heat by chassis')
 }
 // 293^4=7,370,050,801. Subtract 37,015,056, 1.6e9, or the
 // same fourth power. Divide 1,140 usable Wh by (8 + Q - PV).
 for(const [surface,pv,watts,hours] of [[78,0,24.94863314,34.599311],[200,0,19.63100762,41.257996],[293,0,0,142.5],[293,160,0,Infinity]]){
  close(sleepHeat(m,surface),watts,1e-7,'38 survival heater W')
  if(pv)assert.equal(parkedHours(m,1.2,surface,pv),hours)
  else close(parkedHours(m,1.2,surface,pv),hours,1e-6,'38 fixed weather h')
 }
 // At 78 K, Q = 3.4022244e-9*(T^4 - 37015056).
 // The empty rover has 180*900 J/K and the unequipped one 178*900.
 // Subtract Q*60/C. Power for a cold start adds up to 25.07456666 W.
 for(const [inside,Q,empty,off,warm] of [
  [293,24.94863314,292.99075977,292.99065594,24.94863314],
  [250,13.16400554,249.99512444,249.99506966,38.23857220],
  [233,9.90142721,232.99633280,232.99629160,34.97599387],
  [193,4.59461201,192.99829829,192.99827917,29.66917867]
 ]){
  const loss=heatLeak(m,78,inside)
  close(loss,Q,1e-7,'38 passive loss W')
  close(sleepHeat(m,78,inside),warm,1e-7,'38 warm-up power')
  close(inside+60*thermalRate({spec:m},0,loss),empty,1e-7,'38 empty pack K')
  close(inside+60*thermalRate({spec:bare},sleepHeat(bare,78,inside),loss),off,1e-7,'38 heater omitted K')
 }
 // Two parallel strings. Losing one removes half the usable Wh.
 for(const [pack,usable] of [[.6,.3],[1.2,.6],[2.4,1.2],[5.42,2.71]])
  close(capacity({spec:{pack},coldPack:true}),usable,0,'38 remaining kWh')
}


await import('./world40.mjs')
await import('./ryugu-orbit.mjs')
await import('./ryugu-flight-physics.mjs')
await import('./ryugu-surface-physics.mjs')
await import('./ryugu-view.mjs')
await import('./clock41-physics.mjs')
await import('./ryugu-craft41-physics.mjs')
await import('./pods41-physics.mjs')
await import('./route41-physics.mjs')
await import('./voice42-physics.mjs')
await import('./ryugu42-physics.mjs')
{
 const {couple,anchorDelta,groundRange}=await import('../src/gestures.mjs')
 const {progressLimit}=await import('../src/field-orders.mjs')
 // Twice (half turn + one width). 2(1+2), 2(2+4), 2(4+10) seconds.
 assert.equal(progressLimit({yaw:Math.PI,blade:.5},1),6)
 assert.equal(progressLimit({yaw:Math.PI/2,blade:.25},1),12)
 assert.equal(progressLimit({yaw:Math.PI/4,blade:.2},2),28)
 // Vertical drop / downward component of unit ray. 5/1, 6/(3/5), 3/(1/4).
 assert.equal(groundRange(5,-1),5)
 assert.equal(groundRange(6,-.6),10)
 assert.equal(groundRange(3,-.25),12)
 assert.equal(groundRange(3,-.01),null)
 // A 10 px horizontal span doubles, turns 90° CCW, then reverses at half scale.
 const o={x:0,y:0},b={x:10,y:0}
 for(const [x,y,zoom,turn,tilt] of [[20,0,.5,0,0],[0,-10,1,-Math.PI/2,-5],[-5,0,2,Math.PI,0]]){
  const q=couple(o,b,o,{x,y})
  assert.equal(q.zoom,zoom);assert.equal(q.turn,turn);assert.equal(q.tilt,tilt)
 }
 // A point at (+6,-4) relative to the centre moves half way, stays, or moves back a full offset.
 for(const [scale,x,y] of [[.5,3,-2],[1,0,0],[2,-6,4]]){
  const p=anchorDelta({x:-2,y:3},{x:4,y:-1},scale)
  assert.ok(p.x===x&&p.y===y)
 }
}

// 43. Independent values at fixed 10 kg for comparison, including the
// small terminal slope L/R. Acceleration length v²/2a, kinetic energy
// Mv²/7,200,000 and kW = Mv(a+1.624 L/1,737,400)/720.
for(const [kg,speed,g,length,kinetic,peak,cart] of [
 [300,2600,90,3829.6008887393,291.0555555556,988023.99471153,23],
 [1000,2380,30,9626.8008613203,794.5894444444,982247.76194225,67],
 [3000,2380,30,9626.8008613203,2368.0338888889,2927292.83509521,200],
 [10000,2380,30,9626.8008613203,7875.0894444444,9734950.59113058,667]
]){
 const q=sizeShot({target:'escape',speed,kg,g,banks:500,line:{bucket:10,pitch:0}})
 close(q.length,length,1e-7,'43 acceleration distance')
 close(q.kinetic,kinetic,1e-7,'43 kinetic kWh')
 close(q.peak,peak,1e-5,'43 peak kW')
 close(bucketMass(kg,g),cart,0,'43 cradle kg, max of running frame, deck and clamps')
 close(q.stages.reduce((sum,a)=>sum+a.energy,0),q.energy,1e-7,'43 sum of independent banks')
}
// At 100, 200 and 300 kg, use 1,2,3 lifts. A 5 m haul at 0.25 m/s
// gives 20 s per one-way leg. For a 1 km line at the dock: 8 kW per
// feeder minus 28.8768 W loss. Loading power .5 kW minus .1128 W.
for(const [n,haul,period,daily] of [[1,100,4696.32009593,1839.73831074],
 [2,220,4776.33814800,3617.83430414],[3,340,4856.35620008,5337.33501665]]){
 const d={...feeder,feeds:n,length:1000,switching:'silicon'}
 const q=launchRate({},d,{kg:100*n,energy:n*10,cycle:100},8*n)
 close(loadingSeconds({...feeder,x:feeder.x+5},100*n),haul,1e-8,'43 multi-lift conveyor seconds')
 close(q.charge,4516.3020438575,1e-7,'43 charge seconds')
 close(q.cycle,period,1e-7,'43 load, charge and return')
 close(q.perDay,daily,1e-7,'43 sustained handling kg/day')
 close(q.energyDay,1920*n,1e-8,'43 generation-only kg/day')
}
