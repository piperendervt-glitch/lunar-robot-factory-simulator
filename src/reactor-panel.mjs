import {REACTOR,CABLE,separation,mixedWire,thickness,doseRate,survival,reactorQuote,reactorOutput} from './reactor.mjs'
import {lead,leadLabel} from './site-lead.mjs'
import {dock,armTime,driveRates} from './realism.mjs'
import {vehicle} from './rover.mjs'
import {rates} from './power.mjs'
import {powerChange} from './energy.mjs'

const fmt=(n,d=1)=>n.toLocaleString('en-US',{maximumFractionDigits:d})
const dose=n=>n<.001?fmt(1e6*n,2)+' µGy/h':n<1?fmt(1000*n,2)+' mGy/h':fmt(n,3)+' Gy/h'
const line=(title,value)=>'<div class="spread wrap"><span>'+title+'</span><b class="mono">'+value+'</b></div>'
const reading=(label,value,unit)=>'<div><small>'+label+'</small><b>'+value+'</b>'+unit+'</div>'
const message=(err,D)=>({
 down:D('Base tipped over.','基地が転倒しています。'),
 intro:D('Onboard plant, 10 kW. Transport, line losses and radiation are omitted.',
  '船内で10 kWを発電。炉の運搬・送電損失・放射線の影響は省略しています。'),
 missing:D('Order the reactor set with its 600 m cable.','補給便で核分裂電源と高圧線600 mの一式を発注してください。'),
 busy:D('A deployment task is in progress.','設置作業が進行中です。'),
 state:D('Check the installation stage.','設置状況を確認してください。'),
 power:D('The control circuit needs power.','制御回路への給電が必要です。'),
 rover:D('Park the site rover empty. Setup needs an arm and room for a 180 kg module.','工事担当の採掘ローバーを空荷で停車してください。設置には腕と 180 kg 以上積める荷台が必要です。'),
 site:D('Choose a clear site south of the bay (Y ≤ −5 m).','格納庫南側の空き地（Y ≤ −5 m）を選んでください。'),
 stock:D('Make a lunar Al line first.','月で作ったアルミ線が必要です。'),
 length:D('The reel cannot reach.','高圧線が届きません。'),
 grade:D('The footing gradient exceeds 20%.','脚まわりの勾配が20%を超えています。'),
 route:D('No path to the dock or selected site.','ホッパーまたは設置地点への経路がありません。'),
 soil:D('Sieve rejects are needed to build the shield.','遮蔽の盛り土にはふるいの粗い粒が必要です。')
})[err]||''

