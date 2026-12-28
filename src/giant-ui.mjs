// Desk pages of the crane, the leg carrier and the paver. Every figure is
// the prediction of the same functions that later decide the outcome.
import {CRANE,CARRIER,PAVER} from './heavy-spec.mjs'
import {liftEstimate,tippingReach,craneAim,inReach} from './crane-work.mjs'
import {carryEstimate,carrierBalance,stance} from './carrier-work.mjs'
import {paveEstimate,leadLength} from './paver-work.mjs'
import {palletKg} from './pallets.mjs'
import {FIRED} from './slabs.mjs'
import {itemName} from './manifest.mjs'
import {bigPads,cargoSpot} from './supply.mjs'
import {roadFor} from './port-works-ui.mjs'
import {cruiserWork,printPanel} from './base-ui.mjs'

const number=(n,d=1)=>Number.isFinite(n)?n.toLocaleString('en-US',{maximumFractionDigits:d}):'—'
const located=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y)
export const isGiant=t=>t.kind==='crane'||t.kind==='carrier'||t.kind==='paver'||t.kind==='cruiser'
export const giantPhases={
 lift:['Lifting a load','荷を吊っています'],boom:['Boom under manual control','腕を手動で操作中'],stow:['Folding the boom in','腕を戻しています'],
 spill:['Emptying the soil box','重しの砂を降ろしています'],assist:['Holding parts for a builder','組み立てを手伝っています'],
 carry:['Moving a deck','荷台を運んでいます'],height:['Changing height','高さを変えています'],setdown:['Setting the deck down','荷台を降ろしています'],
 pave:['Paving','舗装中'],rewind:['Reeling the cable in','電線を巻き取っています']
}
export const giantIssues={
 reach:['The crane cannot reach that far, or that close.','クレーンの腕が届く範囲の外です。'],
 heavy:['The load is over the limit of the machine.','荷がこの機体の上限を超えています。'],
 hanging:['A load is hanging on the hook. Set it down before driving.','荷を吊ったままです。降ろしてから走らせてください。'],
 cable:['The power cable does not reach, or its connection is gone.','電線が届かないか、接続先が使えません。'],
 relief:['The ground is too uneven or too steep to pave.','地面の起伏か傾きが大きすぎて舗装できません。'],
 steep:['The slope is too steep even for walking.','脚で歩いても登れない傾きです。'],
 tipped:['Tipped over · repair needed','倒れました・修理が必要です。']
}
export const giantNotes=D=>({
 crane:D('25 m boom, lifts up to 20 t. Its tail box needs soil from an excavator, or a heavy load tips it over.',
  '腕は25 m、最大20 tを吊ります。後ろの箱に掘削機で砂を入れて重しにします。重しが足りないと、重い荷で倒れます。'),
 carrier:D('Straddles a cargo deck and carries up to 20 t. It rolls on flat ground and walks over steps and slopes.',
  '荷台をまたいで最大20 tを運びます。平地は車輪で走り、段差や坂は脚で歩きます。荷台が1枚付いてきます。'),
 paver:D('Levels the soil and fires it into a hard 4 m strip with 120 kW of microwaves, over a 500 m cable.',
  '地面をならし、120 kWのマイクロ波で砂を幅4 mずつ焼き固めます。電線は500 mまで伸びます。')
})
export const deckName=(p,D)=>(p.kind==='deck'?D('Cargo deck','荷台'):D('Cargo net','荷の網'))+' #'+p.id
const contents=(p,D)=>Object.entries(p.items||{}).filter(([,n])=>n>0).map(([k,n])=>itemName(k,D(false,true))+' × '+number(n,2)).join('、')||D('empty','空')

