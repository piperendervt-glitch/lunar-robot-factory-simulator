import {explain} from './terms.mjs'
import {switchPower} from './energy-ui.mjs'
import {departure,displaySettings,pauseMenu,confirmExit,briefing} from './departure.mjs'
import {mixer,reportCue} from './sound.mjs'
import {lines,radioDesk} from './control-voice.mjs'
import {filmLength,playbackTime,cameraTime,screenTime,speakingAt,cabinSignals} from './flight-edit.mjs'
import {fieldLaunch,newLesson,lessons,instruction,lessonAction,startPoint,endPoint,drivePanel,fieldPoints,waypointNote} from './field.mjs'
import {powerPanel,buildPower,circuitPreview,loadLabel,powerChange} from './energy-ui.mjs'
import {teachingPanel} from './teaching-ui.mjs'
import {dumpPreview,suggestedBuilder} from './sim.mjs'
import {localDesk} from './residency.mjs'
import {divisionHTML} from './compute-ui.mjs'
import {evaTargets} from './eva.mjs'
import {hazardText} from './safety.mjs'
import {residentPanel,crewSummary,settingsHTML,bindPlan,readPlan,evaButtons,flightError} from './resident-ui.mjs'
import {catalog,defaults,panBy,nextFace,keyPanel,keyText,rebind,toolbar,defaultBar,permitted,goals,guide,searchIndex,suggestions,allContractsPaid} from './console-ui.mjs'
import {fleet,locate,canAssign,inspector,notices} from './dispatch-ui.mjs'
import {metalName} from './metallurgy.mjs'
import {experimentPanel,bindExperiments} from './experiments.mjs'
import {bench,billPanel,demoId} from './machine-ui.mjs'
import {vitamins} from './vitamins.mjs'
import {production,samplePower} from './production-ui.mjs'
import {landingEditor,updateLanding,chooseLanding} from './landing-ui.mjs'
import {apronAt} from './apron.mjs'
import {polarPanel} from './polar-panel.mjs'
import {reactorPanel,bindReactor,runReactor} from './reactor-panel.mjs'
import {command as send} from './sim.mjs'
import {openPilot,closePilot,pilotFrame,transmit} from './teleop.mjs'
import {earthDisplay,externalFrame} from './earth.mjs'
import {propagation} from './remote-clock.mjs'
import {pilotSettings,bindPilot,pilotValues,pilotHUD,pilotControls,metrics} from './pilot-panel.mjs'
const command=(_display,...args)=>send(world,...args)
import {flightRisk} from './incidents.mjs'
import {buyRelay,radioStatus,surfaceReadouts} from './radio.mjs'
import {stationPanel,stationSummary,incidentLabel,stationEnabled,jobLabel} from './station-panel.mjs'
const reactor=(w,kind,p)=>command(w,'reactor',[kind,p??null].filter(x=>x!==null),['stop','start'].includes(kind)?null:0)
const aim=(w,i,...rest)=>!command(w,'target',[i,...rest],i)
import {ICE_BASIN,NEAR_ICE} from './terrain.mjs'
import {driverEditor,driverPanel,alignment} from './driver-ui.mjs'
import {spaceportHTML,portInput,portError} from './port-ui.mjs'
import {lineEditor,lineName} from './line-ui.mjs'
import {townEditor,townDraft,stockHTML} from './town-ui.mjs'
import {advanceDraft} from './town.mjs'
import {townCargo} from './town-cargo.mjs'
import {shaft,outerFace} from './underground-view.mjs'
import {gridOverview} from './line-grid-ui.mjs'
import {groundTemperature} from './physics.mjs'
import {trackingLight} from './solar.mjs'
import {tractionDraw} from './realism.mjs'
import {view} from './view.mjs'
import {mapView} from './map-view.mjs'
import {preset,preferences,graphicsPanel,framePacer,reduceScale,manualLevels as graphicsLevels} from './graphics.mjs'
import {defaultOptics} from './exposure.mjs'
import {skyPanel} from './sky-panel.mjs'
import {skyMatrix} from './stars.mjs'
import {galactic,SMC} from './galaxy.mjs'
import {economy,economySummary} from './economy-ui.mjs'
import {launchCost} from './economy.mjs'
import {levels,features,PACK,realism,packPower} from './realism.mjs'
import {origin,contracts,spareMass} from './contracts.mjs'
import {serviceError} from './services-panel.mjs'
import {SERVICE,roundTrip} from './services.mjs'
import {photosReady} from './surface.mjs'
import {PRELUDE,flightFrame} from './opening.mjs'
import {planner} from './planner.mjs'
import {mountWinter} from './winter-ui.mjs'
import {beginTrial,recordInput} from './winter-trial.mjs'
import {siteLabel} from './winter-record.mjs'
import {workerSource} from './worker-source.mjs'
import {tierName as classLabel,itemName} from './manifest.mjs'
import {fittings,fittingSlots} from './supply.mjs'
import {stagePlan} from './impact.mjs'
import {inField} from './terrain.mjs'
import {surveyUI} from './survey-ui.mjs'
import {simulate,motionBetween} from './sim-batch.mjs'
import {startSimulation} from './sim-bridge.mjs'
import {rule,unroll,lunarPanel,winterOutlook} from './power.mjs'
import {filmPower,MIRROR,insolation} from './physics.mjs'
import {mirrorBeam,sunFactor} from './solar.mjs'
import {parking,SAVE_VERSION,init,early,passable,rates,outlook,dock,cell,count,DT,specs,flights,freight,shippingQuote,quote,clamp,ground,route,future,nextKit,ROVER,PLANT,grade,deckTilt,roverSlots} from './sim.mjs'
import {estimates,sinterSeconds,sieveSeconds,digSeconds} from './timing.mjs'
import {masonryUI} from './masonry-ui.mjs'
const $=s=>document.getElementById(s),H=$('hud')
const path={
 notice:'M4 17h16l-2-4V9a6 6 0 0 0-12 0v4zM10 20h4M12 2v1',
 search:'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0M15 15l6 6',
 earth:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M2 12h20M12 2q-9 10 0 20M12 2q9 10 0 20',
 menu:'M4 6h16M4 12h16M4 18h16',
 sky:'M9 2l1.9 6.1L17 10l-6.1 1.9L9 18l-1.9-6.1L1 10l6.1-1.9L9 2zM19 14v8m-4-4h8M19 2v5m-2.5-2.5h5',
 logo:'M2 17L12 2l10 15-4 4H6l-4-4Zm5 0 5-8 5 8H7Z M2 17h5m10 0h5',
 cell:'M3 7l9-5 9 5v10l-9 5-9-5z M3 7l9 5 9-5m-9 5v10',
 feed:'M3 5h18v4H3z M3 12h18v3H3z M3 18h18v3H3z',
 ore:'M2 15 7 5l8-2 7 10-5 7H7z M7 5l6 6-6 9m6-9 9 2',
 power:'M13 2 4 14h7l-1 8 10-13h-8z',
 bot:'M4 6h16v13H4z M8 10v2m8-2v2M8 16h8M12 6V2M1 9v7m22-7v7',
 cr:'M19 8a9 9 0 1 0 0 8M21 4v5h-5M8 10h8M8 14h8',
 settings:'M3 6h5m4 0h9M3 12h11m4 0h3M3 18h4m4 0h10 M8 4h4v4H8zm6 6h4v4h-4zM7 16h4v4H7z',
 drive:'M3 15h18l-2-6H5z M3 15v4h3v-4m12 0v4h3v-4M8 9l2-4h4l2 4M3 12H1m20 0h2',
 base:'M2 18a10 10 0 1 1 20 0H2Zm1-5h18M12 3v15M7 18C5 9 12 3 12 3m5 15c2-9-5-15-5-15',
 build:'M3 19h18v3H3zM6 19l5-9L7 5l2-2 6 6-3 10M15 9l4-5m-2-1h4v4',
 lab:'M3 21V8l6 3V7l6 4V3h4l2 18H3zM7 16h2m4 0h2',
 goal:'M12 1v5m0 12v5M1 12h5m12 0h5M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0Z',
 go:'M3 12h17m-6-6 6 6-6 6',pause:'M8 5v14m8-14v14',play:'M6 4l13 8-13 8Z',
 back:'M21 12H4m6-6-6 6 6 6',close:'M5 5l14 14M5 19 19 5',home:'M4 21V10l8-7 8 7v11h-5v-7H9v7z'
}
const ico=k=>'<svg class="ico" viewBox="0 0 24 24"><path d="'+path[k]+'"/></svg>'
const brand='<div class="brand">'+ico('logo')+'<div><strong>LUNAR</strong><small>ROBOT FACTORY SIMULATOR</small></div></div>'
const button=(k,s,cls='',off=false,tt='')=>'<button data-key="'+k+'" class="'+cls+'" '+(off?'disabled ':'')+(tt?'aria-label="'+tt+'" title="'+tt+'"':'')+'>'+s+'</button>'
const attr=(k,sel)=>k===sel?'sel':''
import {loadMission,writeMission,matchesSave} from './save.mjs'
const prefix='lrfs'+SAVE_VERSION+'.'
const read=(k,d)=>{try{return JSON.parse(localStorage.getItem(prefix+k)??localStorage.getItem('lrfs29.'+k))??d}catch{return d}}
const write=(k,d)=>{
 try{
  const store=value=>localStorage.setItem(prefix+k,value)
  if(k==='world')writeMission(store,d)
  else store(JSON.stringify(d))
  return true
 }catch{return false}
}
const logs=[],series=[],plan=[],historyStack=[]
let bindings={...defaults,...read('bindings',{})},slots=read('slots',defaultBar.slice())
let shotSettings={}
let metalTab=0,billTarget,notebook=''
let textSize=read('textSize',100),capture='',category='production',assignment=false,unread=0
const key=cmd=>keyText(bindings[cmd])
function applySize(){
 document.documentElement.style.setProperty('--text',textSize/100)
 document.documentElement.classList.toggle('largeText',textSize>100)
}
applySize()
const stopOff=read('stopOff',{})
let brief=read('brief',false)
const crewTabs=['people','safety','inquiry','suits']
const manual=__QA__&&location.search.includes('manual')
const readSlot=()=>loadMission(key=>localStorage.getItem(key))
let loaded=manual?{}:readSlot()
let w=manual?fieldLaunch(init()):null,ja=read('ja',navigator.language.startsWith('ja')),winterTab='task'
const sound=mixer(read('mix',{music:.45,effects:.65,voice:.8}))
let lesson=manual?newLesson():null,homePreview,planLanguage,pendingLaunch
let shortOpening=read('shortOpening',false),shortFlight=false,filmTime=0,atGoal=false,caption,exited=false
let preparingFlight=false
let control=radioDesk(sound)
const widget=()=>({D,button,ico,key,shortOpening})
const initialView=()=>({manual,optics:{...defaultOptics,...read('optics',{})},fov:52,mode:'base',sel:0,dir:0,h:1,k:'',shape:'frame',tie:false,metal:'',who:-1,snap:true,az:.4,alt:.48,dist:21,lite:read('lite',false)})
const u=initialView()
const inFlight=()=>u.intro<9||atGoal
// The factory clock stays at zero throughout both parts of a new mission.
// Resuming or skipping bypasses trajectory sampling entirely.
function setFlight(launch,intro=0){
 u.launch=clamp(launch,0,PRELUDE)
 u.intro=clamp(intro,0,9)
 u.flight=u.intro<9?flightFrame(u.launch,u.intro,w.plan):null
}
function showFilm(time){
 filmTime=Math.min(time,filmLength(shortFlight))
 const clock=playbackTime(filmTime,shortFlight)
 const {position,rate}=cameraTime(clock)
 setFlight(position,Math.max(0,position-PRELUDE))
 if(u.flight)u.flight.rate*=rate
 const line=speakingAt(clock,shortFlight)
 if(line!==caption){
  caption=line
  // Commit the new phase and its caption on the same frame as play().
  uiTime=-Infinity
  if(line)sound.say(line)
 }
 atGoal=u.intro===9
 if(atGoal){clean(false);write('seenOpening',true)}
}
function beginSurface(){
 clean(false);atGoal=preparingFlight=false;caption=undefined
 sound.stop()
 setFlight(PRELUDE,9)
 u.snap=true;then=performance.now()
 write('seenOpening',true)
 save()
}
if(manual)setFlight(0)
function resume(){
 if(!loaded.world)return
 resetConsole()
 $('home')?.remove()
 world=w=loaded.world
 w.fieldControl=true
 lesson=read('lesson',null)
 if(loaded.source<SAVE_VERSION&&write('world',w))write('migrated29',true)
 setFlight(PRELUDE,9)
 refreshDisplay()
 control.observe(w)
 // Only a local mission may restore a live camera. The last received
 // Earth packet deliberately omits the operator and downlink state.
 if(!world.downlink&&!world.teleop.active&&world.camera>=0)Object.assign(u,{observe:'rover',az:world.rovers[world.camera].a-Math.PI/2,alt:-.14})
 then=performance.now()
 readout()
}
// All legacy menus, survey tables and the mini-map operate on the last
// station packet. The plant is used for ticking, saving and sending only.
let world=w,labTab='errors',stereo=false
function refreshDisplay(){
 w=world&&(localDesk(world)||u.observe==='eva'?world:earthDisplay(world))
 if(w&&w!==world)Object.defineProperty(w,'landing',{get:()=>world.landing,set:p=>{world.landing=p},enumerable:true})
}
refreshDisplay()
let speed=1,paused=false,modal='',saveTime=performance.now(),stored=true,keys={},joy=[0,0],message=0
const D=(a,b)=>ja?b:a, fmt=x=>Math.floor(x).toLocaleString('en-US'),kg=x=>fmt(x+1e-6)
const masonry=()=>masonryUI({D,button,duration})
const stationState=()=>({tab:'health',page:0,minutes:0})
let station=stationState()
const SPEEDS=[1,10,100,1000,10000],deg=57.29578
const name=k=>({
 film:D('Roll-out PV','薄膜太陽電池'),mirror:D('Solar furnace mirror','太陽炉の集光鏡'),block:D('Heat block','蓄熱ブロック'),
 belt:D('Conveyor','搬送ベルト'),coil:D('Coil winder','コイル巻線機'),fab:D('Robot works','ロボット組立機'),
 pv:D('Lunar PV','月産太陽電池'),reflector:D('Lunar mirror','月産反射鏡'),insulation:D('Fibre blanket','繊維断熱材'),
 solar:D('Tracking array','追尾式太陽光パネル'),battery:D('Battery bank','蓄電池'),reactor:D('Fission unit','小型核分裂電源'),
 
 mill:D('Extra sieve','追加ふるい分け機'),
 '':D('Power cell','給電セル'),core:D('Precision cores','精密機器'),feed:D('Sintering feed','焼結材'),rover:D('Collector','回収車')
})[k]||(specs[k]?.lunar?metalName(k,ja):undefined)
const txt=k=>({
 stalePlan:D('Request a route from the current position.','現在地から経路を再計算してください。'),
 noFrame:D('Power camera 01 and check the local link.','カメラ 01 の給電と月面回線を確認してください。'),
 noFlow:D('Record ore intake on a line first.','路線で原土の受入実績が必要です。'),
 noDataLink:D('No available data link. No charge.','通信帯域を確保できず、依頼は未受理です。料金はかかりません。'),
 crewArrived:D('Crew admitted','有人便・居住区に到着'),crewReturn:D('Crew departed','帰還船が離陸'),
 crewBlocked:D('Crew transfer blocked','移送経路が塞がれています'),crewWithdraw:D('Further crew service ended','有人事業から撤退'),
 crewReview:D('Flight suspension lifted','有人便の停止を解除'),evaDone:D('EVA status updated','船外活動の状況を更新'),
 crewWarning:D('Crew warning','住民への警告'),crewReport:D('Incident report available','事故調査報告書を受領'),
 remote:D('Deploy the imported reactor via More.','「運営」の原子炉・線量から輸入炉を配置してください。'),
 impact:D('Upper stage impact','上段が月面に衝突'),
 propellant:D('Insufficient upper-stage fuel.','上段の推進剤が足りません。'),
 aim:D('Invalid impact coordinates.','衝突地点の座標を確認してください。'),
 mounts:D('No free mounts for this equipment.','設備の取付数を超えています。'),
 builder:D('A builder is required.','結合ロボットが必要です。'),
 rails:D('Requires deck rails.','船上レールが必要です。'),
 starter:D('Requires a starter frame.','初期セルが必要です。'),
 furnace:D('Requires a sintering furnace.','焼結炉が必要です。'),
 parts:D('Requires workshop spares.','工場・回収車予備品が必要です。'),
 stored:D('Regolith stored. No sieve.','レゴリスを保管。ふるいは未設置です。'),
 cargo:D('Out of stock. Order kits in free build.','在庫なし。自由建設で発注できます。'),
 soil:D('Ground interference','地面と干渉'),
 slide:D('Equipment may slide','設備が滑るおそれ'),
 rail:D('Rail exceeds wheel limit','車輪の通過限界を超えるレール'),
 height:D('Set 0.30–1.50 m in 0.01 m steps.','高さは 0.30〜1.50 m を 1 cm 刻みで指定します。'),
 broken:w.failure?.open?D('Arch joint opened. Recover the stones under More.','迫石の目地が開き、アーチが脱落。「運営」で回収できます。'):w.realism.structure?D('Structural failure. Recover fallen parts under More.','構造が破損。落下部材は「運営」から回収できます。'):D('Joint broke. Recover fallen parts under More.','継手が破損。落下部材は「運営」から回収できます。'),
 tie:D('No tie rods in stock. Import one from Earth.','タイロッドの在庫がありません。地球から取り寄せてください。'),
 jam:D('Tenon will not seat within the arm limit.','アームの上限を超え、ほぞが入りません。'),
 loose:D('Loose tenon fit','ほぞにがたつき'),
 slip:D('Equipment slipped off the frame.','設備がフレームから滑り落ちました。'),
 down:D('Base tipped. Factory stopped.','転倒により基地の作業が停止しました。'),
 salvage:D('Fallen part recovered','落下部材を回収しました'),
 graded:D('Grading pass complete','整地走行が完了しました'),
 ship:D('Launch hull or starter rail. Choose another face.','機体・初期レールに干渉。別の面を選択。'),
 taken:D('Occupied. Select a vacant frame or face.','設置済み。空いたセルか別の面を選択。'),
 blocked:D('No builder route. Bypass the machine or remove it.','経路が塞がっています。迂回路か設備の取り外しを。'),
 bridge:D('Remove the dependent branches first.','先に枝の先端から取り外してください。'),
 lock:D('Build your first rover to unlock.','最初の回収車を生産すると解放。'),
 range:D('Outside the construction zone.','建設可能範囲の外です。'),
 busy:D('Wait for the current operation.','作業が終わるまでお待ちください。'),
 stock:D('Not enough sintering feed.','焼結材が足りません。'),
 load:w.realism.structure?D('Strength limit exceeded','強度限界を超過'):D('Joint overload','継手の定格超過'),
 tip:D('Tipping risk','転倒のおそれ'),
 cores:D('Order precision cores from Earth.','地球に精密機器を発注してください。'),
 space:D('An overhead frame blocks this slot.','頭上に空きがありません。'),
 fund:D('More credits required.','予算が足りません。'),
 empty:D('Choose at least one item.','積み荷を選んでください。'),
 mass:D('Cargo exceeds the mass limit.','積載質量を超えています。'),
 volume:D('Cargo exceeds the volume limit.','貨物室の容積を超えています。'),
 slots:D('Too many collectors for the base.','回収車の受け入れ台数を超えています。'),
 invalid:D('Enter whole quantities of zero or more.','数量は0以上の整数で指定してください。'),
 pad:D('Keep the landing area clear.','着陸区域を空けてください。'),
 site:D('No clear, reachable landing site for this class.','この等級の着陸・回収に適した空き地がありません。'),
 dawn:D('Sunrise  •  Arrays tracking','日の出  /  太陽光パネル追尾開始'),
 dusk:D('Sunset at the base  •  Check mast exposure','基地で日没  /  マストの日照は電力画面で確認'),
 pickup:D('Bin loaded  /  Return to base','積載完了  /  基地へ戻ろう'),
 unload:D('Soil in the base hopper','基地の投入口に搬入'),spill:D('Spilled soil remains on the ground','こぼれた砂は地面に残っています'),
 metalHeight:D('Use a 1 m grid for metal beams and posts.','月産梁・柱の高さは 1 m に合わせてください。'),
 metal:D('Make the required part in Production first.','生産画面で月産部材を用意してください。'),
 metalDone:D('Process complete','材料加工が完了しました'),
 nozzle:D('Replace the drawing nozzle.','延伸ノズルを交換してください。'),crucible:D('Replace the crucible.','るつぼを交換してください。'),
 impure:D('Check Fe and Ti in the slag.','スラグの鉄・チタン量を確認してください。'),
 steelSold:D('Steel delivered','鋼材の納品が完了しました'),
 refined:D('Sintering feed ready','焼結材の準備完了'),
 sintered:D('Sintering complete','焼結が完了しました'),
 extracted:D('Oxygen extraction complete','酸素の抽出が完了しました'),
 emptyPack:D('Rover battery depleted','回収車の電池切れ'),
 spares:D('Import replacement parts.','交換部品が足りません。補給便で取り寄せてください。'),
 paved:D('Landing pad paved','着陸場の舗装が完了しました'),
 portReady:D('Paving tiles ready','舗装板が完成。着陸場から敷設を指示できます。'),
 hosted:D('Client landed','客の着陸機が到着しました'),
 connected:D('Umbilical connected','ケーブルを接続しました'),
 fuelled:D('Refuelling complete','推進剤の補給が完了しました'),
 departed:D('Client departing','客の着陸機が出発しました'),
 unplugged:D('Cable stowed','ケーブルを回収しました'),
 portDamage:D('Landing pad damaged','着陸場が損傷しました'),
 power:D('Battery depleted. Loads throttled.','蓄電切れで電力不足。稼働率を下げました。'),
 tilt:D('Deck tilt has increased','甲板の傾きが大きくなりました'),
 stalled:D('Rover stuck. Retry under More.','回収車が立ち往生。「運営」から再試行できます。'),
 joined:w.realism.structure?D('Wedge seated  •  Rail live','くさびを固定  /  通電開始'):D('Dovetail locked  •  Rail live','継手を固定  /  通電開始'),
 installed:D('Module online','設備の稼働開始'),
 reclaim:D('Lock released  •  Parts recovered','楔を解除  /  部材を回収'),
 newbot:D('Collector online','回収車を生産'),
 netReady:D('Braking net deployed','制動網を展開'),
 driverReady:D('Mass driver section ready','マスドライバーの区間が完成'),
 bucketHome:D('Bucket returned','バケットを回収'),
 driverCaught:D('Shipment received','射出貨物を捕集'),
 arrival:D('Cargo lander touched down','地球からの補給便が着陸'),
 
 missing:D('Pick a frame.','セルを選択してください。')
})[k]||(lines[k]?D(...lines[k]):incidentLabel(k,D)||k)
const ui=()=>({D,button,ico,name,stone:masonry(),ja,duration,elapsed,credits,txt,key,profile:profileName(),reading:equipmentReading,cargoList,cargoTask,onSupplyRun})
function note(str){if(modal)return;$('toast').hidden=false;$('toast').textContent=str;message=performance.now()+2550}
let cache={}
// Live readings change while the pointer is held down. Retain the
// controls and the scroll position even when the measured values move.
function updateInspector(s){
 const element=$('inspect')
 if(cache.inspect===s||element.matches(':active'))return
 const template=document.createElement('template')
 template.innerHTML=s
 const next=template.content
 const position=element.scrollTop
 const current=[...element.children],nodes=[...next.children]
 if(element.querySelector('details[open]')&&next.querySelector('details'))next.querySelector('details').open=true
 if(current.length!==nodes.length)element.replaceChildren(next)
 else nodes.forEach((child,i)=>{if(!child.isEqualNode(current[i]))current[i].replaceWith(child)})
 element.scrollTop=position
 cache.inspect=s
}
function html(k,s){
 if(['markers','action','eta','earthReadout'].includes(k)&&$(k).matches(':active'))return
 if(cache[k]!==s){let o=$(k),pos=o.firstElementChild?.scrollTop||0;o.innerHTML=s;cache[k]=s;if(pos&&o.firstElementChild)o.firstElementChild.scrollTop=pos}
}
H.innerHTML='<div id="game" hidden><div class="shade"></div><div id="markers"></div><aside id="inspect" class="panel" hidden></aside><div id="quick" class="panel" hidden></div><div id="finder" class="panel" hidden></div><header>'+brand+'<div class="panel" id="stats"></div><div class="panel" id="tools"></div></header><section id="timeline"><div class="panel" id="clock"><div id="elapsed"></div><div id="rates" class="buttons"></div></div><div id="eta"></div></section><div id="lesson" hidden></div><div id="objective" role="button" tabindex="0"></div><div id="mini" class="panel"></div><div id="rail"></div><div id="desk"></div><div id="trail"></div><div id="joy" hidden><i></i></div><footer><nav class="panel modes" id="tabs"></nav><div id="action" class="panel"></div></footer></div><div id="intro"></div><div id="toast" hidden></div><div id="modal" hidden></div>'
const savedGraphics=read('graphics',null),pacer=framePacer()
H.insertAdjacentHTML('beforeend',`<div id="pilots" hidden>
 <div id="pilHud">
  <header><div id="pilStatus" class="pilStatus"></div><div id="pilModes" class="panel"></div><div id="pilTools" class="panel"></div></header>
  <div class="pilInfo"><div id="pilLink"></div><div id="pilOptions" class="flex"></div></div>
  <div id="pilStop"></div><div id="pilData"></div>
 </div>
 <div id="pilButtons" class="panel"></div>
</div><div id="earthReadout" hidden></div>`)
H.insertAdjacentHTML('beforeend','<output id="frameStats" hidden></output><output id="graphicsAlert" hidden></output><aside id="transmission" role="status" hidden></aside>')
explain(H,{read,write,language:()=>ja})
let stage,slow=false,lastDraw=0
try{
 const surface=$('surface')
 const gl=surface.getContext('webgl2',{antialias:false,powerPreference:'high-performance'})
 if(!gl||!gl.getExtension('EXT_color_buffer_float'))throw Error('WebGL 2 / HDR unavailable')
 stage=view(surface)
}catch(e){
 console.warn('Using surface map',e.message)
 const surface=$('surface'),replacement=surface.cloneNode(false)
 surface.replaceWith(replacement)
 stage=mapView(replacement)
}
function graphicsReason(){
 return stage.fallback?D('WebGL 2 or HDR unavailable · 2D map','WebGL 2 または HDR が使えないため地図表示'):
  slow?D('Very slow rendering · minimum quality','描画が非常に遅いため最低画質を選択'):''
}
function applyGraphics(g,persist=true){
 pacer.reset()
 if(stage.fallback)g={...preset('low'),stats:g.stats}
 u.graphics=g;u.renderScale=g.scale;u.lite=g.shadow===0
 $('frameStats').hidden=!g.stats
 $('graphicsAlert').textContent=graphicsReason()
 $('graphicsAlert').hidden=!graphicsReason()
 if(persist&&!stage.fallback)write('graphics',g)
}
applyGraphics(preferences(savedGraphics),false)
if(!stage.fallback&&!manual&&!savedGraphics)pacer.start()
const display={
 choose(level,ms){
  slow=ms>100
  applyGraphics(preset(level,true))
  if(modal==='graphics')dialog(modal)
 },
 report(ms){
  const g=u.graphics
  if(g.adaptive)u.renderScale=reduceScale(u.renderScale,ms,g.cap)
  if(g.stats)$('frameStats').textContent=(1000/ms).toFixed(1)+' fps · '+ms.toFixed(1)+' ms · '+u.renderScale+'%'
 }
}
document.addEventListener('fullscreenchange',()=>{if(modal==='graphics')dialog(modal)})
function mode(m,reset=false){
 if(m==='drive'&&!w.rovers.length||m==='build'&&!w.cells.length){
  note(m==='drive'?D('No collector. Order one from Earth.','回収車がありません。「地球」から発注できます。'):txt('starter'))
  return
 }
 if(u.observe&&(m==='build'||m==='drive')){
  note(D('Leave the camera with Home to use field controls.','Home で基地の視点に戻ると現場を操作できます。'));return
 }
 if(u.observe){
  if(u.observe==='eva'){
   releaseWalk()
   delete u.helmet
   if(stage.xr)stage.endXR()
  }
  if(u.observe==='walk'){delete u.walk;if(stage.xr)stage.endXR()}
  delete u.observe
  if(w.camera>=0||w.radio?.queue.some(p=>p.cmd==='camera')){command(w,'camera',[-1]);save()}
  u.snap=true
 }
 if(reset){delete u.pan;delete u.inspectFocus;delete u.follow;Object.assign(u,{az:.4,alt:.48,dist:21})}
 else if(u.subject){u.inspectFocus={...u.subject};delete u.follow}
 delete u.selected;delete u.lineDraft;delete u.linePreview;assignment=false
 delete u.town;delete u.buildPreview
 delete u.supply;delete u.service;delete u.truck;delete u.impact;delete u.port;delete u.rack;delete u.outpost
 u.mode=m
}
// Point a display camera at the current sky. Do not track the stars or
// move an observing vehicle as time advances.
function look(key){
 let source=u.observe||'rim',angle=-u.az,height=.27,fov=52
 let index=w.camera
 if(key==='earth'){
  const [x,y]=w.sun.earthDir
  angle=Math.atan2(x,y);height=Math.max(.06,w.sun.earthEl);fov=25
 }else if(key==='zenith'||key==='galaxy'){
  const v=key==='zenith'?SMC.centre:galactic[0]
  const mat=skyMatrix(w.t),dot=i=>v.reduce((s,x,j)=>s+x*mat[i+j],0)
  angle=Math.atan2(dot(0),dot(3))
  height=key==='zenith'?1.38:.49
  fov=key==='zenith'?49:60
 }else if(key==='ice'){
  source='ice';angle=-2.35;height=.68;fov=63
 }else if(key==='mast'){
  if(!w.equipment.science)return
  source='mast';angle=Math.PI
 }else if(w.rovers[+key]){
  index=+key;source='rover';angle=Math.PI/2-w.rovers[index].a;height=.14
 }else return
 dialog('')
 if(!u.observe)mode('base')
 if(source!=='rover')index=-1
 if(index!==w.camera||w.radio?.queue.some(p=>p.cmd==='camera')){command(w,'camera',[index],index>=0?index:null);save()}
 Object.assign(u,{observe:source,az:-angle,alt:-height,fov,snap:true})
}
function clean(on){
 u.clean=on;H.hidden=on
 if(on){keys={};joy=[0,0];document.activeElement?.blur()}
}
function advise(){
 let b=future(w)
 let open=b.cells.filter(c=>cell(w,c.id)&&passable(c)&&route(b,c.id)).reverse()
 let k=nextKit(b)
 if(!b.free&&b.cells.length>=4&&k&&open.some(c=>c.id&& !['space','taken'].includes(quote(b,c.id,0,1,k).err))){
  u.sel=open.find(c=>c.id&& !['space','taken'].includes(quote(b,c.id,0,1,k).err)).id;u.k=k;return
 }
 const order=[u.dir,0,2,3,1,4,5]
 for(let c of open)for(let d of order){
  let q=quote(b,c.id,d,u.h,'',u.shape,u.tie,u.metal);if(!q.err||q.err==='stock'||q.err==='tie'){
    Object.assign(u,{dir:d,k:'',sel:c.id});return
  }
 }
 Object.assign(u,{sel:0,k:''})
}
function landingStatus(site){
 const pad=apronAt(w,site)
 const distance=Math.round(Math.hypot(site.x,site.y))
 const soil=pad?.berm.reduce((m,p)=>m+p.kg,0)||0
 return D(distance+' m from base','基地から '+distance+' m')+'　'+
  (pad?.damage?D('Pad damaged','舗装破損'):pad?.tiles?D('Paving ','舗装 ')+pad.tiles+'/9':D('Unpaved','未舗装'))+
  '　'+D('Berm ','土手 ')+soil+' kg'
}
function tip(){
 let r=w.rovers[0],a=nextKit(w),c=w.cells.length-1
 if(u.outpost){
  const {x,y,kind}=u.outpost
  const here=Math.round(groundTemperature(w.sun,x,y,w))
  if(kind==='driver')return [6,D('Mass driver','マスドライバー'),(w.driver?.length||0)+' m　'+here+' K']
  if(kind==='supply')return [6,D('Supply pad','補給着陸場'),landingStatus(u.outpost)+'<br>X '+x+'　Y '+y+' m　'+here+' K']
  return [6,kind==='ice'?D('Permanent shadow','永久影のクレーター'):kind==='fission'?D('Fission power','核分裂電源'):D('Supply pad','補給着陸場'),
   D('From base ','基地から ')+Math.round(Math.hypot(x,y))+' m　'+here+' K<br>X '+x+'　Y '+y+' m']
 }
 if(u.impact){
  const h=u.impact,age=w.t-h.t
  const result=h.observation
  const status=age<0?D('Impact in ','衝突まで ')+remaining(-age):
   result?.layers?D('Spectrum recorded','分光データ取得'):result?surveyPanels().reason(result.reason):D('Exposing','露光中')
  return [6,D('Impact survey','上段衝突探査')+'　'+(age<0?'':'+ '+age.toFixed(1)+' s'),
   status+'　/　'+Math.round(h.speed)+' m/s　'+(h.angle*deg).toFixed(1)+'°　Ø '+(h.radius*2).toFixed(1)+' m']
 }
 if(u.rack){
  const bus=rates(w)
  return [6,itemName('rack',ja),D('Billable ','販売可能な処理 ')+bus.compute.toFixed(2)+' kW　'+bus.link+' Mbps　'+D('Total ','累計 ')+w.computeCredits.toFixed(7)+' Cr']
 }
 if(w.tip)return [0,D('Factory offline','基地の作業停止'),txt('down')]
 if(u.port){
  const p=w.port,g=p.guest
  const task=p.work?.kind
  const action=p.pumping?D('Transferring oxygen','酸素を補給中'):task?serviceTask(task):
   g?.left?D('Arrival in ','客の到着まで ')+remaining(g.left):g?.connected?D('Client connected','客機に接続中'):
   g?D('Visiting lander','客の着陸機'):p.paved?D('Paved pad','舗装済み着陸場'):D('Landing site','着陸予定地')
  return [6,action,p.pumping?'O₂ '+(p.receiver==='own'?p.own:g).oxygen.toFixed(2)+' kg　'+D('Tank ','タンク ')+w.oxygen.toFixed(2)+' kg':
   p.kwh.toFixed(2)+' kWh　'+p.gb.toFixed(3)+' GB　+'+credits(p.earned)]
 }
 if(u.supply!=null&&!w.landers[u.supply]&&!w.order)delete u.supply
 if(u.supply!=null||u.truck!=null){
  const i=u.supply,ship=w.landers[i]||w.order,truck=w.rovers[u.truck]
  const title=truck?name('rover')+' '+two(u.truck+1):tierName(ship.tier)+D(' lander ','着陸機 ')+two(i+1)
  const status=truck?onSupplyRun(truck)?cargoTask(truck):'':ship===w.order?D('Lands in ','着陸まで ')+remaining(ship.left):cargoList(ship.items)||D('Empty hold','荷下ろし完了')
  return [6,title,(truck?'':landingStatus(ship)+'<br>')+(status?status+' · ':'')+D('Select Base to return.','「基地」で視点を戻します。')]
 }
 if(r&&(r.ice||w.sites.some(p=>p.ice&&(p.id===r.dig||p.id===r.goal?.id)))){
  const title=r.dig?D('Mining polar ice','永久影で採氷中'):r.ice?D('Icy regolith','氷を含むレゴリス'):D('Approaching the crater','永久影へ移動中')
  return [6,title,D('Ice on board ','積載中の氷 ')+(r.ice||0).toFixed(2)+' kg　'+D('Heat and light ','保温・照明 ')+Math.round(r.aux||0)+' W<br>'+D('After digging, return to the intake.','掘削後に投入口へ運び、荷を空けます。')]
 }
 if(w.jobs[0]?.stuck&&w.jobs[0].phase==='lock')return [0,D('Tenon jammed','ほぞの挿入停止'),txt('jam')+D(' Recall the arm in Build.','「建設」で結合機を戻せます。')]
 if(w.jobs[0]?.stuck)return [0,D('Carriage stopped','台車停止'),w.jobs[0].phase==='out'?D('The wheels cannot cross this rail joint. Recall the carriage in Build.','車輪がこのレール継ぎ目を越えられません。「建設」で台車を引き返せます。'):D('The wheels cannot cross this joint on return. Check the rail and footing loads.','復路の継ぎ目を越えられません。レールと足板の荷重を確認してください。')]
 const waiting=w.rovers.findIndex(v=>v.waitDock)
 if(waiting>=0)return [6,name('rover')+' '+two(waiting+1)+' · '+D('Intake occupied','投入口の空き待ち'),
  D('In Fleet, send parked vehicles away from the intake. The loaded collector waits at the lander.','「機体」で投入口にいる車を別の地点へ移動。荷物を積んだ車は着陸場で待ちます。')]
 const run=w.teaching?.run
 if(run)return [6,name('rover')+' '+two(run.i+1)+' · '+D('Replay ','再生中 ')+run.pc+'/'+w.teaching.tape.length,
  D('Trips completed ','完了した往復 ')+run.laps+D('. Open Teach in Drive to end a leg or stop the program.',' 回。「運転」→「教示」で今の走行を切り上げたり、再生を停止できます。')]
 if(r&&onSupplyRun(r))return [6,name('rover')+' 01 · '+cargoTask(r),
  r.service==='reactor'?D('01 is moving the imported reactor and cable. Track the work under Fission. Start the unit after connection.',
   '01が輸入炉と高圧線を輸送中。原子炉で進み具合を確認し、接続後に起動を指示します。'):
   D('Check the fleet for the current trip and destination.','機体一覧で作業と行き先を確認できます。')]
 if(w.radio?.queue.length)return [6,D('Command pending','指示の送信待ち'),D('Check the base radio and allow time for reception.','基地通信で回線を確認。受信まで時間を進めます。')]
 if(r&&w.realism.remote&&w.equipment.reactor&&!w.fission?.running&&!w.fission?.work)
  return [6,D('Fission power','核分裂電源'),D('Open More → Fission / dose to deploy or start the reactor.','「運営」→「原子炉・線量」で、炉の設置や起動を指示できます。')]
 if(w.free){
  const missing=['sieve','builder','rails','starter','furnace','parts'].find(k=>!w.equipment[k])
  if(!r)return [6,D('Lander online','着陸船の運用'),w.order?.items.rover||w.landers.some(l=>l.items.rover)?
   D('Choose a cargo trip under Fleet → Routes.','「機体」→「運搬経路」で補給貨物の往復を指示します。'):
   D('No collector. Order one to haul and install cargo.','回収車がありません。補給便で回収車を届けると、荷物を運んで設置できます。')]
  if(r.installing)return [6,D('Deck installation','船上設備の据え付け'),cargoTask(r)]
  if(missing&&(w.order?.items[missing]||fittingSlots(w,missing)<fittings[missing].max))return [6,D('Awaiting installation','設備の据え付け待ち'),
   itemName(missing,ja)+D(' · Check cargo progress under More.','・「運営」で輸送状況を確認できます。')]
  if(missing)return [6,D('Open construction','自由建設'),D('Missing ','未搭載　')+itemName(missing,ja)+
   D('. Order from Earth. Collectors install deck equipment.','。「地球」から補給できます。船上設備の据え付けは回収車が行います。')]
  const next=suggestions(w)[0]
  if(!next&&allContractsPaid(w))return [6,D('All contracts complete','全契約を達成'),D('Continue building or explore the open challenges.','自由建設を続けたり、公開課題に挑戦できます。')]
  return next?[6,D(next[2],next[3]),D(next[4],next[5])+(next[6]?' · '+itemName(next[6],ja):'')]:
   [6,D('Open construction','自由建設'),D('See goals for the remaining contracts.','「目標」で残りの達成契約を確認できます。')]
 }
 if(!a&&!w.progress&&w.spares<ROVER.mass-PLANT.kit)return [5,D('Parts required','交換部品が必要'),D('Detach duplicate equipment to recover spare parts.','重複する設備を取り外すと交換部品を回収できます。')]
 if(!a)return [5,D('Commission the works','回収車を生産'),w.progress?D('Use 10,000× to fast-forward through assembly.','組み立ては 10,000× で早送りできます。'):D('Reserve 60 kg of feed. Start assembly in More.','焼結材 60 kg を残し「運営」で増車を指示します。')]
 if(w.jobs.some(j=>j.p<1))return [c<3?2:a==='belt'?3:4,D('Sintering','焼結中'),D('Select 1,000× above or press '+key('faster')+' to fast-forward. Notices lets you return to 1× on completion.','上の 1,000× ボタンか '+key('faster')+' キーで早送り。完了時に 1× に戻すかどうかは「知らせ」で選べます。')]
 if(r.dig)return [0,D('Excavating','レゴリスを掘削中'),D('Use fast-forward. Pickup can return to 1×.','早送りできます。積載完了時に 1× に戻す設定があります。')]
 if(r.load||!w.delivered&&r.goal?.id===-1)return [1,D('Load the sieve','ふるい分け機に投入'),D('Go to H, align and tip. A full bin yields 100 kg of feed in ','H で位置を合わせ、荷を空けます。満載で焼結材 100 kg、ふるい分けに約 ')+duration(sieveSeconds(ROVER.cap,w))+D('.','。')]
 if(w.raw>0&&rule(w,'sieve').when==='off')return [1,D('Sieve is off','ふるい停止中'),D('Start the sieve to separate fine grains for the kiln.','「ふるいを起動」で炉に入れる粒を分けます。')]
 if(w.raw>0)return [1,D('Sieving','ふるい分け中'),D('Try 1,000× above to fast-forward. The timer shows the remaining time at 1×.','上の 1,000× ボタンで早送り。残り時間は 1× での目安です。')]
 if(!w.feed&&!w.jobs.length)return [0,D('Dig regolith','レゴリスを掘る'),D('Drive to soil, lower the tool and advance. Rated 200 kg time ','運転で土へ。具を下ろし前進。200 kg の定格掘削時間は ')+duration(digSeconds(ROVER.cap,w))+D('.','。')]
 if(c<3)return [2,D('Extend the rail','給電レールを延ばす')+'  '+c+'/3',c===2?D('Check all four gaps and the predicted tilt. Try 0.50 m for clearance over the eastern mound.','4点の隙間と傾きの予測を確認しよう。東の盛り上がりを避けるには高さ 0.50 m を試せます。'):w.realism.structure?D('Add three cells. Choose a shape and height. A safety factor below 1 predicts failure.','セルを3個追加。部材の形と高さを選べます。安全率が 1 未満なら破損が予想されます。'):D('Sinter three frames. Each 1 m frame uses 30 kg at 1.5 MJ/kg. Select a face and set the height.','セルを3個焼結。高さ 1 m なら1個 30 kg、1.5 MJ/kg。向きと高さを選ぼう。')]
 return [a==='belt'?3:4,D('Install ','設置する設備　')+name(a),D('Install from the far end first. Builders cannot cross machinery.','設備上は通行できません。奥のセルから順に取り付けよう。')]
}
function stat(icon,key,n,unit=''){return '<div class="stat">'+ico(icon)+'<div><small>'+key+'</small><b>'+n+'</b><sub> '+unit+'</sub></div></div>'}
const tags=['+X','−X','+Y','−Y','+Z','−Z']
const menu=(list,sel,prefix)=>list.map(([v,s])=>button(prefix+v,s,attr(sel,v))).join('')
const meter=(title,l,n)=>'<div><span class="cap">'+title+'</span><br><b>'+l+'</b>'+(n===undefined?'':'<div id="bar"><div style="width:'+clamp(n)*100+'%"></div></div>')+'</div>'
const two=x=>String(Math.floor(x)).padStart(2,'0')
const hms=x=>two(x/3600)+':'+two(x/60%60)+':'+two(x%60)
const elapsed=x=>fmt(x/86400)+D('d ','日 ')+hms(x%86400)
function remaining(x){
 if(!Number.isFinite(x))return D('On hold','待機中')
 const s=Math.ceil(x-1e-8)
 return s>=86400?elapsed(s):hms(s)
}
function duration(x){
 if(!Number.isFinite(x))return D('On hold','待機中')
 let s=Math.ceil(x)
 return [[86400,D('d ','日')],[3600,D('h ','時間')],[60,D('m ','分')],[1,D('s','秒')]].map(([n,unit])=>{
  const v=Math.floor(s/n);s%=n
  return v?v+unit:''
 }).join('').trim()||D('0s','0秒')
}
function timeline(active){
 const labels={melt:D('Melt','融解'),travel:D('Route','走行'),grade:D('Grade','整地'),print:D('Sinter','焼結'),place:D('Install','設置'),return:D('Return','帰還'),sieve:D('Sieve','ふるい'),
  metal:D('Materials','材料加工'),assembly:D('Assembly','組立'),extractor:D('Oxygen','酸素抽出'),chargeRover:D('Charge','充電'),unload:D('Unload','荷下ろし'),flight:D('Flight','補給便'),dig:D('Dig','掘削'),loading:D('Loading','積込'),fit:D('Fit','据付')}
 html('elapsed','<span class="cap">'+(paused?D('PAUSED','一時停止'):D('ELAPSED','経過時間'))+'</span><b>'+elapsed(world.t)+'</b>')
 html('rates',button('pause',ico(paused?'play':'pause'),paused?'sel':'',false,D('Play / Pause','再生・一時停止')+' ('+key('pause')+')')+
  SPEEDS.map(v=>button('speed:'+v,fmt(v)+'×',attr(v,speed),false,D('Speed ','倍率 ')+fmt(v)+'×')).join(''))
 let s=limited&&!paused?'<em>'+D('Limited to ','計算上限 ')+Number(limited.toFixed(1))+'×</em>':''
 if(speed===1000000&&world.trial)s+='<em>'+D('Recording · ','実走記録中・')+remaining(Math.max(0,world.trial.end/30-world.t))+'</em>'
 const p=w.port,g=p.guest
 if(w.crew?.warnings.length){
  const a=w.crew.warnings[0]
  s+=button('safety',hazardText(a.key,ja).name,'hot')
 }else if(w.crew?.transfer)s+=button('people',D('Crew transfer','乗員移送'))
 else if(w.crew?.flight)s+=button('watchCrew',D('Crew flight ','有人便 ')+remaining(Math.max(0,w.crew.flight.arrival-w.t)))
 if(w.crew?.eva)s+=button('suits',D('Spacewalk','船外活動'))
 if(g?.left&&!g.crew)s+='<em>'+D('Guest ','客機 ')+remaining(g.left)+'</em>'
 if(p.work?.phase==='print')s+='<em>'+D('Tiles ','舗装板 ')+remaining(p.work.joules/(1000*rates(w).print))+'</em>'
 if(p.pumping){
  const l=rates(w).loads.find(l=>l.id==='guestPump')
  const kg=p.receiver==='own'?(p.own.required??roundTrip().oxygen)-p.own.oxygen:SERVICE.sale-g.oxygen
  s+='<em>'+D('Fuel ','給油 ')+remaining(kg/(SERVICE.flow*l.kw*l.fraction/SERVICE.pump))+'</em>'
 }
 if(w.order?.stage)s+='<em>'+D('Impact ','衝突 ')+remaining(w.order.stage.t-w.t)+'</em>'
 const job=w.maintenance?.active
 if(job)s+=button(job.action==='local'?'metals:3':'station:health',jobLabel(job,D)+'　'+Math.floor(100*job.progress)+'%')
 if(active.length){
  s+='<strong>'+D('EST. LEFT','残り目安')+'</strong>'
  for(const {kind,seconds,who} of active){
   const unit=who==null?'':kind==='place'||kind==='return'||kind==='print'?who?'B':'A':two(who+1)
   s+='<span>'+labels[kind]+unit+' <b>'+remaining(seconds)+'</b></span>'
  }
 }
 const alarm=w.health&&Object.values(w.health).some(h=>h.failed&&!h.stripped)||w.radio&&(!w.radio.mbps||w.radio.queue.length)
 html('eta',s+(alarm?stationSummary(w,D,button):'')+(w.grid<.995?button('power','⚠ '+D('Low power ','電力不足 ')+Math.round(w.grid*100)+'%','alert'):''))
}
const rounded=x=>+x.toFixed(2)
function forecast(q){
 const f=q.foundation
 if(!f)return ''
 const row=(label,key)=>'<tr><th>'+label+'</th>'+f.points.map(p=>'<td>'+Math.round(1000*p[key])+'</td>').join('')+'</tr>'
 const labels=D(['SW','NW','SE','NE'],['南西','北西','南東','北東'])
 const load=q.critical?.open?D('Open arch joint','迫石の目地が開く'):(w.realism.structure?D('Peak ','最大負荷率 '):D('Joint ','継手 '))+Math.round(q.load*100)+'%'
 return '<div class="spread"><b>'+D('Forecast','設置予測')+'</b><span>'+D('Tilt ','傾き ')+(q.tilt*1000).toFixed(2)+' mrad</span></div>'+
  '<table id="feet"><thead><tr><th>mm</th>'+labels.map(s=>'<th>'+s+'</th>').join('')+'</tr></thead><tbody>'+
  row(D('Soil','地表'),'ground')+row(D('Gap','隙間'),'gap')+'</tbody></table>'+
  '<div class="spread"><span>'+D('Contact ','接地 ')+f.feet+'/4　'+load+'</span>'+button('grade:frame',D('Grade','整地'),'',!w.rovers.length||onSupplyRun(w.rovers[0]))+'</div>'
}
function equipmentReading(c,preview=false){
 if(!c||w.tip)return ''
 const light=preview?{...w,cells:w.cells.map(b=>b.id===c.id?c:b)}:w
 const prefix=preview?D('At current Sun','現在の日照での予測'):D('Installed','設置済み')
 if(c.k==='film'){
  const angle=sunFactor(light,c),full=filmPower({vis:1},angle),kw=filmPower({vis:1},angle,c.plantDust)
  return prefix+'　'+(kw*(1-(c.damage||0))*1000).toFixed(1)+' W<br>'+D('Dust loss ','砂による損失 ')+((full-kw)*1000).toFixed(1)+' W'+(c.damage?D('　Damage ','　損傷 ')+(100*c.damage).toFixed(1)+'%':'')
 }
 if(c.k==='solar')return prefix+'　'+(2.4498*trackingLight(light,c)*(1-(c.damage||0))*Math.exp(-(c.plantDust?.[0]||0))).toFixed(3)+' kW'
 if(c.k==='pv'){
  const p=lunarPanel(light,c)
  return prefix+'　'+D('Net ','送電 ')+(1000*p.net).toFixed(1)+' W　η '+(100*p.efficiency).toFixed(2)+'%<br>'+
   D('Sunlit ','受光 ')+(p.light*100).toFixed(1)+'%　'+D('Drive / cable ','追尾 / 線損 ')+
   (1000*p.drive).toFixed(1)+' / '+(1000*p.loss).toFixed(2)+' W<br>'+
   D('Dose / cycles ','線量 / 熱サイクル ')+(c.pvDose||0).toFixed(3)+' Gy / '+(c.pvCycles||0).toFixed(2)
 }
 if(c.k==='reflector'){
  const b=mirrorBeam(light,c),duty=preview?1:rates(w).tracking[c.id]||0
  return prefix+'　'+(c.aim==='ice'?D('Ice','採氷地点'):D('Kiln','焼結炉'))+' · '+b.distance.toFixed(1)+' m<br>'+
   D('In / reflected / absorbed ','入射 / 反射 / 吸収 ')+[b.incident,b.reflected,b.absorbed].map(v=>(1000*v*duty).toFixed(2)).join(' / ')+' W<br>'+
   D('Delivered ','到達 ')+(b.kw*duty*1000).toFixed(2)+' W'
 }
 if(c.k==='mirror'){
  const beam=mirrorBeam(light,c),heat=beam.kw*(preview?1:rates(w).tracking[c.id]||0)
  return prefix+'　'+D('Clear ','光路 ')+Math.round(beam.visible*100)+'%<br>'+
   D('Heat ','集光熱 ')+heat.toFixed(2)+' kW　'+D('Useful ','有効 ')+(heat*MIRROR.useful).toFixed(2)+' kW'
 }
 if(c.k==='block'&&!preview)return prefix+'　'+Math.round(c.kelvin)+' K<br>'+
  D('All blocks · heater demand saved ','全ブロックの保温負荷低減 ')+rates(w).saved.toFixed(2)+' W'
 return ''
}
// Keep the number input mounted during the live load and settlement updates.
function buildPanel(c,q,j,eta){
 const stone=w.realism.structure&&masonry()
 const cap='<div class="spread"><span class="cap">'+D('ANCHOR','接合元')+'　#'+c.id+'</span>'+
  (stone?button('jumpStress',D('Stress ↓','応力予測 ↓')):'')+button('advise',ico('goal')+D('Suggest','候補'))+'</div>'
 const anchor=c.metal||stone&&c.id?(c.metal?metalName(c.metal,ja):stone.name(c.shape))+(c.tie?' + '+(c.fiberTie?metalName('brace',ja):D('tie','タイロッド')):'')+'<br>':''
 const info='<div class="extra"><small class="mono">'+anchor+'X '+c.x+'　Y '+c.y+'　Z '+c.z.toFixed(2)+' m</small>'+(c.k&&u.k!==c.k?'<h3>'+name(c.k)+'</h3>':'')+'</div>'
 const pick='<div class="row">'+button(stone?'shapes':'cell',stone?D('Shape ▾','部材 ▾'):ico('cell')+D('Cell','セル'),u.k?'':'sel')+button('fission',D('Fission','原子炉'))+button('catalog',D('Menu','建設一覧')+' ▾',u.k?'sel':'')+'</div>'
 const tools='<div class="flex wrap constructionTools">'+button('rotate','↻ '+D('Face','面')+' '+key('rotate'),'',!!u.k)+
  button('chain',(u.chain?'✓ ':'')+D('Repeat','連続'),u.chain?'sel':'')+button('register',D('Assign','登録'),assignment?'sel':'')+
  button('cancelBuild',D('Cancel','取消'))+'</div>'
 const settings=u.k?'<h3>'+name(u.k)+'</h3>':(stone?stone.controls(w,u):'')+
  (u.metal?button('shape:frame',metalName(u.metal,ja)+' 10 kg × '+w.metal.stock[u.metal]+'　×','sel'):'')+
  (w.metal.stock.brace||u.tie==='fiber'?button('fiberTie',metalName('brace',ja)+' × '+w.metal.stock.brace,u.tie==='fiber'?'sel':''):'')+
  (w.metal.stock.tie||u.tie==='local'?button('localTie',D('Lunar tie rods','月産タイロッド')+' × '+w.metal.stock.tie,u.tie==='local'?'sel':''):'')+
  '<div class="pad">'+menu(tags.map((v,i)=>[i,v]),u.dir,'d:')+'</div><div class="spread height">'+
  '<label for="frameHeight">'+D('Height','高さ')+' (m)</label>'+button('adjust:-1','−','',false,'−1 cm')+
  '<input id="frameHeight" type="number" required min="0.30" max="1.50" step="0.01" inputmode="decimal">'+button('adjust:1','+','',false,'+1 cm')+'</div>'
 const builders=[[-1,D('Suggest','提案')],[0,'A'],[1,'B']].map(([v,s])=>button('who:'+v,s,attr(v,u.who),v>=w.equipment.builder||w.lost.includes(v))).join('')
 const bottom='<div class="spread"><small>'+D('Builder','結合機')+'</small><div class="buttons">'+builders+'</div></div><div class="hint" id="actual"></div>'+
  '<div class="row">'+button('prev','‹')+button('remove',D('Detach','取り外す'),'',!c.id&&!c.k||!!j||!!w.tip)+button('next','›')+'</div>'
 html('desk','<section class="panel">'+cap+info+pick+tools+settings+'<div id="prediction" class="hint"></div><hr>'+bottom+'</section>')
 const input=$('frameHeight')
 if(input)input.disabled=!!u.metal
 if(input&&input.dataset.value!==String(u.h)){
  if(input!==document.activeElement)input.value=u.h.toFixed(2)
  input.dataset.value=u.h
 }
 const invalid=input&&!input.validity.valid
 let status=q.err?txt(q.err):q.k==='film'?D('Extends 3 m north. Track stays open.','北へ3 m展開。レールは通行可。'):q.k?D('This module closes the track.','設置後は通行不可。'):''
 if(j?.stuck&&j.id===c.id)status=txt(j.phase==='lock'?'jam':'rail')
 else if(q.err==='taken'&&j&&j.id===c.id&&!j.fixed)status=w.jobs.length<w.equipment.builder-w.lost.length?
  D('Reserved. Stage the other builder on a different face.','ここは作業中です。別の面を選ぶと次の焼結を予約できます。'):txt('busy')
 else if(q.err==='taken'&&u.k&&!w.cells.some(v=>v.id&&!v.k&&route(w,v.id)))status=D('No empty rail. Choose Suggest to add a frame.','空きセルなし。「候補」で先にセルを追加してください。')
 const warnings=q.warnings?.length?'<div class="warning">⚠ '+q.warnings.map(k=>k==='load'&&q.critical?.open?D('Support both ends of the arch.','アーチの両側に支えが必要です。'):txt(k)).join(' · ')+'</div>':''
 const timing=eta.place==null?'':'<div class="estimate">'+D('Rated times','定格での目安')+'<br>'+(eta.print?D('Sinter ','焼結 ')+duration(eta.print)+'　':'')+D('Install ','設置 ')+duration(eta.place)+(q.k==='fab'?'<br>'+D('Assembly ','回収車組立 ')+duration(eta.assembly):'')+'</div>'
 const reading=equipmentReading(c)||(!q.err&&q.k?equipmentReading(q.dest,true):'')
 if(reading&&q.k===c.k&&q.err==='taken')status=''
 const opening=j&&unroll(j)&&j.id===c.id&&j.phase==='lock'&&!j.fixed
 if(opening)status=j.reclaim?D('Folding before pickup','収納・回収中'):j.k==='reflector'?D('Deploying mirror','鏡の展開中'):D('Hold until the end bar locks.','先端の固定後に発電を開始します。')
 const orderTie=q.err==='tie'&&w.free?button('tieOrder',D('Supply flight','補給便へ')):''
 const materials='<div class="requirements">'+D('Grid snap','格子吸着')+' · '+(q.metal?metalName(q.metal,ja)+' 10':specs[q.k]?.lunar?name(q.k)+' × 1 · '+specs[q.k].mass:rounded(q.cost))+' kg'+
  (q.spares?D(' + parts ',' ＋ 部品 ')+q.spares+' kg':'')+(q.core?' + ◆ '+q.core:'')+(q.tie?' + '+(q.localTie?metalName(q.fiberTie?'brace':'tie',ja):itemName('tie',ja)):'')+
  (specs[u.k]?.imported?D(' + Earth kit ×1',' ＋ 輸入品 ×1'):'')+'</div>'
 const prediction=invalid?'<span class="red">'+txt('height')+'</span>':
  materials+buildPower(w,q,D,u.who)+(reading?'<div class="estimate">'+reading+'</div>':'')+timing+forecast(q)+warnings+'<span class="'+(q.err&&!opening?'red':'aqua')+'">'+status+'</span>'+orderTie+
  (stone?stone.forecast(q,j):'')
 const actual=(stone?stone.actual(w):D('Peak moment','最大曲げ')+'　<span class="'+(w.stress>.7?'red':'aqua')+'">'+Math.round(w.stress*PLANT.joint)+' N·m ('+Math.round(100*w.stress)+'%)</span><br>')+D('Deck tilt','甲板の傾き')+' '+(deckTilt(w)*1000).toFixed(2)+' mrad'+(j?.contacts?'　'+D('Live ','通電 ')+j.contacts+'/2':'')
 for(const [id,s] of [['prediction',prediction],['actual',actual]]){
  const el=$(id)
  if(el.last!==s){el.innerHTML=s;el.last=s}
 }
 return invalid
}
const phases={
 pad:['Offshore launch pad · Night','夜間打ち上げ・海上発射台'],
 ignition:['Ignition and liftoff','点火・離昇'],
 turn:['Gravity turn','重力ターン'],
 maxq:['Maximum dynamic pressure','最大動圧'],
 cutoff:['First stage cutoff','第1段 燃焼終了'],
 stage:['Stage separation','第1段 分離'],
 second:['Second stage ignition','第2段 点火'],
 fairing:['Fairing separation','フェアリング分離'],
 insertion:['Earth orbit insertion','地球周回軌道投入'],
 parking:['Parking orbit','地球待機軌道'],
 tli:['Translunar injection · TLI','月遷移噴射・TLI'],
 release:['Lander separation','着陸船分離'],
 earthbound:['Earth departure','地球離脱'],
 coast:['Coast to the Moon','月へ巡航'],
 approach:['Lunar approach','月に接近'],
 loi:['Lunar orbit insertion','月周回軌道投入'],
 orbit:['Lunar polar orbit','月の極軌道'],
 deorbit:['Descent orbit insertion','降下軌道投入'],
 braking:['Braking burn','減速噴射'],
 descent:['Powered descent','腹部エンジンで降下'],
 gear:['Landing gear deployment','着陸脚を展開・接地'],
 deploy:['Factory deployment','格納庫を開放・工場を展開']
}
function telemetry(){
 if(atGoal){
  html('intro',briefing(widget(),w.free))
  return
 }
 const {phase,time,altitude,speed,body,rate,groundSpeed,q}=u.flight
 const field=(label,id)=>'<div><div class="cap">'+label+'</div><b id="'+id+'"></b></div>'
 html('intro',brand+'<div class="buttons">'+button('clean',ico('sky'),'',false,D('Hide HUD','表示を消す')+' · '+key('clean'))+button('menu','⚙','',false,D('Pause menu','一時停止メニュー'))+button('skip',D('Skip','スキップ')+ico('go'))+'</div>'+
  '<div class="film"><div id="subtitles" role="status"></div><div class="spread"><div><div class="cap">LR–01　/　<span id="primary"></span></div><h1 id="phase"></h1></div>'+
  '<div id="telemetry">'+field(D('ELAPSED','経過時間')+' <em id="warp"></em>','met')+
  field(D('ALTITUDE','高度'),'altitude')+field('<span id="speedFrame"></span>','velocity')+'</div></div><div class="meter"><div id="flight"></div></div></div>')
 const sub=preparingFlight?D('Preparing the launch camera…','発射場の映像を準備しています…'):caption?D(...lines[caption]):''
 if($('subtitles').textContent!==sub)$('subtitles').textContent=sub
 $('speedFrame').textContent=groundSpeed?D('REL. SPEED','対地速度'):D('INERTIAL','慣性速度')
 $('primary').textContent=tierName(w.plan.tier)+'　/　'+(body==='earth'?D('EARTH','地球'):D('MOON','月'))
 $('phase').textContent=D(...phases[phase])+(phase==='maxq'?'  ·  '+(q/1000).toFixed(1)+' kPa':'')
 const t=Math.abs(Math.floor(time))
 $('met').textContent=(time<0?'T−':'T+')+hms(t)
 $('warp').textContent=Number(rate.toFixed(1)).toLocaleString('en-US')+'×'
 $('altitude').textContent=altitude<1000?altitude.toFixed(1)+' m':altitude<1e6?(altitude/1000).toFixed(1)+' km':fmt(Math.round(altitude/1000))+' km'
 $('velocity').textContent=(speed<100?speed.toFixed(1):fmt(Math.round(speed)))+' m/s'
 $('flight').style.width=(filmTime*100/filmLength(shortFlight)).toFixed(2)+'%'
}
function readout(){
 refreshDisplay()
 document.documentElement.lang=ja?'ja':'en'
 if(!w)return
 const active=world.teleop.active&&u.intro>=9
 $('pilots').hidden=!active
 $('earthReadout').hidden=active||w===world||!world.downlink||inFlight()
 if(active){
  $('game').hidden=$('intro').hidden=true
  $('pilots').classList.toggle('stereo',stereo)
  const p=world.teleop,ui={D,button,paused,speed,stereo}
  pilotHUD(p,remotePacket(),{...ui,html})
  html('pilButtons',pilotControls(p,ui))
  return
 }
 if(inFlight()){
  $('intro').hidden=false;$('game').hidden=true
  telemetry()
  return
 }
 $('intro').hidden=true;$('game').hidden=false
 if(!w.realism.structure){u.shape='frame';if(u.tie!=='local'&&u.tie!=='fiber')u.tie=false}
 if(!cell(w,u.sel))u.sel=0
 const score=origin(w)
 let r=w.rovers[0],build=u.mode==='build',drive=u.mode==='drive',c=cell(w,u.sel),b=future(w),j=w.jobs[0]
 let q=u.preview=quote(b,u.sel,u.dir,u.h,u.k,u.shape,u.tie,u.k?'':u.metal)
 let [ix,title,hint]=tip()
 const rx=w.radio?.report||surfaceReadouts(w)
 const live=rates(w)
 samplePower(series,w)
 $('game').classList.toggle('building',build)
 $('game').classList.toggle('driving',drive)
 const preview=r&&dumpPreview(w,r)
 const task=instruction(w,u,lesson,widget(),preview)
 if(task&&task.step!==lesson.step){
  lesson.step=task.step;save()
  $('lesson').scrollTop=0
  if(task.step===lessons)note(D('Training complete · Field guide for a review','手ほどき完了・見直しは手引きから'))
 }
 $('lesson').hidden=!task?.action||!!u.observe
 $('objective').hidden=!$('lesson').hidden
 $('game').classList.toggle('learning',!$('lesson').hidden)
 const call=control.update(task?.action?task.step:null,performance.now())
 $('transmission').hidden=!call.active||!!modal
 if(call.active)html('transmission','<strong>'+D('Earth Control','地球管制')+'</strong> '+D(...lines[call.active]))
 if(task?.action){
  const select=task.step===1
  html('lesson','<div class="spread"><strong>'+D('Field training','手ほどき')+'　'+two(task.step+1)+' / '+lessons+'</strong><span>'+button('repeatVoice',D('Replay','聞き直す'))+button('skipLesson',D('Skip','飛ばす'))+'</span></div><h2>'+(select?button('inspect:rover:0',D('Select collector 01','回収車 01 を選択'),'hot'):task.action)+'</h2><p>'+task.why+'</p>'+
   (call.hint?'<p class="stepHint">'+task.hint+'</p>':'')+
   '<div class="radioLine" role="status"><b>'+D('Earth Control','地球管制')+'</b> '+D(...lines[call.id])+'</div>')
 }
 html('stats','<div class="binRead"><small>'+D('Base stores','基地の倉庫')+'</small><b>'+D('Regolith ','レゴリス ')+kg(w.raw)+' kg　'+D('Feed ','焼結材 ')+kg(rx.feed)+' kg</b></div>'+
  button('power','<span><small>'+D('Base power','基地の電力')+'　'+D('Stored ','蓄電 ')+w.store.toFixed(1)+' kWh</small><b>'+D('Load ','消費 ')+(live.draw*live.grid).toFixed(1)+' kW　'+D('Generation ','発電 ')+live.gen.toFixed(1)+' kW</b></span>','gridRead')+
  '<div class="fundRead"><small>'+D('Funds','資金')+'</small><b>'+fmt(w.credits)+' Cr</b></div>')
 $('game').classList.toggle('observing',!!u.observe)
 $('finder').hidden=!u.observe
 if(u.observe){
  const names={rover:D('Collector ','回収車 ')+two(w.camera+1),mast:D('Spectral camera','分光カメラ'),ice:D('Cold trap','永久影'),rim:D('Ridge','尾根')}
  names.walk=D('Interior tour · WASD','内部見学 · WASD')
  const az=((-u.az*deg%360)+360)%360
  if(u.observe==='eva'){
   const v=u.helmet
   html('finder',evaButtons(w,ui(),true)+groupHelmet(v))
  }else html('finder','<span class="mono">'+names[u.observe]+'　'+(u.offline?D('No signal','信号なし'):'AZ '+az.toFixed(1)+'°　EL '+(-u.alt*deg).toFixed(1)+'°')+'</span>'+
   (u.walk?button('xr','VR'):'')+button('clean',D('Hide HUD','表示を消す')+' · '+key('clean'))+button('resetCam',D('Back to base','基地へ')))
 }
 const tool=(cmd,icon,title)=>button(cmd,ico(icon),'',false,title+(bindings[cmd]?' · '+key(cmd):''))
 html('tools',tool('search','search',D('Search','検索'))+
  button('notices',ico('notice')+(unread?'<i>'+unread+'</i>':''),'',false,D('Notices','知らせ')+' · '+key('notices'))+
  tool('guide','goal',D('Field guide','手引き'))+button('menu','⚙','gear',false,D('Pause menu','一時停止メニュー')+' · Esc'))
 const eta=estimates(w,build?q:null)
 timeline(eta.active)
 $('objective').dataset.key='goals'
 $('objective').ariaLabel=D('Goals','目標')+' · '+title
 html('objective','<div class="cap"><em>'+(w.free?D('FREE BUILD','自由建設'):D('FIRST CONTRACTS','初期契約')+(ix<6?'　0'+(ix+1)+' / 06':''))+' ・ '+profileName()+'</em>　↗</div><h2>'+title+'</h2><p>'+hint+'</p>'+(w.free||ix>=6?'':'<div id="steps">'+Array.from({length:6},(_,i)=>'<i class="'+(i<=ix?'on':'')+'"></i>').join('')+'</div>'))
 $('rail').hidden=!drive||!!u.selected
 const el=w.sun.el*deg
 html('rail','<b>'+D('Collector 01','回収車 01')+'</b> · '+(w.realism.battery?D('Onboard pack','車載電池'):D('Base supply','基地給電'))+'<br>'+D('SOUTH POLE','月の南極域')+'　<b>'+siteLabel().split(' · ')[0]+'</b><br>'+D('Sun','太陽高度')+'　<b>'+(el<0?'−':'')+Math.abs(el).toFixed(1)+'°</b>　'+D('Ground','地表')+'　<b>'+Math.round(drive?groundTemperature(w.sun,r.x,r.y,w):w.temp)+' K</b><br>'+(drive?D('Speed','速度')+'　<b>'+Math.abs(r.v).toFixed(2)+' m/s</b>　'+D('Slip','スリップ')+'　<b>'+Math.round(Math.abs(r.v||r.w?r.slip:0)*100)+'%</b><br>'+D('Sinkage','沈下')+'　<b>'+(r.sink*1000).toFixed(1)+' mm</b>　'+D('Drive','駆動')+'　<b>'+Math.round(tractionDraw(r))+' W</b><br>':'')+(drive&&w.realism.battery?D('Battery ','回収車電池 ')+'<b>'+(r.kwh??PACK).toFixed(3)+' / '+PACK+' kWh</b><br>':'')+D('Contracts ','契約達成 ')+'<b>'+Object.keys(w.accounts.paid).length+' / '+contracts.length+'</b><br><small>'+D('Lunar material ','月産材 ')+'<em>'+rounded(score.local)+' kg</em></small>')
 const nav=(id,icon,label,off=false)=>button(id,ico(icon)+'<span>'+label+'</span>',id==='m:'+u.mode?'sel':'',off,label+(bindings[id]?' · '+key(id):''))
 html('tabs',nav('m:base','base',D('Base','基地'))+nav('m:drive','drive',D('Drive','運転'),!r)+
  nav('m:build','build',D('Build','建設'),!c)+nav('production','lab',D('Flow','生産'))+
  nav('fleet','bot',D('Fleet','機体'))+nav('earth','earth',D('Earth','地球'))+
  nav('ops','menu',D('More','運営')))
 $('desk').hidden=!build
 const quick=build||u.town&&u.town.kind!=='rooms'
 $('quick').hidden=!quick
 if(quick)html('quick',toolbar(w,u,slots,assignment,ui()))
 const routeForm=u.lineDraft&&(u.lineDraft.kind==='driver'?driverEditor:lineEditor)(w,u.lineDraft,ui())
 if(routeForm)u.linePreview=routeForm.preview
 const draft=u.town&&townEditor(w,u.town,ui())
 if(draft)u.buildPreview=draft.preview
 const detail=draft?.html||routeForm?.html||u.selected&&inspector(w,u.selected,ui())
 $('inspect').hidden=!detail
 $('game').classList.toggle('inspecting',!!detail)
 if(detail)updateInspector(detail)
 else if(u.selected)deselect()
 const work=j?(j.who?'B':'A')+'　'+(w.tip?D('Offline','作業停止'):j.retreat?D('Withdrawing','引き戻し中'):j.reclaim?D('Dismantling','撤去中'):j.phase==='lock'&&j.fit?masonry().lock(j):j.stuck?D('Rail stop','台車停止'):j.salvage?D('Recovery','部材回収'):j.p<1?D('Sintering','焼結中'):j.phase==='back'?D('Returning','帰還中'):j.phase==='grip'?D('Gripping','把持'):j.phase==='out'?D('Transport','運搬中')+' '+Math.abs(j.v).toFixed(2)+' m/s':unroll(j)&&j.q>=PLANT.place&&!j.fixed?D('Deploying','展開中'):D('Locking','締結中')):''
 const prog=j?j.p<1?j.p*.5:j.phase==='back'?.8+.2*(1-j.s/(j.len||1)):j.phase==='lock'?.8+.2*clamp(j.q/(PLANT.place+unroll(j)+(j.fit?.units||j.undo||0))):.5+.3*j.s/(j.len||1):w.progress||undefined
 let action=''
 if(u.lineDraft){
  action=meter(D('ROUTE','敷設経路'),D('Click to add a waypoint','地面をクリックで経由点を追加'))+
   button('routeUndo','↶','',!u.lineDraft.points.length)+button('routeLay',D('Lay route','敷設'),'hot',!u.linePreview?.length||!!u.linePreview?.err)
 }else if(u.service&&w.maintenance?.active){
  action=meter(D('SERVICE','保守作業'),jobLabel(w.maintenance.active,D),w.maintenance.active.progress)+button('station:health',D('Schedule','保守の予定'),'main')
 }else if(u.truck!=null&&w.health?.['rover'+u.truck]?.failed){
  action=button('asset:rover'+u.truck,D('Stopped · schedule service','故障停止・保守の予定へ'),'hot')
 }else if(u.outpost){
  const kind=u.outpost.kind
  action=button('m:base',ico('home')+D('Base','基地へ'))+button(kind==='ice'?'polar':kind==='supply'?'earth':kind,kind==='ice'?D('Ice','採氷'):kind==='fission'?D('Reactor','原子炉'):kind==='driver'?D('Launch','射出'):D('Supply','補給便'),'hot')
 }else if(u.impact){
  const i=w.impacts.indexOf(u.impact)
  action=button('m:base',ico('home')+D('Return','基地へ'))+(i<0?'':button('survey:'+i,ico('goal')+D('Survey map','探査地図'),'hot'))
 }else if(u.rack){
  action=button('m:base',ico('home')+D('Base','基地へ'))+button('industry',D('Production','酸素・計算'),'hot')
 }else if(u.port){
  action=button('m:base',ico('home')+D('Base','基地へ'))+button('port',D('Manage pad','着陸場の運用'),'hot')
 }else if(u.gradePick){
  action=button('grade:resume',D('Click the ground or go back','地面をクリック / 設定に戻る'),'hot')
 }else if(build){
  const invalid=buildPanel(c,q,j,eta)
  action=meter(j?D('JOB ','作業 ')+w.jobs.length:specs[u.k]?.lunar?D('DOCK STOCK','ドック在庫'):u.k==='film'?D('ROLLS','薄膜在庫'):D('SINTER MASS','焼結質量'),j?work:invalid?'—':specs[u.k]?.lunar?name(u.k)+' × '+w.metal.stock[u.k]:u.k==='film'?w.cargo.film+D(' in hold',' 組'):rounded(q.cost)+' kg　'+rounded(q.cost*1.5)+' MJ'+(q.core?' + '+q.core+' ◆':''),prog)
  if(j?.stuck&&!w.tip)action+=j.phase==='out'||j.phase==='lock'?button('retreat',D('Recall carriage','台車を戻す'),'hot'):button('rail',D('Rail stop','台車停止'),'',true)
  else{
   if(q.err==='stock'&&!invalid&&r&&(w.equipment.sieve||count(w,'mill')))action+=onSupplyRun(r)?button('cargoInfo',cargoTask(r),'main'):button('m:drive',D('Drive','運転'),'main')
   action+=button('place',ico('build')+D('Confirm position','位置を確定'),'hot',invalid||!!q.err||!!j?.salvage||w.jobs.length>=w.equipment.builder-w.lost.length||w.jobs.some(j=>j.who===u.who))
  }
 }else if(w.tip){
  action=button('settings',D('Factory offline · Settings','作業停止・設定'),'main')
 }else if(!r){
  action=button('earth',ico('go')+D('Earth desk','地球との窓口'),'hot')
 }else if(w.health?.rover0?.failed){
  action=button('station:health',D('Collector 01 stopped · service','回収車 01 故障停止・保守へ'),'hot')
 }else if(drive&&!onSupplyRun(r)&&!r.unloading){
  action=drivePanel(w,r,preview,widget(),lesson)
 }else if(r.unloading){
  action=meter(D('ROVER 01','回収車 01'),D('Unloading','荷下ろし中'))
 }else if(onSupplyRun(r)){
  action=meter(D('ROVER 01','回収車 01'),cargoTask(r))+button('ops',D('More','運営'),'main')
  if(!drive&&c)action+=button('m:build',D('Build','建設へ'),'hot')
 }else{
  const load=D('Load ','積載 ')+r.load.toFixed(1)+' kg'
  action=meter(j?D('BUILDER','結合機'):w.progress?D('ASSEMBLY','生産'):D('Collector 01','回収車 01'),j?work:w.progress?Math.floor(100*w.progress)+'%':load,prog)
  if(w.raw&&rule(w,'sieve').when==='off')action+=button('sieveOn',D('Start sieve','ふるいを起動')+switchPower(w,'sieve',D),'hot')
  if(r.goal||r.grade||r.dig)action+=button('stop',D('Stop','停止'),'main')
  action+=button('helm',D('Drive 01','01 を運転'),'main')
 }
 html('action',action)
 html('trail',assignment?D('Choose a numbered slot','登録する番号を選択'):build?
  D('Pick an anchor','接合元を選択')+'　'+key('place')+' '+D('Place','施工')+'　'+key('catalog')+' '+D('Menu','一覧'):
  drive?D('Click ground or drive with WASD','地面を指定・WASD で運転'):'')
 $('trail').hidden=!!u.selected||(!drive&&!build)||!!u.gradePick
 $('joy').hidden=!drive||!!w.tip||onSupplyRun(r);$('mini').hidden=!drive||!!u.gradePick||!!u.selected||!!w.tip||u.supply!=null||u.truck!=null||!!u.impact||u.port
}
function markers(cam){
 if(u.intro<9)return
 if(u.remote&&!u.remote.external)return
 let list='',n=0,r=w.rovers[0]
 if(u.remote?.external){
  const f=u.remote
  const sites=u.mode==='build'||!r||onSupplyRun(r)?'':w.sites.filter(a=>a.m>0).slice(0,5).map(a=>button('inspect:site:'+a.id,'#'+a.id+'　'+kg(a.m)+' kg')).join('')
  const residual=f.recovery?D('On reconnection ','復帰時のずれ '):D('Residual ','ずれ ')
  html('earthReadout','<b>'+D('EARTH　/　Reported + predicted','地球管制　/　受信 ＋ 予測')+'</b>　'+D('Age ','観測から ')+f.age.toFixed(1)+' s　'+residual+(f.error?.cm.toFixed(1)??'—')+' cm<br><small>'+D('Hatching = unobserved','斜線は未観測')+'</small><div>'+sites+'</div>')
  html('markers','')
  cam={r:[0,0,false],post:()=>[0,0,false],ground:()=>[0,0,false]}
 }
 const tag=([x,y,show],s,id,col='')=>{
  if(!show||x<42||x>innerWidth-42||y<87||y>innerHeight-68)return
  list+='<div data-key="'+id+'" class="mark '+col+'" style="left:'+x.toFixed(1)+'px;top:'+y.toFixed(1)+'px"><span>'+s+'</span></div>'
 }
 if(!u.observe&&!u.gradePick&&u.inspectFocus&&w.crew?.enabled){
  const ship=w.crew.flight||w.crew.ship
  if(ship&&w.t>=(ship.arrival??ship.arrived))tag(cam.ground(ship.x,ship.y,3.08),D('Crew flight ','有人便 ')+two(ship.id)+'　'+(ship.plan?.count??w.crew.people.length)+D(' people',' 人'),'people','dock')
 }
 if(!u.observe&&!u.gradePick&&w.health){
  for(const [i,v] of w.rovers.entries()){
   const h=w.health['rover'+i]
   if(h?.failed)tag(cam.ground(v.x,v.y,1.48),two(i+1)+'　'+(h.stripped?D('Stripped','部品取り済み'):D('Failure','故障停止')),'asset:rover'+i,'fault')
  }
 }
 if(r&&!u.observe&&u.mode!=='build'&&!u.gradePick&&!w.tip&&u.supply==null&&u.truck==null&&!u.impact&&!u.port&&!u.rack&&!u.outpost){
  const hauling=onSupplyRun(r)
  const active=lesson&&lesson.step<lessons,points=fieldPoints(lesson)
  const battery=w.realism.battery?((r.kwh??PACK).toFixed(2)+' kWh'):D('base supply','基地給電')
  if(hauling&&!u.service)tag(cam.r,cargoTask(r),r.service==='maintenance'?'station:health':'cargoInfo','dock')
  else if(!hauling){
   if(!active&&u.mode!=='drive'&&!u.service&&!r.grade)for(const a of w.sites.filter(a=>a.m>0).slice(0,4))
    tag(cam.ground(a.x,a.y,.53),'#'+a.id+' · '+kg(a.m)+' kg','inspect:site:'+a.id,'dim')
   const state=r.tipping?D('Tipping','排出中'):r.aligning?D('Turning','旋回中'):r.goal||Math.abs(r.v)>.04?D('Moving','走行中'):D('Stopped','停止中')
   tag(cam.r,D('Collector 01','回収車 01')+' · '+state+' · '+r.load.toFixed(1)+' kg · '+battery,'inspect:rover:0',active&&u.mode!=='drive'?'lit':'vehicle')
   if(u.mode==='drive'&&(!active||lesson.step>=3&&lesson.step<=9)){
    for(const [id,p] of Object.entries(points)){
     const i={A:3,B:5,H:7}[id]
     if(active&&(i===7?lesson.step<7:i!==lesson.step))continue
     tag(cam.ground(p.x,p.y,.12),id+(id==='H'?D(' Hopper',' 投入口'):'')+D(' · Stop',' で停止'),'point:'+id,'lit')
    }
   }
   if(r.goal&&u.mode!=='drive')tag(cam.ground(r.goal.x,r.goal.y,.01),D('Target','目標点'),'pointForm','dim')
  }
  let dot=({x,y},r,fill)=>'<circle cx="'+(x*6.5+73)+'" cy="'+(31-y*6.5)+'" r="'+r+'" fill="'+fill+'"/>'
  html('mini','<div class="cap">'+D('Drive map','走行図')+'</div><svg viewBox="0 0 146 106"><path stroke="#9bbfd327" d="M0 31h146M0 64h146M0 96h146M21 20v80M73 20v80M125 20v80"/><rect x="16" y="21" width="57" height="16" fill="#607181" rx="5"/>'+w.cells.map(a=>dot(a,2.9,'#bdcdd4')).join('')+w.sites.map(a=>dot(a,2.4,'#ffb84a')).join('')+dot(dock,3,'#bed384')+w.rovers.map((a,i)=>dot(a,i?2.5:4,i?'#bdd58d':'#ffffff')).join('')+'</svg><div class="points">'+Object.keys(points).map(id=>button('point:'+id,id,'',false,id+' · '+waypointNote(D))).join('')+button('pointForm',D('XY','座標'))+'</div>')
 }
 html('markers',list)
}
let area={x:3,y:-2,width:1.2,height:1.2,z:.03}
function gradePreview(){
 const fields=[...$('gradeForm').elements]
 if(fields.some(f=>!f.validity.valid)){
  $('gradeStatus').textContent=D('Select a centre and dimensions in the work zone.','走行範囲内の中心と寸法を指定してください。')
  return
 }
 area=Object.fromEntries(fields.map(f=>[f.name,f.valueAsNumber]))
 u.grade=area
 const preview={...w,rovers:[{...w.rovers[0]},...w.rovers.slice(1)]}
 const valid=!grade(preview,0,area)
 const estimate=valid&&estimates(preview).active.find(a=>a.kind==='grade'&&a.who===0)
 $('gradeStatus').textContent=D('Ground at centre ','中央の地表高 ')+ground(area.x,area.y,w).toFixed(3)+' m'+
  (estimate?D(' · Est. ',' ・ 目安 ')+duration(estimate.seconds):'')
}
function stopSettings(){
 const options={
  ...(stationEnabled(w)?{incident:D('Wear, environment & losses','故障・環境・補給失敗'),maintenance:D('Service reports','保守の結果')}:{ }),
  ...(w.radio?{link:D('Link changes','通信状態の変化')}:{ }),
  crew:D('Crew flights & EVA','有人便と船外活動'),safety:D('Crew warnings & reports','住民への警告と調査報告'),
  impact:D('Stage impact','上段の衝突'),
  process:D('Job complete','工程の完了'),arrival:D('Cargo or visitor arrival','補給便・客機の到着'),power:D('Low power','電力不足'),
  dusk:D('Sunset','日没'),dawn:D('Sunrise','日の出'),tilt:D('Increasing tilt','傾きの進行'),
  broken:w.realism.structure?D('Structural failure','部材・継手の破損'):D('Joint break','継手の破断'),down:D('Base tipping','転倒の開始'),blocked:D('Rover stuck','回収車の立ち往生'),rail:w.realism.structure?D('Builder stuck','結合機の停止'):D('Carriage stuck','台車の停止')
 }
 return '<h3>'+D('Return to 1× automatically','自動で 1× に戻す出来事')+'</h3><div class="grid" id="stops">'+
  Object.entries(options).map(([key,label])=>button('stop:'+key,(stopOff[key]?'○ ':'✓ ')+label,stopOff[key]?'':'sel')).join('')+'</div><hr>'
}
function electricity(tab){
 const r=rates(w),energy=x=>x.toLocaleString('en-US',{maximumFractionDigits:2,minimumFractionDigits:2})
 const shiftsTitle=D('Priorities & shifts','優先順位と時間割')
 const line=(a,b)=>'<div class="spread"><span>'+a+'</span><b class="mono">'+b+'</b></div>'
 const unit=(label,value,u)=>'<div><small>'+label+'</small><b>'+energy(value)+'</b>'+u+'</div>'
 if(w.tip)return '<p>'+txt('down')+'</p>'
 const label=l=>loadLabel(l,D)
 const caution=w.radio?'<p class="caution">'+D('Switching off base services also stops command reception.','基地基本負荷を切ると管制指示も受信できなくなります。')+'</p>':''
 if(tab==='schedule'){
  let s='<div class="spread"><h3>'+shiftsTitle+'</h3>'+button('power',D('Now','いま'))+'</div>'+caution
  const ranks=D(['Low','Normal','High'],['低','標準','高'])
  const shifts={all:D('Always','終日'),day:D('Day only','昼のみ'),night:D('Night only','夜のみ'),off:D('Off','停止')}
  const rank=D('Priority','優先順位'),shift=D('Shift','時間割')
  s+='<p>'+D('After storage runs out, low-priority loads stop first. Equal priorities share power. Day runs from first light to sunset.','蓄電が切れると優先度の低い設備から止まります。同じ優先度なら電力を比例配分します。「昼」は日の出から日没までです。')+'</p>'
  s+='<div class="circuits"><small>'+D('Delivered now','現在の供給電力')+'</small><small>'+rank+'</small><small>'+shift+'</small>'
  for(const l of r.loads){
   const select=(field,caption,items)=>'<select data-circuit="'+l.id+'" data-field="'+field+'" aria-label="'+label(l)+' '+caption+'">'+
    Object.entries(items).map(([key,value])=>'<option value="'+key+'" '+(key===String(rule(w,l.id)[field])?'selected':'')+'>'+value+'</option>').join('')+'</select>'
   const i=Number(l.id.slice(5))
   const vehicle=w.realism.battery&&l.kind==='rover'&&w.rovers[i]
   const lights=vehicle&&r.lights.rovers[i]
   const mobile=vehicle&&packPower({...vehicle,aux:lights.aux},1,i===w.camera,lights.standby)<0
   const state=!l.enabled?shifts.off:l.kind==='grid'?D('Net ','送電 ')+(r.feeders[l.id.slice(4)].net*1000).toFixed(1)+' W':
    l.kind==='pv'?D('Net ','送電 ')+(r.pv[+l.id.slice(4)].net*1000).toFixed(1)+' W':l.kw?(l.kw*l.fraction).toFixed(3)+' kW'+(l.fraction<1?' · '+Math.round(100*l.fraction)+'%':''):mobile?D('On battery','車載電池')+' '+(vehicle.kwh??PACK).toFixed(2)+' kWh':D('Idle','待機中')
   s+='<div>'+label(l)+'<small class="'+(l.fraction<1?'red':'aqua')+'">'+state+'</small></div>'+select('rank',rank,ranks)+select('when',shift,shifts)
   s+=circuitPreview(w,r,l,{D,label})
  }
  return s+'</div>'
 }
 const f=outlook(w,true),guided=lesson?.step===15
 let s=powerPanel(w,r,series,{D,label,elapsed,guided},f)
 if(guided)return s
 s+='<details class="powerAdvanced"><summary>'+D('Power management and details','電力の管理と詳細')+'</summary>'+
  '<div class="flex wrap polarLinks">'+button('schedule',shiftsTitle,'sel')+button('winter:forecast',D('Winter outlook','越冬の見通し'))+
  button('winter:plant',D('Storage & towers','貯蔵と塔'))+button('winter:map',D('Solar atlas','日照地図'))+
  button('winter:task',D('Open challenges','公開課題'))+'</div>'+caution
 s+=gridOverview(w,r,ja)
 s+='<div class="powerLines">'+line(D('Roll-out PV','薄膜発電'),(r.film*1000).toFixed(1)+' W')+
  line(D('Mirror heat / electricity displaced','集光熱 / 焼結の節電'),r.received.toFixed(2)+' / '+r.direct.toFixed(2)+' kW')+
  line(D('Heat saved · store / blanket','保温負荷低減・蓄熱 / 断熱材'),r.saved.toFixed(2)+' / '+r.insulated.toFixed(2)+' W')+
  line(D('Power delivered','供給できた電力'),(r.draw*r.grid).toFixed(2)+' kW · '+Math.round(r.grid*100)+'%')+'</div>'
 if(w.equipment.glassworks||w.lunarOnly||w.cells.some(c=>specs[c.k]?.lunar)){
  // Apply the player's present priorities at this illumination, with the
  // battery depleted. A partial base supply also disables command reception.
  const baseOnly=w.radio?rates({...w,lunarOnly:true,store:0}).loads.find(l=>l.id==='base').fraction:1
  s+='<h3>'+D('Lunar generation','月産の発電')+'</h3><div class="powerLines">'+
   line(D('Net / generated incl. surplus','母線出力 / 累積発電量（余剰含む）'),(1000*r.lunar).toFixed(1)+' W · '+energy(w.lunarKwh)+' kWh')+
   line(D('Balance without imports','地球製発電源を切り離したときの差引'),(r.lunar-r.draw).toFixed(3)+' kW')+
   line(D('Near ice pit / heat absorbed','近い仮定の穴の受光 / 吸収熱'),(1000*r.iceBeam).toFixed(2)+' / '+(1000*r.iceHeat).toFixed(2)+' W')+'</div>'+
   (baseOnly<1?'<p class="caution">'+D('With lunar power alone at this light and an empty battery, base services receive ',
    '今の日照で月産だけにして蓄電が切れると、基地基本負荷への給電は ')+Math.floor(baseOnly*100)+'%'+
    D('. The radio cannot receive a reconnection command until full base power returns.',
    ' です。全量給電に戻るまで再接続の指示も受信できません。')+'</p>':'')+
   powerChange(r,{...w,lunarOnly:!w.lunarOnly},D,D('After switching','切替後'))+
   '<div class="flex wrap">'+button('lunarOnly:'+(w.lunarOnly?'off':'on'),w.lunarOnly?D('Reconnect other sources','他の発電源を再接続'):D('Use only lunar generation','月産セル以外を切り離す'))+
   button('metals:7',D('Make cells & mirrors','セル・鏡の製造'))+'</div>'+
   '<small>'+D('The battery stays connected. A running reactor continues to irradiate the site.','蓄電池は接続したままです。運転中の原子炉からの放射線は残ります。')+'</small>'
  for(const c of w.cells)if(c.k==='reflector'){
   const aim={...c,aim:'ice'}
   const ice=mirrorBeam({...w,cells:w.cells.map(b=>b===c?aim:b)},aim)
   s+='<p>#'+c.id+'　'+equipmentReading(c)+'<br><small>'+
    D('Ice site at full drive ','追尾全給電時の採氷地点 ')+(ice.kw*1000).toFixed(2)+' W</small></p>'+
    '<div class="row">'+button('aim:'+c.id+':furnace',D('Sintering furnace','焼結炉'),c.aim!=='ice'?'sel':'')+
    button('aim:'+c.id+':ice',D('Near ice','近場の採氷点'),c.aim==='ice'?'sel':'')+'</div>'
  }
 }

 s+='<hr><div class="spread"><b>'+D('Until next sunset','次の日没まで')+'</b><em class="mono">'+remaining(f.seconds)+'</em></div>'
 s+='<div class="powerValues future">'+unit(D('Generated','発電量'),f.generation,'kWh')+unit(D('Consumed','消費量'),f.used,'kWh')+unit(D('At sunset','日没時の蓄電'),f.store,'kWh')+'</div>'
 s+='<div class="powerLines">'+line(D('Unserved demand','電力不足分'),energy(Math.max(0,f.demand-f.used))+' kWh')+
  line(D('Storage capacity','蓄電容量'),r.cap+' kWh')+'</div>'
 s+='<p>'+D('Estimate with this layout and schedule. Finishes queued processes with parked vehicles. Excludes deliveries, construction and future jobs.','現在の配置・時間割で、車両を待機させ、投入済みの工程を終えた場合の概算です。補給・新設・追加の作業は含みません。')+'</p>'
 const winter=winterOutlook(w)
 s+='<hr><h3>'+D('Longest darkness · year ahead','今後1年で最も長い連続日陰')+'　'+winter.darkHours+' h</h3>'+
  '<div class="powerLines">'+line(D('Base + heating','基本負荷 ＋ 保温'),energy(winter.need)+' kWh')+
  line(D('Offset by stored heat','蓄熱で賄える分'),energy(winter.heatSaved)+' kWh')+
  line(D('Shortfall now / at full charge','現在の蓄電 / 満充電での不足'),energy(winter.shortfall)+' / '+energy(Math.max(0,winter.need-winter.cap))+' kWh')+'</div>'+
  '<small>'+D('Hourly terrain horizon at the base. No generation or other loads. Uses night shifts, present heat and battery reserves.',
   '基地の地形影を1時間刻みで推定。全発電源と他の負荷を止め、夜の時間割と現在の蓄熱・蓄電で試算。')+'</small>'
 return s+'<div class="row">'+button('fission',D('Fission','原子炉'))+button('catalog',D('Equipment','設備')+' ＋')+button('kit:film',D('Roll-out PV · ','薄膜を展開　残り ')+w.cargo.film,'hot',!w.cargo.film||!w.cells.length||!w.equipment.builder||!w.equipment.rails)+'</div></details>'
}
const tierName=k=>classLabel(k,ja)
const credits=x=>x.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2})+' Cr'
const litres=m3=>Number((1000*m3).toFixed(3))
const serviceTask=k=>({terminal:D('Spaceport works','宇宙港の工事'),tower:D('Ridge PV','発電塔の敷設'),steel:D('Deliver steel','鋼材を搬入'),maintenance:D('Service','保守作業中'),reactor:D('Reactor work','原子炉の設置・遮蔽'),freightPrint:D('Firing cargo tiles','補給場の舗装板を焼結'),freightLay:D('Paving freight pad','補給場の敷設'),berm:D('Building berm','土手工事'),pave:D('Firing tiles','舗装板を焼結中'),lay:D('Paving','舗装中'),connect:D('Connecting cable','ケーブル接続中'),disconnect:D('Recovering cable','ケーブル回収中'),reuse:D('Refuelling setup','給油の準備中')})[k]
const onSupplyRun=r=>!!(r&&(r.service||r.freight||r.loading||r.installing||r.ramp||r.goal?.id===-4||r.stalled?.id===-4))
 const cargoTask=r=>r.service==='line'?(r.stalled?D('Stuck','立ち往生'):w.lineWork?.replace?D('Replacing switch','開閉器交換中'):w.lineWork?.phase==='print'?D('Sintering','焼結中'):w.lineWork?.town?D('Construction','建築中'):D('Laying line','敷設中'))+' #'+w.lineWork?.id:
 r.haul?D('Transfer #','積替え #')+r.haul+' · '+kg(r.load)+' kg':
 r.service?serviceTask(r.service):r.waitDock?D('Waiting for the intake','投入口の空き待ち'):r.stalled?D('Stopped','立ち往生'):r.ramp?D('Disembarking','降車中'):r.loading?D('Loading','積み込み中'):
 r.installing?D('Fitting ','据付中 ')+itemName(r.installing[0],ja):r.freight?D('Hauling ','運搬中 ')+kg(r.load)+' kg':D('To lander','着陸機へ移動中')
