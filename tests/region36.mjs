import assert from 'node:assert/strict'
import {init} from '../src/sim.mjs'
import {fieldLaunch} from '../src/field.mjs'
import {presets} from '../src/manifest.mjs'
import {earthDisplay} from '../src/earth.mjs'
import {atlasPlaces} from '../src/atlas-terrain.mjs'
import {groundObservation} from '../src/atlas-route.mjs'
import {surveyed} from '../src/lola.mjs'
import {regionPlaces} from '../src/region.mjs'
import {guideList,possibilities} from '../src/explore.mjs'

// A guide bookmark neither moves the rover nor discloses observations
// absent from a downlink packet. Keep the map's original place order.
for(const preset of ['intro','standard','realistic']){
 const w=fieldLaunch(init({...presets.standard,realism:{preset}}))
 assert.equal(w.realism.battery,preset==='realistic')
 const display=earthDisplay(w)
 for(const ja of [false,true]){
  const D=(en,jp)=>ja?jp:en,before=JSON.stringify(display)
  const list=regionPlaces(display,D),old=atlasPlaces(display,D)
  assert.deepEqual(list.slice(0,old.length).map(({help,...p})=>p),old)
  assert.equal(list.length,old.length+3)
  assert.ok(list.every(p=>surveyed(p.x,p.y)&&p.span>0&&p.name&&p.help))
  const ui={D,key:k=>k,txt:k=>k,button:(key,text)=>'['+key+']'+text}
  const cards=possibilities(display,0,ui).filter(p=>p.id.startsWith('area'))
  const pin=({x,y,name,help,span})=>({x,y,name,help,span})
  assert.deepEqual(cards.map(pin),list.map(pin))
  const guide=guideList(display,0,ui)
  assert.ok(guide.includes(D('Visit on map','行ってみる（地図）')))
  for(const p of cards)assert.ok(guide.includes('[pin:'+p.id+']')&&guide.includes(p.name))
  const [radio,temp,slope]=list.slice(-3)
  if(display.terrain.estimated){
   for(const p of [radio,temp,slope])assert.equal(p.help,D('No local readings received.','現地の観測値は届いていません。'))
  }else{
   assert.equal(groundObservation(w,radio,true).visible,false)
   assert.ok(radio.help.includes(D('Terrain','地形')))
   assert.ok(radio.help.includes(D('Radio outages are off','今の設定では通信は切れません')))
   const surface=groundObservation(w,temp),hill=groundObservation(w,slope)
   assert.ok(temp.help.includes(Math.round(surface.kelvin)+' K'))
   assert.ok(slope.help.includes((100*hill.grade).toFixed(1)+'%'))
   assert.ok(hill.grade>.15&&hill.grade<.2)
  }
  assert.equal(JSON.stringify(display),before)
 }
 assert.equal(w.rovers[0].goal,null)
}
const radioOn=fieldLaunch(init({...presets.standard,realism:{preset:'intro',radio:true}}))
for(const ja of [false,true]){
 const D=(en,jp)=>ja?jp:en
 assert.ok(regionPlaces(earthDisplay(radioOn),D).at(-3).help.includes(D('relay signals','中継')))
}
console.log('PASS 36 guide landmarks use surveyed positions, preserve radio limits and issue no commands')
