import {build} from 'esbuild'
import {mkdirSync,readFileSync as read,writeFileSync as write} from 'node:fs'
const load=p=>read(p,'utf8')
const qa=process.argv.includes('--qa')
let out=await build({entryPoints:['src/game.mjs'],bundle:true,format:'iife',target:'es2021',write:false,minify:true,define:{__QA__:qa?'true':'false'}})
let code=out.outputFiles[0].text.replaceAll('regolith.jpg','data:image/jpeg;base64,'+read('src/regolith.jpg').toString('base64')).replaceAll('relief.jpg','data:image/jpeg;base64,'+read('src/relief.jpg').toString('base64')).replace(/<\/script/gi,'<\\/script')
let page='<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no,viewport-fit=cover"><title>Lunar Robot Factory Simulator</title><style>'+load('src/game.css')+'</style><body><canvas id="surface"></canvas><div id="hud"></div><script>'+code+'</script><template id="licenses">'+load('LICENSE')+load('THIRD-PARTY.txt')+'</template></body></html>'
mkdirSync('play',{recursive:true});write('play/'+(qa?'qa':'LunarRobotFactorySimulator')+'.html',page)
