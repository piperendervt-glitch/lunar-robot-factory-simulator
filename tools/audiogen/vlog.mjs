// node tools/audiogen/vlog.mjs <script.json> [--dry | --manifest | --preview | --save N | --generate | --check]
// Account changes and billable calls are opt-in. No capture data or local audio
// enters a request. The current operator comes from the Japanese tour manifest.
import {createHash,randomUUID} from 'node:crypto'
import {existsSync,mkdirSync,readFileSync,renameSync,unlinkSync,writeFileSync} from 'node:fs'
import {dirname,join,resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {readKey} from './design.mjs'

const store=fileURLToPath(new URL('../../logs/vlog-voice/',import.meta.url))
const read=file=>JSON.parse(readFileSync(file,'utf8').replace(/^\uFEFF/,''))
const digest=data=>createHash('sha256').update(data).digest('hex')
const operator=read(new URL('./trial/ja.json',import.meta.url)).items.find(i=>i.kind==='voice'&&i.language==='ja')
const format='?output_format=mp3_44100_128'
const audition={
 model_id:'eleven_ttv_v4',
 voice_description:'Native standard Japanese, Tokyo accent. An original adult woman in her late twenties, sharing a quiet moment with a close friend. Gentle and understated. Soft rounded midrange with a little warmth in the lower notes. She speaks slowly, letting small pauses fall naturally, with clear consonants, a relaxed conversational volume and a tiny smile. Close, clean studio recording.',
 text:'ねえ、ちょっとここで、ぼーっとしててもいい？　うん……ありがと。さっきね、温室の前を通ったら、急に、あの喫茶店のトーストが食べたくなって。ほら、二人でよく行った、駅のそばの。……そうそう、バターが端っこまで塗ってあるやつ。ふふっ。帰ったら、また一緒に行こうね。'
}

function atomic(file,data){
 const tmp=file+'.'+randomUUID()+'.part'
 writeFileSync(tmp,data,{flag:'wx'})
 renameSync(tmp,file)
}
function audio(bytes){
 if(!Buffer.isBuffer(bytes)||bytes.length<800||
    (bytes.subarray(0,3).toString()!=='ID3'&&!(bytes[0]===255&&(bytes[1]&224)===224)))
  throw Error('Invalid MP3 response.')
 return bytes
}
function voice(id){
 if(typeof id!=='string'||!/^[A-Za-z0-9_-]{1,100}$/.test(id)||id===operator.voice)
  throw Error('Invalid or duplicate player voice.')
 return id
}
function dialogue(file){
 const {lines}=read(file),used=new Set()
 if(!Array.isArray(lines)||!lines.length)throw Error('No dialogue.')
 for(const {id,role,text,at} of lines){
  if(typeof id!=='string'||!/^[a-z0-9_-]{1,80}$/i.test(id)||used.has(id.toLowerCase())||
     /^(con|prn|aux|nul|com\d|lpt\d)$/i.test(id))throw Error('Invalid or duplicate line ID.')
  used.add(id.toLowerCase())
  if(!['player','navigator'].includes(role)||typeof text!=='string'||!text.trim()||
     !Number.isFinite(at)||at<0)throw Error('Invalid dialogue at '+id)
 }
 return lines
}

function client(){
 const key=readKey()
 return async(route,body,binary)=>{
  const res=await fetch('https://api.elevenlabs.io/v1/'+route,{
   method:'POST',redirect:'error',signal:AbortSignal.timeout(300000),
   headers:{'xi-api-key':key,'content-type':'application/json',accept:binary?'audio/mpeg':'application/json'},
   body:JSON.stringify(body)
  })
  // Never print a response body, a credential or a submitted prompt.
  if(!res.ok)throw Object.assign(Error('ElevenLabs HTTP '+res.status),{status:res.status})
  if(binary)return Buffer.from(await res.arrayBuffer())
  try{return await res.json()}catch{throw Error('Invalid response from ElevenLabs. Check the pending request.')}
 }
}

// Reserve each paid operation before sending it. A timeout may have billed
// the account. Leave a receipt instead of resending an uncertain request.
async function once(file,connect,work){
 if(existsSync(file))return
 const pending=file+'.pending'
 if(existsSync(pending))throw Error('Check the earlier request in ElevenLabs before retrying. Pending file: '+pending)
 const post=connect()
 writeFileSync(pending,new Date().toISOString(),{flag:'wx'})
 try{
  if(!existsSync(file))await work(post)
 }catch(e){
  if(e.status>=400&&e.status<500&&e.status!==408)unlinkSync(pending)
  throw e
 }
 unlinkSync(pending)
}

export async function vlog(args,{folder=store,post,say=console.log}={}){
 const connect=()=>post??=client()
 const [input,action='--dry',number]=args
 const save=action==='--save'
 if(!input||(save?args.length!==3||!/^[1-9]\d*$/.test(number):args.length>2)||
    !['--dry','--manifest','--preview','--save','--generate','--check'].includes(action))
  throw Error('Usage: node tools/audiogen/vlog.mjs <script.json> [--dry | --manifest | --preview | --save N | --generate | --check]')
 const script=resolve(input),lines=dialogue(script),out=join(dirname(script),'voices')
 const previews=join(folder,'previews.json'),saved=join(folder,'player.json')
 const sample=n=>join(folder,'player-'+n+'.mp3')
 const current=existsSync(saved)?read(saved):null
 if(current)voice(current.voice_id)
 if(save||action==='--preview'){
  if(current){
   if(save&&current.number!==Number(number))throw Error('A different preview has already been saved. No voice was added.')
   say('Player already saved. Reusing the existing voice.')
   return
  }
  if(!save){
   mkdirSync(folder,{recursive:true})
   await once(previews,connect,async post=>{
    const response=await post('text-to-voice/design'+format,audition,false)
    if(!Array.isArray(response.previews)||!response.previews.length)throw Error('No previews returned.')
    const choices=response.previews.map(({generated_voice_id,audio_base_64},i)=>{
     const id=voice(generated_voice_id),mp3=audio(Buffer.from(audio_base_64,'base64'))
     atomic(sample(i+1),mp3)
     return {id,sha256:digest(mp3)}
    })
    atomic(previews,JSON.stringify({description:audition.voice_description,choices}))
   })
  }
  if(!existsSync(previews))throw Error('Run --preview first.')
  const {description,choices}=read(previews)
  if(!save){
   for(const [i] of choices.entries())say((i+1)+'  '+sample(i+1))
   say('Listen first, then run --save N to add one new player voice to ElevenLabs.')
   return
  }
  const selected=choices[Number(number)-1]
  if(!selected||selected.sha256!==digest(readFileSync(sample(number))))throw Error('Invalid or modified preview.')
  await once(saved,connect,async post=>{
   const result=await post('text-to-voice',{
    voice_name:'Lunar Vlog - Player JA',voice_description:description,generated_voice_id:voice(selected.id)
   },false)
   atomic(saved,JSON.stringify({number:Number(number),voice_id:voice(result.voice_id)}))
  })
  if(read(saved).number!==Number(number))throw Error('Another preview was saved meanwhile.')
  say('Player voice saved. This voice will be reused for future visits.')
  return
 }

 const tasks=lines.map(({id,role,text})=>{
  const player=role==='player'
  const speaker=player?current?.voice_id:operator.voice
  const route='text-to-speech/'+encodeURIComponent(speaker)+format
  const body={model_id:operator.model,language_code:'ja',text:(player?'[softly, slowly] ':'[casually] ')+text}
  // Timing and scene IDs do not change how a sentence sounds.
  const hash=digest(JSON.stringify([route,body]))
  return {id,route,body,hash,cache:join(folder,'takes',hash+'.mp3'),target:join(out,id+'.mp3')}
 })
 const missing=new Map(tasks.filter(t=>!existsSync(t.cache)).map(t=>[t.hash,t]))
 const characters=[...missing.values()].reduce((sum,t)=>sum+[...t.body.text].length,0)
 say('Lines '+lines.length+', new speech requests '+missing.size+', prompt characters '+characters+'.')
 if(action==='--dry'){
  say(current?'Player voice ready.':'Player voice not saved yet. Use --preview, then --save N.')
  return
 }
 if(action==='--manifest'||action==='--generate'){
  mkdirSync(out,{recursive:true})
  const plan=lines.map(({id,role,at,text,group,until})=>({id,role,at,text,group,until,file:'voices/'+id+'.mp3'}))
  atomic(join(out,'plan.json'),JSON.stringify({lines:plan},null,2))
  if(action==='--manifest')return
 }
 if(!current)throw Error('No player voice. Use --preview and --save N first.')
 if(action==='--generate'){
  mkdirSync(join(folder,'takes'),{recursive:true})
 }
 for(const t of tasks){
  if(action==='--generate'&&!existsSync(t.cache)){
   await once(t.cache,connect,async post=>atomic(t.cache,audio(await post(t.route,t.body,true))))
   say('Ready '+t.id)
  }
  if(!existsSync(t.cache))throw Error('Missing take for '+t.id+'. Run --generate.')
  const bytes=audio(readFileSync(t.cache))
  if(action==='--generate')atomic(t.target,bytes)
  else if(!existsSync(t.target)||!bytes.equals(readFileSync(t.target)))
   throw Error('Missing or stale voice clip for '+t.id+'. Run --generate.')
 }
 say('Verified '+tasks.length+' clips in '+out)
}

if(import.meta.main){
 try{await vlog(process.argv.slice(2))}
 catch(e){console.error(e.message);process.exitCode=1}
}
