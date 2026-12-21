import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {WORLD,radius,gravityAt,rocks,height,nearby,distance,deposit,skyAt,bodyVector,slabRate,
 lightAt,trajectory,jumps,positionAt,wheel,thruster} from '../src/ryugu-world.mjs'
import {DAY,RYUGU_YEAR,ryuguPosition} from '../src/ryugu-orbit.mjs'
import {createSurface,surfacePower,advanceSurface,enqueue,available,forces,packLimit} from '../src/ryugu-surface.mjs'

const near=(a,b,tol=1e-8)=>assert.ok(Math.abs(a-b)<tol,a+' vs '+b)
const zero={lat:0,lon:0},rad=Math.PI/180
// Integrate both hemispheres and all longitudes. The old shape was
// longitude-independent and north/south symmetric.
let meanCube=0
for(let lat=-89.875;lat<90;lat+=.25)for(let lon=.125;lon<360;lon+=.25)
 meanCube+=radius(lat,lon)**3*Math.cos(lat*rad)*.25*rad/(2*1440)
near(Math.cbrt(meanCube),448.25473,.001)
near(4*Math.PI*meanCube/3e9,.37727953,.000002)
near(WORLD.density,4.5e11/377279530)
near(WORLD.mu,30.03435)
near(WORLD.period,27477.432)
near(WORLD.omega,.000228667122429,1e-15)
// g=30.03435/r². Project the outward spin acceleration back on
// the radius (ω²r cos²φ) and onto north (−ω²r sin φ cos φ).
for(const [lat,r,g,down,north,escape,ground] of [
 [0,503.44,.1185012141,.0921770147,0,.3454222090,.1151201761],
 [45,398.76,.1888839528,.1784586412,-.0104253116,.3881220556,.0644763310],
 [-45,433.20,.1600447165,.1487189943,.0113257222,.3723744653,.0700450060],
 [90,441.62,.1540000177,.1540000177,0,.3688075048,0],
 [-90,433.44,.1598675289,.1598675289,0,.3722713573,0]
]){
 const q=gravityAt({lat,lon:0})
 near(radius(lat,0),r);near(q.g*1000,g);near(q.effective*1000,down);near(q.north*1000,north)
 near(q.escape,escape);near(q.spin,ground)
 near(q.north,-r*WORLD.omega**2*Math.sin(lat*rad)*Math.cos(lat*rad))
}
// Captured from v38 before replacing the shape, in generation order.
const registry=JSON.parse(gunzipSync(readFileSync(new URL('./ryugu-rocks38.json.gz',import.meta.url))))
const stones=rocks()
assert.deepEqual(stones.map(b=>[b.id,b.lat,b.lon]),registry)
assert.ok(stones.every((b,i)=>b.id===350+i&&b.diameter<13))
for(const [d,n] of [[5,4051],[20,0],[13,0],[4,7599],[2,27327]])assert.equal(stones.filter(b=>b.diameter>=d).length,n)
// Use the original ranks. A fit to the remaining 5–13 m interval
// needs to account for the 349 missing objects at the large end.
for(const b of stones.slice(0,4051))near(Math.log(b.id/4400),-2.65*Math.log(b.diameter/5))
// V=πa³/2 for the cap. The peak is at radius r+a.
for(const [id,a,kg] of [[350,6.49833557,512947.881],[691,5.02720576,237490.817],[27676,1.00001904,1869.354]]){
 const rock=stones[id-350]
 near(rock.mass,kg,.001);near(height(rock),a)
 assert.equal(nearby(rock,0)[0].id,id)
}
near(height(zero),0);near(nearby(zero)[0].gap,3.42036185)
for(const [lat,kg] of [[0,83.57118338],[45,30.30909809],[90,68.33056503]]){
 near(deposit({lat,lon:0}).kg,kg)
 assert.deepEqual(deposit({lat,lon:-180}),deposit({lat,lon:180}))
}
assert.deepEqual(deposit({lat:90,lon:0}),deposit({lat:90,lon:120}))

