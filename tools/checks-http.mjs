// Mounted only by serve-vr.mjs --checks: the debug saves of this computer and
// the results of the system tests. The saves stay in private/, which git
// ignores, and never become part of the page. No paths from outside, no CORS.
import {existsSync,mkdirSync,readFileSync,renameSync,writeFileSync} from 'node:fs'
import {check} from './debug-store.mjs'
import {body} from './debug-http.mjs'
import {scenes,testOf} from '../src/checks-list.mjs'
import {verdicts} from '../src/checks.mjs'

const folder=new URL('../private/debug-saves/',import.meta.url)
const save=id=>new URL('saves/'+id+'.json.gz',folder)
const file=new URL('results.json',folder)
export const found=()=>scenes.filter(s=>existsSync(save(s.id))).map(s=>s.id)
export function results(){
 if(!existsSync(file))return {}
 // A file that cannot be read is never written over.
 try{return JSON.parse(readFileSync(file,'utf8'))}
 catch{check(false,500,'private/debug-saves/results.json cannot be read')}
}
const text=(o,k,limit)=>{check(o[k]===undefined||typeof o[k]==='string'&&o[k].length<=limit,400,'Invalid '+k);return o[k]||''}
export function keep(o){
 check(o&&typeof o==='object'&&testOf(o.id),400,'Unknown test')
 const all=results()
 if(o.verdict==='')delete all[o.id]
 else{
  check(Object.hasOwn(verdicts,o.verdict),400,'Invalid verdict')
  all[o.id]={verdict:o.verdict,memo:text(o,'memo',4000),name:testOf(o.id).name,at:new Date().toISOString(),
   clock:text(o,'clock',60),speed:text(o,'speed',20),build:text(o,'build',60),
   steps:Array.isArray(o.done)?o.done.filter(Number.isInteger).slice(0,40).map(i=>i+1):[]}
 }
 mkdirSync(folder,{recursive:true})
 // Whole or not at all: a file cut off in the middle would lose every result.
 const next=new URL('results.new.json',folder)
 writeFileSync(next,JSON.stringify(Object.fromEntries(Object.entries(all).sort()),null,1)+'\n')
 renameSync(next,file)
 return all
}
export async function checksRequest(req,res){
 const send=(status,value,type='application/json; charset=utf-8')=>{
  const bytes=Buffer.isBuffer(value)?value:Buffer.from(JSON.stringify(value))
  res.writeHead(status,{'Content-Type':type,'Content-Length':bytes.length,'Cache-Control':'no-store',
   'X-Content-Type-Options':'nosniff','Cross-Origin-Resource-Policy':'same-origin'}).end(bytes)
 }
 try{
  const {method,headers}=req
  // serve-vr has already checked Host against its own bound port. Chrome
  // normally omits Origin for same-origin GET. Every write must provide it.
  check(req.headersDistinct.host?.length===1&&(req.headersDistinct.origin?.length||0)<=1,403)
  check(headers.origin==='http://'+headers.host||method==='GET'&&headers.origin===undefined,403,'Invalid origin')
  check(!headers['sec-fetch-site']||['same-origin','none'].includes(headers['sec-fetch-site']),403,'Cross-site request')
  if(req.url==='/checks/'){
   if(method==='GET')return send(200,{saves:found(),results:results()})
   check(method==='POST',405,'Unsupported method')
   return send(200,{results:keep(await body(req,20000))})
  }
  const id=/^\/checks\/saves\/([a-z]{1,20})$/.exec(req.url)?.[1]
  check(id&&found().includes(id),404,'Unknown route')
  check(method==='GET',405,'Read only')
  return send(200,readFileSync(save(id)),'application/gzip')
 }catch(error){
  if(!error.status)console.error(error)
  if(!req.complete){res.setHeader('Connection','close');req.resume()}
  send(error.status||500,{error:error.status?error.message:'Could not access the files of the tests'})
 }
}
