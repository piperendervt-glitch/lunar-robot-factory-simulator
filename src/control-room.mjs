// Earth Control on call. The panel answers with one sentence and says more
// only when the player asks. It never gives an order, starts the clock or
// moves on to the next step by itself.
import {advice,goalLines,whatLines,phrases,lineId,calledLines} from './advice-text.mjs'
import {aims,aimList,ideas,troubles} from './advice.mjs'
import {lines} from './control-voice.mjs'
import {itemName} from './manifest.mjs'

export const guideModes={
 lost:['Only when I seem lost','迷っている時だけ'],
 call:['Only when I call','呼んだ時だけ'],
 all:['Also explain new things','初めての物も説明']
}
// Lines that explain a control the first time it is used. They wait until the
// player asks, unless the player wants them unprompted. Reports of what has
// happened on the Moon are never held back.
export const lessons=new Set(['guide-rover','guide-delay','guide-bucket','guide-hopper','guide-sieve','guide-kiln','guide-builder',
 'guide-electric','guide-route','guide-map','guide-first','guide-first-power','guide-ryugu-route','lesson-12','lesson-14'])

// Introductions recorded earlier still answer “What is this?”.
const recorded={hopper:'guide-hopper',sieve:'guide-sieve',furnace:'guide-kiln',builder:'guide-builder',rover:'guide-rover',
 power:'guide-electric',schedule:'guide-electric',teachMenu:'guide-route',catalog:'lesson-14',build:'lesson-14',atlas:'guide-map'}
export function whatLine(id){
 if(!id)return
 const kind=id.replace(/\d+$/,'')
 return Object.hasOwn(whatLines,kind)?lineId('what-'+kind):recorded[kind]
}
const textOf=id=>calledLines[id]||lines[id]

// Which recording and which text belong to each part of an answer.
function parts(step){
 const id=step.id
 if(id.startsWith('goal-')){
  const how=step.how?[lineId(step.how,'how'),advice[step.how].how]:step.hint?[null,step.hint]:null
  return {say:[lineId(id),goalLines[id.slice(5)]],how}
 }
 const a=advice[id],how=step.how||id
 return {say:[lineId(id),a.say],
  how:advice[how].how?[lineId(how,'how'),advice[how].how]:step.wait?[lineId('fast'),phrases.fast]:step.hint?[null,step.hint]:null,
  why:a.why?[lineId(id,'why'),a.why]:advice[how].why?[lineId(how,'why'),advice[how].why]:null}
}

