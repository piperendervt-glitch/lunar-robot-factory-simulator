import {icon} from './icons.mjs'
// Display the solver's values. Changing a selection never edits the world.
import {shapes,fitProgress,ceramicMass,TIE} from './masonry.mjs'
import {sinterSeconds} from './timing.mjs'
import {PLANT} from './power.mjs'
import {future,quote} from './sim.mjs'

const MPa=x=>Math.abs(x)<1?0:Number((x/1e6).toPrecision(3))
const thermal=x=>Math.abs(x)<1000?Number(x.toFixed(1))+' Pa':MPa(x)+' MPa'
const factor=s=>s.safety==null?'∞':s.safety>100?Math.round(s.safety):
 s.safety<1&&s.safety>.995?'&lt;1.00':s.safety.toFixed(2)
const N=x=>Math.round(x)+' N'

export const shapeGuide=D=>({
   frame:D('Light, open frame','軽量の中空フレーム'),
   block:D('Thick bearing walls','厚い壁で荷重を受ける'),
   column:D('Vertical support','鉛直荷重を下へ伝える'),
   lintel:D('Beam for a short opening','短い開口を梁で渡す'),
   arch:D('Voussoirs between two supports','両側の支えへ迫石で荷重を逃がす'),
   corbel:D('Stepped projection','段を付けて張り出す'),
   slab:D('Low deck over firm ground','地盤の上に低く敷く'),
   buttress:D('Brace for lateral thrust','アーチからの横力を受ける')
  })