export function giantUI({D,button},{btn,line,tile,choice,field,xy}){
 const kg=n=>number(n,0)+' kg',tonne=n=>number(n/1000)+' t'
 const time=s=>s<7200?number(s/60,0)+D(' min',' 分'):s<172800?number(s/3600)+D(' h',' 時間'):number(s/86400)+D(' days',' 日')
 const safe=m=>m>=1.33?'':m>=1?'hot':'red'
 const balance=m=>number(m,2)+(m<1?D(' · tips over',' ・倒れます'):m<1.33?D(' · little margin',' ・余裕が少ない'):D(' · stable',' ・安定'))
 // Loads this hook or this deck lock could take now.
 function loads(w,t){
  const list={}
  for(const p of w.pallets||[]){
   if(p.on!=null&&p.on!==t.id)continue
   // The deck between the legs has to be set down before the next one.
   if(t.kind==='carrier'&&(p.kind!=='deck'||t.hang&&t.hang.id!==p.id))continue
   const far=t.kind==='crane'&&!inReach(craneAim(t,p))
   list['deck:'+p.id]=deckName(p,D)+' · '+tonne(palletKg(p))+(far?D(' · out of reach',' ・届かない'):'')
  }
  if(t.kind==='crane')for(const [i,l] of w.landers.entries())if(Object.values(l.items).some(n=>n>0)&&!l.items.rover&&!l.crew)
   list['lander:'+i]=D('Cargo of supply lander ','補給船の荷 ')+(i+1)+(inReach(craneAim(t,cargoSpot(l)))?'':D(' · out of reach',' ・届かない'))
  return list
 }
 const draftOf=(d,t)=>d.giant=(d.giants??={})[t.id]??={load:'',shape:'circle',width:20,length:20,angle:0,thick:'thick'}
 function order(d,t){
  const p=draftOf(d,t),[from,id]=(p.load||'').split(':')
  if(t.kind==='crane')return {work:'lift',id:t.id,x:p.x,y:p.y,...(from==='lander'?{lander:+id}:{pallet:from?+id:undefined})}
  if(t.kind==='carrier')return {work:'carry',id:t.id,x:p.x,y:p.y,...(from?{pallet:+id}:{})}
  return {work:'pave',id:t.id,shape:p.shape,x:p.x,y:p.y,width:p.width,length:p.shape==='circle'?p.width:p.length,a:p.angle*Math.PI/180,
   thick:p.thick==='thin'?FIRED.thin:FIRED.thick,...(p.thick==='pad'?{core:12}:{})}
 }
 function form(w,t,d,message){
  const p=draftOf(d,t)
  let html='',q=null
  if(t.kind!=='paver'){
   const list=loads(w,t)
   if(!(p.load in list))p.load=t.hang&&('deck:'+t.hang.id) in list?'deck:'+t.hang.id:Object.keys(list)[0]||''
   html+='<div class="parkFields">'+(p.load?choice('load',D('Load','運ぶ荷'),p.load,list):'<p>'+D('There is no load to pick up.','運べる荷がありません。')+'</p>')+xy(p,D)+'</div>'
  }else html+='<div class="flex wrap parkSubmit">'+btn('padPreset',D('Pad for giant landers · 54 m','超大型船の着陸場・直径54 m'))+bigPads(w).filter(e=>roadFor(e)).map(e=>btn('roadPreset:'+e.id,D('Road from pad ','着陸場から基地への道・')+e.id)).join('')+'</div>'+
   '<div class="parkFields">'+choice('shape',D('Shape','舗装する形'),p.shape,{circle:D('Circle · landing pad','円・着陸場'),rect:D('Rectangle · road or yard','長方形・道や広場')})+
   xy(p,D)+field('width',p.shape==='circle'?D('Diameter (m)','直径 (m)'):D('Width (m)','幅 (m)'),p.width,4,120)+
   (p.shape==='circle'?'':field('length',D('Length (m)','長さ (m)'),p.length,4,400)+field('angle',D('Direction · 0 = east (°)','向き・0は東 (°)'),p.angle,-180,180))+
   choice('thick',D('Thickness','厚さ'),p.thick,{thick:D('7.6 cm all over','全体を7.6 cm'),pad:D('7.6 cm in the centre 24 m, 2.5 cm outside','中央の直径24 mは7.6 cm、外は2.5 cm'),thin:D('2.5 cm · for wheels only','2.5 cm・車輪だけが通る所')})+'</div>'
  const ready=located(p)&&(t.kind==='paver'||p.load)
  if(ready){
   const o=order(d,t)
   q=t.kind==='crane'?liftEstimate(w,t,o):t.kind==='carrier'?carryEstimate(w,t,o):paveEstimate(w,t,o)
   if(t.kind==='crane'&&q.kg!=null){
    html+='<div class="parkMetrics">'+tile(D('Load','荷の質量'),tonne(q.kg))+tile(D('Reach','腕を伸ばす距離'),number(q.start.reach)+' → '+number(q.end.reach)+' m')+'</div>'
    if(q.margin!=null){
     html+=(q.deck?line(D('Set down on','降ろす先'),D('Cargo deck','荷台')+' #'+q.deck):'')+line(D('Holding ÷ tipping moment','支える力 ÷ 倒す力'),balance(q.margin),safe(q.margin))+
      line(D('Tips over at','この荷で倒れる距離'),q.limit?number(q.limit)+' m':D('any reach','どの距離でも倒れます'))+
      line(D('Soil in the tail box / advised','箱の砂 / 必要な量'),tonne(t.ballast)+' / '+(q.ballast.ok?tonne(q.ballast.kg):D('no amount is enough','足りる量はありません')))+
      line(D('Time','かかる時間'),time(q.seconds))
     if(q.margin<1)html+='<div class="heavyAlert red">'+D('The crane will fall over during this lift. Add soil, or work closer to the load.',
      'この吊り方ではクレーンが倒れます。砂を足すか、荷の近くにクレーンを置いてください。')+'</div>'
    }
   }else if(t.kind==='carrier'&&q.metres!=null)html+='<div class="parkMetrics">'+tile(D('Load with deck','荷台と荷の質量'),tonne(q.kg))+tile(D('Distance','走る距離'),number(q.metres,0)+' m')+'</div>'+
    line(D('Time on wheels','車輪で走った場合の時間'),time(q.seconds))
   else if(t.kind==='paver'&&q.bill){
    html+='<div class="parkMetrics">'+tile(D('Area','広さ'),number(q.bill.area,0)+' m²')+tile(D('Time at 120 kW','120 kWで焼く日数'),time(q.seconds))+'</div>'+
     line(D('Electricity','使う電力量'),number(q.total/1000,2)+' MWh')+
     line(D('Cable / lost on the way','電線の長さ / 途中で失う電力'),number(q.metres,0)+' m / '+number(q.loss)+' kW')+
     line(D('Highest bump or hollow','地面の起伏'),number(q.slab.relief*100,0)+' cm')+
     '<small>'+D('With less power it simply takes longer. Keep rovers off the hot strip and off the cable.',
      '電力が足りなければ、その分だけ日数が延びます。焼いたばかりの面と電線の上には、ローバーを通さないでください。')+'</small>'
   }
   if(q.err)html+='<div class="red">'+message(q.err)+'</div>'
  }
  const label=t.kind==='crane'?D('Lift and move','吊って移す'):t.kind==='carrier'?D('Carry it there','ここへ運ぶ'):D('Start paving','舗装を始める')
  return {html:html+'<div class="flex wrap parkSubmit">'+btn('giant',label,'hot',!ready||!!q?.err)+btn('list',D('Back to fleet','一覧へ'))+'</div>',
   plan:ready||located(p)?{...p,id:t.id,work:t.kind==='crane'?'lift':t.kind==='carrier'?'carry':'pave',a:t.kind==='paver'?p.angle*Math.PI/180:0}:null}
 }
 function service(w,t,d,message){
  if(t.kind==='cruiser')return cruiserWork(w,t,{D,button},{btn,line,tile})
  const m=t.kind==='crane'?CRANE:t.kind==='carrier'?CARRIER:PAVER,c=d.giantControl??={h:CARRIER.cruise,load:''}
  const hung=t.hang&&w.pallets?.find(p=>p.id===t.hang.id)
  const task=t.kind==='crane'?D('Plan a lift','吊る荷を選ぶ'):t.kind==='carrier'?D('Move a deck','荷台を運ぶ'):D('Plan paving','舗装する場所を選ぶ')
  let s='<div class="parkMetrics">'+tile(D('Battery','電池'),number(t.kwh)+' / '+m.pack+' kWh')+
   (t.kind==='paver'?tile(D('Paved so far','舗装した広さ'),number(t.laid,0)+' m²'):tile(D('Load','荷'),t.hang?tonne(t.hang.kg):D('none','なし')))+'</div>'+
   '<div class="flex wrap parkSubmit">'+btn('task',task,'hot',!!t.fault)+button('heavyDrive:'+t.id,D('Drive','自分で運転'),'main',!!t.fault)+
   btn('stop',D('Stop','止める'))+btn('resume',D('Resume work','作業を再開'),'',!(t.move||t.carry||t.pave||t.print))+'</div>'
  if(hung)s+=line(deckName(hung,D),contents(hung,D))
  if(t.kind==='crane'){
   const site=w.heavy.filter(u=>!u.ready&&inReach(craneAim(t,u))),park=(w.park?.units||[]).filter(u=>!u.ready&&!u.fallen&&inReach(craneAim(t,u)))
   s+=line(D('Holding ÷ tipping moment','支える力 ÷ 倒す力'),balance(t.margin),safe(t.margin))+
    line(D('Boom reach / hook height','腕の届く距離 / フックの高さ'),number(t.reach)+' m / '+number(t.hook)+' m')+
    line(D('10 t would tip it at','10 tを吊って倒れる距離'),(r=>r?number(r)+' m':D('any reach','どの距離でも倒れます'))(tippingReach(w,t,10000)))+
    line(D('Soil in the tail box','箱に入れた砂'),tonne(t.ballast)+' / '+tonne(CRANE.ballast))+
    '<small>'+D('Fill the box from an excavator: choose this crane as the place to unload.','箱に砂を入れるには、掘削機の「土工の指示」で、降ろす場所にこのクレーンを選びます。')+'</small>'+
    '<div class="flex wrap parkSubmit">'+btn('stow',D('Fold the boom in','腕を戻す'),'',!!t.hang)+btn('spill',D('Empty the box','箱の砂を降ろす'),'',!t.ballast||!!t.hang)+
    btn('release',D('Let go of the load','荷を離す'),'',!t.hang)+'</div>'+
    printPanel(w,t,{D},{btn,line},message)+
    [...site.map(u=>btn('assist:heavy:'+u.id,D('Help build #','組み立てを手伝う #')+u.id)),...park.map(u=>btn('assist:park:'+u.id,D('Help raise solar park ','発電所の柱立てを手伝う ')+u.id))].join('')
  }else if(t.kind==='carrier'){
   const q=stance(w,t),b=carrierBalance(t,q)
   s+=line(D('Height under the hull','車体の高さ'),number(t.height,2)+' m')+
    line(D('Room before it tips','倒れるまでの余裕'),number(b.margin,2)+' m',b.margin<.5?'red':'')+
    line(D('Ground slope / step','地面の傾き / 段差'),number(Math.atan(q.grade)*57.3)+'° / '+number(q.step*100,0)+' cm')+
    line(D('Moving on','進み方'),t.walking?D('legs','脚で歩行'):D('wheels','車輪'))+
    '<div class="parkFields">'+field('h',D('Height (m)','高さ (m)'),c.h,CARRIER.low,CARRIER.high)+btn('height',D('Change height','高さを変える'))+
    btn('release',D('Set the deck down here','ここに荷台を降ろす'),'',!t.hang)+'</div>'
  }else{
   const e=t.pave&&w.terrain.slabs?.find(e=>e.id===t.pave.slab)
   if(e)s+=line(D('Strip','焼く列'),(e.stage==='grade'?D('Levelling ','ならし '):D('Firing ','焼成 '))+(e.lane+1)+' / '+e.lanes)+
    line(D('Fired / electricity used','焼いた広さ / 使った電力量'),number(e.area,0)+' m² / '+number(e.kwh,0)+' kWh')
   s+=line(D('Power at the shoe','届いている電力'),number(t.feedKW)+' / '+PAVER.kw+' kW')+
    line(D('Cable paid out / wear','伸ばした電線 / 傷み'),number(leadLength(t),0)+' m / '+number((t.lead?.wear||0)*100,0)+'%')+
    '<div class="flex wrap parkSubmit">'+btn('abandon',D('Give up this job','この舗装をやめる'),'',!t.pave)+btn('rewind',D('Reel the cable in','電線を巻き取る'),'',!t.lead||!!t.pave)+'</div>'
  }
  return s
 }
 function command(k,t,d){
  if(k==='giant')return order(d,t)
  if(['stow','spill','release','abandon','rewind'].includes(k))return {work:k,id:t.id}
  if(k==='height')return {work:k,id:t.id,h:d.giantControl.h}
  if(k.startsWith('assist:')){const [,kind,id]=k.split(':');return {work:'assist',id:t.id,...(kind==='park'?{park:id}:{build:+id})}}
 }
 // Ready-made areas. The place stays as it was, or follows the pad.
 function preset(k,w,t,d){
  const p=draftOf(d,t),[name,id]=k.split(':')
  if(name==='padPreset')return Object.assign(p,{shape:'circle',width:54,thick:'pad'})
  const e=name==='roadPreset'&&bigPads(w).find(e=>e.id===+id)
  return e&&Object.assign(p,roadFor(e))
 }
 // Decks and nets on the ground, below the list of machines.
 const stock=w=>(w.pallets||[]).filter(p=>p.on==null).map(p=>line(deckName(p,D)+' · '+number(p.x,0)+', '+number(p.y,0),tonne(palletKg(p))+' · '+contents(p,D))).join('')
 return {form,service,command,stock,preset,pick(d,t,p){Object.assign(draftOf(d,t),p)}}
}
export const giantTask=(t,D)=>D(t.kind==='crane'?'Click where to set the load down.':t.kind==='carrier'?'Click where to carry the deck.':'Click the centre of the area to pave.',
 t.kind==='crane'?'荷を降ろす場所を地図で押します。':t.kind==='carrier'?'荷台を運ぶ先を地図で押します。':'舗装する範囲の中心を地図で押します。')

