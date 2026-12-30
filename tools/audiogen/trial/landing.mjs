// Three in-cabin effects. Generation is opt-in, installation and builds are offline.
import {spawnSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {existsSync,mkdirSync,readFileSync,renameSync,writeFileSync} from 'node:fs'
import {isDeepStrictEqual} from 'node:util'
import {fileURLToPath} from 'node:url'

process.chdir(fileURLToPath(new URL('../../../',import.meta.url)))
const args=process.argv.slice(2),mode=args[0]??'--dry'
if(args.length>1||!['--dry','--generate','--install'].includes(mode)){
 console.error('Choose --dry, --generate or --install.')
 process.exit(2)
}
const folder='logs/shuttle-audio',out=folder+'/takes',manifest=folder+'/request.json'
const spec=[
 ['rumble',9,true,'Seamless steady loop inside a pressurized lunar ferry on powered descent. Deep thrust vibration transmitted through seat rails, fine uneven aluminium panel chatter riding on a continuous low 80 to 160 Hz mechanical growl. Restrained dry close recording, heard through the hull. Constant load, no impacts, no wind, no fade, no outside engine roar, no voice, no music.'],
 ['touchdown',2.5,false,'At the very start one weighty blunt landing pad contact transmitted through a passenger seat inside a pressurized lunar lander, a second much softer knock through the opposite rail a fraction later, short dense low midrange thump rapidly damped to silence. Realistic interior field recording, no explosion, no outside air, no voice, no music.'],
 ['strut',3.2,false,'Isolated close interior spacecraft recording. A loaded telescoping landing strut compresses, a brief strained low metallic groan and a small double tick of the cabin frame settling gently to silence. Detailed dry metal flex, muted through the pressure hull. No initial impact, no hiss, no voices, no alarms, no music.']
]
const items=spec.map(([name,seconds,loop,text])=>({id:'shuttle-'+name,kind:'sfx',model:'eleven_text_to_sound_v2',seconds,loop,text,influence:.48}))
const request={out,items},receipt=folder+'/audition.sha256',preview=folder+'/preview.wav'
const clips=items.map(({id})=>id+'.ogg')
const dest='src/audio/trial/'
function run(program,argv){
 const r=spawnSync(program,argv,{stdio:'inherit',windowsHide:true})
 if(r.error)console.error('Could not run '+program)
 if(r.status!==0)process.exit(r.status??1)
}
function signature(buffers){
 const h=createHash('sha256').update(JSON.stringify(request))
 for(const data of [...items.map(({id})=>readFileSync(out+'/'+id+'.mp3')),readFileSync(preview),...buffers])
  h.update(createHash('sha256').update(data).digest())
 return h.digest('hex')
}
const audio=()=>clips.map(file=>readFileSync(folder+'/'+file))
if(mode==='--install'){
 if(!existsSync(receipt))throw Error('No completed preview. Run --generate and audition first.')
 const buffers=audio()
 if(signature(buffers)!==readFileSync(receipt,'utf8'))throw Error('Preview or clips changed. Run --generate and audition again.')
 // Stage all three files before changing any game asset.
 const parts=clips.map(file=>dest+file+'.'+process.pid+'.part')
 parts.forEach((part,i)=>writeFileSync(part,buffers[i],{flag:'wx'}))
 parts.forEach((part,i)=>renameSync(part,dest+clips[i]))
 run(process.execPath,['build.mjs'])
 console.log('Landing audio installed and game rebuilt. Reopen the arrival launcher.')
}else{
 for(const i of items)console.log(i.id,i.seconds+' s',i.loop?'loop':'single')
 if(existsSync(manifest)){
  if(!isDeepStrictEqual(JSON.parse(readFileSync(manifest,'utf8')),request))throw Error('Unexpected manifest. No request sent.')
 }else if(mode==='--dry'){
  console.log('Up to three ElevenLabs sound effects. No API access, no changes.')
  process.exit(0)
 }else{
  mkdirSync(folder,{recursive:true})
  writeFileSync(manifest,JSON.stringify(request,null,2)+'\n',{flag:'wx'})
 }
 if(mode==='--generate'){
  // Check the local mastering tools before making the first billable call.
  run('python',['-B','-c','import numpy,shutil; assert shutil.which("ffmpeg"),"ffmpeg is required"'])
 }
 run(process.execPath,['tools/audiogen/eleven.mjs',manifest,...mode==='--dry'?['--dry']:[]])
 if(mode==='--generate'){
  run('python',['-B','tools/audiogen/trial/landing.py',out,folder])
  writeFileSync(receipt,signature(audio()))
  console.log('Listen to '+preview+' before --install.')
 }
}
