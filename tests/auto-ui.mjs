import assert from 'node:assert/strict'
import {canAutoBase,canChooseAutoBase,markAutoStart} from '../src/auto-access.mjs'
import {applyLandingSpeed,autoControl,autoSiteView,supplyOffer,supplyCard,approveSupply} from '../src/auto-ui.mjs'
import {autoPlan} from '../src/auto-plan.mjs'
import {briefing} from '../src/departure.mjs'
import {command,init} from '../src/sim.mjs'
import {fieldLaunch} from '../src/field.mjs'

const base=preset=>({realism:{preset}})
const running={enabled:true,reason:'soil',built:4}
// Full opening and Skip share the same single-use landing hook. A saved
// operator or a manual restart doesn't carry the launch view's opt-in.
const flight={autoLanding:true},active=markAutoStart({...base('intro'),autoBase:running})
const speeds=[],choose=v=>speeds.push(v)
applyLandingSpeed(flight,active,choose)
assert.deepEqual(speeds,[1000])
choose(10)
applyLandingSpeed(flight,active,choose)
applyLandingSpeed({},JSON.parse(JSON.stringify(active)),choose)
applyLandingSpeed({autoLanding:true},{...active,autoBase:{enabled:false}},choose)
applyLandingSpeed({autoLanding:true},{...active,challenge:{}},choose)
assert.deepEqual(speeds,[1000,10])
for(const preset of ['intro','standard','realistic']){
 const w=base(preset)
 assert.equal(canChooseAutoBase(preset),preset==='intro')
 assert.equal(canAutoBase(w),false,'A prior save or a trial has no new-game selection')
 markAutoStart(w)
 assert.equal(canAutoBase(w),preset==='intro')
 assert.equal(canAutoBase({...w,challenge:{}}),false)
}

// A separate module instance reads the development build constant.
// Loading a world marked by that build must never unlock another preset.
const before=Object.getOwnPropertyDescriptor(globalThis,'__QA__')
try{
 globalThis.__QA__=true
 const qa=await import('../src/auto-access.mjs?qa')
 for(const preset of ['intro','standard','realistic']){
  const w=qa.markAutoStart(base(preset))
  assert.equal(qa.canChooseAutoBase(preset),true)
  assert.equal(qa.canAutoBase(w),true)
  assert.equal(canAutoBase(JSON.parse(JSON.stringify(w))),preset==='intro')
 }
}finally{
 if(before)Object.defineProperty(globalThis,'__QA__',before)
 else delete globalThis.__QA__
}

