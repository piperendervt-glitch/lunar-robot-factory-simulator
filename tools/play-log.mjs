// What is in a recorded visit?
//   node tools/play-log.mjs [folder]   the newest in recordings/ if none is named
import {existsSync,readFileSync,readdirSync,statSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {readLog,clockOf,voice} from '../src/play-lines.mjs'
import {folder} from './play-http.mjs'

const dir=process.argv[2]?resolve(process.argv[2]):existsSync(folder)&&readdirSync(folder).filter(d=>/^\d{8}-\d{6}$/.test(d)).sort().map(d=>join(folder,d)).at(-1)
if(!dir||!existsSync(join(dir,'moves.jsonl'))){console.error('記録がありません: '+(dir||folder));process.exit(1)}
const log=readLog(readFileSync(join(dir,'moves.jsonl'),'utf8')),{frames,events}=log
const clock=ms=>{const s=Math.max(0,ms)/1000;return Math.floor(s/60)+':'+(s%60).toFixed(1).padStart(4,'0')}
console.log(dir+'\n始めた時刻 '+log.head?.started+'　眺めた日 '+log.head?.utc)
if(frames.length){
 const a=frames[0].now,b=frames.at(-1).now,gaps=frames.filter((f,i)=>i&&f.now-frames[i-1].now>250).length
 console.log('動き　'+clock(b-a)+'　'+frames.length+' コマ（毎秒 '+(1000*(frames.length-1)/(b-a)).toFixed(0)+'）　0.25 秒を超える途切れ '+gaps+
  '\n　　　手の位置が分かるコマ　左 '+Math.round(100*frames.filter(f=>f.left?.[0]).length/frames.length)+' %　右 '+Math.round(100*frames.filter(f=>f.right?.[0]).length/frames.length)+' %')
}
const path=join(dir,'voice.wav'),t=log.head?.vlog?null:clockOf(log.anchors)
if(log.head?.vlog){
 const closed=log.events.at(-1)?.name==='end'&&!log.torn
 console.log('Vlog　動きのみ。マイク不使用。'+(closed?'記録終了':'記録中または途中で中断'))
}else if(t&&existsSync(path)&&statSync(path).size>44){
 // Loudness of each second, and how much of the file is exactly silent.
 const b=readFileSync(path),n=(b.length-44)/voice.bytes|0,db=[]
 let zero=0
 for(let s=0;s+voice.rate<=n;s+=voice.rate){
  let sum=0
  for(let i=s;i<s+voice.rate;i++){const v=b.readIntLE(44+3*i,3)/8388608;if(!v)zero++;sum+=v*v}
  db.push(10*Math.log10(sum/voice.rate+1e-14))
 }
 const sorted=[...db].sort((x,y)=>x-y)
 console.log('音　　'+clock(1000*n/voice.rate)+'　最も静かな 1 秒 '+(sorted[0]??0).toFixed(0)+' dB、中ほど '+(sorted[db.length>>1]??0).toFixed(0)+' dB、最も大きい 1 秒 '+(sorted.at(-1)??0).toFixed(0)+' dB'+
  '\n　　　完全な無音 '+Math.round(100*zero/Math.max(1,db.length*voice.rate))+' %（多い時は、ヘッドセットの雑音抑制が息まで消している疑いがあります）'+
  '\n　　　失われた音 '+Math.max(0,t.lost).toFixed(0)+' ms'+(frames.length?'　動きの初めのコマは voice.wav の '+clock(1000*t.sample(frames[0].now)/voice.rate):''))
 const mic=events.filter(e=>e.name==='mic').at(-1)?.data
 console.log('　　　マイク '+(mic?.name||'なし'))
}else console.log('音　　なし')
const named=events.filter(e=>!['eyes','options','floor','press'].includes(e.name))
const zero=frames[0]?.now??log.head?.now
console.log('出来事\n'+named.map(e=>'　'+clock(e.now-zero)+'　'+(e.name==='trial'?e.data.type+(e.data.id?' '+e.data.id:''):e.name+(typeof e.data==='string'?' '+e.data:''))).join('\n'))
if(log.torn)console.log('途中で切れた行 '+log.torn)