// Geographic east opposes the ground. Add spin before comparing with
// escape. v_inertial=hypot(east−.1151201761, .24) at this point.
for(const [east,speed,lost] of [
 [.1,.24047582,false],[-.1,.32229907,false],[.21,.25807398,false],
 [-.21,.40410782,true],[.43,.39591578,true],[-.43,.59561397,true]
]){
 near(Math.hypot(east-gravityAt(zero).spin,.24),speed)
 assert.equal(speed>gravityAt(zero).escape,lost)
 const a=trajectory(zero,{east,north:0,up:.24},0)
 // #691 is now high enough to intercept even the .24 m/s rise.
 if(east===.43)assert.ok(a.first&&height(a.first)>0&&!a.escape)
 else assert.equal(a.escape,lost)
 assert.equal(a.pending,false)
}
// A rock can still be hit on a nominal escape trajectory at low elevation.
const deflected=trajectory(zero,{east:.43,north:0,up:.16},0)
assert.ok(Math.hypot(.43-.11512018,.16)>.345422&&height(deflected.first)>0&&!deflected.escape)

// Flat range v²/g, time √2 v/g. Independent two-body check with
// r=503.44, radial speed w=v/√2, transverse speed u=w−.1151201761:
// 1/a=2/r−(u²+w²)/μ, B=r w/√(μa), E=atan2(B,1−r/a).
// Time to return to this radius = 2(π−E+B)√(a³/μ).
// Sweep = 2 sign(u)[π−atan2(r|u|w/μ,r u²/μ−1)]+ω time.
// Evaluate the independent Kepler orbit at the actual impact radius,
// since the three landing sites are no longer on the launch sphere.
for(const [v,flat,short,arc,time,d,t,bounces] of [
 [.05,20.8333,589.2557,21.30467,580.08863,21.30436,580.08533,1],
 [.10,83.3333,1178.5113,84.77751,1153.67196,84.77701,1153.66715,2],
 [.20,333.3333,2357.0226,405.84765,2996.11864,405.77414,2995.46640,2]
]){
 near(v*v/.00012,flat,.0001);near(Math.SQRT2*v/.00012,short,.0001)
 const a=trajectory(zero,{east:v/Math.SQRT2,north:0,up:v/Math.SQRT2},0)
 const first=a.first
 const r=WORLD.radius,w=v/Math.SQRT2,u=w-r*WORLD.omega,mu=WORLD.mu
 const major=1/(2/r-(w*w+u*u)/mu),B=r*w/Math.sqrt(mu*major),E=Math.atan2(B,1-r/major)
 const e=Math.hypot(B,1-r/major),hit=radius(first.lat,first.lon)+height(first)
 const F=2*Math.PI-Math.acos((1-hit/major)/e)
 const flight=(F-E-e*(Math.sin(F)-Math.sin(E)))*Math.sqrt(major**3/mu)
 const angle=x=>Math.atan2(Math.sqrt(1-e*e)*Math.sin(x),Math.cos(x)-e)
 near(flight,time,.0001)
 near(r*((angle(F)+2*Math.PI-angle(E))*Math.sign(u)+flight*WORLD.omega),arc,.0001)
 near(first.lon*rad*r,d,.01);near(first.seconds,t,.02)
 near(first.lon*rad*r,arc,.11);near(first.seconds,time,1)
 near(a.energy,500*v*v);assert.equal(a.bounces,bounces)
 near(positionAt(a,t).lon,first.lon,.001)
 assert.ok(a.maxHeight>0&&a.seconds>t&&a.path.length<200)
}
// A pure radial cubic interpolation must recover a constant-acceleration
// path exactly. z=2+.3t−.05t² and dz/dt=.3−.1t.
const radial={seconds:4,path:[{...zero,east:0,north:0,z:2,up:.3,seconds:0},
 {...zero,east:0,north:0,z:2.4,up:-.1,seconds:4}]}
