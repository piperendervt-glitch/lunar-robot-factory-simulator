import {origin,contractIncome,contracts,sifted} from './contracts.mjs'
import {levels} from './realism.mjs'
import {launchCost} from './economy.mjs'
import {flights} from './supply.mjs'
import {rates} from './power.mjs'
import {oxygenCapacity,TANK_H2,oxygenYield,extraction} from './industry.mjs'
import {icon} from './icons.mjs'
import {servicePanel} from './services-panel.mjs'
import {replicationStatus} from './machine-ui.mjs'
import {fold} from './panel.mjs'
import {assumedEnergy} from './fusion-ui.mjs'

export function economySummary(w,D){
 const {budget,multipliers:m,legacy}=w.economy
 const tag=legacy?D('Original rates','旧料金'):w.accounts.adjusted?D('Adjusted','調整あり'):''
 const amounts=w.accounts.adjusted?
  [D('Income','収入')+' ×'+m.income,D('Prices','価格')+' ×'+m.price]:
  [D('Small launch ','小型打ち上げ ')+launchCost(flights.small,w.economy).toFixed(2)+' Cr',
   D('Oxygen ','酸素 ')+w.economy.service.perKg.toFixed(2)+' Cr/kg']
 return '<div class="economySummary"><b>'+D(...levels[w.realism.preset])+'</b>'+
  (tag?'<em>'+tag+'</em>':'')+
  '<span>'+D('Initial ','初期資金 ')+(m.budget!==1?'×'+m.budget+' · ':'')+budget.toLocaleString('en-US')+' Cr</span>'+
  amounts.map(value=>'<span>'+value+'</span>').join('')+'</div>'
}

