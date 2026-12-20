import script from './audio/voice-script.json' with {type:'json'}

// Recorded lines are Japanese. Battery alerts for rovers 01 to 09 have their
// own takes; a build without them falls back to a device voice.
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
 'guide-rover':'Drive this rover yourself or point to a destination on the ground.',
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
export const lines=Object.fromEntries(script.lines.map(({id,text})=>[id,[english[id],text]]))
export function batteryMessage(i){
 const id=String(i+1).padStart(2,'0')
 return ['Mining rover '+id+' has 20% battery remaining.','採掘ローバー '+id+' の電池が残り 20% です。']
}
export const lessonId=step=>'lesson-'+String(step+1).padStart(2,'0')
export const hintDue=(now,last)=>now-last>=60000
const lengths=typeof __LENGTHS__==='undefined'?{}:__LENGTHS__

// One channel. In free exploration an introduction never interrupts another.
export function radioDesk(sound,explore=false,language=()=> 'ja'){
 const events=operatorEvents(explore),queue=[]
 const spoken=new Set()
 let expeditionId
 let lesson,active,until=0,lastAction=0,heldAt,historyLength
 const enqueue=id=>{
  if(id.startsWith('guide-ryugu-')&&!lengths[id])return
  if(id===active||queue.includes(id))return
  if(id.startsWith('lowBattery:'))queue.unshift(id)
  else if(lines[id])queue.push(id)
 }
 function instruct(id,now){
  lesson=id
  lastAction=heldAt??now
  if(!id){if(!active)sound.silence();return}
  active=undefined
  sound.say(id)
 }
 return {
  introduce:enqueue,
  get pending(){return [...(active?[active]:[]),...queue]},
  observe(w,notices,now,expedition=false){
   // During a multi-year expedition many independent lunar nights can
   // trigger the same line. Keep each incident in the log, speak it once.
   const mission=expedition?w.ryuguReport?.mission.id:undefined
   if(mission!=null&&mission!==expeditionId){
    expeditionId=mission
    spoken.clear()
   }
   const announce=id=>{
    if(mission!=null){
     if(spoken.has(id))return
     spoken.add(id)
    }
    enqueue(id)
   }
   const reports=events(w,notices,now)
   for(const report of reports)announce(report.type)
   // Only read newly received entries. A long accelerated batch can report
   // more than one battery crossing, including vehicles out of view.
   const n=w.history?.length||0
   for(let k=historyLength??0;k<n;k++){
    const event=w.history[k]
    if(event.type==='lowBattery'&&(historyLength!=null||notices))announce('lowBattery:'+event.id.slice(5))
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
    if(active&&now>=until&&!sound.speaking)active=undefined
    if(!active&&queue.length&&(!sound.speaking||queue[0]==='lesson-done')){
     active=queue.shift()
     until=now+1000*(lengths[active]||8)
     if(active.startsWith('lowBattery:')){
      const i=+active.split(':')[1],numbered='battery-'+String(i+1).padStart(2,'0')
      const take=lengths[numbered]?numbered:lengths['battery-any']&&'battery-any'
      if(take)sound.say(take)
      else sound.sayBattery(batteryMessage(i),language())
     }
     else sound.say(active)
    }
   }
   const text=active?.startsWith('lowBattery:')?batteryMessage(+active.split(':')[1]):lines[active]
   return {id,active,text,hint:hintDue(heldAt??now,lastAction)}
  }
 }
}

// Compare consecutive *received* readings. Do not inspect undisclosed events
// on the Moon, or replay an old alarm on loading a save.
export function operatorEvents(explore=false){
 let last,spillBase=[],sliding=[],dump=[]
 const sent=new Map()
 return (w,notifications=[],now=performance.now())=>{
  const frame=!!w.accounts.paid.frame,light=w.sun.vis,grid=w.grid,ships=w.landers.length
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
   if(has('power')||last.grid===1&&grid<1&&!w.tip)add('event-power-low')
   if(last.light>=.98&&light<.98||has('dusk')&&last.light>=.98)add('event-night')
   if(ships>last.ships||explore&&has('arrival'))add(explore?'guide-landing':'event-supply','lander:'+(ships-1))
  }
  w.rovers.forEach((r,i)=>{
   const spilled=r.spilled||0
   if(explore){
    if(last&&r.sliding&&!sliding[i])add('guide-slide','rover:'+i)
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
  last={frame,light,grid,ships}
  return result
 }
}
