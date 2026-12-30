// Use the actual baked palette and geometry metadata. No renderer required.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {substrates,scanStock} from '../src/scan-assets.mjs'
import {cabinSurface,cabinWear} from '../src/cabin-finish.mjs'
import {useOf,wearCode} from '../src/room-finish.mjs'
import {pictureList} from '../src/room-pictures.mjs'
const header=name=>{
 const bytes=gunzipSync(readFileSync(new URL('../src/rooms/'+name+'.bin',import.meta.url)))
 return JSON.parse(bytes.toString('utf8',4,4+bytes.readUInt32LE(0)))
}
const cabin=header('cabin'),changed=new Map()
for(const item of cabin.finishes){
 const before=structuredClone(item),f=cabinSurface(Object.freeze(item))
 assert.deepEqual(item,before)
 if(item===f)continue
 assert.ok(!f.glow&&!f.two&&f.name===item.name)
 assert.ok(useOf(f.name,cabin.wear)[3]>0)
 assert.ok(f.rgb.every(v=>v>0&&v<=.85)&&f.rough>=.05&&f.rough<=1&&f.metal>=0&&f.metal<=1)
 assert.ok(scanStock[substrates[f.scan]]?.tile)
 assert.notEqual(substrates[f.scan],'Fabric019','extra strap upload is optional')
 changed.set(f.name,f)
}
for(const name of ['navy','oat','carpet','rust','moss']){
 const f=changed.get(name)
 assert.equal(substrates[f.scan],'Fabric048')
 assert.notEqual(f.grain,5)
}
assert.deepEqual([...new Set([...changed.values()].map(f=>f.grain))].sort((a,b)=>a-b),[0,8,9,10,11,12])
for(const name of ['cabin','works','control','home','bridge','dome']){
 assert.ok(header(name).finishes.every(f=>f.grain<8),'reserved cabin grains in '+name)
}
assert.ok(wearCode.includes(cabinWear))
assert.doesNotMatch(cabinWear,/texture\w*\(|gl_FragCoord|cameraPosition|\btime\b/)
// Signs are static canvas artwork, with a seat number that matches its bay.
for(const p of cabin.pictures.filter(p=>/^(ROW\d|S04|S04EXIT)$/.test(p.name))){
 const text=[]
 const canvas={
  measureText(s){return {width:s.length*parseFloat(this.font.split(' ')[1])}},
  fillText(s){text.push(s)},fillRect(){}
 }
 assert.equal(pictureList[p.name](canvas,p.w*1300,p.h*1300),undefined)
 const key=p.name.startsWith('ROW')?'0'+p.name.slice(3):p.name==='S04'?'S04':'EXIT'
 assert.ok(text.some(t=>t.includes(key)),p.name)
}
console.log('PASS cabin palette, common scans, filtered details and fixed seat and hatch signs')
