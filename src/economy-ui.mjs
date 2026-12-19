import {origin,contractIncome,contracts,sifted} from './contracts.mjs'
import {levels} from './realism.mjs'
import {launchCost} from './economy.mjs'
import {flights} from './supply.mjs'
import {rates} from './power.mjs'
import {oxygenCapacity,TANK_H2,oxygenYield} from './industry.mjs'
import {servicePanel} from './services-panel.mjs'
import {replicationStatus} from './machine-ui.mjs'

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
  contracts:D('Agency contracts','宇宙機関の達成契約'),
  port:D('Landing services','着陸場の運用'),
  industry:D('Propellant & compute','推進剤と計算資源'),
  ledger:D('Base score & accounts','月産比率と収支')
 }
 const num=(x,n=2)=>x.toLocaleString('en-US',{maximumFractionDigits:n})
 const line=(text,value,cls='')=>`<div class="bookLine"><span>${text}</span><b class="${cls}">${value}</b></div>`
 const box=(label,big,sub='')=>`<div><small>${label}</small><b>${big}</b><small>${sub}</small></div>`
 const nav='<div class="financeNav">'+Object.entries({
  contracts:D('Contracts','達成契約'),port:D('Landing pad','着陸場'),industry:D('Production','酸素・計算'),ledger:D('Accounts','収支')
 }).map(([id,label])=>button(id,label,tab===id?'sel':'')).join('')+'</div>'
 if(tab==='ops')return nav
 const e=w.economy
 let s=nav+economySummary(w,D)
 if(tab==='contracts'){
  s+='<div class="highlights">'+box(D('Completed','達成数'),completed+' / '+contracts.length)+
   box(D('Paid','契約入金'),credits(paid))+box(D('Sieved','ふるい分け済み'),num(sifted(w),1)+' kg')+'</div>'
  s+='<p>'+D('One payment per result. A complete night needs continuous power. Time alone earns nothing.',
   '実績ごとに一度だけ入金。時間経過による基本収入はありません。')+'</p>'
  for(const c of contracts){
   const receipt=a.paid[c.id]
   s+=`<div class="milestone ${receipt?'done':''}"><i>${receipt?'✓':'○'}</i><div>${D(...c.label)}
    ${receipt?'<small>'+D('Paid · ','入金済み　')+elapsed(receipt.t)+'</small>':
     c.id==='night'&&a.night==='failed'?'<small>'+D('Power interrupted · retry next night','通電が途切れました。次の夜に再挑戦できます。')+'</small>':''}
    </div><b>+${num(receipt?.cr??e.contracts[c.id]*(w.crew?.trust??1),4)} Cr</b></div>`
  }
  s+='<p>'+D('Suggested route · Install a service cable and pave a pad. Sell local oxygen, then offer compute capacity.',
   'おすすめの順序　給電ケーブルを運び、着陸場を舗装して客を受け入れます。次は月産酸素の補給、最後に計算資源の販売です。')+'</p>'
 }else if(tab==='ledger'){
  s+='<div class="highlights">'+box(D('Local mass share','月産比率'),(share*100).toFixed(2)+'%')+
   box(D('Moon · in use','月産・使用中'),num(local)+' kg')+box(D('Earth · delivered','地球・搬入済み'),num(earth)+' kg')+'</div>'
  s+='<p>'+D('Lunar material in frames, equipment, collectors and paving ÷ (that mass + all dry imports including stock). Excludes propellant, visitors, soil and unused local feed.',
    'セル・設備・回収車・舗装に使っている月産材を、月産材と地球からの搬入質量の合計で割ります。輸入在庫を含み、推進剤・客機・原土・未使用の月産材を除きます。')+'</p>'
  s+=replicationStatus(w,D)+'<p>'+D('Closure is the lunar mass fraction of the parts required to replicate the factory. Doubling time tracks production capacity.',
   '閉鎖率は工場の複製に必要な部品のうち、月で作れる質量の割合です。倍加時間は生産能力が 2 倍になるまでの日数です。')+'</p>'+
   button('metals:11',D('Factory bills','工場の部品表'))
  s+=line(D('Initial budget','初期資金'),credits(e.budget))+line(D('First flight and cargo','初便・搭載品'),'−'+credits(w.plan.total))+
   line(D('Contracts','達成契約')+' × '+completed,'+'+credits(paid))+line(D('Resupply and goods','補給便・品代'),'−'+credits(a.freight))+
   line(D('Landing services','着陸・滞在・給電・通信'),'+'+credits(p.earned-p.sold*e.service.perKg-(p.steel||0)*e.service.steel))+
   line(D('Sheet sales','鋼板販売')+' · '+num(p.steel||0)+' kg','+'+credits((p.steel||0)*e.service.steel))+
   line(D('Oxygen sales','酸素販売')+' · '+num(p.sold)+' kg','+'+credits(p.sold*e.service.perKg))+
   (w.driver?.fees?line(D('Catchers and nets','捕集船・制動網'),'−'+credits(w.driver.fees)):'')+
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
  s+=button('metals:0',D('Smelter & printer','溶融電解炉と金属3Dプリンタ'))+'<h3>'+D('03　Oxygen & hydrogen','03　酸素と水素')+'</h3>'+
   line(D('Extractor','酸素抽出装置')+' · '+supply('extractor'),num(r.extractor)+' kW')+
   '<div class="row">'+button('iceInput:dry',D('Regolith','残渣を電解'),!w.feedIce?'sel':'')+
   button('iceInput:ice',D('Melt & split','融解・水を電解'),w.feedIce?'sel':'')+button('polar',D('Mine ice','採氷'))+'</div>'+
   line(D('Ice / water','氷 / 水'),num(w.ice,3)+' / '+num(w.water,3)+' kg')+
   line(D('Sieve rejects','ふるい残渣'),num(w.tailings)+' kg')+
   line(D('Ilmenite / O₂ yield','イルメナイト / 酸素収率'),num(w.tailingsOre)+'% / '+num(100*oxygenYield(w.tailingsOre))+'%')+
   line(D('Cryogenic tanks','極低温タンク')+' · '+supply('tank'),num(w.oxygen,4)+' / '+oxygenCapacity(w)+' kg O₂')+
   line(D('Extracted / boiled off','累計抽出 / 蒸発'),num(w.oxygenMade,4)+' / '+num(w.boiled,4)+' kg')+
   line(D('Hydrogen · cryogenic','液体水素'),num(w.hydrogen)+' / '+TANK_H2+' kg H₂')
  const reason=w.tip?D('Offline','基地停止'):!w.equipment.rack?supply('rack'):!w.sun.vis?D('Night','夜間'):
   !r.link?D('Link unavailable','回線停止'):r.cool<1?D('Cooling limit','放熱不足'):
   !r.compute?D('Check power and schedule','電力と時間割を確認'):D('Online','提供中')
  s+='<div class="spread"><h3>'+D('04　AI compute rack','04　AI 計算機ラック')+'　<em>'+reason+'</em></h3>'+
   (w.equipment.rack?button('watchRack',D('View rack','ラックを見る')):'')+'</div>'+
   line(D('Rack / door cooling capacity','ラック消費 / 扉の放熱能力'),num(r.rackDraw)+' / '+num(r.rejection)+' kW')+
   line(D('Earth link / guest use','地球回線 / 客の使用分'),num(r.link)+' / '+num(r.guestMbps)+' Mbps')+
   line(D('Billable work','販売可能な処理'),num(r.compute)+' kW · '+(r.income*3600).toFixed(7)+' Cr/h','aqua')+
   line(D('Total sold','累計販売'),num(w.computeKwh,4)+' kWh · '+w.computeCredits.toFixed(7)+' Cr')+
   '<p>'+D('Earth-supplied processors. Daylight, power, heat rejection and a clear Earth link are required. Set shifts in Power. ',
    '半導体は地球から輸送。日照・電力・放熱・地球への見通しが必要です。運転時間は「電力計画」で設定。')+
    D('Rate ','単価 ')+num(e.compute,10)+' Cr/kWh</p>'
 }else s+=servicePanel(w,ui)
 s+='<div class="row">'+button('schedule',D('Power schedule','電力の時間割'))+
  button('earth',D('Earth desk','地球との窓口'),'',!w.free)+'</div>'
 return {title:title[tab],s}
}
