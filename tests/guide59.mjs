// Earth Control on call: what it advises, when it may speak first, and how
// much it says.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {init,command,advanceTicks,quote,future} from '../src/sim.mjs'
import {fieldLaunch} from '../src/field.mjs'
import {presets} from '../src/manifest.mjs'
import {advice,calledLines,goalLines,phrases} from '../src/advice-text.mjs'
import {aimList,ideas,troubles,underWay,material,growth,haulage,supply,energy} from '../src/advice.mjs'
import {lostDetector,limits} from '../src/lost.mjs'
import {controlRoom,guideModes,lessons,whatLine} from '../src/control-room.mjs'
import {radioDesk,lines,voiceIds} from '../src/control-voice.mjs'
import {bindings,defaults,trackStep} from '../src/console-ui.mjs'
import {contracts} from '../src/contracts.mjs'
import {vorbisSeconds} from '../tools/voice-length.mjs'
import {readFileSync} from 'node:fs'

const launch=preset=>fieldLaunch(init({...presets.standard,realism:{preset}}))
const ids=list=>list.map(a=>a.id)

// Every sentence is one the player can take in at once, in both languages.
for(const [id,[en,ja]] of Object.entries(calledLines)){
 assert.ok(en&&ja,id)
 if(id!=='ask-welcome')assert.ok(ja.length<=62&&en.length<=130,id+' '+ja.length+' '+en.length)
 // Keys can be rebound, and readings change while a line is being spoken.
 assert.ok(!/\d|kWh|Cr\b/.test(en+ja),id)
 assert.ok(voiceIds.includes(id),id)
}
for(const [id,a] of Object.entries(advice))assert.ok(a.say,id)

// The material loop, from the received state alone and without changing it.
for(const preset of ['intro','standard','realistic']){
 const w=launch(preset),before=JSON.stringify(w)
 assert.deepEqual(troubles(w),[])
 const list=ideas(w)
 assert.equal(list[0].id,'dig')
 assert.equal(new Set(ids(list)).size,list.length)
 for(const aim of aimList(w))for(const s of ideas(w,0,aim))assert.ok(advice[s.id]||goalLines[s.id.replace('goal-','')],aim+' '+s.id)
 assert.equal(underWay(w),false)
 assert.equal(JSON.stringify(w),before)
}
{
 const w=launch('intro'),run=s=>advanceTicks(w,s*30)
 command(w,'field',[0,{kind:'dig',x:-1,y:-5},false],0)
 run(5)
 assert.equal(material(w).id,'digging');assert.equal(underWay(w),true)
 run(60)
 assert.equal(material(w).id,'unload');assert.equal(underWay(w),false)
 command(w,'field',[0,{kind:'unload'},false],0)
 run(3)
 assert.equal(material(w).id,'unloading')
 run(120)
 assert.equal(material(w).id,'sieveOn')
 command(w,'configure',['sieve',1,'all'])
 run(60)
 assert.equal(material(w).id,'sieveWait');assert.equal(underWay(w),true)
 run(3000)
 assert.equal(material(w).id,'frame')
 let place
 const f=future(w)
 for(const c of f.cells)for(let d=0;d<4&&!place;d++)if(!quote(f,c.id,d,1,'').err)place=[c.id,d]
 command(w,'request',[place[0],place[1],1,''])
 run(100)
 assert.equal(material(w).id,'building')
 run(20000)
 assert.ok(w.accounts.paid.frame)
 // With an empty frame, the rover workshop is the next thing to fit.
 const kit=growth(w,0)
 assert.equal(kit.id,'kit');assert.deepEqual(kit.kits,['belt','coil','fab'])
 assert.ok(ids(ideas(w)).includes('kit'))
 // Without one, the same wish leads back to the soil, and says why.
 const bare=launch('intro')
 assert.deepEqual([growth(bare,0).id,growth(bare,0).toward],['dig','towardRover'])
}
// Haulage, supplies and power follow what has been reported.
{
 const w=launch('realistic')
 assert.equal(haulage(w,0).id,'record')
 w.teaching={recording:{i:0,steps:[]}};assert.equal(haulage(w,0).id,'recording')
 w.teaching={tape:[{op:'down'}]};assert.equal(haulage(w,0).id,'replay')
 w.teaching.run={i:0,pc:0,laps:0};assert.equal(haulage(w,0).id,'replaying')
 delete w.teaching
 assert.equal(supply(w).id,'order')
 w.order={items:{film:1},left:9};assert.equal(supply(w).id,'flight')
 w.order=null;w.landers.push({items:{film:1},x:0,y:-60});assert.equal(supply(w).id,'fetch')
 w.landers[0].items={film:0};assert.equal(supply(w).id,'order')
 w.landers.length=0
 assert.equal(energy(w,0).id,'film')
 w.cargo.film=0;assert.equal(energy(w,0).id,w.equipment.reactor?'reactor':'powerOk')
 w.equipment.reactor=1;assert.equal(energy(w,0).id,'reactor')
 w.fission={work:{phase:'load'}};assert.equal(energy(w,0).id,'reactorWork')
}
// Trouble goes first, worst first, and one rover is named once.
{
 const w=launch('realistic'),r=w.rovers[0]
 r.kwh=.1;assert.deepEqual(ids(troubles(w)),['roverLow'])
 r.kwh=0;assert.deepEqual(ids(troubles(w)),['roverEmpty'])
 r.kwh=1;r.stalled={x:0,y:0};assert.deepEqual(ids(troubles(w)),['roverStuck'])
 r.damage=1;assert.deepEqual(ids(troubles(w)),['roverBroken'])
 r.damage=0;delete r.stalled
 w.policy={...w.policy,rover0:{rank:1,when:'off'}};assert.deepEqual(ids(troubles(w)),['roverOff'])
 delete w.policy.rover0
 w.jobs.push({stuck:true,phase:'out',p:1,who:0});assert.equal(troubles(w)[0].id,'jobStuck');w.jobs.length=0
 w.tip=true;assert.deepEqual(ids(troubles(w)),['tip'])
}
// Each later goal that the guide can name has a spoken sentence.
{
 const w=launch('intro'),named=new Set()
 Object.assign(w.equipment,{mre:1,glassworks:1,coater:1,earthPod:1})
 for(let next=trackStep(w);next;next=trackStep(w)){
  assert.ok(goalLines[next.id],next.id)
  named.add(next.id)
  w.accounts.paid[next.id]={t:0,cr:0}
 }
 assert.deepEqual(Object.keys(goalLines).filter(id=>!named.has(id)),['rotation'])
 for(const c of contracts)w.accounts.paid[c.id]={t:0,cr:0}
 w.made=1
 assert.ok(ids(ideas(w)).includes('free'))
}