for(const [t,z,v] of [[1,2.25,.2],[2,2.4,.1],[3,2.45,0]]){
 const p=positionAt(radial,t)
 near(p.z,z);near(p.up,v)
}
// Wheel slip at g=92.177015 µm/s². Limit .5g cos(21.766°) for 10, 20, 30 s,
// slide to rest on the sloping surface. The jet burns 200(1−exp(−v/(420g₀))).
for(const [v,s,mmps,joules,metres,kg] of [
 [.1,10,.42802653,80.04280265,.00152792,.0048557325],
 [.2,20,.85605306,160.17121061,.00621787,.0097113472],
 [.3,30,1.28407958,240.38522387,.01409407,.0145668440]
]){
 const roll=wheel(zero,v,s,200)
 near(roll.east*1e3,mmps);near(roll.energy,joules);near(roll.slip,.99571973)
 near(distance(trajectory(zero,roll,0).end,zero),metres,.02*metres)
 near(thruster({east:v,north:0,up:0},200,2).burn,kg)
}
// Both candidate arcs are predictions from the forward solver. Verify
// high-latitude, anti-meridian and elevated starts without moving the goal.
for(const [z,lat,lon] of [[0,0,1.66],[0,90,0],[0,0,180],[20,22,40]]){
 const start={...zero,z},target={lat,lon},time=z?405*DAY:0
 const a=jumps(start,target,time)
 assert.equal(a.length,2)
 assert.ok(a[0].maxHeight<=a[1].maxHeight)
 for(const arc of a){
  const replay=trajectory(start,arc.velocity,time)
  assert.deepEqual(replay.path,arc.path)
  assert.ok(Math.min(distance(replay.first,target),distance(replay.end,target))<.5)
  assert.ok(replay.path.every(q=>q.z>=0))
 }
}
console.log('PASS Ryugu 3D body, deposits, impacts, escape, wheel slip and two launch arcs')

// Initial epoch at perihelion. At a quarter orbital sweep, cos E=e,
// t=Y(E−e sin E)/(2π)=7768699.8160 s and subsolar latitude is −8.36°.
const e=(1.416-.963)/(1.416+.963)
const season=RYUGU_YEAR*(Math.acos(e)-e*Math.sqrt(1-e*e))/(2*Math.PI)
near(season,7768699.816,.001)
const sun=skyAt(season).sun
near(sun.lat,-8.36)
const axis=bodyVector(ryuguPosition(0).r,0)
for(const [k,x,y] of [[0,1,0],[.25,0,1],[.5,-1,0]]){
 const r=bodyVector(ryuguPosition(0).r,WORLD.period*k)
 near(r[0]/axis[0],x);near(r[1]/axis[0],y)
}
// Daylight P acos(−tan φ tan δ)/π. The Sun moves during the actual
// rotation, shortening the interval a little relative to a fixed Sun.
for(const [lat,day] of [[0,13738.716],[66,10796.700],[-66,16680.732],[85,0],[-85,27477.432]]){
 const p={lat,lon:sun.lon}
 let lit=0
 for(let j=0;j<4096;j++){
  if(lightAt(p,season+WORLD.period*((j+.5)/4096-.5)).up>0)lit+=WORLD.period/4096
 }
 near(lit,day,18);near(WORLD.period-lit,WORLD.period-day,18)
}
// C=19838.98237 J/(m²K), K=4.536523 W/(m²K).
// dT/dt=(.955 S−.95σT⁴+K(Tdeep−T))/C.
for(const [T,deep,flux,dT] of [[300,300,1361,.04352137145],[270,280,0,-.01214348308],[200,240,0,.00480222392]])
 near(slabRate(T,deep,flux),dT,1e-10)
