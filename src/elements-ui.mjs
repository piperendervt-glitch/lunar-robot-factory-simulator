import {controllers} from './drives.mjs'
import {elementMass,elementEarth,coreControllers,coreIds,alignment,relaySpec,magAmp,pickups} from './elements.mjs'
import {metalName} from './metallurgy.mjs'
import {rates} from './power.mjs'
import {branchAmps} from './switchboard.mjs'
import {rackIds} from './machines.mjs'
import {partIcon} from './production-items.mjs'

const n=(v,d=2)=>Number.isFinite(v)?Number(v.toFixed(d)):'—'
const metric=(name,value)=>'<span><small>'+name+'</small><b>'+value+'</b></span>'
const facts=(D,established,test,unknown)=>'<div class="claims">'+
 '<div><b>'+D('Proven on Earth','実績あり（地上で実用）')+'</b>'+established+'</div>'+
 '<div><b>'+D('Try it yourself','自分で確かめられる')+'</b>'+test+'</div>'+
 '<div><b>'+D('Hypothesis','仮説（未実証）')+'</b>'+unknown+'</div></div>'
export const elementTab=id=>typeof id!=='string'?0:Object.hasOwn(pickups,id)||['relayFe','relayEarth'].includes(id)?12:
 id.startsWith('rackCore')?13:['rotary','inverter'].includes(id)?14:0

export function elementDetail(id,D,w){
 const r=relaySpec(id),p=pickups[id],key=Object.keys(coreIds).find(k=>coreIds[k]===id)
 const c=coreControllers[key]
 return '<div class="driveStats">'+metric(D('Assembly','完成質量'),n(elementMass[id],3)+' kg')+
 metric(D('Imported','輸入分'),n(elementEarth[id],3)+' kg')+
 (p?metric(D('Receiver','励磁・位相判別・増幅'),n(p.input)+' W')+metric(D('Hot cathodes','加熱陰極'),p.units):
 c?metric(D('Read / drive','駆動・読出し'),c.tube?D('384 triodes','384 管'):D('Common chip','共通基板'))+
 metric(D('Memory','記憶'),c.local?D('Tested Fe–Si · 24 g','試験済 Fe–Si 24 g'):D('Ferrite · 15 g','フェライト 15 g')):
 id.startsWith('relay')?metric(D('Pulse / response','パルス / 応答'),n(r.joules*1000,3)+' mJ / '+n(r.response*1000,2)+' ms')+metric(D('Limit','接点寿命'),r.life)+metric(D('Stick per stroke','固着確率 / 回'),n(100*r.sticking,5)+'%'):
 metric(D('AC stage','交流段'),id==='rotary'?D('2 SR machines','SR 機 2 台'):'8 kW')+
 metric(D('Max output','最大出力'),n(magAmp(8000,{source:id,pair:w?.metal?.regulator?.part===id?w.metal.regulator.pair:w?.metal?.rotaryPairs?.[0]}).limit,1)+' W'))+'</div>'
}

export function latchPanel(r,{D,button,ja},path='switch:relay:'){
 if(!r)return ''
 const dock=path.startsWith('switch'),spec=relaySpec(r.part),ready=!r.failure
 const cmd=(op,en,ja,on)=>button(path+op,D(en,ja),on?'sel':'',!ready)
 return '<div class="latch"><div class="spread wrap"><b>'+partIcon(r.part,metalName(r.part,ja))+D('Contact','接点')+'　'+
 (r.closed?D('CLOSED · live','閉・給電可'):D('OPEN · isolated','開・切離し'))+'</b><strong>'+
 (r.failure?(r.failure==='stuck'?D('Stuck','固着'):D('Worn','寿命到達')):r.pending?D('Pulse pending','パルス待ち'):D('Latched','無通電保持'))+'</strong></div>'+
 '<div class="driveStats">'+metric(D('Switches','切替回数'),r.count+' / '+spec.life)+
 metric(D('Coil energy','コイル積算'),n(r.J*1000,2)+' mJ')+
 metric(D('Sticking','固着確率 / 回'),n(100*spec.sticking,5)+'%')+'</div>'+
 '<div class="prod-tools"><div>'+cmd('set','Turn on','電源を入れる')+cmd('reset','Turn off','電源を切る')+
 cmd(r.cycle?'hold':'cycle',r.cycle?'End cycling':'Cycle · 30/s',r.cycle?'連続切替を終了':'連続切替 30 回/秒',r.cycle)+'</div>'+
 (dock?cmd(r.armed?'disarm':'arm',r.armed?'Disarm >4 kW':'Arm >4 kW',r.armed?'過電力接点を外す':'4 kW 超で非常停止',r.armed):'')+'</div>'+
 (dock?'<small>'+D('Open the contact before replacing a working relay. Tripping requires a powered coil circuit.','正常な継電器を交換する前に切離しが必要です。非常停止にはコイル回路への給電が必要です。')+'</small>':'<small>'+D('Pulse on the next powered work tick.','次の作業指令で通電したときに切り替えます。')+'</small>')+'</div>'
}

