import {nextRig,rigNames} from './erection.mjs'
import {builderLabel} from './builder-berths.mjs'
import {leadLabel} from './site-lead.mjs'
import {routeBill} from './production-items.mjs'
import {townIcon,escapeHTML} from './icons.mjs'
import {blueprints,buildingKinds,materials} from './architecture.mjs'
import {townQuote,townStock,habKinds} from './town.mjs'
import {fold} from './panel.mjs'
import {blockedWork} from './route-report.mjs'
import {habitatPreview,habitatHTML} from './habitat-ui.mjs'
import {roomTitle} from './base-ui.mjs'
import {itemName} from './manifest.mjs'
import {metalName} from './metallurgy.mjs'
import {townCargo} from './town-cargo.mjs'
import {countChips,advanced,electronicKeys,shelfLife,shelfRate} from './chip-store.mjs'
import {shelter} from './building-space.mjs'
import {dock} from './realism.mjs'
import {MOON} from './physics.mjs'
import {comparison,siteMeter} from './deep-ui.mjs'
const shells={pod:'earthPod',tunnel:'earthTunnel',lock:'earthLock'}
const types={...blueprints,...buildingKinds}
const title=(k,D)=>k==='rig'?D('Construction machinery','建設機械'):types[k]?D(types[k].en,types[k].ja):shells[k]?itemName(shells[k],D(false,true)):
 k==='yard'?D('Separate frame','離れたフレーム'):k==='iron'?D('Lunar shell','月で作った殻'):k==='probe'?D('Pilot bore','試掘'):k==='blueprint'?D('Blueprint','青写真'):k==='resupplyPatch'?D('Patch','補修材'):D('Electronics','電子部品')
export const townToken=(key,D)=>title(key,D)
export const townDraft=(kind,x=6,y=-9)=>({kind,x,y,level:0,nx:1,ny:1,rot:0,material:'ceramic',
 shell:'cloth',method:'',depth:2,mm:1.5,use:'home',outlet:0,support:false,insulated:false,
 sand:kind==='store'?.08:kind==='shield'?.125:0,mode:'air',window:false,patch:false,extended:false,chain:false,index:0,
 ...(kind==='yard'?{nx:2,ny:2,h:1}:{})})
export const yardCard=(D,card)=>card('town:yard',title('yard',D),
 D('Start frames away from the lander · foundation or bare ground','着陸船から離れた場所に始める・基礎か地面の上'))
export function townCards(w,section,{D},card){
 if(section==='living'){
  for(const k of habKinds){
   const [kg,m3]=townCargo[shells[k]]
   card('town:'+k,title(k,D),kg+' kg · '+m3+' m³ + '+D('rigid ring','連結枠'))
  }
  card('town:iron',D('Lunar shell & underground','月で作った殻・地下室'),D('Beam weld · trench · adit','電子ビーム溶接・埋め戻し・横穴'))
  card('town:probe',D('Pilot bore','試掘'),D('Measure rock strength','地山の強さを測定'))
  card('town:shield',title('shield',D),D('Posts + roof + regolith','支柱・屋根・遮蔽砂'))
  card('rooms:0',D('Habitat control','居住区の管理'),D('Inflation, hatches, leak tests & readiness','展開・ハッチ・気密試験・点検表'))
  card('supply',D('Resupply','補給便'),D('Import shells, fittings, N₂ and water','殻・枠・窓・窒素・水を輸入'))
  return
 }
 const step=nextRig(w.workshop)
 card('town:rig',title('rig',D),step?D('Next · ','次の工程 ・ ')+D(...rigNames[step]):D('Gantry and mill ready','門型クレーン・長尺材加工機が稼働可能'))
 yardCard(D,card)
 for(const k of Object.keys(types))card('town:'+k,title(k,D),blueprints[k]?
  D('Example · ','手本 ・ ')+blueprints[k].pieces.length+D(' pieces',' 部材'):k==='crane'?D('4 m reach','作業半径 4 m'):D('2 m bay','2 m 区画'))
 for(const [i,t] of w.blueprints.entries())card('town:blueprint:'+i,D('Blueprint ','青写真 ')+escapeHTML(t.name),t.pieces.length+D(' pieces',' 部材'))
 card('category:structure',D('Rail grid · 1 m','レール規格 ・ 1 m'),D('Frame, eight profiles, joints & ties','フレーム・8形状・継手・タイロッド'))
 card('ops',D('Electronics store','チップの備蓄'),D('Deliver to a finished store','完成した倉庫へ搬入'))
}
const num=(v,n=1)=>Number(v||0).toFixed(n)
const pair=(k,v)=>'<div class="spread"><small>'+k+'</small><b class="mono">'+v+'</b></div>'
const row=s=>'<div class="flex wrap">'+s+'</div>'
const choices=(name,label,list,value)=>'<label>'+label+' <select name="'+name+'">'+list.map(([v,t])=>
 '<option value="'+v+'" '+(value===v?'selected':'')+'>'+t+'</option>').join('')+'</select></label>'
