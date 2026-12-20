import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {economy,launchCost} from '../src/economy.mjs'
import {levels} from '../src/realism.mjs'
import {contracts,origin} from '../src/contracts.mjs'
import {presets,firstQuote,items,rockets} from '../src/manifest.mjs'
import {init,restorePower,order,shippingQuote,advanceTicks,service} from '../src/sim.mjs'
import {reusePlan} from '../src/services.mjs'
import {Worker} from 'node:worker_threads'

const model=readFileSync(new URL('../MODEL.md',import.meta.url),'utf8').replaceAll('\r','')
function table(title){
 const lines=model.split('\n| '+title+' |')[1]
 assert.ok(lines,'Missing MODEL.md table '+title)
 return lines.split('\n\n')[0].split('\n').slice(2).map(row=>row.split('|').slice(1,-1).map(x=>x.trim()))
}
const close=(a,b,eps=1e-9)=>assert.ok(Math.abs(a-b)<eps,a+' != '+b)
const profiles=Object.keys(levels),rates=table('経済の項目'),goods=table('Optional item')
assert.deepEqual(profiles,['intro','standard','realistic'])
assert.equal(goods.length,Object.keys(items).length)
for(const [i,preset] of profiles.entries()){
 const settings={preset},e=economy(settings)
 const column=Object.fromEntries(rates.map(([name,...cells])=>[name,cells[i]]))
 const number=key=>Number(column[key])
 assert.equal(e.budget,number('初期資金（Cr）'))
 assert.equal(e.prices.base,number('船体一式（Cr）'))
 assert.deepEqual(e.launch,{fixed:10e6,perKg:350,usdPerCr:number('打ち上げ換算（米ドル/Cr）')})
 const fees=['small','medium','large','heavy'].map(k=>launchCost(rockets[k],e).toFixed(2))
 assert.equal(fees.join(' / '),column['小型・中型・大型・特大型（Cr）'])
 const factor=number('船体・全品目の標準価格に対する係数')
 for(const [j,key] of Object.keys(items).entries()){
  const unit=Number(goods[j][3])*factor
  close(e.prices[key],unit)
  close(firstQuote('heavy',{[key]:1},settings).goods,unit)
 }
 const awards=['ふるい・セル・回収車','舗装・酸素製造・越夜','分光観測・線量計','電解炉・鉄・タイロッド・車輪・送電','板ガラス・繊維・1 W・1 kW・採氷照射',
  'モーター・三極管・制御・月産車・増設炉・閉鎖率','位置検出・非常停止・コア制御・炉調節・無加熱走行',
  '舗装路・採氷線・水管・塔連系・無人輸送','格納庫・備蓄・気密・連結・受け入れ','有人便・無事故・退避・船外交換・常駐','無飛散・再使用・試射・弾道・周回',
  '鉄殻加圧・埋め戻し備蓄・横穴常駐・分業','遠征出発・会合・固定・水・帰還出発']
  .flatMap(k=>column[k+'（Cr）'].split(' / ').map(Number))
 assert.equal(awards.length,contracts.length)
 contracts.forEach(({id},i)=>close(e.contracts[id],awards[i]))
 close(e.service.landing,number('着陸料（Cr/回）'))
 close(e.service.perKwh,number('給電（Cr/kWh）'))
 close(e.service.perGb,number('通信（Cr/GB）'))
 close(e.service.perDay,number('全サービス加算（Cr/地球日）'))
 close(e.service.perKg,number('酸素販売（Cr/kg）'))
 close(e.service.steel,number('鋼材販売（Cr/kg）'))
 const [usd,conversion]=column['計算（Cr/kWh）'].split('/').map(Number)
 close(e.compute,usd/conversion,1e-15)
 assert.equal(e.adjusted,false)
}
console.log('PASS MODEL.md prices, launch conversions, '+contracts.length+' contracts and all metered rates')

// Only the named setting changes. Check the budget guard in both paths.
const plan=presets.standard
const quote=multipliers=>firstQuote(plan.tier,plan.items,{preset:'standard',multipliers})
const base=quote(),cash=quote({budget:1.2}),income=quote({income:1.5}),cost=quote({price:1.1})
assert.equal(cash.total,base.total)
close(cash.remaining,base.remaining+270)
assert.equal(income.remaining,base.remaining)
assert.equal(income.economy.contracts.robot,187.5)
close(cost.total,base.total*1.1)
assert.deepEqual(cost.errors,['fund'])
assert.throws(()=>init({...plan,realism:{preset:'standard',multipliers:{price:1.1}}}),/fund/)
for(const q of [cash,income,cost]){
 assert.ok(q.economy.adjusted)
 for(const key of ['landed','mass','volume','prop','wet','axial','belly','trim'])assert.equal(q[key],base[key])
}
assert.equal(quote({income:NaN,price:-1,budget:Infinity}).economy.adjusted,false)

