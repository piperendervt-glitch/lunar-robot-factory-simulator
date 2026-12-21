import assert from 'node:assert/strict'
import {readdirSync,readFileSync} from 'node:fs'
import {advanceTicks,init,command,dock,SAVE_VERSION,restorePower} from '../src/sim.mjs'
import {simulate} from '../src/sim-batch.mjs'
import {loadMission,writeMission} from '../src/save.mjs'
import {products} from '../src/ryugu-surface.mjs'
import {returnedCarbon,returnClear} from '../src/ryugu.mjs'
import {podInventory,podMessage} from '../src/ryugu-pods.mjs'
import {podOnGround,podBlocked} from '../src/town-space.mjs'
import {podMass,podJob,pickupReach} from '../src/ryugu-pickup.mjs'
import {roverSpec} from '../src/rover.mjs'
import {terminalArm} from '../src/terminal-work.mjs'
import {notices} from '../src/dispatch-ui.mjs'
import {stationPanel} from '../src/station-panel.mjs'
import {workNotice} from '../src/ryugu-desk.mjs'
import {atlasSymbols} from '../src/atlas.mjs'

// Check source text as decoded, including the character before the first
// import. Do not traverse sound assets or generated distribution files.
function source(dir,deep=true){
 for(const f of readdirSync(dir,{withFileTypes:true})){
  if(f.name==='audio'||f.name==='voice-length.mjs')continue
  const file=new URL(f.name+(f.isDirectory()?'/':''),dir)
  if(f.isDirectory()&&deep)source(file)
  if(!f.isFile()||!/[.](m?js|css|html|py)$/.test(f.name))continue
  const body=readFileSync(file,'utf8')
  const hidden=/(?![\n\r\t])[\p{Cf}\p{Cc}]/u.exec(body)
  if(hidden)assert.fail(file.pathname+' at character '+(hidden.index+1)+' U+'+hidden[0].codePointAt(0).toString(16))
 }
}
for(const dir of ['src','tests'])source(new URL('../'+dir+'/',import.meta.url))
for(const dir of ['','tools/'])source(new URL('../'+dir,import.meta.url),false)
assert.equal(SAVE_VERSION,38)
const point={x:-24,y:-38}
const sample=products(18)
const fixture=()=>{
 const w=init()
 w.fieldControl=true
 w.ryuguLog={flights:1,fees:0,landings:[{...point,id:1,podDry:8,podCount:1,t:0,propellant:0,
  ...Object.fromEntries(['water','carbon','nitrogen','sulfur','cargo'].map(k=>[k,sample[k]]))}]}
 return w
}
const pod=w=>w.ryuguLog.landings[0]
const take=(w,i=0)=>command(w,'collectPod',[1,i],i)
const html=(w,j=true)=>podInventory(w,{D:(en,ja)=>j?ja:en,button:(id,label)=>id+' '+label})
const read=w=>{
 let json
 writeMission(v=>json=v,w)
 return loadMission(k=>k==='lrfs'+w.v+'.world'?json:null).world
}
{
 // v35 kept the landing and the sample but not the shell mass or owner.
 const w=fixture()
 w.v=35
 delete pod(w).podDry;delete pod(w).podCount
 const b={...w}
 w.downlink={report:structuredClone(b),queue:[{body:structuredClone(b)}]}
 const n=read(w)
 assert.equal(n.v,38)
 for(const world of [n,n.downlink.report,n.downlink.queue[0].body]){
  assert.deepEqual(pod(world),pod(fixture()))
  assert.equal(podOnGround(pod(world)),true)
  assert.equal(returnedCarbon(world),sample.carbon)
 }
 assert.deepEqual(restorePower(n),read(n))
}
{
 const w=fixture(),r=w.rovers[0]
 assert.equal(take(w,2),'podMissing')
 r.spec=roverSpec({arm:false})
 assert.equal(take(w),'podArm')
 r.spec=roverSpec({cap:100})
 Object.assign(pod(w),{podDry:64,podCount:4,cargo:40})
 assert.equal(take(w),'podCap')
 r.spec=roverSpec({cap:150})
 r.load=1
 assert.equal(take(w),'podFull')
 r.load=0
 assert.equal(take(w),'')
 assert.equal(take(w),'podClaimed')
 assert.equal(command(w,'stop',[],0),'')
 assert.equal(podJob(r),undefined)
 assert.ok(podOnGround(pod(w)))
 assert.equal(take(w),'')
 advanceTicks(w,4000,undefined,()=>r.freight)
 assert.equal(r.load,104)
 assert.equal(pod(w).truck,0)
}
{
 const w=fixture(),r=w.rovers[0],p=pod(w),kwh=r.kwh
 const inventory=()=>[w.raw,w.feed,w.water,w.oxygen,w.hydrogen,w.equipment.samplePod,w.accounts.imported]
 const before=inventory()
 const chart=()=>atlasSymbols(w,[],(en,ja)=>ja).filter(a=>a.obj?.kind==='samplePod')
 assert.deepEqual(chart().map(o=>[o.x,o.y,o.obj.id]),[[p.x,p.y,p.id]])
 assert.ok(!returnClear(w,point))
 assert.match(html(w),/ryTake:1,0/)
 assert.equal(take(w),'')
 assert.equal(r.goal.pod,1)
 advanceTicks(w,6000,undefined,()=>r.loading?.p>.3)
 assert.ok(r.loading?.p>.3&&r.kwh<kwh)
 assert.ok(Math.hypot(r.x-p.x,r.y-p.y)<=pickupReach)
 assert.ok(podBlocked(w,p.x,p.y,0))
 assert.equal(r.load,0)
 command(w,'configure',['rover0',1,'off'])
 const grip=r.loading.p
 advanceTicks(w,300)
 assert.equal(r.loading.p,grip)
 assert.equal(r.load,0)
 command(w,'configure',['rover0',1,'all'])
 const saved=read(w)
 advanceTicks(w,300,undefined,()=>r.freight)
 assert.equal(r.load,podMass(p))
 assert.equal(p.truck,0)
 assert.equal(r.freight.pod,1)
 assert.equal(podBlocked(w,p.x,p.y,0),false)
 assert.equal(chart().length,0)
 assert.equal(returnedCarbon(w),sample.carbon)
 assert.equal(command(w,'operate',[0,'unload'],0),'busy')
 assert.equal(take(w),'podMissing')
 const loaded=read(w)
 advanceTicks(w,6000,undefined,()=>r.unloading)
 assert.equal(r.load,podMass(p))
 assert.ok(r.unloading>0&&Math.hypot(r.x-dock.x,r.y-dock.y)<=1.12)
 const atDock=read(w)
 const summary=simulate(w,{ticks:180,steer:[0,0],speed:1000,expedition:true})
 assert.equal(summary.reason,undefined)
 assert.equal(summary.notifications.filter(e=>e.type==='podStored').length,1)
 assert.ok(p.stored>0&&r.load===0&&!r.freight&&p.truck==null)
 assert.ok(returnClear(w,point))
 assert.equal(chart().length,0)
 assert.deepEqual(inventory(),before)
 assert.equal(returnedCarbon(w),sample.carbon)
 assert.match(html(w),/基地の倉庫/)
 assert.match(html(w),/中身を使う設備はまだ世界にありません/)
 assert.match(html(w,false),/Carbon dioxide/)
 assert.doesNotMatch(html(w),/ryTake:/)
 assert.ok(podMessage('podStored',(en,ja)=>ja).includes('密閉容器'))
 assert.equal(take(w),'podMissing')
 for(const state of [saved,loaded,atDock,read(w)]){
  const ticks=Math.round((w.t-state.t)*30)
  const replay=simulate(state,{ticks,steer:[0,0],speed:1000,expedition:true})
  assert.equal(replay.notifications.filter(e=>e.type==='podStored').length,ticks?1:0)
  assert.deepEqual(JSON.parse(JSON.stringify(state)),JSON.parse(JSON.stringify(w)))
 }
}
{
 const w=fixture(),first=pod(w)
 w.ryuguLog.landings.push({...first,id:2,x:-45})
 const label=podInventory(w,{D:en=>en,button:(id,text)=>id+' '+text},1)
 assert.ok(label.indexOf('Flight 1')<label.indexOf('Flight 2'))
 assert.match(label,/ryTake:1,0/)
 assert.deepEqual(w.ryuguLog.landings.map(p=>p.id),[1,2])
}
{
 const w=fixture()
 w.realism.preset='standard'
 assert.equal(take(w),'')
 assert.ok(w.uplink[0].cmd==='collectPod'&&!w.rovers[0].goal)
 advanceTicks(w,w.uplink[0].due)
 assert.equal(w.rovers[0].goal.pod,1)
}
{
 const w=fixture(),r=w.rovers[0],events=[]
 Object.assign(w.port,{work:{task:'ryugu',phase:'return',loads:[]}})
 r.service='terminal'
 terminalArm(w,r,1,null,(_,type)=>events.push(type))
 assert.deepEqual(events,['ryuguLoaded'])
 for(const ja of [true,false]){
  const D=(en,jp)=>ja?jp:en,txt=id=>podMessage(id,D)
  const ui={D,txt,button:(id,label)=>id+' '+label,elapsed:t=>String(t),ja}
  w.history=[{id:'collectPod',type:'commandFailed',detail:'podCap',t:0}]
  const notice=notices(w,[{t:1,type:'ryuguLoaded'}],ui)
  assert.ok(notice.includes(txt('ryuguLoaded')))
  assert.ok(notice.includes(txt('podCap')))
  assert.ok(stationPanel(w,{tab:'history',page:0},ui).includes(txt('podCap')))
  assert.ok(workNotice({seq:1,action:'drive',reason:'legs'},D).includes(ja?'車輪':'wheels'))
  assert.ok(workNotice({seq:2,action:'heat',reason:'empty'},D).includes(ja?'袋':'bag'))
 }
}
console.log('PASS 41 source text, v35 pods, powered pickup, inventory, delay, single notice and split replay')
