// Rebuild via node tests/experiment-sheets.mjs --write after changing a guide.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {circuit,pages,names,guide,commonSafety} from '../src/experiment-guides.mjs'
import {fields} from '../src/experiment-values.mjs'

const style=readFileSync(new URL('../src/experiments.css',import.meta.url),'utf8')
const diagrams=style.slice(style.lastIndexOf('\n.ex-circuit{'))
export const sheetsFile=new URL('../docs/experiments.html',import.meta.url)
export const sheets='<!doctype html><html lang="ja"><head><meta charset="utf-8">'+
 '<meta name="viewport" content="width=device-width,initial-scale=1"><title>地上で確かめる　月面工場の制御部品</title>'+
 '<style>'+diagrams+`
 @page{size:A4 portrait;margin:12mm 15mm}
 *{box-sizing:border-box}
 body{margin:0;background:#e2e7e7;color:#172a36;font:10pt/1.55 "Yu Gothic",Meiryo,sans-serif}
 article{margin:8mm auto;padding:12mm 15mm;background:white;width:min(100%,210mm);min-height:297mm}
 header{display:flex;align-items:center;justify-content:space-between;border-bottom:2px solid #185b5c;color:#155556;font-weight:700;letter-spacing:.08em;padding-bottom:1.2mm}
 h1{font-size:21pt;line-height:1.25;margin:3mm 0 1mm}
 h2{font-size:11pt;margin:2.2mm 0 .3mm;color:#155556}
 p{margin:0}
 .warning{border:1.3pt solid #8d501b;padding:1.8mm 2.4mm;margin:2.6mm 0 1mm}
 .warning b{color:#733b13}
 .diagram{display:grid;grid-template-columns:1.8fr 1fr;gap:4mm;align-items:center;margin:2mm 0;border-block:1px solid #8fa5ae;padding:2mm 0}
 .diagram p{font-size:9pt}
 .ex-circuit .coil{stroke:#8d501b;stroke-width:3}
 .ex-circuit .rod{stroke:#155556;stroke-width:3}
 ol{padding-left:1.6em;margin:.5mm 0}li{padding-left:.4em;margin:1.3mm 0}
 li::marker{color:#155556;font-weight:bold}
 .log{display:grid;grid-template-columns:1fr 1fr;column-gap:6mm}
 .log span{border-bottom:1px solid #63777d;padding:2mm 0;font-size:9pt}
 .notes{margin-top:4mm;color:#3c5662;letter-spacing:.06em;line-height:8mm;border-bottom:1px solid #63777d}
 @media screen and (max-width:650px){article{padding:5mm}.diagram,.log{grid-template-columns:1fr}}
 @media print{body{background:white}article{padding:0;width:auto;min-height:0;margin:0;break-after:page}article:last-of-type{break-after:auto}}
 </style></head><body>`+pages.map((id,i)=>{
  const g=guide(id,true)
  return '<article id="'+id+'"><header><span>月面工場　 /　 地上で確かめる</span><span>実験ノート　0'+(i+1)+'　/　04</span></header>'+
   '<h1>'+names(true)[id]+'</h1><p>'+g.goal+'</p>'+
   '<p class="warning"><b>通電前に　</b>'+commonSafety(true)+g.safety+'</p>'+
   '<h2>用意するもの</h2><p>'+g.kit+'</p><div class="diagram">'+circuit(id,true)+'<p>'+g.wiring+'</p></div>'+
   '<h2>測り方</h2><ol>'+g.steps.map(s=>'<li>'+s+'</li>').join('')+'</ol>'+
   '<h2>試算の目安（実測前の仮定）</h2><p>'+g.expected+'</p>'+
   '<h2>うまくいかないとき</h2><p>'+g.trouble+'</p>'+
   '<h2>実験値の世界で置き換える量</h2><p>'+g.limits+'</p>'+
   '<div class="log">'+fields(id,true).map(([,name,u])=>'<span>'+name+'　（'+u+'）</span>').join('')+
   '</div><div class="notes">日付・試料・気付いたこと</div></article>'
 }).join('\n')+'</body></html>\n'
if(process.argv.includes('--write')){
 mkdirSync(new URL('../docs/',import.meta.url),{recursive:true})
 writeFileSync(sheetsFile,sheets)
}
