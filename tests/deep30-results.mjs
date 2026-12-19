// Audit the independent operational and construction records without
// re-crediting old contracts or adding unrecorded inventory.
import {readFileSync,writeFileSync,existsSync} from 'node:fs'
import assert from 'node:assert/strict'
import {SAVE_VERSION} from '../src/sim.mjs'
import {origin,contractIncome} from '../src/contracts.mjs'
const read=f=>readFileSync(f,'utf8')
const doc=read('MODEL.md').split('## 依頼 30　')[1]
const records=path=>JSON.parse(read('logs/'+path+'.json'))
function close(actual,expected,tol=1e-6){
 assert.ok(Math.abs(actual-expected)<=tol+1e-9,actual+' vs '+expected)
}
const values=line=>line.split('|').slice(2,-1).map(x=>Number(x.replace(/[,%]/g,'')))
function row(predicate,measurements,precision){
 const line=doc.split('\n').find(predicate)
 assert.ok(line)
 const cols=values(line)
 assert.equal(cols.length,measurements.length)
 for(let i=0;i<cols.length;i++)close(measurements[i],cols[i],.5*10**-precision[i])
}
for(const [index,preset] of ['intro','standard','realistic'].entries()){
 const base=records('town27/'+preset+'-ready').w
 const w=records('deep30/'+preset+'-buried'),a=w.accounts
 assert.equal(w.v,SAVE_VERSION)
 assert.equal(w.plan.landed,4191)
 assert.equal(w.seed,554)
 assert.equal(a.adjusted,false)
 assert.equal(w.realism.preset,preset)
 const [h,g]=w.habitats.slice(-2)
 assert.ok(h.proven&&g.tested&&h.shell==='iron'&&g.shell==='glass'&&g.method==='cut')
 assert.ok(g.use==='store'&&g.x===w.chipStore.x&&g.y===w.chipStore.y)
 assert.deepEqual(w.chipStore.vault.map(t=>t.key).sort(),['precision','processor','processor'])
 close(g.excavated,28800);close(g.muck,16800);close(g.replaced,12000)
 assert.equal(g.hauls,120)
 close(h.siteKWh,1.2);close(g.siteKWh,50.616,.0005)
 close(h.local,169);close(g.local,2822)
 assert.ok(a.paid.proof.t<a.paid.buried.t&&a.paid.buried.t<=w.t)
 const o=origin(w)
 close(o.earth,6215.09);close(o.local,8330)
 close(w.credits,w.economy.budget-w.plan.total+contractIncome(w)-a.freight)
 const y=records('deep30/'+preset+'-year')
 close(y.deepStay,365*86400)
 close(y.t-y.start,y.deepStay)
 close(y.contracts.deepYear.t,y.t)
 assert.equal(y.doses.length,20)
 const income=[a.paid.proof.cr,a.paid.buried.cr,y.contracts.deepYear.cr,w.economy.contracts.division]
 for(const [i,title] of ['月産鉄殻の加圧試験','埋め戻し倉庫の備蓄','横穴の4人常駐','計算の分業'].entries()){
  const line=doc.split('\n').find(s=>s.startsWith('|'+title+'|'))
  close(values(line)[index],income[i])
 }
 row(s=>s.includes('/'+preset+'-buried.json)|'),[a.paid.proof.t/86400,w.t,w.t/86400,w.kwh,w.kwh-base.kwh,w.plan.total,a.freight,w.credits,100*o.share],[3,2,3,3,3,2,2,2,2])
 row(s=>s.includes('/'+preset+'-year.json)|'),[y.start,y.t,y.deepStay/86400,Math.max(...y.doses),y.credits],[2,2,0,2,2])
 console.log('PASS',preset,'cargo, earthworks, balance, published values and underground occupancy')
}

