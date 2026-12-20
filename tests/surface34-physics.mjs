import assert from 'node:assert/strict'
import {shower,fragments,intakeScale} from '../src/discharge-view.mjs'
const close=(actual,expected)=>assert.ok(Math.abs(actual-expected)<1e-10,actual+' ≠ '+expected)

// Apparent volume, not an extra inventory. 25/200 = 1/8, 84.375/200
// = 27/64, 200/200 = 1. Greater stocks stay below the same opening.
for(const [raw,scale] of [[0,0],[25,.5],[84.375,.75],[200,1],[400,1]])close(intakeScale(raw),scale)
// Pair budget per parcel is 16 + 48 × share.
for(const [share,count] of [[0,32],[.25,56],[.5,80],[.75,104],[1,128]])assert.equal(fragments(share),count)

// One parcel with zero seed. For the first pair cos(0) = 1 and sin(0)
// = 0, so horizontal offsets are ±27 mm and ±24t mm. Midpoints follow
// x=−.04t, y=.056t, z=2 − .812t². Vertical extent is limited by the
// distance fallen at .1 s, 0.13t at .5 s, and distance to grate at .95 s.
const p={x:0,y:0,z:2,vx:-.04,vy:.056,kg:1,drop:1,start:0}
const saved=structuredClone(p)
for(const [t,x,y,z,dy,room] of [
 [0,0,0,2,0,0],
 [.1,-.004,.0056,1.99188,.0024,.00812],
 [.5,-.02,.028,1.797,.012,.065],
 [.95,-.038,.0532,1.26717,.0228,.07917],
 [1,-.04,.056,1.188,.024,0]
]){
 const particles=[]
 shower(p,t,128,(...g)=>particles.push(g))
 assert.equal(particles.length,128)
 close(particles[0][0],x+.027);close(particles[0][1],y+dy);close(particles[0][3],1.36)
 let widest=0
 for(let i=0;i<128;i+=2){
  const a=particles[i],b=particles[i+1]
  for(const [j,c] of [x,y,z].entries())close((a[j]+b[j])/2,c)
  close(a[3],b[3])
  widest=Math.max(widest,Math.abs(a[2]-z))
 }
 assert.ok(widest<=room+1e-12&&widest>=room*.99-1e-12)
}
assert.deepEqual(p,saved)
console.log('PASS 34 · falling grain pairs, visual density and grate coverage')
