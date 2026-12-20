// Run after through31.mjs intro. The input is one run including its own
// checkpoints, never a collection of independently completed contracts.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {init} from '../src/sim.mjs'
import {presets} from '../src/manifest.mjs'
import {contracts,contractIncome,origin} from '../src/contracts.mjs'

const folder=(process.env.PASS31_DIR||'logs/35/pass')+'/intro/'
const read=id=>JSON.parse(readFileSync(folder+id+'.json','utf8'))
const start=init({...presets.standard,realism:{preset:'intro'}})
const first=read('factory'),rows=read('ledger')
const names=new Map(contracts.map(c=>[c.id,c.label[1]]))
assert.equal(rows.length,contracts.length)
assert.deepEqual(new Set(rows.map(r=>r.id)),new Set(names.keys()))
for(const [i,r] of rows.entries()){
 assert.equal(r.cr,start.economy.contracts[r.id])
 assert.ok(r.t>=(i?rows[i-1].t:0)&&r.share>=0&&r.share<=1)
 assert.ok([r.credits,r.feed,r.tail,r.kwh].every(v=>Number.isFinite(v)&&v>=-1e-6))
}

const accounting=w=>({
 '着陸時の残高':start.credits,
 '地球からの契約金':contractIncome(w),
 '客機':w.port.earned,
 '計算の販売':w.computeCredits,
 '研究料':w.crew.research||0,
 '補給便・中継料':-w.accounts.freight,
 '有人便':-(w.crew.paid||0),
 '制動網・捕集船':-(w.driver?.fees||0),
 '地球との通信・演算':-((w.offload?.linkCost||0)+(w.offload?.cpuCost||0))
})
const stages=['factory','ballistic','northLane','under','deepYear','division',
 'built200','built300','built400','built500','built600','built700','orbital','caught']
let w=start
for(const stage of stages){
 const snapshot=read(stage),portion=read(stage+'-rows')
 assert.equal(snapshot.v,31)
 assert.deepEqual(snapshot.plan,start.plan)
 assert.deepEqual(snapshot.economy,start.economy)
 assert.deepEqual(snapshot.realism,start.realism)
 assert.equal(snapshot.seed,start.seed)
 assert.ok(snapshot.fieldControl&&!snapshot.tip&&!snapshot.accounts.adjusted)
 assert.deepEqual(snapshot.teaching,first.teaching)
 assert.ok(snapshot.t>=w.t&&portion.length>=Object.keys(w.accounts.paid).length)
 assert.deepEqual(portion,rows.slice(0,portion.length))
 assert.deepEqual(Object.keys(snapshot.accounts.paid),portion.map(r=>r.id))
 for(const r of portion){
  assert.deepEqual(snapshot.accounts.paid[r.id],{cr:r.cr,t:r.t})
  assert.ok(r.t<=snapshot.t)
 }
 const expected=Object.values(accounting(snapshot)).reduce((a,b)=>a+b,0)
 assert.ok(Math.abs(snapshot.credits-expected)<1e-5,stage+' '+snapshot.credits+' '+expected)
 if(stage.startsWith('built'))assert.equal(snapshot.driver.length,Number(stage.slice(5)))
 if(stage==='ballistic')assert.equal(portion.length,45)
 if(stage==='northLane'){
  const fourth=snapshot.rovers[3]
  assert.ok(Math.hypot(fourth.x+12,fourth.y-1)<.1&&!fourth.stalled)
 }
 if(stage==='deepYear')assert.ok(snapshot.crew.deepStay>=365*86400)
 w=snapshot
}
assert.equal(first.teaching.laps,2)
assert.equal(first.teaching.last.reason,'done')
assert.deepEqual(first.teaching.tape.map(a=>a.op),['move','move','down','move','up','move','align','dump'])
assert.ok(Math.abs(first.delivered-600)<1e-6&&Math.abs(first.feed-23)<1e-6)
assert.ok(first.rovers[0].overflowKg>0)
assert.deepEqual(read('factory-rows'),rows.slice(0,3))
assert.deepEqual(read('built700-rows'),rows.slice(0,-1))
assert.deepEqual(read('orbital-rows'),rows)
assert.deepEqual(read('caught-rows'),rows)
assert.equal(rows.at(-1).id,'orbital')
const d=w.driver
assert.ok(d.result.caught&&d.last.actual>=1680&&d.length===700&&w.t>rows.at(-1).t)
assert.equal(contractIncome(w),rows.reduce((n,r)=>n+r.cr,0))

