import {readFileSync} from 'node:fs'

// Only print known labels and numbers. Never echo paths or arbitrary fields.
const number=n=>Number.isFinite(n)&&n>=0?n.toFixed(2):'—'
const count=n=>Number.isSafeInteger(n)&&n>=0?n:'—'
function picture(eye){
 if(!eye||![eye.width,eye.height,eye.viewportWidth,eye.viewportHeight].every(n=>Number.isSafeInteger(n)&&n>0))return '—'
 const x=number(100*eye.width/eye.viewportWidth),y=number(100*eye.height/eye.viewportHeight)
 const scale=x===y?x+'%':x+'%×'+y+'%'
 return eye.width+'×'+eye.height+' ('+scale+', MSAA '+count(eye.samples)+')'
}
const phases=[
 ['request','response','要求 → 応答'],
 ['response','referenceSpace','応答 → 参照空間の要求'],
 ['referenceSpace','referenceReady','参照空間の取得'],
 ['setSession','configured','セッション設定'],
 ['configured','callback','設定 → 初回コールバック'],
 ['configured','sign','設定 → 初回の待機表示'],
 ['prepare','prepared','準備'],
 ['prepared','scene','準備完了 → 初回の景色'],
 ['request','scene','要求 → 初回の景色']
]
export function describeXR(report){
 if(report?.version!==1||!Array.isArray(report.events)||!Array.isArray(report.segments)||
    !Number.isFinite(report.elapsedMs))throw Error('Invalid XR report')
 const {events,segments,elapsedMs}=report
 const first=name=>events.find(e=>e.name===name)?.ms
 const lines=['接続と準備 (ms)']
 for(const [from,to,label] of phases){
  const start=first(from),end=first(to)
  if(!Number.isFinite(start))continue
  if(Number.isFinite(end))lines.push(label+'  '+number(end-start))
  else if(from==='request'&&to==='response')
   lines.push('応答の記録なし。要求から記録末尾まで '+number(elapsedMs-start)+' ms')
 }
 for(const [name,label] of [['cancel','中止'],['failed','接続失敗'],['entryRejected','入場失敗'],['stop','終了']]){
  if(Number.isFinite(first(name)))lines.push(label+'  +'+number(first(name)))
 }
 // Count even the visible time with no callbacks, including a stall at the end.
 // The first and last callback of a segment alone would omit those gaps.
 const ready=first('prepared')
 if(Number.isFinite(ready)){
  let visible,ms=0,done=0
  for(const e of [...events,{name:'stop',ms:elapsedMs}]){
   if(e.name!=='visibility'&&e.name!=='stop')continue
   if(visible!==undefined)ms+=Math.max(0,e.ms-Math.max(visible,ready))
   visible=e.name==='visibility'&&e.state==='visible'?e.ms:undefined
  }
  for(const s of segments)if(s.phase==='scene'&&s.fromMs>=ready)done+=s.scene
  lines.push('準備後の可視時間 '+number(ms)+' ms、景色の両眼完了 '+count(done)+' 回、毎秒 '+number(ms>0?1000*done/ms:null)+' 回')
 }
 const status={active:'有効',unsupported:'非対応',rayTracing:'レイトレーシングの計測を優先',busy:'他の計測を優先',lost:'描画接続が切断',error:'計測失敗'}
 lines.push('GPU 計測 '+(Object.hasOwn(status,report.gpuStatus)?status[report.gpuStatus]:'記録なし'))
 if(segments.length){
  lines.push('区間ごとの時間は ms。開始は記録先頭から。切替は前の条件からの間隔。')
  lines.push('開始\t区間\t設定Hz\t呼出/秒\t間隔P95\t間隔最大\t処理P95\tGPU平均\tGPU最大\t標本数\t切替\t両眼完了\t未完了\t例外\t間隔P99\t左眼\t右眼')
  for(const s of segments){
   const {intervalMs:i,callbackMs:c,gpuMs:g}=s
   lines.push([number(s.fromMs),s.phase==='scene'?'景色':'準備',number(s.sessionHz),
    number(i?.mean>0?1000/i.mean:null),number(i?.p95),number(i?.max),number(c?.p95),
    number(g?.mean),number(g?.max),count(g?.n??0),number(s.transitionMs),count(s.sign+s.scene),count(s.incomplete),count(s.exceptions),
    number(i?.p99),picture(s.left),picture(s.right)
   ].join('\t'))
  }
  // The file contains rounded percentiles per window, not individual frame times.
  const measured=segments.filter(s=>s.phase==='scene'&&Number.isFinite(s.intervalMs?.p95)&&s.intervalMs.p95>=0)
  if(measured.length){
   const slow=measured.filter(s=>s.intervalMs.p95>13.89)
   const worst=measured.reduce((a,b)=>a.intervalMs.p95>=b.intervalMs.p95?a:b)
   lines.push('景色の間隔P95が13.89 msを超えた区間（72 FPS基準） '+slow.length+' / '+measured.length+
    '、最長のP95 '+number(worst.intervalMs.p95)+' ms（開始 '+number(worst.fromMs)+' ms）')
  }
  lines.push('各眼の倍率はWebXRの描画領域に対する幅・高さです。')
 }
 lines.push('両眼完了はアプリ側の回数です。ヘッドセットの表示頻度は測れません。')
 return lines.join('\n')
}

if(import.meta.main){
 try{
  if(process.argv.length!==3)throw Error()
  console.log(describeXR(JSON.parse(readFileSync(process.argv[2],'utf8'))))
 }catch{
  console.error('保存した VR 診断を読み取れません。使い方  node tools/xr-report.mjs vr-diagnostics.json')
  process.exitCode=1
 }
}
