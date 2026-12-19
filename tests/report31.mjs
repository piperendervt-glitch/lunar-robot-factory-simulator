// Run after through31. Read only paired receipts + the corresponding world,
// never the moving ledger or a mixture of receipts from different branches.
import assert from 'node:assert/strict'
import {existsSync,readFileSync,writeFileSync} from 'node:fs'
import {contracts,contractIncome,origin} from '../src/contracts.mjs'
import {presets} from '../src/manifest.mjs'
import {init} from '../src/sim.mjs'

const keys=['intro','standard','realistic','all/intro','all/standard','all/realistic']
const titles=['入門','標準','現実','入門・別配置','標準・別配置','現実・別配置']
const read=name=>JSON.parse(readFileSync('logs/pass31/'+name+'.json'))
const format=n=>n.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2})
const values=(t,c,s)=>[t/86400,c,s*100].map(format).join(' / ')
const stages=process.argv.slice(2)
assert.equal(stages.length,6,'Pass a checkpoint name per realism for each of the two layouts')
function audit(stage,i){
 const level=keys[i].split('/').at(-1)
 let key=keys[i]
 if(stage.startsWith('near/')){
  assert.equal(level,'realistic')
  key='near/'+key
  stage=stage.slice(5)
  for(const suffix of ['','-rows']){
   const name='/aditParts'+suffix
   assert.deepEqual(read(key+name),read(keys[i]+name))
  }
 }
 const w=read(key+'/'+stage)
 let rows=read(key+'/'+stage+'-rows')
 if(stage.startsWith('short/')){
  const record=rows
  const base=read(key+'/ballistic')
  rows=read(key+'/ballistic-rows')
  assert.equal(record[0].t,base.t)
  assert.equal(record[0].credits,base.credits)
  assert.equal(record.at(-1).t,w.t)
  assert.equal(record.at(-1).length,w.driver.length)
  assert.equal(record.at(-1).credits,w.credits)
  assert.equal(record.at(-1).share,origin(w).share)
  if(stage==='short/caught'){
   const shot=record.find(r=>r.name==='orbital')
   assert.equal(w.driver.result.caught,true)
   assert.equal(shot.t,w.accounts.paid.orbital.t)
   assert.equal(shot.length,700)
   rows.push({...shot,id:'orbital',cr:w.accounts.paid.orbital.cr})
  }
 }
 if(stage==='caught'){
  assert.equal(w.driver.length,700)
  assert.equal(w.driver.result.caught,true)
  assert.equal(rows.at(-1).id,'orbital')
  assert.ok(w.driver.last.actual>=1680)
 }
 const start=init({...presets.standard,realism:{preset:level}})
 assert.equal(w.plan.landed,4191)
 assert.equal(w.plan.total,start.plan.total)
 assert.equal(w.realism.preset,level)
 assert.equal(w.seed,start.seed)
 assert.ok(!w.tip&&!w.accounts.adjusted)
 assert.deepEqual(Object.keys(w.accounts.paid),rows.map(r=>r.id))
 let last=0
 for(const r of rows){
  assert.deepEqual(w.accounts.paid[r.id],{cr:r.cr,t:r.t})
  assert.ok(r.t>=last&&r.t<=w.t&&r.credits>=0&&r.share>=0&&r.share<=1)
  last=r.t
 }
 const account={
  '着陸直後の残高':start.credits,'達成契約':contractIncome(w),'客機':w.port.earned,'計算販売':w.computeCredits,
  '研究料':w.crew.research,'補給便・中継料':-w.accounts.freight,'有人便':-w.crew.paid,
  '制動網・捕集船':-(w.driver?.fees||0),'地球との通信・演算':-((w.offload?.linkCost||0)+(w.offload?.cpuCost||0))
 }
 const expected=Object.values(account).reduce((a,b)=>a+b)
 assert.ok(Math.abs(w.credits-expected)<1e-5,[key,stage,w.credits,expected].join(' '))
 account['終了時残高']=w.credits
 const final=values(w.t,w.credits,origin(w).share)
 console.log(key,stage,rows.length,final)
 return {name:titles[i],key,stage,rows,start,final,account}
}
const runs=stages.slice(0,3).map(audit)
const extras=stages.slice(3).map((stage,i)=>audit(stage,i+3))
const extensions=[0,1,2].map(i=>{
 const stage=['caught','built700','built600','built500','built400','built300','built200','start']
  .find(s=>existsSync('logs/pass31/'+keys[i]+'/short/'+s+'-rows.json'))
 const run=audit('short/'+stage,i)
 assert.deepEqual(run.rows.filter(r=>r.id!=='orbital'),runs[i].rows.slice(0,run.rows.findIndex(r=>r.id==='ballistic')+1))
 return run
})
for(const [i,x] of extras.entries()){
 const start=x.rows.findIndex(r=>r.id==='pad')
 assert.equal(start,26)
 const bills=x.rows.slice(0,start)
 assert.deepEqual(bills,runs[i].rows.slice(0,start))
 assert.deepEqual(x.rows.slice(0,34),read(keys[i+3]+'/coldDrive-rows'))
 const ids=x.rows.map(r=>r.id)
 assert.deepEqual(ids,extras[0].rows.slice(0,ids.length).map(r=>r.id))
 if(x.stage==='caught')assert.deepEqual(new Set(ids),new Set(contracts.map(c=>c.id)))
}
let content='# 初便からの達成契約\n\n'
content+='各欄は **経過日 / 入金後の残高（Cr）/ 月産比率（%）**。日数は月面での開始を0とし、1日は86,400秒。月産比率は稼働設備などに組み込んだ月産質量を、同質量と累計輸入質量の和で割ったゲーム内の値。閉鎖率とは異なる。金額と比率は表でのみ小数2桁に丸めた。同時に成立した契約は同じ精算後の残高を示す。本走は契約一覧の順で並べた。各走行内の取得順は下の個別記録で確認できる。— はその走行で未達。\n\n'
content+='標準初便（着陸時4,191 kg、初期種554）、未調整の各プリセット。各列は独立した1回の旅程で、他の走行から達成を移していない。別配置は来客専用の着陸場を残し、追加の実証を行う経路。\n\n'
function table(group,ids,initial=false){
 const row=(label,fn)=>'|'+label+'|'+group.map(fn).join('|')+'|\n'
 let out=row('契約',r=>r.name)+row('---',()=> '---:')
 if(initial)out+=row('着陸時',({start})=>values(0,start.credits,origin(start).share))
 for(const id of ids){
  const {label}=contracts.find(c=>c.id===id)
  out+=row(label[1],({rows})=>{
   const r=rows.find(r=>r.id===id)
   return r?values(r.t,r.credits,r.share):'—'
  })
 }
 return out+row('達成数',({rows})=>rows.length+' / '+contracts.length)+row('記録終了時',r=>r.final)+'\n'
}
content+='## 格納庫の前に客機用の用地を確保する経路\n\n'
content+='入金順の表。入門は初便から再走し、標準・現実は各自の追加採掘後から続けた。無人搬入までの26件は下の本走と一致する。発電塔からの連系では客機への給電条件を満たさない。月産回収車の製造に使う車輪と、既存車両に装着して走る車輪も別に製作した。現実では分光観測後の補給便を失い、追加便の費用を含む。\n\n'
content+=table(extras,extras[0].rows.map(r=>r.id),true)
content+='## 本走\n\n'
content+='格納庫を先に建てた経路。客機のほかに分光、車輪、制御器の実証も省き、初便から居住と射出までを追った。[手順と詰まった箇所](flow31.md)を参照。\n\n'
content+=table(runs,contracts.map(c=>c.id),true)
content+='## 本走の資材と電力\n\n'
content+='各欄は **焼結材の在庫 kg / ふるい残渣の在庫 kg / 累計消費電力量 kWh**。契約の入金時点で、表示のみ整数に丸めた。焼結材は輸入分を含む。未処理の原土、運搬中の荷、すでに建物や機械に組み込んだ分は在庫に足していない。電力量は母線で負荷に渡した積算で、瞬時の余剰電力や電池の残量を示す値ではない。\n\n'
content+='|節目|入門|標準|現実|\n|---|---:|---:|---:|\n'
for(const id of ['robot','lunarTie','lunarKW','closure','autoTon','firstCrew','hydroReuse','ballistic','buried','deepYear','division','orbital']){
 content+='|'+contracts.find(c=>c.id===id).label[1]+'|'+runs.map(({rows})=>{
  const r=rows.find(x=>x.id===id)
  if(!r)return '—'
  const v=[r.feed,r.tail,r.kwh]
  assert.ok(v.every(n=>Number.isFinite(n)&&n>=0))
  return v.map(n=>Math.round(n).toLocaleString('en-US')).join(' / ')
 }).join('|')+'|\n'
}
content+='\n'
content+='\n## 10 km先への弾道輸送から延伸を優先した経路\n\n'
content+='この表の各走行は本走で弾道輸送を終えた直後から分かれた。地下の工事や地下居住中の研究収入は含まない。完成した区間ごとの記録をリンクした。最終欄も経過日 / 残高（Cr）/ 月産比率（%）。5 kmの試算と強度の制約は[高架の構造予測](driver31.md)を参照。\n\n'
content+='|現実度|完成延長|周回速度契約|記録終了時|\n|---|---:|---:|---:|\n'
for(const {key,name,stage,rows,final} of extensions){
 const r=rows.find(x=>x.id==='orbital'),prefix='../logs/pass31/'+key+'/'+stage
 const w=read(key+'/'+stage)
 content+='|['+name+']('+prefix+'.json)|['+w.driver.length+' m]('+prefix+'-rows.json)|'+
  (r?values(r.t,r.credits,r.share):'—')+'|'+final+'|\n'
}
content+='\n## 収支の検算\n\n'
content+='各表の記録終了時点までの累計額（Cr）。初便の費用は着陸直後の残高に反映済み。支出は負で記した。計算は丸める前の値で行うため、表示額の合計とは端数が合わないことがある。\n\n'
for(const group of [runs,extras]){
 content+='|項目|'+group.map(x=>x.name).join('|')+'|\n|---|---:|---:|---:|\n'
 for(const k of Object.keys(group[0].account)){
  content+='|'+k+'|'+group.map(x=>format(x.account[k]||0)).join('|')+'|\n'
 }
 content+='\n'
}
content+='## 実走記録と再集計\n\n'
for(const {name,key,stage} of [...runs,...extras]){
 const path='../logs/pass31/'+key+'/'+stage
 content+='* '+name+'　[保存データ]('+path+'.json) ・ [入金時の在庫、電力量、残高]('+path+'-rows.json)\n'
}
content+='\n`node tests/report31.mjs '+stages.join(' ')+'` で各保存データの入金時刻・契約額を全行照合し、初便の残高、契約、客機、計算販売、研究料、補給（中継料を含む）、有人便、射出先、地球での計算と通信への費用から最終残高を検算して表を作り直せる。\n'
writeFileSync('docs/through31.md',content)
