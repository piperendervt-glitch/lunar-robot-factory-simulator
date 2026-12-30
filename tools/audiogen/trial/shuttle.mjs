// node tools/audiogen/trial/shuttle.mjs [--dry | --generate | --install]
// Explicit generation uses the existing client's cache and ledger. Only a
// separate, local installation can promote the exact auditioned Vorbis file.
import {spawnSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {existsSync,mkdirSync,readFileSync,renameSync,writeFileSync} from 'node:fs'
import {isDeepStrictEqual} from 'node:util'
import {fileURLToPath} from 'node:url'

process.chdir(fileURLToPath(new URL('../../../',import.meta.url)))
const args=process.argv.slice(2),mode=args[0]??'--dry'
if(args.length>1||!['--dry','--generate','--install'].includes(mode)){
 console.error('Choose exactly one of --dry, --generate or --install.')
 process.exit(2)
}

const folder='logs/arrival-v2',out=folder+'/audio',manifest=folder+'/sfx.json'
const item={id:'shuttle-touchdown',kind:'sfx',seconds:3.5,loop:false,influence:.45,
 text:"Interior of a pressurized lunar lander, passenger seated over a metal floor. Exactly one firm, weighty low thump at the start as landing pads touch down, a short staggered secondary knock through the opposite leg, damped strut compression and a little loose cabin hardware chatter settling to silence. Close structure-borne field recording, restrained, dry, low and detailed. No outside air, no explosion, no voice, no music, no beep."}
const request={out,items:[item]},base=out+'/'+item.id
const take=base+'.mp3',preview=base+'.preview.ogg',receipt=preview+'.sha256'
const dest='src/audio/trial/'+item.id+'.ogg'
function run(program,argv){
 const r=spawnSync(program,argv,{stdio:'inherit',windowsHide:true})
 if(r.error)console.error('Could not run '+program)
 if(r.status!==0)process.exit(r.status??1)
}
function fingerprint(audio){
 return createHash('sha256').update(JSON.stringify(request)).update(readFileSync(take)).update(audio).digest('hex')
}

if(mode==='--install'){
 if(![take,preview,receipt].every(existsSync))throw Error('No completed preview. Run --generate and audition first.')
 const audio=readFileSync(preview)
 if(fingerprint(audio)!==readFileSync(receipt,'utf8'))throw Error('Preview or source changed. Generate and audition again.')
 const staging=dest+'.'+process.pid+'.part'
 writeFileSync(staging,audio,{flag:'wx'})
 renameSync(staging,dest)
 console.log('Installed '+dest)
}else{
 console.log(item.id+' · '+item.seconds+' s · '+mode)
 if(!existsSync(manifest)){
  if(mode==='--dry'){
   console.log('One SFX request. No local manifest yet. No files written or requests made.')
   process.exit(0)
  }
  mkdirSync(folder,{recursive:true})
  writeFileSync(manifest,JSON.stringify(request,null,2)+'\n',{flag:'wx'})
 }
 if(!isDeepStrictEqual(JSON.parse(readFileSync(manifest,'utf8')),request))
  throw Error('Unexpected manifest. No request sent.')
 run(process.execPath,['tools/audiogen/eleven.mjs',manifest,'--only',item.id,...mode==='--dry'?['--dry']:[]])
 if(mode==='--generate'){
  run('python',['tools/audiogen/trial/shuttle_touchdown.py','--take',take])
  writeFileSync(receipt,fingerprint(readFileSync(preview)))
  console.log('Audition '+preview+' before running --install.')
 }
}
