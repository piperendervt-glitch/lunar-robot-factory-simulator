import {build} from 'esbuild'
import {existsSync,mkdirSync,readdirSync,readFileSync as read,writeFileSync as write} from 'node:fs'
import {gzipSync} from 'node:zlib'
import {Box3} from 'three'
import {model} from './src/assemblies.mjs'
import {withDetail} from './src/mesh.mjs'
import {models,directions,cameras,rasterize} from './src/projection.mjs'
import {encodeDepth,photoSize} from './src/depth.mjs'
import {bakeVisibility} from './src/visibility.mjs'
import {packCatalogue} from './src/stars.mjs'
import {localAudio} from './tools/voice-length.mjs'
import {voiceIds} from './src/control-voice.mjs'
import {RYUGU_BYTES} from './src/ryugu-data.mjs'
import {LOCAL,REGIONAL,SKYLINE,ATLAS_BYTES} from './src/lola-data.mjs'
import {carSpec} from './src/future-car.mjs'
import {suitFit} from './src/suit-model.mjs'
import {timetable} from './src/future-sign-state.mjs'
const load=p=>read(p,'utf8')
const film=process.argv.includes('--film')
const qa=film||process.argv.includes('--qa')
const stars=Buffer.from(packCatalogue(load('tools/stars/bsc5.dat'))).toString('base64')
const visibility={},textures={}
let total=0,depthBytes=0
for(const name of models){
 const root=model(name)
 const views=cameras(new Box3().setFromObject(root,true))
 const bake=o=>Buffer.from(bakeVisibility(o,name.startsWith('lander')?1024:384)).toString('base64')
 visibility[name]=bake(root)
 visibility[name+'+']=bake(withDetail(()=>model(name)))
 // The source photographs and their depth maps always refer to the
 // original geometry. A changed surface must still pass the original z test.
 for(const dir of directions){
  const path='src/tex/'+name+'/'+dir
  if(!existsSync(path+'.jpg'))continue
  const jpg=file=>{
   const data=read(file)
   total+=data.length
   return 'data:image/jpeg;base64,'+data.toString('base64')
  }
  const words=encodeDepth(rasterize(root,views[dir],photoSize).depth)
  const depth=gzipSync(Buffer.from(words.buffer),{level:9}).toString('base64')
  depthBytes+=depth.length
  const layer={color:jpg(path+'.jpg'),depth}
  if(existsSync(path+'.rough.jpg'))layer.rough=jpg(path+'.rough.jpg')
  ;(textures[name]??={})[dir]=layer
 }
}
console.log('Surface images (embedded):',Math.ceil(total/3)*4,'base64 bytes, depth:',depthBytes)
const options={bundle:true,format:'iife',target:'es2021',write:false,minify:true,charset:'utf8'}
const worker=await build({...options,entryPoints:['src/sim-worker.mjs'],define:{__QA__:String(qa)}})
let source=worker.outputFiles[0].text
const terrain={LOCAL,REGIONAL,SKYLINE,ATLAS_BYTES,RYUGU_BYTES}
for(const [name,bytes] of Object.entries(terrain)){
 if(!source.includes(bytes))throw Error('Missing terrain in worker '+name)
 source=source.replaceAll(bytes,'__LRFS_'+name+'__')
}
if(source.replace(/__LRFS_([A-Z_]+)__/g,(_,name)=>terrain[name])!==worker.outputFiles[0].text)
 throw Error('Worker changed during terrain deduplication')
