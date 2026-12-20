// Reconcile the reported observations with actual saved worlds. Run after
// the separate and linked campaigns. These checks never create inventory.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {contractIncome} from '../src/contracts.mjs'
import {SAVE_VERSION,restorePower} from '../src/sim.mjs'

const read=name=>JSON.parse(readFileSync('logs/port29/'+name+'.json','utf8'))
const text=readFileSync('MODEL.md','utf8').split('## 依頼 29　')[1]
const table=(label,i)=>text.split(label)[1].split('\n\n')[0].split('\n').slice(2)[i].split('|').slice(1,-1)
const round=(x,n=3)=>x.toFixed(n).replace(/\B(?=(\d{3})+\.)/g,',')
const close=(x,y)=>assert.ok(Math.abs(x-y)<1e-6,x+' ≠ '+y)
const title=['入門','標準','現実']
const routes={direct:[],linked:[]}
const number=(x,n=2)=>x.toLocaleString('ja-JP',{maximumFractionDigits:n,minimumFractionDigits:n})
const ids=['cleanPad','hydroReuse','driverTest','ballistic']
function checkBalance(w){
 restorePower(w)
 assert.equal(w.v,SAVE_VERSION)
 close(w.credits,w.economy.budget-w.plan.total+contractIncome(w)-w.accounts.freight+
  w.port.earned+(w.port.exportNet||0)+w.computeCredits-(w.driver?.fees||0))
}
for(const [i,key] of ['intro','standard','realistic'].entries()){
 const file=name=>read(key+'-'+name)
 const port=file('port')
 const handoff=file('port-reused')
 checkBalance(handoff)
 const linked=file('linked-ballistic')
 const direct=file('ballistic')
 const p=linked.w.accounts.paid
 for(const [n,id] of ids.entries()){
  assert.equal(p[id].cr,+table('|契約|入門 Cr|',n)[i+1])
  if(n)assert.ok(p[id].t>p[ids[n-1]].t)
 }
 for(const id of ids.slice(0,2))assert.deepEqual(handoff.accounts.paid[id],p[id])
 const first=linked.rows.find(r=>r.stage==='handoff')
 for(const k of ['credits','t','feed','kwh'])assert.equal(first[k],handoff[k])
 const pairs=[]
 for(const run of [direct,linked]){
  const {w,rows}=run
  checkBalance(w)
  const a=rows.find(r=>r.stage==='trial'),b=rows.at(-1)
  assert.equal(b.stage,'ballistic')
  assert.equal(w.driver.sections.length,1)
  assert.equal(w.driver.sections[0].kg,1245)
  assert.equal(w.driver.net.kg,250)
  assert.ok(w.driver.tested&&w.driver.result.caught&&w.driver.result.flight.range>=10000)
  close(a.feed-b.feed,10)
  close(w.driver.net.cargo.feed,10)
  pairs.push([a,b])
 }
 for(const [n,name] of ['direct','linked'].entries()){
  const [trial,delivery]=pairs[n]
  const stages=n?[port.find(r=>r.stage==='sealed'),port.find(r=>r.stage==='reused'),trial,delivery]:[trial,delivery]
  routes[name].push(stages.map((r,j)=>{
   const step=j+(n?0:2),award=ids[step]
   const {w}=n?linked:direct
   close(w.accounts.paid[award].t,r.t)
   return [title[i],['無飛散着陸','再使用着陸','100 m 試射','10 km 受領'][step],
    number(r.t/86400,4),number(r.kwh,3),number(w.accounts.paid[award].cr,0),number(r.credits,3)]
  }))
 }
 const values=r=>[round(r.t/86400,4),round(r.kwh),round(r.credits)]
 assert.deepEqual(table('|現実度|試射 日|',i).slice(1),pairs[1].flatMap(values))
 for(const [k,row] of pairs[0].entries()){
  const t=table('|現実度|工程|',i*2+k)
  assert.deepEqual([t[2],t[3],t.at(-1)],values(row))
 }
 console.log('PASS',key,'two routes, cargo, cash, receipts and published observations')
}
for(const a of read('challenge')){
 assert.equal(a.shipped,0)
 assert.ok(a.shortfall>0&&a.missing.length)
}
const retry=read('expansion')
assert.equal(retry.meters,200)
assert.equal(retry.shipped,0)
assert.equal(round(retry.shortfall),'94.309')
console.log('PASS two procurement attempts and 200 m retry')


