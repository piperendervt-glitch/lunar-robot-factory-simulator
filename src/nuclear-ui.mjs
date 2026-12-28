// Desk pages of the fission plants. The forecast uses the functions that
// later run the plant. Figures of NASA's study and our own assumptions are
// told apart.
import {NUCLEAR,nuclearSpec,nuclearRates,nuclearDose,sectorDose,inSector,coreLevel,convertersUp,uranium,yearlyDose,sinkFactor} from './nuclear.mjs'
import {spaceDoseRate,REACTOR} from './reactor.mjs'
import {SUPPLY} from './physics.mjs'
import {parkRated} from './park.mjs'
import {parkStages,partsMass} from './park-parts.mjs'

const number=(n,d=0)=>Number.isFinite(n)?n.toLocaleString('en-US',{maximumFractionDigits:d}):'—'
export const doseText=(mSv,D)=>number(mSv,mSv<10?1:0)+D(' mSv a year',' mSv/年')
const cycles=D=>({stirling:D('Stirling engine · 23% efficient','スターリング機関・効率23%'),brayton:D('Gas turbine (Brayton) · 17 to 19%','ガスタービン（ブレイトン）・効率17〜19%')})
export const nuclearNotes=D=>({
 nuclear:D('Runs day and night. Uranium splits, the heat drives four engines, and upright radiators 8 to 20 m high shed the rest. The shield covers only a 36° sector, so its direction matters. No reactor has run on the Moon yet: the figures are those of a NASA study of 2025.',
  '昼も夜も発電します。ウランの核分裂の熱で4台の機関を回し、残りの熱を高さ8〜20 mの放熱板で捨てます。放射線をさえぎるのは36°の範囲だけなので、向きが大切です。月で動いた原子炉はまだありません。数値はNASAの2025年の検討によります。')
})
export function nuclearFields(p,at,D,{choice,field}){
 return choice('kw',D('Output','出力'),at?.kw??40,Object.fromEntries(NUCLEAR.sizes.map(n=>[n,n+' kW'])))+
  choice('cycle',D('Engine','発電方式'),at?.cycle??'stirling',cycles(D))+
  field('angle',D('Shield faces (°, east 0, north 90)','遮蔽の向き（°・東0・北90）'),Math.round(10*(at?.a??0)*180/Math.PI)/10,-360,360)
}
// One row for each way to make power, from the bills the game itself uses.
export function powerWays(cycle='stirling'){
 const metres=100,park=Object.values(parkStages({cell:'earth',metres})).reduce((s,p)=>s+partsMass(p),0)
 const list=[{id:'park',kw:parkRated('earth'),kg:park,area:240,night:0},{id:'small',kw:REACTOR.kw,kg:REACTOR.modules*REACTOR.kg+60,area:16,night:REACTOR.kw}]
 for(const kw of NUCLEAR.sizes){const q=nuclearSpec({kw,cycle});list.push({id:'nuclear',kw,kg:q.kg,area:q.area,night:kw})}
 return list
}
export function waysTable(cycle,D,extra=[]){
 const heads=[D('Source','発電方法'),D('Output','出力'),D('At night','夜の出力'),D('Mass','質量'),D('W per kg','1 kgあたり'),D('Large supply flights','大型の補給便'),D('Panels','パネル・放熱板')]
 const name={park:D('Solar park, 1 tower in sunlight','太陽光発電所 1基（日なた）'),small:D('Small reactor (a lighter guess)','小型の原子炉（軽めの仮定）'),nuclear:D('Fission reactor','核分裂炉')}
 return '<details><summary>'+D('Compare ways to make power','発電方法を比べる')+'</summary><div class="parkTable heavyBill"><table><thead><tr>'+heads.map(h=>'<th>'+h+'</th>').join('')+'</tr></thead><tbody>'+
  [...powerWays(cycle),...extra].map(r=>'<tr><td>'+(r.name||name[r.id])+'</td>'+[number(r.kw)+' kW',number(r.night)+' kW',number(r.kg)+' kg',number(1000*r.kw/r.kg,1)+' W',number(Math.ceil(r.kg/SUPPLY.large.cargo)),number(r.area)+' m²'].map((v,i)=>'<td data-label="'+heads[i+1]+'">'+v+'</td>').join('')+'</tr>').join('')+
  '</tbody></table></div></details>'
}
export function nuclearForecast(w,q,placed,ui,{line,tile}){
 const {D}=ui,p=q.at,s=nuclearSpec(p),base={x:0,y:0},natural=spaceDoseRate(false)*8766*1000
 const flights=Math.ceil(q.imported/SUPPLY.large.cargo)
 return '<div class="parkMetrics">'+tile(D('Output, day and night','昼も夜も出る電力'),s.kw+' kW')+tile(D('Dose at the base','基地が受ける放射線'),placed?doseText(yearlyDose(p,base),D):'—')+'</div>'+
  (placed?line(D('Base and shield','基地と遮蔽'),inSector(p,base)?D('Inside the covered sector','さえぎる範囲の中'):D('Outside the covered sector','さえぎる範囲の外'),inSector(p,base)?'aqua':'red')+
   line(D('Natural radiation outdoors','もともとの屋外の放射線'),doseText(natural,D))+
   line(D('At 1 km: covered / open side','1 km先・さえぎる側 / 開いた側'),number(NUCLEAR.inside*8.766)+' / '+number(NUCLEAR.outside*8.766*s.heat/NUCLEAR.reference)+D(' mSv a year',' mSv/年')):'')+
  line(D('Heat of the core / radiator','炉心の熱 / 放熱板'),number(s.heat)+' kW / '+number(s.area)+' m²')+
  line(D('Large supply flights','大型の補給便'),number(flights)+D(' or 1 giant lander',' 便（超大型なら1便）'))+
  '<small>'+D('Mass, heat, radiator and shield follow the NASA study. Prices, crate sizes and assembly on site are assumptions.','質量・熱・放熱板・遮蔽はNASAの検討値です。価格、箱の大きさ、現地での組み立ては仮定です。')+'</small>'+waysTable(s.cycle,D)
}
export function nuclearWork(w,t,ui,{btn,line,tile}){
 const {D}=ui,s=nuclearSpec(t),r=nuclearRates(w,w.sun,w.temp).find(q=>q.id===t.id),level=coreLevel(w,t),base={x:0,y:0}
 const up=convertersUp(w,t),state=t.core==='on'?D('Running','運転中'):t.core==='starting'?D('Starting ','起動中 ')+number(100*t.start)+'%':t.core==='off'?D('Stopped','停止'):D('Not started yet','未起動')
 const left=t.core==='starting'?(1-t.start)*NUCLEAR.start/3600:0
 return '<div class="parkMetrics">'+tile(D('Output to the base','基地へ送る電力'),number(w.lunarOnly?0:r?.kw,1)+' / '+s.kw+' kW')+tile(D('Reactor','原子炉'),state)+'</div>'+
  (left?line(D('Time left at full supply','給電できる場合の残り時間'),number(left,1)+' h')+line(D('Start-up battery','起動用の電池'),number(t.aux,1)+' / '+NUCLEAR.battery+' kWh'):'')+
  line(D('Heat now','いまの熱'),number(r?.heat,1)+' kW')+
  (r?.sink?line(D('Radiator sees / effect','放熱板の周りの温度 / 影響'),number(r.sink)+' K / '+number(100*sinkFactor(r.sink),1)+'%'):'')+
  line(D('Dose at the base now','いま基地が受ける放射線'),doseText(sectorDose(t,base,level)*8766*1000,D))+
  line(D('Dose 10 m from the reactor','炉から10 mの放射線'),number(1000*sectorDose(t,{x:t.x-10*Math.cos(t.a),y:t.y-10*Math.sin(t.a)},level),1)+' mSv/h')+
  line(D('Engines working','動く機関'),up+' / '+NUCLEAR.converters)+
  line(D('Time run / design life','運転した年数 / 設計寿命'),number(t.ran/31557600,2)+' / 10'+D(' years',' 年'))+
  line(D('Uranium-235 used','使ったウラン235'),number(1000*uranium(s.heat)*t.ran/31557600,1)+' g')+
  line(D('Energy delivered','送った電力量'),number(t.made)+' kWh')+
  '<div class="flex wrap parkSubmit">'+(t.core==='on'||t.core==='starting'?btn('quench',D('Shut down','炉を停止')):btn('react',D('Start reactor','炉を起動'),'hot'))+ui.button('power',D('Power','電力'))+'</div>'+
  '<small>'+D('A start takes 8 hours and 2 kW for pumps and drives: first from its own battery and panel, then from the base. After a stop the fuel keeps giving off heat and radiation, less and less over months.',
   '起動には8時間と、ポンプなどに2 kWが要ります。まず自分の電池と小さな太陽電池を使い、足りない分は基地から受けます。停止しても燃料は熱と放射線を出し続け、何か月もかけて弱まります。')+'</small>'
}
