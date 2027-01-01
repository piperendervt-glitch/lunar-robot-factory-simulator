// The sheet a test of a rover leaves behind: only what sensors read and what
// a person measured. It has no field for a place, and none should be added.
import {planOk,lengthOf,V} from './rover-link.mjs'
import {COAST} from './rover-onboard.mjs'
import {limits,rover as kit} from './earth-rover.mjs'
export const kinds=['measured','standin'] // a real rover, or the practice one
export const grounds=['concrete','gravel','grass','timber','sand','loam','clay']
const wheels=['fl','fr','rl','rr'],axes=['x','y','z']
export const columns=['time_s','left_order','right_order','battery_V','battery_A',...wheels.map(k=>'rpm_'+k),...axes.map(k=>`accel_${k}_ms2`),...axes.map(k=>`gyro_${k}_dps`),'roll_deg','pitch_deg','yaw_deg','wheel_way_m']
export const partKeys=[...Object.keys(limits),'inner','idle','volts','cells','wheelMass','cd']
const finite=(v,a,b)=>v===null||Number.isFinite(v)&&v>=a&&v<=b
// test: {ground, slope, wet, steps}; hand: {distance, turned}, null until measured
export function record({kind,test,rover}){
 const rec={kind,test:{ground:test.ground,slope:test.slope||0,wet:test.wet||0,steps:test.steps.map(s=>[...s])},rover:Object.fromEntries(partKeys.map(k=>[k,rover[k]])),hand:{distance:null,turned:null},rows:[],whole:false}
 let first=null
 // Reports of this run only. A report that never came leaves a gap.
 rec.take=(r,id)=>{
  if(rec.whole||!r.run||r.run.id!==id||rec.rows.length&&r.run.t<=rec.rows.at(-1)[0])return
  first??={yaw:r.odo[2],way:r.way}
  rec.rows.push([r.run.t,...r.p,r.volt,r.amp,...r.rpm,...r.acc,...r.gyro,r.roll,r.pitch,(r.odo[2]-first.yaw)*180/Math.PI,r.way-first.way])
  if(r.run.t>=lengthOf(rec.test.steps)+COAST-.1)rec.whole=true
 }
 return rec
}
const text=v=>v===null||v===undefined?'':typeof v==='number'?String(+v.toFixed(5)):String(v)
const line=(name,o)=>`# ${name} `+Object.entries(o).map(([k,v])=>k+'='+text(v)).join(' ')
export const write=rec=>'\ufeff'+[line('rover-test',{format:V,kind:rec.kind,whole:rec.whole?1:0}),line('test',{ground:rec.test.ground,slope:rec.test.slope,wet:rec.test.wet,steps:rec.test.steps.map(s=>s.map(text).join(':')).join('/')}),
 line('hand',{distance_m:rec.hand.distance,turned_deg:rec.hand.turned}),line('rover',rec.rover),columns.join(','),...rec.rows.map(r=>r.map(text).join(','))].join('\r\n')+'\r\n'
const refuse=code=>{throw Object.assign(Error(code),{code})}
export function read(source){
 const lines=source.replace(/^\ufeff/,'').split(/\r?\n/).filter(l=>l.trim()),head={}
 let i=0;for(;i<lines.length&&lines[i].startsWith('#');i++){const [name,...rest]=lines[i].slice(1).trim().split(/\s+/);head[name]=Object.fromEntries(rest.map(q=>{const k=q.indexOf('=');return [q.slice(0,k),q.slice(k+1)]}))}
 if(!head['rover-test']||!head.test)refuse('format')
 if(Number(head['rover-test'].format)!==V)refuse('format')
 const n=v=>v===undefined||v===''?null:Number(v),kind=head['rover-test'].kind,steps=(head.test.steps||'').split('/').map(s=>s.split(':').map(Number))
 if(!kinds.includes(kind)||!grounds.includes(head.test.ground)||!planOk(steps))refuse('test')
 const test={ground:head.test.ground,slope:n(head.test.slope)||0,wet:n(head.test.wet)||0,steps}
 if(!finite(test.slope,-35,35)||!finite(test.wet,0,1))refuse('test')
 const hand={distance:n(head.hand?.distance_m),turned:n(head.hand?.turned_deg)}
 if(!finite(hand.distance,-200,200)||!finite(hand.turned,-1e5,1e5))refuse('hand')
 const rover=Object.fromEntries(partKeys.map(k=>[k,n(head.rover?.[k])??kit[k]]))
 if(!Object.entries(limits).every(([k,[a,b]])=>finite(rover[k],a,b))||!Object.values(rover).every(Number.isFinite))refuse('rover')
 // Columns are found by name, so a sheet may hold them in another order.
 const names=(lines[i]||'').split(','),at=columns.map(c=>names.indexOf(c));if(at[0]<0)refuse('columns')
 const rows=lines.slice(i+1).map(l=>{const c=l.split(',');return at.map(k=>k<0?null:n(c[k]?.trim()))})
 if(rows.length<20||rows.length>1e5||rows.some((r,j)=>!Number.isFinite(r[0])||j&&r[0]<=rows[j-1][0]||r.some(v=>v!==null&&!Number.isFinite(v))))refuse('rows')
 if(head['rover-test'].whole!=='1'||rows.at(-1)[0]<lengthOf(steps)+COAST-.10001)refuse('incomplete')
 return {kind,test,rover,hand,rows,whole:true}
}
export const column=(rec,name)=>rec.rows.map(r=>r[columns.indexOf(name)])
