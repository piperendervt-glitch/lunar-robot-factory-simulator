import assert from 'node:assert/strict'
import {MOON,SUN_RADIUS,sky,horizon,groundTemperature,terrainLight,nextLightChange,
 panel,filmPower,firstMission,flightState,impactOrbit} from '../src/physics.mjs'
import {terrainState,ICE_BASIN,NEAR_ICE,ground,iceGrade,addSoil,excavate} from '../src/terrain.mjs'
import {sunFactor,trackingLight,mirrorBeam,earthVisible} from '../src/solar.mjs'

const world=()=>({terrain:terrainState(),cells:[],equipment:{reactor:1,solar:0}})
const sum=(a,b)=>a.map((v,i)=>v+b[i])
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0)
const deg=Math.PI/180
{
 // A complete sweep of the ridge, followed by winter. Integrate the
 // projected visible disc independently of the station on/off switch.
 function coverage(span){
  let any=0,base=0,mid=0,high=0,samples=0,night=0,longest=0
  for(let t=0;t<span;t+=300){
   const sun=sky(t)
   const a=terrainLight(sun,-2.7,0,3),b=terrainLight(sun,-2.7,0,8)
   assert.ok(sun.vis<=a&&a<=b&&Math.abs(sun.el)<=2.244227*deg)
   samples++
   if(sun.vis){any++;night=0}
   else longest=Math.max(longest,night+=300)
   base+=sun.vis;mid+=a;high+=b
  }
  return {daylight:any/samples,base:base/samples,mid:mid/samples,high:high/samples,longest}
 }
 const summer=coverage(MOON.synodic),annual=coverage(MOON.year)
 assert.ok(summer.daylight>.71&&summer.daylight<.72&&summer.longest===653700)
 assert.ok(summer.base<summer.mid&&summer.mid<summer.high)
 assert.ok(annual.base<summer.base&&annual.high>.73&&annual.longest>summer.longest)
 assert.ok(Math.abs(annual.base-.481)<.001&&annual.longest===1853100)
 console.log('PASS polar ridge: daylight, disc fractions at 0.3 / 3 / 8 m and longest night (s)',summer,annual)
 const dusk=nextLightChange(0),dawn=nextLightChange(dusk)
 assert.ok(sky(dusk-1/30).vis&&!sky(dusk).vis&&sky(dusk).el>0)
 assert.ok(!sky(dawn-1/30).vis&&sky(dawn).vis)
 assert.ok(Math.abs(sky(0).H-sky(MOON.synodic).H+2*Math.PI)<1e-10)
}
{
 const w=world(),sun=sky(0),c={id:1,k:'solar',x:2,y:1,h:1,z:1}
 const lit=trackingLight(w,c,sun),film=sunFactor(w,{...c,k:'film'},sun)
 assert.ok(lit===1&&film>.037&&film<.038&&6*panel({vis:lit})>300*filmPower({vis:1},film))
 const mirror=mirrorBeam(w,{...c,k:'mirror'},sun)
 assert.ok(mirror.kw>1&&mirror.visible===1)
 // Elevation stays positive while the ridge hides the lower station.
 // The elevated tracker sees the Sun first as the shadow recedes.
 assert.equal(sky(1700000).vis,0)
 assert.equal(trackingLight(w,c,sky(1700000)),1)
 assert.equal(trackingLight(w,c,sky(1550000)),0)
 assert.equal(mirrorBeam(w,{...c,k:'mirror'},sky(1550000)).kw,0)
 assert.equal(trackingLight(w,{...c,z:7},sky(1550000)),1)
 assert.ok(earthVisible(w,sun)&&!earthVisible(w,sky(1300000))&&earthVisible(w,sky(1800000)))
 // The same soil database shadows the station and obstructs radio.
 const p={x:-2.7+4*sun.x,y:4*sun.y}
 assert.equal(sky(0,undefined,w).vis,1)
 addSoil(w,p.x,p.y,300,.4)
 assert.equal(sky(0,undefined,w).vis,0)
 assert.deepEqual(sky(0,undefined,w),sky(0,undefined,structuredClone(w)))
 excavate(w,p,300,.4)
 assert.deepEqual(sky(0,undefined,w),sun)
 addSoil(w,-.43+4*sun.earthDir[0],-2.7+4*sun.earthDir[1],600,.4)
 assert.ok(!sky(0,undefined,w).earthVis&&!earthVisible(w,sun))
 console.log('PASS grazing illumination, tracker height, mirror and direct Earth obstruction')
}
{
 const w=world(),{x,y}=ICE_BASIN
 assert.ok(iceGrade(x,y)>.03&&iceGrade(x,y)<.082&&iceGrade(0,0)===0)
 assert.notEqual(iceGrade(x,y),iceGrade(x,y,800))
 for(let a=0;a<360;a+=15){
  const u=x+5*Math.sin(a*deg),v=y+5*Math.cos(a*deg)
  for(let b=0;b<360;b+=10){
   // sin(declination)=sin(lat) sin(el)+cos(lat) cos(el) cos(az).
   // The highest summer limb is lower in the south. The measured
   // deposit is on the surface. A rover can see over a nearby rim.
   const q=Math.cos(MOON.lat)*Math.cos(b*deg),p=-Math.sin(MOON.lat)
   const top=Math.atan2(q,p)+Math.asin(Math.sin(MOON.tilt)/Math.hypot(q,p))+SUN_RADIUS
   assert.ok(horizon(u,v,ground(u,v),b*deg,w)>top)
   const nx=NEAR_ICE.x+3*Math.sin(a*deg),ny=NEAR_ICE.y+3*Math.cos(a*deg)
   assert.ok(horizon(nx,ny,ground(nx,ny),b*deg,w)>top)
   // Check the 0.5 m collector sensor at each of the three mining
   // points separately. Only the ground defines the ice boundary.
   for(const dx of [-2,0,2]){
    const X=NEAR_ICE.x+dx,Y=NEAR_ICE.y
    assert.ok(horizon(X,Y,ground(X,Y)+.5,b*deg,w)>top)
   }
  }
  const sun=sky(0,a*deg,w),K=groundTemperature(sun,x,y,w)
  assert.ok(K>=40&&K<=100)
 }
 assert.ok(groundTemperature(sky(0),1,0,w)>150&&groundTemperature(sky(0),0,0,w)<100)
 // The slope check is independent of the thermal classification.
 for(let d=0;d<26;d+=.5)assert.ok(Math.abs(ground(x-d,y)-ground(x-d-.5,y))<.1)
 console.log('PASS permanent shadow through all azimuths, thermal contrast and traversable rim')
}
{
 for(const [tier,kg] of [['medium',1280],['large',2950],['heavy',4191]]){
  const f=firstMission(tier,kg)
  const before=flightState(f,f.patch.t-.01),after=flightState(f,f.patch.t+.01)
  const at=flightState(f,f.patch.t),end=flightState(f,f.handoff)
  assert.ok(f.valid&&Math.abs(dot(end.pole,end.lunarAxis))<1e-10)
  assert.ok(Math.abs(end.latitude-MOON.lat)<1e-10&&Math.abs(end.longitude-MOON.lon)<.001)
  const mid=sum(before.earth,after.earth)
  assert.ok(mid.every((x,i)=>Math.abs(x-2*at.earth[i])<.0005))
  assert.ok(Math.abs(dot(end.sunlight,end.up)-sky(0).z)<1e-10)
  assert.ok(Math.abs(dot(end.sunlight,end.pole)-sky(0).x)<1e-10)
 }
 const stage=impactOrbit('small',0,0)
 assert.ok(stage.available>stage.required&&stage.mass>0)
 console.log('PASS all first flights cross into a polar frame and finish at the sunlit ridge')
}