const notebook=({D,button},page,title)=>button('notebook:'+page,D('Try on Earth','地上で確かめる')+'　'+title+' ›','sel')
function sense(w,ui){
 const {D}=ui,m=w.metal,r=m.interlock,t=m.pickupTest||m.elementTest
 return '<section class="elementPanel" id="lvdt"><div class="spread wrap"><h3>'+D('Linear and rotary sensing','差動変圧器と回転角検出')+'</h3>'+notebook(ui,'lvdt','LVDT')+'</div>'+
 '<div class="driveStats">'+metric(D('Primary','励磁・一次 400 巻'),'400 Hz · 5 V')+metric(D('Opposed secondaries','逆直列・二次 200 巻 × 2'),'±5 mm · 0.05 V/mm')+
 metric(D('4 mm test','4 mm 実機試験'),t?.rotary?n(t.volts*1000,2)+' mV':D('Pending','試験待ち'))+
 metric(D('Angle at 45°','45° の読取り'),t?.rotary?n(t.rotary.radians*180/Math.PI)+'°':'—')+'</div>'+
 '<small>'+D('Choose the excitation, phase detector and gain when building the sensor. Magnetic gain uses a chip for excitation and phase. Direct servo uses signed voltage.','励磁・位相判別・増幅を一組で製造。磁気増幅版は励磁と位相判別に共通基板を使用。直接制御は符号付きの電圧をそのまま使います。')+'</small>'+
 facts(D,D('LVDT and resolver','差動変圧器・レゾルバ'),D('Slope and null','感度・零点'),D('Lunar iron drift','月で作った鉄の温度ドリフト'))+
 '<div id="relayStop" class="spread wrap"><h3>'+D('Independent furnace trip','保持型継電器による非常停止')+'</h3>'+notebook(ui,'relay',D('Relay','継電器'))+'</div>'+
 '<small>'+D('Wire a relay, close the feed and arm the overload contact. Start sintering a frame. Above 4 kW the local circuit resets the relay even with no computer or link.','接点材を選んで製造・接続し、「電源を入れる」と「4 kW 超で非常停止」を指示。セルの焼結を開始してください。4 kW 超で現地配線が復帰コイルを駆動。通信・計算機が停止しても機能します。')+'</small>'+
 latchPanel(r,ui)+(m.tripped?'<p class="tripLog">'+D('Interrupted','非常停止を記録')+'　'+n(m.tripped.kw)+' kW → 0 kW　T + '+n(m.tripped.t)+' s</p>':'')+
 facts(D,D('Bistable contacts','無通電で状態を保持'),D('Set / reset voltage','動作・復帰・切替時間'),D('Adhesion in vacuum','真空での固着率・寿命'))+'</section>'
}

