// Surfaces of the rooms: every finish knows how it wears, every flat face
// knows its place on its sheet, and the photographs arrive in a headset.
import assert from 'node:assert/strict'
import {readFileSync,statSync} from 'node:fs'
import {readRoom} from '../src/room-view.mjs'
import {useOf,kind,wearCode,wearFunctions} from '../src/room-finish.mjs'
import {scanLevel} from '../src/scan-assets.mjs'
const at=f=>new URL('../src/rooms/'+f,import.meta.url)
const luminous=f=>f.glow?.some(v=>v>0)
for(const name of ['home','control','works','dome']){
 const r=await readRoom(readFileSync(at(name+'.bin'))),{plate,plates,position,index}=r
 assert.ok(statSync(at(name+'-cove.webp')).size>5000,name+' has its map of corners')
 // Leaves, lamps and food carry no wear. Everything a hand can touch does.
 const bare=r.finishes.filter(f=>!luminous(f)&&!useOf(f.name)[3]).map(f=>f.name)
 for(const f of ['enamel','floor','steel','rubber','bamboo','glass','stainless','chrome'])assert.ok(!bare.includes(f),name+' '+f)
 assert.ok(r.pane>0&&r.pane<=index.length&&r.pane%3===0,name+' keeps clear glass last')
 assert.ok(r.envs.length>=1&&r.envs.length<=3)
 for(const e of r.envs)for(let k=0;k<3;k++)assert.ok(e.at[k]>r.envs[0].box[0][k]&&e.at[k]<r.envs[0].box[1][k],name+' picture taken indoors')
 if(r.floor)assert.ok(r.finishes.some(f=>f.name===r.floor),name+' has the floor it mirrors')
 // A corner lies on its plate: 0..w and 0..h, to the grain of a position.
 const step=i=>r.lo[i]!==undefined?r.size[i]/65535:0
 let n=0,out=0
 for(let i=0;i<plate.length;i+=7){
  const q=plate[i]*8;if(!q)continue
  assert.ok(q+8<=plates.length)
  const p=[0,1,2].map(k=>r.lo[k]+position[3*i+k]*step(k)-plates[q+k]),w=plates[q+3],U=plates.slice(q+4,q+7),h=plates[q+7]
  assert.ok(w>0&&h>0&&Math.abs(Math.hypot(...U)-1)<1e-3,name)
  const u=p[0]*U[0]+p[1]*U[1]+p[2]*U[2],v=Math.sqrt(Math.max(0,p[0]**2+p[1]**2+p[2]**2-u*u))
  n++;if(u<-.004||u>w+.004||v>h+.004)out++
 }
 if(process.env.SHOW)console.log(name,plates.length/8,'plates',n,'corners read',out,'outside; without wear:',bare.join(' '))
 assert.ok(n>300,name+' has flat faces');assert.ok(out<n*.01,name+' '+out+' of '+n+' corners off their plate')
}
// A quiet room wears less than a workshop, and no finish wears past its limit.
assert.ok(useOf('enamel',.45)[0]<useOf('enamel',1)[0])
for(const k of Object.values(kind))assert.ok(k>0&&k<10)
assert.equal(useOf('no such finish')[3],0)
assert.ok(!/undefined|NaN/.test(wearCode+wearFunctions))
// Outdoors the headset still does without the photographs.
assert.equal(scanLevel({level:'high',tourVR:true}),false)
assert.equal(scanLevel({level:'high'}),true)
