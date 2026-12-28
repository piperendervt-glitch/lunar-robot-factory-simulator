// How the eye settles in a lit room. The room's own key is printed as middle
// grey and the view moves it by a share only, so that a dim corner stays
// dimmer than the table under its lamp.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {indoorTarget} from '../src/exposure.mjs'
import {readRoom} from '../src/room-view.mjs'
// One byte is an eighth of a stop, 240 is the Sun on white, 136 000 cd/m².
const view=cd=>{const b=new Uint8Array(4*64);for(let i=0;i<b.length;i+=4)b[i]=Math.round(8*(30+Math.log2(cd/136000)));return b}
const grey=(cd,key,share)=>cd/136000*2**indoorTarget(view(cd),key,share)
const near=(a,b,e,m)=>assert.ok(Math.abs(Math.log2(a/b))<e,m+' '+a)
near(grey(26,26),.18,.07,'the key is middle grey')
// Three stops darker: it prints 3*(1-.35) stops darker, not the same grey.
near(grey(26/8,26),.18/8**.65,.07,'a dark corner stays dark')
near(grey(26*8,26),.18*8**.65,.07,'a pool of light stays light')
assert.equal(indoorTarget(new Uint8Array(256),20),Math.log2(.18*136000/20),'without a reading the key alone counts')
// Every room carries its key, and its lamps have dark places left between.
for(const name of ['home','control','works','dome']){
 const r=await readRoom(readFileSync(new URL('../src/rooms/'+name+'.bin',import.meta.url)))
 assert.ok(r.key>5&&r.key<500,name)
}