const picture=(id,label)=>'<a class="photo" href="'+id+'.png"><img alt="'+label+'" src="'+id+'.png"><span>'+label+'　↗</span></a>'
const tr=(tag,cells)=>'<tr>'+cells.map(c=>'<'+tag+'>'+c+'</'+tag+'>').join('')+'</tr>'
const matrix=(head,sets)=>'<div class="scroll"><table><thead>'+tr('th',head)+'</thead>'+
 sets.map(rows=>'<tbody>'+rows.map(row=>tr('td',row)).join('')+'</tbody>').join('')+'</table></div>'
const measured=key=>matrix(['現実度','契約','初便からの日数','全基地 kWh','報酬 Cr','残高 Cr'],routes[key])
const plans=read('challenge')
const comparisons=label=>text.split(label)[1].split('\n\n')[0].split('\n').slice(2).map(r=>r.split('|').slice(1,-1))
const build=comparisons('|工事の量|'),op=comparisons('|運転の量|')
const results=`<!doctype html><html lang="ja"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>敷地 A　宇宙港とマスドライバーの実走記録</title>
<style>
*{box-sizing:border-box}body{margin:auto;background:#0a121b;color:#f1f7f9;max-width:1090px;padding:clamp(16px,4vw,44px);font:16px/1.8 system-ui;font-variant-numeric:tabular-nums}
h1,h2,h3{font-weight:650;line-height:1.35;margin:15px 0}h1{font-size:clamp(28px,4vw,43px);letter-spacing:.045em}h2{margin-top:52px;font-size:25px;border-top:1px solid #273d50;padding-top:24px}
b,small,a{color:#70e9d8}b{margin-right:12px}small{font-size:14px;letter-spacing:.08em}strong{color:#ffd287}p{color:#c1d1dd;margin:.7em 0}
a{font-weight:600;text-underline-offset:4px}nav,.photos{display:flex;flex-wrap:wrap;gap:16px;margin:16px 0}
.photo{flex:1 1 288px;text-decoration:none;font-size:15px;color:#d2e0eb}
img{display:block;width:100%;margin-bottom:6px;border-radius:6px}
table{width:100%;border-collapse:collapse;text-align:right;font-size:15px;white-space:nowrap}th{font-weight:600;color:#88adbe}
td,th{padding:7px 12px;border-bottom:1px solid #223443}td:first-child,td:nth-child(2),th:first-child,th:nth-child(2){text-align:left}
tbody+tbody{border-top:2px solid #4b6775}td:last-child{color:#ffd287}tr:hover{background:#192b3a}.scroll{overflow:auto;margin:14px 0}
input{accent-color:#77eada}label{display:inline-block;margin:3px 6px 3px 0;border:1px solid #344f60;padding:5px 11px;border-radius:5px;cursor:pointer}
input:checked+label{background:#1d4148;color:#92f7ea}#both:checked~#direct,#only:checked~#linked{display:none}
@media print{body{background:white;color:#111}p,td:last-child,th,strong,b,small,a,.photo{color:#111}nav,input,label{display:none}
#linked,#direct{display:block!important}.scroll{overflow:visible}h2{break-after:avoid}tr,.photo{break-inside:avoid}}
</style>
<small>LOLA / SITE A　　29　　保存形式 27</small>
<h1>宇宙港とマスドライバー</h1>
<p>標準の初便から、3 現実度すべてで月産燃料による再使用と 10 km の弾道輸送を達成した。月外へ年 1,000 t を出す公開課題は、輸入中心と月産中心の両案で資金が尽きた。</p>
<nav><a href="#runs">実走の表</a><a href="#annual">年 1,000 t への挑戦</a><a href="#estimate">脱出線の試算</a><a href="index.html">全 10 場面の画像</a><a href="../../MODEL.md">式・仮定・検査手順</a></nav>
<div class="photos">${picture('overview','宇宙港の全景')}${picture('orbit','周回速度での分離')}</div>
<h2 id="runs"><b>01</b>初便からの経過時間と収支</h2>
<p>残高は契約の入金直後。電力量は工事や装荷、充電を含む全基地の累計で、現実度ごとに同じ初便 4,191 kg を使った。指令は月側での受信時刻に実行した。</p>
<input type="radio" id="both" name="route" checked><label for="both">宇宙港を先に運用</label>
<input type="radio" id="only" name="route"><label for="only">工場から試験線へ直行</label>
<div id="linked">${measured('linked')}<p>着陸機が燃料補給後に再び着陸した時点の基地を引き継ぎ、マスドライバーの資材を大型便で搬入した。</p></div>
<div id="direct">${measured('direct')}<p>現実では大型便の支払い後に 13.18 Cr が残った。試射後の報酬を受け取ってから制動網を購入した。</p></div>
<h3>現地推進剤の効果</h3>
<p>標準で地球発の貨物 100 kg を仮定すると、従来の再使用の節約は 1.898 Cr、現地水素では <strong>9.942 Cr</strong>。差額で機器代 124 Cr を賄うだけでも 16 便を要する。採氷、設備の輸送と電力は別途必要。実走の地球発貨物は 1 kg だった。想定した価格では地球低軌道への販売は曳航費で赤字になる。</p>
<div class="photos">${picture('transfer','液水素と液酸の補給')}${picture('corridor','乗降用の与圧通路')}${picture('test','運搬台に保持した試射')}</div>
<h3>100 m の試験線から 10 km 先へ</h3>
<p>地球からの機材 1,245 kg、現地焼結 3,000 kg、盛土 2,783.81 kg。回収車と結合機で 13 往復、敷設機で 12 往復。100 m の試験線で、着地点の低い方位 128° に焼結材 10 kg を放した。初速 167.123 m/s、飛行時間 59.63 秒。事前に運んだ 250 kg の制動網で、起点から 10,014.54 m の地点で受領した。</p>
<p>第 5 契約は <strong>施工済み 5 km の運転試験</strong>。3 現実度で 1,680.023 m/s に到達し、入門 1,080、標準 900、現実 1,125 Cr を受領した。周回速度の達成後も捕集に失敗すれば再落下する。</p>
<h2 id="annual"><b>02</b>月外へ年 1,000 t を出せたか</h2>
<p>標準で最初の回収車を作った時点から、二つの資材調達順を試した。下の 3 行目だけは宇宙港の再使用後からやり直した。どれも不足額は次に必要な補給便 1 便分。</p>
${matrix(['方針','施工長','経過日','残高 Cr','不足 Cr','月外へ'],[[...plans.map(p=>[p.local?'B　月産中心':'A　輸入中心','0 m',number(p.t/86400,3),number(p.credits),number(p.shortfall),'0 t']),['A　宇宙港経由',retry.meters+' m',number(retry.days,3),number(retry.credits),number(retry.shortfall),'0 t']]])}
<p>A はコンデンサの 4 箱目、B はガラス工場を発注できなかった。宇宙港の収入を使うと A は 2 区間まで進んだが、3 区間目の輸入資金が足りなかった。別の資金調達や建設順は試す余地がある。</p>
<h2 id="estimate"><b>03</b>月の脱出速度 2,380 m/s に向けた試算</h2>
<p>方位 247° の地形で、100 kg の焼結材を 1 万発送ると仮定した。電源 1 系統での定格計算。工場の増設、材料生産、地球からの輸送、故障を除く。数百 m に及ぶ橋脚の強度は未検証。</p>
${matrix(['工事と運転','A　30 g','B　300 g'],[build,op])}
<p>3 g の加速でも脱出までに 96.27 km が必要になる。人は着陸機で運ぶ。B の 300 g は月産ロボットの仮定上限 30 g を超えるため、金属などに用途を限る。</p>
<div class="photos">${picture('ballistic','10 km の弾道図')}${picture('hazard','半速までしか加速できない場合の落下域')}</div>
<p>画像と描画計測には設備を用意した検査用データを使用。高画質 1280 × 720 の Edge で 10 km の起点から撮影したときのフレーム時間は中央値 16.70 ms、95 パーセンタイル 16.80 ms。</p>
<nav><a href="index.html">画像一覧</a><a href="driver-high.md">描画計測</a><a href="challenge.json">調達の実走記録</a><a href="expansion.json">再試行</a><a href="estimate.json">全長の試算値</a></nav></html>`
writeFileSync('logs/port29/results.html',results)

