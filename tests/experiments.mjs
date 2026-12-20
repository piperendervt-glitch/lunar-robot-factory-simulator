import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {init} from '../src/sim.mjs'
import {alignment} from '../src/elements.mjs'
import {experimentPanel,benchResults,exportNotes} from '../src/experiments.mjs'
import {pages,guide} from '../src/experiment-guides.mjs'
import {validateMeasurements,notesKey,readNotes,saveNotes} from '../src/experiment-values.mjs'
import {sheetsFile,sheets} from './experiment-sheets.mjs'

const w=init(),before=JSON.stringify(w),unchanged=alignment()
for(const [id,values] of [
 ['lvdt',{sensitivity:'2.5 mV/mm'}],['lvdt',{sensitivity:'2.5'}],['lvdt',{range:9}],
 ['relay',{volts:-1}],['relay',{resetVolts:6}],['relay',{ms:'0.012'}],['relay',{ms:'12ms'}],
 ['relay',{volts:true}],['relay',{ohms:199}],['core',{integral:'0.4 V s'}],
 ['core',{threshold:'.044'}],['core',{integral:'1e99'}],['core',{integral:'3,5'}],
 ['core',{threshold:NaN}],['core',{threshold:Infinity}],['core',{threshold:{}}],
 ['amp',{zero:0,middle:.2,current:10}],['amp',{zero:0,middle:.2,current:20,full:.4}],
 ['amp',{zero:0,middle:.2,current:10,full:.51}]
]){
 assert.ok(!validateMeasurements(id,values).ok)
 assert.throws(()=>benchResults(id,values),RangeError)
}
assert.deepEqual(validateMeasurements('lvdt',{range:'  ',sensitivity:' .02 ',extra:9}).values,{sensitivity:.02})
assert.ok(!benchResults('lvdt',{range:1}).measured.ok)
assert.ok(!benchResults('core',{integral:.2}).measured.ok)
assert.ok(benchResults('core',{integral:.4,threshold:39}).measured.ok)
assert.ok(!benchResults('core',{integral:.4,threshold:45}).measured.ok)
assert.ok(!benchResults('core',{integral:0}).measured.ok)
for(const id of pages){
 const b=benchResults(id,{})
 assert.deepEqual(b.measured,b.reference)
 for(const ja of [true,false]){
  const html=experimentPanel({ja},id)
  assert.match(html,/class="ex-circuit"/)
  assert.match(html,/data-ex-field/)
  assert.doesNotMatch(html,/undefined|NaN|Infinity|https?:/)
 }
 assert.ok(sheets.includes(guide(id,true).safety))
}
assert.equal(readFileSync(sheetsFile,'utf8').replaceAll('\r\n','\n'),sheets)
assert.equal((sheets.match(/<article /g)||[]).length,4)
assert.doesNotMatch(sheets,/<script|https?:/)
const entries={core:{values:{threshold:40,integral:.35},memo:'sample <A>'},
 amp:{values:{zero:.1,current:12,middle:.3,full:.4},memo:'test'}}
const store={campaign:before}
const storage={getItem:key=>store[key]??null,setItem:(key,v)=>{store[key]=v}}
assert.ok(saveNotes(entries,storage))
assert.deepEqual(readNotes(storage).pages,entries)
assert.deepEqual(Object.keys(store),['campaign',notesKey])
const md=exportNotes(entries,'md'),json=JSON.parse(exportNotes(entries))
assert.match(md,/反転電流　40 mA/)
assert.match(md,/0.35 V·ms/)
assert.match(md,/磁気増幅器/)
assert.equal(json.pages.core.units.integral,'V·ms')
assert.equal(json.pages.core.measured.turns,60)
assert.equal(json.pages.amp.memo,'test')
assert.ok(!json.world&&!json.accounts)
store[notesKey]='malformed'
assert.ok(readNotes(storage).invalid)
assert.ok(!saveNotes(entries,{setItem(){throw new Error('quota')}}))
assert.equal(JSON.stringify(w),before)
assert.equal(store.campaign,before)
assert.deepEqual(alignment(),unchanged)
console.log('PASS offline notebook, units, two exports, isolation and four printable sheets')
