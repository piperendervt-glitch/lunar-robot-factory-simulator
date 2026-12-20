// Exhaustive finite search. Use the exact quote at the real checkpoint
// and separate planned yield from the measured round trips.
import assert from 'node:assert/strict'
import {mkdirSync,writeFileSync} from 'node:fs'
import {startWorld} from '../src/starts/index.mjs'
import {craftDraft} from '../src/ryugu-craft.mjs'
import {craftEstimate} from '../src/ryugu-estimate.mjs'
import {launchQuote} from '../src/ryugu.mjs'

const w=await startWorld('ready')
const base={route:'lander',g:90,brace:false,day:1494,days:369,tier:'heavy'}
function* all(options,seed={}){
 const keys=Object.keys(options)
 if(!keys.length){yield seed;return}
 const [key]=keys,{[key]:values,...rest}=options
 for(const v of values)yield* all(rest,{...seed,[key]:v})
}
function ranking(key,options,compare){
 let count=0
 const rows=[],excluded={}
 for(const {reserve,gear,...craft} of all(options)){
  count++
  const config={craft,gear,reserve,mirror:!!craft.mirrors}
  const o={...base,...config,route:key==='heavy'?'earth':'lander'}
  const q=launchQuote(w,o)
  if(q.err){excluded[q.err]=(excluded[q.err]||0)+1;continue}
  const {cargo,carbon,trips}=craftEstimate(o,null,q)
  const row={config,mass:q.mass,fee:q.upper.fee,cargo,carbon,trips,score:1000*carbon/q.mass}
  rows.push(row)
 }
 rows.sort(compare)
 const positive=rows.filter(r=>r.carbon>0)
 const summary={count,options,excluded,valid:rows.length,positive:positive.length,
  top:rows.slice(0,8),bottom:positive.slice(-3)}
 console.log(key,count,rows.length,positive.length,summary.top[0],summary.bottom.at(-1))
 assert.deepEqual(craftDraft(key),rows[0].config)
 return summary
}
const lightest=(a,b)=>a.mass-b.mass||a.config.craft.cuts-b.config.craft.cuts
const options={gear:[true],legs:[true],wheels:[false],pack:[.6,1.2],panels:[1],mirrors:[1],
 heater:[false,true],radio:[.5,1],attitude:[.5,1,2],bag:[9,18],oven:[9,18],
 pod:[2.5,5],pods:[1,2],reserve:[35,40,45,46,47,48,55,58,60,65,70,75],cuts:[1,2,3,4]}
const efficient=ranking('efficient',options,(a,b)=>b.score-a.score||lightest(a,b))
const light=ranking('light',{...options,legs:[false,true],gear:[false,true],mirrors:[0,1],reserve:[0,35],cuts:[1]},lightest)
const heavy=ranking('heavy',{...options,bag:[36,72,144],oven:[18,36,72],radio:[.5,1],attitude:[.5],
 panels:[1,2],mirrors:[1,2],pod:[5,10],pods:[1,2,3,4],reserve:[100,250,500,750,1000],cuts:[4,8,12,15]},
 (a,b)=>b.carbon-a.carbon||lightest(a,b))
mkdirSync('logs/ryugu41',{recursive:true})
writeFileSync('logs/ryugu41/search.json',JSON.stringify({base,efficient,light,heavy},null,2))