const check=(name,label,p)=>'<label><input type="checkbox" name="'+name+'" '+(p[name]?'checked':'')+'>'+label+'</label>'
const field=(p,name,label,min,max)=>'<label>'+label+' <input name="'+name+'" type="number" value="'+p[name]+'" min="'+min+'" max="'+max+'"></label>'
const errors={
 mill:['Install the long feed bed before building the climbing crane.','自立式クレーンの組立には長尺材加工機が必要です。'],
 jib:['Clear the 4 m jib corridor or rotate the crane.','ジブを組む方向に4 mの空間が必要です。向きか設置位置を変えてください。'],
 serviceBay:['Complete a service hangar before installing the feed bed.','長尺材加工機の設置には、先に格納庫を完成させてください。'],
 overload:['Reduce the load.','荷重が許容値を超えています。'],
 rig:['Build and proof-test a gantry at the workbench.','作業台で門型クレーンを組み、荷重試験を終えてください。'],
 ebm:['Fit an idle beam printer','電子ビーム造形機の空きが必要'],lining:['Select iron or glass lining','地下には鉄かガラス質の内張りが必要'],
 slope:['Use an uphill face with ≥3% grade','3%以上の斜面で上り側へ施工'],vent:['Depressurise the heading below 1 kPa','切羽に接する室を1 kPa以下に減圧'],
 portal:['Start at a sloping lock, extend uphill','横穴は斜面のエアロックから上り側へ'],outlet:['Provide a hopper within 4 m','4 m以内の輸送線ホッパーが必要'],
 site:['Occupied site','敷地に干渉'],range:['Outside limits','範囲外'],length:['Extend the umbilical','延長配管が必要'],grade:['Too steep','高低差超過'],
 taken:['Bay occupied','既設部材と干渉'],builder:['Free a builder','結合ロボットが必要'],rover:['Free and charge the site rover','工事担当の採掘ローバーの待機・充電が必要'],
 lock:['Base offline','基地が停止しています'],missing:['No matching bay','対象区画なし'],stock:['Missing stock','資材不足'],
 furnace:['Furnace required','焼結炉が必要'],busy:['Shared tools busy','共用機器が稼働中'],route:['No access','現場の進入路なし'],
 ship:['Too close to the lander','着陸船に近すぎます'],pad:['Keep the landing area clear','着陸の場所を空けてください'],high:['Too high for the arm on the rover','ローバーに乗ったロボットのアームが届きません'],
 down:['Base tipped','基地が転倒しています'],
 invalid:['Check material and dimensions','材料と寸法を確認'],crane:['Crane required within 4 m','4 m 以内にクレーンが必要'],space:['Interference','設備と干渉']}
const failureModes={
 foundation:['Missing foundation','基礎なし'],support:['Missing bearing','支持不足'],buckling:['Buckling','柱の座屈'],
 tilt:['Tilt','転倒'],settlement:['Settlement','沈下'],joint:['Joint','継手'],
 tension:['Tension','引張'],compression:['Compression','圧縮'],bending:['Bending','曲げ'],shear:['Shear','せん断']}
