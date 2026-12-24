import script from './audio/voice-script.json' with {type:'json'}
import {takeKey} from './sound.mjs'
import {predictSlide} from './slide-warning.mjs'
import {calledLines} from './advice-text.mjs'

// Keep the delivered Japanese script intact. New takes can be added in
// either language independently, without modifying the supplied audio.
const english={
 'opening-01':'Earth Control here. We’re about to launch the first flight of the Lunar Robot Factory project.',
 'opening-02':'Liftoff confirmed. All systems nominal.',
 'opening-03':'We’re on course for the Moon. Another 380,000 kilometres to go. We’ll arrive in about three days.',
 'opening-04':'We’re headed for a ridge near the Moon’s south pole where the Sun almost never sets. Down in the nearby valleys, ice lies in places that haven’t seen sunlight for billions of years.',
 'opening-05':'Beginning our descent. From here on, the robots will follow your orders. I’ll be watching from Earth all the way.',
 'opening-06':'Touchdown confirmed. We’re receiving a signal from the surface. Welcome to the Moon.',
 'lesson-01':'First, let’s look around. Drag on the screen to move the camera. You should see a collector in front of the open bay.',
 'lesson-02':'That’s Collector Zero One. Click to select it. You’ll see its load and power status.',
 'lesson-03':'Let’s take it for a drive. Select Drive. You decide where to go.',
 'lesson-04':'I’ve marked A on the ground. That’s where we’ll start digging. Give the vehicle a destination and it will drive there and stop.',
 'lesson-05':'We’re here. Lower the digging tool. Lowering it alone won’t pick anything up.',
 'lesson-06':'Drive forward to B to scoop up the soil. We call it regolith. This fine layer covers the Moon, and we’ll use it to make all our building materials.',
 'lesson-07':'That’s enough soil. Lift the tool. If you leave it down, you’ll keep digging as you drive.',
 'lesson-08':'Now take the soil back to base. H marks the hopper. Drive up to it and stop just in front.',
 'lesson-09':'This part matters. Align the vehicle so the bin is directly over the hopper. If it’s off centre, you’ll spill soil.',
 'lesson-10':'Good position. Tip the bin. Lunar gravity is one sixth of Earth’s, so the soil falls slowly.',
 'lesson-11':'The soil is in. Next we’ll sieve out the larger rocks, leaving fine grains for sintering. Check the power draw before you start the sieve.',
 'lesson-12':'Sieving takes time. The clock here runs at the same speed as on Earth. While you wait, you can fast-forward at the top of the screen.',
 'lesson-13':'The material is ready. Time to build. Open Build.',
 'lesson-14':'You decide where to extend the base and in which direction. Before you place a part, you’ll see the materials and power it needs and the slope of the ground.',
 'lesson-15':'Confirm the position, then choose who will assemble it. Heating the grains to bond them into a part is called sintering.',
 'lesson-16':'The kiln draws a lot of power. Open Base power at the top. You’ll see who generates and uses electricity, and when you could run short.',
 'lesson-17':'Now we wait. Speed up the clock. You’re about to extend the base by one cell using only lunar soil.',
 'lesson-done':'Connection confirmed. Congratulations! That’s your first part made on the Moon instead of shipped from Earth. The base is yours now. If you need help, open the field guide at any time.',
 'event-power-low':'Control here. The base is short of power. Open Base power and decide what to switch off.',
 'event-spill':'Some soil spilled. Align the bin and try again. The spilled soil is still on the ground.',
 'event-night':'Control here. We’ll be in shadow soon. Check your power reserves.',
 'event-supply':'Supply flight touchdown confirmed. Please give the unloading orders.',
 'event-teach':'Thanks for making all those trips. Let’s teach the machine. Show it the route once and the controller can repeat it.',
 'guide-rover':'Drive this rover yourself or left-click the ground and choose Move here.',
 'guide-delay':'Radio commands take about 1.3 seconds to reach the Moon. The dashed marker is a prediction.',
 'guide-bucket':'The blade cuts the ground and a screw carries the soil into the tray. The cut stays as a trench.',
 'guide-hopper':'The glowing grate is the hopper that receives soil. The rover can line up the tray for you.',
 'guide-sieve':'The sieve sorts soil by grain size. The fine grains can be sintered into parts.',
 'guide-kiln':'Heat bonds the grains in this furnace. Its power draw is shown here.',
 'guide-builder':'This robot carries and fastens parts. It travels on connected rails.',
 'guide-electric':'The battery covers shortages. You can choose which machines get power first.',
 'guide-route':'Show the controller once and it learns your route and actions. A changed surface can change the outcome.',
 'guide-map':'There are sunlit ridges and valleys no light reaches. Use the map to look into any place that interests you.',
 'guide-slide':'The wheels are stopped, but the rover is sliding downhill.',
 'guide-spill':'Some soil missed the hopper and remains where it landed.',
 'guide-landing':'Supply flight touchdown confirmed. The cargo is still aboard.',
 'guide-welcome':'Earth Control here. We have your signal from the surface. From here on, the choices are yours: where to go and what to build. If something is unclear, select the thing you are curious about or open the guide.',
 'battery-01':'Mining rover 01 has 20% battery remaining.',
 'battery-02':'Mining rover 02 has 20% battery remaining.',
 'battery-03':'Mining rover 03 has 20% battery remaining.',
 'battery-04':'Mining rover 04 has 20% battery remaining.',
 'battery-05':'Mining rover 05 has 20% battery remaining.',
 'battery-06':'Mining rover 06 has 20% battery remaining.',
 'battery-07':'Mining rover 07 has 20% battery remaining.',
 'battery-08':'Mining rover 08 has 20% battery remaining.',
 'battery-09':'Mining rover 09 has 20% battery remaining.',
 'battery-any':'A mining rover has 20% battery remaining.'
}
export const lines={
 ...Object.fromEntries(script.lines.map(({id,text})=>[id,[english[id],text]])),
 ...calledLines,
 'guide-first':['Unsure where to start? Select a mining rover and right-click the ground to dig. Right-click the hopper to unload the soil for the sieve.','迷ったら、まず採掘ローバーを選んで、地面を右クリックして砂を掘ってみましょう。ホッパーを右クリックして砂を降ろすと、ふるいにかけられます。'],
 'guide-first-power':['Unsure where to start? Open Base power to check what your lander can run. The field guide shows where each machine fits in.','迷ったら、まず「基地の電力」を開いて、最初の便の電気で何が動かせるか見てみましょう。機械の役割は案内でも確認できます。'],
 'guide-seed':['Control here. A full set of Moon-built machines is ready. Run it as its own workshop, and two workshops can do two different jobs at once. Where you start is up to you.','管制です。月で作った設備が、一式そろいました。独立した工場にすると、二つの工場で別々の仕事を同時に進められます。どこから試すかは、お任せします。'],
 'guide-ryugu-route':['Earth Control here. Try different departure dates on the chart to compare payloads and fuel needs.','こちら地球管制です。図で出発日を動かすと、運べる重さや必要な燃料を比べられます。'],
 'guide-ryugu-launch':['We’ve confirmed departure for Ryugu. We’ll keep receiving reports from the lunar base during the flight.','リュウグウへの出発を確認しました。飛行中も、月の基地からの報告はここに届きます。'],
 'guide-ryugu-arrival':['We’ve received the first report from above Ryugu. The map also shows our estimate of the spacecraft’s current position.','リュウグウの上空から、最初の報告が届きました。地図には、報告をもとに推定した現在の位置も出ています。'],
 'guide-ryugu-touch':['We’ve confirmed contact with the surface. Even the push from digging can lift the spacecraft off the ground here.','地表に触れたのを確認しました。ここでは、地面を掘る反動だけでも機体が浮きます。'],
 'guide-ryugu-home':['We’ve confirmed touchdown on the Moon. A mining rover with a lifting arm can carry the sealed pod to the store.','月面への着陸を確認しました。密閉容器は、腕のある採掘ローバーで倉庫まで運べます。'],
 'guide-ryugu-loss':['Earth Control here, we’ve lost the spacecraft. You can check its last known status in the flight record.','こちら地球管制、機体を失いました。最後に分かった状況を遠征の記録で確認できます。']
}
// The old guided sequence is retained for comparison tests only. Two of
// its explanations are still used independently in free exploration.
export const voiceIds=Object.keys(lines).filter(id=>
 id.startsWith('lesson-')?['lesson-12','lesson-14'].includes(id):
 !['guide-slide','event-teach','event-supply','event-spill'].includes(id))
