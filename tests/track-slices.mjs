import assert from 'node:assert/strict'
import {printing} from '../src/track-surface.mjs'
import {recentTracks,rememberTracks} from '../src/wheel-marks.mjs'

// A deterministic clock allows one group of eight impressions per draw.
for(const quality of [1,2,3]){
 let ms=0
 const renderer=printing(null,()=>ms+=7),shader={uniforms:{}}
 renderer.bind(shader)
 const terrain={pressure:{},rev:0},goal={x:0,y:0}
 const draw=(paced=true,headset=false)=>renderer.update(terrain.pressure,goal,quality,{terrain},true,headset,paced)
 const image=()=>shader.uniforms.uPrint.value.image.data
 function expected(){
  const instant=printing(),sh={uniforms:{}}
  instant.bind(sh)
  instant.update(terrain.pressure,goal,quality,{terrain})
  return sh.uniforms.uPrint.value.image.data
 }
 function add(start,n){
  const contacts=[]
  for(let i=start;i<start+n;i++){
   terrain.pressure[i]=4000+i
   contacts.push({node:i,x:(i%21-10)*.05,y:Math.floor(i/21)*.08,c:Math.cos(i),s:Math.sin(i)})
  }
  rememberTracks(terrain,[],contacts)
 }
 function dig(i){
  delete terrain.pressure[i]
  terrain.rev++
  rememberTracks(terrain,[])
 }

 add(0,4)
 draw()
 const old=image().slice()
 assert.deepEqual(old,expected())
 add(4,64)
 const batch=expected()
 draw()
 assert.deepEqual(image(),old)
 // Both additions and excavation arrive before the first batch ends.
 dig(5)
 for(let i=0;i<7;i++){
  add(68+i,1)
  draw()
  assert.deepEqual(image(),old)
 }
 draw()
 assert.deepEqual(image(),batch)
 for(let i=0;i<10;i++)draw()
 assert.deepEqual(image(),expected())
 // A pressure change after a stamp does not deepen the old track.
 // Compare each handoff with the synchronous sequence, not a replay
 // that substitutes today's readings for earlier contact pressures.
 const live=printing(),s={uniforms:{}}
 live.bind(s)
 const sync=()=>live.update(terrain.pressure,goal,quality,{terrain})
 sync()
 add(200,64)
 sync();draw()
 add(264,2)
 sync();draw()
 terrain.pressure[264]=23000
 add(266,1)
 sync();draw()
 for(let i=0;i<10;i++)draw()
 assert.deepEqual(image(),s.uniforms.uPrint.value.image.data)
 // A second scoop overlaps older surviving impressions. The local
 // repair must match a fresh raster, including pressure changes.
 dig(25)
 terrain.pressure[26]+=500
 for(let i=0;i<20;i++)draw()
 assert.deepEqual(image(),expected())
 const history=recentTracks.get(terrain.pressure)
 history.first+=10
 history.marks.splice(0,10)
 for(let i=0;i<20;i++)draw()
 assert.deepEqual(image(),expected())
 add(75,60)
 draw()
 // A headset takeover requires the full live map in the first eye.
 draw(true,true)
 assert.deepEqual(image(),expected())
 // Loading another mission cannot publish a queued stamp from this one.
 add(135,72)
 draw()
 renderer.update({},goal,quality,{},true,false,true)
 assert.equal(image().length,1)
}
console.log('PASS bounded tyre raster, atomic publication, overlapping cuts, history rollover and XR handoff')