const phases={chargeSite:'部材を固定して帰還・充電',resumeSite:'充電後に現場へ',form:'長尺材の接合・検査',pickupRig:'クレーンを積込',setRig:'クレーンを設置',storeRig:'クレーンを返却',print:'焼結',dock:'基地へ',load:'積込',unload:'現場へ・荷下ろし',assemble:'組立',return:'帰還',weld:'電子ビーム溶接',excavate:'掘削',sample:'試掘',fillSkip:'ずり積込',muck:'ずり搬出',resumeDig:'切羽へ',backfill:'埋め戻し',handover:'引渡し'}
function shellOptions(w,p,D){
 const line=w.lines.filter(l=>l.ready&&l.hopper&&l.carts.length&&!l.freight)
 return choices('shell',D('Hull','殻'),[['cloth',D('Earth kit','地球製')],['iron',D('EB welded Fe','月で作った鉄・EB溶接')],['glass',D('Vitrified','焼結・ガラス内張り')]],p.shell)+
  choices('method',D('Site','工法'),[['',D('Surface','地表')],['cut',D('Cut and cover','埋め戻し')],['adit',D('Adit','横穴')]],p.method)+
  (p.shell==='iron'?choices('mm',D('Plate','板厚'),[1,1.5,2].map(x=>[x,x+' mm']),p.mm)+check('insulated',D('Insulate','断熱材'),p):'')+
  (p.kind==='pod'&&p.shell!=='cloth'?choices('use',D('Use','用途'),[['home',D('Quarters','居住')],['refuge',D('Refuge','退避室')],['store',D('Vault','地下備蓄庫')],['shop',D('Seal press','封止材加工')]],p.use):'')+
  (p.method?choices('depth',D('Initial cover','起点の土被り'),[.5,1,2,...(p.method==='adit'?[3,4,5]:[])].map(z=>[z,z+' m']),p.depth)+
   (p.method==='adit'?check('support',D('Shoring','支保工'),p):'')+
   choices('outlet',D('Spoil','ずり'),[[0,leadLabel(w,D)],...line.map(l=>[l.id,'#'+l.id])],p.outlet):'')
}
// A foundation is level and hard. Bare ground gives way until enough feet
// bear, and the player decides whether that lean is acceptable.
function yardEditor(w,p,ui){
 const {D,button,duration}=ui
 const q=townQuote(w,p),deg=x=>num(x*180/Math.PI,2)+'°'
 let html='<small>'+D('Click the ground for the first corner. The crew sets one frame at a time.','地面をクリックして最初の角を決めます。フレームは1つずつ運んで組みます。')+'</small>'+
  '<div class="routeOpts townFields">'+field(p,'x','X',-17678,17678)+field(p,'y','Y',-17678,17678)+
  field(p,'nx',D('Frames X','東西の数'),1,6)+field(p,'ny',D('Frames Y','南北の数'),1,6)+
  '<label>'+D('Height','高さ')+' <input name="h" type="number" value="'+p.h+'" min="0.3" max="1.5" step="0.1"> m</label></div>'
 if(!q.incomplete&&q.bays){
  html+=pair(D('Crew','担当'),leadLabel(w,D)+D(' + builder ',' ＋ 結合ロボット ')+(q.who==null?'—':builderLabel(q.who)))+
   pair(D('Mass / runs','質量・往復'),num(q.kg)+' kg · '+q.trips+D(' trips',' 往復'))+
   pair(D('Nominal time','工期の目安'),duration(q.eta||0))+routeBill(w,q,townStock,n=>num(n,Number.isInteger(n)?0:2),ui)+
   pair(D('Widest gap under a foot','足の下の最大の隙間'),num(q.gap*1000,0)+' mm')+
   pair(D('Lean when it rests','置いたあとの傾き'),deg(q.tilt))+pair(D('Peak load','最大負荷率'),num(100*q.load,0)+'%')
  const bad=q.warnings.map(k=>({tip:D('Tipping over is predicted.','倒れる予測です。'),load:D('A part is predicted to break.','部材が壊れる予測です。')})[k]).filter(Boolean)
  if(bad.length)html+='<div class="caution">'+bad.join(' ')+'</div>'
  if(q.gap>.01)html+='<small>'+D('To stand level, grade the ground and lay a foundation first.','水平に置くには、先に地面をならして基礎を敷きます。')+'</small>'
 }
 if(q.err)html+='<small class="red">'+(errors[q.err]?D(...errors[q.err]):q.err)+'</small>'
 html+=row(button('townLay',D('Build','施工を指示'),'hot',!!q.err)+button('town:base',D('Lay a foundation','基礎を敷く'))+button('category:structure',D('Catalog','建設一覧')))+
  '<small>'+D('Once the first frame stands, add frames, solar panels, batteries and heat blocks in Build. Join it to the base with a power link to share electricity.',
   '最初のフレームが立てば、「建設」から隣のフレーム、太陽電池、蓄電池、蓄熱ブロックを足せます。基地と電気をやり取りするには連系線でつなぎます。')+'</small>'
 return {html,q}
}
// Parts of a yard under way. The order names the part, not a building.
const siteTitle=(j,D)=>j.plan.shell?D('Rigid vessel','剛体与圧区画'):j.plan.kind==='yardPart'?D('Part for a separate frame','離れたフレームの部材'):
 j.plan.kind==='yardStrip'?D('Taking a part off','離れたフレームの取り外し'):title(j.plan.kind,D)
