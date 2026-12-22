import assert from 'node:assert/strict'
import {automatic,levels,manualLevels,photoOptions,preferences,preset} from '../src/graphics.mjs'

assert.equal(photoOptions[8],'weathering')
for(const level of manualLevels){
 const g=preset(level)
 assert.equal(g.weathering,level==='photoreal')
 const custom=preferences({...g,preset:'custom',weathering:true})
 assert.equal(custom.weathering,level==='photoreal')
 assert.equal(preferences({level,preset:'auto',weathering:true}).weathering,false)
}
for(const ms of [0,9,12,12.1,18,18.1,28,28.1,100]){
 const level=automatic(ms)
 assert.ok(levels.includes(level))
 assert.equal(preset(level,true).weathering,false)
}
console.log('PASS 52 · dust and wear only in manual Photoreal, excluded from automatic selection and VR')

// Legacy custom profiles can be based on Photoreal itself. Preserve the
// other eight controls even when their values differ from the preset.
const custom={...preset('photoreal'),preset:'custom',photoFinish:false,scale:104}
const legacy={...custom}
delete legacy.weathering
const read=g=>preferences(JSON.parse(JSON.stringify(g)))
assert.deepEqual(read(legacy),{...custom,weathering:false})
for(const invalid of [1,'true',null])assert.deepEqual(read({...legacy,weathering:invalid}),{...custom,weathering:false})
for(const weathering of [true,false]){
 const saved={...custom,weathering}
 assert.deepEqual(read(saved),saved)
}
assert.deepEqual(read({level:'photoreal',preset:'photoreal'}),preset('photoreal'))
console.log('PASS 52 · old custom graphics keep weathering off, explicit options survive a settings round trip')