// S=1361/.963², projected cosine 1, √3/2 or .5. After tracking,
// P=.045·6·S·cos−8, wire delivery P−1.128(P/200)². Day/night
// temperatures compared with hand estimates at constant insolation:
// Tdeep=(.955 S cos/(π·.95σ))^(.25), solve slabRate=0 with noon/zero flux.
for(const [lat,delivered,deep,steadyDay,steadyNight,noon,midnight] of [
 [0,383.99922223,301.669,375.227,253.010,361.990,246.896],
 [30,331.99477990,291.014,359.728,246.893,345.583,241.660],
 [60,189.10565806,253.673,305.166,223.855,289.161,221.417]
]){
 const s={...createSurface({time:0,fuel:2,mass:200}),lat,lon:180,z:0}
 near(surfacePower(s).solar,delivered)
 near(slabRate(steadyDay,deep,1361/.963**2*Math.cos(lat*rad)),0,.000001)
 near(slabRate(steadyNight,deep,0),0,.000001)
 near(noon,steadyDay,17);near(midnight,steadyNight,7)
 near(lightAt(s,0).temperature,noon,.001)
 s.lon=0
 near(surfacePower(s).solar,0);near(lightAt(s,0).temperature,midnight,.001)
}
let peak=0,bottom=Infinity
for(let t=0;t<WORLD.period;t+=30){
 const {temperature}=lightAt(zero,t)
 peak=Math.max(peak,temperature);bottom=Math.min(bottom,temperature)
}
near(peak,370,5);near(bottom,244.24,.1)
// Rock 691 lies at (+7.95587,−2.84675,+.23606). Substitute the
// stationary distance d and perpendicular offset squared r² into
// z_peak−z_ray=+.23606+5.02721−r²/5.02721−1.5−m d.
for(const [seconds,m,d,r2,gap] of [
 [12000,.19660937,6.98125,15.76184,-.74462],
 [12700,.03551484,7.39635,15.37328,.44257],
 [12800,.01283542,7.45366,15.36182,.61186]
]){
 const s=lightAt(zero,405*DAY+seconds)
 near(s.up/Math.hypot(s.east,s.north),m)
 near(.23606+5.02721-r2/5.02721-1.5-m*d,gap,.00002)
 assert.equal(s.shadow,gap>0);assert.equal(s.flux>0,gap<0)
}
// Local noon wraps across the temperature table's first/last sample.
for(const lon of [-180,-180+2e-14,180-2e-14,180])
 near(lightAt({lat:0,lon},0).temperature,361.990,.001)
console.log('PASS Ryugu obliquity, daylight, thermal inertia, shadow and solar power')

// At midnight the panels and mirror contribute nothing. With the same
// 200 kg robot, the three boulders within reach at 18.4°N give different
// limits. g projected on the normal = 0.000121074416; F=200g+min(20,Mg+.5×.3) when latched.
// A 2 cm stroke with 1.04 N of reaction gives v=√(.04(1.04−F)/200).
const landed=(lat=0)=>({...createSurface({time:0,mass:200,fuel:2}),phase:'landed',z:0,lat})
for(const [id,kg,hold,recoil] of [
 [20495,3084.020853,.547610906,.009517805],
 [21447,2859.255229,.520397539,.009777283],
 [5140,24494.013247,3.139813226,0],
 [null,0,.024214883,.013670472]
]){
 const s=landed(18.4)
 if(id){
  near(nearby(s).find(b=>b.id===id).mass,kg,.000001)
  enqueue(s,[{action:'grip',id}])
  advanceSurface(s,120)
  assert.equal(s.rock,id);assert.equal(s.fixed,true)
  near(s.electricJ,23960) // 120 × (33 + 100/.6)
 }
 near(forces(s).hold,hold)
 enqueue(s,[{action:'mine',kg:1}])
 advanceSurface(s,s.t+1)
 near(s.vz,recoil)
 near(Math.hypot(s.vx,s.vy,s.vz),Math.sqrt(.04*Math.max(0,1.04-hold)/200))
 near(s.raw,recoil?0:.018)
 assert.equal(s.fixed,!recoil)
}

// The requested 20 kg can be limited independently by the deposit, bag
// or free bin. Cutting .02 kg/s retains .018 kg/s. Work costs 199⅔ W.
for(const [left,bag,bin,dug,raw,spilled,seconds,work] of [
 [4,18,80,4,3.6,.4,200,39933.33333333],
 [30,5.4,80,6,5.4,.6,300,59900],
 [30,18,7.2,8,7.2,.8,400,79866.66666667]
]){
 const s=landed(),{key,kg}=deposit(s)
 s.pits[key]=kg-left
 Object.assign(s.kit,{bag,bin})
 enqueue(s,[{action:'grip',id:691},{action:'mine',kg:20}])
 advanceSurface(s,120+seconds)
 const result=s.results.at(-1)
 assert.equal(result.reason,'limited');near(result.seconds,seconds);near(result.energy,work)
 near(available(s).kg,left-dug);near(s.raw,raw);near(s.scattered,spilled)
 near(s.mass,200+raw);near(s.mass+s.scattered,200+dug)
}
// Each bag motor pulse takes 10 J at the terminals, 10/.95 J at the cell.
{
 const s=landed(),start=s.battery
 for(const [action,used,withdrawn] of [['seal',10,10.526315789],['open',20,21.052631579],['seal',30,31.578947368]]){
  enqueue(s,[{action}])
  assert.equal(s.closed,action==='seal')
  near(s.electricJ,used);near(start-s.battery,withdrawn);near(s.rejectedJ,withdrawn-used)
 }
}
console.log('PASS Ryugu selected-rock restraint, stroke recoil, local cutting and bag motor')

