// Audit one continuous run per preset. Never join a partial ledger to an
// earlier or a different player's run. Default to requiring every contract.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {contracts,contractIncome,origin} from '../src/contracts.mjs'
import {presets} from '../src/manifest.mjs'
import {init} from '../src/sim.mjs'
import {crewQuote} from '../src/crew.mjs'
import {readiness} from '../src/habitat.mjs'
import {limits} from '../src/safety-physics.mjs'

const levels=['intro','standard','realistic'],titles=['入門','標準','現実']
const inherited=['caught','unloaded600','adit2']
const args=process.argv.slice(2)
const stages=args.length?args:levels.map(()=>'caught')
assert.equal(stages.length,levels.length,'Pass one paired checkpoint per preset')
const format=n=>(n===0?0:n).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2})
const result=({t,credits,share})=>[t/86400,credits,share*100].map(format).join(' / ')
const worldResult=w=>result({...w,share:origin(w).share})
const ids=contracts.map(c=>c.id)
const runs=levels.map((level,i)=>{
 const name=titles[i],stage=stages[i]
 const read=id=>JSON.parse(readFileSync('logs/pass34/'+level+'/'+id+'.json'))
 const w=read(stage),rows=read(stage+'-rows'),first=read('factory')
 const start=init({...presets.standard,realism:{preset:level}})
 assert.equal(w.plan.landed,4191)
 assert.deepEqual(w.plan,start.plan)
 assert.deepEqual(w.economy,start.economy)
 assert.deepEqual(w.realism,start.realism)
 assert.equal(w.seed,start.seed)
 assert.ok(w.fieldControl&&!w.tip&&!w.accounts.adjusted)
 assert.deepEqual(first.teaching,w.teaching)
 assert.equal(w.teaching.laps,level==='intro'?2:1)
 assert.equal(w.teaching.last.adaptive,level!=='intro')
 assert.equal(w.teaching.last.reason,level==='intro'?'done':'stop')
 assert.deepEqual(w.teaching.tape.map(s=>s.op),['move','move','down','move','up','move','align','dump'])
 assert.ok(Math.abs(first.delivered-600)<1e-6&&Math.abs(first.feed-23)<1e-6)
 assert.deepEqual(read('factory-rows'),rows.slice(0,3))
 const prior=read(inherited[i]),priorRows=read(inherited[i]+'-rows')
 assert.equal(priorRows.length,[53,52,49][i])
 assert.equal(prior.driver.length,[700,500,100][i])
 if(level==='standard')assert.equal(prior.equipment.coilKit,10)
 if(level==='realistic')assert.equal(prior.habitats.filter(h=>h.method==='adit').length,3)
 assert.ok(prior.t<=w.t)
 assert.deepEqual(priorRows,rows.slice(0,priorRows.length))
 assert.deepEqual(Object.keys(prior.accounts.paid),priorRows.map(r=>r.id))
 for(const r of priorRows)assert.deepEqual(prior.accounts.paid[r.id],{cr:r.cr,t:r.t})
 assert.deepEqual(Object.keys(w.accounts.paid),rows.map(r=>r.id))
 let last=0
 for(const r of rows){
  assert.ok(ids.includes(r.id))
  assert.deepEqual(w.accounts.paid[r.id],{cr:r.cr,t:r.t})
  assert.equal(r.cr,start.economy.contracts[r.id])
  assert.ok(r.t>=last&&r.t<=w.t&&r.credits>=0&&r.share>=0&&r.share<=1)
  assert.ok([r.kwh,r.feed,r.tail].every(n=>Number.isFinite(n)&&n>=-1e-6))
  last=r.t
 }
 if(stage==='caught'){
  assert.deepEqual(new Set(rows.map(r=>r.id)),new Set(ids))
  assert.deepEqual(read('ledger'),rows)
  assert.deepEqual(read('orbital-rows'),rows)
  assert.deepEqual(read('built700-rows'),rows.slice(0,-1))
  assert.ok(w.t>rows.at(-1).t)
  assert.equal(w.driver.length,700)
  assert.ok(w.driver.last.actual>=1680&&w.driver.result.caught)
  assert.ok(w.driver.last.structure.unstable&&w.driver.last.structure.mode==='joint')
  assert.equal(rows.at(-1).id,'orbital')
 }
 const account={
  '着陸直後の残高':start.credits,'達成契約':contractIncome(w),'客機':w.port?.earned||0,
  '計算販売':w.computeCredits,'研究料':w.crew?.research||0,'補給便・中継料':-w.accounts.freight,
  '有人便':-(w.crew?.paid||0),'制動網・捕集船':-(w.driver?.fees||0),
  '地球との通信・演算':-((w.offload?.linkCost||0)+(w.offload?.cpuCost||0))
 }
 const expected=Object.values(account).reduce((a,b)=>a+b,0)
 assert.ok(Math.abs(w.credits-expected)<1e-5,[level,stage,w.credits,expected].join(' '))
 account['記録時残高']=w.credits
 console.log(level,stage,rows.length,worldResult(w))
 let residence
 if(w.accounts.paid.division){
  const before=read(level==='standard'?'airlockLane':'aditReady')
  const rooms=before.habitats.filter(h=>h.method==='adit')
  const plan={count:4,days:98,lock:rooms.find(h=>h.kind==='lock').id,backup:true,recycle:true,shift:8}
  const forecast=readiness(before,{...plan,...crewQuote(before,plan)})
  const returned=w.crew.returned.flatMap(ship=>ship.people).filter(p=>rooms.some(h=>h.id===p.home))
  assert.ok(returned.length>=4&&w.crew.people.length===0)
  residence={annual:forecast.annual,peak:Math.max(...returned.map(p=>p.dose)),count:returned.length}
 }
 return {level,name,stage,rows,account,first,start,w,residence,prior,priorRows}
})
const complete=stages.every(stage=>stage==='caught')
const row=(label,fn)=>'|'+label+'|'+runs.map(fn).join('|')+'|\n'
const head=title=>row(title,r=>r.name)+row('---',()=>'---:')
let text='# 依頼 34　教示から全契約への通し検査\n\n'
text+=complete?'入門・標準・現実とも、初便から全契約を達成し、700 m 射出線からの荷を捕集した。\n\n':
 '**未完**。各列は記載した保存地点までを照合した。未確認の契約は「—」で示す。\n\n'