// Standalone record. No web fonts, network, or JavaScript at viewing time.
function matrix(start){
 const lines=doc.slice(doc.indexOf('|'+start)).split('\n\n')[0].split('\n')
 const tr=(text,k)=>'<tr>'+text.split('|').slice(1,-1).map(x=>'<'+k+'>'+x.replace(/\[([^\]]+)\]\(logs\/deep30\/([a-z-]+\.json)\)/g,'<a href="$2">$1</a>')+'</'+k+'>').join('')+'</tr>'
 return '<div class="scroll"><table><thead>'+tr(lines[0],'th')+'</thead><tbody>'+lines.slice(2).map(l=>tr(l,'td')).join('')+'</tbody></table></div>'
}
const shots=(...list)=>'<div class="gallery">'+list.map(([name,title,desc])=>{
 const src=name+'.png'
 assert.ok(existsSync('logs/deep30/'+src),src)
 return '<figure><a href="'+src+'"><img loading="lazy" alt="'+title+'" src="'+src+'"></a><figcaption><b>'+title+'</b>'+desc+'</figcaption></figure>'
}).join('')+'</div>'
const page=`<!doctype html>
<html lang="ja"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>月産の殻と地下の町 ｜ 依頼30 実走記録</title>
<style>
*{box-sizing:border-box}html{background:#0a1016;color:#edf3f7;font:16px/1.8 system-ui,"Yu Gothic UI",sans-serif;scroll-padding:1.2rem}
body{max-width:1216px;padding:clamp(18px,4vw,55px);margin:0 auto}header{padding:3vw 0 1.3em}
h1,h2,b{line-height:1.45;font-feature-settings:"palt"}h1{font-size:clamp(1.85rem,4vw,3.2rem);margin:10px 0}
h2{font-size:clamp(1.3rem,3vw,1.85rem);border-top:1px solid #36505e;padding-top:1.2em;margin-top:2em}
em{color:#fdc074;font:600 .82em/1.5 monospace;letter-spacing:.13em}p{max-width:54em;color:#c7d4dc}a{color:#85e6d7;text-underline-offset:.3em}a:focus-visible{outline:2px solid #fdc074}
nav{display:flex;gap:.7em 1.6em;flex-wrap:wrap}.gallery{display:grid;gap:1.5em;grid-template-columns:repeat(auto-fit,minmax(min(410px,100%),1fr));margin:2.2em 0}
figure{min-width:0;margin:0}figure img{display:block;width:100%;background:#111e28;border-radius:6px}figcaption{color:#bfced8;font-size:.92em}figcaption b{display:block;color:white;font-size:1.16em;margin:.8em 0 .2em}
table{border-collapse:collapse;width:100%;white-space:nowrap;font-variant-numeric:tabular-nums;font-size:.9em}
.scroll{overflow-x:auto;margin:1.5em 0}th,td{padding:.68em .8em;border-bottom:1px solid #263844;text-align:right}
th{font-weight:600;color:#a7c7d4;background:#16232d}td:first-child,th:first-child{text-align:left}td:last-child{text-align:left}tbody tr:hover{background:#12212c}
footer{border-top:1px solid #36505e;margin-top:4em;padding:2em 0}
</style>
<header id="top"><em>LUNAR ROBOT FACTORY　 /　30</em>
<h1>月産の殻と地下の町</h1>
<p>標準構成で着陸した基地から、地球製の計算チップを地下へ移すまで。建設と運転の記録を、撮影した場面と照らし合わせられます。画像を選ぶと原寸で開きます。</p>
<nav><a href="#build">建設と収支</a><a href="#hull">殻と加圧試験</a><a href="#underground">地下と常駐</a><a href="#division">計算の分業</a><a href="#safety">安全と事故調査</a><a href="#frames">描画計測</a></nav></header>
<main><h2 id="build">01　建設と収支</h2>
<p>依頼27の受入準備時点から資金や物資を追加せずに再開。初便4,191 kgと補給5便2,024.09 kgを使いました。基地に組み込んだ月産資材は8,330 kgで、埋め戻した砂12 tは含みません。</p>
${matrix('現実度と最終保存')}
<p>日数と累積電力量は着陸時点から、追加電力量は再開時点からの値です。現実度名を選ぶと保存記録を開けます。</p>
${matrix('成果|入門')}
<p>契約金は信頼係数1の場合。第1・2契約は通しの建設実走です。第3契約は据付済みの地下棟、第4契約は前提を達成済みとした分業の独立試験で確認しました。</p>
<h2 id="hull">02　地球から運ぶ布、月で溶接する鉄</h2>
${matrix('7 m³の地上居室')}
<p>入門での見積もり。34.45 kPa、鉄は1 mm、窓と補修材なし。便数には製造設備を含みません。比較画面の100 Kの余裕は目標圧を維持する場合です。</p>
${shots(['cloth-packed','展開前','折り畳んだ外皮を輸送帯で固定した状態。'],['cloth-open','展開後','布の膨らみと拘束帯。開口部は地球製の枠で保持。'],['iron-weld','電子ビーム溶接','回収車01が造形機の電子銃を現場へ運んで施工。'],['iron-proof','気密試験後の加圧','増圧した区画を橙色の札で表示。'],['iron-dial','外側の圧力計','圧力と試験状態を近景で確認。'],['comparison','施工前の見積もり','補給便、工期、漏れ、冷えたときの余裕を比較。'],['proof-test','試験中の計器','2 mmの殻で試験圧43.06 kPa、保持300秒時点。'],['cut-dig','開削','掘削した量に応じて溝の底が下がります。'])}
<h2 id="underground">03　地下の熱と暮らし</h2>
${shots(['cut-weld','溝の中での溶接','撮影用の開削室は鉄製。建設実走では焼結ガラス質を選択。'],['cut-fill','埋め戻し','仮置きした土を戻し、地表に放熱板と物資用の口を残します。'],['adit-portal','横穴の地上口','外扉の前に出入り用の空間を確保。'],['adit-shaft','一人称で立坑を下りる','地上のエアロックから横穴の通路へ。'],['adit-inside','横穴の支保と連絡通路','開いたハッチを通して奥の区画を見たところ。'],['section','土被り2 mの備蓄庫','地表と地山の温度、年線量予測、ポンプと放熱板の熱収支を表示。'])}
<p>別試験で、据付済みの横穴に4人が同時に住む状態を5便の交代で365日維持しました。線量は各人の滞在期間での最大値です。</p>
${matrix('実走記録|4人入居')}
<h2 id="division">04　地球に計画を依頼する</h2>
<p>地球計算はゲーム内の模擬サービスです。直通の伝搬往復は2.6秒。さらに転送と処理の時間がかかります。使用量と計算時間に応じて通信料と処理料を支払います。</p>
${matrix('依頼|月→地球')}
${shots(['division-outage','計算チップ1枚・25 g','計画を地球に依存し、フレア中は手順が停止。保温は維持。'],['division','計算チップ2枚・50 g','計画を月面に保持し、同じ障害中に運搬を続行した後の記録。'])}
<h2 id="safety">05　4人で365日を60回</h2>
<p>依頼28の地上5区画で、現実度ごとに乱数の種1〜20を運用。居室50 cm、退避室75 cmで、長期の推奨2 mに届かない条件です。延べ20人の交代制です。</p>
${matrix('現実度|4人365日')}
<p>現実では入居中に設備の被弾786回と基板の一時的な誤動作178回がありました。高温警報は退避室に4人分の熱が集中したときのものです。全試行で死傷はありませんでしたが、極端な事象の安全性を保証する件数ではありません。基地全体を破壊する隕石はモデルの対象外です。</p>
<nav><a href="../crew30/summary.txt">60試行の集計</a><a href="../crew30/realistic-1-thermal.json">退避時刻を変えた26事象</a></nav>
${shots(['inquiry','事故調査報告書の表示例','依頼28の別の事故記録を読み込み、当時の警報と操作から経過・要因・対策を示した例です。'])}
<h2 id="frames">06　描画計測</h2>
<p>Edge、GeForce RTX 5060 Ti、1280 × 720、高画質。60 fps上限の60描画と、別に測ったGPU時間です。実機VRは未検証です。</p>
${matrix('場面|フレーム中央値')}
</main><footer><nav><a href="#top">先頭に戻る</a><a href="view30-high.md">描画計測の詳細</a><a href="../../MODEL.md">計算の仮定・再現方法</a><a href="../../play/LunarRobotFactorySimulator.html">ゲームを開く</a></nav></footer></html>`
writeFileSync('logs/deep30/index.html',page)
