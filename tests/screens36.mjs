import assert from 'node:assert/strict'
import {init} from '../src/sim.mjs'
import {fieldLaunch} from '../src/field.mjs'
import {contracts} from '../src/contracts.mjs'
import {economy} from '../src/economy-ui.mjs'
import {production} from '../src/production-ui.mjs'
import {notices,fleet} from '../src/dispatch-ui.mjs'
import {expanded,restoreSections,fold} from '../src/panel.mjs'

const w=fieldLaunch(init()),before=JSON.stringify(w)
const buttons=s=>s.match(/<button /g)?.length||0
for(const ja of [true,false]){
 const D=(en,jp)=>ja?jp:en
 const ui={ja,D,name:k=>k||'cell',duration:String,elapsed:String,credits:x=>x+' Cr',txt:String,
  button:(key,label)=>'<button data-key="'+key+'">'+label+'</button>',onSupplyRun:()=>false}
 const productionPage=production(w,ui),steps=productionPage.split('<details')[0]
 assert.equal(buttons(steps),3)
 assert.match(steps,/inspect:equipment:sieve/)
 assert.ok(steps.includes(D('Power off','電源が切れています')))
 const active=structuredClone(w)
 active.policy.sieve.when='always'
 assert.ok(!production(active,ui).split('<details')[0].includes(D('Power off','電源が切れています')))
 for(const key of ['factory','processes','rates','metal'])assert.ok(productionPage.includes('data-section="'+key+'"'))
 const offers=economy(w,ui,'contracts').s
 // Related windows are in the row of neighbours above, not repeated here.
 assert.equal(buttons(offers.split('<details')[0]),0)
 assert.equal(offers.match(/class="milestone /g).length,contracts.length)
 for(const c of contracts)assert.ok(offers.includes(D(...c.label)),c.id)
 const dispatch=fleet(w,[{i:0,k:'ice'}],ui)
 assert.ok(dispatch.split('<details')[0].includes(' kg'))
 assert.ok(dispatch.includes(D('Move up','上へ'))&&dispatch.includes(D('Remove','取り消す')))
 assert.ok(dispatch.includes('data-section="dispatch"'))
 const latest=notices(w,[{type:'power',t:4,where:'base:base'},{type:'blocked',t:8,where:'rover:0'}],ui)
 assert.equal(buttons(latest.split('<details')[0]),3)
 assert.ok(latest.indexOf('jump:rover:0')<latest.indexOf('data-section="older"'))
 assert.ok(latest.indexOf('jump:base:base')>latest.indexOf('data-section="older"'))
 for(const s of [productionPage,offers,dispatch,latest])assert.doesNotMatch(s,/NaN|undefined|<button [^>]+>[↑×+−]<\/button>/)
}
assert.equal(JSON.stringify(w),before,'Opening a panel must not change the world')
assert.equal(fold('unused','More',''),'')
const section=(section,open=false)=>({dataset:{section},open})
const root=(...nodes)=>({querySelectorAll:selector=>selector.endsWith('[open]')?nodes.filter(n=>n.open):nodes})
const keys=expanded(root(section('cargo',true),section('class'),section('risk',true)))
assert.deepEqual(keys,['cargo','risk'])
const fresh=root(section('cargo'),section('class'),section('other'))
restoreSections(fresh,keys)
assert.deepEqual(expanded(fresh),['cargo'])
console.log('PASS bilingual production, contracts, dispatch, notices and disclosure state')
