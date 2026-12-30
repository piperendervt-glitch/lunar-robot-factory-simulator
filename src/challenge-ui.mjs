// The screens of the challenges: the list, the sheet of one problem with its
// difficulty, the goals beside the view and the result. Text and HTML only.
import {challenges,challengeOf,daysFor,paces,progress,live} from './challenge.mjs'
import {fixed} from './challenge-setup.mjs'
import {levels,features,realism} from './realism.mjs'
import {economy} from './economy.mjs'
import {fold} from './panel.mjs'

const paceName={calm:['Relaxed','ゆったり'],normal:['Normal','ふつう'],tight:['Tight','きびしい'],none:['No limit','制限なし']}
const units={d:['d','日'],h:['h','時間'],pd:['person-days','人日'],kg:['kg','kg'],'%':['%','%'],'':['','']}
const cr=n=>n.toLocaleString('en-US',{maximumFractionDigits:1})+' Cr'
const kg=n=>Math.round(n).toLocaleString('en-US')+' kg'
// Shorter than a day in hours and minutes. A challenge of six hours should
// not read as "0.3 days".
export function span(s,D){
 const m=Math.max(0,Math.round(s/60)),d=Math.floor(m/1440),h=Math.floor(m/60)%24,min=m%60
 return d?D(d+' d'+(h?' '+h+' h':''),d+' 日'+(h?' '+h+' 時間':'')):h?D(h+' h'+(min?' '+min+' min':''),h+' 時間'+(min?' '+min+' 分':'')):D(min+' min',min+' 分')
}
export const freshWish=(preset='intro',old={})=>({...realism(preset,{multipliers:old.multipliers}),pace:old.pace||'normal'})
// Settings kept from last time. A file from an older version may lack some.
export function readWish(saved){
 const preset=Object.hasOwn(levels,saved?.preset)?saved.preset:'intro'
 return {...realism(preset,saved||{}),pace:paces.some(([k])=>k===saved?.pace)?saved.pace:'normal'}
}
const changed=wish=>Object.keys(features).some(k=>!fixed.includes(k)&&wish[k]!==realism(wish.preset)[k])||Object.values(wish.multipliers).some(n=>n!==1)
const levelName=(D,preset,custom)=>D(...levels[preset])+(custom?D(' (custom)','（個別設定）'):'')
const paceOf=(a,wish)=>a.hold&&wish.pace==='none'?'normal':wish.pace

// ---- records ----
// The best of each kind counts by itself: the quickest way is seldom the
// cheapest, so one problem can be worth solving several times.
export function enter(records,w){
 const c=w.challenge,r=w.realism,key=changed({...r,pace:c.pace})?'custom':r.preset
 const all={...records},mine={...all[c.id]},old=mine[key]||{},better={}
 for(const k of ['seconds','spent','earth'])better[k]=old[k]==null||c.won[k]<old[k]-1e-6
 mine[key]={seconds:better.seconds?c.won.seconds:old.seconds,spent:better.spent?c.won.spent:old.spent,earth:better.earth?c.won.earth:old.earth,
  own:!!old.own||!c.helped,tight:!!old.tight||c.pace==='tight',times:(old.times||0)+1}
 all[c.id]=mine
 return {records:all,better,first:!old.times}
}
const stars=(D,records,id)=>{
 const r=records[id]||{}
 return Object.keys(levels).map(k=>'<i class="'+(r[k]?'on':'')+'">'+(r[k]?'✓ ':'')+D(...levels[k])+'</i>').join('')+(r.custom?'<i class="on">✓ '+D('Custom','個別設定')+'</i>':'')
}

