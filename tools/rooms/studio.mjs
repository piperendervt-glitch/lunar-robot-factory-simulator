// node tools/rooms/studio.mjs [room ...] writes play/room-<name>.html, a page
// for tools/rooms/look.py. For looking at one room without the whole game.
import {build} from 'esbuild'
import {readFileSync as read,writeFileSync as write,readdirSync} from 'node:fs'
const options={bundle:true,format:'iife',target:'es2021',write:false,charset:'utf8',logLevel:'error'}
const b64=f=>read(f).toString('base64'),scans={}
for(const dir of ['materials','rocks'])for(const f of readdirSync('src/scan/'+dir))if(/\.(jpg|bin)$/.test(f))scans[dir+'/'+f]=b64('src/scan/'+dir+'/'+f)
const decoder=(await build({...options,entryPoints:['src/scan-worker.mjs']})).outputFiles[0].text
const head=['const __SCAN_FILES__='+JSON.stringify(scans),'const __SCAN_WORKER__='+JSON.stringify(decoder)]
const app=(await build({...options,entryPoints:['tools/rooms/studio-page.mjs'],define:{__QA__:'true'}})).outputFiles[0].text
for(const name of process.argv.slice(2)){
 const rooms=Object.fromEntries(['','-light','-aim','-cove'].map(k=>[name+k,b64('src/rooms/'+name+k+(k?'.webp':'.bin'))]))
 const code=[...head,'const __ROOMS__='+JSON.stringify(rooms),app].join(';\n').replace(/<\/script/g,'<\\/script')
 write('play/room-'+name+'.html','<!doctype html><meta charset=utf8><style>body{margin:0;background:#000}canvas{width:100vw;height:100vh;display:block}</style><body><script>'+code+'</script>')
}