// Controls beside the camera picture. The same two tool keys serve all.
export function giantControls(t,cab,{D,key,number},action){
 const spin=cab.spin
 if(t.kind==='crane'){
  const ratio=t.margin
  return '<span class="mono '+(ratio<1.33?'red':'')+'">'+D('Balance ','釣り合い ')+number(ratio,2)+' · '+D('reach ','腕 ')+number(t.reach)+' m · '+D('hook ','フック ')+number(t.hook)+' m'+
   (t.hang?' · '+number(t.hang.kg/1000)+' t':'')+'</span>'+
   action('mode',cab.boom?D('Back to driving','走る操作へ'):D('Move the boom','腕を動かす'),cab.boom)+
   (cab.boom?action('dig',key('collect')+' '+D('Lower hook','フックを下げる'),spin>0)+action('dump',key('unload')+' '+D('Raise hook','フックを上げる'),spin<0)+
    (t.hang?action('release',D('Let go','荷を離す')):action('hitch',D('Hook on','荷を掛ける'))):'')
 }
 if(t.kind==='carrier')return '<span class="mono">'+D('Height ','高さ ')+number(t.height,2)+' m</span>'+
  action('dig',key('collect')+' '+D('Lower','下げる'),spin>0)+action('dump',key('unload')+' '+D('Raise','上げる'),spin<0)+
  (t.hang?action('release',D('Set the deck down','荷台を降ろす')):'')
 if(t.kind==='cruiser')return '<span class="mono">'+number(t.v*3.6)+' km/h · '+D('battery ','電池 ')+number(t.kwh,0)+' kWh</span>'
 return '<span class="mono">'+D('Cable ','電線 ')+number(leadLength(t),0)+' m</span>'
}
export const cabPacket=(t,cab,x,y)=>t.kind==='crane'&&cab.boom?{work:'boom',id:cab.id,slew:-x,luff:y,hoist:-cab.spin}:null