export function economy(w,ui,tab){
 const {D,button,credits,elapsed}=ui
 const a=w.accounts,p=w.port,paid=contractIncome(w),completed=Object.keys(a.paid).length
 const {earth,local,share}=origin(w)
 const title={
  contracts:D('Earth contracts','地球の契約一覧'),
  port:D('Landing services','着陸場の運用'),
  industry:D('Propellant & compute','推進剤と計算資源'),
  ledger:D('Base score & accounts','月で作った割合と収支')
 }
 const num=(x,n=2)=>x.toLocaleString('en-US',{maximumFractionDigits:n})
 const line=(text,value,cls='')=>`<div class="bookLine"><span>${text}</span><b class="${cls}">${value}</b></div>`
 const box=(label,big,sub='')=>`<div><small>${label}</small><b>${big}</b><small>${sub}</small></div>`
 const nav='<div class="financeNav">'+Object.entries({
  contracts:D('Earth contracts','地球の契約一覧'),port:D('Landing pad','着陸場'),industry:D('Propellant & compute','推進剤と計算資源'),ledger:D('Accounts','収支')
 }).filter(([id])=>tab!==id).map(([id,label])=>button(id,label)).join('')+'</div>'
 if(tab==='ops')return nav
 const e=w.economy
 const terms=fold('pricing',D('Pricing details','料金の詳細'),economySummary(w,D))
 let s=tab==='contracts'||tab==='port'?'':nav+economySummary(w,D)
 if(tab==='contracts'){
  s+='<div class="highlights">'+box(D('Paid contracts','入金済みの契約'),completed+' / '+contracts.length+D('',' 件'))+
   box(D('Total payments','入金額の合計'),credits(paid))+box(D('Sieved','ふるい分け済み'),num(sifted(w),1)+' kg')+'</div>'
  s+='<p>'+D('Earth pays once for each result below. Choose any offers that interest you or ignore them all.',
   '条件を満たすと、地球から各契約につき 1 回だけ入金されます。どれを目指すか、契約に応じるかは自由です。')+'</p>'
  const topics={
   sieve:D('Mining, building and services','採掘・建設・事業'),foundry:D('Metals & solar technology','金属・ガラスと太陽光の利用'),
   motor:D('Machines & controls','機械と制御'),road:D('Transport & power lines','輸送と送電'),
   hangar:D('Buildings, crew & shelter','建築・居住と安全'),cleanPad:D('Spaceport & launch','宇宙港と射出'),
   proof:D('Underground works & communications','地下工事と通信')
  }
  s+=assumedEnergy(w,D)+nav
  let topic='',entries=''
  for(const c of contracts){
   if(Object.hasOwn(topics,c.id)){
    s+=fold(topic,topics[topic],entries)
    topic=c.id;entries=''
   }
   const receipt=a.paid[c.id]
   entries+=`<div class="milestone ${receipt?'done':''}"><i>${receipt?'✓':'○'}</i><div>${D(...c.label)}
    ${receipt?'<small>'+D('Paid · ','入金済み　')+elapsed(receipt.t)+'</small>':
     c.id==='night'&&a.night==='failed'?'<small>'+D('Power interrupted · retry next night','通電が途切れました。次の夜に再挑戦できます。')+'</small>':''}
    </div><b>+${num(receipt?.cr??e.contracts[c.id]*(w.crew?.trust??1),4)} Cr</b></div>`
  }
  s+=fold(topic,topics[topic],entries)+terms
 }else if(tab==='ledger'){
  s+='<div class="highlights">'+box(D('Share made on the Moon','月で作った割合'),(share*100).toFixed(2)+'%')+
   box(D('Moon · in use','月で製造・使用中'),num(local)+' kg')+box(D('Earth · delivered','地球・搬入済み'),num(earth)+' kg')+'</div>'
  s+='<p>'+D('Lunar material in frames, equipment, mining rovers and paving ÷ (that mass + all dry imports including stock). Excludes propellant, visitors, soil and unused local feed.',
    '月で作り、セル・設備・採掘ローバー・舗装に使った材料の重さを、これと地球から運んだ荷物の重さの合計で割ります。輸入在庫を含み、推進剤・客機・砂・未使用の月の材料を除きます。')+'</p>'
  s+=assumedEnergy(w,D)+replicationStatus(w,D)+'<p>'+D('Closure is the lunar mass fraction of the parts required to replicate the factory. Doubling time tracks production capacity.',
   '閉鎖率は工場の複製に必要な部品のうち、月で作れる質量の割合です。倍加時間は生産能力が 2 倍になるまでの日数です。')+'</p>'+
   button('metals:11',D('Factory bills','工場の部品表'))
  s+=line(D('Initial budget','初期資金'),credits(e.budget))+line(D('First flight and cargo','初便・搭載品'),'−'+credits(w.plan.total))+
   line(D('Contract payments','地球からの契約金')+' × '+completed,'+'+credits(paid))+line(D('Resupply and goods','補給便・品代'),'−'+credits(a.freight))+
   line(D('Landing services','着陸・滞在・給電・通信'),'+'+credits(p.earned-p.sold*e.service.perKg-(p.steel||0)*e.service.steel))+
   line(D('Sheet sales','鋼板販売')+' · '+num(p.steel||0)+' kg','+'+credits((p.steel||0)*e.service.steel))+
   line(D('Oxygen sales','酸素販売')+' · '+num(p.sold)+' kg','+'+credits(p.sold*e.service.perKg))+
   (w.driver?.fees?line(D('Catchers and nets','捕集船・受け取りの網'),'−'+credits(w.driver.fees)):'')+
   (w.ryuguLog?.fees?line(D('Ryugu flights and direct orders','リュウグウの上段便と地球直送費'),'−'+credits(w.ryuguLog.fees)):'')+
   (p.exports?line(D('Orbital sales after freight','軌道販売・運賃控除後')+' · '+num(p.exports)+' kg',credits(p.exportNet)):'')+
   line(D('Compute','計算提供')+' · '+num(w.computeKwh)+' kWh','+'+w.computeCredits.toFixed(7)+' Cr')+
   (w.offload?.cpuCost?line(D('Earth compute and data','地球での計算・通信'),'−'+num(w.offload.cpuCost+w.offload.linkCost,7)+' Cr'):'')+
   (w.crew?.paid?line(D('Crew flights','有人便・搭載品'),'−'+credits(w.crew.paid))+line(D('Resident research','有人研究'),'+'+credits(w.crew.research))+
    line(D('Compensation','補償'),'−'+credits(w.crew.compensation||0)):'')+
   line(D('Balance','残高'),credits(w.credits),'aqua')+
   '<p class="hint">'+D('Base uptime ','基地稼働 ')+elapsed(a.online/30)+'　'+D('Reused flights saved ','再使用による節約 ')+credits(p.saved)+'</p>'
 }else if(tab==='industry'){
  const r=rates(w)
  const supply=kind=>w.equipment[kind]?D('Installed','据付済み'):D('Not installed','未搭載')
  const a=r.input||extraction(w),flow=w.tip?0:r.extractor*3.6e6/a.energy
  const material=(id,label,rate)=>'<span>'+icon('metal:'+id,label)+label+' <b>'+num(rate,3)+' kg/h</b></span>'
  const inlet=a.ice?a.melt?material('ice',D('Ice','氷'),flow):material('water',D('Water','水'),flow):
   material('tailings',D('Coarse grains','粗い粒'),flow)
  const outlet=a.melt?material('water',D('Water','水'),flow):material('oxygen',D('Oxygen','酸素'),flow*a.oxygen)+' + '+
   (a.ice?material('hydrogen',D('Hydrogen','水素'),flow*a.hydrogen):material('slag',D('Slag','スラグ'),flow*(1-a.oxygen)))
  const plant=(k,title)=>icon('cargo:'+k,title)+title
  s+=button('metals:0',D('Smelter & printer','溶融電解炉と金属3Dプリンタ'))+'<h3>'+D('Oxygen & hydrogen','酸素と水素')+'</h3>'+
   line(plant('extractor',D('Extractor','酸素抽出装置'))+' · '+supply('extractor'),num(r.extractor)+' kW')+
   '<div class="prod-stock prod-split">'+inlet+' → '+outlet+'</div>'+
   '<div class="row">'+button('iceInput:dry',D('Extract from coarse grains','粗い粒を電解'),!w.feedIce?'sel':'')+
   button('iceInput:ice',D('Melt & split','融解・水を電解'),w.feedIce?'sel':'')+button('polar',D('Mine ice','採氷'))+'</div>'+
   line(icon('metal:ice',D('Ice','氷'))+icon('metal:water',D('Water','水'))+D('Ice / water','氷 / 水'),num(w.ice,3)+' / '+num(w.water,3)+' kg')+
   line(D('Coarse grains','ふるいに残った粗い粒'),num(w.tailings)+' kg')+
   line(D('Ilmenite / O₂ yield','イルメナイト / 酸素収率'),num(w.tailingsOre)+'% / '+num(100*oxygenYield(w.tailingsOre))+'%')+
   line(plant('tank',D('Cryogenic tanks','極低温タンク'))+' · '+supply('tank'),num(w.oxygen,4)+' / '+oxygenCapacity(w)+' kg O₂')+
   line(D('Extracted / boiled off','累計抽出 / 蒸発'),num(w.oxygenMade,4)+' / '+num(w.boiled,4)+' kg')+
   line(icon('metal:hydrogen',D('Hydrogen','水素'))+D('Hydrogen · cryogenic','液体水素'),num(w.hydrogen)+' / '+TANK_H2+' kg H₂')
  const reason=w.tip?D('Offline','基地停止'):!w.equipment.rack?supply('rack'):!w.sun.vis?D('Night','夜間'):
   !r.link?D('Link unavailable','回線停止'):r.cool<1?D('Cooling limit','放熱不足'):
   !r.compute?D('Check power and schedule','電力と時間割を確認'):D('Online','提供中')
  s+='<div class="spread"><h3>'+plant('rack',D('AI compute rack','AI 計算機ラック'))+'　<em>'+reason+'</em></h3>'+
   (w.equipment.rack?button('watchRack',D('View rack','ラックを見る')):'')+'</div>'+
   line(D('Rack / door cooling capacity','ラック消費 / 扉の放熱能力'),num(r.rackDraw)+' / '+num(r.rejection)+' kW')+
   line(D('Earth link / guest use','地球回線 / 客の使用分'),num(r.link)+' / '+num(r.guestMbps)+' Mbps')+
   line(D('Billable work','販売可能な処理'),num(r.compute)+' kW · '+(r.income*3600).toFixed(7)+' Cr/h','aqua')+
   line(D('Total sold','累計販売'),num(w.computeKwh,4)+' kWh · '+w.computeCredits.toFixed(7)+' Cr')+
   '<p>'+D('Earth-supplied processors. Daylight, power, heat rejection and a clear Earth link are required. Set shifts in Power. ',
    '半導体は地球から輸送。日照・電力・放熱・地球への見通しが必要です。運転時間は「電力計画」で設定。')+
    D('Rate ','単価 ')+num(e.compute,10)+' Cr/kWh</p>'
 }else s+=servicePanel(w,ui)+fold('business',D('Contracts, production & accounts','地球の契約一覧・生産と収支'),nav)+terms
 const other='<div class="row">'+button('schedule',D('Power schedule','電力の時間割'))+
  button('earth',D('Earth desk','地球との窓口'),'',!w.free)+'</div>'
 s+=tab==='contracts'||tab==='port'?fold('other',D('Electricity and Earth','電力と地球との窓口'),other):other
 return {title:title[tab],s}
}