// Silent for as long as the player is doing something.
{
 const d=lostDetector(0),state={busy:false,speed:1}
 let t=0
 for(;t<600000;t+=500){if(t%20000===0)d.input(t);assert.equal(d.check(t,state),undefined)}
 // Orders under way are not hesitation, even without a single input.
 for(const end=t+600000;t<end;t+=500)assert.equal(d.check(t,{busy:true,speed:1}),undefined)
}
// Three refused orders in a row, unless one was accepted between them.
{
 const d=lostDetector(0)
 for(const t of [50000,55000]){d.refuse(t);assert.equal(d.check(t,{}),undefined)}
 d.order(56000);d.refuse(60000);assert.equal(d.check(60000,{}),undefined)
 d.refuse(61000);d.refuse(62000);assert.equal(d.check(62000,{free:false}),undefined)
 assert.equal(d.check(62500,{}),'refused')
 // An order during the offer shows that the player found the way.
 d.order(63000);assert.equal(d.check(63500,{}),undefined)
}
// Looking into one page after another without giving an order.
{
 const d=lostDetector(0)
 d.input(49000)
 for(let i=0;i<limits.places;i++){assert.equal(d.check(50000+i*4000,{}),undefined);d.visit(50000+i*4000,'page:'+i)}
 assert.equal(d.check(50000+limits.places*4000,{}),'search')
 const same=lostDetector(0)
 for(let i=0;i<20;i++)same.visit(50000+i*1000,'page:'+i%3)
 assert.equal(same.check(71000,{}),undefined)
}
// Idle, sooner before the first order. Each ignored offer doubles the wait.
{
 const d=lostDetector(0),offers=[]
 let shown
 for(let t=0;t<4*3600000;t+=1000){
  const reason=d.check(t,{})
  if(reason&&!shown)offers.push(t)
  shown=reason
 }
 assert.ok(offers[0]>=limits.firstIdle&&offers[0]<limits.firstIdle+2000)
 const gaps=offers.slice(1).map((t,i)=>t-offers[i])
 assert.ok(gaps.every((g,i)=>!i||g>=Math.min(gaps[i-1],limits.longest)),gaps.join())
 assert.ok(gaps[0]>=2*limits.rest&&gaps.at(-1)>=limits.longest)
 const no=lostDetector(0)
 assert.equal(no.check(45000,{}),'idle');no.decline(46000)
 assert.equal(no.check(46000+limits.declined-1000,{}),undefined)
 // Being left alone after one kind of offer does not hide another reason.
 for(const t of [700000,701000,702000])no.refuse(t)
 assert.equal(no.check(703000,{}),'refused')
 const fast=lostDetector(0)
 for(let t=50000;t<74000;t+=1000){fast.input(t);assert.equal(fast.check(t,{speed:100}),undefined)}
 fast.input(76000);assert.equal(fast.check(76000,{speed:100}),'idle')
}

