// The Earth test yard against published values and sums done by hand.
import assert from 'node:assert/strict'
import * as E from '../src/earth-env.mjs'
import * as R from '../src/earth-rover.mjs'
import {height,surface,places,lanes,ramps,deck,DECK} from '../src/earth-yard.mjs'
import {wheel} from '../src/physics.mjs'
import {recorder,sheet,sum} from '../src/earth-log.mjs'
const near=(a,b,part,text)=>assert.ok(Math.abs(a-b)<=Math.abs(b)*part+1e-12,`${text}: ${a}, expected ${b}`)

// WGS 84 at the equator, 45° and the pole; ISA; dry air at 15 °C.
near(E.gravity(0),9.780325,1e-6,'gravity 0');near(E.gravity(45),9.806199,1e-6,'gravity 45');near(E.gravity(90),9.832185,1e-6,'gravity 90')
near(E.pressure(0),101325,1e-9,'ISA 0');near(E.pressure(1000),89875,2e-4,'ISA 1000');near(E.pressure(3000),70109,5e-4,'ISA 3000')
near(E.airDensity({pressure:101325,temperature:15,humidity:0}),1.225,2e-4,'dry air')
near(E.airDensity({pressure:101325,temperature:0,humidity:0}),1.2922,2e-4,'freezing air')
near(E.airDensity({pressure:101325,temperature:30,humidity:1}),1.1459,2e-3,'steamy air')
near(E.saturation(20),2338,3e-3,'vapour 20 °C')
// Noon height of the Sun is 90° − latitude ± 23.44°.
const noon=(day,latitude)=>Math.asin(E.sunDirection({day,hour:12,latitude})[2])*180/Math.PI
near(noon(172.6,36),77.44,1e-3,'June noon');near(noon(355.25,36),30.56,2e-3,'December noon');near(noon(81.3,0),90,.01,'March, equator')
assert.ok(E.sunDirection({day:100,hour:8,latitude:36})[0]>0,'morning Sun in the east')
near(E.clearSky(1),1035.1,1e-3,'overhead Sun');near(E.clearSky(.5),487.9,1e-3,'Sun at 30°');assert.equal(E.clearSky(-.1),0)
near(E.cloudFactor(1),.25,1e-9,'overcast');near(E.cloudFactor(.5),.92896,1e-4,'half cloud')
near(E.windAt(6,10),6,1e-9,'wind at 10 m');near(E.windAt(6,.1),2,1e-9,'wind at 10 cm')
{let s=0,q=0;const n=40000;for(let i=0;i<n;i++){const v=E.windVector({wind:6,from:0,gust:1},.1,i*.1);s-=v[1];q+=v[1]**2}
 near(s/n,2,.02,'mean of the gusts');near(Math.sqrt(q/n-(s/n)**2),6/Math.log(1000),.06,'size of the gusts')}
// 12 mm of rain in an hour fills 50 mm with 0.15 pores by 1.6.
near(E.soak(E.environment('rain',{wet:0}),1800),.8,1e-9,'half an hour of rain');assert.ok(E.soak(E.environment('clear',{wet:.5}),3600)<.5)
assert.deepEqual(E.soil('loam',10),E.soil('loam',15));near(E.soil('clay',40).phi,6*Math.PI/180,1e-9,'wet clay')

// By hand, 6.1 N on a 120 × 60 mm wheel in dry sand:
// kc + b kφ = 990 + 0.06 × 1 528 430 = 92 696; √D = 0.34641
// z = (18.3 / (1.9 × 92 696 × 0.34641))^(2/3.2) = 6.33 mm; Rc = 92 696 z^2.1 / 2.1 = 1.07 N
{const s=wheel(6.1,.3,.12,.06,E.soil('sand'));near(s.z,.00633,.01,'sinkage');near(s.Rc,1.065,.02,'compaction')}

const air=E.environment(),still=E.environment('clear',{wind:0})
const run=(p,place,command,time,e=still)=>{const o=R.start({...R.rover,...p},places[place]||place,e);R.advance(o,e,.6);const x=o.pos.slice();o.command=command;R.advance(o,e,time);o.from=x;return o}
const gone=o=>Math.hypot(o.pos[0]-o.from[0],o.pos[1]-o.from[1])
// At rest the wheels carry the weight exactly.
{const o=run({},'start',[0,0],1);near(o.wheels.reduce((s,w)=>s+w.load,0),2.5*E.gravity(36),1e-3,'weight on the wheels');assert.ok(gone(o)<1e-4)}
// Free fall for 0.2 s from 3 m, with and without air.
for(const [e,g] of [[still,E.gravity(36)],[E.moonlike(still),1.624]]){
 const o=R.start(R.rover,[0,0,0],e);o.pos[2]=3;R.advance(o,e,.2);near(3-o.pos[2],g*.02,.01,'fall')}
// Terminal speed of a flat box dropped far up: v² = 2mg/(ρ Cd A).
{const p={...R.rover,mass:.6,wheelMass:.02},s=R.shape(p),o=R.start(p,[0,0,0],still);o.pos[2]=2000;R.advance(o,still,14)
 near(-o.vel[2],Math.sqrt(2*.6*E.gravity(36)/(E.conditions(still).rho*1.05*s.long*s.wide)),.02,'terminal speed')}