// The plan includes vehicle dimensions. Take those from the same module
// without putting a second copy of the vehicle and crew in the survey.
const survey=(await build({...options,entryPoints:['src/future-survey-worker.mjs'],plugins:[{
 name:'survey-plan',
 setup(bundle){
  bundle.onLoad({filter:/[\\/]future-car\.mjs$/},()=>({contents:'export const carSpec='+JSON.stringify(carSpec)}))
  // Only dimensions enter the old boot impressions in a gravel tile.
  bundle.onLoad({filter:/[\\/]suit-model\.mjs$/},()=>({contents:'export const suitFit='+JSON.stringify({hipY:suitFit.hipY})}))
  bundle.onLoad({filter:/[\\/]future-sign-state\.mjs$/},()=>({contents:'export const timetable='+JSON.stringify(timetable)}))
 }
}]})).outputFiles[0].text
let grid=survey
for(const [name,bytes] of Object.entries(terrain))grid=grid.replaceAll(bytes,'__LRFS_'+name+'__')
if(grid.replace(/__LRFS_([A-Z_]+)__/g,(_,name)=>terrain[name])!==survey)
 throw Error('Survey worker changed during terrain deduplication')
const rays=(await build({...options,entryPoints:['src/ray-worker.mjs']})).outputFiles[0].text
const decoder=(await build({...options,entryPoints:['src/scan-worker.mjs']})).outputFiles[0].text
const scans={}
for(const dir of ['materials','rocks']){
 for(const file of readdirSync('src/scan/'+dir).sort()){
  if(!/\.(jpg|bin)$/.test(file))continue
  const path=dir+'/'+file
  scans[path]=read('src/scan/'+path).toString('base64')
 }
}
const define={__QA__:String(qa),__RAY_WORKER__:JSON.stringify(rays),__STARS__:JSON.stringify(stars),__VISIBILITY__:JSON.stringify(visibility),
 __SCAN_FILES__:JSON.stringify(scans),__SCAN_WORKER__:JSON.stringify(decoder),__SURVEY_WORKER__:JSON.stringify(grid),
 __GAME_VERSION__:JSON.stringify(JSON.parse(load('package.json')).version),__BUILD_STAMP__:JSON.stringify((qa?'qa-':'play-')+new Date().toISOString()),
 __TEXTURES__:JSON.stringify(textures),__SIM_WORKER__:JSON.stringify(source)}
// Three 0.180 detects XRWebGLBinding before a session is requested.
// Use the same switch for the bundle's capability test and our request.
const projectionLayers=false
define.__XR_LAYERS__=String(projectionLayers)
if(!projectionLayers)define.XRWebGLBinding='undefined'
// Only local files. A missing or unreadable take still has a subtitle.
const {cues}=await import('./src/sound.mjs')
const {sounds,lengths}=localAudio(cues,voiceIds)
define.__AUDIO__=JSON.stringify(sounds)
define.__LENGTHS__=JSON.stringify(lengths)
define.__LOCK_ATLAS__=JSON.stringify(read('src/tex/lock.bin').toString('base64'))
define.__LOCK_ESCAPE__=JSON.stringify(read('src/tex/lock-escape.bin').toString('base64'))
define.__LOCK_DIRECT__=JSON.stringify(read('src/tex/lock-direct.bin').toString('base64'))
define.__LOCK_PATHS__=JSON.stringify(read('src/tex/lock-paths.bin').toString('base64'))
// The shuttle of the visit flies with the sounds of the mission's landers.
define.__TRIAL_AUDIO__=JSON.stringify(Object.fromEntries([...['engine','touchdown','contact'].map(f=>[f,read('src/audio/'+f+'.ogg').toString('base64')]),...['','ja','en'].flatMap(d=>readdirSync('src/audio/trial/'+d).filter(f=>f.endsWith('.ogg'))
 .map(f=>[(d&&d+'/')+f.slice(0,-4),read('src/audio/trial/'+(d&&d+'/')+f).toString('base64')]))]))
define.__TRIAL_GROUND__=JSON.stringify(existsSync('src/tex/trial-ground.bin')?read('src/tex/trial-ground.bin').toString('base64'):'')
define.__ROOMS__=JSON.stringify(Object.fromEntries((existsSync('src/rooms')?readdirSync('src/rooms'):[]).filter(f=>/\.(bin|webp)$/.test(f))
 .map(f=>[f.replace(/\.\w+$/,''),read('src/rooms/'+f).toString('base64')])))