// ---- before the start ----
export function challengeList(records,run,{D,button,ico}){
 const card=a=>'<button type="button" class="challengeCard" data-key="challenge:open:'+a.id+'"><b>'+ico(a.icon)+D(...a.name)+'</b><span>'+D(...a.aim)+'</span><small>'+stars(D,records,a.id)+'</small></button>'
 const group=(kind,title,text)=>'<h3>'+title+'</h3><p>'+text+'</p><div class="challengeCards">'+challenges.filter(a=>a.kind===kind).map(card).join('')+'</div>'
 const going=run&&challengeOf(run.id)
 return '<p>'+D('Each challenge starts from a base in the middle of its work. How you solve it is up to you. Your saved mission is not touched.',
   'どの課題も、途中まで進んだ基地から始まります。解き方は一つではありません。「続きから」の記録には影響しません。')+'</p>'+
  (going?'<div class="challengeRun">'+button('challenge:resume',ico('play')+D('Continue: ','途中の課題を続ける：')+D(...going.name),'hot')+'</div>':'')+
  group('learn',D('Learn the work','仕事をおぼえる課題'),D('Also a tutorial. One job at a time.','チュートリアルを兼ねています。1つずつ仕事に慣れましょう。'))+
  group('real',D('Problems of the real Moon','現実の月開発の課題'),D('Problems that people will meet when they build on the Moon.','人が月に基地をつくるとき、本当に向き合うことになる課題です。'))
}
// The conditions one by one, on a screen of their own.
export function challengeTune(id,wish,{D,button}){
 const slider=(key,label)=>'<label><b>'+label+'</b><output>×'+wish.multipliers[key].toFixed(2)+'</output><input type="range" data-multiplier="'+key+'" aria-label="'+label+'" min="0.1" max="3" step="0.05" value="'+wish.multipliers[key]+'"></label>'
 return '<div class="challengeSheet"><p>'+D('Starting from the level “'+levelName(D,wish.preset,changed(wish))+'”. These settings are kept for the next challenge too.','難易度「'+levelName(D,wish.preset,changed(wish))+'」をもとに、条件を1つずつ変えられます。ほかの課題にも使われます。')+'</p>'+
  '<h3>'+D('Money','お金')+'</h3><div class="challengeSliders">'+slider('budget',D('Money at the start','はじめの資金'))+slider('income',D('Income','収入'))+slider('price',D('Prices','価格'))+'</div>'+
  '<h3>'+D('What is simulated','再現すること')+'</h3><div class="challengeFlags">'+Object.entries(features).map(([k,f])=>{
   const lock=fixed.includes(k)
   const detail=k==='rough'?D('The terrain is fixed for this challenge.','この課題では地形を変えられません。'):
    lock?D('Fixed: it depends on where this base stands.','この課題では変えられません。基地の配置で決まっています。'):D(...f.detail)
   return '<label><input type="checkbox" data-feature="'+k+'"'+(wish[k]&&!lock?' checked':'')+(lock?' disabled':'')+'><b>'+D(...f.name)+'</b><small>'+detail+'</small></label>'}).join('')+'</div>'+
  '<div class="row wrap">'+button('challenge:reset',D('Back to the level’s own settings','選んだ難易度の設定に戻す'))+button('challenge:open:'+id,D('Done','決定'),'hot')+'</div></div>'
}
export function timeLine(a,wish,D){
 const days=daysFor(a,{...wish,pace:paceOf(a,wish)})
 return days==null?D('No time limit','時間の制限なし'):a.hold?D('To last: ','持ちこたえる時間：')+span(days*86400,D):D('Time limit: ','制限時間：')+span(days*86400,D)
}
export function challengeSheet(id,wish,records,run,{D,button,ico}){
 const a=challengeOf(id),pace=paceOf(a,wish),r=records[id]||{}
 const money=a.funds*economy(wish).multipliers.budget
 const pick=(key,label,on,sub='')=>'<button type="button" data-key="'+key+'" aria-pressed="'+on+'" class="'+(on?'sel':'')+'"><b>'+label+'</b>'+(sub?'<small>'+sub+'</small>':'')+'</button>'
 const about={intro:D('Machines work fast. Little wears out.','機械の動きが速く、摩耗もありません。'),
  standard:D('Real speed. Parts wear and need care.','現実の速さで動き、部品がすり減ります。'),
  realistic:D('Orders are delayed. Flights can fail.','指示が遅れて届き、補給便が失敗することもあります。')}
 const best=Object.entries(r).map(([k,b])=>'<tr><th>'+(k==='custom'?D('Custom','個別設定'):D(...levels[k]))+'</th><td>'+span(b.seconds,D)+'</td><td>'+cr(b.spent)+'</td><td>'+kg(b.earth)+'</td><td>'+(b.own?'✓':'—')+'</td></tr>').join('')
 return '<div class="challengeSheet"><p>'+D(...a.scene)+'</p><p class="challengeAim">'+ico('goal')+D(...a.aim)+'</p>'+
  '<h3>'+D('Difficulty','難易度')+'</h3><div class="challengePick">'+Object.entries(levels).map(([k,l])=>pick('challenge:level:'+k,D(...l),wish.preset===k,about[k])).join('')+'</div>'+
  '<h3>'+(a.hold?D('How long to last','持ちこたえる長さ'):D('Time','時間'))+'</h3><div class="challengePick four">'+paces.filter(([k])=>!a.hold||k!=='none').map(([k])=>{
   const days=daysFor(a,{...wish,pace:k})
   return pick('challenge:pace:'+k,D(...paceName[k]),pace===k,days==null?'':span(days*86400,D))}).join('')+'</div>'+
  button('challenge:tune',D('Detailed settings','詳細設定')+(changed(wish)?D(' · changed',' ・ 変更あり'):'')+ico('go'),'toDetail')+
  (best?fold('best',D('Your records','これまでの記録'),'<table class="challengeBest"><tr><th></th><th>'+D('Time','時間')+'</th><th>'+D('Money','費用')+'</th><th>'+D('From Earth','地球からの荷物')+'</th><th>'+D('Without “Leave it to us”','おまかせなし')+'</th></tr>'+best+'</table>'):'')+
  '<p class="challengeFacts"><span>'+timeLine(a,wish,D)+'</span><span>'+D('Money: ','資金：')+cr(money)+'</span></p>'+
  (run?'<small>'+D('A challenge in progress will be replaced.','途中の課題は、新しく始めると消えます。')+'</small>':'')+
  '<div class="row wrap">'+button('challenges',D('Other challenges','ほかの課題'))+button('challenge:start:'+id,D('Start','この課題を始める')+ico('go'),'hot')+'</div></div>'
}

