// A larger Earth vehicle. Two work sites on opposite sides of boulder
// 691. Dates, orders, target and samples are fixed by this test pilot.
import assert from 'node:assert/strict'
import {mkdirSync,writeFileSync} from 'node:fs'
import {startWorld} from '../src/starts/index.mjs'
import {advanceTicks,command} from '../src/sim.mjs'
import {DAY} from '../src/ryugu-orbit.mjs'
import {launchQuote,defaultSite,delivery} from '../src/ryugu.mjs'
import {craftDraft} from '../src/ryugu-craft.mjs'
import {craftEstimate} from '../src/ryugu-estimate.mjs'
import {createSurface,forecast} from '../src/ryugu-surface.mjs'
import {jumps} from '../src/ryugu-world.mjs'

const route='earth',plan={route,tier:'heavy',day:1494,days:369,...craftDraft('heavy')}
const w=await startWorld('ready'),q=launchQuote(w,plan),started=performance.now()
assert.equal(q.err,'')
const kg=40,origin=[[0,0,2],[-.3,-.25],[.29,0],[.24,.24]]
const south=[[-1.56,.95,2],[-1.47,1.22],[-1.24,.72,2],[-1.24,1.22],[-1.22,.49],[-.94,.93],[-.94,1.22,2]]
const work=points=>[{action:'grip',id:691},...points.flatMap(([lat,lon,count=1])=>
 Array.from({length:count},()=>[{action:'open'},{action:'mine',kg,point:{lat,lon}},{action:'seal'},
  {action:'heat',temperature:900,seconds:2*DAY,watts:0}]).flat())]
const timeline=[]
const record={plan,mass:q.mass,upper:q.upper,prediction:craftEstimate(plan),timeline}
function log(name,data){
 const r={name,day:w.t/DAY,wall:(performance.now()-started)/1000,phase:w.ryugu?.phase,data}
 console.log(name,r.day,r.wall,r.phase,data?.cargo)
 timeline.push(r)
 if(!process.argv.includes('--forecast'))writeFileSync('logs/ryugu46/starts/heavy.json',JSON.stringify(record,null,2))
}
const go=t=>advanceTicks(w,Math.round((t-w.t)*30))
const send=(...args)=>assert.equal(command(w,'ryugu',args),'')
const first=[{action:'touch',speed:.02},...work(origin)]
const second=(s,t)=>{
 const jobs=work(south)
 const arcs=jumps(s,{lat:-1.2,lon:.9},delivery(t,jobs.length+2,s.kit),
  {mass:s.mass,mirror:s.kit.mirror,area:s.kit.panel})
 // The high hop reaches the target but rebounds 5 m down the new
 // slope. The low hop settles within reach of the same seven plots.
 assert.ok(arcs[0].miss<.1)
 return [{action:'release'},{action:'hop',...arcs[0].velocity},...jobs]
}
if(process.argv.includes('--forecast')){
 let time=q.out.end
 let surface=createSurface({...q,time,fuel:q.attitude,realism:w.realism,assumptions:w.winter.assumptions})
 for(const days of [1/24,6]){
  const t=time+days*DAY
  const jobs=days<1?first:second(surface,t)
  const report=forecast({mission:{surface}},delivery(t,jobs.length,q.kit),jobs)
  surface=report.end
  console.log(surface.at/DAY,surface.lat,surface.lon,surface.cargo,surface.carbon)
  console.log(report.rows.filter(x=>x.reason).map(x=>[x.seq,x.action,x.reason]))
 }
 assert.equal(surface.cargo,40)
}else{
 mkdirSync('logs/ryugu46/starts',{recursive:true})
 send('launch',plan);log('ordered')
 go(q.out.start+1);log('departure')
 assert.equal(w.ryugu.phase,'out')
 go(q.out.end+3600);log('received')
 assert.equal(w.ryuguReport.mission.surface.phase,'hover')
 const operate=(jobs,until)=>{
  const report=w.ryuguReport
  const preview=forecast(report,delivery(w.t,jobs.length,q.kit),jobs)
  send('plan',{orders:jobs})
  go(q.out.end+until*DAY)
  const s=w.ryuguReport.mission.surface
  log('report',{jobs,expected:preview.end.cargo,lat:s.lat,lon:s.lon,phase:s.phase,cargo:s.cargo,carbon:s.carbon,
   vented:s.vented,residue:s.residue,scattered:s.scattered,results:s.results.slice(-jobs.length)})
  assert.equal(s.phase,'fixed')
  assert.ok(Math.abs(s.cargo-preview.end.cargo)<1e-8)
 }
 operate(first,6)
 operate(second(w.ryuguReport.mission.surface,w.t),18)
 assert.equal(w.ryuguReport.mission.surface.cargo,40)
 send('return',{day:1887,days:250,kg,site:defaultSite})
 go(1887*DAY+3600)
 log('departed',{spent:w.ryugu.spent,burns:w.ryugu.burns})
 assert.equal(w.ryugu.phase,'back')
 go(2137*DAY);log('landed',w.ryuguLog.landings[0])
 assert.equal(w.ryugu.phase,'home')
 assert.ok(Math.abs(w.ryuguLog.landings[0].carbon-record.prediction.carbon)<1e-8)
 console.log('PASS heavy')
}