const number=n=>n.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2})
const day=t=>number(t/86400)
const summary=rows.length+' 件、着陸後 '+day(w.t)+' 地球日、残高 '+number(w.credits)+' Cr'
const text=[
 '# 依頼35　入門での全契約の通し試走',
 '',
 summary+'。標準の初便 '+w.plan.landed.toLocaleString('en-US')+' kg、地形のシード値 '+w.seed+'、保存版 '+w.v+'。世界の初期化から捕集までに得た契約金は '+number(contractIncome(w))+' Cr。完成設備などに含まれる月の材料の質量を、地球から届いた材料との合計で割った割合は '+number(100*origin(w).share)+' %。',
 '',
 '## 操作と記録',
 '',
 '- 画面操作を介さず、月で指示を受け取った時点のコマンドをテストから渡した。着陸後はローバーの詳細操作の「お手本を記録」を使った。南へ (−1, −5) m まで走り、バケットを下げ、(−1, −11) m まで進み、持ち上げた。ホッパーに戻って向きを合わせ、砂を降ろして記録を終えた。記録は '+number(first.teaching.recorded)+' 秒。ふるいを動かし、最初の区画を建ててから同じ往復を 2 回くり返した。',
 '- 毎回の搬入量を 200 kg と照合した。満載後もバケットを下げたまま走る記録にしたため、3 回で '+number(first.delivered)+' kg を運び、刃の左右に合計 '+number(first.rovers[0].overflowKg)+' kg を押しのけた。地面と刃の接触計算は直接操縦と共通。満載時にバケットを持ち上げる掘削と自動の荷降ろしの 2 操作は [別の試走](dig35.md) で調べた。',
 '- 2 台目の組み立て後は既存の自動運搬、採掘地点の指定、索道、補給便と建設指示も使った。長時間の待機はシミュレーションの時刻を進めた。資金、契約、地形、車両位置を検査側から書き換える処理は使わなかった。',
 '- 西の (−24, −16) m に掘進機を頼むと、運搬中の 1 号車が (−9, −4) m 付近に駐車した 4 号車を通過できなかった。弾道輸送の保存（ballistic、45 件）から再開し、発注前に 4 号車へ給電して (−12, 1) m に移動させ、給電を切った。移動後の保存が northLane。経路上の障害は残るため、この駐車位置は今回の配置での選択。',
 '- 射出線 '+d.length+' m から '+number(d.last.actual)+' m/s で射出した後、捕集時刻まで進めた。'+(d.last.structure.unstable?'構造計算では '+d.last.structure.at+' m 地点で制動時に接合部が不安定になる。入門では構造破損を適用しないため捕集できた。':''),
 '',
 '## 収支',
 '',
 '| 項目 | 金額 Cr |',
 '|---|---:|',
 ...Object.entries(accounting(w)).map(([k,v])=>'| '+k+' | '+number(v)+' |'),
 '| 捕集時の残高 | '+number(w.credits)+' |',
 '',
 '## 契約金の記録',
 '',
 '支払いが発生した順。日数は着陸からの経過時間。残高は各支払いを検出した時点の値。',
 '',
 '| 契約 | 経過日数 | 契約金 Cr | 残高 Cr |',
 '|---|---:|---:|---:|',
 ...rows.map(r=>'| '+names.get(r.id)+' | '+day(r.t)+' | '+number(r.cr)+' | '+number(r.credits)+' |'),
 '',
 '## 再現と照合',
 '',
 'PowerShell での再現。初便から走らせる場合は作業ツリー内の空の保存先を指定する。途中からの実行には保存した世界と同じ名前の支払記録が必要。',
 '',
 '```powershell',
 "$env:PASS31_DIR='logs/35/repeat'",
 "$env:PASS31_ALL='1'",
 "$env:PASS31_NEAR='1'",
 'node tests/through31.mjs intro',
 '# 弾道輸送の保存から再開する場合',
 '# node tests/through31.mjs intro ballistic',
 'node tests/report35.mjs',
 '```',
 '',
 '検査は '+stages.length+' 地点の支払い記録を最後の台帳の先頭から照合し、各時点の初便、経済設定、現実度、お手本、収支を比較する。全契約の識別子、契約金、支払時刻、射出速度、捕集の成否も検査する。',
 ''
].join('\n')
if(!process.argv.includes('--verify'))writeFileSync('docs/through35.md',text)
console.log('PASS',summary)
