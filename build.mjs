import {build} from 'esbuild'
import {existsSync,mkdirSync,readFileSync as read,writeFileSync as write} from 'node:fs'
import {gzipSync} from 'node:zlib'
import {Box3} from 'three'
import {model} from './src/assemblies.mjs'
import {withDetail} from './src/mesh.mjs'
import {models,directions,cameras,rasterize} from './src/projection.mjs'
import {encodeDepth,photoSize} from './src/depth.mjs'
import {bakeVisibility} from './src/visibility.mjs'
import {packCatalogue} from './src/stars.mjs'
const load=p=>read(p,'utf8')
const qa=process.argv.includes('--qa')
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
const worker=await build({entryPoints:['src/sim-worker.mjs'],bundle:true,format:'iife',target:'es2021',write:false,minify:true})
const define={__QA__:String(qa),__STARS__:JSON.stringify(stars),__VISIBILITY__:JSON.stringify(visibility),
 __TEXTURES__:JSON.stringify(textures),__SIM_WORKER__:JSON.stringify(worker.outputFiles[0].text)}
let out=await build({entryPoints:['src/game.mjs'],bundle:true,format:'iife',target:'es2021',write:false,minify:true,define})
let code=out.outputFiles[0].text.replaceAll('regolith.jpg','data:image/jpeg;base64,'+read('src/regolith.jpg').toString('base64')).replaceAll('relief.jpg','data:image/jpeg;base64,'+read('src/relief.jpg').toString('base64')).replace(/<\/script/gi,'<\\/script')
let page='<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no,viewport-fit=cover"><title>Lunar Robot Factory Simulator</title><style>'+['game','production','console','winter','experiments','elements'].map(name=>load('src/'+name+'.css')).join('\n')+'</style><body><canvas id="surface"></canvas><div id="hud"></div><script>'+code+'</script><template id="licenses">'+load('LICENSE')+load('THIRD-PARTY.txt')+'</template></body></html>'
mkdirSync('play',{recursive:true});write('play/'+(qa?'qa':'LunarRobotFactorySimulator')+'.html',page)