// The log plot compares unshielded and projected rates over three
// decades of range. Keep one physical scale across all user choices.
function profile(d,soil,D){
 const x=m=>36+118*Math.log10(Math.max(1,m))
 const y=q=>14+(1-Math.log10(q))*9
 const curve=h=>`M36 ${y(doseRate(1,h))} L390 ${y(doseRate(1000,h))}`
 return `<svg style="width:100%;max-height:110px;display:block;background:#0b131e;border-radius:6px" viewBox="0 0 420 96" role="img" aria-label="${D('Dose and distance','線量と距離')}">
 <g stroke="none" fill="#b4c9dd" font-family="monospace" font-size="10" text-anchor="middle">
 ${[1,10,100,1000].map(m=>`<path d="M${x(m)} 12V76" stroke="#2a3b4c"/><text x="${x(m)}" y="89">${m} m</text>`).join('')}
 ${[1,.01,.0001,.000001].map(n=>`<path d="M36 ${y(n)}H390" stroke="#273340"/><text x="18" y="${y(n)+3}">1e${Math.log10(n)}</text>`).join('')}
 <text x="17" y="12">Gy/h</text>
 <path stroke="#ffbb59" stroke-width="2" fill="none" d="${curve(0)}"/>
 ${soil?`<path stroke="#6de4da" stroke-width="2" fill="none" d="${curve(soil)}"/>`:''}
 <path d="M${x(d)} 10V76" stroke="#efffff" stroke-dasharray="3 3"/>
 <circle cx="${x(d)}" cy="${y(doseRate(d,soil))}" r="4" fill="#ffffff"/>
 </g></svg>`
}
function preview(w,p,{D,duration}){
 const f=w.fission,d=separation(p),soil=thickness(f?.shield||0)
 const haul=separation({x:p.x,y:p.y+1.5},dock)
 const length=f?.ready?f.length:haul+CABLE.slack
 const electrical=mixedWire(length,p.volt),rate=doseRate(d,soil)
 const solar=reactorOutput(f,w.sun,w.temp,w)
 const rover=vehicle(lead(w)),lineTime=2*haul/driveRates(w,rover).vmax
 const lower=9*lineTime+20*4*armTime(w)
 const next=f?.ready&&lead(w)&&rover.arm?Math.min(rover.cap,800-f.shield,w.tailings):0
 return '<div class="powerValues">'+reading(D('Base offset','基地距離'),fmt(d),'m')+
  reading(D('Base dose','基地線量率'),dose(rate).split(' ')[0],dose(rate).split(' ')[1])+
  reading(D('Net at 10 kW','定格時の受電'),fmt(electrical.net,3),'kW')+'</div>'+
  profile(d,soil,D)+
  '<p><small>'+D('Orange · bare　White · site','橙は遮蔽なし、白点は選択地点')+(soil?D('　Teal · with fill','、水色は盛り土後'):'')+'</small></p>'+
  '<div class="powerLines">'+
  line(D('30 days at full power · base','定格30日間の基地積算線量'),fmt(rate*720,4)+' Gy')+
  line(D('Core / rack retention over 30 days','30日間のコア・ラック性能維持率'),fmt(100*survival(rate*720),3)+' %')+
  line(D('Fill thickness','盛り土の厚さ'),fmt(soil*1000)+' mm · '+fmt(f?.shield||0)+' kg')+
  (next?line(D('With another ','追加施工 ')+fmt(next)+' kg',dose(doseRate(d,thickness(f.shield+next)))):'')+
  line(f?.ready?D('Laid length','敷設済み'):D('Cable estimate · direct','直線距離での概算'),fmt(length)+' / '+(CABLE.length+(p.extension||0))+' m')+
  line(D('DC loss · two conductors','直流送電の往復損失'),fmt(electrical.loss*1000)+' W · '+fmt(electrical.ohms,3)+' Ω')+
  (solar?line(D('Cooling / waste heat','放熱能力 / 排熱'),fmt(solar.cooling)+' / '+fmt(3*solar.kw)+' kW'):'')+
  (f?.ready?line(D('Core / rack / camera dose','コア・ラック・カメラ積算線量'),[w.coreDose,w.rackDose,w.opticsDose].map(a=>fmt(a||0,4)).join(' / ')+' Gy'):
   line(D('9 trips · ideal minimum','9往復の理論最短時間'),duration(lower)))+
  '</div>'
}
export function reactorPanel(w,ui){
 const {D,button}=ui,f=w.fission,j=f?.work
 const task=(key,caption,style='')=>button('fissionJob:'+key,caption,style)
 if(!w.equipment.reactor||!w.realism.remote)return '<p>'+message(w.equipment.reactor?'intro':'missing',D)+'</p>'
 const field=(k,v)=>`<label>${k.toUpperCase()} (m) <input name="${k}" type="number" value="${v}" style="width:6em" step="0.5" required></label>`
 const form=f?line('X '+f.x+' m　 Y '+f.y+' m　 '+f.volt+' V',button('watchReactor',D('View site','現地を見る'))):
  '<form id="fissionForm" class="spread wrap">'+field('x',REACTOR.x)+field('y',REACTOR.y)+
  '<label>DC <select name="volt">'+[500,1000,2000].map(v=>`<option ${v===CABLE.volt?'selected':''} value="${v}">${v} V</option>`).join('')+'</select></label>'+
  (w.metal.stock.cable?'<label><input type="checkbox" name="extension"> '+D('Add 100 m lunar Al','月で作ったアルミ線 100 m を延長')+'</label>':'')+'</form>'
 const stage=j?({
  dock:D('To dock / recharge','基地に戻る・充電'),load:D('Loading','積み込み'),place:D('Moving / placing','運搬・据付'),
  wings:D('Deploying radiator','放熱板を展開中'),lay:D('Unreeling cable','高圧線を敷設中'),wind:D('Recovering cable','高圧線を回収中'),
  plug:D('Connecting','接続中'),grade:D('Spreading fill','盛り土・整地中'),return:D('Returning','基地に戻っています')
 })[j.phase]:f?.ready?D('Connected','接続完了'):D('In hold','船内格納')
 const main=!f?task('deploy',D('Send ','')+leadLabel(w,D)+D('',' で設置を始める'),'hot'):
  f.ready?task(f.running?'stop':'start',f.running?D('Shut down','炉を停止'):D('Start reactor','炉を起動'),'hot')+
   (!j&&f.shield<800?task('shield',D('Add soil','遮蔽の盛り土')):''):
  !j?task('reel',D('Lay cable','高圧線を敷設'))+
   (!f.extension&&w.metal.stock.cable?task('extend',D('Lay with 100 m lunar Al','月で作った線100 mを追加して再敷設')):''):j.phase==='lay'&&lead(w).stalled?task('recall',D('Reel in','高圧線を回収')):''
 return '<h3>'+D('Full-power forecast','定格運転時の予測')+'</h3>'+form+
  '<div class="spread wrap powerTabs"><b>'+stage+' · '+(f?.running?D('Generating','発電中'):D('Offline','停止中'))+'</b>'+
  main+(lead(w)?.stalled?button('retry',D('Retry','再始動')):'')+'</div>'+
  (f?.ready?powerChange(rates(w),{...w,fission:{...f,running:!f.running}},D,
   f.running?D('After shutdown','停止後'):D('After start','起動後')):'')+
  '<p id="fissionError" role="status" class="red"></p>'+
  '<div id="fissionForecast">'+preview(w,f||REACTOR,ui)+'</div>'+
  '<hr><p>'+D('Modules','据付')+' '+(f?.modules||0)+' / 8　'+D('Radiators','放熱板')+' '+(f?.wings||0)+' / 2　'+
  D('Cable','高圧線')+' '+fmt(f?.length||0)+' m</p><small>'+
  D('The site rover carries eight 180 kg modules, opens both wings, then lays the imported 60 kg reel (two 3.57 mm conductors). Start manually. Detours, wheel slip and charging add time. Each trip carries up to one tray of sieve rejects.',
    '工事担当の採掘ローバーが 180 kg を 8 回運び、放熱板を2枚展開。地球製の60 kgリール（導体径3.57 mm・2本）を敷設後、手動で起動します。迂回・滑り・充電で時間は延びます。遮蔽に使う粗い粒は荷台に積める分ずつ運びます。')+'</small>'
}
const values=form=>({x:form.elements.x.valueAsNumber,y:form.elements.y.valueAsNumber,volt:+form.elements.volt.value,extension:form.elements.extension?.checked?100:0})
export function bindReactor(w,ui){
 const form=document.getElementById('fissionForm')
 if(!form)return
 form.onsubmit=e=>e.preventDefault()
 const update=()=>{
  const valid=form.checkValidity(),p=values(form)
  if(valid)document.getElementById('fissionForecast').innerHTML=preview(w,p,ui)
  const issue=valid?reactorQuote(w,'deploy',p):'site'
  document.getElementById('fissionError').textContent=message(issue,ui.D)
  document.querySelector('[data-key="fissionJob:deploy"]').disabled=!!issue
 }
 form.oninput=update
 update()
}
export function runReactor(w,kind,{D,reactor,save,dialog}){
 const form=document.getElementById('fissionForm')
 if(form&&!form.reportValidity())return
 const issue=reactor(w,kind,form?values(form):undefined)
 if(issue){
  const label=document.getElementById('fissionError')
  if(label)label.textContent=message(issue,D)
  return
 }
 save();dialog('')
}
