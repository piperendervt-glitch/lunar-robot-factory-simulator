// The lines Earth Control speaks when it is called (src/advice-text.mjs).
//
//   node tools/audiogen/guide59.mjs manifest [folder]   write ja.json and en.json for eleven.mjs
//   node tools/audiogen/guide59.mjs master [folder]     radio filter → src/audio/voice, needs ffmpeg
//
// The game shows the text exactly as written there. Only the text sent to the
// voice spells out words that could be read in two ways.
import {execFile} from 'node:child_process'
import {existsSync,mkdirSync,writeFileSync} from 'node:fs'
import {promisify} from 'node:util'
import {calledLines} from '../../src/advice-text.mjs'

const [task='manifest',folder='logs/audio-guide59']=process.argv.slice(2)
const operator={kind:'voice',voice:'s6FhDq97H7eRLQKp1m1u',model:'eleven_v4'}
const readings=[['で薄膜','で、薄膜'],['土台','どだい'],['一か月','いっかげつ'],['月面','げつめん'],['月','つき'],['日なた','ひなた'],['一往復','いちおうふく'],['一台','いちだい'],
 ['何日','なんにち'],['何人','なんにん'],['何か','なにか'],['何を','なにを'],['何も','なにも'],['何に','なにに'],['十キロ先','じゅっキロ先'],
 ['管で送','くだで送'],['粗い粒','あらいつぶ'],['粒','つぶ'],['焼結','しょうけつ'],['薄膜','はくまく'],['核分裂','かくぶんれつ'],['行き来','ゆきき'],
 ['横穴','よこあな'],['土','つち'],['巻線','まきせん'],['砂','すな'],['空いて','あいて'],['空いた','あいた'],['外に出て','そとに出て'],
 ['人を迎','ひとを迎'],['印を','しるしを']]
export function spoken(text,language){
 if(language!=='ja')return text
 return readings.reduce((s,[word,kana])=>s.replaceAll(word,kana),text)
}
const out={ja:'src/audio/voice',en:'src/audio/voice/en'}
if(task==='manifest'){
 mkdirSync(folder,{recursive:true})
 for(const [index,language] of ['en','ja'].entries()){
  const items=Object.entries(calledLines).map(([id,text])=>({id,...operator,language,text:spoken(text[index],language)}))
  writeFileSync(folder+'/'+language+'.json',JSON.stringify({out:folder+'/'+language,items},null,1))
  console.log(language,items.length,'lines',items.reduce((n,a)=>n+a.text.length,0),'characters')
 }
}else if(task==='master'){
 const run=promisify(execFile),work=[]
 for(const language of ['ja','en'])for(const id of Object.keys(calledLines)){
  const source=folder+'/'+language+'/'+id+'.mp3'
  if(existsSync(source))work.push([source,out[language]+'/'+id+'.ogg'])
  else console.log('missing',source)
 }
 // The same radio band as the first recordings. Nothing is left above
 // 3.6 kHz, so 12 kHz sampling holds all of it at a third of the size.
 const filter='highpass=f=320,lowpass=f=3600,acompressor=threshold=-20dB:ratio=4:attack=5:release=80:makeup=4,loudnorm=I=-18:TP=-2'
 const one=async()=>{
  for(let job=work.shift();job;job=work.shift())
   await run('ffmpeg',['-v','error','-y','-i',job[0],'-af',filter,'-map_metadata','-1','-ac','1','-ar','12000','-c:a','libvorbis','-q:a','1',job[1]])
 }
 const total=work.length
 await Promise.all([one(),one(),one(),one()])
 console.log('mastered',total)
}