// The conversation. A recorder stands in for the sound card.
function studio(){
 const said=[],sound={speaking:false,say(id){said.push(id);this.speaking=true;return true},silence(){this.speaking=false},hold(){}}
 return {said,sound}
}
const ui=ja=>({D:(en,jp)=>ja?jp:en,ja,button:(k,s)=>'<button data-key="'+k+'">'+s+'</button>',key:()=>'Y',name:String})
{
 const w=launch('intro'),{said,sound}=studio(),desk=radioDesk(sound,true,()=>'ja',w.operator),detector=lostDetector(0)
 const room=controlRoom(desk,detector,w.operator),ctx={i:0,mode:'lost',free:true,busy:false,speed:1}
 const settle=now=>{for(let i=0;i<4;i++){sound.speaking=false;desk.update(null,now)}}
 const text=()=>room.html(w,ctx,ui(true)),keys=()=>[...text().matchAll(/data-key="([^"]+)"/g)].map(m=>m[1])
 assert.deepEqual(keys(),['call'])
 // One sentence first. How and why only after a question.
 room.call(w,ctx,1000);settle(1000)
 assert.deepEqual(said,['ask-call1','ask-dig'])
 assert.ok(text().includes(advice.dig.say[1])&&!text().includes(advice.dig.how[1])&&!text().includes(advice.dig.why[1]))
 room.press('how',w,ctx,3000);settle(3000)
 assert.equal(said.at(-1),'ask-dig-how');assert.ok(text().includes(advice.dig.how[1])&&!text().includes(advice.dig.why[1]))
 assert.ok(!keys().includes('ask:how'))
 room.press('why',w,ctx,5000);settle(5000);assert.equal(said.at(-1),'ask-dig-why')
 // The advice does not wait for the panel. The player just does it.
 command(w,'field',[0,{kind:'dig',x:-1,y:-5},false],0);advanceTicks(w,60)
 room.update(w,ctx,7000);settle(7000)
 assert.match(said.at(-1),/^ask-done/);assert.ok(text().includes('次は？')&&!text().includes(advice.digging.say[1]))
 room.update(w,ctx,9000);assert.equal(room.open,true)
 room.update(w,ctx,7000+15000);assert.equal(room.open,false)
 // Asked about the same thing again, it goes on from there.
 advanceTicks(w,1800);const count=said.length
 room.call(w,ctx,30000);settle(30000);assert.equal(said.at(-1),'ask-unload')
 room.call(w,ctx,31000);assert.equal(room.open,false)
 room.call(w,ctx,32000);settle(32000);assert.equal(said.at(-1),'ask-unload-how')
 assert.equal(said.filter(id=>id==='ask-unload').length,1)
 assert.ok(!said.slice(count).some(id=>id.startsWith('ask-call')))
 // The player says what they are after.
 room.press('menu',w,ctx,40000)
 assert.ok(aimList(w).every(id=>keys().includes('ask:aim:'+id)))
 room.press('aim:haul',w,ctx,41000);settle(41000)
 assert.equal(said.at(-1),'ask-record');assert.equal(w.operator.aim,'haul')
 room.press('aim:none',w,ctx,42000);assert.equal(w.operator.aim,undefined)
 room.press('trouble',w,ctx,43000);settle(43000);assert.equal(said.at(-1),'ask-clear')
 room.press('close',w,ctx,44000)
 // A machine that is selected is explained once, then the advice goes on.
 room.call(w,{...ctx,subject:'battery'},50000);settle(50000);assert.equal(said.at(-1),'ask-what-battery')
 room.press('close',w,ctx,51000)
 room.call(w,{...ctx,subject:'battery'},52000);settle(52000);assert.notEqual(said.at(-1),'ask-what-battery')
 room.press('close',w,ctx,53000)
 // A refused order is what the next call is about.
 room.refused('急すぎます。',60000);room.call(w,ctx,61000);settle(61000)
 assert.equal(said.at(-1),'ask-refused');assert.ok(text().includes('急すぎます。'))
 room.press('close',w,ctx,62000);room.accepted()
 for(const en of [false,true])for(const step of ['menu','next','trouble']){
  room.press(step,w,ctx,63000)
  assert.ok(!/undefined|NaN|=>/.test(room.html(w,ctx,ui(en))),step)
 }
}
// An offer is one line and two buttons. It leaves by itself, and never comes
// when the player only wants to call.
{
 const w=launch('intro'),{said,sound}=studio(),desk=radioDesk(sound,true,()=>'ja',w.operator)
 const ctx={i:0,mode:'lost',free:true,busy:false,speed:1}
 const room=controlRoom(desk,lostDetector(0),w.operator)
 room.update(w,ctx,41000)
 assert.equal(room.offer,'offerIdle');assert.deepEqual(said,['ask-offerIdle'])
 assert.ok(room.html(w,ctx,ui(true)).includes('いまは大丈夫'))
 for(let t=42000;t<100000;t+=500)room.update(w,ctx,t)
 assert.equal(room.offer,undefined);assert.equal(said.length,1)
 const quiet=studio(),calm=controlRoom(radioDesk(quiet.sound,true,()=>'ja',launch('intro').operator),lostDetector(0),{})
 for(let t=0;t<3600000;t+=1000)calm.update(w,{...ctx,mode:'call'},t)
 assert.deepEqual(quiet.said,[])
 const stopped=controlRoom(desk,lostDetector(0),{})
 w.rovers[0].stalled={x:0,y:0};stopped.update(w,ctx,41000);assert.equal(stopped.offer,'offerTrouble')
 stopped.press('yes',w,ctx,42000);assert.equal(stopped.step.id,'roverStuck')
}
// An answer goes before waiting reports, and does not use them up.
{
 const {said,sound}=studio(),state={seen:{},spoken:[],pending:[]},desk=radioDesk(sound,true,()=>'en',state)
 desk.introduce('guide-landing');desk.answer(['ask-call1','ask-clear']);desk.update(null,0)
 assert.deepEqual(said,['ask-call1']);assert.equal(desk.talking,true)
 sound.speaking=false;desk.update(null,2000);assert.equal(said.at(-1),'ask-clear')
 sound.speaking=false;desk.update(null,4000);assert.equal(said.at(-1),'guide-landing')
 assert.equal(desk.talking,false)
 assert.deepEqual(state.spoken,['guide-landing'])
 sound.speaking=false;desk.answer(['ask-clear']);assert.equal(said.at(-1),'ask-clear')
}
// Explanations are held back by default. Reports never are.
assert.ok([...lessons].every(id=>lines[id]))
for(const id of ['event-power-low','event-night','guide-landing','guide-spill','guide-ryugu-loss','battery-01','ask-welcome'])assert.ok(!lessons.has(id),id)
assert.deepEqual(Object.keys(guideModes),['lost','call','all'])
for(const id of ['hopper','sieve','furnace','builder0','rover3','generator','battery','lander','dock','production','fleet','earth','ops','power','atlas','build'])
 assert.ok(lines[whatLine(id)],id)
assert.equal(whatLine('settings'),undefined)
assert.equal(new Set(Object.values(defaults)).size,Object.keys(bindings).length)
assert.equal(defaults.call,'KeyY')

// Recordings, where they exist, are whole and short.
let takes=0
for(const id of Object.keys(calledLines))for(const path of ['','en/']){
 const file='src/audio/voice/'+path+id+'.ogg'
 if(!existsSync(file))continue
 const seconds=vorbisSeconds(readFileSync(file))
 assert.ok(seconds>.5&&seconds<(id==='ask-welcome'?20:13),file+' '+seconds)
 takes++
}
console.log('ok guide59 · '+takes+' of '+2*Object.keys(calledLines).length+' takes')