// A paid order, a passive instrument and an active compute interval
// survive a save. Replaying the remaining ticks must not re-award either.
const multipliers={budget:1.2,income:1.5,price:1.1}
const w=init({tier:'heavy',items:{reactor:1,rack:1,parcel:1},realism:{preset:'standard',remote:false,multipliers}})
assert.ok(origin(w).adjusted&&w.accounts.adjusted)
const before=w.credits
const cargo={core:2,feed:1},shipping=shippingQuote(w,'small',cargo)
close(shipping.total,(34.5e6/700000+70.45)*1.1)
close(reusePlan(100,w.economy).discount,8.89779845*1.1,1e-7)
assert.equal(order(w,'small',cargo),'')
advanceTicks(w,30*100+1)
const reload=x=>restorePower(JSON.parse(JSON.stringify(x)))
const copy=reload(w)
assert.deepEqual(copy.realism.multipliers,multipliers)
assert.deepEqual(copy.economy,w.economy)
assert.equal(origin(copy).adjusted,true)
assert.equal(copy.accounts.paid.parcel.cr,7.5)
for(const world of [w,copy]){
 advanceTicks(world,30*3500-1)
 close(world.computeCredits,12/700000,1e-12)
 close(world.credits,before-shipping.total+7.5+12/700000)
}
assert.deepEqual(copy,w)

// Isolate the service meter with one visiting craft, full power and
// a tank prepared for transfer. 100 s is 1 kg at the rated pump flow.
const host=init({tier:'heavy',items:{reactor:1,tank:1,cable:1},realism:{preset:'realistic',remote:false,multipliers}})
host.port.paved=true
assert.equal(service(host,'book'),'')
const guest=host.port.guest
guest.left=1
advanceTicks(host,30)
close(host.port.earned,18)
guest.connected=true
host.port.receiver='guest'
host.oxygen=2
assert.equal(service(host,'sell'),'')
advanceTicks(host,30*100)
close(host.port.sold,1)
close(host.port.earned,18+1.5*(.08+100*(.024/3600+.02*2/8000+.8/86400)))

// Original v13 missions all used the same rates, irrespective of work speed.
const old=init({...plan,realism:{preset:'standard'}})
old.realism.preset='intro'
delete old.economy
delete old.realism.multipliers
delete old.accounts.adjusted
const resumed=reload(old)
assert.ok(resumed.economy.legacy&&!origin(resumed).adjusted)
assert.equal(resumed.credits,old.credits)
assert.equal(resumed.economy.budget,1350)
assert.equal(resumed.economy.contracts.robot,125)
close(shippingQuote(resumed,'small',cargo).total,34.5e6/700000+70.45)
console.log('PASS independent multipliers, adjusted score, saved orders, sales and legacy rates')

// Reproduce all six runs, including the first delivery, using player commands.
const standardSteps=['launch','sieve','frame','assembly','order A','delivery A','paving','landing','day 1','fuel']
const minimumSteps=['launch','order tools',...standardSteps.slice(1)]
const times=table('到達時刻（秒）')
// Each run owns its world. Compare in a fixed order regardless of which finishes first.
function play(preset,minimum){
 return new Promise((resolve,reject)=>{
  const job=new Worker(new URL('./campaign-worker.mjs',import.meta.url),{workerData:{preset,minimum}})
  job.once('message',resolve)
  job.once('error',reject)
  job.once('exit',code=>{if(code)reject(new Error(preset+' campaign exited with code '+code))})
 })
}
const results=await Promise.all(profiles.map(p=>Promise.all([play(p,false),play(p,true)])))
for(const [i,preset] of profiles.entries()){
 const [standard,bare]=results[i]
 function compare(rows,load,stages){
  const balances=table(load+'構成の残高（Cr）')
  assert.equal(stages.length,balances.length)
  for(const [j,stage] of stages.entries()){
   const actual=rows.find(r=>r.stage===stage)
   assert.ok(actual,preset+' '+load+' '+stage)
   close(Number(actual.Cr),Number(balances[j][i+1]),.005001)
  }
 }
 compare(standard,'標準',[...standardSteps,'order B','AI'])
 compare(bare,'最小',minimumSteps)
 assert.equal(standard.at(-1).compute,'3.20')
 const at=(rows,...stages)=>stages.map(stage=>rows.find(r=>r.stage===stage).t)
 assert.deepEqual([...at(standard,'sieve','order A','delivery A','fuel'),...at(bare,'tools ready','sieve','order A','fuel')],
  times.map(row=>row[i+1]))
 console.log('PASS '+preset+' standard and minimum cash flow through the 50 kg oxygen sale')
}
