import assert from 'node:assert/strict'
import {atlasUV} from '../src/globes.mjs'
import {earthRotation,litField,skyBracket} from '../src/flight-view.mjs'
import {plumeSpread} from '../src/launcher.mjs'
import {spaceSky} from '../src/planets.mjs'
import {EARTH} from '../src/physics.mjs'

const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-10,a+' vs '+b)
// Launch longitude 60° east = π/3. No drift before liftoff. At
// 7.292115 × 10⁻⁵ rad/s the meridian turns through 0.007292115 rad
// in 100 s, 0.07292115 rad in 1,000 s and 0.7292115 rad in 10,000 s.
for(const [time,turn] of [[-3.5,0],[0,0],[100,.007292115],[1000,.07292115],[10000,.7292115]])
 close(earthRotation(time),turn-Math.PI/3)
// West edge at −180°, north at +90°. Every 90° east spans 1/4
// of the width and every 45° south spans 1/4 of the height.
for(const [lon,lat,u,v] of [[-180,90,0,0],[0,0,.5,.5],[90,-45,.75,.75],[180,-90,1,1]]){
 const [x,y]=atlasUV(lon,lat)
 close(x,u);close(y,v)
}
// A full disc filling the view, a half-lit disc at the edge,
// and a half-size fully illuminated disc at centre.
// The latter occupies (1/2)^2 times 3/4 of the linear edge weighting.
close(litField(.5,0,.5,1),1)
close(litField(.5,.5,.5,0),.25)
close(litField(.25,0,.5,1),.1875)
close(litField(.25,.75,.5,1),0)
// At 15 stops the long exposure has 32,768 times the light. In full
// air it retains 7 stops, and at 40% illuminated field 15/3 = 5 stops.
// With the solar disc inside the frame, both shutters match.
close(skyBracket(0,2,1,0),32768)
close(skyBracket(0,2,1,1),128)
close(skyBracket(.4,2,1,0),32)
close(skyBracket(0,.9,1,0),1)
// Relative density 0, 1/16, 1/4 and 1. From 9.70 subtract 0,
// 8.57 × .25, 8.57 × .5 and 8.57 nozzle radii at the tip.
for(const [air,w] of [[0,9.70],[.0625,7.5575],[.25,5.415],[1,1.13]])close(plumeSpread(air),w)

// Bind the CPU references below to the actual GLSL assembled for flight.
const shader=spaceSky({}).mesh.material.fragmentShader.replace(/\s+/g,'')
for(const s of [
 'floatlayer=1.+4000./R;', 'floatcirrus=1.+9600./R;',
 'floatrise=sqrt(incidence*incidence+layer*layer-1.)-incidence;',
 'shade=weather(uSpin*normalize(n+rise*uSun));',
 'floatt=along+sign(9600.-height)*sqrt(max(0.,cirrus*cirrus-b*b));',
 'floatrange=exp2(float(i));',
 'blocked=max(blocked,(h-z)*(255./28.)-range*mu);'
])assert.ok(shader.includes(s),s)

// Straight ray from the ground. In kilometres, the extra squared radius
// for the 4 km layer is 4 × (12,742 + 4) = 50,984. A horizontal ray
// travels sqrt(50,984) km. At 30° use sqrt(3,185.5² + 50,984) − 3,185.5.
// At zenith the distance is exactly the cloud height. Repeat for the
// 9.6 km shell, where the extra squared radius is 122,415.36 km².
for(const [height,distances] of [[4000,[225796.368438,7992.484726,4000]],[9600,[349879.064821,19156.863067,9600]]]){
 const layer=1+height/EARTH.radius
 for(const [i,mu] of [0,.5,1].entries()){
  const rise=Math.sqrt(mu*mu+layer*layer-1)-mu
  const tangent=Math.sqrt(1-mu*mu)
  const chord=-mu+Math.sqrt(layer*layer-tangent*tangent)
  close(rise,distances[i]/EARTH.radius)
  close(chord,distances[i]/EARTH.radius)
 }
}
// 28 positive counts in the height texture represent one texel.
// At sin(elevation) = 1/8, the light ray rises by 1/8, 1/2, 1 and 2
// texels over distances 1, 4, 8 and 16. Past the rim the deficit is 0.
for(const [i,deficit] of [[0,.875],[2,.5],[3,0],[4,0]]){
 const h=188/255,z=160/255
 close(Math.max(0,(h-z)*(255/28)-2**i/8),deficit)
}
console.log('PASS  Globe coordinates, illuminated field, exposure brackets, plumes, cloud paths and lunar shadows')