text+='標準初便（着陸時 4,191 kg、初期種 554）で新規開始。各列は独立した旅程。資金や現実度の調整、他の実走からの入金や在庫の移し替えはない。客機用の用地を残す依頼 31 の別配置を使用した。\n\n'
text+='## 中断と再開\n\n'
text+='12 月 20 日 11 時 38 分ごろの中断後も、実走の保存は 11 時 40 分まで進んだ。入門は射出・捕集の記録を引き継いだ。標準は 500 m 完成後、600 m 用のコイル 10 組を荷下ろし済み。現実は横穴の入口、通路、最初の居室を施工済み。各列で保存時の入金記録が再開後の先頭から同じ順序、値で続くことを検査した。\n\n'
if(complete)text+='当日の実走は中断前が約 70 分（最初の保存 10 時 29 分から）、再開後が約 63 分（12 時 35 分から標準は 12 時 44 分、現実は 13 時 37 分 54 秒の捕集まで）。並行した列は重複して数えず、中断中の待ち時間と再現検査を除くと、合計は約 2 時間 13 分。下表の日数はゲーム内の経過時間。\n\n'
text+=head('実走の進み具合')+
 row('引き継いだ保存',(_,i)=>inherited[i])+
 row('引き継いだ時点（日）',r=>format(r.prior.t/86400))+
 row('引き継いだ契約数',r=>r.priorRows.length)+
 row('今回の集計地点',r=>r.stage)+
 row('集計時点（日）',r=>format(r.w.t/86400))+
 row('達成数',r=>r.rows.length+' / '+ids.length)+
 row('横穴の完成区画数',r=>r.w.habitats.filter(h=>h.method==='adit').length+' / 5')+
 (runs.some(r=>r.w.lineWork?.dig)?row('施工中の区画の搬出量（kg）',r=>{
   const j=r.w.lineWork
   return j?.dig?format(j.sent)+' / '+format(j.dig.spoil):'—'
 }):'')+
 row('射出線の完成延長（m）',r=>r.w.driver.length)+
 row('周回速度での射出・捕集',r=>r.stage==='caught'?'完了':'未完')+'\n'
text+='## 教示と再生\n\n'
text+='最初の 200 kg は 01 の走行、掘削具の上げ下げ、整列、排出を記録した。ふるいを入れ、最初の月産セルを結合してから再生した。入門は固定走路を 2 回。標準と現実は迂回可能な再生を 1 回、満載時に走行区間の終了を指示し、3 往復目は別の列を手動で掘った。全列とも 600 kg を投入し、増車時の焼結材は 23 kg。時刻は着陸からの秒数。\n\n'
text+=head('時刻・回数')+row('記録完了（秒）',r=>format(r.w.teaching.recorded))+
 row('再生完了（往復）',r=>r.w.teaching.laps)+row('02 完成（秒）',r=>format(r.first.t))+'\n'
