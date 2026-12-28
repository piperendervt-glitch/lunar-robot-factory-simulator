import assert from 'node:assert/strict'
import {surveyWorker} from '../src/future-survey-worker.mjs'
import {copyBeds} from '../src/future-beds.mjs'
import {looseBed,fragmentBed,impactBed,granuleBed,rollingBed,fragmentShadows,hiddenFraction} from '../src/future-road.mjs'
import {ejectaBed} from '../src/future-ejecta.mjs'

// Emulate the actual transfer, including detachment of the worker buffers.
let packet
const worker={postMessage(data,transfer){
 packet=structuredClone(data,{transfer})
 if(transfer)for(const buffer of transfer)assert.equal(buffer.byteLength,0)
}}
surveyWorker(worker)
assert.equal(packet.ready,true)
worker.onmessage({data:{beds:true}})
// 384 samples, 16 texels of periodic overlap at each end, eight RGBA8
// maps. 416*416*8*4 = 5,537,792 bytes. 24 m over 384 pixels = 6.25 cm.
assert.equal(packet.beds.data.length,5537792)
assert.equal(packet.beds.cover.length,256)
assert.equal(packet.beds.coarse.length,36)
const w=469,start=17,row=7,n=416
const blank=()=>new Uint8Array(w*(start+n*8+1)*4).fill(43)
const image=blank(),fallback=blank(),expected=blank()
copyBeds(image,w,start,row,packet.beds)
copyBeds(fallback,w,start,row)
// Direct strided writes, including the unoccupied right margin. Compare
// with the packed rows returned by the worker and the synchronous path.
const cover=hiddenFraction(fragmentShadows(expected,w,start,looseBed(),true))
for(let i=0;i<256;i++)expected[4*(i+row*w)]=cover[i]
fragmentShadows(expected,w,start+n,fragmentBed(true),true)
fragmentShadows(expected,w,start+n*2,impactBed(),true)
fragmentShadows(expected,w,start+n*3,impactBed(3),'walls')
fragmentShadows(expected,w,start+n*4,granuleBed(),true)
fragmentShadows(expected,w,start+n*5,rollingBed(),'rolls')
const field=ejectaBed()
fragmentShadows(expected,w,start+n*6,field.hollows,'ejecta')
fragmentShadows(expected,w,start+n*7,field.z,'ejecta')
assert.deepEqual(image,expected)
assert.deepEqual(fallback,expected)
assert.deepEqual(packet.beds.coarse,field.coarse)
assert.equal(packet.beds.coarse.flat().length,field.stones.filter(p=>p.d>=.25).length)
console.log('PASS eight identical bed maps, transferred and local, indexed stones',field.coarse.flat().length)
