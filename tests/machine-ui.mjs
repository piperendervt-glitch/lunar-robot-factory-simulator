import assert from 'node:assert/strict'
import {init,command,request} from '../src/sim.mjs'
import {configure,rates} from '../src/power.mjs'
import {builderChoices,planStatus} from '../src/build-plans.mjs'
import {loadLabel} from '../src/energy.mjs'
import {instruments} from '../src/cockpit.mjs'
import {presets} from '../src/manifest.mjs'
import {bill,machineIds,replication} from '../src/machines.mjs'
import {controllers} from '../src/drives.mjs'
import {metalName} from '../src/metallurgy.mjs'
import {earthDisplay} from '../src/earth.mjs'
import {billPanel,replicationStatus,machineTabs,machineCondition} from '../src/machine-ui.mjs'
import {production} from '../src/production-ui.mjs'
import {inspector,fleet,noticeRows} from '../src/dispatch-ui.mjs'
import {goals,catalog,searchIndex} from '../src/console-ui.mjs'
import {masonryUI} from '../src/masonry-ui.mjs'

const view=ja=>{
 const D=(en,jp)=>ja?jp:en
 const ui={ja,D,elapsed:String,duration:String,profile:'LR',ico:()=>'',reading:()=>'',onSupplyRun:()=>false,
  name:k=>metalName(k,ja)||'—',button:(k,v,c,d)=>'<button data-key="'+k+'" class="'+(c||'')+'" '+(d?'disabled':'')+'>'+v+'</button>'}
 ui.stone=masonryUI(ui)
 return ui
}
for(const preset of ['intro','standard','realistic']){
 const w=init({...presets.standard,realism:{preset}})
 const display=earthDisplay(w)
 const before=JSON.stringify(w)
 for(const ja of [true,false]){
  const ui=view(ja),{D}=ui
  const pages=machineTabs.map(([, ,ids],i)=>{
   const page=production(display,{...ui,metalTab:8+i})
   for(const id of ids)assert.ok(page.includes('metal:'+id+'"'),id)
   return page
  })
  assert.match(pages[0],/6\.5 kg/)
  assert.match(pages[1],/475 \/ 238/)
  assert.match(pages[1],/10000 Gy/)
  for(const key of ['surface:mixed','surface:coated','surface:bare','surface:solid','bearing:slide','control:C','control:B'])
   assert.ok(pages[2].includes('design:'+key))
  for(const id of machineIds){
   assert.ok(pages.join('').includes('bill:plan:'+id))
   pages.push(billPanel(display,'plan',id,ui))
  }
  pages.push(goals(display,'','',ui))
  assert.ok(pages.at(-1).includes('machineRoad')&&pages.at(-1).includes(D('Doubling time','倍加時間')))
  const cards=catalog(display,{sel:0,dir:0,h:1,shape:'frame',who:-1},'production',{...ui,direction:'+X'})
  for(const cmd of ['metals:8','metals:9','metals:10','metals:11','kit:lMre','kit:lBelt','kit:lCoil'])assert.ok(cards.includes(cmd))
  const index=searchIndex(display,ui)
  for(const cmd of ['metals:8','metals:9','metals:10','metals:11','item:driver','item:bearing'])assert.ok(index.some(i=>i.cmd===cmd))
  assert.doesNotMatch(pages.join(''),/undefined|NaN|Infinity/)
 }
 assert.equal(JSON.stringify(w),before,'viewing production cannot consume parts or change the design')
}
{
 const ui=view(true),w=init()
 const built=bill('lRover',{bearing:'slide',surface:'mixed',control:'C'})
 w.rovers[0].machine=built
 w.metal.builders[1]=bill('lBuilder')
 w.cells.push({...w.cells[0],x:1,id:1,k:'lMre',machine:bill('lMre')})
 const detail=(kind,id)=>inspector(w,{kind,id},ui)
 for(const [kind,id] of [['rover',0],['builder',1],['cell',1]]){
  assert.ok(detail(kind,id).includes('bill:'+kind+':'+id))
  const page=billPanel(w,kind,id,ui)
  assert.match(page,/補給質量あたり台数/)
  assert.doesNotMatch(page,/undefined|NaN|Infinity/)
 }
 const text=billPanel(w,'rover',0,ui)
 assert.match(text,/0\.1425 g/)
 assert.match(text,/月で製造・すべり/)
 assert.match(text,/電力変換・転流器/)
 assert.match(text,/210 kg/)
 assert.match(billPanel(w,'cell',1,ui),/耐火材ライナー/)
 assert.match(billPanel(w,'cell',1,ui),/電極一式/)
 assert.equal(command(w,'design',['control','B']),'')
 assert.equal(billPanel(w,'rover',0,ui),text,'the installed bill is independent of future design choices')
 assert.match(billPanel(w,'plan','lRover',ui),/B · CaO/)
 built.warm=controllers.C.warmJ/2
 assert.match(machineCondition(built,ui.D),/予熱中 50%/)
 built.wear=1
 assert.match(detail('rover',0),/寿命到達/)
 assert.match(fleet(w,[],ui),/寿命到達.*摩耗 100%/)
 w.accounts.paid.secondMre={cr:10,t:1}
 assert.equal(noticeRows(w,[]).find(e=>e.c?.id==='secondMre').where,'cell:1')
 w.equipment.mre=1;w.metal.firstCharge=0;w.t=86400
 assert.ok(!replication(w).measured&&replication(w).days>0)
 assert.match(replicationStatus(w,ui.D),/倍加時間・予測/)
 w.metal.doubled=86400
 assert.match(replicationStatus(w,ui.D),/倍加時間・実測/)
 w.metal.ready=bill('lRover')
 assert.match(production(w,{...ui,metalTab:10}),/出庫待ち/)
 w.metal.ready=bill('lBuilder')
 assert.match(production(w,{...ui,metalTab:10}),/据付待ち/)
 w.equipment.parts=1
 for(const k of ['lBelt','lCoil','fab'])w.cells.push({k})
 assert.match(goals(w,'','',ui),/✓ 生産ラインをそろえる/)
}
{
 const w=init({...presets.standard,realism:{preset:'realistic'}})
 const ui=view(true),shown=()=>billPanel(earthDisplay(w),'plan','lRover',ui)
 const before=shown()
 w.metal.design.control='C'
 assert.equal(shown(),before,'the Earth console must not reveal unsent changes')
}
{
 const w=init(),ui=view(true),b=bill('lBuilder')
 w.metal.builders[1]=b
 w.feed=30
 assert.equal(request(w,0,0,1,'',1),'')
 b.motorWear=b.wear=1
 assert.match(fleet(w,[],ui),/exchange:builder:1/)
 const service=()=>billPanel(w,'builder',1,ui)
 assert.match(service(),/driveService" open/)
 assert.match(service(),/fitMetal:motor"[^>]*disabled/)
 w.metal.stock.motor=1
 assert.match(service(),/option value="builder0:builder1" >/)
 assert.match(service(),/fitMetal:motor"[^>]*>交換を指示/)
 assert.doesNotMatch(service(),/fitMetal:motor"[^>]*disabled/)
 assert.match(billPanel(w,'plan','lBuilder',ui),/結合ロボット A を取り外して保管/)
 const r=w.rovers[0].machine=bill('lRover')
 r.gearWear=r.wear=1
 assert.match(billPanel(w,'rover',0,ui),/減速機・固体潤滑 × 2 · 8 kg/)
 r.gearWear=0;r.controlWear=1
 const chip=billPanel(w,'rover',0,ui)
 assert.match(chip,/item:chip/)
 assert.match(chip,/fitMetal:chip/)
 assert.doesNotMatch(chip,/undefined|NaN|Infinity/)
}
{
 const w=init(),ui={...view(true),metalTab:8}
 for(const [i,k] of ['coil','coil'].entries())w.cells.push({...w.cells[0],k,x:i+1,id:i+1})
 Object.assign(w.equipment,{mre:1,lathe:1,extruder:1})
 Object.assign(w.metal.stock,{aluminium:1,fiber:.5})
 w.feed=1
 assert.equal(command(w,'metal',['winding']),'')
 const j=w.metal.job
 j.index=j.steps.findIndex(s=>s.stage==='wind');j.stage='wind'
 configure(w,'cell1',0,'off')
 assert.match(production(w,ui),/巻線中・セル #2/)
 configure(w,'cell2',0,'off')
 assert.match(production(w,ui),/すべての巻線機が OFF/)
}
{
 const w=init()
 assert.deepEqual(builderChoices(w),[0,1])
 w.cells.push({...w.cells[0],id:w.uid++,x:1,berth:2,cost:30})
 w.equipment.builder=3
 w.metal.builders[2]=bill('lBuilder')
 w.metal.proven.lBuilder=w.metal.builders[2].local
 assert.deepEqual(builderChoices(w),[0,1,2])
 assert.deepEqual(builderChoices(w,2),[2,0,1])
 assert.deepEqual(builderChoices({...w,lost:[1]},2),[2,0])
 w.feed=30
 assert.equal(request(w,0,2,1,'',2),'')
 assert.equal(w.jobs.at(-1).who,2)
 const before=JSON.stringify(w)
 for(const ja of [true,false]){
  const ui=view(ja),{D}=ui,suffix=D('Builder 03','結合ロボット 03')
  assert.ok(inspector(w,{kind:'builder',id:2},ui).includes('anchor:0:2'))
  assert.ok(fleet(w,[],ui).includes(suffix))
  assert.ok(billPanel(w,'builder','2',ui).includes(metalName('lBuilder',ja)+' 03'))
  assert.ok(production(w,{...ui,metalTab:10}).includes(metalName('lBuilder',ja)+' 03'))
  assert.equal(searchIndex(w,ui).find(t=>t.cmd==='inspect:builder:2').title,suffix)
  assert.equal(instruments(w,D,rates(w)).find(t=>t.id==='builder2').name,suffix)
  assert.equal(loadLabel({id:'builder2',kind:'builder'},D),suffix)
  assert.ok(planStatus(w,{active:[]},ui)[0].label.includes('03'))
 }
 assert.equal(JSON.stringify(w),before)
}
console.log('PASS machine bills, service, winders, production tabs, builder assignments, controls, scoring and delayed telemetry')
