import assert from 'node:assert/strict'
import {gravity,RYUGU,spin,heatLoss,heatRequired,products,optics,restraint,rebound,
 panelTemperature,createSurface,surfaceCommand,advanceSurface} from '../src/ryugu-surface.mjs'

const near=(a,b,e=1e-9)=>assert.ok(Math.abs(a-b)<e,a+' vs '+b)
// At rho=1190, M(450)=4π·450³·1190/3=4.54e11 kg. At the same
// density and period both g and escape speed scale linearly with R.
for(const [r,g,eq,v] of [[225,.07485552,.06308249,.18353469],
 [450,.14971103,.12616498,.36706938],[900,.29942207,.25232995,.73413876]]){
 const q=gravity(r,1190,27468)
 near(q.g*1000,g,1e-8);near(q.effective*1000,eq,1e-8);near(q.escape,v,1e-8)
}
// Eastward quarter circumference, one quarter turn of retrograde
// rotation, and equal contributions of opposite sign.
for(const [x,t,a] of [[225*Math.PI,0,Math.PI/2],[0,6869.358,-Math.PI/2],[225*Math.PI,6869.358,0]])
 near(spin({t,x}),a)

// m v²/2 in the spring with 20% efficiency, supplied through a 95%
// discharge path. Δv=20 mm/s for contact.
// The propellant fraction is 1-exp[-.02/(420·9.80665)].
for(const mass of [100,200,400]){
 const s=createSurface({time:0,mass,fuel:2})
 assert.ok(surfaceCommand(s,'touch'))
 near(s.spent,mass*4.85578e-6,1e-8)
 advanceSurface(s,1000)
 const before=s.battery,load=s.electricJ,waste=s.rejectedJ
 assert.ok(surfaceCommand(s,'hop'))
 near(s.electricJ-load,s.mass*.00689)
 near(before-s.battery,s.mass*.00689/.95)
 near(s.rejectedJ-waste,s.mass*.00689*.05/.95)
}

// At t=0 the reference meridian is in shadow. A 2 m² insulated hull
// facing S(t) loses .06σ(293⁴−S⁴) at each midpoint. Add 8 W
// receiver and 25 W cooler, then divide by .95 for cell withdrawal.
for(const [dt,thermal,used,drain] of [
 [60,746.349742111,2726.349742111,2869.841833801],
 [300,3739.869148531,13639.869148531,14357.756998453],
 [1800,22679.711202886,82079.711202886,86399.696003037]
]){
 const s={...createSurface({time:0,mass:400,fuel:2}),phase:'landed',z:0}
 advanceSurface(s,dt,true)
 near(s.solarJ,0);near(s.inside,293)
 near(s.leakJ,thermal);near(s.heaterJ,thermal)
 near(s.electricJ,used);near(4320000-s.battery,drain,1e-8)
 near(s.rejectedJ,drain-used,1e-8)
}
// C=(78+24)×900 = 91800 J/K. Add C×.01/60=15.3 W for a
// small deficit, otherwise cap boost at .06σ×293⁴=25.074566664 W.
// At 292 and 260 K the boost recovers 25.074566664×60/C K.
for(const [inside,leak,heat,after,drain] of [
 [292.99,12.435739395,27.735739395,293,3835.941435455],
 [292,12.098595947,37.173162611,292.016388606,4431.989217537],
 [260,2.911944678,27.986511343,260.016388606,3851.779663746]
]){
 const s={...createSurface({time:0,mass:400,fuel:2}),phase:'fixed',fixed:true,z:0,inside}
 advanceSurface(s,60,true)
 near(s.leakJ/60,leak);near(s.heaterJ/60,heat)
 near(s.inside,after);near(4320000-s.battery,drain,1e-8)
}
// During station keeping no work heating is needed above 140 K.
// T=293−Q(S)×dt/91800. Load 33 W, withdrawal 33/.95 W.
for(const [dt,inside,drain] of [
 [1,292.999864570,34.736842105],[30,292.995936021,1042.105263158],[60,292.991869829,2084.210526316]
]){
 const s=createSurface({time:0,mass:400,fuel:2})
 advanceSurface(s,dt,true)
 near(s.solarJ,0);near(s.heaterJ,0);near(s.inside,inside)
 near(4320000-s.battery,drain,1e-8)
}
// Flat, constant-g estimate at the new 503.44 m equator: 2v/g, g = 92.177 µm/s².
// The solver also has varying gravity, rotation, and one-second contacts.
for(const [vz,time] of [[.005,108.49],[.01,216.97],[.02,433.95]]){
 const s={...createSurface({time:0,mass:400,fuel:2}),phase:'hop',z:0,vz}
 while(s.phase==='hop'&&s.t<500)advanceSurface(s,s.t+1)
 near(s.t,time,1+time*.01);assert.equal(s.phase,'landed')
}
// Beyond pad stroke velocity, halve vertical speed. The surface already
// contributes .11512 m/s to the inertial escape criterion.
for(const [v,b,lost] of [[.02,0,false],[.65,.325,false],[.66,.33,true],[.7,.35,true],[.71,.355,true],[1,.5,true]]){
 const q=rebound(0,-v)
 near(q.up,b);assert.equal(q.escape,lost)
}
// Unlatched, one 12 t boulder, and a massive boulder with jaw slip:
// F = 1 + c·.06 + .5·dm/dt; the jaw preload gives .5·40 = 20 N.
for(const [fixed,kg,c,flow,hold,cut] of [[false,12000,.5,.02,.04,1.04],
 [true,12000,.5,.02,1.29612417645,1.04],[true,200000,1,.08,18.77540294082,1.1],[true,240000,1,.08,20.04,1.1]]){
 const f=restraint(.04,fixed,kg,c,flow)
 near(f.hold,hold);near(f.reaction,cut)
}
near(RYUGU.effective*12000,1.10612417645)

