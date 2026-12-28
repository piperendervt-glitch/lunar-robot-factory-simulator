// Desk pages of the fusion works. Three kinds of number are kept apart:
// what the world has measured, what a paper calculates, and what we assume.
import {LAB,PLANT,MILL,RECORDS,heliumYear,heliumRate,heliumFrom,bermKg,bermDepth,neutronRate,shotEnergy,assumed} from './fusion.mjs'
import {spaceDoseRate} from './reactor.mjs'
import {heavyCargo} from './town-cargo.mjs'

const number=(n,d=0)=>Number.isFinite(n)?n.toLocaleString('en-US',{maximumFractionDigits:d}):'—'
export const fusionState=t=>t.kind==='fusionPlant'?({on:['Running (hypothesis)','運転中（仮説）'],charging:['Charging its battery','起動用の電池に充電中'],heating:['Heating the plasma','プラズマを加熱中']})[t.core]||['Stopped','停止中']:t.on?['On','稼働中']:['Off','停止中']
const YEAR=365.25*86400,tag=D=>'<b class="hot">'+D('HYPOTHESIS','仮説')+'</b> '
const dose=(Sv,D)=>{const n=Sv*8766*1000;return (n>=1e6?n.toExponential(1).replace(/e\+?/,'×10^'):number(n,n<10?1:0))+D(' mSv a year',' mSv/年')}
export const fusionNotes=D=>({
 fusionLab:D('Heats hydrogen for one second and measures how hot it gets. It uses power and makes none. Within 100 m of the base.','水素を1秒だけ加熱し、どこまで熱くできるかを測ります。電気を使うだけで、発電はしません。基地から100 m以内に建てます。'),
 heliumMill:D('Heats lunar soil to 700 °C and collects its traces of helium-3, about 4 parts in a billion. Excavators bring the soil. Within 100 m of the base.','月の砂を700℃に熱し、10億分の4ほど含まれるヘリウム3を集めます。砂は大型掘削機が運びます。基地から100 m以内に建てます。'),
 fusionPlant:D('Would make 570 kW from helium-3 and deuterium, if the design of a 2023 paper worked. No device in the world has made net electricity from fusion as of December 2026.','ヘリウム3と重水素で570 kWを発電する炉です。2023年の論文の設計どおりに動いたと仮定します。2026年12月の時点で、核融合で正味の電気を作れた装置は世界に一つもありません。')
})
export const fusionIssues={
 assume:['This plant is a hypothesis. Turn the hypothesis on first.','この発電炉は仮説です。先に「仮説を使う」を選んでください。'],
 cooling:['The magnet is not cold yet.','磁石がまだ冷えていません。'],
 helium:['No fuel left.','燃料がありません。'],
 bank:['The battery does not hold one shot yet.','1回分の電気がまだたまっていません。']
}
const toggle=(w,D,btn)=>'<div class="flex wrap parkSubmit">'+(assumed(w)?btn('assumeOff',D('Stop using the hypothesis','仮説を使うのをやめる')):btn('assumeOn',D('Use the hypothesis','仮説を使う'),'hot'))+'</div>'
// Results of the world's machines and the temperature ladder, log scale.
export function worldResults(D,own){
 const rows=[...RECORDS.filter(r=>r.ion).map(r=>[r.id+(r.claim?D(' (company)','（会社の発表）'):''),r.ion,'#8fb8d8']),
  ...(own?[[D('Your best shot','この基地の最高'),own,'#ffcd73']]:[]),[D('Goal of the next device, PFRC-3','次の装置PFRC-3の目標'),10,'#6de4da'],[D('Needed by the plant','発電炉に必要'),100,'#ff907a']].sort((a,b)=>a[1]-b[1])
 const x=k=>150+Math.log10(k/.05)*70,h=rows.length*18+20
 return '<h3>'+D('How hot, on a scale of tens','温度の比較（1目盛りで10倍）')+'</h3><svg style="width:100%;max-width:620px;display:block" viewBox="0 0 420 '+h+'" role="img" aria-label="'+D('Temperatures reached and needed','届いた温度と必要な温度')+'"><g font-size="10" fill="#c9d6e2" stroke="none">'+
  [.1,1,10,100].map(k=>'<path d="M'+x(k)+' 0V'+(h-14)+'" stroke="#31404f"/><text x="'+x(k)+'" y="'+(h-3)+'" text-anchor="middle">'+k+' keV</text>').join('')+
  rows.map(([name,k,c],i)=>'<text x="144" y="'+(i*18+13)+'" text-anchor="end">'+name+'</text><rect x="150" y="'+(i*18+5)+'" width="'+Math.max(2,x(k)-150)+'" height="9" rx="2" fill="'+c+'"/>').join('')+'</g></svg><small>'+D('1 keV is 11.6 million °C.','1 keVは約1,160万℃です。')+'</small>'+
  '<details><summary>'+D('Results in the world, December 2026','世界の実績（2026年12月）')+'</summary>'+RECORDS.map(r=>'<p><b>'+D(...r.name)+'</b> · '+r.date+(r.claim?D(' · company statement',' ・ 会社の発表'):'')+'<br><small>'+D(...r.text)+' <a href="'+r.url+'" target="_blank" rel="noopener">'+D('Source','出典')+'</a></small></p>').join('')+'</details>'
}
export function fusionForecast(w,q,placed,{D},{btn,line,tile}){
 const far=placed?Math.hypot(q.at.x-12,q.at.y):NaN
 return '<p>'+tag(D)+(assumed(w)?D('In use in this world.','この世界では使っています。'):D('Off. While it is off, fusion adds no power anywhere.','切ってあります。切っている間、核融合の電力はどこにも入りません。'))+'</p>'+toggle(w,D,btn)+
  '<div class="parkMetrics">'+tile(D('Output, if it worked','動いた場合の出力'),PLANT.net+' kW')+tile(D('Mass from Earth','地球から運ぶ質量'),number(q.imported/1000)+' t')+'</div>'+
  line(D('Mass, range of the guess','質量の仮定の幅'),PLANT.kg.map(n=>number(n/1000)).join(D(' to ','〜'))+' t')+
  line(D('Fusion / waste heat','核融合の出力 / 捨てる熱'),number(PLANT.fusion)+' / '+number(PLANT.waste)+' kW')+
  line(D('Helium-3 for a year','1年分のヘリウム3'),number(heliumYear,1)+' g')+
  line(D('Power to start','起動に要る電気'),PLANT.battery+' kWh')+
  (placed?[1.5,3,4.5].map(h=>line(D('At the base under ','基地の放射線・砂 ')+h+D(' m of soil',' m'),dose(neutronRate(far,h),D))).join(''):'')+
  '<small>'+D('Power, heat and fuel follow Galea et al. 2023. The paper gives no mass. Mass, neutron share (1%) and shielding are our assumptions. Excavators pile the soil after it is built.','出力、熱、燃料はGaleaほか（2023）の値です。質量は論文に無く、中性子の割合（1%）や砂の効き目とともに、こちらの仮定です。砂は完成後に大型掘削機で盛ります。')+'</small>'
}
function lab(w,t,{D,button},{btn,line,tile,field,control}){
 const p={field:control.shotField??=1.5,heat:control.shotHeat??=300,density:control.shotDensity??=2},need=shotEnergy(p),l=t.last
 const show=r=>number(r.ion,2)+' keV · '+number(r.ion*11.6)+D(' million °C','00万℃')
 return '<div class="parkMetrics">'+tile(D('Hottest ions so far','これまでの最高温度'),t.best?number(t.best.ion,2)+' keV':'—')+tile(D('Fusion power','核融合の出力'),'0 W')+'</div>'+
  line(D('Magnet cooled','磁石の冷え具合'),number(100*t.cold)+'%')+line(D('Charge / one shot','たまった電気 / 1回分'),number(1000*t.charge)+' / '+number(1000*need)+' Wh')+
  line(D('Power now','いまの消費電力'),number(t.kw||0,1)+' kW')+line(D('Shots / energy used','実験の回数 / 使った電力量'),number(t.shots)+' / '+number(t.used)+' kWh')+
  '<div class="flex wrap parkSubmit">'+btn(t.on?'powerOff':'powerOn',t.on?D('Switch off','電源を切る'):D('Cool the magnet and charge','磁石を冷やして充電する'),t.on?'':'hot')+button('power',D('Power','電力'))+'</div>'+
  '<div class="parkFields">'+field('shotField',D('Magnetic field (T)','磁場 (T)'),p.field,...LAB.field)+field('shotHeat',D('Heating (kW)','加熱 (kW)'),p.heat,...LAB.heat)+field('shotDensity',D('Density (10²⁰ per m³)','密度 (10²⁰個/m³)'),p.density,...LAB.density)+'</div>'+
  '<div class="flex wrap parkSubmit">'+btn('shot',D('Fire one shot','1回実験する'),'hot',t.cold<1||t.charge<need-1e-9)+'</div>'+
  (l?'<h3>'+D('Last shot','前回の結果')+'</h3>'+line(D('Ion temperature','イオンの温度'),show(l))+line(D('Heat held for','熱を保てた時間'),number(1000*l.tau)+D(' ms',' ミリ秒'))+
   line(D('Pressure / what the field can hold','圧力 / 磁場が支えられる圧力'),number(100*l.beta)+'%'+(l.lost?D(' · plasma escaped',' ・ プラズマが逃げました'):''))+
   line(D('Density × temperature × time','密度×温度×時間'),number(l.triple/1e19,1)+' ×10¹⁹'):'')+
  worldResults(D,t.best?.ion)+
  '<small>'+D('How long the heat stays is the open question of this research. Here it is an assumption with a spread, so equal settings differ from shot to shot.','熱をどれだけ保てるかは、研究でもまだ分かっていません。ここでは幅のある仮定を置いたので、同じ設定でも結果は毎回変わります。')+'</small>'
}
function mill(w,t,{D,button},{btn,line,tile}){
 const day=heliumFrom(MILL.tonnes*24000),plant=(w.heavy||[]).find(p=>p.kind==='fusionPlant'&&p.ready)
 return '<div class="parkMetrics">'+tile(D('Helium-3 collected','集めたヘリウム3'),number(t.helium,3)+' g')+tile(D('Power · kW','消費電力・kW'),number(t.kw||0,1)+' / '+(MILL.oven+MILL.cold))+'</div>'+
  line(D('Soil waiting / processed','待っている砂 / 処理した砂'),number(t.soil/1000,1)+' / '+number(t.done/1000,1)+' t')+
  line(D('At full speed, a day','全速での1日分'),number(MILL.tonnes*24)+' t → '+number(day,3)+' g')+
  line(D('To fill a 100 g bottle','100 gのボンベを満たすまで'),number(Math.max(0,MILL.bottle-t.helium)/day)+D(' days',' 日'))+
  line(D('Buying 100 g from Earth','地球から100 gを買うと'),number(heavyCargo.heliumBottle[2],1)+' Cr')+
  '<div class="flex wrap parkSubmit">'+btn(t.on?'powerOff':'powerOn',t.on?D('Stop','止める'):D('Run the mill','工場を動かす'),t.on?'':'hot')+btn('pileFor:'+t.id,D('Have soil dug for it','砂を掘らせる'))+
  (plant?btn('bottle:'+t.id,D('Take a bottle to the plant','ボンベを発電炉へ運ぶ'),'',t.helium<MILL.bottle||plant.refit):'')+button('power',D('Power','電力'))+'</div>'+
  '<small>'+D('At today’s price buying from Earth is far cheaper. 4 parts in a billion is an average over the Moon. How much the polar soil holds has not been measured. The baked soil is counted as put back into the pits.','いまの値段なら、地球から買う方がずっと安く済みます。10億分の4は月全体の平均で、極の砂にどれだけあるかは測られていません。処理した砂は掘った穴へ戻したものとして、別には数えません。')+'</small>'
}
function plant(w,t,ui,{btn,line,tile}){
 const {D,button}=ui,far=Math.hypot(t.x-12,t.y),h=bermDepth(t.berm),on=t.core==='on'
 const state=!assumed(w)?D('Hypothesis off','仮説を切ってあります'):on?D('Running','運転中'):t.core==='charging'?D('Charging its battery','起動用の電池に充電中'):t.core==='heating'?D('Heating the plasma','プラズマを加熱中'):D('Stopped','停止')
 return '<p>'+tag(D)+D('No such plant exists. It runs as the 2023 paper calculates.','このような炉はまだ実在しません。2023年の論文の計算どおりに動きます。')+'</p>'+toggle(w,D,btn)+
  '<div class="parkMetrics">'+tile(D('Output to the base','基地へ送る電力'),number(on&&!w.lunarOnly&&assumed(w)?PLANT.net*PLANT.cable:0)+' kW')+tile(D('Plant','発電炉'),state)+'</div>'+
  line(D('Starting battery','起動用の電池'),number(t.charge,1)+' / '+PLANT.battery+' kWh')+
  line(D('Helium-3 / deuterium left','残りのヘリウム3 / 重水素'),number(t.helium,1)+' / '+number(t.deuterium)+' g')+
  line(D('Helium-3 lasts','ヘリウム3がもつ期間'),number(t.helium/heliumRate(PLANT.fusion)/YEAR,2)+D(' years',' 年'))+
  line(D('Soil over the core','炉を覆う砂'),number(h,2)+' m · '+number(t.berm/1000)+' / '+number(bermKg/1000)+' t')+
  line(D('Dose at the base when running','運転中に基地が受ける放射線'),dose(neutronRate(far,h),D),neutronRate(far,h)>spaceDoseRate(false)?'red':'aqua')+
  line(D('Natural radiation outdoors','もともとの屋外の放射線'),dose(spaceDoseRate(false),D))+
  line(D('Hypothetical energy delivered','送った電力量（仮説）'),number(t.made)+' kWh')+
  '<div class="flex wrap parkSubmit">'+(t.core==='cold'?btn('ignite',D('Start the plant','発電炉を起動'),'hot',!assumed(w)):btn('douse',D('Shut down','発電炉を停止')))+btn('pileFor:'+t.id,D('Cover it with soil','砂を盛らせる'))+
  btn('bottle:0',D('Load a bottle from Earth','地球から届いたボンベを入れる'),'',!w.equipment.heliumBottle||t.refit)+button('power',D('Power','電力'))+'</div>'+
  '<small>'+D('Its battery takes 25 kW from the base for about six hours. The start then uses 880 kW for ten minutes.','まず基地から25 kWで約6時間充電します。起動には880 kWを10分間使います。')+'</small>'+worldResults(D)
}
export const fusionWork=(w,t,ui,tools)=>({fusionLab:lab,heliumMill:mill,fusionPlant:plant})[t.kind](w,t,ui,tools)
export function fusionOrder(token,t,control,w){
 const [k,v]=token.split(':'),id=t?.id
 if(k==='assumeOn'||k==='assumeOff')return {work:'assume',on:k==='assumeOn'}
 if(k==='powerOn'||k==='powerOff')return {work:'power',id,on:k==='powerOn'}
 if(k==='ignite'||k==='douse')return {work:k,id}
 if(k==='shot')return {work:k,id,field:control.shotField,heat:control.shotHeat,density:control.shotDensity}
 if(k==='bottle')return {work:'refit',id:+v?w.heavy.find(p=>p.kind==='fusionPlant'&&p.ready)?.id:id,...(+v?{mill:+v}:{})}
}
// Kept beside the contracts: what part of the energy was hypothetical.
export function assumedEnergy(w,D){
 const kwh=(w.heavy||[]).reduce((s,t)=>s+(t.kind==='fusionPlant'&&t.made||0),0)
 return kwh?'<p>'+tag(D)+D('This world has used ','この世界は、仮説の核融合の電力を ')+number(kwh)+D(' kWh of hypothetical fusion power.',' kWh使っています。')+'</p>':''
}