// Level concrete: close to the free speed of the motors, 200 rpm × π × 0.12 m.
{const v=R.speed(run({},'concrete',[1,1],4));assert.ok(v>1.15&&v<1.35,'speed on concrete '+v)}
// Sand is slower, uses more current and leaves the rover sunk.
{const a=run({},'concrete',[1,1],5),b=run({},'sand',[1,1],5);assert.ok(gone(b)<gone(a)*.85);assert.ok(b.amps>a.amps*1.3);assert.ok(b.wheels[0].sink>.006)}
// Wet clay slips more than dry clay.
assert.ok(run({},'clay',[1,1],4,E.environment('rain',{wet:1,wind:0})).wheels[0].slip>2*run({},'clay',[1,1],4).wheels[0].slip)
// The ramps. Rubber at 0.6 climbs 30° (tan = 0.577), wet boards at 0.4 do not.
for(const r of ramps){const o=run({},'ramp'+r.angle,[1,1],5);near(o.pos[2],DECK+.085,.02,'top of '+r.angle)}
{const o=run({},'ramp30',[1,1],5,E.environment('rain',{wet:1,wind:0}));assert.ok(o.pos[2]<.6,'wet 30° board')}
// Too weak a motor stalls on the slope it cannot lift. Needed at 20°: 24.5 × sin 20° × 0.06 / 4 = 0.126 N·m.
assert.ok(run({stall:.12,amps:.6},'ramp20',[1,1],5).pos[2]<.6);assert.ok(run({stall:.3,amps:1.2},'ramp20',[1,1],6).pos[2]>.7)
// Tall and narrow, it falls over backwards on a slope past its limit; low, it does not.
{const tall={cg:.3,stall:2,amps:7},lim=R.tipping({...R.rover,...tall}).back;assert.ok(lim<20)
 const up=o=>R.matrix(o.q)[8]
 assert.ok(up(run(tall,'ramp30',[1,1],3))<.3,'tips over');assert.ok(up(run({},'ramp30',[1,1],1.5))>.8)}
// Wind: a gale at 10 m is only a third as strong at the height of the rover.
{const o=run({},'start',[0,0],20,E.environment('gale'));assert.ok(gone(o)<.01,'holds in a gale')}
{const o=run({mass:.7,wheelMass:.05},[0,0,90],[0,0],10,E.environment('gale',{wind:60,gust:0}));assert.ok(gone(o)>.3,'a light one is blown away')}
// The Moon: a sixth of the weight on the same wheels, and more slip.
{const o=run({},'sand',[1,1],5,E.moonlike(still));near(o.wheels.reduce((s,w)=>s+w.load,0),2.5*1.624,.05,'weight on the Moon');assert.ok(o.wheels[0].slip>run({},'sand',[1,1],5).wheels[0].slip)}
// Energy: what left the battery is volts × amps, and it runs down as rated.
{const o=run({wattHours:3},'start',[0,0],0),e=still;R.advance(o,e,60);near(o.used,5*60.6,.01,'electronics');near(1-o.charge,o.used/(3*3600),.06,'charge')}
// The record: 50 rows a second, every row as long as its heading, and sums that fit.
{const o=R.start(R.rover,places.concrete,still),log=recorder();log.begin(still,R.rover);o.command=[1,1]
 for(let i=0;i<200;i++){R.advance(o,still,.02);log.take(o)}
 const lines=sheet(log).trim().split('\r\n'),n=lines[2].split(',').length,s=sum(log)
 assert.equal(log.rows.length,200);assert.ok(lines.slice(2).every(l=>l.split(',').length===n));assert.ok(lines[1].includes('mass=2.5'))
 near(s.way,s.straight,.01,'a straight run');assert.ok(s.top>1.1&&s.energy>20)}
// The same drive twice is the same drive, however the time is cut.
{const a=run({},'dune',[1,.8],3,air),b=R.start(R.rover,places.dune,air);R.advance(b,air,.6);b.command=[1,.8];for(let i=0;i<300;i++)R.advance(b,air,.01);assert.deepEqual(a.pos.map(x=>+x.toFixed(4)),b.pos.map(x=>+x.toFixed(4)))}
// Nothing blows up anywhere in the yard, at the extremes of every part.
for(const k of Object.keys(places))for(const p of [{},{mass:20,wheel:.3,width:.15,base:.6,track:.6,cg:.35,stall:5,amps:15},{mass:.5,wheel:.06,width:.02,base:.1,track:.12,cg:.03,wheelMass:.02,stall:.05,amps:.3}]){
 for(const e of [air,E.environment('snow'),E.environment('gale',{wind:40}),E.moonlike(air)]){
  const o=run(p,k,[1,.7],3,e);assert.ok(o.pos.every(Number.isFinite)&&o.pos[2]>-.6&&o.pos[2]<3&&Math.hypot(...o.vel)<12,k+' '+JSON.stringify(p)+' '+e.weather+' '+o.pos)}}
for(const [i,k] of lanes.entries())assert.equal(surface(8,-5+2*i),k)
assert.equal(height(0,0),0);near(height((deck.x0+deck.x1)/2,-3),DECK,1e-9,'deck')
console.log('Earth test yard: gravity, air, sun, wind, soils and rover agree with the reference values')
