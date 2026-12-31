// The one table behind the list of detailed screens and the row of neighbours,
// the pages of the title and the detailed settings.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {init} from '../src/sim.mjs'
import {presets} from '../src/manifest.mjs'
import {groups,placeOf,detailed,neighbours,screenList} from '../src/screen-map.mjs'
import {departure,detailSettings,modeSwitch} from '../src/departure.mjs'
import {pages} from '../src/easy-ui.mjs'

const ui=ja=>({ja,D:(en,jp)=>ja?jp:en,ico:()=>'',button:(id,s,css='')=>'<button data-key="'+id+'" class="'+css+'">'+s+'</button>'})
const japanese=/[ぁ-んァ-ヶ一-龠]/,keysOf=html=>[...html.matchAll(/data-key="([^"]+)"/g)].map(m=>m[1])
const w=init({...presets.standard,realism:{preset:'intro'}})
const all=groups.flatMap(g=>g.screens.map(([k])=>k))
assert.equal(new Set(all).size,all.length,'every screen is listed once')

// The list opens each screen on its detailed side, and leaves out what this
// base does not have yet.
for(const ja of [true,false]){
 const html=screenList(w,ui(ja)),keys=keysOf(html)
 assert.ok(keys.every(k=>k.startsWith('detail:')))
 assert.ok(!keys.includes('detail:survey')&&keys.length>25)
 assert.ok(!/undefined|NaN/.test(html))
 if(!ja)assert.ok(!japanese.test(html),html.match(/.{20}[ぁ-んァ-ヶ一-龠].{20}/)?.[0])
}
assert.ok(keysOf(screenList({...w,impacts:[{}]},ui(true))).includes('detail:survey'))

// A window marks itself in its own row and nowhere else.
for(const g of groups)for(const [k] of g.screens){
 const [name,tab='']=k.split(':'),at=placeOf(name,tab)
 assert.equal(at.key,k);assert.equal(at.group,g)
 const row=neighbours({...w,impacts:[{}],health:{},radio:{}},name,tab,ui(true))
 if(g.id==='notes'){assert.equal(row,'');assert.ok(name==='winter'||!detailed(name),k);continue}
 assert.equal(row.split('class="sel"').length,2,k)
 assert.ok(row.includes('data-key="detail:'+k+'" class="sel"'))
 assert.ok(detailed(name),k)
}
assert.equal(placeOf('earth','ryugu').key,'ryugu')
assert.equal(placeOf('park').key,'solarPark')
for(const k of ['settings','menu','graphics','easy','search','guide','notices'])assert.ok(!detailed(k),k)
// Every subject with a simple screen has its detailed screen in the list.
for(const k of Object.keys(pages))if(!pages[k].hub)assert.ok(placeOf(k),k)

// The first flight plan can be reached directly or via the other starts.
const starts=['advanced','ready','arrival','direct'].map(id=>({id,day:1})),trials=[{id:'moonwalk',day:1},{id:'workshop',day:1}]
for(const ja of [true,false]){
 const [first,visit,more]=['','visit','more'].map(p=>keysOf(departure(true,ui(ja),starts,trials,p)))
 assert.deepEqual(first,['resume','liftoff','graphics','planFlight','challenges','homePage:visit','homePage:more','startSettings'])
 for(const k of ['future','trial','startBase:moonwalk','startBase:workshop'])assert.ok(visit.includes(k)&&!more.includes(k),k)
 for(const k of ['planFlight','startBase:advanced','startBase:direct','testyard','luna','debug'])assert.ok(more.includes(k)&&!visit.includes(k),k)
 for(const page of [visit,more])assert.equal(page[0],'homePage')
 if(!ja)for(const p of ['','visit','more'])assert.ok(!japanese.test(departure(true,ui(ja),starts,trials,p)))
}
// A page of the settings that has nothing in it is not offered, and an absent
// one falls back to the first.
const some=detailSettings('mission',{play:'P',input:'',vr:'V',mission:'',terrain:'T'},ui(true))
assert.deepEqual(keysOf(some),['settingsMore:play','settingsMore:vr','settingsMore:terrain'])
assert.match(some,/settingsMore:play" class="sel"[^]*>P</)
assert.match(modeSwitch('detail',ui(true)),/easy:default:easy" aria-pressed="false"[^]*easy:default:detail" aria-pressed="true"/)

// Every key in the list is one the game answers.
const game=readFileSync(new URL('../src/game.mjs',import.meta.url),'utf8')
for(const k of all)assert.ok(game.includes("'"+k.split(':')[0]+"'"),k)
console.log('PASS 92 one table of detailed screens, title pages and detailed settings')