// 1 au, 2 au and shadow. North component 0, east:up=1.26:.76
// makes the optical path perpendicular to the ray. cos incidence=1/√2.
// Light momentum is E/c, effective area 1 + 6·1.12 + 4·1.82/√2.
const d=Math.hypot(.76,1.26)
for(const [flux,PV] of [[1361,355.82603319862],[340.25,83.669148036914],[0,0]]){
 const o=optics({up:.76/d,east:1.26/d,north:0,flux},.045,true)
 near(o.solar,PV);near(o.beam,flux*1.968/Math.SQRT2)
 near(o.pressure*1e6,flux*(7.72+7.28/Math.SQRT2)/299.792458)
}
// At T=300 K the night screen conductance is
// .012·σ·550·(90000+62500) W/K. Start, one and two half-times.
const half=25200*Math.LN2/(.012*5.670374e-8*550*152500)
for(const [t,T] of [[0,300],[half,275],[2*half,262.5]])near(panelTemperature(300,0,t),T)
// Radiation through the insulated retort. At twice the background
// temperature the net flux is 15 times the reference value.
for(const [T,w] of [[250,0],[500,3.322484765625],[750,17.71991875],[900,36.981824829625]])
 near(heatLoss(T),w)

// Dry feed takes (900−250)·900=585 kJ/kg sensible, 170 kJ/kg release.
// 1 kg yields 32 g H₂O, 40.37 g CO₂, 0.75·17/14 g NH₃ and 4.25 g H₂S.
for(const [kg,J,water,carbon,nitrogen,sulfur,gas] of [
 [1,755000,.032,.01101,.00075,.004,.077530714286],
 [10,7550000,.32,.1101,.0075,.04,.775307142857],
 [18,13590000,.576,.19818,.0135,.072,1.395552857143]
]){
 near(heatRequired(kg),J)
 const q=products(kg)
 near(q.water,water);near(q.carbon,carbon);near(q.nitrogen,nitrogen)
 near(q.sulfur,sulfur);near(q.cargo,gas);near(q.residue,kg-gas)
}
console.log('PASS Ryugu gravity, spin, hops, rebound, recoil, light pressure and retort budgets')
