import assert from 'node:assert/strict'
import {fastReach,scour,intercept,screenSlope} from '../src/deposition.mjs'
import {embankment} from '../src/apron.mjs'
import {spectralError} from '../src/prospecting.mjs'
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-9,a+' != '+b)

// z = a d - g d² / (2 v²) returns to level at 2 a v² / g.
// With g = 1.624 and a = .812 this gives v² metres.
close(fastReach(1,.812),1)
close(fastReach(2,.812),4)
close(fastReach(4,.406),8)

// 4 m at 4 m/s takes 1 s. A .406 initial slope raises the
// stream 1.624 m, then gravity subtracts .812 m. At this apex
// dz/dr = 0. The slope interval of a .4 m face is .356 … .456.
const args={kg:32*Math.PI,d:4,v:4,a:1,z:.812,height:.4,area:1,normal:[1,0,0],ux:1,uy:0,limit:8}
const full=intercept(args)
// Facing area × mass / (2π × 4² × 1) = 1 kg. K = 1 × 4² / 2 J.
close(full.caught,1);close(full.tau,.01);close(full.energy,8);close(full.damage,.6321205588285577)
// At the apex even the largest plate seen edge-on intercepts nothing.
const edge=intercept({...args,normal:[0,0,1],area:6})
close(edge.caught,0);close(edge.energy,0);close(edge.damage,0)
// Double d and quadruple z for the second apex. One fourth the
// density, twice the area, giving .5 kg at 8 J/kg and 2 J/m².
const far=intercept({...args,d:8,z:3.248,area:2})
close(far.caught,.5);close(far.energy,4);close(far.tau,.0025);close(far.damage,.2211992169285951)
// A crest cutting off the middle slope at .406 leaves .05 of
// the .1 interval, its centre .025 above the horizontal at arrival.
const half=intercept({...args,low:.406})
close(half.fraction,.5);close(half.caught,.5);close(half.energy,4.0025)
close(intercept({...args,low:.456}).caught,0)
close(intercept({...args,low:.40}).fraction,.56)
// On the undisturbed flat patch z = 0 at every sample. The largest
// threshold is at the last s before d, g s/(2v²) = .05075 s.
for(const [d,low] of [[.25,.01015],[.35,.015225],[.45,.0203]])
 close(screenSlope({}, {x:-3,y:0,z:0},1,0,d,4),low)

// A complete apron retains 4% of the emission. A nozzle centred
// on its top edge samples 23 directions above the upper edge and
// two boundary rays excluded by the half-open tile convention.
const site={x:0,y:0,tier:'small'},p={...site,tiles:9},w={aprons:[p]}
close(scour(w,site),.04)
close(scour(w,{...site,x:4}),1)
p.damage=true;close(scour(w,site),1)
p.damage=false;p.tiles=0;close(scour(w,site),1)
p.tiles=9;close(scour(w,{...site,y:1.8}),.54)

// North from (0,−20) the crest lies at −12.8. First and last
// pits are at 7.2 ± 3.9 m forward, 4.5 m east.
const first=embankment({x:0,y:-20},0),last=embankment({x:0,y:-20},3)
close(first.cut.x,4.5);close(first.cut.y,-16.7);close(last.cut.y,-8.9)
close(first.fill.y,-12.8);close(last.fill.x,.18);close(first.to.y,-11.85)
// 75% aperture loss leaves one quarter of the signal, doubling
// the error. A dose of 100 ln 2 doubles it again. A grazing beam
// uses sqrt(.001), even for slightly negative centre elevation.
close(spectralError(0,false,1,1,.75),2)
close(spectralError(4000,true,1,1,.75,100*Math.LN2),11.2)
close(spectralError(0,false,1,-.01),31.622776601684)
console.log('PASS plume trajectories, angular screening, face projections, paving and earthwork geometry')