export function batteryMessage(i){
 const id=String(i+1).padStart(2,'0')
 return ['Mining rover '+id+' has 20% battery remaining.','採掘ローバー '+id+' の電池が残り 20% です。']
}
export const lessonId=step=>'lesson-'+String(step+1).padStart(2,'0')
export const hintDue=(now,last)=>now-last>=60000
const lengths=typeof __LENGTHS__==='undefined'?{}:__LENGTHS__

const batteryTake=i=>i<9?'battery-'+String(i+1).padStart(2,'0'):'battery-any'
const take=id=>id.startsWith('lowBattery:')?batteryTake(+id.slice(11)):id

// v36 kept first-use prompts and its unfinished guide queue alongside
// the world. Earlier event playback was not stored. Recover low-battery
// crossings only from the received ledger, never from an unsent report.
export function legacyOperator(introductions,pending,history=[]){
 const seen={},waiting=[]
 for(const id of Array.isArray(pending)?pending:[]){
  if(voiceIds.includes(id)&&introductions?.[id]&&!waiting.includes(id))waiting.push(id)
 }
 for(const id of voiceIds)if(introductions?.[id]&&!waiting.includes(id))seen[id]=true
 for(const e of history)if(e.type==='lowBattery')seen[batteryTake(+e.id.slice(5))]=true
 return {seen,spoken:Object.keys(seen),pending:waiting}
}

