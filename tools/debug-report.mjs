// Read and update reports whether or not the preview server is running.
import {join} from 'node:path'
import {directory,edit,importReports,list,number,tagAt} from './debug-store.mjs'

const [action,arg,...args]=process.argv.slice(2)
const line=s=>s.replace(/[\x00-\x1f\x7f-\x9f]/g,' ')
try{
 if(!action){
  const open=list().filter(t=>t.status==='open')
  for(const t of open)console.log('#'+t.id,t.priority,t.category,line(t.target.name.ja),line(t.text),t.position,line(t.target.source))
  if(!open.length)console.log('未対応のタグはありません。')
 }else if(action==='import'&&arg&&!args.length){
  const saved=importReports(arg)
  console.log('取り込みを確認しました。',saved.map(t=>'#'+t.id).join(' '))
 }else if(['show','done','reopen'].includes(action)&&arg&&(action==='done'||!args.length)){
  const id=number(arg),tag=tagAt(id)
  if(action==='show'){
   console.log(JSON.stringify(tag,null,2))
   for(const file of ['view.jpg','world.json.gz'])console.log(join(directory(id),file))
  }else{
   const status=action==='done'?'done':'open',note=args.length?args.join(' '):tag.note
   edit(id,{...tag,status,note,updated:new Date().toISOString()})
   console.log('#'+id,status,line(note))
  }
 }else throw Error('node tools/debug-report.mjs [show N | done N "note" | reopen N | import file]')
}catch(error){
 console.error(error.message)
 process.exitCode=1
}