const cargoName=k=>k==='feed'?name(k):itemName(k,ja)
const cargoList=items=>Object.keys(freight).filter(k=>items[k]).map(k=>cargoName(k)+(k==='feed'?' '+items[k]+' kg':' × '+items[k])).join('　')
const watch=(key,title,detail)=>'<div class="spread"><span>'+title+(detail?'<br>'+detail:'')+'</span>'+button(key,ico('goal')+D('View','見る'),'',false,title)+'</div>'
function surfaceFreight(){
 let s='',empty=''
 for(const [i,lander] of w.landers.entries()){
  const list=cargoList(lander.items)
  const row=watch('lander:'+i,tierName(lander.tier)+D(' lander ','着陸機 ')+two(i+1),list)
  if(list)s+=row
  else empty+=row
 }
 for(const [i,r] of w.rovers.entries())if(onSupplyRun(r))
  s+=watch('truck:'+i,name('rover')+' '+two(i+1)+'　'+cargoTask(r),r.freight?cargoList(r.freight):'')
 if(empty)s+='<details><summary>'+D('Empty landers','荷下ろし済みの着陸機')+'</summary>'+empty+'</details>'
 return s?'<hr><b>'+D('Surface deliveries','月面での回収状況')+'</b><div class="hint deliveries">'+s+'</div>':''
}
// This is an uncommitted draft. The simulation checks the full order again at booking.
let tier='small',items={},impact=false,point={x:16,y:-4},regional=false,surveyIndex=0
const surveyPanels=()=>surveyUI({D,button,tierName,elapsed,remaining})
const surveyLink=()=>w.impacts.length?button('survey',ico('goal')+D('Survey map','探査地図')+'　'+w.impacts.length):''
function focusImpact(h){
 mode('base',true)
 Object.assign(u,{impact:h,snap:true,az:.55,alt:w.t>h.t+10?.96:.33,dist:h.radius*3.25})
}
function supplyPanel(){
 if(w.order){
  const f=w.order,q=shippingQuote(w,f.tier,f.items)
  return '<p><em>'+tierName(f.tier)+D(' · Lands in ','・着陸まで ')+remaining(f.left)+'</em><br>'+cargoList(f.items)+'</p>'+
   '<p>'+q.mass+' kg　'+litres(q.volume)+' L　'+D('Budget ','現在の予算 ')+credits(w.credits)+'</p>'+
   '<small>'+D('Order again after touchdown or schedule flights at the spaceport.','通常枠は着陸後に次便を注文できます。宇宙港から定期便を予約できます。')+'</small>'+
   (f.stage?'<p>'+D('Upper stage impact in ','上段の衝突まで ')+remaining(f.stage.t-w.t)+'　X '+f.stage.x+'　Y '+f.stage.y+' m '+
    (inField(f.stage.x,f.stage.y)?button('crater',D('Watch','衝突地点を見る')):'')+'</p>':'')+
   '<p class="flex wrap">'+button('lander:'+w.landers.length,ico('goal')+D('View landing site','着陸地点を見る'))+surveyLink()+'</p>'+surfaceFreight()
 }
 const choices=Object.entries(flights).map(([key,f])=>
  button('tier:'+key,'<b>'+tierName(key)+'</b><em>'+credits(launchCost(f,w.economy))+'</em><small>'+rounded(f.cargo)+' kg</small><small>'+litres(f.volume)+' L</small>',attr(tier,key))).join('')
 const row=([k,f])=>{
  const label=cargoName(k)+(k==='feed'?' (kg)':k==='tie'&&!w.realism.structure?D(' (inactive)','（使用不可）'):'')
  const price=w.economy.prices[k].toLocaleString('en-US',{maximumFractionDigits:6})
  return '<div class="spread"><label for="qty-'+k+'">'+label+'<small>'+f.mass+' kg · '+litres(f.volume)+' L · '+price+' Cr</small></label>'+
   '<div class="buttons">'+button('minus:'+k,'−','',!items[k],label+' −1')+
   '<input id="qty-'+k+'" name="'+k+'" aria-label="'+label+'" type="number" min="0" step="1" inputmode="numeric" value="'+(items[k]||0)+'">'+
   button('plus:'+k,'+','',false,label+' +1')+'</div></div>'
 }
 const rows=Object.entries(freight).filter(([k])=>!fittings[k]).map(row).join('')
 const available=Object.entries(fittings).filter(([k])=>fittingSlots(w,k)>0)
 const section=(key,parts,title,hint)=>parts.length?'<details id="'+key+'" '+(parts.some(([k])=>items[k])?'open':'')+'><summary>'+
  title+'</summary><small>'+hint+'</small>'+parts.map(row).join('')+'</details>':''
 const extras=section('vitamins',available.filter(([k])=>Object.hasOwn(vitamins,k)),D('Precision parts · vitamins','月産機械の地球製部品・ビタミン'),
  D('Collectors return each kit to the intake. Quantities are whole packs.','回収車が投入口まで運びます。数量は梱包単位です。'))+
  section('townCargo',available.filter(([k])=>Object.hasOwn(townCargo,k)),D('Habitat & electronics','居住区・計算チップ・精密部品'),
   D('One rigid ring per bay. Reserve oxygen and water before filling.','各区画に剛体枠が1個必要です。充填前に酸素と水を備蓄してください。'))+
  section('fittings',available.filter(([k])=>!Object.hasOwn(vitamins,k)&&!Object.hasOwn(townCargo,k)),D('Deck equipment','船上設備を追加'),
   D('Collectors bring the crates and install each complete set.','回収車が分割貨物を運び、全箱がそろうと据え付けます。'))
 return '<div class="dispatch"><div><div class="spread wrap"><span>'+D('Launch class & cost','等級と打ち上げ費用')+'</span><b class="mono">'+D('Budget ','予算 ')+credits(w.credits)+'</b></div>'+
  '<div id="tiers">'+choices+'</div><small>'+D('All classes · Earth to surface in ','全等級共通・地球から着陸まで ')+duration(flights[tier].flight)+'</small>'+
  '<div id="manifest">'+rows+extras+'</div><small>'+D('Dispatch under Fleet → Routes. Collectors drive down, then carry the remaining cargo into stock.','「機体」→「運搬経路」で配車すると回収車が自走で降ります。ほかの荷物は回収車が運ぶと在庫に加わります。')+'</small></div>'+
  '<div>'+surveyPanels().editor(point,impact)+landingEditor(w,tier,D,button)+'</div></div><div id="shipping" aria-live="polite"></div>'+surfaceFreight()
}
function updateShipping(problem=''){
 const siteError=updateLanding(w,tier,D,button,duration)
 let invalid=false
 items={}
 for(const input of $('manifest').querySelectorAll('input')){
  const k=input.name,n=input.valueAsNumber
  if(!input.validity.valid||input.value&&!Number.isSafeInteger(n))invalid=true
  items[k]=n>0&&Number.isSafeInteger(n)?n:0
  input.previousElementSibling.disabled=!items[k]
 }
 const q=shippingQuote(w,tier,items,impact?point:null),f=flights[tier],err=invalid?'invalid':q.err||problem||siteError
 const candidate=q.stage||stagePlan(tier,point)
 const moon=$('destination').querySelector('[data-key="stage:moon"]')
 moon.disabled=candidate.err==='propellant'
 moon.classList.toggle('sel',impact)
 moon.previousElementSibling.classList.toggle('sel',!impact)
 $('aimFields').hidden=!impact
 $('predictionStage').innerHTML=surveyPanels().preview(w,candidate,impact,regional)
 const record=w.flights?.landed[tier]||0,risk=flightRisk(tier,record)
 const percent=x=>(x*100).toFixed(2)+'%'
 const caution=w.realism.failures?'<div class="hazard">'+D('Previous successes ','同級の成功 ')+record+
   D(' · Loss risk ',' 回 ・ 損失確率 ')+percent(risk.loss)+'　'+D('Launch ','打上げ ')+percent(risk.launch)+
   D(' / Landing ',' / 着陸 ')+percent(risk.landing)+D(' · No refund',' ・ 返金なし')+'</div>':''
 const gauge=(label,value,max,format,unit)=>'<div class="'+(value>max?'red':'')+'">'+label+' <b>'+format(value)+' / '+format(max)+' '+unit+
  '</b><div class="limit"><div style="width:'+clamp(value/max)*100+'%"></div></div></div>'
 $('shipping').innerHTML=caution+'<div class="capacity">'+gauge(D('Cargo','積載質量'),q.mass,f.cargo,rounded,'kg')+gauge(D('Volume','容積'),q.volume,f.volume,litres,'L')+'</div>'+
  '<div class="spread wrap"><small>'+D('Launch ','打ち上げ ')+credits(launchCost(f,w.economy))+(q.discount?D(' − reuse ',' − 再使用 ')+credits(q.discount):'')+D(' + goods ',' ＋ 貨物 ')+credits(q.goods)+'</small>'+
  '<b class="'+(q.remaining<0?'red':'aqua')+'">'+D('Left ','残予算 ')+credits(q.remaining)+'</b></div>'+
  '<div class="spread wrap"><span class="'+(err&&err!=='empty'?'red':'')+'">'+(err?txt(err):'')+'</span>'+
  button('order',D('Book flight · ','補給便を発注　')+credits(q.total),'hot',!!err)+'</div>'
}
const profileName=()=>D(...levels[w.realism.preset])+(Object.keys(features).some(k=>w.realism[k]!==realism(w.realism.preset)[k])?' *':'')
const business=tab=>economy(w,{D,button,credits,remaining,ja,elapsed},tab)
function back(){
 if(capture){capture='';dialog('keys');return}
 const entry=historyStack.pop()
 if(!entry){dialog('');return}
 dialog(entry.modal,true)
 const root=$('modal').firstElementChild
 if(root){
  for(const [i,v] of entry.values.entries()){
   const input=root.querySelectorAll('input,select')[i]
   if(input&&input.name===v.name&&input.id===v.id){
    if(input.type==='checkbox')input.checked=v.checked
    else if(input.type!=='file')input.value=v.value
   }
  }
  if(modal==='search')filterSearch()
  if(modal==='pilot'||modal==='fission'||modal==='supply')root.querySelector('input')?.dispatchEvent(new Event('input',{bubbles:true}))
  root.scrollTop=entry.scroll
 }
}
function filterSearch(){
 const query=$('query').value.normalize('NFKC').toLowerCase().trim()
 const matches=searchIndex(w,ui()).filter(row=>row.match.includes(query))
 $('results').innerHTML=matches.map(row=>button(row.cmd,'<span>'+row.title+'</span><small>'+row.tag+'　→</small>')).join('')||
  '<p>'+D('No matches. Try another name.','該当なし。別の名前を試してください。')+'</p>'
}
function earthDesk(){
 const radio=w.radio
 const nav=button('supply',w.order?D('Track flight','飛行状況'):D('Order supplies','補給便を発注'),'hot',!w.free)+
  button('contracts',D('Contracts','達成契約'))+(radio?button('station:radio',D('Links & relay','通信と中継')):'')+
  button('notices',D('Notices','知らせ'))
 const line=(label,detail,action='')=>'<div class="spread wrap launchLine"><div><b>'+label+'</b><small>'+detail+'</small></div>'+action+'</div>'
 const record=(p,i)=>line(tierName(p.tier)+' · '+(i===-1?D('First flight','初便'):p.left?D('Arrival in ','着陸まで ')+remaining(p.left):D('Landed','着陸済み')),
  i===-1?credits(p.total)+'　'+cargoList(p.items):'X '+p.x+'　Y '+p.y+' m　'+(cargoList(p.items)||D('Empty hold','荷下ろし済み')),
  button(i===-1?'inspect:base:base':'lander:'+i,D('View','見る')))
 return '<div class="spread wrap"><b>'+D('Base radio','基地通信')+'</b><em>'+(!radio?D('Direct · outages off','直接通信・通信障害なし'):radio.mbps+' Mbps · '+D('Pending ','送信待ち ')+radio.queue.length)+'</em></div>'+
  '<div class="flex wrap goalLinks">'+nav+'</div>'+(!w.free?'<p>'+txt('lock')+'</p>':'')+economySummary(w,D)+
  '<h3>'+D('Launch record','打ち上げ記録')+'</h3>'+(w.order?record(w.order,w.landers.length):'')+
  w.landers.map(record).reverse().join('')+
  (w.history||[]).filter(e=>['launchLost','landingLost'].includes(e.type)).reverse().map(e=>line(txt(e.type)+' · '+tierName(e.id),elapsed(e.t)+'　−'+credits(e.value)+'　'+cargoList(e.cargo))).join('')+
  record(w.plan,-1)+surfaceFreight()+surveyLink()
}
function dialog(k,returning=false){
 const root=$('modal').firstElementChild
 if(k!==modal){
  if(k&&modal&&!returning&&root){
   const prior=historyStack.findIndex(v=>v.modal===k)
   if(prior>=0)historyStack.splice(prior)
   else historyStack.push({modal,scroll:root.scrollTop,values:[...root.querySelectorAll('input,select')].map(({id,name,value,checked})=>({id,name,value,checked}))})
  }
  root?.scrollTo(0,0)
  capture=''
 }
 if(!k)historyStack.length=0
 if(k!=='production')notebook=''
 $('modal').dataset.screen=k
 if(k){releaseWalk();clean(false);$('toast').hidden=true}
 modal=k;$('modal').hidden=!k;keys={};joy=[0,0]
 $('game').inert=$('pilots').inert=$('earthReadout').inert=$('intro').inert=!!k
 if(k)control.hold(true,performance.now())
 else{
  // A single action may dismiss a dialog and enter another lesson. Finish
  // that transition before resuming a previously paused transmission.
  const instance=control
  queueMicrotask(()=>{
   if(instance===control&&!modal)control.hold(document.hidden,performance.now())
  })
 }
 if(k)$('transmission').hidden=true
 $('modal').classList.toggle('grading',k==='grade')
 $('modal').classList.toggle('experiment',k==='lab')
 if(k!=='grade')u.grade=null
 u.gradePick=false
 if(!k){then=performance.now();html('modal','');return}
 let title='',s=''
 if(k==='menu'){
  title=D('Mission paused','一時停止')
  s=pauseMenu(widget(),!!readSlot().world,inFlight(),unsaved())
 }else if(k.startsWith('confirm-')){
  ;[title,s]=confirmExit(widget(),k.slice(8))
 }else if(k==='pointForm'){
  title=D('Set a waypoint','目標点を入力')
  const r=w.rovers[0]
  s='<p>'+D('Collector 01 · current position in metres','回収車 01 の現在地（m）')+'　X '+r.x.toFixed(2)+'　Y '+r.y.toFixed(2)+'</p>'+
   '<div class="row">'+['x','y'].map(k=>'<label>'+k.toUpperCase()+' (m) <input id="to-'+k+'" type="number" required min="-620" max="'+(k==='x'?620:-2.04)+'" step="any" value="'+r[k].toFixed(2)+'"></label>').join('')+'</div>'+
   '<p>'+waypointNote(D)+'</p>'+button('point:xy',D('Drive to point','目標点へ走行'),'hot')+
   '<h3>'+D('Marked points · metres','地面の印・単位 m')+'</h3><div class="row wrap">'+
   Object.entries(fieldPoints(lesson)).map(([id,p])=>button('point:'+id,id+'　'+p.x+', '+p.y)).join('')+'</div>'
 }else if(k==='assignBuilder'){
  title=D('Assign a builder','運搬・組み立てを割り当てる')
  const q=u.preview,p=q.dest,first=u.who<0?suggestedBuilder(w):u.who
  s='<p>'+D('Anchor ','接合元 ')+'#'+u.sel+' · '+(u.k?name(u.k):tags[u.dir])+'　'+(p?'X '+p.x+'　Y '+p.y+'　Z '+p.z.toFixed(2)+' m':'')+'</p>'+
   '<p>'+D('The builder picks up the part at the bay, carries it on the rail and locks it to the frame.','結合機が格納庫で部材をつかみ、レール上を運んで接合します。')+'</p>'+
   [first,1-first].filter(i=>i<w.equipment.builder&&!w.lost.includes(i)).map(i=>button('builderStart:'+i,D('Assign builder ','結合機 ')+(i?'B':'A')+D(' · start',' に指示して開始'),i===first?'hot':'',w.jobs.some(j=>j.who===i))+buildPower(w,q,D,i)).join('')
 }else if(k==='teachMenu'){
  title=D('Teach & replay','教示と再生')
  s=teachingPanel(w,D,button)
 }else if(k==='startSettings'){
  title=D('Settings','設定')
  s=displaySettings(sound,textSize,widget())
 }else if(k==='replace'){
  title=D('Replace the current mission?','現在のミッションを置き換えますか？')
  s=button('confirmLaunch',D('Launch a new mission','新しく打ち上げる'),'hot')
 }else if(k==='earth'){
  title=D('Earth desk','地球との窓口');s=earthDesk()
 }else if(k==='fleet'){
  title=D('Fleet & logistics','機体と物流');s=fleet(w,plan,ui())
 }else if(k==='production'){
  title=D('Production flow','生産の流れ');s=notebook?button('metals:'+metalTab,D('Back to production','生産の流れに戻る'))+experimentPanel({ja},notebook):production(w,{...ui(),metalTab})
 }else if(k==='bill'){
  title=D('Bill of materials','部品表');s=billPanel(w,...billTarget,ui())
 }else if(k==='goals'){
  const [,label,hint]=tip()
  title=D('Goals','目標');s=button('winter:task',D('Open challenges · Winter, launches, chips','公開課題・越冬、射出、チップ'),'sel')+goals(w,label,hint,ui())
 }else if(k==='winter'){
  title=D('Open challenges','公開課題')
  s='<div id="winterDesk"></div>'
 }else if(k==='guide'){
  title=D('Field guide','手引き');s=(inFlight()?'':button('tutorial',D('Review field training','手ほどきを見直す'),'',!w.rovers.length))+guide(w,ui())
 }else if(crewTabs.includes(k)){
  title=D('Operations　/　People & safety','運営　/　人と安全')
  s=residentPanel(w,k,ui(),brief)
 }else if(k==='notices'){
  unread=0;title=D('Notices','知らせ');s=notices(w,logs,ui())
 }else if(k==='stopOptions'){
  title=D('Playback alerts','早送りと知らせ');s=stopSettings()
 }else if(k==='keys'){
  title=D('Key bindings','キー割り当て');s=keyPanel(bindings,capture,ui())
 }else if(k==='search'){
  title=D('Find in factory','基地内を検索')
  s='<input id="query" type="search" autocomplete="off" placeholder="'+D('Item, equipment, vehicle…','品目・設備・機体の名前…')+'"><div id="results"></div>'
 }else if(k==='pilot'){
  title=D('Teleoperation','遠隔操作')
  s=pilotSettings(w,world.teleop,{D,button})
 }else if(k==='lab'){
  title=D('Delay experiment','遅延と予測の比較実験')
  s=metrics(world.teleop,labTab,{D,button})
 }else if(k==='station'){
  title=D('Mission control','機体管理と通信')
  s=stationPanel(w,station,{D,button,elapsed,duration,ja})
 }else if(k==='sky'){
  title=D('Sky & lights','星空と照明')
  s=skyPanel(w,u,rates(w),{D,button,key})
 }else if(k==='graphics'){
  title=D('Graphics','グラフィック')
  s=graphicsPanel(u.graphics,{D,button,measuring:pacer.measuring,reason:graphicsReason(),fullscreen:!!document.fullscreenElement})
 }else if(k==='polar'){
  title=D('South pole · field operations','南極域の作業と輸送')
  s=polarPanel(w,{D,button,duration})
 }else if(k==='fission'){
  title=D('Fission power','核分裂電源')
  s=reactorPanel(w,{D,button,duration})+(!w.equipment.reactor?button('earth',D('Earth desk','地球との窓口')):'')
 }else if(k==='spaceport'){
  title=D('Spaceport','宇宙港')
  s='<div class="flex wrap">'+button('port',D('Landing services','着陸場の運用'))+button('driver',D('Mass driver','マスドライバー'))+button('earth',D('Order','調達'))+'</div>'+spaceportHTML(w,ui())
 }else if(k==='driver'||k==='driverMap'){
  title=D('Launch & recovery','射出と受け取り')
  s=driverPanel(w,shotSettings,ui(),k==='driverMap'&&u.lineDraft?(w.driver||alignment(u.lineDraft)):null)
 }else if(['contracts','port','industry','ledger'].includes(k)){
  ;({title,s}=business(k))
  if(k==='port')s=button('spaceport',D('Spaceport · timetable & propellant','宇宙港・時刻表と推進剤'))+s
 }else if(k==='power'||k==='schedule'){
  title=D('Power','電力')
  s=electricity(k)
 }else if(k==='settings'){
  title=D('Mission settings','ミッション設定')

  s=displaySettings(sound,textSize,widget())+'<h3>'+D('Operations','操作と遠隔制御')+'</h3>'+button('sky',ico('sky')+D('Sky, exposure & lights','星空・露出・照明')+' · '+key('sky'))+'<details><summary>'+D('Realism · ','現実度　')+profileName()+'</summary>'+economySummary(w,D)+Object.entries(features).map(([k,f])=>'<p>'+(w.realism[k]?'✓ ':'○ ')+D(...f.name)+'<br><small>'+D(...f.detail)+'</small></p>').join('')+'</details>'
  s+=settingsHTML(w,ui(),brief)
  s+=button('tutorial',D('Review field training','手ほどきを見直す'),'',!w.rovers.length)+
   '<div class="grid">'+button('keys',D('Key bindings','キー割り当て'))+button('guide',D('Field guide','手引きと用語集'))+
   button('notices',D('Notices & 1×','知らせと1×復帰'))+button('pilot',D('Teleoperation / VR','遠隔操作・VR'))+
   button('resetCam',D('Reset camera','視点を戻す'))+'</div>'+
   '<p>'+D('Pan with ','視点移動 ')+[key('up'),key('left'),key('down'),key('right')].join(' ')+' · '+D('Drive in Drive mode. Drag to orbit, pinch or scroll to zoom. Select or right-click a subject.','運転中は01を操作。ドラッグで回転、ピンチかホイールで拡大。対象を選択または右クリック。')+'</p>'+
   '<small>'+key('slower')+' '+key('faster')+' '+D('Speed','倍率')+' · '+key('pause')+' '+D('Pause','一時停止')+' · Esc '+D('Back. Progress saves in this browser.','一段戻る。この端末に自動保存します。')+'</small>'+
   '<hr><div class="row">'+button('save',D('Save & pause','保存して停止'))+button('reset',D('Restart…','最初から…'))+'</div>'+
   '<p class="hint">'+D('SI units. Material, joint, price and efficiency assumptions apply. No live equipment link.','物理量は SI 単位。材料・継手・価格・効率には仮定を含みます。実機接続はありません。')+'</p>'
 }else if(k==='reset'){
  title=D('Plan a new launch?','最初の便の計画からやり直しますか？')
  s='<p>'+D('This replaces the local mission save.','このブラウザーの現在の進行状況を置き換えます。')+'</p>'+button('restart',D('Start over','やり直す'),'hot')
 }else if(k==='shapes'){
  title=D('Sintered parts','焼結部材を選ぶ')
  s=masonry().catalog(w,u,stage.thumbnails(),tags[u.dir])
 }else if(k==='members'){
  title=D('Member stresses','設置済み部材の応力')
  s=masonry().details(w)
 }else if(k==='catalog'){
  title=D('Build menu','建設一覧')
  let desc={pv:D('6 m² · 4.5% · lunar Al pair','6 m²・4.5%・月産アルミ線'),reflector:D('4 m² · aim at kiln or ice','4 m²・焼結炉または採氷地点へ'),insulation:D('Reduce heat loss at this frame','設置セルの保温負荷を低減'),film:D('2.4 m² · mounts on #0 too · extends north','2.4 m²・初期セルも可・北へ展開'),mirror:D('4 m² · direct heat for sintering','4 m²・追尾して炉を直接加熱'),block:D('Place in sunlight near a cold frame','保温したいセルの隣の日なたに設置'),belt:D('Move parts','部品搬送'),coil:D('Make motor windings','巻線を作る'),fab:D('Assemble collectors','回収車を組み立てる'),solar:D('6 m², 2.45 kW in sunlight','6 m²、日照時 2.45 kW'),battery:D('+32 kWh storage','蓄電 +32 kWh'),reactor:D('+10 kW day and night, 1.5 t','昼夜 +10 kW、質量 1.5 t'),mill:D('+67% sieve throughput','ふるい分け能力 +67%')}
  const kit=key=>{
   const {print,kw,core,mass}=specs[key]
   desc[key]??=D('Lunar machine · assemble in Production','月産機械・生産画面で組立')
   return button('kit:'+key,name(key)+' <em>×'+count(w,key)+'</em><small>'+desc[key]+'</small><small>'+(specs[key].lunar?D('Ready to install','組立済み'):print+' kg')+(spareMass(key)?D(' + parts ',' + 部品 ')+spareMass(key)+' kg':'')+(core?'　◆ '+core:'')+(kw>0?'　'+kw+' kW':'')+'　'+D('installed ','設置後 ')+mass+' kg</small><small class="aqua">'+(specs[key].imported?D('Kits ','船内 ')+w.cargo[key]+'　':'')+(specs[key].lunar?D('Dock stock ','ドック在庫 ')+w.metal.stock[key]:print?D('Sinter ','焼結 ')+duration(sinterSeconds(print)):D('Deploy from hold','焼結不要'))+'</small>',attr(key,u.k),!w.cells.length||!w.free&&!early(key))
  }
  s='<div class="mono">'+D('Feed ','焼結材 ')+kg(w.feed)+' kg　◆ '+w.cores+'　'+D('Parts ','交換部品 ')+w.spares+' kg</div>'+
   catalog(w,u,category,kit,()=>masonry().catalog(w,u,stage.thumbnails(),tags[u.dir]),ui())+'<p>'+D('A workshop needs spares, a conveyor, a winder and robot works.','工場・回収車予備品、ベルト、巻線機、組立機で1組です。')+(w.free?'':D(' Other modules unlock after your first collector.','最初の回収車を生産すると他の設備が解放されます。'))+'</p>'
 }else if(k==='grade'){
  title=D('Grade with rover 01','回収車 01 で整地')
  const field=(key,label,min,max)=>'<label>'+label+'<input type="number" name="'+key+'" required step="0.01" value="'+area[key]+'"'+(min==null?'':' min="'+min+'" max="'+max+'"')+'></label>'
  s='<p>'+D('The scoop pushes soil north (+Y). Enter the centre, side lengths and target elevation in metres.','スコップで北（+Y）へ押します。範囲の中心、辺の長さ、目標標高を m で入力します。')+'</p>'+
   button('gradePick',ico('goal')+D('Pick centre on ground','地面で中心を指定'))+
   '<form class="grid" id="gradeForm">'+field('x',D('Centre X','中心 X'),-620,620)+field('y',D('Centre Y','中心 Y'),-618.8,-1.2)+
    field('width',D('Width X','幅 X'),.1,21)+field('height',D('Depth Y','奥行き Y'),.1,617)+field('z',D('Target Z','目標標高 Z'))+'</form>'+
   '<small>X ±620　Y −618.8 … −1.2<br>'+D('Keep all corners in bounds and clear of the bay.','四隅を範囲内に収め、格納庫を避けます。')+'</small>'+
   '<p id="gradeStatus" aria-live="polite"></p>'+button('gradeStart',D('Start grading','整地を開始'),'hot')
 }else if(k==='survey'){
  title=D('Impact survey map','衝突探査地図')
  s=surveyPanels().atlas(w,surveyIndex,regional)
 }else if(k==='supply'){
  title=D('Supply flight','補給便')
  s=economySummary(w,D)+supplyPanel()
 }else if(k==='ops'){
  const eta=estimates(w)
  title=D('Operations','運営')
  const arrival=w.order?tierName(w.order.tier)+D(' · Lands in ','・着陸まで ')+remaining(w.order.left):
   w.free?D('Earth to surface in ','地球から着陸まで ')+duration(eta.flight)+D(' · Use 10,000× to fast-forward.','・10,000× で早送りできます。'):txt('lock')
  const group=(name,body)=>'<section><h3>'+name+'</h3>'+body+'</section>'
  const links=(...buttons)=>'<div class="opsLinks">'+buttons.join('')+'</div>'
  const commandLinks=[
   button('goals',D('Goals','目標')),button('guide',D('Field guide','手引き')),
   button('winter:task',D('Open challenges','公開課題')),button('spaceport',D('Spaceport','宇宙港')),
   button('sky',D('Sky & lights','星空と照明')),button('pilot',D('Teleoperation / VR','遠隔操作・VR'))]
  if(w.health)commandLinks.push(button('station:health',D('Service','摩耗と保守')))
  if(w.radio)commandLinks.push(button('station:radio',D('Links','通信と中継')))
  if(stationEnabled(w))commandLinks.push(button('notices',D('Notices','知らせ')))
  s='<div class="opsSummary">'+D('Credits','予算')+' <em>'+fmt(w.credits)+' Cr</em>　　 ◆ '+w.cores+'　　'+D('Parts ','交換部品 ')+w.spares+' kg'+'<br><small>'+arrival+'</small></div>'+
   '<div class="opsGroups">'+
   group(D('Mission control','管制と操作'),links(...commandLinks))+
   group(D('Surface & logistics','地表と物流'),links(
    button('polar',D('Ice & cargo routes','採氷・運搬経路')),button('fission',D('Fission / dose','原子炉・線量'),w.realism.remote&&w.equipment.reactor&&!w.fission?.running?'hot':''),
    button('power',ico('power')+D('Power forecast','電力の見通し'),'sel'),button('earth',D('Earth desk','地球との窓口')+ico('go'),w.order?'sel':''),surveyLink()))+
   group(D('People & safety','人と安全'),crewSummary(w,ui()))+
   group(D('Electronics reserve','チップ・精密部品の備蓄'),stockHTML(w,ui()))+
   group(D('Contracts & services','契約と事業'),business('ops'))+
   group(D('Production & expansion','生産と増設'),'<div class="grid">'+button('catalog',ico('build')+D('Build menu','建設一覧'))+button('assemble',(w.assembly?'✓ ':'')+D('Rover · 60 kg + 120 kg parts','増車・焼結材60 + 部品120 kg')+'<small>'+D('Rated time ','定格での目安 ')+duration(eta.assembly)+'</small>'+switchPower(w,'assembly',D),'',!w.assembly&&roverSlots(w)<=0||!!w.progress||!!nextKit(w))+button('teachMenu',D('Teach & replay','教示と再生'),'',!w.rovers.length)+button('m:build',ico('cell')+D('Extend grid','給電網を延長'),'',!w.cells.length)+'</div>')+'</div>'
  s+=divisionHTML(w,ui())
  if(w.free&&!w.progress&&w.spares<ROVER.mass-PLANT.kit)s+='<p class="hint">'+(w.assembly?D('Queued · ','増車予約中・'):'')+D('Need another ','増車には交換部品があと ')+(ROVER.mass-PLANT.kit-w.spares)+D(' kg of parts to build. Order a replacement set.',' kg 必要です。補給便の「交換部品一式」で補充できます。')+'</p>'
  if(w.realism.structure||w.ties)s+='<p>'+itemName('tie',ja)+'　× '+w.ties+'　'+D('In stock','在庫')+' '+w.ties*freight.tie.mass+' kg</p>'
  s+='<p><b>'+D('Deck equipment','船上設備')+'</b><br>'+ (cargoList(w.equipment)||D('Basic lander only','基本構成のみ'))+'</p>'
  s+='<details><summary>'+D('First flight','最初の便')+' · '+tierName(w.plan.tier)+' · '+credits(w.plan.total)+'</summary>'+
   '<p>'+D('Wet lander','発射時の着陸船')+' '+rounded(w.plan.wet)+' kg　'+D('Landed','接地時')+' '+w.plan.landed+' kg<br>'+
   (cargoList(w.plan.items)||D('Basic lander only','基本構成のみ'))+'</p></details>'
  if(w.equipment.science){
   const camera=rates(w).loads.find(l=>l.id==='science')
   s+='<p>'+D('Surface camera · Horizontal irradiance','観測カメラ・水平面日射量')+'　'+
    (camera.enabled&&camera.fraction&&!w.tip?insolation(w.sun).toFixed(1)+' W/m²':D('Offline','停止中'))+'</p>'
  }
  if(w.rovers.length>1&&!w.tip&&!w.aiAuto&&!onSupplyRun(w.rovers[0])&&!w.rovers[0].load)s+=button('park',D('Move 01 west of the intake','回収車 01 を投入口の西へ退避'))
  if(!w.tip&&w.rovers.some(r=>r.stalled))s+='<p>'+button('retry',D('Retry stalled rovers','立ち往生した回収車を再始動'),'hot')+'</p>'
  const landed=w.debris.filter(d=>d.landed)
  if(landed.length){
   s+='<h3>'+D('Recover fallen parts','落下部材の回収')+'</h3><small>'+D('Requires a free rail within arm reach.','結合機のアームが届く空きレールが必要です。')+'</small><div class="grid">'+landed.map(d=>
    button('salvage:'+d.id,(d.carriage!=null?D('Builder ','結合機 ')+(d.carriage?'B':'A'):d.shape&&!d.k?masonry().name(d.shape):name(d.k||''))+'<small>X '+d.x.toFixed(2)+'　Y '+d.y.toFixed(2)+'</small>','',!!w.tip||!!w.jobs.length)).join('')+'</div>'
  }
  s+='<p>'+D('Supply / demand','供給 / 需要')+'　'+w.gen.toFixed(1)+' / '+w.draw.toFixed(1)+' kW　　'+D('Battery','蓄電')+' '+w.store.toFixed(1)+' / '+w.cap+' kWh<br>'+D('Hatch radiators','放熱能力')+'　'+(w.rejection?.toFixed(2)??'—')+' kW　'+D('Thermal limit','熱による稼働上限')+' '+Math.round(w.cool*100)+'%　　'+D('Ground','地表')+' '+Math.round(w.temp)+' K</p>'+surfaceFreight()

 }else if(k==='complete'){
  title=D('Your first robot is online','最初の回収車が完成')
  const reward=w.accounts.paid.robot
  s='<p><em>'+(reward?'+'+credits(reward.cr)+'　':'')+'T + '+elapsed(w.finish)+'</em></p><p>'+D('Clear the intake before unloading. Move 01 west, then use Fleet to send 02 to another stop such as site #3. Both collectors wait for your orders.','荷下ろしには投入口を空けておきます。01 を西へ退避させ、次に「機体」で 02 に別の移動先（例・採掘点 #3）を送信。どちらも指示を待ちます。')+'</p><p>'+D('A medium flight fits the cell, extruder and machine tool for metals, or the cable, oxygen plant, tanks and dosimeter for visitor services.','中型便1回で、金属生産なら電解炉・押出機・切削機、客機の受け入れなら給電ケーブル・酸素抽出装置・極低温タンク・線量計を運べます。')+'</p><div class="row">'+button('park',D('Move 01 west','01 を西へ退避'),'',w.aiAuto||onSupplyRun(w.rovers[0])||!!w.rovers[0].load)+button('fleet',D('Fleet','機体'))+button('metals:0',D('Make metals','金属生産へ'))+button('contracts',D('Contracts','達成契約'))+button('m:build',D('Free construction','自由建設へ'),'hot')+'</div>'
 }
 const heading='<h2>'+title+'</h2>',supply=k==='supply'||k==='survey'
 html('modal','<section class="modal"><div class="'+(supply?'shippingTitle':'spread')+'">'+(historyStack.length?button('back',ico('back')+D('Back','戻る')):'<span class="bolts" aria-hidden="true"></span>')+(supply?heading:'')+
  button('close',ico('close'),'',false,D('Close','閉じる'))+'</div>'+(supply?'':heading)+s+'</section>')
 if(k==='people')bindPlan(w,ui())
 if(k==='search'){filterSearch();$('query').focus()}
 // The operator knows when recording was requested, but receives the
 // result (including any loss) only in the next successful transmission.
 if(k==='winter'){
 const log=world.trial
 const pending=w!==world&&log&&(w.trial?.start!==log.start||log.done&&!w.trial?.done)
 const display=pending?{...w,trial:{start:log.start,end:log.end,pending:true,waiting:log.done}}:w
 mountWinter($('winterDesk'),display,{ja,tab:winterTab,seed:world.seed,dispatch,
  begin(){
   invalidateBatch()
   const err=beginTrial(world)
   if(!err)save()
   dialog('')
   note(err?txt(err):D('Recording one year of surface operations.','1年間の実走記録を開始しました。'))
  },
  warp(){dialog('');speed=world.trial?.done?10000:1000000;limited=0;paused=false;then=performance.now()},
  issue(cmd,args,i=null){
   invalidateBatch()
   const err=command(w,cmd,args,i)
   if(!err)save()
   refreshDisplay()
   winterTab=cmd==='onboardOff'?'task':'plant'
   dialog(w.radio||err?'':'winter')
   if(err)note(txt(err))
  },
  download:()=>world
 })
 }
 if(k==='fission')bindReactor(w,{D,button,duration,reactor,save,dialog})
 if(k==='pilot')bindPilot($('pilotSetup'),world.teleop,D)
 if(k==='polar')$('via').onsubmit=e=>e.preventDefault()
 if(k==='grade')gradePreview()
 if(k==='supply'&&!w.order)updateShipping()
 if(k==='station'&&station.tab==='history'&&!$('station').querySelector('[data-key=notices]')){
  $('station').insertAdjacentHTML('afterbegin',button('notices',D('All notices','すべての知らせ')))
 }
}
function save(explicit=false){
 if(!world||inFlight()&&explicit!==true)return false
 stored=write('world',world)&&write('lesson',lesson)
 saveTime=performance.now()
 return stored
}
function unsaved(){
 try{
  return !matchesSave(localStorage.getItem(prefix+'world'),world)||
   JSON.stringify(read('lesson',null))!==JSON.stringify(lesson)
 }catch{return true}
}
function resetConsole(){
 invalidateBatch()
 dialog('')
 sound.stop()
 control=radioDesk(sound)
 atGoal=shortFlight=preparingFlight=paused=assignment=stereo=false
 caption=lastProgress=undefined
 speed=1;limited=fraction=filmTime=unread=0
 logs.length=series.length=plan.length=0
 station=stationState()
 tier='small';items={};impact=regional=false;point={x:16,y:-4}
 if(stage.xr)stage.endXR()
 releaseWalk();clean(false)
 for(const k of Object.keys(u))if(!['graphics','renderScale','lite','optics'].includes(k))delete u[k]
 Object.assign(u,initialView(),{lite:u.lite,optics:u.optics})
 $('pilots').hidden=$('earthReadout').hidden=$('toast').hidden=$('transmission').hidden=true
}
function saveFromMenu(){
 const ok=save(true)
 if(ok&&modal==='menu')dialog('menu')
 $('menuStatus').textContent=ok?D('Mission saved','保存しました'):D('Save failed. Check browser storage. Your mission is still open.','保存できません。ブラウザの空き容量と権限を確認してください。ミッションは開いたままです。')
 return ok
}
async function leaveMission(action){
 if(action==='load'){
  const slot=readSlot()
  if(!slot.world){
   $('menuStatus').textContent=D('The save could not be read.','保存データを読み込めません。')
   return
  }
  loaded=slot
  resume()
  return
 }
 if(action!=='discard'&&!saveFromMenu())return
 exited=action==='quit'
 home()
 if(!exited)return
 $('home').querySelector('article').insertAdjacentHTML('afterbegin','<div id="exitNotice" role="status">'+
  D('Saved. You can close this tab to quit.','保存しました。このタブを閉じて終了できます')+'</div>')
 if(document.fullscreenElement)await document.exitFullscreen().catch(()=>{})
 // Let the browser decide whether this tab may close. The persistent title
 // message is already visible if close() has no effect.
 if(exited)window.close()
}
function home(){
 if(world){resetConsole();loaded=readSlot()}
 else dialog('')
 $('planner')?.remove()
 $('home')?.remove()
 $('game').hidden=$('intro').hidden=true
 world=w=null
 planLanguage=null
 document.documentElement.lang=ja?'ja':'en'
 H.insertAdjacentHTML('afterbegin',departure(!!loaded.world,widget()))
 drawHome()
 setTimeout(()=>{if($('home'))stage.primeFlight?.()},1250)
}
function drawHome(){
 if(!$('home'))return
 homePreview??=init()
 stage.draw(homePreview,{...u,homeScene:true,pan:null,inspectFocus:null,mode:'base',intro:9,launch:PRELUDE,flight:null,snap:true,az:.63,alt:.28,dist:innerWidth/innerHeight>1.4?21:24},0)
}
window.addEventListener('resize',()=>requestAnimationFrame(drawHome))
function launch(plan){
 if(loaded.world){pendingLaunch=plan;dialog('replace');return}
 resetConsole()
 sound.start()
 world=fieldLaunch(init(plan))
 lesson=world.free?null:newLesson()
 refreshDisplay()
 control.observe(w)
 $('planner')?.remove()
 $('home')?.remove()
 planLanguage=null
 shortFlight=shortOpening&&read('seenOpening',false)
 preparingFlight=manual?false:'paint'
 showFilm(0)
 paused=false;then=performance.now();saveTime=0
 if(manual)sound.set('flight')
 readout()
 if(manual)stage.draw(w,u,.2)
}
function planFlight(){
 $('home')?.remove()
 invalidateBatch()
 world=w=null
 logs.length=series.length=plan.length=historyStack.length=0;unread=0;u.chain=false
 $('pilots').hidden=$('earthReadout').hidden=true
 delete u.remote
 $('game').hidden=$('intro').hidden=$('toast').hidden=true
 html('tools','')
 const element=document.createElement('div')
 element.id='planner'
 H.prepend(element)
 planner(element,ja,{
  unavailable:loaded.unavailable,
  home,settings(fn){planLanguage=fn;dialog('startSettings')},
  winter(plan){
   const overlay=document.createElement('dialog')
   overlay.className='modal winterSheet'
   overlay.innerHTML='<div class="spread"><h2>'+D('Winter without a reactor','原子炉なしで冬を越す')+'</h2><button type="button">'+D('Back','計画に戻る')+'</button></div><div id="winterDesk"></div>'
   document.body.append(overlay)
   overlay.onclose=()=>overlay.remove()
   overlay.querySelector('button').onclick=()=>overlay.close()
   overlay.showModal()
   mountWinter(overlay.querySelector('#winterDesk'),init(plan),{ja,preview:true,seed:plan.seed})
  },
  language(value){ja=value;write('ja',ja);document.documentElement.lang=ja?'ja':'en';$('graphicsAlert').textContent=graphicsReason()},
  launch
 })
}
function outpost({x,y},kind){
 dialog('');mode('base',true)
 Object.assign(u,{outpost:{x,y,kind},snap:true,az:kind==='ice'?.92:kind==='fission'?2.68:1.2,alt:kind==='ice'?.675:kind==='fission'?.36:.61,dist:kind==='ice'?63:kind==='fission'?17:14})
}
function setPilotMode(mode){
 if(!['A','B','C','D'].includes(mode))return
 world.teleop.mode=mode
}
function directInput(input){
 if(!world?.teleop.active)return
 const p=world.teleop
 const code=JSON.stringify(input)
 if(p.lastInput===code&&!input.waypoint&&!input.resume)return
 recordInput(world,'controls',input)
 transmit(world,input)
 p.lastInput=input.waypoint||input.resume?'':code
}
function samplePilot(){
 const p=world.teleop
 if(!p.active||stage.xr)return
 const axis=(forward,back)=>Number(!!keys[forward])-Number(!!keys[back])
 const input={drive:p.mode==='D'?0:axis('KeyW','KeyS'),turn:axis('KeyA','KeyD'),tool:axis('KeyF','KeyR'),grip:!!keys.KeyE}
 if(p.lastInput||input.drive||input.turn||input.tool||input.grip)directInput(input)
}
function remotePacket(){
 if(!world||u.intro<9)return null
 const p=world.teleop
 if(p.active)return {...pilotFrame(p,world.t),ja,stereo,spacing:p.spacing,onMode:setPilotMode,onInput:directInput,onResume:()=>directInput({resume:true})}
 if(w!==world&&world.downlink)return {...externalFrame(world.downlink,world.t,propagation(p)),ja,
  report:{...world.downlink.report,realism:w.realism},pan:u.pan,inspectFocus:u.inspectFocus,preview:u.mode==='build'?u.preview:null,frames:p.frames,az:u.az,alt:u.alt,dist:u.dist}
 return null
}
function drawFrame(dt){
 if(u.walk)u.walk.keys=modal?{}:keys
 if(u.helmet)u.helmet.ja=ja
 if(!modal&&!world.teleop.active&&!u.observe&&u.intro>=9&&u.mode!=='drive'){
  const x=Number(!!(keys[bindings.right]||keys.ArrowRight))-Number(!!(keys[bindings.left]||keys.ArrowLeft))
  const y=Number(!!(keys[bindings.up]||keys.ArrowUp))-Number(!!(keys[bindings.down]||keys.ArrowDown))
  if(x||y){
   const p=u.pan??={x:0,y:0,z:0},delta=panBy(u.az,u.dist,dt,x,y)
   p.x+=delta.x;p.y+=delta.y
  }
 }
 u.remote=remotePacket()
 // Pass no simulation object through the remote render path.
 const projection=stage.draw(u.remote?null:displayWorld(),u,dt)
 markers(projection)
}
function pilotAction(cmd,value){
 const p=world.teleop
 if(cmd==='pilot')dialog('pilot')
 else if(cmd==='lab'){labTab=value;dialog('lab')}
 else if(cmd==='pilotApply'){
  const form=$('pilotSetup')
  if(!form.reportValidity())return
  const settings=pilotValues(form,p)
  if(settings.kind==='rover'?!w.rovers.length:w.equipment.builder<=w.lost.length){
   $('roundTrip').textContent=D('Vehicle missing','選択した機体がありません')
   return
  }
  const restart=!p.active||['kind','path','delay','processing','relay','minutes'].some(k=>p[k]!==settings[k])
  if(restart&&p.active){recordInput(world,'close',[]);closePilot(world)}
  if(u.observe)mode('base')
  Object.assign(p,settings)
  recordInput(world,restart?'open':'settings',settings)
  if(restart)openPilot(world,p.kind)
  else{transmit(world);p.lastInput=''}
  speed=1
  dialog('')
 }else if(!p.active&&!(cmd==='xr'&&(u.walk||u.helmet)))return
 else if(cmd==='viewMode')setPilotMode(value)
 else if(cmd==='overlay')p.overlay=!p.overlay
 else if(cmd==='cycleModel')p.model=({hold:'linear',linear:'twin',twin:'learn',learn:'hold'})[p.model]
 else if(cmd==='resumePilot')directInput({resume:true})
 else if(cmd==='waypoint')directInput({waypoint:p.spacing})
 else if(cmd==='brake'){p.lastInput='';directInput({drive:0})}
 else if(cmd==='pilSpeed')speed=speed===1?10:speed===10?100:1
 else if(cmd==='stereo')stereo=!stereo
 else if(cmd==='xr'){
  if(!stage.startXR)note(D('Requires WebGL 2','WebGL 2 が必要です'))
  else stage.startXR().catch(()=>note(D('Use localhost with Quest Link or SteamVR. Stereo preview is available.','localhost と Quest Link または SteamVR を確認してください。両眼プレビューも使えます。')))
 }else if(cmd==='leavePilot'){
  if(stage.xr)stage.endXR()
  recordInput(world,'close',[])
  closePilot(world)
  stereo=false;keys={};speed=1;mode('base');dialog('')
 }
 save()
}
function deselect(){
 delete u.selected
 if(u.inspectFocus)mode('base')
}
function chooseObject(obj,focus=false){
 if(obj?.kind==='driver'){dialog('driver');return}
 const fromPanel=!!modal
 dialog('')
 if(fromPanel||u.mode==='build'||focus)mode('base',focus)
 u.selected=obj
 if(lesson&&obj.kind==='rover'&&obj.id===0)lesson.selected=true
 if(focus){
  const p=locate(w,obj)
  if(p&&Number.isFinite(p.x)){
   u.inspectFocus={x:p.x,y:p.y,z:p.z}
   u.dist=obj.kind==='tower'?1.85*(p.height+3):obj.kind==='lander'?13:6
   u.alt=obj.kind==='tower'?.16:.55;u.snap=true
  }
 }
}
function objectFrom(kind,value){
 const id=['line','cell','rover','builder','site','lander','debris'].includes(kind)?Number(value):value
 return kind==='ground'?u.selected:{kind,id}
}
function goPoint(i,p){
 if(!p||![p.x,p.y].every(Number.isFinite))return 'invalid'
 const dest={x:clamp(p.x,-620,620),y:clamp(p.y,-620,-2.04)}
 const err=command(w,'target',[i,'point',null,dest],i)
 if(!err){save();dialog('');delete u.selected}
 return err
}
function assign(i,k){
 if(!canAssign(w,i))return 'busy'
 return goPoint(i,k==='point'?u.selected:k==='ice'?ICE_BASIN:k==='dock'?dock:w.sites.find(s=>s.id===+k))
}
function slot(i,register){
 if(register){
  if(u.mode!=='build'&&(!u.town||u.town.kind==='rooms'))return
  slots[i]=u.town?'town:'+u.town.kind+(u.town.kind==='blueprint'?':'+u.town.index:''):u.k?'kit:'+u.k:'shape:'+u.shape
  assignment=false;write('slots',slots)
  note(D('Assigned to ','登録 ')+(i+1))
 }else if(permitted(w,slots[i]))dispatch(slots[i])
 else note(w.cells.length?D('Unavailable with this equipment or realism.','搭載品または現実度の条件を確認してください。'):txt('starter'))
}
function addVertex(p){
 if(!p||![p.x,p.y].every(Number.isFinite)||!u.lineDraft)return
 const a=u.lineDraft.points
 if(u.lineDraft.kind==='driver'&&a.length===2)a.pop()
 if(a.length<32)a.push({x:p.x,y:p.y})
 readout()
}
function groupHelmet(v){
 return '<div class="residentActions">'+button('xr','VR')+button('comfort:stereo',D('Stereo','両眼'),v.stereo?'sel':'')+
  button('comfort:step',v.step?D('Stepped','段階表示'):D('Smooth','滑らか'))+
  button('comfort:stable',D('Stable view','揺れ軽減'),v.stable?'sel':'')+
  button('clean',D('Hide HUD','表示を消す'))+button('resetCam',D('Leave view','視点終了'))+'</div>'
}
function releaseWalk(){
 if(world?.crew?.eva?.phase==='outside'&&u.helmet?.moving)command(w,'eva',['move',{x:0,y:0}])
 if(u.helmet)u.helmet.moving=''
}
function walkInput(){
 const v=u.helmet
 if(!v||world.crew?.eva?.phase!=='outside')return
 const held=(a,b)=>Number(!!(keys[a]||keys[b]))
 const x=held('KeyD','ArrowRight')-held('KeyA','ArrowLeft')+(stage.xr?v.across||0:0)
 const y=held('KeyW','ArrowUp')-held('KeyS','ArrowDown')+(stage.xr?v.forward||0:0)
 if(!x&&!y){releaseWalk();return}
 const angle=u.az+(stage.xr?v.yaw||0:0),norm=Math.max(1,Math.hypot(x,y))
 const a=Math.cos(angle)/norm,b=Math.sin(angle)/norm
 const dir={x:x*a-y*b,y:x*b+y*a},sig=JSON.stringify(dir)
 if(v.moving!==sig&&!command(w,'eva',['move',dir]))v.moving=sig
}
function residentAction(cmd,k,index){
 if(cmd==='watchCrew'){
  const craft=w.crew.flight||w.crew.ship
  if(!craft)return
  mode('base')
  Object.assign(u,{inspectFocus:{x:craft.x,y:craft.y,z:1.6},alt:.24,az:.52,dist:12,snap:true})
  dialog('');return
 }
 if(cmd==='helmet'){
  if(world.crew?.eva?.phase!=='outside')return
  mode('base');dialog('');speed=1
  const [x,y,z]=world.sun.earthDir
  Object.assign(u,{observe:'eva',az:Math.atan2(-x,y),alt:.055,fov:70,snap:true,
   helmet:{ja,stable:read('stable',true),step:read('step',false),stereo:false,
    action:key=>dispatch('suit:'+(key==='part'?(world.crew.eva?.part?'replace':'pickup'):key))}})
  refreshDisplay()
  return
 }
 if(cmd==='comfort'){
  u.helmet[k]=!u.helmet[k]
  if(k!=='stereo')write(k,u.helmet[k])
  return
 }
 const c=w.crew
 let value=index==null?undefined:Number(index),err=''
 if(cmd==='residents'){
  if(k==='enable')value=!c.enabled
  if(k==='local')value=!c.local
  if(k==='book'||k==='plan'){
   const form=$('crewPlan')
   if(!form?.reportValidity())return
   err=command(w,'crew',['plan',readPlan(form)])
  }
  if(!err&&k!=='plan')err=command(w,'crew',[k,value])
 }else if(cmd==='protection')err=command(w,'safety',[k,value])
 else{
  if(k==='stop'){k='move';value={x:0,y:0}}
  else if(index!=null){
   if(Number.isInteger(value)){
    const goal=evaTargets(w)[value]
    if(!goal)return
    value={action:'replace',target:goal.target,part:goal.part}
   }else value=index
  }
  err=command(w,'eva',[k,value])
 }
 if(!err){
  refreshDisplay();save()
  if(world.radio?.queue.length&&modal)dialog('')
  else if(k==='local'||k==='enable'||k==='plan'||k==='shift'||k==='review'||k==='backup'||k==='vent'||k==='extinguish'){
   if(modal)dialog(modal)
  }else if(modal)dialog('')
  if(w!==world&&world.radio?.queue.length)note(D('Command queued','指示を送信待ち'))
 }else{
  const message=flightError(err,D)
  if($('residentError')){
   $('residentError').textContent=message
   $('residentError').scrollIntoView({block:'nearest'})
  }
  else note(message)
 }
}
function dispatch(key){
 exited=false
 sound.start()
 sound.set('select')
 if(key==='startSettings'||(key==='settings'&&(!w||inFlight())))return dialog('startSettings')
 if(key==='shortOpening'){
  shortOpening=!shortOpening;write('shortOpening',shortOpening)
  return dialog(modal)
 }
 if(key==='resume')return resume()
 if(key==='liftoff')return launch()
 if(key==='confirmLaunch'){
  const plan=pendingLaunch
  pendingLaunch=undefined;loaded.world=null
  dialog('');launch(plan);return
 }
 if(key==='planFlight')return planFlight()
 if((!w||inFlight())&&key==='close')return dialog('')
 if((!w||inFlight())&&key==='back')return back()
 if(!w&&!/^(lang|graphics|gPreset:|textSize:|full)/.test(key))return
 invalidateBatch()
 let [cmd,value]=key.split(':'),r=w?.rovers[0],err=''
 if(cmd==='menu')return dialog('menu')
 if(cmd==='continue'){paused=false;return dialog('')}
 if(cmd==='store')return saveFromMenu()
 if(['load','title','quit'].includes(cmd))return unsaved()?dialog('confirm-'+cmd):leaveMission(cmd)
 if(cmd==='confirm'||cmd==='discard')return leaveMission(value||cmd)
 if(cmd==='guide')return dialog('guide')
 if(cmd==='repeatVoice'&&lesson)control.update(lesson.step,performance.now(),true)
 else if(cmd==='skipLesson'){lesson=null;save()}
 else if(cmd==='tutorial'){dialog('');lesson=newLesson();save()}
 else if(cmd==='helm'){dialog('');mode('drive');if(lesson)lesson.selected=true}
 else if(cmd==='track01'){u.follow=true;delete u.pan;delete u.inspectFocus;Object.assign(u,{dist:9,alt:.58})}
 else if(cmd==='teachMenu'||cmd==='pointForm')dialog(cmd)
 else if(cmd==='teach'){
  err=command(w,'teach',[value],Number(value.match(/\d+$/)?.[0]||0))
  dialog('');if(!err)save()
 }else if(cmd==='point'){
  if(value==='xy'&&(!$('to-x').reportValidity()||!$('to-y').reportValidity()))return
  const p=value==='xy'?{x:$('to-x').valueAsNumber,y:$('to-y').valueAsNumber}:({A:startPoint,B:endPoint,H:dock})[value]
  err=goPoint(0,p);dialog('')
 }else if(cmd==='tool'||cmd==='collect'){
  if(!r||u.mode!=='drive'||onSupplyRun(r))return
  err=command(w,'tool',[0,value||(r.lowered?'up':'down')],0)
  if(!err){if(value==='dump')sound.set('tip');save()}
 }else if(cmd==='sieveOn'){
  err=command(w,'configure',['sieve',rule(w,'sieve').rank,'all'])
  save()
 }else if(cmd==='lang'){ja=!ja;write('ja',ja);if(!w){if($('planner'))planLanguage?.();else home();document.documentElement.lang=ja?'ja':'en';dialog('startSettings')}else if(modal)dialog(modal);$('toast').hidden=true;$('graphicsAlert').textContent=graphicsReason()}
 else if(cmd==='clean'){if(modal)dialog('');clean(!u.clean)}
 else if(cmd==='skip'||cmd==='begin')beginSurface()
 else if((!w||inFlight())&&!['graphics','gPreset','full','textSize'].includes(cmd))return
 else if(cmd==='back')back()
 else if(['offload','mountCard','heatRelay','earthCamera'].includes(cmd)){
  if(cmd==='mountCard'){
   const actor=$('cardArm').value
   err=command(w,'maintain',[{target:'core',action:'decision',actor,part:value}],actor.startsWith('rover')?+actor.slice(5):null)
  }else if(cmd==='heatRelay')err=command(w,'switch',['heater',value])
  else if(cmd==='earthCamera')err=command(w,'camera',[w.camera===0?-1:0],0)
  else{
   const index=value==='route'?Number($('planRover').value):value==='timetable'?Number($('planLine')?.value):null
   err=command(w,'offload',[value,index],value==='route'?index:value==='image'?0:null)
  }
  dialog('')
  if(!err)save()
 }
 else if(crewTabs.includes(cmd))dialog(cmd)
 else if(cmd==='brief'){brief=!brief;write('brief',brief);dialog(modal)}
 else if(['residents','protection','suit','helmet','comfort','watchCrew'].includes(cmd))residentAction(cmd,value,key.split(':')[2])
 else if(cmd==='town'||cmd==='rooms'){
  const id=+value,h=w.habitats.find(a=>a.id===id)
  const point=h||u.town&&w.habitats.find(a=>a.id===u.town.room)||u.town||w.habitats[0]
  dialog('');mode('base')
  const draft=townDraft(cmd==='rooms'?'rooms':value==='iron'?'pod':value,point?.x,point?.y)
  if(value==='iron')draft.shell='iron'
  if(cmd==='rooms')draft.room=id
  if(value==='blueprint')draft.index=+key.split(':')[2]
  u.town=draft
  $('inspect').scrollTop=0
 }else if(cmd==='walk'){
  dialog('');mode('base')
  const h=w.habitats.find(a=>a.id===+value),peer=w.habitats.find(a=>a.id===h?.doors.find(d=>d.open)?.to)
  const surface=shaft(h)&&key.split(':')[2]==='surface'
  const az=shaft(h)?(outerFace(h,w.habitats)+(surface?1:-1))*Math.PI/2:peer?Math.atan2(h.x-peer.x,peer.y-h.y):0
  Object.assign(u,{observe:'walk',walk:{id:+value,surface},az,alt:surface?.59:.08,fov:76,snap:true})
 }else if(u.town&&(cmd==='townTurn'||cmd==='rotate'))u.town.rot=(u.town.rot+1)%4
 else if(u.town&&cmd==='townSave'){
  err=command(w,'blueprint',[{...u.town}])
  if(!err){save();note(D('Blueprint submitted','青写真の保存を指示'))}
 }else if(u.town&&(cmd==='townLay'||cmd==='place')&&u.town.kind!=='rooms'){
  const p=u.town
  err=command(w,'town',[{...p}],0)
  if(!err){
   if(p.chain){
    advanceDraft(w,p)
   }
   save()
  }
 }else if(cmd==='patchDelivery'||cmd==='sealDelivery'){
  const h=w.habitats.find(h=>h.id===+value)
  if(h)err=command(w,'town',[{kind:cmd==='sealDelivery'?'deliverSeals':'resupplyPatch',x:h.x,y:h.y}],0)
  if(!err)save()
 }else if(cmd==='transfer'){
  const get=k=>Number(document.querySelector('.stock27 [name="'+k+'"]').value)
  const a=[...w.buildings,...w.habitats].find(b=>b.id===get('storeId'))
  if(a)err=command(w,'town',[{kind:value,x:a.x,y:a.y,processor:get('processor'),precision:get('precision')}],0)
  if(!err){dialog('');save()}
 }else if(cmd==='habControl'){
  err=command(w,'habitat',JSON.parse(key.slice('habControl:'.length)))
  if(!err)save()
 }
 else if(cmd==='spaceport'&&value){
  const [action,options]=portInput(value,w)
  const issue=command(w,'spaceport',[action,options])
  if(!issue)save()
  dialog(w.radio||issue?'':'spaceport')
  if(issue)note(portError(issue,D))
 }else if(cmd==='watchDriver'&&w.driver){
  outpost(w.driver,'driver');Object.assign(u,{az:2.4,dist:27})
 }else if(cmd==='driver'){
  if(value)shotSettings={target:value}
  else if(!Object.keys(shotSettings).length&&w.driver?.last)shotSettings={target:w.driver.last.target}
  dialog('driver')
 }else if(cmd==='driverMap'||cmd==='spaceport')dialog(cmd)
 else if(cmd==='shot'){
  err=command(w,'driver',[value,{...shotSettings}])
  if(!err)save()
  dialog(err||w.radio||value==='fire'||value==='repeat'?'':'driver')
 }else if(cmd==='route'){
  dialog('');mode('base')
  u.lineDraft={kind:value,points:[],options:{}}
 }else if(cmd==='routeCancel'||cmd==='cancelBuild')mode('base')
 else if(cmd==='routePoint'){
  const p=({coords:{x:$('routeX')?.valueAsNumber,y:$('routeY')?.valueAsNumber},dock,ice:ICE_BASIN,
   near:NEAR_ICE,reactor:w.fission,port:w.port})[value]||w.winter.towers.find(t=>t.id===value)||
   w.lines.find(a=>'stop'+a.id===value)?.points.at(-1)
  addVertex(p)
 }else if(cmd==='routeUndo')u.lineDraft?.points.pop()
 else if(cmd==='routeLay'&&u.lineDraft){
  const {kind,points,options}=u.lineDraft
  err=kind==='driver'?command(w,'driver',['build',alignment(u.lineDraft)],0):
    command(w,'line',[kind,structuredClone(points),{...options}],0)
  if(!err){
   mode('base')
   if(!w.radio&&kind!=='driver')u.selected={kind:'line',id:w.lines.at(-1).id}
   save()
  }
 }else if(cmd==='dispatchLine'||cmd==='grid'){
  const [,,action,v]=key.split(':')
  const n=v==='true'||v==='false'?v==='true':Number.isFinite(Number(v))?+v:v
  const rover=action==='skip'?0:action==='collect'&&n>=0?n:null
  err=command(w,cmd,[+value,action,n],rover)
  if(!err)save()
  if(modal)dialog(w.radio||err?'':modal)
 }
 else if(cmd==='winter'){winterTab=value||'task';dialog('winter')}
 else if(cmd==='deselect')deselect()
 else if(cmd==='inspect'||cmd==='locate'||cmd==='jump'){
  const id=key.split(':')[2]
  if(cmd==='jump'&&[...crewTabs,'earth','crater','survey','metals'].includes(value)){
   if(value==='crater'&&!inField(w.impacts[id]?.x,w.impacts[id]?.y))dispatch('survey:'+id)
   else dispatch(key.slice(5))
   return
  }
  let obj=objectFrom(value,id)
  if(cmd==='jump'&&['cell','rover','debris','lander'].includes(value)&&!locate(w,obj)){
   obj={kind:'base',id:'base'}
   note(D('Subject no longer present. Showing base.','対象が現存しないため基地を表示します。'))
  }
  chooseObject(obj,cmd!=='inspect')
 }
 else if(['production','fleet','earth','guide','goals','keys','notices','stopOptions','search'].includes(cmd))dialog(cmd)
 else if(cmd==='notebook'){
  notebook=value;metalTab=value==='core'?13:value==='amp'?14:12
  dialog('production');$('modal').firstElementChild.scrollTop=0
 }
 else if(cmd==='metals'){
  notebook=''
  metalTab=+value;dialog('production')
  $('metalFlow').scrollIntoView({block:'start'})
 }
 else if(cmd==='bill'||cmd==='exchange'){
  billTarget=key.split(':').slice(1)
  dialog('bill')
  const service=$('driveService')
  if(cmd==='exchange'&&service){
   service.open=true
   service.scrollIntoView({block:'center'})
  }
 }
 else if(cmd==='switch'||cmd==='contact'||cmd==='calibrate'){
  const [,kind,id,action]=key.split(':')
  if(cmd==='switch')err=command(w,'switch',[kind,kind==='current'?Number(id):id])
  else if(cmd==='contact')err=command(w,'contact',[kind,+id,action],kind==='rover'?+id:null)
  else{
   const actor=$('calibrationActor').value
   err=command(w,'maintain',[{actor,target:kind+id,action:'calibrate'}],actor.startsWith('rover')?+actor.slice(5):null)
  }
  if(!err)save()
  dialog(w.radio||err||cmd==='calibrate'?'':modal)
 }
 else if(cmd==='design'){
  err=command(w,'design',[value,key.split(':')[2]])
  if(!err)save()
  dialog(w.radio||err?'':'production')
  $('machineDesign')?.querySelector('[data-key="'+key+'"]')?.focus({preventScroll:true})
 }
 else if(cmd==='aim'||cmd==='lunarOnly'){
  err=command(w,cmd,cmd==='aim'?[+value,key.split(':')[2]]:[value==='on'])
  if(!err)save()
  if(modal)dialog(w.radio?'':'power')
 }
 else if(cmd==='metalView'){
  chooseObject({kind:'equipment',id:value},true)
  Object.assign(u,demoId(value)?{az:0,alt:.1,dist:bench(value).distance,snap:true}:
   {az:.3,alt:.22,dist:value==='mre'?1.85:1.5,snap:true})
 }
 else if(cmd==='metal'||cmd==='fitMetal'||cmd==='cancelFit'){
  if(cmd==='fitMetal'){
   const [actor,target]=$('fit-'+value).value.split(':')
   err=command(w,'maintain',[{actor,target,action:'local',part:value}],actor.startsWith('rover')?+actor.slice(5):null)
  }else if(cmd==='cancelFit'){
   const actor=w.maintenance?.active?.actor
   err=command(w,'cancelMaintenance',[-1,+value],actor?.startsWith('rover')?+actor.slice(5):null)
  }
  else err=command(w,'metal',[value])
  dialog('')
  if(!err)save()
 }
 else if(cmd==='member'){
  if(!w.cells.length){dialog('');note(txt('starter'));return}
  if(u.mode!=='build')mode('build',false)
  u.k=''
  if(value==='tie'||value==='brace')u.tie=value==='brace'?'fiber':'local'
  else{u.metal=value;u.h=1;u.shape=value==='beam'?'lintel':'column'}
  dialog('')
 }
 else if(cmd==='item'){
  if(!w.free){dialog('goals')}
  else{
   dialog('earth');dialog('supply')
   const input=$('qty-'+value)
   if(input){if(input.closest('details'))input.closest('details').open=true;input.focus()}
   else if(!w.order){
    const msg=document.createElement('p')
    msg.className='caution';msg.textContent=itemName(value,ja)+' · '+txt('mounts')
    $('modal').querySelector('h2').after(msg)
   }
  }
 }
 else if(cmd==='planTask'){
  plan.push({i:+$('assignee').value,k:$('assignment').value})
  dialog('fleet')
 }
 else if(cmd==='raise'||cmd==='drop'){
  const [job]=plan.splice(+value,1)
  if(cmd==='raise')plan.splice(Math.max(0,+value-1),0,job)
  dialog('fleet')
 }
 else if(cmd==='assign'||cmd==='issue'){
  const job=cmd==='assign'?{i:+value,k:key.split(':')[2]}:plan[+value]
  err=assign(job.i,job.k)
  if(cmd==='issue'){
   if(!err)plan.splice(+value,1)
   else $('jobError').textContent=txt(err)
  }
 }
 else if(cmd==='standby'||cmd==='retryOne'){
  err=cmd==='retryOne'?command(w,'retry',[],+value):command(w,'standby',[+value,!w.rovers[value].standby],+value)
  save()
 }
 else if(cmd==='anchor'){
  const who=key.split(':')[2]
  dialog('');mode('build',false)
  u.sel=+value;u.k=''
  if(who!=null)u.who=+who
 }
 else if(cmd==='category'){category=value;dialog('catalog');$('modal').firstElementChild.scrollTop=0}
 else if(cmd==='rotate'&&u.mode==='build'&&!u.k)u.dir=nextFace(u.dir)
 else if(cmd==='chain')u.chain=!u.chain
 else if(cmd==='register'){assignment=!assignment;if(assignment)note(D('Select slot 1–6','登録先を 1〜6 から選択'))}
 else if(cmd==='slot'||cmd==='bindSlot')slot(+value,cmd==='bindSlot')
 else if(cmd==='rebind'){capture=key.slice(7);dialog('keys')}
 else if(cmd==='defaults'){bindings={...defaults};capture='';write('bindings',bindings);dialog('keys')}
 else if(cmd==='textSize'){textSize=+value;write('textSize',textSize);applySize();dialog(modal)}
 else if(['pilot','lab','pilotApply','viewMode','overlay','cycleModel','resumePilot','waypoint','brake','pilSpeed','stereo','xr','leavePilot'].includes(cmd))pilotAction(cmd,value)
 else if(cmd==='station'||cmd==='asset'||cmd==='part'||cmd==='page'||cmd==='showCommands'){
  delete station.error
  if(cmd==='station'){
   station.tab=value;station.page=0
   const fault=value==='health'&&Object.entries(w.health||{}).find(([,h])=>h.failed&&!h.stripped)
   if(fault)Object.assign(station,{target:fault[0],part:fault[1].failed})
  }
  if(cmd==='asset')Object.assign(station,{tab:'health',target:value,part:''})
  if(cmd==='part')station.part=value
  if(cmd==='page')station.page=Math.max(0,station.page+Number(value))
  if(cmd==='showCommands'){station.all=!station.all;station.page=0}
  dialog('station')
 }
 else if(cmd==='scheduleService'){
  if(!$('waitMinutes').reportValidity())return
  const {target,actor,action,part,minutes}=station
  station.error=command(w,'maintain',[{target,actor,action,part,at:w.t+60*minutes}],actor.startsWith('rover')?+actor.slice(5):null)
  if(!station.error){station.minutes=0;save();if(w.radio)station.tab='radio'}
  dialog('station')
 }
 else if(cmd==='buyRelay'||cmd==='cancelService'||cmd==='hold'){
  if(cmd==='buyRelay'){recordInput(world,'relay',[]);station.error=buyRelay(world)}
  else if(cmd==='hold')station.error=command(w,'standby',[+value,!w.rovers[value].standby],+value)
  else{
   const job=+value===-1?w.maintenance.active:w.maintenance.queue[+value]
   station.error=job?command(w,'cancelMaintenance',[+value,job.number],job.actor.startsWith('rover')?+job.actor.slice(5):null):'invalid'
  }
  if(w.radio)station.tab='radio'
  save();dialog('station')
 }
 else if(cmd==='watchService'){
  dialog('');mode('base',true)
  const arm=w.maintenance?.active?.actor.startsWith('builder')
  Object.assign(u,{service:true,snap:true,dist:arm?2.4:4.5,alt:arm?.47:.52,az:arm?-.24:-.45})
 }
 else if(w?.tip&&['collect','gather','rock','grade','gradeStart','auto','assemble','order'].includes(cmd)){dialog('');note(txt('down'))}
 else if(cmd==='sky')dialog('sky')
 else if(cmd==='look')look(value)
 else if(cmd==='lamp'){
  const [,,i,on]=key.split(':')
  command(w,'lamp',[value,on==='linked'?on:on==='true',+i],['head','work'].includes(value)?+i:null)
  save();dialog('sky')
 }
 else if(cmd==='optic'){u.optics.photo=value==='photo';write('optics',u.optics);dialog('sky')}
 else if(cmd==='digIce'){
  dialog('')
  if(r&&!w.aiAuto&&!r.load&&!goPoint(0,value==='near'?NEAR_ICE:ICE_BASIN)){mode('drive');save()}
  else note(D('No free rover or accessible ice patch.','回収車が使用中か、到達できる氷の採掘点がありません。'))
 }
 else if(cmd==='iceInput'){command(w,'ice',[value==='ice']);save();dialog('industry')}
 else if(cmd==='haul'){command(w,'haul',[value]);save();dialog('polar')}
 else if(cmd==='via'){
  const form=$('via')
  if(value==='set'&&!form.reportValidity())return
  command(w,'via',[value==='set'?{x:form.elements.x.valueAsNumber,y:form.elements.y.valueAsNumber}:null])
  save();dialog('polar')
 }
 else if(cmd==='watchIce')outpost(value==='near'?NEAR_ICE:ICE_BASIN,'ice')
 else if(cmd==='watchReactor'&&w.fission)outpost(w.fission,'fission')
 else if(cmd==='fissionJob')runReactor(w,value,{D,reactor,save,dialog})
 else if(cmd==='landing'){if(chooseLanding(w,value)){dialog('supply');save()}else updateShipping()}
 else if(cmd==='watchLanding')outpost({x:$('land-x').valueAsNumber,y:$('land-y').valueAsNumber},'supply')
 else if(cmd==='watchRack'){dialog('');mode('base',true);Object.assign(u,{rack:true,az:.15,alt:.1,dist:2.6,snap:true})}
 else if(cmd==='watchPort'){dialog('');mode('base',true);Object.assign(u,{port:true,az:2.55,alt:.42,dist:10,snap:true})}
 else if(cmd==='service'){
  const issue=command(w,'service',[value,w.landing||null],['lay','freightLay','berm','connect','localLine','steel','reuse','disconnect','recall'].includes(value)?0:null)
  if(issue){dialog('');note(serviceError(issue,D))}
  else if(w.radio){save();dialog('')}
  else{save();dialog('')}
 }
 else if(['fission','polar','settings','ops','catalog','reset','power','schedule','supply','contracts','port','ledger','industry'].includes(cmd)){dialog(cmd)}
 else if(cmd==='stage'){
  impact=value==='moon'
  updateShipping()
 }else if(cmd==='region'){
  regional=!regional
  if(modal==='survey')dialog('survey')
  else updateShipping()
 }else if(cmd==='survey'&&w.impacts.length){
  surveyIndex=value==null?w.impacts.length-1:+value
  const h=w.impacts[surveyIndex]
  regional=!inField(h.x,h.y)
  dialog('survey')
 }else if(cmd==='crater'){
  const h=value==null?w.order?.stage:w.impacts[+value]
  if(h){dialog('');focusImpact(h)}
 }else if(cmd==='digSite'){
  if(r&&!w.aiAuto&&!r.load&&!goPoint(0,w.sites.find(a=>a.id===+value))){dialog('');mode('drive');save()}
  else{dialog('');note(D('No free rover route to this site.','この採掘点へ走行できません。'))}
 }
 else if(cmd==='cargoInfo'||cmd==='tieOrder'&&w.free)dialog('earth')
 else if(cmd==='lander'||cmd==='truck'){
  dialog('');mode('base',true)
  if(cmd==='lander'){
   u.supply=+value
   u.dist=11.25*flights[(w.landers[u.supply]||w.order).tier].scale
  }else{u.truck=+value;u.dist=6}
  u.az=2.27;u.alt=.5
 }
 else if(cmd==='close')dialog('')
 else if(cmd==='restart'){
  // A hidden restart button can retain keyboard focus until the next paint.
  document.activeElement?.blur()
  tier='small';items={};impact=regional=false;point={x:16,y:-4};dialog('');paused=false;speed=1;limited=fraction=0;mode('base');Object.assign(u,{sel:0,k:'',shape:'frame',tie:false,metal:'',dir:0,h:1,who:-1,snap:true})
  loaded.unavailable=null
  loaded.world=null;write('migrated29',true);write('world',null);planFlight()
 }else if(cmd==='save'){save();paused=true;dialog('');note(stored?D('Mission saved','保存しました'):D('Storage unavailable','保存先にアクセスできません'))}
 else if(cmd==='graphics')dialog(cmd)
 else if(cmd==='gPreset'){
  slow=false
  if(value==='auto'&&!stage.fallback){applyGraphics(preset('high',true),false);pacer.start()}
  else if(graphicsLevels.includes(value))applyGraphics(preset(value))
  dialog('graphics')
 }
 else if(cmd==='full'){
  const change=document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen()
  change.catch(()=>{$('gCurrent').textContent=D('Full screen unavailable','全画面表示を利用できません')})
 }
 else if(cmd==='resetCam'){mode('base',true);dialog('')}
 else if(cmd==='pause'){paused=!paused;if(paused)save();else then=performance.now()}
 else if(cmd==='speed'&&SPEEDS.includes(+value)){speed=+value;limited=0;paused=false;then=performance.now()}
 else if(cmd==='stop'&&value){stopOff[value]=!stopOff[value];write('stopOff',stopOff);dialog('stopOptions')}
 else if(cmd==='retry'){
  for(const [i,v] of w.rovers.entries())if(v.stalled)command(w,'retry',[],i)
  dialog('');save()
 }
 else if(cmd==='park'&&r&&!w.aiAuto&&!onSupplyRun(r)&&!r.load){aim(w,0,'point',null,parking);dialog('');mode('base');save()}
 else if(cmd==='m'){dialog('');mode(value,value==='base');if(value==='drive'&&lesson)lesson.selected=true;joy=[0,0]}
 else if(!r&&['collect','gather','rock','stop','grade','gradeStart'].includes(cmd)){note(D('No collector','回収車がありません'))}
 else if(onSupplyRun(r)&&['collect','gather','rock','stop','grade','gradeStart'].includes(cmd)){note(cargoTask(r))}
 else if(r?.unloading&&['collect','gather','rock','dock','stop','grade','gradeStart'].includes(cmd))note(txt('busy'))
 else if(cmd==='stop'){err=command(w,'stop',[],0);save()}
 else if(cmd==='grade'){
  if(value==='frame'){
   const {x,y}=u.preview.dest
   area={...area,x,y}
  }
  dialog('grade')
 }else if(cmd==='gradePick'){
  dialog('');mode('drive');u.gradePick=true
 }else if(cmd==='gradeStart'){
  if(!$('gradeForm').reportValidity())return
  gradePreview()
  const issue=command(w,'grade',[0,area],0)
  if(issue){
   $('gradeStatus').textContent=issue==='range'?D('Outside the grading zone or too close to the bay.','整地範囲外か格納庫に重なっています。'):issue==='blocked'?D('No rover route to this site.','整地場所への走行経路がありません。'):txt(issue)
   return
  }
  dialog('');mode('drive');save()
 }else if(cmd==='salvage'){
  err=command(w,'salvage',[+value]);dialog('')
  if(err==='range'){note(D('No free rail within arm reach.','アームが届く空きレールがありません。'));err=''}
  else if(!err)save()
 }else if(cmd==='retreat'){err=command(w,'retreat');if(!err)save()}
 else if(cmd==='cell'){u.k='';u.metal='';u.shape='frame'}
 else if(cmd==='jumpStress')($('stress')||$('prediction')).scrollIntoView({block:'start'})
 else if(cmd==='backToShape')$('desk').firstElementChild.scrollTo(0,0)
 else if(w.realism.structure&&(cmd==='shapes'||cmd==='members'))dialog(cmd)
 else if(cmd==='shape'&&permitted(w,key)){if(u.mode!=='build')mode('build');u.k='';u.metal='';u.shape=value;dialog('')}
 else if(cmd==='fiberTie')u.tie=u.tie==='fiber'?false:'fiber'
 else if(cmd==='localTie')u.tie=u.tie==='local'?false:'local'
 else if(cmd==='tie'&&w.realism.structure)u.tie=u.tie!==true
 else if(cmd==='kit'){
  if(!w.cells.length){dialog('');note(txt('starter'));return}
  if(u.mode!=='build')mode('build')
  u.k=value;u.metal='';dialog('')
  
 }else if(cmd==='tier'){
  tier=value
  for(const b of $('tiers').children)b.classList.toggle('sel',b.dataset.key===key)
  updateShipping()
 }else if(cmd==='plus'||cmd==='minus'){
  $('qty-'+value).value=Math.max(0,items[value]+(cmd==='plus'?1:-1))
  updateShipping()
 }else if(cmd==='order'){
  err=command(w,'order',[tier,items,impact?point:null,w.landing||null])
  if(err)return updateShipping(err)
  items={};impact=regional=false;save()
  dialog('')
 }
 else if(cmd==='assemble'&&(w.assembly||roverSlots(w)>0)){command(w,'assemble',[!w.assembly]);save();dialog('ops')}
 else if(cmd==='advise'){advise()}
 else if(cmd==='d')u.dir=+value
 else if((cmd==='adjust'||cmd==='h')&&!u.metal){
  u.h=rounded(clamp(cmd==='h'?+value:u.h+(+value)/100,.3,1.5))
  if($('frameHeight'))$('frameHeight').value=u.h.toFixed(2)
 }
 else if(cmd==='who')u.who=+value
 else if(cmd==='next'||cmd==='prev'){let i=w.cells.findIndex(c=>c.id===u.sel);u.sel=w.cells[(i+(cmd==='next'?1:-1)+w.cells.length)%w.cells.length].id}
 else if(cmd==='remove'){err=command(w,'remove',[u.sel]);if(!cell(w,u.sel))u.sel=w.cells.at(-1).id}
 else if(cmd==='place'&&u.mode==='build'){
  if(!u.k&&!$('frameHeight')?.reportValidity())return
  if(!u.preview.err)dialog('assignBuilder')
  else err=u.preview.err
 }else if(cmd==='builderStart'&&modal==='assignBuilder'&&u.mode==='build'){
  dialog('')
  err=command(w,'request',[u.sel,u.dir,u.h,u.k,+value,u.shape,u.tie,u.k?'':u.metal])
  if(!err){sound.set('assign');save()}
  if(!err&&!w.radio){
   const p=w.jobs.at(-1),label=p.metal?metalName(p.metal,ja):w.realism.structure&&!p.k?masonry().name(p.shape):name(p.k)
   note((p.who?'B':'A')+'  /  '+label+(p.metal||specs[p.k]?.lunar?'　−1':p.cost?'　−'+rounded(p.cost)+' kg':D(' · roll from hold','　船内から1組'))+
    (p.tie?'　−1 '+(p.localTie?metalName(p.fiberTie?'brace':'tie',ja):itemName('tie',ja)):''))
   save()
  }
 }
 if(!err)lessonAction(lesson,cmd,value,u)
 if(err)note(txt(err))
 if(!modal&&(world?.radio?.queue.length||world?.uplink?.length))save()
 readout()
}
H.addEventListener('pointerdown',e=>{
 const key=e.target.dataset.hold
 if(!key)return
 e.target.setPointerCapture(e.pointerId)
 keys[key]=true
})
H.addEventListener('lostpointercapture',e=>{if(e.target.dataset.hold)delete keys[e.target.dataset.hold]})
bindExperiments(H)
H.addEventListener('click',e=>{
 const map=e.target.closest('#aimMap')
 if(map){
  const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(map.getScreenCTM().inverse())
  point={x:Math.round(p.x*map.dataset.span),y:-Math.round(p.y*map.dataset.span)}
  $('aim-x').value=point.x;$('aim-y').value=point.y
  updateShipping();return
 }
 const habitat=e.target.closest('[data-hab]')
 if(habitat){dispatch('habControl:'+habitat.dataset.hab);return}
 let k=e.target.closest('[data-key]')
 if(k)dispatch(k.dataset.key)
 else if(e.target===$('modal'))dialog('')
})
H.addEventListener('change',e=>{
 if(e.target.closest('#shotPlan')&&e.target.name){
  const {type,name,value}=e.target
  shotSettings[name]=type==='number'?Number(value):value
  if(name==='target'&&value==='test')shotSettings.key='feed'
  dialog('driver');return
 }
 if(u.town&&e.target.closest('#inspect .townFields')&&e.target.name){
  const {type,checked,name,value}=e.target
  u.town[name]=type==='checkbox'?checked:['mm','depth','outlet'].includes(name)?Number(value):type==='number'?(name==='sand'?Number(value)/100:Math.round(Number(value))):value
  if(name==='method'&&value==='cut'&&u.town.depth>2)u.town.depth=2
  readout();return
 }
 if(u.lineDraft&&e.target.closest('.routeOpts')&&e.target.name){
  const {type,checked,name,value}=e.target
  if(u.lineDraft.kind==='driver'&&['x','y','az'].includes(name)){
   const {x,y,az}=alignment(u.lineDraft)
   Object.assign(u.lineDraft.options,{x,y,az})
   u.lineDraft.points=[]
  }
  u.lineDraft.options[name]=type==='checkbox'?checked:['fluid','storage','switching'].includes(name)?value:Number(value)
  readout();return
 }
 if(e.target.dataset.station){
  const field=e.target.dataset.station
  station[field]=e.target.value
  if(field==='target')station.part=''
  delete station.error
  dialog('station')
  return
 }
 const {circuit,field}=e.target.dataset
 if(!circuit)return
 invalidateBatch()
 const next={...rule(w,circuit),[field]:field==='rank'?Number(e.target.value):e.target.value}
 command(w,'configure',[circuit,next.rank,next.when],circuit.startsWith('rover')?+circuit.slice(5):null)
 save();dialog('schedule')
 $('modal').querySelector('[data-circuit="'+circuit+'"][data-field="'+field+'"]').focus({preventScroll:true})
})
H.addEventListener('input',e=>{
 if(e.target.dataset.mix){
  sound.volume(e.target.dataset.mix,+e.target.value/100)
  e.target.nextElementSibling.textContent=e.target.value+'%'
  write('mix',sound.levels);return
 }
 if(e.target.id==='query'){filterSearch();return}
 if(e.target.id==='waitMinutes'){station.minutes=e.target.valueAsNumber;return}
 if(e.target.dataset.graphics){
  const input=e.target,k=input.dataset.graphics
  const value=input.type==='checkbox'?input.checked:+input.value
  if(stage.fallback&&k!=='stats'){
   if(input.type==='checkbox')input.checked=u.graphics[k]
   else input.value=u.graphics[k]
   return
  }
  slow=false
  applyGraphics(preferences({...u.graphics,preset:'custom',[k]:value}))
  if(input.type==='range')input.previousElementSibling.textContent=value+(k==='scale'?'%':' m')
  $('gCurrent').textContent=D('Custom','カスタム')
  for(const b of H.querySelectorAll('.gPresets button'))b.classList.remove('sel')
 }else if(e.target.dataset.optic){
  const input=e.target
  u.optics[input.dataset.optic]=input.valueAsNumber
  input.previousElementSibling.textContent=input.value+input.dataset.unit
  write('optics',u.optics)
 }else if(e.target.id==='frameHeight'){
  if(e.target.validity.valid)u.h=e.target.valueAsNumber
  readout()
 }else if(e.target.form?.id==='gradeForm')gradePreview()
 else if(e.target.closest('#aimFields')){
  const x=$('aim-x').valueAsNumber,y=$('aim-y').valueAsNumber
  point={x,y};regional=Math.max(Math.abs(x),Math.abs(y))>30
  updateShipping()
 }
 else if(e.target.closest('#manifest,#landingFields'))updateShipping()
})
for(const event of ['pointerdown','keydown','wheel'])window.addEventListener(event,e=>{
 // Reading a long hint on a narrow display must not dismiss the hint.
 if(modal||e.type!=='keydown'&&e.target.closest?.('#lesson')&&
    (e.type==='wheel'||!e.target.closest('button')))return
 control.input(performance.now())
},{capture:true,passive:true})
window.addEventListener('keydown',e=>{
 if(!w){if(e.key==='Escape')modal?back():home();return}
 if(e.target===$('objective')&&e.code==='Enter'){dispatch('goals');return}
 if(e.ctrlKey||e.metaKey||e.altKey)return
 let k=e.code
 if(inFlight()&&(k==='Tab'||k==='ShiftLeft'||k==='ShiftRight'||$('intro').contains(e.target)&&(k==='Enter'||k==='Space')))return
 if(capture&&!e.repeat){
  e.preventDefault()
  if(k==='Escape'){back();return}
  const map=rebind(bindings,capture,k)
  if(map){bindings=map;capture='';write('bindings',map);dialog('keys')}
  else $('keyError').textContent=D('Reserved key. Try another.','予約済みのキーです。別のキーを選択。')
  return
 }
 if(e.target.tagName==='SELECT'&&k!=='Escape')return
 if(e.target.tagName==='INPUT'&&k!=='Escape'){
  if(k==='Enter'&&e.target.id==='query'){e.preventDefault();$('results').querySelector('button')?.click()}
  else if(k==='Enter'&&e.target.reportValidity()){e.preventDefault();e.target.blur()}
  return
 }
 if(['Space','KeyE','KeyB','Escape','ArrowUp','ArrowLeft','ArrowRight','ArrowDown'].includes(k))e.preventDefault()
 if(e.repeat)return
 if(k===bindings.clean&&modal==='sky'){dispatch('clean');return}
 if(modal){
  if(k==='Escape')back()
  else if(modal==='complete'&&k===bindings.pause)dispatch('pause')
  return
 }
 if(world.teleop.active){
  const key={Digit1:'viewMode:A',Digit2:'viewMode:B',Digit3:'viewMode:C',Digit4:'viewMode:D',
   KeyT:'pilot',Escape:'leavePilot',Space:'pause',KeyM:'lab:live',Enter:'waypoint'}[k]
  if(key)dispatch(key)
  else keys[k]=true
  return
 }
 if(k===bindings.clean||u.clean&&k==='Escape'){clean(!u.clean);return}
 if(u.helmet&&k==='KeyV'){dispatch('suit:visor');return}
 if(u.helmet&&k==='KeyR'){dispatch('suit:return');return}
 if((u.walk||u.helmet)&&['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowLeft','ArrowDown','ArrowRight'].includes(k)){keys[k]=true;return}
 if(inFlight()){
  if(k==='Escape')dispatch('menu')
  if(['Space','Enter'].includes(k))dispatch('skip')
  return
 }
 if(u.clean&&k!==bindings.pause&&k!==bindings.sky)return
 if(k==='Escape'){
  if(assignment){assignment=false;readout()}
  else if(u.lineDraft||u.town)dispatch('routeCancel')
  else if(u.gradePick)dispatch('grade:resume')
  else if(u.selected)dispatch('deselect')
  else if(u.mode==='build')dispatch('cancelBuild')
  else if(u.observe)dispatch('m:base')
  else dispatch('menu')
  return
 }
 if(/^Digit[1-6]$/.test(k)){e.preventDefault();dispatch((e.shiftKey||assignment?'bindSlot:':'slot:')+(+k.slice(-1)-1));return}
 const cmd=Object.keys(bindings).find(c=>bindings[c]===k)
 if(cmd)e.preventDefault()
 if(cmd==='faster'||cmd==='slower'){
  const index=clamp(SPEEDS.indexOf(speed)+(cmd==='faster'?1:-1),0,SPEEDS.length-1)
  dispatch('speed:'+SPEEDS[index])
 }else if(cmd&&!['up','left','down','right'].includes(cmd))dispatch(cmd)
 else keys[k]=true
})
window.addEventListener('keyup',e=>delete keys[e.code])
window.addEventListener('blur',()=>{keys={};joy=[0,0];releaseWalk();if(!modal)save()})
document.addEventListener('visibilitychange',()=>{
 if(stage.xr)return
 control.hold(document.hidden||!!modal,performance.now())
 then=performance.now()
 if(document.hidden){
  invalidateBatch()
  if(!modal){save();if(!inFlight())paused=true}
  sound.update('',null,false,true)
 }
})
window.addEventListener('pagehide',()=>{invalidateBatch();save()})
const touch=new Map(),canvas=$('surface')
let moved=false
function zoom(factor){
 if(u.observe)u.fov=clamp(u.fov*factor,8,85)
 else u.dist=clamp(u.dist*factor,3,u.impact||u.outpost?65:!u.observe?1100:34)
}
function pinch(){let [a,b]=touch.values();return Math.hypot(a.x-b.x,a.y-b.y)}
canvas.oncontextmenu=e=>e.preventDefault()
canvas.onpointerdown=e=>{
 if(modal||atGoal||!w)return
 canvas.setPointerCapture(e.pointerId)
 if(!touch.size)moved=false
 touch.set(e.pointerId,{x:e.clientX,y:e.clientY,sx:e.clientX,sy:e.clientY})
}
canvas.onpointermove=e=>{
 let a=touch.get(e.pointerId)
 if(!a)return
 let dx=e.clientX-a.x,dy=e.clientY-a.y,d=touch.size>1?pinch():0
 a.x=e.clientX;a.y=e.clientY
 if(d){zoom(d/(pinch()||1));moved=true}
 else if(moved||Math.hypot(a.x-a.sx,a.y-a.sy)>5){const scale=u.observe?u.fov/52:1
  u.az-=dx*.007*scale;u.alt=clamp(u.alt+dy*.006*scale,-Math.PI/2,1.45);moved=true}
}
canvas.onpointercancel=e=>touch.delete(e.pointerId)
canvas.onpointerup=e=>{
 touch.delete(e.pointerId)
 if(u.remote&&!u.remote.external)return
 if(moved&&lesson&&u.intro>=9&&!modal){lesson.orbit=true;readout()}
 if(moved||touch.size||modal)return
 if(u.clean){clean(false);return}
 if(u.intro<9||u.observe||u.alt<0)return
 const build=u.mode==='build'&&e.button!==2,p=stage.pick(e.clientX,e.clientY,build,u.gradePick||!!u.lineDraft||!!u.town)
 if(!p)return
 if(u.town){
  const x=Math.round(p.x),y=Math.round(p.y)
  if(u.town.kind==='rooms'){
   const h=w.habitats.find(h=>Math.abs(p.x-h.x)<=1&&Math.abs(p.y-h.y)<=1)
   if(h)dispatch('rooms:'+h.id)
  }else{Object.assign(u.town,{x,y});readout()}
 }else if(u.lineDraft){
  addVertex({x:rounded(p.x),y:rounded(p.y)})
 }else if(u.gradePick){
  invalidateBatch()
  area={...area,x:rounded(p.x),y:rounded(p.y)}
  dialog('grade')
 }
 else if(build&&p.place){if(lesson)lesson.face=true;readout()}
 else if(build&&p.id!=null){u.sel=p.id;if(lesson)lesson.face=true;readout()}
 else if(!build&&p.kind){chooseObject(p);readout()}
 else if(!build&&p.y< -1.5&&w.rovers.length&&!w.aiAuto&&!w.tip&&!onSupplyRun(w.rovers[0])){
  if(u.mode==='drive'&&e.button!==2){
   invalidateBatch()
   const err=goPoint(0,p)
   if(err)note(txt(err))
  }else{chooseObject({kind:'ground',x:p.x,y:p.y});readout()}
 }else if(!build)dispatch('deselect')
}
canvas.onwheel=e=>{e.preventDefault();if(modal||!w||inFlight())return;if(lesson)lesson.orbit=true;zoom(Math.exp(e.deltaY*.001))}
const stick=$('joy')
stick.onpointerdown=e=>{stick.setPointerCapture(e.pointerId);moveStick(e)}
function moveStick(e){
 let b=stick.getBoundingClientRect(),x=e.clientX-b.x-b.width/2,y=e.clientY-b.y-b.height/2,s=Math.max(30,Math.hypot(x,y))
 joy=[x/s,-y/s];stick.firstChild.style.transform='translate('+joy[0]*29+'px,'+(-joy[1]*29)+'px)'
}
stick.onpointermove=e=>{if(stick.hasPointerCapture(e.pointerId))moveStick(e)}
stick.onpointerup=stick.onpointercancel=()=>{joy=[0,0];stick.firstChild.style.transform=''}
let limited=0,then=performance.now(),fraction=0,uiTime=-1
const simulation=startSimulation(workerSource)
let previous,committedAt,lastProgress,waiting=0,physicsMs=0,pendingRealTime
function invalidateBatch(){
 simulation.invalidate()
 previous=null
 // At 1× honour every already-sampled tick before applying an input.
 // A superseded worker reply is ignored, so a tick cannot count twice.
 const live=pendingRealTime,elapsed=waiting
 pendingRealTime=null;waiting=0
 if(live)report(simulate(world,live))
 if(elapsed&&speed===1&&w&&!paused&&!modal){
  const wanted=fraction+elapsed/DT,ticks=Math.floor(wanted)
  fraction=wanted-ticks
  if(ticks)report(simulate(world,controls(ticks,Infinity)))
 }
 if(__QA__)physicsMs=0
}
function displayWorld(){
 return motionBetween(previous,w,(performance.now()-committedAt)/(DT*1000))
}
function controls(ticks,budget){
 if(u.helmet)walkInput()
 if(world.teleop.active){
  samplePilot()
  return {ticks,steer:[0,0],speed,off:stopOff,budget}
 }
 const x=joy[0]+Number(!!(keys[bindings.right]||keys.ArrowRight))-Number(!!(keys[bindings.left]||keys.ArrowLeft))
 const y=joy[1]+Number(!!(keys[bindings.up]||keys.ArrowUp))-Number(!!(keys[bindings.down]||keys.ArrowDown))
 const h=Math.max(1,Math.hypot(x,y)),a=Math.cos(u.az)/h,b=Math.sin(u.az)/h
 const steer=u.observe||u.mode!=='drive'||onSupplyRun(w.rovers[0])?[0,0]:[x*a-y*b,y*a+x*b]
 return {ticks,steer,speed,off:stopOff,budget,helmet:!!u.helmet,focusTime:u.impact?.t}
}
function report({used,free,paid,reason,last,focus,suggest,select,notifications=[]}){
 if(u.helmet&&(world.crew?.eva?.phase!=='outside'||world.crew.people.find(p=>p.id===world.crew.eva.person)?.health==='dead'))mode('base')
 refreshDisplay()
 if(u.intro>=9)samplePower(series,w)
 const calls=control.observe(w,notifications)
 logs.push(...notifications,...calls)
 if(logs.length>240)logs.splice(0,logs.length-240)
 if(last||paid!==w.accounts.latest||calls.length)unread++
 // An impact is reported in Notices. Only an explicit visit moves the view.
 if(u.mode==='build'){
  if(u.chain){
   const joined=notifications.filter(e=>e.type==='joined').at(-1)
   if(joined||select!=null)u.sel=select??+joined.where.split(':')[1]
  }
 }
 if(reason){
  speed=1;limited=0;fraction=0
 }
 if(speed===1000000&&world.trial?.done){
  speed=1;limited=0;fraction=0;save()
  note(w.trial?.done&&world.trial.start===w.trial.start?D('Year recorded · open Records to export.','1年の計測が完了。「記録」から書き出せます。'):
   D('Year complete. Awaiting the next downlink.','1年が経過しました。次の通信で記録を受信します。'))
 }
 if(!free&&w.free){
  if(u.mode==='build')mode('base')
  dialog('complete')
  if(reason)$('modal').querySelector('h2').textContent+='  ·  1×'
 }else if(last||paid!==w.accounts.latest){
  const label=last==='crewWarning'&&w.crew?.warnings.length?hazardText(w.crew.warnings[0].key,ja).name:last==='commandFailed'?D('Rejected · see event log','指示を実行できません。記録を確認'):last==='blocked'?D('No rover route to this site.','整地場所への走行経路がありません。'):txt(last)
  const receipt=paid!==w.accounts.latest&&w.accounts.paid[w.accounts.latest]
  note((receipt?D('Contract paid ','契約達成・入金 ')+'+'+credits(receipt.cr)+'　':'')+(label||'')+(reason?D('  ·  Back to 1×','  ·  1× に戻しました'):''))
  sound.set(reportCue(reason,last))
 }
 const v=w.rovers[0]
 const progress=v&&[!!v.goal,v.lift===1,v.lift===0,!!v.aligning,!!v.tipping,v.stalled?.id,w.jobs.length].join('/')
 if(reason||last||paid!==w.accounts.latest||modal||progress!==lastProgress||performance.now()-saveTime>3000)save()
 lastProgress=progress
 return used
}
// Preserve synchronous manual QA stepping for existing scripts.
function advance(ticks=1,deadline=Infinity){
 invalidateBatch()
 return report(simulate(world,controls(ticks,deadline-performance.now())))
}
function play(dt,sync=false){
 if(paused||modal||inFlight()||document.hidden&&!stage.xr||dt<=0)return
 // A pilot session keeps the receive buffer on this thread. Do not
 // structured-clone multiple frames per eye or lose a hand sample.
 if(world.teleop.active||u.helmet)sync=true
 if(sync)invalidateBatch()
 else{
  waiting+=dt
  if(simulation.busy)return
  dt=waiting;waiting=0
 }
 const wanted=fraction+dt*speed/DT,ticks=Math.floor(wanted)
 fraction=wanted-ticks
 if(!ticks)return
 // Bound wall-clock work, never the size of a physics tick. If mechanics
 // fill the budget, drop only the unmet display speed. Never catch up after
 // an alert, a pause or a speed change.
 const background=!sync&&simulation.active
 const amount=speed===1000000&&world.trial&&!world.trial.done?Math.min(ticks,world.trial.end-Math.round(world.t*30)):ticks
 const job=controls(amount,speed===1?Infinity:background?48:clamp(dt*700,12,65))
 if(!sync&&speed===1)pendingRealTime=job
 function done(next,result){
  pendingRealTime=null
  const site=w.impacts.indexOf(u.impact)
  if(site>=0)u.impact=(next.downlink?.report||next).impacts[site]
  previous=world===next||next.downlink?null:w
  world=next;committedAt=performance.now()
  if(__QA__)physicsMs+=result.ms
  const used=report(result)
  limited=speed>1&&!modal&&used<ticks?used*DT/dt:0
  if(result.reason||modal){
   waiting=0;then=performance.now()
   readout()
  }else if(background&&simulation.active&&waiting>0){
   // During a long haul one or more display frames may have elapsed
   // while the worker was busy. Submit those requests without a RAF gap.
   const elapsed=waiting;waiting=0
   play(elapsed)
  }
 }
 if(sync)done(world,simulate(world,job))
 else simulation.run(world,job,done)
}
function loop(now){
 const dt=Math.max(0,(now-then)/1000);then=now
 if(!w){sound.update('title',null,false,document.hidden||exited);if(!stage.setAnimationLoop)requestAnimationFrame(loop);return}
 if(preparingFlight==='paint'){
  // Paint the controls and the preparation message before shader compilation.
  preparingFlight=true
  if(!stage.setAnimationLoop)requestAnimationFrame(loop)
  return
 }
 if(u.intro<9&&!document.hidden&&!modal&&!preparingFlight){
  // A shader compile or a restored tab must not skip an entire shot.
  showFilm(filmTime+Math.min(dt,.25))
 }
 else play(dt)
 if(now-uiTime>90)sound.update(inFlight()?'flight':'surface',w,u.mode==='drive'||u.mode==='build',document.hidden||paused||!!modal||preparingFlight,
  u.flight?{phase:u.flight.phase,...cabinSignals(u.flight,u.intro)}:undefined)
 if(now-uiTime>90||$('game').hidden&&!world.teleop.active&&!inFlight()){readout();uiTime=now}
 if(message<now)$('toast').hidden=true
 if(stage.xr||!document.hidden&&pacer.tick(now,u.graphics,display)){
  drawFrame(Math.min(.22,Math.max(0,(now-lastDraw)/1000)))
  lastDraw=now
  if(preparingFlight&&!modal){
   // Three creates the launch models and GPU programs on the first draw.
   // Count down only after that frame has actually been submitted.
   preparingFlight=false
   then=performance.now()
   sound.set('flight')
  }
 }
 if(!manual&&!stage.setAnimationLoop)requestAnimationFrame(loop)
}
if(__QA__){
 const render=(dt=.2)=>{invalidateBatch();u.snap=true;readout();drawFrame(dt)}
 function seek(s){
  shortFlight=false
  showFilm(screenTime(s))
 }
 window.lab={home,get lesson(){return lesson},get w(){return world},u,adapt:render,plan:planFlight,launch(s){seek(s);render()},render(t){
   if(t===9){atGoal=false;setFlight(PRELUDE,t)}
   else if(t!=null)seek(PRELUDE+t)
   render()
  },film(t){showFilm(t);render()},
  run(s){if(!modal&&!paused)advance(Math.round(30*s));readout()},
  benchmark(dt,now=performance.now()){
   play(dt)
   const physics=physicsMs,end=performance.now()
   physicsMs=0
   if(!pacer.tick(now,u.graphics,display))return {skip:true,physics,worker:simulation.active}
   u.benchmark=true
   drawFrame(Math.min(dt,.22))
   u.benchmark=false
   const {calls,triangles}=stage.info.render
   return {physics,draw:performance.now()-end,calls,triangles,worker:simulation.active}
  },
  get worker(){return simulation.active},get busy(){return simulation.busy},
  frame(s){play(s,true);readout()},cmd:dispatch,advance,get modal(){return modal},get speed(){return speed}}
}
readout();if(!w){home();photosReady.then(drawHome)}
if(!manual)photosReady.then(()=>{then=performance.now();if(stage.setAnimationLoop)stage.setAnimationLoop(loop);else requestAnimationFrame(loop)})