// 'seen' covers first presentation even when muted or unrecorded. 'spoken'
// records which actual takes were requested. Save just the unstarted queue,
// so reloading during a clip cannot play that clip from the beginning.
export function radioDesk(sound,explore=false,language=()=> 'ja',state={seen:{},spoken:[],pending:[]}){
 const events=operatorEvents(explore),queue=state.pending
 let lesson,active,until=0,lastAction=0,heldAt,historyLength
 // Answers the player asked for. They are not part of the mission's record,
 // may be heard again, and go before anything that is still waiting.
 let asked=[],answering=false
 function speak(){
  while(asked.length&&!sound.speaking)answering=sound.say(asked.shift(),language())!==false
 }
 const valid=id=>typeof id==='string'&&id!=='guide-slide'&&
  (Object.hasOwn(lines,id)||/^lowBattery:\d+$/.test(id))
 const fresh=id=>valid(id)&&!state.seen[take(id)]&&!state.spoken.includes(take(id))
 function present(id){
  if(!fresh(id))return false
  const key=take(id)
  state.seen[key]=true
  if(sound.say(key,language())!==false)state.spoken.push(key)
  return true
 }
 function enqueue(id){
  if(!fresh(id)||queue.some(item=>valid(item)&&take(item)===take(id)))return
  if(id.startsWith('lowBattery:'))queue.unshift(id)
  else queue.push(id)
 }
 function instruct(id,now){
  lesson=id
  lastAction=heldAt??now
  if(!id){if(!active)sound.silence();return}
  active=undefined
  present(id)
 }
 return {
  introduce:enqueue,present,
  answer(ids){
   asked=ids.filter(id=>Object.hasOwn(lines,id))
   if(active){
    // Finish an interrupted report on screen, without its voice.
    if(sound.speaking)sound.silence()
   }else sound.silence()
   answering=false
   if(heldAt==null)speak()
  },
  hush(){
   asked=[]
   if(answering)sound.silence()
   answering=false
  },
  get speaking(){return !!sound.speaking||queue.length>0||!!active},
  get talking(){return heldAt==null&&(asked.length>0||answering&&!!sound.speaking)},
  // The player has already done what this prompt explains.
  dismiss(id){
   if(!fresh(id))return
   const at=queue.indexOf(id)
   if(at>=0)queue.splice(at,1)
   state.seen[take(id)]=true
  },
  get warnings(){return events.warnings},
  get pending(){return [...(active?[active]:[]),...queue]},
  observe(w,notices,now,expedition,slides){
   const reports=events(w,notices,now,slides)
   for(const report of reports)enqueue(report.type)
   // Only read newly received entries. A long accelerated batch can report
   // more than one battery crossing, including vehicles out of view.
   const n=w.history?.length||0
   for(let k=historyLength??0;k<n;k++){
    const event=w.history[k]
    if(event.type==='lowBattery'&&(historyLength!=null||notices))enqueue('lowBattery:'+event.id.slice(5))
   }
   historyLength=n
   return reports
  },
  input(now){lastAction=heldAt??now},
  hold(on,now){
   if(on)heldAt??=now
   else if(heldAt!=null){
    if(active)until+=now-heldAt
    lastAction+=now-heldAt
    heldAt=undefined
   }
   sound.hold(on)
  },
  update(step,now,replay=false){
   const id=step==null?undefined:lessonId(step)
   if(lesson!==id||replay)instruct(id,now)
   if(heldAt==null){
    if(asked.length)speak()
    if(answering&&!sound.speaking&&!asked.length)answering=false
    if(active&&now>=until&&(answering||!sound.speaking))active=undefined
    while(!active&&queue.length&&!sound.speaking&&!answering){
     const next=queue.shift()
     if(!present(next))continue
     active=next
     const key=take(active)
     until=now+1000*(lengths[takeKey(key,language())]||lengths[key]||8)
    }
   }
   const text=active?.startsWith('lowBattery:')?batteryMessage(+active.slice(11)):lines[active]
   return {id,active,text,hint:hintDue(heldAt??now,lastAction)}
  }
 }
}