// ---- during the run ----
const figure=(g,D)=>{
 const small=['%','d','h','pd'].includes(g.unit)&&!g.yes
 // Never show a goal as reached before it is.
 const cut=n=>small?(g.most?Math.ceil(n*10-1e-6):Math.floor(n*10+1e-6))/10:g.most?Math.ceil(n-1e-6):Math.floor(n+1e-6)
 const unit=D(...units[g.unit||'']),number=n=>cut(n).toLocaleString('en-US')
 return g.yes?g.ok?D('Done','済み'):D('Not yet','まだ'):g.most?number(g.now)+' '+unit+D(' (limit ','（上限 ')+g.want+' '+unit+D(')','）'):number(g.now)+' / '+g.want.toLocaleString('en-US',{maximumFractionDigits:1})+' '+unit
}
export function goalRows(w,D){
 return '<div class="goalRows">'+progress(w).map(g=>{
  const part=g.yes?Number(g.ok):Math.min(1,Math.max(0,g.want?g.now/g.want:Number(g.now>0)))
  return '<div class="'+(g.most?g.ok?'limit':'limit over':g.ok?'ok':'')+'"><span>'+(g.ok&&!g.most?'✓ ':'')+D(...g.name)+'</span><b>'+figure(g,D)+'</b><i style="--part:'+part.toFixed(3)+'"></i></div>'}).join('')+'</div>'
}
export function timeLeft(w,D){
 const c=w.challenge,a=challengeOf(c.id)
 if(!live(w))return c.won?D('Solved','達成しました'):D('Not solved','失敗しました')
 return c.end==null?D('Time used: ','経過：')+span(w.t-c.from,D):a.hold?D('Still to last: ','あと ')+span(c.end-w.t,D):D('Time left: ','残り ')+span(c.end-w.t,D)
}
export function goalCard(w,{D,button}){
 const c=w.challenge,late=live(w)&&c.end!=null&&!challengeOf(c.id).hold&&c.end-w.t<.2*(c.end-c.from)
 return '<section><div class="cap">'+D('CHALLENGE','課題')+' ・ '+D(...levels[w.realism.preset])+'</div><strong>'+D(...challengeOf(c.id).name)+'</strong>'+goalRows(w,D)+
  '<div class="goalFoot"><span class="'+(late?'late':'')+'">'+timeLeft(w,D)+'</span>'+button('challenge:info',D('Details','内容を見る'))+'</div></section>'
}
export function goalSheet(w,starting,{D,button,ico}){
 const c=w.challenge,a=challengeOf(c.id)
 return '<div class="challengeSheet"><p>'+D(...a.scene)+'</p><p class="challengeAim">'+ico('goal')+D(...a.aim)+'</p>'+goalRows(w,D)+
  '<p class="challengeFacts"><span>'+levelName(D,w.realism.preset,changed({...w.realism,pace:c.pace}))+'</span><span>'+timeLeft(w,D)+'</span><span>'+D('Money: ','資金：')+cr(w.credits)+'</span></p>'+
  fold('clue',D('Hint','ヒント'),'<p>'+D(...a.clue)+'</p>')+
  (starting?'<p class="hint">'+D('The clock starts when you close this sheet. The goals stay on the left of the screen.','この画面を閉じると時間が動きます。目標は画面の左に出たままです。')+'</p>':'')+
  '<div class="row wrap">'+(starting?button('close',D('Begin','始める')+ico('go'),'hot'):
   button('challenge:again',D('Start over','はじめからやり直す'))+button('challenge:leave',D('Back to the list','課題の一覧へ'))+button('close',D('Continue','続ける'),'hot'))+'</div></div>'
}
export const againSheet=({D,button})=>'<p>'+D('The base goes back to the start of this challenge, with the same difficulty.','同じ難易度のまま、課題の最初の状態に戻します。')+'</p><div class="row wrap">'+
 button('back',D('Cancel','キャンセル'))+button('challenge:restart',D('Start over','はじめからやり直す'),'hot')+'</div>'

