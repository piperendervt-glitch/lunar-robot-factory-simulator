// node tools/texgen/check.mjs rover front generated.png [--write]
// Gate the silhouette and the internal discontinuities separately. A flat
// cutout can match the outline perfectly without having a single depth edge.
import {readFileSync} from 'node:fs'
import {spawnSync} from 'node:child_process'
import {directions,models} from '../../src/projection.mjs'
import {reference} from './png.mjs'
import {measure} from './metrics.mjs'

const [name,dir,file,option,...extra]=process.argv.slice(2)
if(!models.includes(name)||!directions.includes(dir)||!file||option&&option!=='--write'||extra.length){
 console.error('Usage: node tools/texgen/check.mjs <model> <direction> <image> [--write]')
 process.exit(2)
}
const root='logs/texgen',folder=root+'/'+name+'/'+dir+'/'
const camera=JSON.parse(readFileSync(root+'/views.json','utf8'))[name]?.[dir]
if(!camera)throw new Error('First run node tools/texgen/export.mjs '+name)
const {size}=camera,n=size*size
function pixels(mode,path,input){
 const r=spawnSync('python',['tools/texgen/pixels.py',mode,String(size),path],{input,maxBuffer:n*4+65536})
 if(r.error)throw r.error
 if(r.status!==0)throw new Error(r.stderr.toString())
 return r.stdout
}
const white=reference(folder+'white.png',size,false),depth=reference(folder+'depth.png',size,true)
const image=pixels('decode',file)
if(image.length!==4*n)throw new Error('Incomplete candidate image')
const result=measure(camera,white,depth,image)
console.log(JSON.stringify({name,dir,...result}))
if(!result.pass)process.exitCode=1
else if(option==='--write')pixels('plate','src/tex/'+name+'/'+dir+'.jpg',image)
