import assert from 'node:assert/strict'
import {relayOrbit,relayPeriod,chordHeight,flightTicks} from '../src/radio.mjs'

{
 const near=(value,want,eps=1e-9)=>assert.ok(Math.abs(value-want)<eps,value+' ≠ '+want)
 // Circular orbit r = 1737.4 + 1000 = 2737.4 km, GM = 4902.8 km³/s².
 // 2π sqrt(2737.4³ / 4902.8) = 12851.836 s.
 near(relayPeriod,12851.836,.001)
 // Zenith, 1/4 and 1/2 orbit. At quadrature the legs of the triangle
 // are 2737.4 and 1737.4 km, hence 3242.20874 km and -32.402882°.
 // At opposition the path is 1000 + 2 × 1737.4 = 4474.8 km.
 for(const [phase,metres,elevation,earth] of [
  [0,1000000,90,true],[.25,3242208.74,-32.402882,true],[.5,4474800,-90,false]
 ]){
  const q=relayOrbit(phase*relayPeriod,[0,0,1])
  near(q.range,metres,.01)
  near(q.elevation*180/Math.PI,elevation,1e-6)
  assert.equal(q.earth,earth)
 }
 // Chord between heights 1 m and 3 m spanning 2000 m. At 1/4 and
 // 3/4 subtract 500 × 1500 / 3474800 = 0.21583976 m. At halfway
 // subtract 1000² / 3474800 = 0.28778635 m.
 for(const [u,h] of [[.25,1.28416024],[.5,1.71221365],[.75,2.28416024]])
  near(chordHeight(1,3,u,2000),h,1e-8)
 // Light travels 299792458 m in exactly 30 ticks, 384400000 m in
 // 38.47 ticks (round upward to 39). Relay forwarding adds three ticks.
 assert.equal(flightTicks(299792458),30)
 assert.equal(flightTicks(384400000),39)
 assert.equal(flightTicks(384400000,true),42)
 console.log('PASS lunar relay orbit, occultation, curved surface chords and signal time')
}
