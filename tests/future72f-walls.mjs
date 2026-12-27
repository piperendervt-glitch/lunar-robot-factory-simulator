import assert from 'node:assert/strict'
import * as T from 'three'
import {SENSOR} from '../src/exposure.mjs'
import {wallVolume,exits} from '../src/future-wall-light.mjs'

// A 6 m square absorbing 90% of sunlight, seen on axis from 24 m.
// The sun's cosine is 5/9, giving 2 m² of effective projected area.
const patch={x:520,y:-2000,z:-184,nx:1,ny:0,nz:0,area:36,flux:2}
const hall={x:552,y:-2000,z:-200,length:12,width:16,height:24}
const plan={hall,homes:[],greenhouses:[],terraces:[]}
const survey={image:{data:new Float32Array(512*640*4).fill(-204)}}
function probe(patches,terraces=[]){
 const map=wallVolume({...plan,terraces},patches,survey)
 const {width,height,data}=map.image
 const i=4*(36+width*(19+height*4))
 const lux=k=>136000*T.DataUtils.fromHalfFloat(data[i+k])/SENSOR
 const axes=[lux(0),lux(1),lux(2),lux(width*2),lux(width*2+1),lux(width*2+2)]
 map.dispose()
 return axes
}
const e=probe([patch])
const expected=136000*2/(Math.PI*24**2+36)
assert.ok(Math.abs(e[3]-expected)<.2)
assert.deepEqual(e.slice(0,3),[0,0,0])
assert.deepEqual(e.slice(4),[0,0])
const dark=[0,0,0,0,0,0]
assert.deepEqual(probe([{...patch,nx:-1}]),dark)
assert.deepEqual(probe([{...patch,flux:0}]),dark)
const obstructor={...hall,x:532,width:8}
assert.deepEqual(probe([patch],[obstructor]),dark)
assert.deepEqual(probe([patch],[{...obstructor,height:6}]),e)
assert.equal(exits([{lift:0}]).length,0)
const door=lift=>exits([{x:520,y:-2000,z:-196,d:14,lift}])[0]
assert.equal(door(2).flux*2,door(4).flux)
assert.ok(door(4).flux*136000<192000*.18)
const [hangar]=exits([],[{...hall,width:32,hangar:true}])
assert.equal(hangar.area,29*15)
const reflected=5*90000*.18*435/(2*(435+44*15))
assert.ok(Math.abs(hangar.flux*136000-reflected)<.01)
console.log('Inter-wall reflection, facing and blocked',e[3].toFixed(2),'lx')
