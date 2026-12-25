// Shared by the loopback server and the report reader. The PC assigns numbers.
// A browser keeps the same uid across offline saves and retries.
import {lstatSync,mkdirSync,mkdtempSync,readFileSync,readdirSync,renameSync,rmdirSync,unlinkSync,writeFileSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {gunzipSync} from 'node:zlib'
import {randomUUID} from 'node:crypto'

const root=resolve(process.env.LUNAR_DEBUG_DIR||fileURLToPath(new URL('../debug-reports',import.meta.url)))
const MiB=1024*1024
export const maxTag=64*1024,maxReport=24*MiB
export function check(ok,status=400,message='Invalid report'){
 if(!ok)throw Object.assign(Error(message),{status})
}
export function number(value){
 check(/^\d{1,9}$/.test(value)&&Number(value)>0,400,'Invalid tag number')
 return Number(value)
}
const folder=id=>String(number(id)).padStart(4,'0')
export const directory=id=>join(root,folder(id))
const path=(id,file)=>join(directory(id),file)
const stat=file=>lstatSync(file,{throwIfNoEntry:false})
function read(file,max){
 const info=stat(file)
 check(info?.isFile(),404,'File not found')
 check(info.size<=max,413,'File too large')
 return readFileSync(file)
}
function replace(file,content){
 const tmp=file+'.'+randomUUID()+'.tmp'
 try{
  writeFileSync(tmp,content,{flag:'wx'})
  renameSync(tmp,file)
 }finally{if(stat(tmp))unlinkSync(tmp)}
}

const categories={appearance:'見た目',motion:'動き',controls:'操作',sound:'音',text:'文字',request:'追加の希望',other:'その他'}
const priorities={urgent:'急ぎ',normal:'ふつう',later:'いつか'}
const string=s=>typeof s==='string'
const vector=v=>Array.isArray(v)&&v.length===3&&v.every(Number.isFinite)
const timestamp=s=>string(s)&&Number.isFinite(Date.parse(s))
const json=tag=>JSON.stringify(tag,null,2)+'\n'
function validate(tag){
 check(tag&&typeof tag==='object'&&!Array.isArray(tag))
 check(Number.isSafeInteger(tag.id)&&tag.id>0,400,'Invalid tag number')
 check(Buffer.byteLength(JSON.stringify(tag))<=maxTag&&Buffer.byteLength(json(tag))<=maxTag,413,'Tag too large')
 const {uid,created,updated,text,category,priority,status,note,position,normal,distance,target:t,camera:c,time}=tag
 check(string(uid)&&/^[\w:-]{1,128}$/.test(uid)&&timestamp(created)&&timestamp(updated))
 check(string(text)&&string(note)&&['open','done'].includes(status)&&string(category)&&Object.hasOwn(categories,category)&&
  string(priority)&&Object.hasOwn(priorities,priority))
 check(vector(position)&&vector(normal)&&Number.isFinite(distance)&&distance>=0&&vector(c?.position)&&vector(c.direction)&&typeof c.vr==='boolean')
 check(t&&(Number.isSafeInteger(t.id)||string(t.id))&&[t.kind,t.name?.ja,t.name?.en,t.part,t.source].every(string))
 check(time&&['day','clock','seconds'].every(k=>time[k]!=null)&&['start','quality','version','build'].every(k=>tag[k]!=null))
 return tag
}
function decode(encoded,max){
 check(string(encoded))
 const s=encoded.replace(/^data:[^,]+;base64,/,'')
 check(s.length<=4*Math.ceil(max/3),413,'Attachment too large')
 const bytes=Buffer.from(s,'base64')
 check(bytes.length<=max&&bytes.toString('base64')===s)
 return bytes
}
function attachments({view,world}){
 const jpeg=decode(view,4*MiB),gzip=decode(world,12*MiB)
 check(jpeg[0]===255&&jpeg[1]===216&&jpeg.at(-2)===255&&jpeg.at(-1)===217,400,'Invalid JPEG')
 let data
 try{data=JSON.parse(gunzipSync(gzip,{maxOutputLength:128*MiB}))}
 catch{check(false,400,'Invalid or oversized gzip JSON')}
 check(data&&typeof data==='object'&&!Array.isArray(data))
 return {jpeg,gzip}
}

// Escape text copied from the headset, including Markdown links and table
// delimiters. The only paths in links come from a checked integer.
const escape=s=>String(s).replace(/[&<>|\x60_*~!\[\]\\]/g,c=>'&#'+c.charCodeAt(0)+';').replace(/\r\n?|\n/g,'<br>')
const order=(a,b)=>(a.status==='done')-(b.status==='done')||a.id-b.id
export function markdown(tags){
 const lines=['# 月面の修正依頼','','| 番号 | 状態 | 大事さ | 種類 | 文章 | 対象 | 座標 (m) | 最初に見るファイル | 記録 | 対応メモ |',
  '| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |']
 for(const t of [...tags].sort(order)){
  const dir=folder(t.id),o=t.target
  lines.push('| '+[
   '['+dir+']('+dir+'/tag.json)',t.status==='done'?'対応済み':'未対応',priorities[t.priority],categories[t.category],escape(t.text),
   escape(o.name.ja+' / '+o.name.en+' ('+o.kind+' '+o.id+') '+o.part),t.position.map(n=>n.toFixed(3)).join(', '),escape(o.source),
   '[絵]('+dir+'/view.jpg)・[世界]('+dir+'/world.json.gz)',escape(t.note)
  ].join(' | ')+' |')
 }
 return lines.join('\n')+'\n'
}
export function tagAt(id){
 check(stat(root)?.isDirectory()&&stat(directory(id))?.isDirectory(),404,'Tag not found')
 const tag=validate(JSON.parse(read(path(id,'tag.json'),maxTag)))
 check(tag.id===number(id),409,'Mismatched tag number')
 return tag
}
export function list(){
 if(!stat(root))return []
 check(stat(root).isDirectory(),409,'Invalid report directory')
 return readdirSync(root).filter(d=>/^\d{4,9}$/.test(d)&&Number(d)&&folder(d)===d).map(tagAt).sort(order)
}
export function picture(id){
 tagAt(id)
 return read(path(id,'view.jpg'),4*MiB)
}
export function report(id){
 const tag=tagAt(id)
 return {tag,view:read(path(id,'view.jpg'),4*MiB).toString('base64'),world:read(path(id,'world.json.gz'),12*MiB).toString('base64')}
}
const rebuild=()=>replace(join(root,'REPORT.md'),markdown(list()))
function discard(dir){
 // Remove only our own three files, even in a user-specified test directory.
 for(const file of ['tag.json','view.jpg','world.json.gz']){
  const p=join(dir,file)
  if(stat(p))unlinkSync(p)
 }
 rmdirSync(dir)
}
export function add(entry){
 const tag=validate(entry?.tag)
 const tags=list(),existing=tags.find(t=>t.uid===tag.uid)
 if(existing){rebuild();return existing}
 const {jpeg,gzip}=attachments(entry)
 mkdirSync(root,{recursive:true})
 // Never recycle a deleted number. A delayed edit must not affect a new tag.
 const counter=join(root,'.last-id')
 const id=1+tags.reduce((n,t)=>Math.max(n,t.id),stat(counter)?number(read(counter,16).toString()):0)
 const dest=directory(id),saved=validate({...tag,id})
 replace(counter,String(id))
 const tmp=mkdtempSync(join(root,'.tag-'))
 try{
  writeFileSync(join(tmp,'view.jpg'),jpeg)
  writeFileSync(join(tmp,'world.json.gz'),gzip)
  writeFileSync(join(tmp,'tag.json'),json(saved))
  renameSync(tmp,dest)
 }finally{if(stat(tmp))discard(tmp)}
 rebuild()
 return saved
}
export function edit(id,patch){
 const tag=tagAt(id)
 check(tag.uid===patch?.uid&&tag.id===patch.id,409,'Mismatched tag')
 // Keep the original evidence and its date, even through offline edits.
 for(const k of ['text','category','priority','status','note','updated'])tag[k]=patch[k]
 validate(tag)
 replace(path(id,'tag.json'),json(tag))
 rebuild()
 return tag
}
export function remove(id){
 tagAt(id)
 const dir=join(root,'.deleted-'+randomUUID())
 renameSync(directory(id),dir)
 discard(dir)
 rebuild()
 return {}
}
export function importReports(file){
 const data=JSON.parse(read(file,384*MiB))
 check(data?.version===1&&Array.isArray(data.reports),400,'Expected a version 1 report export')
 // Re-importing an export must not reopen items closed in the meantime.
 return data.reports.map(entry=>{
  const tag=add(entry)
  const incoming=entry.tag
  if(Date.parse(incoming.updated)>Date.parse(tag.updated))return edit(tag.id,{...incoming,id:tag.id})
  return tag
 })
}