// One kg at 250 K, 900 J/K. In a single 10 s heating interval the
// initial radiative loss is zero. The 300 W case reaches its thermostat
// early, so only 1800 of 2700 J stay in the material. During the following
// minute it loses 60×.001σ(T⁴−250⁴) even though the heater is off.
for(const [watts,limit,draw,heat,kept,peakK,cooling,afterK] of [
 [100,900,1400,900,900,251,.213918265,250.999762313],
 [300,252,3505.263157895,2700,1800,252,.430408659,251.999521768],
 [500,900,5610.526315789,4500,4500,255,1.095518383,254.998782757]
]){
 const s={...landed(),mass:201,raw:1},initial=s.battery
 enqueue(s,[{action:'heat',temperature:limit,watts,seconds:10}])
 advanceSurface(s,10)
 assert.equal(s.results[0].reason,'time')
 near(s.solarJ,0);near(initial-s.battery,draw);near(s.electricJ,10*(33+watts))
 near(s.heatJ,heat);near(s.sensibleJ,kept);near(s.lostJ,heat-kept)
 near(s.temperature,peakK);near(s.chemicalJ,0)
 enqueue(s,[{action:'wait',seconds:60}])
 advanceSurface(s,70)
 near(s.sensibleJ,kept-cooling);near(s.lostJ,heat-kept+cooling)
 near(s.temperature,afterK);near(s.heatJ,s.sensibleJ+s.lostJ)
}

// One kilogram processed at 900 K needs 585000+170000 J. The mixture
// weighs 32+40.37+.75×17/14+4.25 = 77.530714 g. Test no capture,
// full capture and a half-full yield caused by limited pod capacity.
for(const [closed,pod,stored,vented,carbon] of [
 [false,5,0,.077530714286,0],
 [true,5,.077530714286,0,.01101],
 [true,.038765357143,.038765357143,.038765357143,.005505]
]){
 const s={...landed(),mass:201,raw:1,closed}
 s.kit.pod=pod
 enqueue(s,[{action:'heat',temperature:900,watts:500,seconds:2000}])
 advanceSurface(s,2000)
 near(s.raw,0);near(s.residue,.922469285714)
 near(s.cargo,stored);near(s.carbon,carbon);near(s.vented,vented)
 near(s.mass,201-vented);near(s.mass,200+s.residue+s.cargo)
 near(s.removedJ,755000);near(s.heatJ-s.lostJ,s.removedJ)
}

// Given 100, 500 or 1000 J left, the cells deliver .95 of that energy
// before the 533 W requested load can complete its 10-second sample.
for(const [initial,used,loss] of [[100,95,5],[500,475,25],[1000,950,50]]){
 const s={...landed(),mass:201,raw:1,battery:initial}
 enqueue(s,[{action:'heat',temperature:900,watts:500,seconds:10}])
 advanceSurface(s,10)
 assert.equal(s.results[0].reason,'battery')
 near(s.battery,0);near(s.electricJ,used);near(s.rejectedJ,loss)
 near(s.raw,1);near(s.cargo,0)
}
// Cold damage halves the installed pack. Excess stored energy is lost
// exactly once, with 1 kWh = 3.6 MJ. The board still works at 220 K.
for(const [kwh,remaining] of [[.6,1080000],[1.2,2160000],[2.4,4320000]]){
 const s={...landed(),inside:220}
 s.kit.pack=s.battery=kwh*3600000
 advanceSurface(s,1,true)
 assert.equal(s.coldPack,true);assert.equal(s.failure,'')
 near(packLimit(s),remaining);near(s.battery,remaining)
 advanceSurface(s,2,true)
 near(packLimit(s),remaining)
 near(s.battery+s.electricJ+s.rejectedJ,s.kit.pack)
}
console.log('PASS Ryugu oven thermostat, residual heat, venting, discharge and cold pack budgets')