text+='指令は月面での受信時刻に与えた。地球からの送信操作と通信待ちを含む通しの画面検査は対象外。増車後は [依頼 33 の通し検査](haul33.md) と同じく、地球製チップ搭載の 02 に検査用の連続採掘指令を明示した。この指令はプレイヤー画面から直接は選べない。補給品には別途連続配車を指示した。\n\n'
text+='## 走路の修正\n\n'
text+='標準と現実では、無人搬入後の生活設備の補給便へ向かう 01 が、3 往復目の掘り跡の縁（約 2.13, −6.98 m）で停止した。同じ経路の再試行では脱出できず、各自の `logistics` から東側の補給便に経由点（−3, −12 m）を設定した。全荷の搬入後に経由点を解除。標準の分光観測用の便も同じ経路で搬入できた。02 が採掘路で停止したときは機体を指定して再走行を指示し、実際の到着と排出を待った。いずれも通し検査の操作を変更した。地形、車輪、電力、積載量の計算はそのまま使った。\n\n'
if(runs[2].w.accounts.paid.rolling){
 const read=id=>JSON.parse(readFileSync('logs/pass34/realistic/'+id+'.json'))
 const delivered=read('survey')
 const loss=delivered.history.find(e=>e.type==='landingLost'&&e.cargo?.feed===1)
 assert.ok(loss)
 const lost=read('lost'+Math.floor(loss.t)+'-1')
 assert.equal(lost.landers.length+1,delivered.landers.length)
 assert.ok(Math.abs(lost.credits-delivered.credits-loss.value)<1e-6)
 text+='現実では噴煙の分光観測に成功した後、'+format(loss.t/86400)+' 日に焼結材 1 kg の補給便が着陸に失敗した。失った便の '+format(loss.value)+' Cr を支出に残し、同額でもう 1 便を発注した。\n\n'
}
if(runs[1].w.accounts.paid.proof){
 text+='標準と現実では月産鉄殻の試験区画を（−5, −11 m）に置くと、01 が西の掘り跡で止まった。各自の搬入前の `deepDelivery` に戻り、投入口からほぼ真南に向かえる（−3, −11 m）を選んで加圧試験まで進めた。標準では、最初の搬出用索道を敷設する位置に磁気コア制御の 04 が停まっていた。両列とも 03 を（−11, −10 m）へ、続いて 04 を（−17, −5 m）へ動かして施工場所を空けた。\n\n'
}
if(runs[1].w.habitats.some(h=>h.method==='adit'&&h.tested)){
 text+='標準の横穴では、04 の仮置き位置がエアロックの外扉から約 1 m しか離れておらず、乗員の移送車が到着できなかった。気密試験後の `aditReady` に戻り、04 を（−19, −3 m）まで走らせてから 4 人を迎えた。乗員の帰還後、射出線延伸用の資材を運ぶ前に 04 を（−17, −6 m）へ動かして北側の貨物路を空けた。\n\n'
}
if(runs[0].stage==='caught'){
 text+='入門で 500 m 区間の資材を 6 往復で運ぶと、同じ曲がり角で 1 回ずつ止まった。搬入済みのコイル数が増えても再試行を合算し、6 往復目を連続失敗と判定していた。検査では搬入ごとに区切って上限を適用し、10 組すべての受け取りを確認する。600 m 用の西側着陸地（−35, −15 m）には到達できなかったため、500 m 完成時の保存に戻り、600 m 用は（42, −14 m）、700 m 用は（52, −14 m）に降ろした。\n\n'
}
text+='## 入金記録\n\n'
text+='各欄は **経過日 / 入金後の残高（Cr）/ 月産比率（%）**。1 日は 86,400 秒。月産比率は稼働設備などに組み込んだ月産質量を、その質量と累計輸入質量の和で割った値。同時成立分は同じ精算後の残高を表示。表だけ小数 2 桁に丸めた。\n\n'
text+=head('契約')+row('着陸時',r=>worldResult(r.start))
const order=new Set([...runs.flatMap(r=>r.rows.map(x=>x.id)),...ids])
for(const id of order){
 const c=contracts.find(c=>c.id===id)
 text+=row(c.label[1],({rows})=>{
  const r=rows.find(x=>x.id===id)
  return r?result(r):'—'
 })
}
text+=row('達成数',r=>r.rows.length+' / '+ids.length)+row('記録時点',r=>worldResult(r.w))+'\n'
if(runs.some(r=>r.stage==='caught')){
 const caught=fn=>r=>r.stage==='caught'?fn(r.w):'—'
 const faults={foundation:'地盤崩落',short:'短絡'}
 text+=head('700 m 射出線と捕集後の基地')+
  row('発射速度（m/s）',caught(w=>w.driver.last.actual.toFixed(3)))+
  row('捕集完了（日）',caught(w=>(w.t/86400).toFixed(4)))+
  row('月面に残った乗員（人）',caught(w=>w.crew.people.length))+
  row('事故報告（件）',caught(w=>w.crew.reports.length))+
  row('路線の障害',caught(w=>w.lines.filter(l=>l.fault).map(l=>l.id+' '+(faults[l.fault]||l.fault)).join('、')||'なし'))+
  row('追尾装置の故障',caught(w=>Object.entries(w.health||{}).filter(([,h])=>h.failed==='tracker')
   .map(([id])=>id.replace('cell','セル').replace('towert','発電塔')).join('、')||'なし'))+
  row('走路上で停止中の機体',caught(w=>w.rovers.flatMap((r,i)=>r.stalled?['0'+(i+1)]:[]).join('、')||'なし'))+'\n'
 text+='射出時の構造予測では制動による継手の応力超過と支持喪失が出る。捕集後の射出線の再使用は未検査。\n\n'
}
if(runs.every(r=>r.residence)){
 text+='## 横穴での交代勤務\n\n'
 text+='4 人の配置を交代勤務で維持した。初回の 98 日便を予約する直前に、居室のうち年間予測が最大の値を確認した。ゲーム内の長期滞在の判定値は '+limits.annual+' mSv/年。基準超過の表示が出ても発注は可能で、この実走では交代便を手配した。実績欄は横穴に居住して帰還した各人の滞在中の累積値から最大を取った。\n\n'
 text+=head('線量と人数')+row('年間予測（mSv/年）',r=>format(r.residence.annual))+
  row('個人の滞在中の最大累積線量（mSv）',r=>format(r.residence.peak))+
  row('交代を含む人数',r=>r.residence.count)+'\n'
}
text+='## 資材と電力\n\n'
text+='各欄は **焼結材の在庫 kg / ふるい残渣の在庫 kg / 累計消費電力量 kWh**。検収時点、整数表示。\n\n'
text+=head('節目')
for(const id of ['robot','lunarTie','lunarKW','closure','autoTon','firstCrew','hydroReuse','ballistic','buried','deepYear','division','orbital']){
 text+=row(contracts.find(c=>c.id===id).label[1],({rows})=>{
  const r=rows.find(x=>x.id===id)
  return r?[r.feed,r.tail,r.kwh].map(n=>Math.round(n).toLocaleString('en-US')).join(' / '):'—'
 })
}
text+='\n## 収支の検算\n\n'
text+='初便費用は着陸直後の残高に反映済み。記録時までの累計額で支出を負とした。\n\n'
text+=head('項目（Cr）')
for(const label of Object.keys(runs[0].account))text+=row(label,r=>format(r.account[label]))
text+='\n## 保存データと再現手順\n\n'
for(const {name,level,stage} of runs){
 const p='../logs/pass34/'+level+'/'+stage
 text+='* '+name+'　['+stage+']('+p+'.json) ・ [入金記録]('+p+'-rows.json)\n'
}
text+='\nPowerShell で各列を再実行する。途中からは同じ走行の保存地点名（例 `tie`）を現実度の後に追加する。現実は横穴の入口を投入口の近くに設計する経路を使用する。\n\n'
text+='~~~powershell\n$env:PASS31_ALL="1"\n$env:PASS31_DIR="logs/pass34"\n$env:PASS31_NEAR="1"\n'
for(const level of levels)text+='node tests/through31.mjs '+level+'\n'
text+='node tests/report34.mjs'+(complete?'':' '+stages.join(' '))+'\n~~~\n\n'
text+='集計処理で各保存の入金額・時刻と一覧の全行を突き合わせ、収支と教示履歴を検算する。引数を省くと全現実度で全契約の達成と捕集の成功が必要になる。\n'
text+='\n今回の再開時は同じ環境変数の下で `node tests/through31.mjs standard unloaded600` と `node tests/through31.mjs realistic adit2` を並行して実行した。各保存は同名の `-rows.json` と対で使用する。\n'
const replays=['standard/unloaded600','realistic/adit2','realistic/under','realistic/cleared',...runs.filter(r=>r.stage==='caught').map(r=>r.level+'/caught')]
text+='\n同じ出力先を指定したまま `node tests/replay31.mjs intro/arrival standard/factory realistic/factory intro/buried standard/newBlade realistic/gridLink standard/under realistic/proof '+replays.join(' ')+'` で、各地点から 3,600 刻みの逐次進行と一括進行、1 日分の一括進行と途中で 5 回保存・復元した結果を全項目で照合し、一致した。捕集済みの列では 700 m 完成時から捕集船を再発注し、射出後の入金時点と捕集時点の保存も全項目で一致した。\n'
if(runs[0].stage==='caught')text+='\n入門では 400 m から再度延伸し、500、600、700 m の完成時、周回速度の入金時、捕集時で各保存と入金記録を元の走行と照合した。全項目が一致した。\n'
writeFileSync('docs/through34.md',text)