function compare(w,ui){
 const {D,button}=ui,m=w.metal
 const rows=Object.entries({...controllers,...coreControllers}).map(([key,c])=>{
  const measured=c.local&&(m.coreRacks?.[key]?.[0]||m.steelTest)
  const a=alignment(key,{core:measured||undefined})
  const valid=!c.local||measured&&measured.grade!=='fail'
  const values=[({standard:D('Standard · 475','標準 475'),B:'B · 475',C:'C · 475',chip:D('Chip','地球基板'),
   core:D('Ferrite + chip','フェライト＋基板'),coreTube:D('Ferrite + tubes','フェライト＋管'),
   coreFe:'Fe–Si＋'+D('chip','基板'),coreFeTube:'Fe–Si＋'+D('tubes','管')})[key],
   valid?n(a.watts,3):'—',n(c.kg,3),valid?n(1000/a.hz,4):'—',n(c.hours),n(100*(1-(key==='chip'?c.kg:c.fittedKg)/c.kg),3),
   valid?n(a.turns,4):measured?D('Fail','不可'):D('Test first','未測定')]
  if(key==='direct')return ''
  values[0]=partIcon(coreIds[key]||rackIds[key]||key,values[0])+values[0]
  return '<tr>'+values.map(v=>'<td>'+v+'</td>').join('')+'</tr>'
 }).join('')
 return '<section class="elementPanel" id="coreCompare"><div class="spread wrap"><h3>'+D('Alignment · 120 s','位置合わせ試験・120 秒')+'</h3>'+notebook(ui,'core',D('Core','磁気コア'))+'</div>'+
 '<p>'+D('Check −4…+3 → retain 3 bits → shift one wire → latch 4 bits. Invalid inputs retain the previous output.','−4〜＋3 の範囲検査 → 3 ビットを磁気記憶 → 配線で 1 ビット左へ → 出力保持。範囲外では前の出力を維持。')+'</p>'+
 '<div class="elementTable"><table><thead><tr>'+[D('Controller','制御器'),'W','kg',D('Period ms','周期 ms'),D('Life h','交換 h'),D('Local %','月で作った割合 %'),D('Turns','回転')].map(v=>'<th>'+v+'</th>').join('')+'</tr></thead><tbody>'+rows+'</tbody></table></div>'+
 '<small>'+D('Rated prediction at error +2. Excludes motor, external sensor, commutator and preheat. Keep one test motor in stock.','誤差＋2 の定格予測。架単体で比較し予熱・試験モーター・外付けセンサー・転流器は別計上。試験用モーター 1 基を在庫に残してください。')+'</small>'+
 (m.coreAligned?'<p class="tripLog">'+D('Motor alignment passed','モーターの位置合わせに合格')+'　010 → 0100　60 '+D('turns','回転')+'</p>':'')+
 facts(D,D('Ferrite memory','フェライト記憶'),D('Reversal pulse integral','反転電圧の積分'),D('Lunar Fe–Si memory','月で作った Fe–Si の記憶保持'))+
 button('metals:8',D('Core fabrication and test','鉄心の製造と材料試験'))+'</section>'
}
function amplify(w,ui){
 const {D,button,ja}=ui,m=w.metal,a=m.regulator
 const live=a&&rates(w).regulated
 const menu=(k,v,label)=>button('switch:'+k+':'+v,label,a?.[k]===v?'sel':'',!a)
 const reading=k=>live?n(live[k]*live.fraction*1000)+' W':'—'
 return '<section class="elementPanel" id="regulation"><div class="spread wrap"><h3>'+D('Saturable reactor','磁気増幅器・可飽和リアクトル')+'</h3>'+notebook(ui,'amp',D('Power','電力'))+'</div>'+
 '<small>'+D('Connect a converter. Choose one branch at the dock. The rotary set only drives a fraction of a furnace.','直流母線に交流変換器を取り付け、ドックで制御する負荷を一つ選択します。回転変流機は炉の定格をまかなえません。')+'</small>'+
 '<div class="prod-tools"><b>'+(a?partIcon(a.part,metalName(a.part,ja))+metalName(a.part,ja):D('No converter mounted','変換器は未接続'))+'</b><div>'+
 menu('target','off',D('Bypass','バイパス'))+menu('target','furnace',D('Furnace','焼結炉'))+menu('target','charge',D('First plugged pack','充電中の先頭車'))+menu('target','motor',D('Motor spin test','モーター試運転'))+'</div></div>'+
 '<div class="prod-tools"><b>'+D('Control current','制御電流')+'</b><div>'+[0,.025,.05,.08,.1].map(i=>menu('current',i,n(i*1000)+' mA')).join('')+'</div></div>'+
 '<div class="driveStats">'+metric(D('Bus input','母線入力'),reading('kw'))+metric(D('To load','負荷出力'),reading('out'))+metric(D('Heat rate','発熱'),reading('loss'))+
 (live&&branchAmps(live)!=null?metric(live.target==='motor'?D('Phase RMS','相電流 実効値'):D('Charge mean · 48 V','充電平均・48 V'),n(branchAmps(live))+' A'):'')+
 metric(D('Heat to date','累積損失'),n((m.converter?.heat||0)/3600,3)+' Wh')+'</div>'+
 '<small>'+D('Logic would need about 0.43 W per gate. Only the power stage is regulated.','論理に使うと 1 ゲート約 0.43 W の試算。電力段でのみ使用します。')+'</small>'+
 facts(D,D('AC power control','交流電力の制御'),D('Transfer curve','制御電流と出力'),D('Lunar loss curve','月で作った鉄心での損失'))+'</section>'
}
export const elementPanel=(w,ui)=>[sense,compare,amplify][ui.metalTab-12](w,ui)
