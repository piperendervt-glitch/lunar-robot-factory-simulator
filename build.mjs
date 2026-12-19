import {build} from 'esbuild'
import {existsSync,mkdirSync,readFileSync as read,writeFileSync as write} from 'node:fs'
import {model} from './src/assemblies.mjs'
import {models,directions} from './src/projection.mjs'
import {bakeVisibility} from './src/visibility.mjs'
const load=p=>read(p,'utf8')
const qa=process.argv.includes('--qa')
const visibility={},textures={}
let total=0
for(const name of models){
 const root=model(name)
 visibility[name]=Buffer.from(bakeVisibility(root,name.startsWith('lander')?1024:384)).toString('base64')
 for(const dir of directions){
  const path='src/tex/'+name+'/'+dir
  if(!existsSync(path+'.jpg'))continue
  const jpg=file=>{
   const data=read(file)
   total+=data.length
   return 'data:image/jpeg;base64,'+data.toString('base64')
  }
  const layer={color:jpg(path+'.jpg')}
  if(existsSync(path+'.rough.jpg'))layer.rough=jpg(path+'.rough.jpg')
  ;(textures[name]??={})[dir]=layer
 }
}
console.log('Surface images (embedded):',Math.ceil(total/3)*4,'base64 bytes')
const define={__QA__:String(qa),__VISIBILITY__:JSON.stringify(visibility),__TEXTURES__:JSON.stringify(textures)}
let out=await build({entryPoints:['src/game.mjs'],bundle:true,format:'iife',target:'es2021',write:false,minify:true,define})
let code=out.outputFiles[0].text.replaceAll('regolith.jpg','data:image/jpeg;base64,'+read('src/regolith.jpg').toString('base64')).replaceAll('relief.jpg','data:image/jpeg;base64,'+read('src/relief.jpg').toString('base64')).replace(/<\/script/gi,'<\\/script')
let page='<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no,viewport-fit=cover"><title>Lunar Robot Factory Simulator</title><style>'+load('src/game.css')+'</style><body><canvas id="surface"></canvas><div id="hud"></div><script>'+code+'</script><template id="licenses">'+load('LICENSE')+load('THIRD-PARTY.txt')+'</template></body></html>'
mkdirSync('play',{recursive:true});write('play/'+(qa?'qa':'LunarRobotFactorySimulator')+'.html',page)