// ---- the end ----
const why={time:['Time ran out.','時間切れです。'],tip:['The structure came down.','建物が倒れてしまいました。'],damage:['The grit ruined a panel.','砂で太陽電池が傷んでしまいました。'],
 dark:['The base was without power for too long.','停電が長く続いてしまいました。'],crew:['Somebody lost their life.','人の命が失われました。']}
export function resultSheet(w,entry,{D,button,ico}){
 const c=w.challenge,a=challengeOf(c.id),i=challenges.indexOf(a),next=challenges[i+1]
 const row=(label,value,best)=>'<div><span>'+label+'</span><b>'+value+'</b>'+(best?'<em>'+D('Best so far','自己ベスト')+'</em>':'<em></em>')+'</div>'
 const s=c.won,best=entry&&!entry.first?entry.better:{}
 return '<div class="challengeSheet"><p class="challengeAim">'+ico(s?'goal':a.icon)+(s?D('Solved: ','達成：'):'')+D(...a.name)+(s?'':' ・ '+D(...why[c.lost.why]||why.time))+'</p>'+
  (s?'<div class="challengeScore">'+row(D('Time','かかった時間'),span(s.seconds,D),best.seconds)+row(D('Money spent','使った費用'),s.spent<0?D('Earned ','差し引き +')+cr(-s.spent):cr(s.spent),best.spent)+
    row(D('Brought from Earth','地球から運んだ荷物'),kg(s.earth),best.earth)+row(D('“Leave it to us”','おまかせ'),c.helped?D('Used','使った'):D('Not used','使わなかった'))+'</div>'+
    '<p>'+D('There are other ways to do this. Can you be quicker, cheaper or need less from Earth?','別の解き方もあります。もっと早く、もっと安く、地球からの荷物を減らして解けるでしょうか。')+'</p>':
   goalRows(w,D)+fold('clue',D('Hint','ヒント'),'<p>'+D(...a.clue)+'</p>'))+
  '<div class="row wrap">'+button('challenge:leave',D('Back to the list','課題の一覧へ'))+button('close',D('Play on with this base','この基地で遊び続ける'))+button('challenge:restart',s?D('Solve it again','もう一度解く'):D('Try again','もう一度挑む'),s?'':'hot')+
  (s&&next?button('challenge:next:'+next.id,D('Next: ','次の課題：')+D(...next.name)+ico('go'),'hot'):'')+'</div></div>'
}
export const pauseChallenge=({D,button,ico})=>'<div class="pauseInfo">'+D('Challenges are saved by themselves, apart from your mission.','課題の途中経過は自動で保存されます。「続きから」の記録とは別です。')+'</div><div class="pauseGrid">'+
 button('continue',ico('play')+D('Resume','再開'),'hot')+button('challenge:info',ico('goal')+D('About this challenge','課題の内容'))+button('challenge:again',D('Start over','はじめからやり直す'))+
 button('settings',ico('settings')+D('Settings','設定'))+button('guide',ico('goal')+D('Field guide','手引き'))+button('challenge:leave',D('Back to the list','課題の一覧へ'))+
 button('title',D('Return to title','タイトルへ戻る'))+button('quit',D('Quit game','ゲームを終了'))+'</div><output role="status" id="menuStatus"></output>'