export function masonryUI({D,button,duration}){
 const name=(k='frame')=>D(shapes[k].en,shapes[k].ja)
 const tie=D('Tie pair','タイロッド')
 const modes={
  tension:D('Tension','引張'),compression:D('Compression','圧縮'),bending:D('Bending','曲げ'),
  shear:D('Shear','せん断'),joint:D('Joint','継手'),slip:D('Slip','滑り')
 }
 const sides={top:D('top','上面'),bottom:D('bottom','下面'),edge:D('edge','縁')}
 const member=s=>(s.metal?D('Metal ','金属 '):'')+(s.id<0?D('New','新設'):'#'+s.id)+' '+name(s.shape)
 const failure=s=>s.open?D('Voussoirs may separate','迫石の目地が開く見込み'):s.mode==='slip'?D('Joint may slip','継手が滑る見込み'):
  s.mode==='joint'?D('Joint may fail','継手が壊れる見込み'):D('Likely fracture','割れる見込み')

 function catalog(w,u,direction){
  const guide=shapeGuide(D)
  const next=future(w)
  const list=Object.keys(shapes).map(key=>{
   const mass=Number(ceramicMass(key,u.h).toFixed(2))
   const q=quote(next,u.sel,u.dir,u.h,'',key,u.tie),s=q.critical
   const safety=s?.open?D('Open arch joint','迫石の目地が開く'):s?D('Safety factor ','安全率 ')+factor(s):D('No forecast','予測なし')
   return button('shape:'+key,icon('shape:'+key,name(key),{h:u.h,structure:w.realism.structure,tie:u.tie})+'<b>'+name(key)+'</b><span>'+guide[key]+
    '</span><small>'+mass+' kg　'+duration(sinterSeconds(mass))+'</small>'+
    '<strong class="'+(s?.open||s?.ratio>1?'red':'')+'">'+safety+'</strong>',!u.k&&key===u.shape?'sel':'')
  }).join('')
  return '<div class="spread wrap"><b>#'+u.sel+' → '+direction+'　'+D('Height ','高さ ')+u.h.toFixed(2)+' m　'+
   (u.tie?D('With tie rod','タイロッドあり'):D('No tie rod','タイロッドなし'))+'</b><span>'+
   D('Sinter feed ','焼結材 ')+Number(w.feed.toFixed(2))+' kg　'+tie+' × '+w.ties+'</span></div>'+
   '<div id="shapeList">'+list+'</div><small>'+D(
    'Mass includes joints. Times assume rated power. The lowest safety factor in the structure includes handling. Place an arch across a 1 m gap between level supports. A builder can tighten imported tie rods to compress the joint.',
    '質量は継手を含み、焼結時間は定格時の目安です。安全率は施工中も含めた全体の最小値です。アーチは高さのそろった支えの間に 1 m の開口を渡します。結合ロボットが地球製のタイロッドを締めて継手に圧縮力を加えられます。')+
    '　'+tie+'　'+TIE.mass+' kg / '+N(TIE.preload)+'</small>'
 }
 function controls(w,u){
  return '<div class="spread shapePick"><b>'+name(u.shape)+'</b>'+
   button('tie',(u.tie===true?'✓ ':'○ ')+D('Earth ties','地球製')+' × '+w.ties,u.tie===true?'sel':'',false,
    D('Use one pair of imported tie rods · ','輸入タイロッドを1組使用・在庫 ')+w.ties)+'</div>'
 }
 function lock(j){
  if(j.stuck)return D('Fit jam','挿入停止')
  if(j.fixed)return D('Releasing','把持解除')
  if(j.q<PLANT.place)return D('Aligning','位置合わせ')
  const p=fitProgress(j)
  return p.insert<1?D('Inserting tenon','ほぞを挿入中'):p.drive<1?D('Driving wedge','くさび打込み中'):
   D('Tensioning rod','タイロッド締付中')
 }
 function fitCard(f){
  const unit=f.seconds/f.units
  const step=(label,n,t)=>'<div>'+label+'<strong class="'+(n>f.limit?'red':'')+'">'+N(n)+'</strong>'+
   duration(Math.round(t*unit*100)/100)+'</div>'
  return '<div class="spread"><b>'+D('Tenon fit','ほぞの隙間')+' '+Number((1000*f.clearance).toFixed(2))+' mm</b>'+
   '<span>'+D('Arm limit ','腕の上限 ')+N(f.limit)+'</span></div><div class="armLoads">'+
   step(D('Insert','挿入'),f.insert,f.seat)+step(D('Wedge','くさび'),f.drive,f.hammer)+
   (f.tighten?step(D('Tension','締付'),f.tighten,f.units-f.seat-f.hammer):'')+
   '</div><div class="spread">'+D('Builder · joints × ','結合ロボット・継手施工 × ')+f.count+'<strong>'+
   (f.jam?D('Will jam','挿入停止'):duration(f.seconds))+'</strong></div>'+
   (f.tighten?'<div class="spread">'+D('Tie preload','タイロッドの圧縮力')+'<strong>'+N(TIE.preload)+'</strong></div>':'')
 }
 function result(s,failed=false){
  const hazard=s.open||s.ratio>1
  const tension=s.tension>0?' · '+sides[s.side]:''
  const mode=s.open?D('Open arch joint','迫石の目地の開き'):modes[s.mode]+' '+Math.round(100*s.ratio)+'%'
  return '<div class="spread"><strong>'+member(s)+'</strong><span>'+mode+'</span></div>'+
   '<div class="safety'+(hazard?' red':'')+'"><div class="spread"><strong>'+D('Safety factor ','安全率 ')+factor(s)+'</strong>'+
   (failed?(s.open?D('Separated','脱落'):D('Failed','破損')):hazard?failure(s):D('Within strength','強度範囲内'))+'</div><div class="limit"><div style="width:'+(s.open?100:Math.min(100,100*s.ratio))+'%"></div></div></div>'+
   '<div class="spread"><span>'+modes.tension+tension+'</span><strong>'+MPa(s.tension)+' MPa</strong></div>'+
   '<div class="spread">'+modes.compression+'<strong>'+MPa(s.compression)+' MPa</strong></div>'+
   '<div class="spread">'+modes.bending+' / '+modes.shear+'<strong>'+MPa(s.bending)+' / '+MPa(s.shear)+' MPa</strong></div>'+
   '<div class="spread">'+D('Thermal stress','熱応力')+'<strong>'+thermal(s.thermal)+'</strong></div>'+
   (s.thrust?'<div class="spread">'+D('Arch thrust','アーチ推力')+'<strong>'+N(s.thrust)+'</strong></div>':'')
 }
 function forecast(q,j){
  // A reserved face cannot be quoted twice. Keep its prediction visible
  // while the arm is working and show the next quote on a different face.
  const current=j&&!j.fixed&&!j.retreat&&!j.salvage&&j.id===q.id&&j.k===q.k&&j.dir===q.dir
  const view=current?j:q
  const s=view.critical,f=view.fit
  if(!s&&!f)return ''
  const stage={approach:D('On rail','運搬時'),placed:D('Placement','設置時'),rest:D('After return','帰還後'),reach:D('Arm extended','アーム伸長時')}
  return '<section id="stress"><div class="spread"><b>'+D('Stress','応力')+'　'+
   (current?D('Job forecast','施工予測'):D('Forecast','予測'))+'</b><span>'+(stage[view.criticalStage]||'')+'</span>'+
   button('backToShape',D('Top ↑','設定 ↑'))+'</div>'+
   (s?result(s):'')+(f?'<hr>'+fitCard(f):'')+
   (f&&view.dest.factor!==1?'<div class="spread">'+D('New strength','新設部の強度')+'<strong>× '+view.dest.factor.toFixed(2)+'</strong></div>':'')+
   '</section>'
 }
 function actual(w){
  return '<div class="spread"><span>'+D('Live peak ','現在の最大負荷率 ')+'<strong class="'+(w.stress>1?'red':'aqua')+'">'+
   Math.round(w.stress*100)+'%</strong></span>'+button('members',D('Inspect members','応力一覧'))+'</div>'
 }
 function details(w){
  const row=(s,failed=false)=>
   '<div>'+(failed?'<em>'+D('Last failure','直近の破損')+'</em>':'')+result(s,failed)+'<div class="spread">'+D('Axial force','軸力')+'<strong>'+N(s.force)+'</strong></div>'+
   '<div class="spread">'+D('Moment','曲げモーメント')+'<strong>'+Math.round(s.moment)+' N·m</strong></div>'+
   (s.counter?'<div class="spread">'+D('Tie counter-moment','タイロッドによる逆曲げ')+'<strong>'+Math.round(s.counter)+' N·m</strong></div>':'')+
   '<div class="spread">'+D('Bearing / slip / pull','面圧 / 滑り / 抜け')+'<strong>'+[s.bearing,s.slip,s.pull].map(v=>Math.round(100*v)).join(' / ')+'%</strong></div></div>'
  const rows=(w.failure?row(w.failure,true):'')+[...(w.members||[])].sort((a,b)=>b.ratio-a.ratio).map(s=>row(s)).join('')
  return rows?'<p>'+D('Current loads, highest utilization first. Positive axial force indicates compression. Positive thermal stress indicates tension.',
   '現在の負荷率が高い順です。軸力は圧縮が正、熱応力は引張が正です。')+'</p><div id="memberLoads">'+rows+'</div>':
   '<p>'+D('No extensions installed.','追加の部材はまだありません。')+'</p>'
 }
 return {name,catalog,controls,lock,forecast,actual,details}
}
