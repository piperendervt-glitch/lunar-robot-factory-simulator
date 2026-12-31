// node tools/audiogen/vlog.test.mjs. Synthetic bytes and an injected API only.
import assert from 'node:assert/strict'
import {existsSync,mkdirSync,mkdtempSync,readFileSync,rmSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {vlog} from './vlog.mjs'

const logs=fileURLToPath(new URL('../../logs/',import.meta.url))
mkdirSync(logs,{recursive:true})
const temp=mkdtempSync(join(logs,'vlog-voice-test-'))
try{
 const folder=join(temp,'voice'),script=join(temp,'dialogue.json'),clips=join(temp,'voices')
 const json=file=>JSON.parse(readFileSync(file,'utf8'))
 const record=lines=>writeFileSync(script,JSON.stringify({lines,internal:'private-location'}))
 const intro={id:'hello-1',role:'player',at:0,group:1,until:4,text:'ねえ、待って。'}
 const reply={id:'hello-2',role:'navigator',at:2,group:1,until:4,text:'ん？'}
 const calls=[],say=()=>{}
 const fake=n=>Buffer.concat([Buffer.from('ID3'),Buffer.alloc(2000,n)])
 const call=async (route,body,binary)=>{
  assert.ok(!JSON.stringify(body).includes('private-location'))
  calls.push(route)
  if(route.startsWith('text-to-voice/design')){
   assert.equal(binary,false)
   assert.equal(body.model_id,'eleven_ttv_v4')
   assert.ok([...body.text].length>=100&&[...body.text].length<=1000)
   assert.match(body.voice_description,/slowly/)
   assert.ok(!body.reference_audio)
   return {previews:[1,2].map(n=>({generated_voice_id:'sample'+n,audio_base_64:fake(n).toString('base64')}))}
  }
  if(route==='text-to-voice'){
   assert.equal(body.generated_voice_id,'sample2')
   return {voice_id:'new-player'}
  }
  assert.ok(binary)
  assert.equal(body.language_code,'ja')
  assert.equal(body.model_id,'eleven_v4')
  assert.deepEqual(Object.keys(body).sort(),['language_code','model_id','text'])
  if(route.includes('new-player'))assert.match(body.text,/^\[softly, slowly\] /)
  else{
   assert.ok(route.includes(json(new URL('./trial/ja.json',import.meta.url)).items[0].voice))
   assert.match(body.text,/^\[casually\] /)
  }
  return fake(calls.length)
 }
 const run=(...args)=>vlog([script,...args],{folder,say,post:call})
 for(const invalid of [[intro,{...reply,id:'../out'}],[intro,{...reply,id:'HELLO-1'}],[{...intro,id:'nul'}],[{...reply,role:'guide'}],[{...intro,at:-1}],[{...reply,text:''}]]){
  record(invalid)
  await assert.rejects(run('--generate'))
 }
 record([intro,reply])
 await run()
 await run('--dry')
 assert.ok(!existsSync(folder)&&!existsSync(clips))
 await run('--manifest')
 assert.deepEqual(json(join(clips,'plan.json')).lines[0],{...intro,file:'voices/hello-1.mp3'})
 await assert.rejects(run('--generate'),/No player voice/)
 await assert.rejects(run('--save','1'),/preview/)
 await assert.rejects(run('--preview','1'),/Usage/)
 assert.equal(calls.length,0)
 await run('--preview')
 await run('--preview')
 assert.equal(calls.length,1)
 assert.deepEqual(readFileSync(join(folder,'player-2.mp3')),fake(2))
 await assert.rejects(run('--save','3'),/Invalid/)
 await run('--save','2')
 await run('--save','2')
 await run('--preview')
 await assert.rejects(run('--save','1'),/already been saved/)
 assert.equal(calls.length,2)
 await assert.rejects(run('--check'),/Missing/)
 await run('--generate')
 assert.equal(calls.length,4)
 await run('--check')
 record([{...intro,at:.15},reply])
 await run('--generate')
 assert.equal(calls.length,4)
 const take=join(clips,'hello-2.mp3')
 writeFileSync(take,fake(8))
 await assert.rejects(run('--check'),/stale/)
 await run('--generate')
 assert.equal(calls.length,4)
 assert.deepEqual(readFileSync(take),fake(4))
 record([intro,{...reply,text:'どうしたの？'}])
 await assert.rejects(run('--check'),/Missing/)
 await run('--generate')
 await run('--check')
 assert.equal(calls.length,5)
 record([{...intro,role:'navigator'},reply])
 await assert.rejects(run('--check'),/Missing/)
 await run('--generate')
 assert.equal(calls.length,6)
 // A proven rejection can be retried explicitly. A dropped connection
 // after the request may have billed already and must not auto-retry.
 const another=join(temp,'retry')
 const preview=post=>vlog([script,'--preview'],{folder:another,say,post})
 await assert.rejects(preview(async()=>{throw Object.assign(Error('Refused'),{status:403})}),/Refused/)
 await assert.rejects(preview(async()=>{throw Error('Timeout')}),/Timeout/)
 await assert.rejects(preview(call),/Pending/)
 assert.equal(calls.length,6)
 const duplicate=join(temp,'duplicate')
 await vlog([script,'--preview'],{folder:duplicate,say,post:call})
 await assert.rejects(vlog([script,'--save','1'],{folder:duplicate,say,post:async()=>({
  voice_id:json(new URL('./trial/ja.json',import.meta.url)).items[0].voice
 })}),/duplicate player/)
 assert.ok(!existsSync(join(duplicate,'player.json')))
 console.log('PASS offline Vlog voices, preview and selection, separate speakers, manifest, cache, verification and interrupted requests')
}finally{
 rmSync(temp,{recursive:true,force:true})
}
