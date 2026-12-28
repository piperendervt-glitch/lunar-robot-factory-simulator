// When does the local page have to be built again? (tools/page.mjs)
import assert from 'node:assert/strict'
import {mkdirSync,mkdtempSync,rmSync,utimesSync,writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {fresh} from '../tools/page.mjs'

const dir=mkdtempSync(join(tmpdir(),'lrfs-page-')),at=p=>join(dir,p)
const stamp=(p,seconds)=>utimesSync(at(p),seconds,seconds)
try{
 mkdirSync(at('src/deep'),{recursive:true})
 for(const p of ['src/a.mjs','src/deep/b.bin','build.mjs'])writeFileSync(at(p),'x')
 const old=()=>{for(const p of ['src/a.mjs','src/deep/b.bin','build.mjs','src/deep','src'])stamp(p,1000)}
 const check=()=>fresh(at('page.html'),[at('src'),at('build.mjs')])
 old()
 assert.equal(check(),false,'no page yet')
 writeFileSync(at('page.html'),'x');stamp('page.html',2000)
 assert.equal(check(),true,'page newer than every input')
 stamp('src/deep/b.bin',3000)
 assert.equal(check(),false,'a file deep in src changed')
 old();stamp('build.mjs',3000)
 assert.equal(check(),false,'the build itself changed')
 old();rmSync(at('src/deep/b.bin'))
 assert.equal(check(),false,'a file was removed')
}finally{rmSync(dir,{recursive:true,force:true})}
console.log('PASS local page is rebuilt when missing or older than its source')
