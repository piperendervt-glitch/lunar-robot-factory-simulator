// Where every detailed screen lives. The list under 「運営」 and the row of
// neighbours above a detailed window are both written from this one table, so a
// new screen needs one line here and no extra button elsewhere.
// [key, icon, English, Japanese, shown when]
export const groups=[
 {id:'make',icon:'lab',name:['Production and building','生産と建設'],screens:[
  ['production','lab','Production flow','生産の流れ'],
  ['catalog','build','Build menu','建設一覧'],
  ['plans','cell','Building plans','建設の予定'],
  ['heavy','drive','Heavy and large works','重機と大型設備'],
  ['opsGrowth','bot','More rovers','ローバーの増車']]},
 {id:'fleet',icon:'bot',name:['Machines','機体と運搬'],screens:[
  ['fleet','bot','Fleet & logistics','機体と物流'],
  ['groundMap','goal','Ground survey','地面の測量'],
  ['polar','ore','Ice & cargo routes','採氷・運搬経路'],
  ['station:health','settings','Service','摩耗と保守',w=>!!w.health],
  ['station:radio','sky','Links','通信と中継',w=>!!w.radio],
  ['teachMenu','go','Record a trip','お手本の記録',w=>w.rovers.length>0],
  ['pilot','drive','Teleoperation / VR','遠隔操作・VR']]},
 {id:'trade',icon:'earth',name:['Earth and transport','地球と輸送'],screens:[
  ['earth','earth','Earth desk','地球との窓口'],
  ['supply','feed','Supply flight','補給便'],
  ['contracts','cr','Earth contracts','地球の契約一覧'],
  ['ledger','cr','Accounts','収支'],
  ['spaceport','go','Spaceport','宇宙港'],
  ['port','feed','Landing services','着陸場の運用'],
  ['driver','go','Mass driver','マスドライバー'],
  ['survey','goal','Survey map','探査地図',w=>w.impacts.length>0],
  ['ryugu','sky','Ryugu expedition','リュウグウ遠征']]},
 {id:'power',icon:'power',name:['Power','電力'],screens:[
  ['power','power','Power forecast','電力の見通し'],
  ['solarPark','sky','Solar park','太陽光発電所'],
  ['fission','power','Fission / dose','原子炉・線量'],
  ['winter:plant','cell','Winter planning','越冬の計画']]},
 {id:'people',icon:'home',name:['People and stores','人と備蓄'],screens:[
  ['people','home','Residents & safety','居住と安全'],
  ['industry','ore','Oxygen & computing','酸素と計算資源'],
  ['opsStock','cell','Chips & precision parts','チップ・精密部品'],
  ['opsGear','feed','Equipment & recovery','設備・補給と回収'],
  ['opsCompute','settings','Three control layers','計算の分業']]},
 {id:'notes',icon:'notice',name:['Records and views','記録と眺め'],screens:[
  ['notices','notice','Notices','知らせ'],
  ['guide','goal','Field guide','案内'],
  ['goals','goal','Questions','長い目で考える'],
  ['winter:task','menu','Annual projects','年間の取り組み'],
  ['sky','sky','Sky & lights','星空と照明']]}
]
// Windows that open under another name than the button that leads to them.
const names={park:'solarPark',driverMap:'driver',safety:'people',suits:'people',inquiry:'people',schedule:'power',
 pods:'opsStock',supplyDesign:'supply',assemblyDesign:'opsGrowth',members:'catalog',shapes:'catalog'}
// The button that stands for the open window. `tab` is the page inside it where
// one window serves two entries.
export function placeOf(k,tab=''){
 const key=k==='winter'?tab==='task'?'winter:task':'winter:plant':k==='station'?'station:'+(tab==='radio'?'radio':'health'):k==='earth'&&tab==='ryugu'?'ryugu':names[k]||k
 const group=groups.find(g=>g.screens.some(([id])=>id===key))
 return group&&{group,key}
}
// Notes and views belong to both sides, and so do not tell which one is open.
export const detailed=k=>{const at=placeOf(k);return k==='ops'||!!at&&at.group.id!=='notes'}
const open=(w,g,here)=>g.screens.filter(([id,,,,when])=>!when||id===here||when(w))

// The neighbours of a detailed window.
export function neighbours(w,k,tab,{D,button}){
 const at=placeOf(k,tab)
 if(!at||at.group.id==='notes')return ''
 const list=open(w,at.group,at.key)
 return '<nav class="neighbours" aria-label="'+D(...at.group.name)+'">'+list.map(([id,,en,ja])=>button('detail:'+id,D(en,ja),id===at.key?'sel':'')).join('')+'</nav>'
}
export function screenList(w,{D,button,ico}){
 return '<div class="screenList">'+groups.map(g=>'<section><h3>'+ico(g.icon)+D(...g.name)+'</h3>'+
  open(w,g).map(([id,,en,ja])=>button('detail:'+id,D(en,ja)+ico('go'))).join('')+'</section>').join('')+'</div>'
}
