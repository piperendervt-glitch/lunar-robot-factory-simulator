// The built page is not in the repository. Whoever needs it calls this first:
// it builds play/LunarRobotFactorySimulator.html when the file is missing or
// older than what it is made from, which takes about half a minute. A page
// saved there from the Releases is newer than the source and is used as it is.
//   node tools/page.mjs
import {execSync,spawnSync} from 'node:child_process'
import {existsSync,readdirSync,statSync} from 'node:fs'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'

const root=fileURLToPath(new URL('../',import.meta.url))
export const pagePath=join(root,'play/LunarRobotFactorySimulator.html')
const inputs=['src','tools/stars','tools/voice-length.mjs','build.mjs','package.json','LICENSE','THIRD-PARTY.txt']

const time=path=>statSync(path).mtimeMs
// A folder's own time also changes when a file in it is added or removed.
const newest=path=>statSync(path).isDirectory()
 ?readdirSync(path,{withFileTypes:true}).reduce((t,f)=>Math.max(t,f.isDirectory()?newest(join(path,f.name)):time(join(path,f.name))),time(path))
 :time(path)
export const fresh=(page,paths)=>existsSync(page)&&time(page)>=Math.max(...paths.map(newest))

const installed=()=>['esbuild','three'].every(name=>{try{import.meta.resolve(name);return true}catch{return false}})

// Everything goes to stderr: callers read the address from serve-vr's stdout.
export function ensurePage(){
 if(fresh(pagePath,inputs.map(p=>join(root,p))))return pagePath
 if(!installed()){
  console.error('Installing what the build needs (first time only)…\nビルドに必要な部品を入れています（初回だけ）…')
  execSync('npm ci --ignore-scripts',{cwd:root,stdio:['ignore',2,2]})
 }
 console.error('Building the game page, about half a minute…\nゲームのページを作っています。30 秒ほどかかります…')
 const {status}=spawnSync(process.execPath,['build.mjs'],{cwd:root,stdio:['ignore','ignore','inherit']})
 if(status!==0)throw Error('The game page could not be built. / ゲームのページを作れませんでした。')
 return pagePath
}
if(process.argv[1]===fileURLToPath(import.meta.url))ensurePage()