define.__WHEEL_RUNS__=JSON.stringify((await import('./tools/wheel-survey.mjs')).wheelSurvey())
define.__GRAIN_LANE__=JSON.stringify(read('src/tex/grain-lane.bin').toString('base64'))
const orbit=['clouds.webp','lights.webp','earth.webp','lroc.webp','lola.png']
define.__ORBIT_MAPS__=JSON.stringify(Object.fromEntries(orbit.map(file=>[
 file,'data:image/'+file.split('.')[1]+';base64,'+read('src/tex/orbit/'+file).toString('base64')
])))
for(const prefix of ['','en/'])console.log('Operator',prefix||'ja/',voiceIds.filter(id=>sounds[prefix+id]).length,'of',voiceIds.length,'takes',
 Object.entries(lengths).filter(([k])=>k.startsWith(prefix+'opening-')))
// The wave lab imports its styles as text. Mount them only on first use.
const cinema=film?(await import('./tools/film-build.mjs')).cinema:{entryPoints:['src/game.mjs']}
let out=await build({...options,...cinema,define,loader:{'.css':'text'}})
let code=out.outputFiles[0].text.replaceAll('regolith.jpg','data:image/jpeg;base64,'+read('src/regolith.jpg').toString('base64')).replaceAll('relief.jpg','data:image/jpeg;base64,'+read('src/relief.jpg').toString('base64')).replace(/<\/script/gi,'<\\/script')
let page='<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no,viewport-fit=cover"><title>Lunar Robot Factory Simulator</title><style>'+['game','production','console','winter','experiments','elements','works','energy','surface35','construction','controls42','icons','call','easy','vr-options','loading','challenge','sides','checks','mapping'].map(name=>load('src/'+name+'.css')).join('\n').replace(/url\(((?:seed|load)-\w+\.webp)\)/g,(_,file)=>'url(data:image/webp;base64,'+read('src/art/'+file).toString('base64')+')')+'</style><body><canvas id="surface"></canvas><div id="hud"></div>'+
 // Shown before the ninety megabytes behind it are read. The game takes it over.
 '<div id="loading" class="base" role="status"><div class="view"></div><article><div class="cap"></div><h2></h2><div class="spread"><p class="step"></p><span class="time"></span></div><div class="bar"><i></i></div><p class="hint"></p><button hidden></button></article></div>'+
 '<script>'+load('src/loading-first.js')+'</script><script>'+code+'</script><template id="licenses">'+load('LICENSE')+load('THIRD-PARTY.txt')+'</template></body></html>'
mkdirSync('play',{recursive:true});write('play/'+(film?'film':qa?'qa':'LunarRobotFactorySimulator')+'.html',page)
const size=Buffer.byteLength
const layers=Object.values(textures).flatMap(Object.values)
const bytes={photos:layers.reduce((n,t)=>n+t.color.length+(t.rough?.length||0),0),depth:depthBytes,
 orbit:size(define.__ORBIT_MAPS__),
 scans:size(JSON.stringify(scans)),
 audio:size(JSON.stringify(sounds)),
 visibility:Object.values(visibility).reduce((n,t)=>n+t.length,0),stars:stars.length,
 terrain:Object.values(terrain).reduce((n,t)=>n+t.length,0),
 surface:['regolith','relief'].reduce((n,id)=>n+read('src/'+id+'.jpg').toString('base64').length,0),
 worker:size(JSON.stringify(source)),style:size(page.split('<style>')[1].split('</style>')[0]),
 license:size(load('LICENSE')+load('THIRD-PARTY.txt'))}
bytes.appAndMarkup=size(page)-Object.values(bytes).reduce((a,b)=>a+b,0)
console.log(JSON.stringify({...bytes,total:size(page)}))