export function townEditor(w,p,ui){
 const {D,ja,button,duration}=ui,k=p.kind,hab=habKinds.includes(k),blue=k==='blueprint'
 const head=t=>'<div class="spread"><h2>'+(k==='rooms'||k==='retrieve'||k==='stow'||k==='resupplyPatch'||k==='deliverSeals'?'':townIcon(w,p,t))+t+'</h2>'+button('m:base',D('Close','閉じる'))+'</div>'
 const rooms=row(button('rooms:0',D('Checklist','点検表'),p.room===0?'sel':'')+w.habitats.map(h=>
  button('rooms:'+h.id,townIcon(w,h,title(h.kind,D))+(h.home?(w.heavy?.some(t=>t.id===h.home&&t.kind!=='home')?D('Tower ','管制塔 '):D('Home ','家 '))+'#'+h.home+' · '+roomTitle(h,D):title(h.kind,D)+' #'+h.id),h.id===p.room?'sel':'',false,title(h.kind,D)+' · '+h.x+', '+h.y+' m')).join(''))
 if(k==='rooms'){
  const h=w.habitats.find(t=>t.id===p.room)
  const actions=button('category:living',D('Build','建設一覧'))+(h?(h.home?button('heavyView:'+h.home,D('View','位置を見る')):button('walk:'+h.id,D('Walk in','内部見学'),'',h.inflate<1))+
   (h.method&&h.kind==='lock'?button('walk:'+h.id+':surface',D('Enter from surface','地上口から見学'))+
    '<small>'+D('Walk toward the outer hatch to climb, or reverse to descend.','外扉へ進むと梯子を上ります。逆方向で下ります。')+'</small>':
   button('town:shield',D('Add cover','覆いを施工'),'',!!h.home||!!shelter(w,h))):'')
  return {html:head(D('Habitat','居住区'))+habitatHTML(w,p.room,ja)+
   (h?fold('visit',D('Construction and visits','建設と内部見学'),row(actions)):row(actions))+
   (w.habitats.length?fold('rooms',D('Select room or checklist','部屋や点検表を選ぶ'),rooms):'')}
 }
 const j=w.lineWork?.town?w.lineWork:null
 const crew=()=>j?pair(D('Site','施工中'),siteTitle(j,D)+' · '+j.trip+' / '+j.trips)+pair(D('Phase','工程'),D(j.phase,phases[j.phase]||j.phase)+' · '+num(j.installed)+' / '+num(j.kg)+' kg')+
  (j.bays?.[0]?.progressive?pair(D('Parts set','取付済み'),(j.bays[0].partsDone||0)+' / '+j.bays[0].count):'')+
  (j.lift&&j.phase==='assemble'?pair(D('Lift','上昇量'),num(j.lift.height,2)+' m '+(j.lift.locked?D('Latched','保持爪で固定中'):'')):'')+
  blockedWork(w,D,button):''
 if(k==='rig'){
  const s=w.workshop,step=nextRig(s),count=s?.log.length||0
  let html=head(title(k,D))+pair(D('Steps complete','完了した工程'),count+' / 9')
  html+=s?pair(D('Workbench','作業台'),'X '+s.x+' · Y '+s.y+' m')+
   pair(D('Mast height','支柱の高さ'),s.mast+' / 3 m')+
   pair(D('Local / total','月産分・総質量'),s.local+' / '+s.kg+' kg'):
   '<small>'+D('Pick a level 2 m site with a clear approach.','資材を運び込める平らな2 m角の地面を選んでください。')+'</small>'+
   '<div class="routeOpts townFields">'+field(p,'x','X',-17678,17678)+field(p,'y','Y',-17678,17678)+'</div>'
  if(s?.proof)html+=pair(D('Working load','試験済みの定格荷重'),s.rating+' kg')+
   pair(D('Test load / deflection','試験荷重・たわみ'),num(s.test.force,2)+' N · '+num(s.test.deflection*1000,2)+' mm')
  if(!step)return {html:html+pair(D('2 m beams joined','接合した2 m梁'),s.spans||0)+
   row(button('town:hangar',D('Build a hangar','格納庫を建てる'))+button('town:store',D('Build a store','倉庫を建てる')))+crew()}
  const q=townQuote(w,p)
  html+='<h3>'+(count+1)+' / 9　'+D(...rigNames[step])+'</h3>'+
   '<small>'+D('Jig → rail → winch → three 1 m lifts → crosshead → proof test → hangar → long bed',
    '治具 → レール → 巻上機 → 支柱を1 mずつ3段 → 横桁 → 荷重試験 → 格納庫 → 長尺材加工機')+'</small>'
  if(q.bays)html+=pair(D('Mass / trips','質量・往復'),num(q.kg)+' kg · '+q.trips+D(' trips',' 往復'))+
   pair(D('Nominal time','工期の目安'),duration(q.eta))+
   routeBill(w,q,townStock,n=>num(n,Number.isInteger(n)?0:2),ui)
  if(q.bearing)html+=pair(D('Pad settlement under 308 kg','敷板の予測沈下量（308 kg）'),num(q.bearing.sink*1000,2)+' / 60 mm')
  if(step==='bench')html+='<small>'+D('Four 8 kg pads and four 6 kg deck modules.','敷板 8 kg × 4枚と作業床 6 kg × 4枚を組み立てます。')+'</small>'
  if(step==='proof')html+='<small>'+D('Raise 30 kg, hold it at 1.25 m and lower it before use.','30 kgの試験荷を1.25 mまで上げ、保持と降下を確認します。')+'</small>'
  if(q.err)html+='<small class="red">'+(errors[q.err]?D(...errors[q.err]):q.err)+'</small>'
  html+=row(button('townLay',step==='proof'?D('Test','試験する'):D('Build this step','この工程を進める'),'hot',!!q.err)+
   (q.missing?.includes('beam')?button('metals:0',D('Make beams','梁を製造する')):'')+
   (q.missing?.includes('jackKit')?button('supply',D('Order winch kit','昇降ねじセットを補給')):'')+
   (s?.proof?button('town:hangar',D('Build a hangar','格納庫を建てる')):'')+button('category:architecture',D('Catalog','建設一覧')))
  return {html:html+crew(),preview:q}
 }
 if(k==='yard'){
  const {html,q}=yardEditor(w,p,ui)
  return {html:head(title(k,D))+html+crew(),preview:q}
 }
 const q=townQuote(w,p)
 const material=choices('material',D('Material','材料'),Object.entries(materials).map(([k,m])=>[k,D(m.en,m.ja)]),p.material)
 const options=hab?choices('mode',D('Pressure','内圧'),[['air','101.3 kPa'],['mix','70 kPa'],['oxygen','34.45 kPa · O₂']],p.mode)+
  check('patch',D('Patch','補修材'),p)+check('window',D('Window','窓'),p)+check('extended',D('95 m service','配管延長'),p)+shellOptions(w,p,D):k==='probe'?'':
  (blue||k==='crane'?'':material)+field(p,'level',D('Level','階層'),0,3)+field(p,'nx','× X',1,1000)+field(p,'ny','× Y',1,1000)+
  (['store','roof','hangar','shield'].includes(k)?'<label>'+D('Sand','砂厚')+' <input type="number" name="sand" value="'+num(p.sand*100,1)+'" min="0" max="300" step=".5"> cm</label>':'')
 let html=head((hab&&p.shell!=='cloth'?D('Rigid pressure vessel','剛体与圧区画'):title(k,D))+(blue?' #'+(p.index+1):''))+
  '<small>'+D('Click ground · 1 m snap / 2 m bay / 3 m rise','地面で中心を選択 ・ 1 m 吸着 / 2 m 角 / 階高 3 m')+'</small>'+
  '<div class="routeOpts townFields">'+field(p,'x','X',-17678,17678)+field(p,'y','Y',-17678,17678)+button('townTurn','↻ '+p.rot*90+'°')+
  options+check('chain',D('Repeat','連続'),p)+'</div>'
 if(q.incomplete)html+='<small>'+D('Select a valid area for a full estimate.','範囲内の干渉・寸法を解消すると全体の見積もりを表示します。')+'</small>'
 else if(q.parts){
  html+=pair(D('Crew','担当'),leadLabel(w,D)+D(' + builder ',' ＋ 結合ロボット ')+(q.who==null?'—':builderLabel(q.who))+(q.crane?' + '+title('crane',D):''))+
   pair(D('Mass / runs','質量・往復'),num(q.kg)+' kg · '+q.trips+D(' trips',' 往復'))+
   pair(D('Nominal time','工期の目安'),duration(q.eta||0))+
   routeBill(w,q,townStock,n=>num(n,Number.isInteger(n)?0:2),ui)
 }
 if(!hab&&!q.incomplete&&q.pieces?.length)html+=pair(D('Stress / buckling','応力比 / 座屈比'),num(q.stress,2)+' × / '+num(q.buckling,2)+' ×')+
  pair(D('Stress / tilt / settlement','応力・傾き・沈下'),num(q.mpa,2)+' MPa · '+num(q.tilt,2)+'° · '+num(1000*q.settlement,1)+' mm')+
  (q.roofLoad?pair(D('Heaviest roof / sand only','最大屋根荷重 / うち砂'),num(q.roofLoad)+' N / '+num(q.sandWeight)+' N'):'')+
  (q.rampGrade!=null?pair(D('Entry grade / route limit','進入板勾配 / 経路上限'),num(q.rampGrade*100)+'% / 20%'):'')+
  (q.rampGrade>.2?'<div class="caution">'+D('Entry too steep for route planner','進入板が急で自動走行の経路を引けません')+'</div>':'')+
  (q.stress>1?'<div class="caution">'+D('Failure predicted','破壊予測')+' · '+(failureModes[q.mode]?D(...failureModes[q.mode]):q.mode)+'</div>':'')
 if(hab&&q.dig)html+=siteMeter(w,q,D)
 if(q.err)html+='<small class="red">'+(errors[q.err]?D(...errors[q.err]):q.err)+'</small>'
 if(k==='crane'){
  const stage=j?.bays?.[0]?.craneStage
  html+='<small>'+D('Footing → drive → jib → 12 mast sections → 30 kg proof lift.','基礎8枚 → 駆動部4点 → ジブ4節 → 支柱12節 → 30 kgの荷重試験')+'</small>'
  if(stage)html+=stage.testing?pair(D('Proof load height','試験荷の高さ'),num(stage.height,2)+' m'):
   pair(D('Footing / drive / jib / mast','基礎・駆動部・ジブ・支柱'),[stage.foot,stage.drive,stage.jib,stage.mast].join(' / '))
 }
 if(q.err==='rig'||q.err==='mill')html+=row(button('town:rig',D('Open construction machinery','建設機械を準備する')))
 html+=row(button('townLay',D('Build','施工を指示'),'hot',!!q.err)+button('category:'+(hab?'living':'architecture'),D('Catalog','建設一覧'))+button('register',D('Assign','登録')))
 html+=crew()
 if(j?.plan.shell==='iron'||j?.dig)html+=pair(D('Tool / energy','機具・積算'),num(j.siteKW,2)+' kW · '+num(j.siteKWh,2)+' kWh')+
  (j.dig?pair(D('Excavated / wear','掘削量・刃の摩耗'),num(j.excavated/1000,2)+' t · '+num(100*j.wear)+'%'):'')
 if(j?.dig){
  const line=w.lines.find(l=>l.id===j.outlet)
  html+=pair(D('Spoil route','搬出先'),line?'#'+line.id:leadLabel(w,D))
  if(line?.fault&&j.phase==='excavate')html+='<p class="red">'+D('Line failed. Material already in the hopper or cart stays there.',
   '輸送線が故障。ホッパーと搬器に積んだ分はそのまま残ります。')+'</p>'+
   row(button('dispatchLine:'+line.id+':skip:'+j.id,D('Haul remaining spoil with ','残りのずりを')+leadLabel(w,D)+D('',' で搬出')))
 }
 if(hab)html+=comparison(w,p,D)+habitatPreview(w,p,ja)
 else if(k==='probe'){
  const test=w.bores?.find(a=>a.x===p.x&&a.y===p.y)
  html+=pair(D('In situ · bearing','実測・地山耐力'),test?num(test.bearing,2)+' kPa':'—')+
   '<small>'+D('Return the head after the sample.','試掘後にヘッドを持ち帰ります。')+'</small>'+row(button('town:iron',D('Lunar shell','月で作った殻')))
 }
 else{
  const bay=w.buildings.find(a=>!a.broken&&['floor','base'].includes(a.kind)&&a.x===p.x&&a.y===p.y)
  html+=row(button('townSave',D('Save area as blueprint','範囲を青写真に保存'))+(bay?button('walk:'+bay.id,D('Walk in','内部見学')):''))+
   '<small>'+D('Save from X, Y towards +X and +Y. Each step is 2 m.','X,Y から東・北へ指定区画数を保存。1 区画 2 m。')+'</small>'
 }
 return {html:html+rooms,preview:hab?{plan:{...p,...q},err:q.err}:q}
}
export function stockHTML(w,{D,button,ja}){
 const s=w.chipStore
 const line=electronicKeys.map(k=>{
  const a=w.equipment[k],b=countChips(s.vault,k),rate=w.t?s.used[k]*MOON.year/w.t:0
  const years=shelfLife(a+b,s.used[k],w.t)
  return '<tr><td>'+itemName(k,ja)+'</td><td>'+a+'</td><td>'+b+'</td><td>'+s.used[k]+' / '+s.lost[k]+'</td><td>'+num(rate,2)+'</td><td>'+(years==null?'—':num(years,2))+'</td></tr>'
 }).join('')
 const bays=w.buildings.filter(b=>!b.broken&&b.kind==='door'&&shelter(w,b)?.hangar).concat(w.habitats.filter(b=>!b.broken&&b.use==='store'&&b.method))
 const options=bays.map(b=>[b.id,'#'+b.id+' ('+b.x+', '+b.y+') · '+num(shelter(w,b).sand*100)+' cm'])
 const rates=site=>num(shelfRate(w,site)*1e6,2)+' µGy/h'
 const select=choices('storeId',D('Site','保管先'),options,bays.find(b=>b.x===s.x&&b.y===s.y)?.id)
 return '<div class="stock27"><table><thead><tr>'+[D('Part','品目'),D('Dock','基地'),D('Vault','倉庫'),D('Used / lost','交換 / 劣化'),D('Used/yr','個/年'),D('Years','残り年')].map(t=>'<th>'+t+'</th>').join('')+'</tr></thead><tbody>'+line+'</tbody></table>'+
  '<small>'+D('Dose at dock','基地線量')+' '+rates(dock)+(s.vault.length?'　'+D('Vault','倉庫')+' '+rates(s):'')+'　'+D('— No withdrawals yet','— 消費実績なし')+'</small>'+
  '<p class="'+(advanced(w)?'aqua':'red')+'">'+(advanced(w)?D('Advanced processing available','高度処理が可能'):D('Reserve exhausted. Route optimisation, video and data service paused.','備蓄切れ。経路最適化・映像・通信処理が停止。'))+'</p>'+
  (options.length?'<div class="townFields flex wrap">'+select+field({processor:w.equipment.processor},'processor',D('Chips','チップ'),0,64)+
  field({precision:w.equipment.precision},'precision',D('Parts','精密'),0,64)+button('transfer:stow',D('Store','搬入'))+button('transfer:retrieve',D('Retrieve','取出'))+'</div>':'')+
  row(button('town:store',D('Shielded store','遮蔽つき倉庫'))+button('supply',D('Order','補給便'))+button('rooms:0',D('Checklist','受入点検')))+
  '<small>'+D('Up to 125 per trip. Return parts with the site rover for service.','合計125個／便まで。交換時は工事担当の採掘ローバーで基地に取り出し、保守で「備蓄品で交換・較正」を選択。')+'</small></div>'
}