export function controlRoom(desk,detector,state={}){
 let view='',step,kind,index=0,shown=[],refusal,offer,last=-Infinity,closing=Infinity,turn=0,checked=-Infinity,said,lead=''
 const heard=new Map()
 const say=(now,...ids)=>{
  const list=ids.filter(Boolean)
  if(!list.length)return
  // Answer the call first, then speak. Not again during one conversation.
  if(now-last>90000)list.unshift(lineId(turn++%2?'call2':'call1'))
  last=now
  desk.answer(list)
 }
 function answer(now,next,what='next'){
  view='answer';step=next;kind=what;closing=Infinity;lead=''
  const {say:first,how,why}=parts(step),levels=['say',...(how?['how']:[]),...(why?['why']:[])]
  // Asked the same thing again: go on from where the last answer stopped.
  const topic=(state.aim||'')+step.id,before=heard.get(topic),level=before&&now-before.t<600000?Math.min(before.level+1,levels.length-1):0
  shown=levels.slice(0,level+1)
  heard.set(topic,{level,t:now})
  say(now,!level&&step.toward&&lineId(step.toward),({say:first,how,why})[shown.at(-1)][0])
 }
 function more(now,part){
  if(!step||shown.includes(part))return
  shown.push(part)
  heard.set((state.aim||'')+step.id,{level:part==='why'?2:1,t:now})
  say(now,parts(step)[part]?.[0])
 }
 const listed=(w,ctx)=>ideas(w,ctx.i,state.aim,ctx.bus)
 function next(w,ctx,now,at=0){
  const list=listed(w,ctx)
  index=at%list.length
  answer(now,list[index])
 }
 function trouble(w,ctx,now,at=0){
  const list=troubles(w,ctx.bus)
  if(!list.length){view='phrase';said='clear';step=undefined;closing=Infinity;say(now,lineId('clear'));return}
  index=at%list.length
  answer(now,list[index],'trouble')
 }
 function what(ctx,now){
  view='what';step=undefined;closing=Infinity;said=whatLine(ctx.subject)
  say(now,said)
 }
 function menu(now,spoken=true){
  view='menu';step=undefined;closing=Infinity
  if(spoken)say(now,lineId('ask'))
 }
 // The one thing most likely to be on the player's mind.
 function respond(w,ctx,now){
  if(refusal&&now-refusal.t<45000)return answer(now,{id:'refused',text:refusal.text},'refused')
  const list=troubles(w,ctx.bus),first=listed(w,ctx)[0]
  if(whatLine(ctx.subject)&&!ctx.subject.startsWith('rover')&&first.spot!==ctx.subject&&!list.some(a=>a.spot===ctx.subject)&&
   !heard.has('what:'+ctx.subject)){
   heard.set('what:'+ctx.subject,{t:now})
   return what(ctx,now)
  }
  return list.length?trouble(w,ctx,now):next(w,ctx,now)
 }
 function close(){view='';step=undefined;offer=undefined;closing=Infinity;desk.hush()}
 return {
  get open(){return !!view},
  get step(){return view==='answer'?step:undefined},
  get offer(){return offer},
  get talking(){return !!(view||offer)&&desk.talking},
  refused(text,now){refusal={text,t:now}},
  accepted(){refusal=undefined},
  close,
  // Leaving one world for another keeps nothing of the conversation.
  reset(nextDesk,nextState){desk=nextDesk;state=nextState;close();heard.clear();refusal=undefined;last=-Infinity},
  call(w,ctx,now){
   if(view)return close()
   const reason=offer
   offer=undefined
   detector.accept(now)
   if(reason==='offerSearch')return menu(now)
   // An offer is about the player's progress, not about what is selected.
   respond(w,reason?{...ctx,subject:undefined}:ctx,now)
  },
  press(action,w,ctx,now){
   const [cmd,value]=action.split(':')
   if(cmd==='yes'){this.call(w,ctx,now);return}
   if(cmd==='no'){offer=undefined;detector.decline(now);desk.answer([lineId('later')]);return}
   detector.input(now)
   if(cmd==='close')return close()
   if(cmd==='menu')return menu(now)
   if(cmd==='next'||cmd==='then')return next(w,ctx,now)
   if(cmd==='trouble')return trouble(w,ctx,now)
   if(cmd==='what')return what(ctx,now)
   if(cmd==='how'||cmd==='why')return more(now,cmd)
   if(cmd==='other')return kind==='trouble'?trouble(w,ctx,now,index+1):next(w,ctx,now,index+1)
   if(cmd==='aim'){
    if(value==='none')delete state.aim
    else if(Object.hasOwn(aims,value))state.aim=value
    return value==='none'?menu(now,false):next(w,ctx,now)
   }
  },
  // `now` is real time. Reading the advice again twice a second is enough.
  update(w,ctx,now){
   if(now>=closing)close()
   if(now-checked<500)return
   checked=now
   if(view==='answer'&&kind!=='refused'&&step){
    const list=kind==='trouble'?troubles(w,ctx.bus):state.aim&&!index?listed(w,ctx).slice(0,1):listed(w,ctx)
    if(!list.some(a=>a.id===step.id&&a.rover===step.rover)){
     // Done, by the player or by the machines. Say so and wait to be asked.
     said=step.wait?'done3':turn++%2?'done2':'done1'
     view='phrase';step=undefined;closing=now+14000;lead='done'
     last=now
     desk.answer([lineId(said)])
    }
   }
   if(view||ctx.mode==='call'){if(offer){offer=undefined;detector.accept(now)}return}
   const reason=detector.check(now,ctx)
   const chosen=reason&&(offer||({refused:'offerRefused',search:'offerSearch'}[reason]||(troubles(w,ctx.bus).length?'offerTrouble':'offerIdle')))
   if(chosen&&!offer)desk.answer([lineId(chosen)])
   if(offer&&!chosen)desk.hush() // the player has moved on
   offer=chosen
  },
  html(w,ctx,ui){
   const {D,button,key,ja,name}=ui
   const line=text=>'<p class="said">'+D(...text)+'</p>'
   const bars='<i class="level'+(this.talking?' on':'')+'" aria-hidden="true"><b></b><b></b><b></b><b></b></i>'
   const head='<header>'+bars+'<strong>'+D('Earth Control','地球管制')+'</strong>'+button('ask:close','×','',false,D('Close','閉じる'))+'</header>'
   const row=(...items)=>'<div class="replies">'+items.filter(Boolean).join('')+'</div>'
   const reply=(cmd,en,jp,style='')=>button('ask:'+cmd,D(en,jp),style)
   const others=reply('menu','Ask something else','別のことを聞く','quiet')
   if(!view)return offer?'<section class="offer">'+'<header>'+bars+'<strong>'+D('Earth Control','地球管制')+'</strong></header>'+line(phrases[offer])+
     row(reply('yes','Yes, please','お願いします','hot'),reply('no','I’m fine for now','いまは大丈夫'))+'</section>':
    button('call',bars+'<span>'+D('Ask Mission Control','管制室に聞く')+'</span><kbd>'+key('call')+'</kbd>','callButton')
   if(view==='menu'){
    const subject=whatLine(ctx.subject)
    return '<section>'+head+line(phrases.ask)+row(reply('next','What should I do next?','次に何をすればいい？'),reply('trouble','What has stopped?','何が止まっている？'),
      subject&&reply('what','What is this?','これは何？'))+
     '<h3>'+D('I want to…','やりたいことを伝える')+'</h3>'+row(...aimList(w).map(id=>reply('aim:'+id,aims[id][0],aims[id][1],state.aim===id?'sel':'')),
      state.aim&&reply('aim:none','No goal for now','決めずに進める','quiet'))+
     '<footer>'+button('firstSteps',D('First steps','はじめの一歩'))+button('guide',D('Field guide','案内'))+button('guideMode',D('Calls: ','声かけ：')+D(...guideModes[ctx.mode]))+'</footer></section>'
   }
   if(view==='what')return '<section>'+head+line(textOf(said))+row(reply('next','What should I do next?','次に何をすればいい？'),others)+'</section>'
   if(view==='phrase')return '<section'+(lead?' class="done"':'')+'>'+head+line(phrases[said])+
    row(reply('then',lead?'What’s next?':'What should I do next?',lead?'次は？':'次に何をすればいい？','hot'),others)+'</section>'
   const text=parts(step),extra=[]
   if(state.aim&&kind==='next'&&!index)extra.push('<small class="aim">'+D('Your goal: ','やりたいこと：')+D(aims[state.aim][0],aims[state.aim][1])+'</small>')
   let detail=''
   if(step.text)detail+='<p class="detail">'+step.text+'</p>'
   if(step.rover!=null&&w.rovers.length>1)detail+='<p class="detail">'+D('Mining rover ','採掘ローバー ')+String(step.rover+1).padStart(2,'0')+'</p>'
   if(step.kits)detail+='<p class="detail">'+D('Still missing: ','まだ無い物：')+step.kits.map(name).join(D(', ','、'))+'</p>'
   if(step.kit)detail+='<p class="detail">'+D('Needed from Earth: ','地球から必要な物：')+itemName(step.kit,ja)+'</p>'
   if(ui.away?.(step))detail+='<p class="detail">'+D('That button is one of the detailed screens. “Where is it?” opens the page for you.','このボタンは「詳細」の画面にあります。「どこ？」を押すと、その画面を開きます。')+'</p>'
   const has=part=>shown.includes(part)&&text[part]
   const job=ui.handOver?.(step)
   const list=kind==='trouble'?troubles(w,ctx.bus).length:kind==='refused'?0:listed(w,ctx).length
   return '<section>'+head+extra.join('')+(step.toward?line(phrases[step.toward]):'')+line(text.say[1])+detail+(has('how')?line(text.how[1]):'')+(has('why')?line(text.why[1]):'')+
    row(text.how&&!has('how')&&reply('how','How do I do that?','どうやるの？','hot'),
     job&&button('easy:start:'+job,D('Leave it to us','おまかせで進める')),
     (step.spot||step.ring)&&reply('where','Where is it?','どこ？'),
     has('how')&&step.open&&reply('open',...openLabel(step),'hot'),
     text.why&&!has('why')&&reply('why','Why?','なぜ？'),
     kind==='refused'&&reply('next','What should I do next?','次に何をすればいい？'),
     list>1&&reply('other',kind==='trouble'?'What else has stopped?':'Another idea',kind==='trouble'?'ほかに止まっている物は？':'ほかの案'),
     others)+'</section>'
  }
 }
}
const openLabel=({open})=>open.startsWith('retryOne')?['Restart','再始動する']:open==='m:build'?['Open Build','建設を開く']:open==='atlas'?['Open the map','地図を開く']:
 open.startsWith('findMachine')?['Select it','選んで見る']:['Open the page','画面を開く']