for(const ja of [true,false]){
 const ui={D:(en,jp)=>ja?jp:en,button:(k,s)=>'['+k+']'+s,ico:()=>''}
 const old={...base('intro'),autoBase:running}
 const w=markAutoStart(base('intro'))
 for(const view of ['landing','menu','hud']){
  assert.equal(autoControl({...active,project:{months:65}},ui,view),autoControl(active,ui,view))
  assert.equal(autoControl(old,ui,view),'')
  assert.equal(autoControl({...old,realism:{preset:'realistic'},autoBaseEligible:true},ui,view),'')
 }
 assert.equal(autoControl(w,ui,'hud'),'')
 assert.match(autoControl(w,ui,'menu'),/\[autoBase:start\]/)
 const manual=briefing(ui,true,autoControl(w,ui,'landing'))
 assert.match(manual,/\[autoBase:start\]/)
 assert.match(manual,/\[begin\]/)
 w.autoBase={...running}
 const button=autoControl(w,ui,'hud')
 assert.match(button,/\[autoBase:stop\]/)
 assert.ok(button.includes(ui.D('Dig & haul','採掘・運搬')))
 assert.match(autoControl(w,ui,'menu'),/4/)
 assert.match(autoControl(w,ui,'menu'),/0\/60 kg/)
 for(const view of ['menu','landing']){
  const info=autoControl(w,ui,view)
  assert.ok(info.includes(ui.D('only when you select it in the menu','メニューから選んだときだけ')))
  assert.ok(info.includes(ui.D('your landing site','着陸した基地')))
  assert.ok(info.includes(ui.D('approve each supply flight','補給便は発注のたびに確認')))
  assert.doesNotMatch(info,/自動で移り|automatically start monthly/)
 }
 assert.match(button,/0\/3/)
 w.autoBase.reason='radio'
 assert.match(autoControl(w,ui,'menu'),/link|通信待ち/)
 w.autoBase.reason='reserve'
 Object.assign(w,{cells:['belt','coil','fab'].map(k=>({k})),rovers:[{},{}],feed:40,packedFeed:3})
 assert.match(autoControl(w,ui,'hud'),/37\/60 kg/)
 const automatic=briefing(ui,true,autoControl(w,ui,'landing'),true)
 assert.match(automatic,/\[autoBase:stop\]/)
 assert.ok(automatic.includes(ui.D('Start automatically','自動進行で始める')))
 w.autoBase.issue=['Missing a <rover>','<ローバー>がありません']
 assert.ok(autoControl(w,ui,'menu').includes(ui.D('&lt;rover&gt;','&lt;ローバー&gt;')))
 w.autoBase.enabled=false
 assert.match(autoControl(w,ui,'hud'),/\[autoBase:start\]/)

 // Site selection is always optional, including in a resumed mission.
 const site={...active,project:{months:65},
  autoBase:{...running,expanding:true,reason:'hangar',bill:{kind:'hangar',x:10,y:-11}}}
 assert.equal(autoSiteView(active),null)
 const firstView=autoSiteView(site)
 assert.ok(firstView.inspectFocus.x>0&&firstView.inspectFocus.y<0&&firstView.dist>=30)
 assert.doesNotMatch(autoControl(site,ui,'hud',false),/\[autoSite\]/)
 assert.doesNotMatch(autoControl(site,ui,'landing'),/\[autoSite\]/)
 for(const view of ['menu','hud']){
  const html=autoControl(site,ui,view)
  assert.ok(html.includes('[autoSite]'+ui.D('View site','建設地を見る')))
  assert.ok(html.includes(ui.D('Building a hangar','格納庫を建設中')))
  assert.doesNotMatch(html,/NaN|undefined/)
 }
 site.lineWork={town:true,plan:{kind:'store',x:-8,y:-11}}
 assert.ok(autoSiteView(site).inspectFocus.x<0)
 site.autoBase.reason='road'
 site.port={x:3.8,y:-13.5,paved:true}
 site.lines=[{kind:'road',ready:true}]
 site.buildings=[{kind:'roof',x:10,y:-29}]
 const status=autoControl(site,ui,'hud')
 assert.ok(status.includes('2/'+autoPlan(site).goal))
 assert.ok(status.includes(ui.D('Building a road','道路を建設中')))
 assert.ok(autoSiteView(site).dist>firstView.dist)

 // A player can open, inspect and close a quote without issuing an order.
 const mission=markAutoStart(fieldLaunch(init()))
 mission.autoBase={enabled:true,expanding:true,reason:'supply'}
 mission.free=true
 mission.credits=766
 mission.aprons=[{x:-2,y:-13.5,paved:true}]
 const quoteUI={...ui,credits:n=>n.toFixed(2)+' Cr',duration:t=>String(t),txt:key=>key,
  cargoList:items=>Object.keys(items).join(','),button:(k,s,cls,off)=>'['+k+(off?' disabled':'')+']'+s}
 const original=JSON.stringify(mission)
 // Manual approval is the default. Enabling recurring orders invalidates
 // an old approval. The menu can restore manual ordering before resuming.
 const shop=JSON.parse(original)
 shop.autoBase.reason='foundrySupply'
 shop.workshop={x:8,y:-5,bench:true,mast:0,log:[{step:'bench'}]}
 const review=autoControl(shop,ui,'menu')
 assert.match(review,/\[autoOrders:on\]/)
 assert.ok(review.includes(ui.D('Guide rails and stops','仮設レール・ストッパー')))
 assert.ok(review.includes('1/9'))
 assert.ok(autoSiteView(shop))
 assert.match(autoControl(shop,ui,'hud'),/\[autoSupply\]/)
 const equipment=supplyOffer(shop)
 assert.equal(equipment.foundry,true)
 const plant=supplyCard(shop,equipment,quoteUI)
 assert.ok(plant.includes('[autoOrder]'+ui.D('Order one medium flight','中型補給便を1便発注')))
 assert.ok(plant.includes('jackKit')&&plant.includes('538 kg'))
 assert.equal(command(shop,'autoBase',[true,true]),'')
 assert.match(autoControl(shop,ui,'menu'),/\[autoOrders:off\]/)
 assert.doesNotMatch(autoControl(shop,ui,'hud'),/\[autoSupply\]/)
 assert.equal(supplyOffer(shop),null)
 assert.equal(approveSupply(shop,equipment,command),'stalePlan')
 assert.equal(command(shop,'autoBase',[false]),'')
 assert.ok(autoControl(shop,ui,'menu').includes(ui.D('Resume with manual orders','手動発注で再開')))
 assert.equal(command(shop,'autoBase',[true,false]),'')
 assert.equal(shop.autoBase.autoOrders,false)
 shop.autoBase.reason='foundrySupply'
 assert.equal(approveSupply(shop,equipment,command),'')
 assert.equal(shop.credits,766-equipment.cost)
 assert.equal(approveSupply(shop,equipment,command),'stalePlan')
 shop.order=null
 shop.autoBase.reason='rig'
 Object.assign(shop.workshop,{rails:true,hoist:true,mast:1})
 assert.ok(autoControl(shop,ui,'menu').includes('2/3'))
 assert.ok(autoControl(shop,ui,'hud').includes(ui.D('Beams','金属梁')+' 0/2'))
 shop.lineWork={town:true,plan:{kind:'rig',step:'mast',course:1}}
 assert.ok(autoControl(shop,ui,'hud').includes(ui.D('Posts','昇降支柱')+' 2/3'))
 assert.ok(!autoControl(shop,ui,'menu').includes(ui.D('Beams','金属梁')+' 0/2'))
 assert.ok(autoControl(shop,ui,'menu').includes(ui.D('In progress · ','施工中 · ')))
 const hud=autoControl(mission,ui,'hud')
 assert.match(hud,/\[autoSupply\]/)
 assert.doesNotMatch(hud,/\[autoOrder\]/)
 const q=supplyOffer(mission)
 assert.equal(q.err,'')
 const card=supplyCard(mission,q,quoteUI)
 assert.ok(card.includes('[autoOrder]'+ui.D('Order one large flight','大型補給便を1便発注')))
 assert.ok(card.includes(quoteUI.credits(q.cost))&&card.includes(quoteUI.credits(mission.credits-q.cost)))
 assert.ok(card.includes('earthPod')&&card.includes('extractor'))
 assert.equal(JSON.stringify(mission),original)
 const poor={...mission,credits:0}
 assert.match(supplyCard(poor,supplyOffer(poor),quoteUI),/\[autoOrder disabled\]/)
 for(const changed of [poor,{...mission,autoBase:{enabled:false,reason:'supply'}},
  {...mission,autoBase:running},{...mission,radio:{queue:[{cmd:'order'}]}},
  {...mission,equipment:{...mission.equipment,earthPod:1}}]){
  assert.equal(approveSupply(changed,q,()=>assert.fail('Stale order accepted')),'stalePlan')
 }
 assert.equal(approveSupply(mission,{...q,cost:q.cost-1},command),'stalePlan')
 assert.equal(approveSupply(mission,q,command),'')
 assert.equal(mission.credits,766-q.cost)
 assert.equal(mission.order.tier,q.tier)
 assert.deepEqual(mission.order.items,q.items)
 assert.equal(supplyOffer(mission),null)
 assert.equal(approveSupply(mission,q,command),'stalePlan')
 assert.equal(mission.credits,766-q.cost)
 mission.autoBase.reason='haul'
 assert.ok(autoControl(mission,ui,'hud').includes(ui.D('Waiting for delivery','補給便を待機中')))
 assert.ok(!mission.project)

 // Each new extension needs its own confirmation. Keep the finished
 // habitat visible in the HUD until the player chooses to send a flight.
 const growing=JSON.parse(original),plan=autoPlan(growing)
 const solar={film:plan.film+1,rovers:plan.rovers+1}
 growing.autoBase={enabled:true,expanding:true,reason:'solarSupply',colony:{finished:true},solar}
 growing.cargo.film=0
 growing.spares=0
 const ready=JSON.stringify(growing)
 const expansion=autoControl(growing,ui,'hud')
 assert.ok(expansion.includes(ui.D('Habitat complete','居住区完成')))
 assert.match(expansion,/\[autoSupply\]/)
 assert.doesNotMatch(expansion,/\[autoOrder\]/)
 for(const html of [expansion,autoControl(growing,ui,'menu')]){
  assert.ok(html.includes(ui.D('Solar film','太陽電池膜')+' '+plan.film+'/'+solar.film))
  assert.ok(html.includes(ui.D('Rovers','ローバー')+' '+plan.rovers+'/'+solar.rovers))
 }
 const next=supplyOffer(growing)
 assert.equal(next.err,'')
 assert.equal(next.solar,true)
 assert.equal(next.tier,'small')
 const small=supplyCard(growing,next,quoteUI)
 assert.ok(small.includes(ui.D('Expansion supplies','増設用の補給便')))
 assert.ok(small.includes('[autoOrder]'+ui.D('Order one small flight','小型補給便を1便発注')))
 assert.ok(small.includes(quoteUI.credits(next.cost)))
 assert.ok(small.includes('film')&&small.includes('spares'))
 assert.ok(small.includes('X '+next.site.x+' m')&&small.includes('Y '+next.site.y+' m'))
 assert.ok(small.includes(ui.D('Paved','舗装済み')))
 assert.equal(JSON.stringify(growing),ready)
 const bare={...growing,aprons:[],landing:{x:-18,y:-10}}
 const bareOffer=supplyOffer(bare),warning=supplyCard(bare,bareOffer,quoteUI)
 assert.ok(warning.includes(ui.D('Flying soil','砂が飛散')))
 assert.ok(warning.includes('X -18 m')&&warning.includes('Y -10 m'))
 bare.landing.x=-24
 assert.equal(approveSupply(bare,bareOffer,command),'stalePlan')
 assert.equal(approveSupply({...growing,aprons:[{...growing.aprons[0],damage:true}]},next,command),'stalePlan')
 const broke={...growing,credits:0}
 assert.match(supplyCard(broke,supplyOffer(broke),quoteUI),/\[autoOrder disabled\]/)
 for(const changed of [broke,{...growing,radio:{queue:[{cmd:'order'}]}},
  {...growing,cargo:{...growing.cargo,film:1}},
  {...growing,autoBase:{...growing.autoBase,enabled:false}}]){
  assert.equal(approveSupply(changed,next,()=>assert.fail('Stale expansion offer accepted')),'stalePlan')
 }
 assert.equal(approveSupply(growing,q,command),'stalePlan')
 assert.equal(approveSupply(growing,{...next,cost:0},command),'stalePlan')
 assert.equal(approveSupply(growing,next,command),'')
 assert.deepEqual(growing.order.items,next.items)
 assert.equal(approveSupply(growing,next,command),'stalePlan')
 assert.equal(growing.credits,766-next.cost)
 const sent=autoControl(growing,ui,'hud')
 assert.doesNotMatch(sent,/\[autoSupply\]/)
 assert.ok(sent.includes(ui.D('Waiting for delivery','補給便を待機中')))
 growing.autoBase.reason='solarBuild'
 const building=autoControl(growing,ui,'hud')
 assert.ok(building.includes(ui.D('Expanding the base','基地を増設中')))
 assert.equal(supplyOffer(growing),null)
}
// Project the lander and the near row through the 37° desktop camera.
// At 16:9 the southern buildings should clear the bottom action bar
// even when the road forces the last site into the easternmost lane.
for(const east of [14,18]){
 const buildings=[[-12,-11],[10,-11],[-12,-29],[east,-29]].map(([x,y])=>({kind:'roof',x,y}))
 const {az,alt,dist,inspectFocus:f}=autoSiteView({buildings})
 for(const p of [...buildings,{x:-5,y:0}]){
  const x=p.x-f.x,y=p.y-f.y
  const side=x*Math.cos(az)+y*Math.sin(az),near=x*Math.sin(az)-y*Math.cos(az)
  const height=2*Math.tan(37*Math.PI/360)*(dist-near*Math.cos(alt))
  const left=.5+side/(height*16/9),top=.526+near*Math.sin(alt)/height
  assert.ok(left>.08&&left<.92&&top>.16&&top<.87)
 }
}
console.log('PASS automatic progress opt-in, mission eligibility, site framing and bilingual controls')