// Compare consecutive *received* readings. Do not inspect undisclosed events
// on the Moon, or replay an old alarm on loading a save.
export function operatorEvents(explore=false){
 let last,spillBase=[],sliding=[],dump=[],checked=[]
 const sent=new Map()
 const warnings=new Map()
 function observe(w,notifications=[],now=performance.now(),slides=[]){
  const frame=!!w.accounts.paid.frame,light=w.sun.vis,powerShare=w.grid,ships=w.landers.length
  const result=[]
  function add(type,where='base:base'){
   if((!explore||type==='event-night'||type==='event-power-low'||type==='guide-slide')&&
      now-(sent.get(type)??-Infinity)<60000)return
   sent.set(type,now)
   result.push({type,where,t:w.t})
  }
  if(last){
   const has=type=>notifications.some(e=>e.type===type)
   if(!explore&&!last.frame&&frame){
    const c=w.cells.find(c=>c.id&&!c.packedFeed)
    add('lesson-done',c?'cell:'+c.id:'base:base')
    add('event-teach','rover:0')
   }
   if(has('power')||last.grid===1&&powerShare<1&&!w.tip)add('event-power-low')
   if(last.light>=.98&&light<.98||has('dusk')&&last.light>=.98)add('event-night')
   if(ships>last.ships||explore&&has('arrival'))add(explore?'guide-landing':'event-supply','lander:'+(ships-1))
  }
  w.rovers.forEach((r,i)=>{
   const spilled=r.spilled||0
   if(explore){
    const sample=slides[i],start=sample||r.sliding&&!sliding[i]
    if(start||r.sliding&&w.t-checked[i]>=.5){
     checked[i]=w.t
     const prediction=sample?sample.prediction:predictSlide(w,i)
     const warning=prediction?.reasons.length>0
     const event={type:warning?'slideDanger':'guide-slide',where:'rover:'+i,i,t:sample?.t??w.t,prediction}
     const key=event.type+i+(warning?prediction.reasons.join():'')
     // An ordinary notice must never suppress a new collision warning.
     const changed=warning&&warnings.get(i)?.prediction.reasons.join()!==prediction.reasons.join()
     if(warning)warnings.set(i,{...event,until:now+5000})
     else warnings.delete(i)
     if(last&&(changed||start)&&now-(sent.get(key)??-Infinity)>=60000){
      sent.set(key,now)
      result.push(event)
     }
    }else if(!r.sliding&&now>=warnings.get(i)?.until)warnings.delete(i)
    if(spilled>(spillBase[i]??spilled)&&!dump[i]){
     add('guide-spill','rover:'+i)
     dump[i]=true
    }
    if(!r.tipping)dump[i]=false
    sliding[i]=!!r.sliding
    spillBase[i]=spilled
    return
   }
   if(spilled-(spillBase[i]??spilled)>=10){
    add('event-spill','rover:'+i)
    spillBase[i]=spilled
   }
   if(!r.tipping||spillBase[i]==null)spillBase[i]=spilled
  })
  last={frame,light,grid:powerShare,ships}
  return result
 }
 observe.warnings=warnings
 return observe
}
