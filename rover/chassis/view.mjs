// Build a local, self-contained assembly viewer from the same GLB as the guide.
import {build} from 'esbuild'
import {readFileSync,writeFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
const read=p=>readFileSync(p,'utf8')
const license=read(fileURLToPath(new URL('../LICENSE',import.meta.resolve('three'))))
const model=readFileSync('logs/chassis/Assembly.glb').toString('base64')
const result=await build({entryPoints:['rover/chassis/inspect.mjs'],bundle:true,write:false,format:'iife',minify:true,legalComments:'inline'})
const script=result.outputFiles[0].text.replace(/<\/script/gi,'<\\/script')
const shell=read('rover/chassis/view.html')
writeFileSync('logs/Rover01-Assembly.html',shell.replace('<!-- model -->',()=>model)
 .replace('<!-- viewer -->',()=>`<!-- Three.js\n${license}\n-->\n<script>${script}</script>`))
