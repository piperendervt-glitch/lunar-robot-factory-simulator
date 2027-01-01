import {builderLabel} from './builder-berths.mjs'
import {catalogInput,catalogArrows} from './catalog-input.mjs'
import {icon} from './icons.mjs'
import {installIcons} from './icon-renderer.mjs'
import {iconSheet} from './icon-qa.mjs'
import {railPreview,steerStalled} from './sim.mjs'
import {everyCell,yardOf,yardView,yardEnd} from './yards.mjs'
import {routeReport} from './route-report.mjs'
import {builderChoices,sidingStatus,plans,planStatus,railText,planMarks,planList} from './build-plans.mjs'
import {anchorDelta,bindGestures,inside} from './gestures.mjs'
import {firstSteps,flowGuide,surfaceMarks,selectedRovers,rightOrder,actionName,labelOf,terrainHit,queuePanel,dockInstrument} from './surface-orders.mjs'
import {explain} from './terms.mjs'
import {fold,actions,overview,expanded,restoreSections} from './panel.mjs'
import {switchPower} from './energy-ui.mjs'
import {departure,displaySettings,detailSettings,modeSwitch,vrSettings,terrainSettings,pauseMenu,confirmExit,briefing} from './departure.mjs'
import {canAutoBase,markAutoStart} from './auto-access.mjs'
import {applyLandingSpeed,autoControl} from './auto-ui.mjs'
import {mixer,reportCue} from './sound.mjs'
import {lines,radioDesk,batteryMessage} from './control-voice.mjs'
import {slideLabel} from './slide-warning.mjs'
import {packReadout,tripReader} from './rover-readout.mjs'
import {filmLength,playbackTime,cameraTime,screenTime,flightRadio,cabinSignals} from './flight-edit.mjs'
import {chartHTML,drawFlightChart} from './flight-chart.mjs'
import {fieldLaunch,waypointNote} from './field.mjs'
import {createAtlas} from './atlas.mjs'
import {routeReason} from './atlas-route.mjs'
import {cockpit,instruments,instrumentPanel,machineId,delaySeconds} from './cockpit.mjs'
import {basics,possibilities,guideList,questions,groundMarks} from './explore.mjs'
import {powerPanel,buildPower,circuitPreview,loadLabel,powerChange} from './energy-ui.mjs'
import {teachingPanel} from './teaching-ui.mjs'
import {dumpPreview,builderIssue} from './sim.mjs'
import {snapPart,chooseBuilder,materials,materialText,problemText,attachmentSeconds,fitHeight,breaks,breakPage} from './construction.mjs'
import {localDesk} from './residency.mjs'
import {divisionHTML} from './compute-ui.mjs'
import {evaTargets} from './eva.mjs'
import {hazardText} from './safety.mjs'
import {residentPanel,settingsHTML,bindPlan,readPlan,evaButtons,flightError} from './resident-ui.mjs'
import {catalog,catalogResults,slotToken,defaults,panBy,nextFace,keyPanel,keyText,rebind,toolbar,defaultBar,permitted,guide,searchIndex,searchImage,windowKey} from './console-ui.mjs'
import {keepsTime,followsBase,refreshPage,still,windowNote} from './windows.mjs'
import {digRefusal} from './field-orders.mjs'
import {fleet,locate,canAssign,inspector,notices,noticeRows} from './dispatch-ui.mjs'
import {mergeWork} from './completions.mjs'
import {workSummary,workList} from './completion-ui.mjs'
import {playbackOptions} from './playback.mjs'
import {metalName} from './metallurgy.mjs'
import {experimentPanel,bindExperiments} from './experiments.mjs'
import {bench,billPanel,demoId} from './machine-ui.mjs'
import {vitamins} from './vitamins.mjs'
import {production,samplePower} from './production-ui.mjs'
import {orderPreview,planNow} from './factory-ui.mjs'
import {watchSeed,seedTasks} from './seed-guide.mjs'
import {controlRoom,guideModes,lessons} from './control-room.mjs'
import {lostDetector} from './lost.mjs'
import {underWay} from './advice.mjs'
import {landingEditor,updateLanding,chooseLanding} from './landing-ui.mjs'
import {apronAt} from './apron.mjs'
import {polarPanel} from './polar-panel.mjs'
import {reactorPanel,bindReactor,runReactor} from './reactor-panel.mjs'
import {command as send} from './sim.mjs'
import {advance as automate,answered,begin as entrust,context as easyContext,runsOf,stop as leaveOff} from './easy.mjs'
import {easyChip,easyDesk,easyFor,turnTo,pageOf,taskTitle} from './easy-ui.mjs'
import {detailed,neighbours,screenList} from './screen-map.mjs'
import {openPilot,closePilot,pilotFrame,transmit} from './teleop.mjs'
import {earthDisplay,externalFrame} from './earth.mjs'
import {propagation} from './remote-clock.mjs'
import {pilotSettings,bindPilot,pilotValues,pilotHUD,pilotControls,metrics} from './pilot-panel.mjs'
// The page: input, menus, saving and the frame loop. No physics here.
// world  the true state on the Moon, advanced by sim.mjs
// w      what the player may see: world itself, or the last report to reach
//        Earth. Read w for display. Send changes through command().
// u      camera, selection and other view state. Never saved with the world.
// D(en,ja) picks the language. Every button has a data-key such as "speed:10",
// which goes through dispatch() to carryOut().
// Remember our own transmission until the acknowledgement comes back.
// A gap in the queue means only that the packet left Earth.
function command(_display,cmd,args=[],i=null){
 const result=send(world,cmd,args,i)
 if(!result)carriedOut(cmd,args)
 if(!result&&i!=null&&['field','target','operate','stop','tool','collectPod'].includes(cmd)){
  steered={i,at:performance.now()}
  if(delaySeconds(w))introduce('guide-delay')
  const packet=(world.radio?.queue||world.uplink)?.at(-1)
  if(packet?.cmd===cmd&&packet.rover===i){
   const dest=cmd==='field'&&args[1]?.x!=null?args[1]:cmd==='target'?args[3]:cmd==='operate'&&args[1]==='unload'?dock:null
   ;(u.sent??={})[i]={cmd,dest,time:packet.sent,action:args[1]}
  }
 }
 return result
}
// The plant answers "missing" for several reasons. Name the one that applies.
const toolIssue=(issue,action,r)=>issue!=='missing'||!r?issue:
 action==='cut'?'trayFull':action==='down'?'noBlade':['unload','dump'].includes(action)&&!r.load?'noSoil':issue
function acknowledge(){
 for(const [index,request] of Object.entries(u.sent||{})){
  const receipt=w.history?.findLast(h=>h.rover===+index&&h.id===request.cmd&&h.sent===request.time)
  if(!receipt)continue
  delete u.sent[index]
  if(receipt.type==='commandFailed'){
   const text=receipt.detail==='blocked'&&request.dest?D(...routeReason(w,w.rovers[index],request.dest)):txt(toolIssue(receipt.detail,request.action,w.rovers[index]))
   note(text)
   turnedDown(text)
  }
 }
}
import {flightRisk} from './incidents.mjs'
import {buyRelay,radioStatus,surfaceReadouts} from './radio.mjs'
import {stationPanel,stationSummary,incidentLabel,stationEnabled,jobLabel} from './station-panel.mjs'
const reactor=(w,kind,p)=>command(w,'reactor',[kind,p??null].filter(x=>x!==null),['stop','start'].includes(kind)?null:0)
import {ICE_BASIN,NEAR_ICE} from './terrain.mjs'
import {receivers} from './driver-receiver.mjs'
import {driverEditor,driverPanel,receiverState,alignment,driverDraft,driverSurveyPanel,driverWork} from './driver-ui.mjs'
import {bindCharts,centreChart} from './ryugu-charts.mjs'
import {craftDraft} from './ryugu-craft.mjs'
import {expeditionDesk,newDraft,phaseName,ryuguLink,viewLinks,ryuguError,ryuguGuide,launcherOptions} from './ryugu-ui.mjs'
import {spaceportHTML,portInput,portError} from './port-ui.mjs'
import {lineEditor,lineName} from './line-ui.mjs'
import {townEditor,townDraft,stockHTML} from './town-ui.mjs'
import {advanceDraft} from './town.mjs'
import {townCargo} from './town-cargo.mjs'
import {podInventory,podTask,podMessage} from './ryugu-pods.mjs'
import {podJob,findPod} from './ryugu-pickup.mjs'
import {shaft,outerFace} from './underground-view.mjs'
import {gridOverview} from './line-grid-ui.mjs'
import {groundTemperature} from './physics.mjs'
import {trackingLight} from './solar.mjs'
import {view} from './view.mjs'
import {mapView} from './map-view.mjs'
import {preset,preferences,graphicsPanel,framePacer,reduceScale,profiles as graphicsLevels,profileName as pictureName,startPicture,chooseProfile,photoOptions} from './graphics.mjs'
import {defaultOptics} from './exposure.mjs'
import {skyPanel} from './sky-panel.mjs'
import {skyMatrix} from './stars.mjs'
import {galactic,SMC} from './galaxy.mjs'
import {economy,economySummary} from './economy-ui.mjs'
import {launchCost} from './economy.mjs'
import {levels,features,realism} from './realism.mjs'
import {origin,contracts,spareMass} from './contracts.mjs'
import {serviceError} from './services-panel.mjs'
import {SERVICE,roundTrip} from './services.mjs'
import {photosReady} from './surface.mjs'
import {soilReady} from './gravel.mjs'
import {PRELUDE,flightFrame} from './opening.mjs'
import {planner,showPlanQuality} from './planner.mjs'
import {mountWinter} from './winter-ui.mjs'
import {mountPark,parkSchedule,parkImportNotes} from './park-ui.mjs'
import {mountHeavy,heavyImportNotes,heavyDriving} from './heavy-ui.mjs'
import {mountGroundMap} from './mapping-ui.mjs'
import {surveyCamera,surveyRobot,surveyLabel} from './mapping-focus.mjs'
import {breakCar,mappingQuote} from './mapping.mjs'
import {faultFeed} from './mapping-feed.mjs'
import {alternative,stripReport} from './mapping-strip.mjs'
import {cabPacket} from './giant-ui.mjs'
import {CARRIER,fixed} from './heavy-spec.mjs'
import {parkApproach} from './park-parts.mjs'
import {beginTrial,recordInput} from './winter-trial.mjs'
import {siteLabel} from './winter-record.mjs'
import {workerSource} from './worker-source.mjs'
import {tierName as classLabel,itemName} from './manifest.mjs'
import {fittings,fittingSlots,roverCargo} from './supply.mjs'
import {roverModel} from './rover.mjs'
import {editRover,resizeRovers,flightDesigns} from './rover-ui.mjs'
import {stagePlan} from './impact.mjs'
import {inField} from './terrain.mjs'
import {surveyUI,bindAim} from './survey-ui.mjs'
import {simulate,motionBetween} from './sim-batch.mjs'
import {startSimulation,simulateHere} from './sim-bridge.mjs'
import {warpTicks,remainingTicks} from './ryugu-clock.mjs'
import {rule,unroll,lunarPanel,winterOutlook} from './power.mjs'
import {filmPower,MIRROR,insolation} from './physics.mjs'
import {mirrorBeam,sunFactor} from './solar.mjs'
import {parking,SAVE_VERSION,init,passable,rates,outlook,dock,cell,count,DT,specs,flights,freight,shippingQuote,quote,clamp,ground,route,future,nextKit,PLANT,grade,deckTilt,roverInWorkshop} from './sim.mjs'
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
import {loadMission,writeMission,storeMission,matchesSave,storageTight} from './save.mjs'
import {starts,trials,arrivals,startWorld,positionWorld} from './starts/index.mjs'
import {beginChallenge,challengeOf,live as unsettled} from './challenge.mjs'
import {challengeSlot} from './challenge-store.mjs'
import {checkDesk,keptTest} from './checks-ui.mjs'
import {challengeList,challengeSheet,goalCard,goalSheet,againSheet,challengeTune,resultSheet,pauseChallenge,freshWish,readWish,enter as enterRecord} from './challenge-ui.mjs'
import {vrCard,headsetPictures} from './vr-demo.mjs'
import {waitingRoom} from './trial-wait.mjs'
import {loadWalk,chooseWalk,walkOptions,modeName} from './vr-options.mjs'
import {excursionDesk} from './future-ui.mjs'
import {projectCard,projectDesk,projectLink} from './project-ui.mjs'
import {projectReady,projectPlans,projectTransfer} from './future-project.mjs'
import {trialDesk} from './trial-desk.mjs'
import {debugMode} from './debug-mode.mjs'
import {loadingScreen,made,painted} from './loading.mjs'
import {headsetEntry} from './headset-entry.mjs'
import {yieldToSign} from './xr-frames.mjs'
import {suitBreath,breathModes,breathHint,vlogOnly} from './breath.mjs'
import {clearAzimuth} from './clear-view.mjs'
const prefix='lrfs'+SAVE_VERSION+'.'
const read=(k,d)=>{try{for(let v=SAVE_VERSION;v>=29;v--){const data=localStorage.getItem('lrfs'+v+'.'+k);if(data!==null)return JSON.parse(data)??d}}catch{}return d}
// A save of a developed base takes over 100 ms to write as text. While the
// game runs, the simulation worker writes it. Every write made here is newer
// than a text still on its way from the worker, which is then dropped.
let saveSerial=0,saveDue=false,saveMs=0,savePacked=false,lowStorage=false
// While a system test runs, its mission is kept in the tab (checks-ui.mjs).
let checks=keptTest()
const savePlace=()=>checks?.slot||localStorage
function storeWorld(value){
 // A challenge never touches the slot of the mission.
 if(world?.challenge){runs.keep({id:world.challenge.id,v:SAVE_VERSION,text:value});return}
 const key=prefix+'world',place=savePlace()
 // A failed setItem leaves the previous slot in place. Never delete
 // it to make space, even when retrying a quota error in packed form.
 place.setItem(key,value)
 try{lowStorage=storageTight(place,key,value.length)}catch{}
}
function storageWarning(compact=false){
 if(trialRun||stored&&!lowStorage)return ''
 let warning
 if(compact)warning=stored?D('Storage low','保存容量が残りわずか'):D('Save failed','保存できません')
 else warning=stored?
  D('Browser storage is nearly full. Saving may fail if even the compressed data no longer fits.','ブラウザーの空き容量が少なくなりました。データを詰めても入り切らない場合は保存できません。'):
  D('Progress is unsaved. Existing saves are unchanged.','今回の進行は未保存です。保存済みの記録は変わりません。')
 return '<em class="warning" role="status">⚠ '+warning+'</em>'
}
const write=(k,d)=>{
 if(developer&&k==='world')return false
 try{
  if(k==='world'){
   saveSerial++;saveDue=false
   const start=performance.now()
   savePacked=writeMission(storeWorld,d)
   saveMs=performance.now()-start
  }
  else localStorage.setItem(prefix+k,JSON.stringify(d))
  return true
 }catch{return false}
}
loadWalk(read,write)
const logs=[],series=[],plan=[],historyStack=[]
let bindings={...defaults,...read('bindings',{})},slots=read('slots',defaultBar.slice())
let slotDesigns=read('slotDesigns',[]),catalogFilter='all',catalogQuery=''
let shotSettings={},testAgain=false
let ryDraft,ryTab,warpEnd
let metalTab=0,billTarget,notebook='',seedHidden=read('seedHidden',false)
// A trial from the title stays in memory. The saved mission is untouched
// until the player saves the trial on purpose.
let trialRun=false
let developer
// Challenges: the difficulty chosen last, the records, the run on file and
// whether its result has been shown.
let wish=readWish(read('challengeWish',null)),records=read('challengeRecords',{}),chosenChallenge='',briefed=true,judged=true,entry=null
const runs=challengeSlot(()=>{if(world?.challenge)stored=false})
function openDeveloper(){
 if(world||developer)return
 developer=debugMode({ja,D,stage,u,readSlot,enterXR:enterHeadset,stop:()=>{keys={};releaseWalk()},
  start(base){
   loaded={source:SAVE_VERSION,world:base}
   resume();trialRun=true
   // The developer launcher can bypass every normal title-screen action.
   sound.start()
   residentAction('helmet');u.az=VR_VIEW
   selectProfile(headsetPictures.smooth(),false)
  },
  exit(){
   home();developer=null
   applyGraphics(preferences(read('graphics',null)),false)
  }})
}
// The spacewalk trial: whether a headset is ready, and the picture it gets.
let vrDemo=null,vrWatch=0
async function lookForHeadset(){
 clearTimeout(vrWatch)
 if(!vrDemo||modal!=='vrDemo')return
 const demo=vrDemo,ready=!!await navigator.xr?.isSessionSupported?.('immersive-vr').catch(()=>false)
 if(demo!==vrDemo||modal!=='vrDemo')return
 if(demo.ready!==ready){demo.ready=ready;dialog('vrDemo')}
 vrWatch=setTimeout(lookForHeadset,2500)
}
function vrPicture(k){
 vrDemo.picture=k;write('vrPicture',k)
 selectProfile(headsetPictures[k](),false)
 if(u.helmet?.headset)queueGraphics()
}
// The first picture in the headset needs some forty programs. Linked by that
// picture itself they stop the page for a quarter of a minute, Chrome says that
// it does not respond, and the wearer sees nothing. Link them a few at a time,
// with a sign in the headset meanwhile. The clock of the base stands still.
let headsetSign=null
function enterHeadset(options={}){
 if(options.scene==='visit')return headset.open(options)
 if(headset.active)return Promise.resolve(false)
 function cleanup(){
  if(headsetSign){
   headsetSign.dispose();headsetSign=null
   preparingGraphics?.return();preparingGraphics=null
   if(u.helmet)u.helmet.headset=false
  }
  keys={};joy=[0,0];releaseWalk()
  const v=u.helmet
  if(v?.tracking){
   // start() subtracted the yaw of the headset. Keep the last heading
   // when the mouse takes over and when entering again.
   u.az+=v.yaw||0
   v.yaw=v.body=v.across=v.forward=0
   delete v.tracking;delete v.session;delete v.gait
  }
  then=performance.now()
  preparationMessage()
 }
 const resume=()=>{}
 return headset.open({title:D('Walk on the Moon','月面を歩く'),cleanup,
  back:resume,ended:resume,reset:resume,flat:resume,retry:()=>enterHeadset(),
  failed:()=>note(D('Check the headset connection and try again.','ヘッドセットの接続を確かめてもう一度お試しください。')),
  prepare:prepareSpacewalk,...options})
}
async function prepareSpacewalk(live){
 const suit=u.helmet
 if(suit&&!suit.headset){suit.headset=true;preparingGraphics??=prepareFrames()}
 if(!suit||!preparingGraphics)return
 // What is left of the flat view can wait.
 if(!u.graphics.rayTracing){preparingGraphics.return();preparingGraphics=prepareFrames()}
 const sign=headsetSign=waitingRoom(stage.iconRenderer,D('Spacewalk','月面を歩く'),D('Preparing the base','基地を準備しています'),
  D('The first time takes longer. Please keep the headset on.','初めての時は少し長くかかります。そのままお待ちください'),loading.words,()=>loading.part)
 try{
  // Share the visit's bounded hand-off to the stereoscopic waiting sign.
  // Keep fence polls cheap. Give each burst of new program links a chance
  // to reach the compositor before another burst goes on the same queue.
  const renderer=stage.iconRenderer
  while(live()&&preparingGraphics&&stage.xr&&u.helmet===suit){
   const began=performance.now(),count=renderer.info.programs.length
   if(preparingGraphics.next().done)preparingGraphics=null
   else if(renderer.info.programs.length!==count||performance.now()-began>=8)
    await yieldToSign(renderer)
   await new Promise(r=>setTimeout(r,0))
  }
 }catch(error){
  if(live()){preparingGraphics=null;suit.headset=false}
  throw error
 }finally{
  if(headsetSign===sign){headsetSign=null;sign.dispose()}
 }
}
function startVRDemo(){
 vrDemo={picture:read('vrPicture','smooth'),desktop:u.graphics,measure:pacer.measuring}
 if(!Object.hasOwn(headsetPictures,vrDemo.picture))vrDemo.picture='smooth'
 residentAction('helmet')
 u.az=VR_VIEW;u.helmet.guide={}
 vrPicture(vrDemo.picture)
 dialog('vrDemo')
 lookForHeadset()
}
async function vrDemoAction(k){
 if(!vrDemo||!u.helmet)return
 if(k==='more'){vrDemo.more=!vrDemo.more;return dialog('vrDemo')}
 if(k==='flat'){
  vrDemo.begun=true
  applyGraphics(vrDemo.desktop,false)
  if(vrDemo.measure&&u.graphics.preset==='auto')measureGraphics()
  if(preparingGraphics)waitFor=D('Outside in the spacesuit','宇宙服で外へ')
  return dialog('')
 }
 if(k!=='enter'){
  vrPicture(k);dialog('vrDemo')
  return
 }
 const demo=vrDemo
 function failed(error){
  console.warn('VR',error)
  if(demo!==vrDemo)return
  demo.error=D('VR could not start. Check that the headset shows the Link screen, then try again.','VR を始められませんでした。ヘッドセットに Link の画面が出ているか確かめて、もう一度押してください。')+' ('+String(error?.message||error).replace(/[<>&]/g,'')+')'
  dialog('vrDemo');lookForHeadset()
 }
 const reset=()=>{demo.inside=false;dialog('vrDemo');lookForHeadset()}
 if(!stage.startXR)return failed(Error('WebGL 2'))
 if(await enterHeadset({failed,reset,retry:()=>vrDemoAction('enter'),
  flat(){demo.inside=false;vrDemoAction('flat')}})&&demo===vrDemo){
  demo.begun=true;demo.error='';demo.inside=true
  dialog('')
 }
}
// Taking the headset off stops the clock and brings the card back.
function watchVRDemo(){
 if(!vrDemo?.inside||stage.xr)return
 vrDemo.inside=false
 if(!u.helmet)return
 dialog('vrDemo');lookForHeadset()
}
let textSize=read('textSize',100),capture='',category='production',assignment=false,unread=0
const key=cmd=>keyText(bindings[cmd])
function applySize(){
 document.documentElement.style.setProperty('--text',textSize/100)
 document.documentElement.classList.toggle('largeText',textSize>100)
}
applySize()
const stopOff=playbackOptions(read('stopOff',{}))
let landedAt=0
let edgePan=read('edgePan',false),liveWindows=read('liveWindows',true),workOpen=false,hoverFrame
let brief=read('brief',false)
// Most windows have two faces: whole jobs with one button each, or every
// control. The player's last choice is kept for each window. Test pages start
// with the controls that the older scripts expect.
const plainStart=!__QA__||location.search.includes('easy')?'easy':'detail'
// The game shows either the simple screens or the detailed ones. `faceNow` is
// a visit to the other kind, for one window and what is opened from it.
let menus=read('menus',plainStart),faceNow,shownPage='',deepLink=false,settingsTab='play',homePage=''
const windowPage=k=>w&&!inFlight()?pageOf(k,ryTab):''
const faceOf=page=>faceNow?.page===page?faceNow.face:menus
const crewTabs=['people','safety','inquiry','suits']
const manual=__QA__&&location.search.includes('manual')
const readSlot=()=>loadMission(key=>savePlace().getItem(key))
let loaded=manual?{}:readSlot()
let w=manual?fieldLaunch(init()):null,ja=read('ja',navigator.language.startsWith('ja')),winterTab='task'
const sound=mixer(read('mix',{music:.45,effects:.65,voice:.8}))
// The breath of a first-person wearer. Its choice is kept, its sound is not.
const breath=suitBreath(()=>{
 if(modal==='vrDemo')dialog('vrDemo')
 else if(breath.state.error&&u.helmet)note(D('The microphone cannot be used. Breathing is automatic.','マイクを使えません。自動の息にしました。'),4000)
})
function chooseBreath(k){
 if(!u.helmet)return
 if(k==='next')k=breathModes[(breathModes.indexOf(breath.state.mode)+1)%breathModes.length]
 if(vlogOnly&&!breathModes.includes(k))return
 write('breath',k);breath.set(k)
}
function breathe(dt){
 if(!u.helmet){breath.close();return}
 u.helmet.breath=breath.tick(dt,{eva:world.crew?.eva,volume:sound.levels.effects,
  active:!paused&&!held()&&(stage.xr||!document.hidden)})
 const bar=modal==='vrDemo'&&$('breathLevel')
 if(bar){bar.value=breath.state.level;const s=breathHint(D,breath.state);if($('breathHeard').textContent!==s)$('breathHeard').textContent=s}
}
let homePreview,planLanguage,pendingLaunch
let shortOpening=read('shortOpening',false),shortFlight=false,filmTime=0,atGoal=false,caption,exited=false
let preparingFlight=false
const voiceLanguage=()=>ja?'ja':'en'
let radioFlight=flightRadio(voiceLanguage)
let control=radioDesk(sound,true,voiceLanguage,w?.operator)
// Whether Earth Control may speak first. The player can always call.
let guideMode=read('guideMode','lost')
if(!Object.hasOwn(guideModes,guideMode))guideMode='lost'
const lost=lostDetector(performance.now()),room=controlRoom(control,lost,w?.operator)
let activity=[]
const turnedDown=text=>{lost.refuse(performance.now());room.refused(text,performance.now())}
// An accepted order shows that the player knows the way. After the first
// round trip from the ground to the hopper, the opening cards are done.
function carriedOut(cmd,args){
 lost.order(performance.now());room.accepted()
 const unloading=cmd==='field'&&args[1]?.kind==='unload'||cmd==='operate'&&args[1]==='unload'
 if(unloading&&guideMode!=='all'&&u.first===true)u.first=u.mouseHelp=false
}
function guideContext(now=performance.now()){
 const machine=u.selected&&machineId(u.selected)
 return {i:u.rover,mode:guideMode,speed:paused||held()?1:speed,busy:underWay(w,activity),
  subject:modal||(atlas.open?'atlas':machine||(u.mode==='build'?'build':u.mode==='drive'?'rover'+u.rover:undefined)),
  free:!modal&&!paused&&!u.observe&&!u.clean&&!atlas.open&&!u.menuPoint&&!control.speaking&&document.hasFocus()&&now-landedAt>40000}
}
const widget=()=>({D,button,ico,key,shortOpening})
const initialView=()=>({manual,optics:{...defaultOptics,...read('optics',{})},fov:52,mode:'base',rover:0,sel:0,dir:0,h:1,k:'',shape:'frame',tie:false,metal:'',who:-1,snap:true,az:.4,alt:.48,dist:21,lite:read('lite',false)})
const u=initialView()
// Towards the crew's ship and the base, with Earth to the right.
const VR_VIEW=.35
const inFlight=()=>u.intro<9||atGoal
const seedMemory=()=>u.seedMemory??={seen:new Set()}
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
 atGoal=u.intro===9
 if(atGoal){
  if(world.autoBase?.enabled&&canAutoBase(world))beginSurface()
  else{clean(false);write('seenOpening',true)}
 }
}
// A time step may advance past a frame skipped by the display limiter.
// Only announce events verified on a frame actually sent to the display.
function flightSubmitted(){
 if(!u.flight||preparingFlight||modal)return
 const line=radioFlight(u.flight,filmTime,shortFlight)
 if(line===caption)return
 caption=line
 telemetry()
 if(line)control.present(line)
}
function beginSurface(){
 const landed=atGoal
 clean(false);atGoal=preparingFlight=false;caption=undefined
 sound.stop();breath.close()
 setFlight(PRELUDE,9)
 u.snap=true;then=performance.now()
 write('seenOpening',true)
 introduce('opening-06')
 introduce('ask-welcome')
 if(!w.autoBase?.enabled)introduce(w.equipment.sieve&&w.rovers.some(r=>roverModel(r.spec).width)?'guide-first':'guide-first-power')
 control.input(performance.now())
 room.reset(control,w.operator);lost.resume(landedAt=performance.now())
 save()
 u.first=!w.autoBase?.enabled
 u.mouseHelp=true
 dialog('')
 applyLandingSpeed(u,world,setClockSpeed)
 readout()
 // Landing skipped: nothing of the place itself has been drawn yet.
 if(!landed&&!manual&&!entering)loading.open(entering=D('The landing site','着陸地点'))
 queueGraphics()
}
if(manual)setFlight(0)
function resume(){
 if(!loaded.world)return
 resetConsole()
 $('home')?.remove()
 world=w=loaded.world
 w.fieldControl=w.free=true
 control=radioDesk(sound,true,voiceLanguage,w.operator)
 room.reset(control,w.operator);lost.resume(landedAt=performance.now())
 if(loaded.source<SAVE_VERSION){
  stored=write('world',w)
  if(stored)write('migrated'+(SAVE_VERSION-1),true)
 }else try{lowStorage=storageTight(savePlace())}catch{}
 setFlight(PRELUDE,9)
 stage.rays?.renew()
 // A developed yard has many visible material variants, even on High.
 // Submit them together before the first frame waits on any one link.
 queueGraphics()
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
 // The list of running jobs is kept on Earth, so it is never out of date.
 if(w&&w!==world)Object.defineProperty(w,'operator',{get:()=>world.operator})
}
refreshDisplay()
let speed=1,paused=false,modal='',saveTime=performance.now(),stored=true,keys={},joy=[0,0],message=0
const D=(a,b)=>ja?b:a, fmt=x=>Math.floor(x).toLocaleString('en-US'),kg=x=>fmt(x+1e-6)
const masonry=()=>masonryUI({D,button,duration})
const stationState=()=>({tab:'health',page:0,minutes:0})
let station=stationState()
const SPEEDS=[1,10,100,1000,10000],deg=57.29578
const name=k=>({
 film:D('Solar film','薄膜太陽電池'),mirror:D('Solar furnace mirror','太陽炉の集光鏡'),block:D('Heat block','蓄熱ブロック'),
 belt:D('Conveyor','搬送ベルト'),coil:D('Coil winder','コイル巻線機'),fab:D('Robot works','ロボット組立機'),
 pv:D('Lunar PV','月で作った太陽電池'),reflector:D('Lunar mirror','月で作った反射鏡'),insulation:D('Fibre blanket','繊維断熱材'),
 solar:D('Tracking array','追尾式太陽光パネル'),battery:D('Battery bank','蓄電池'),reactor:D('Fission unit','小型核分裂電源'),
 
 mill:D('Extra sieve','追加ふるい分け機'),
 '':D('Power cell','給電セル'),core:D('Precision cores','精密機器'),feed:D('Sinter feed','焼結材'),rover:D('Mining rover','採掘ローバー')
})[k]||(specs[k]?.lunar?metalName(k,ja):undefined)
const txt=k=>({
 occupied:D('Move the rover beside the cart first.','先に台車のそばのローバーをどかしてください。'),
 rebuild:D('Parts alone cannot fix this. Take the route up and lay it again.','部品の交換では直りません。撤去して敷き直してください。'),
 loaded:D('Empty the transfer bin and the line first.','積替え場と路線の中身を先に空にしてください。'),
 assigned:D('Release the rover or crane working here first.','配車とクレーンの接続を先に解除してください。'),
 running:D('Stop the route first.','先に運転を止めてください。'),
 dependent:D('Cancel the dependent plan first.','この部材に依存する予定を先に取り消してください。'),
 noBlade:D('This rover has no bucket.','バケットを搭載していません。'),
 noSoil:D('The tray is empty.','荷台が空です。'),
 noRescue:D('No recovery needed here.','この機体に救援は不要です。'),
 trayFull:D('Tray full. Unload first.','満載です。先に荷を降ろせます。'),
 pavedCut:D('Pavement or equipment covers the soil.','舗装や設備の上は掘れません。'),
 steepCut:D('Too steep for approach (over 20%).','進入には急すぎます（勾配20%超）。'),
 hardCut:D('No cutting progress. Check resistance, traction and obstacles.','掘り進めません。地面の硬さ・駆動力・障害物を確認してください。'),
 lowCut:D('The blade cannot reach this soil.','刃が砂に届きません。'),
 ryuguUpdate:D('Ryugu · new report','リュウグウからの報告'),
 stalePlan:D('Request a route from the current position.','現在地から経路を再計算してください。'),
 noFrame:D('Power camera 01 and check the local link.','カメラ 01 の給電と月面回線を確認してください。'),
 noFlow:D('This line needs a record of incoming soil.','この路線で砂を受け取った記録が必要です。'),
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
 starter:D('Requires a starter frame.','最初のフレームが必要です。'),
 furnace:D('Requires a sintering furnace.','焼結炉が必要です。'),
 parts:D('Requires workshop spares.','工場・採掘ローバー予備品が必要です。'),
 stored:D('Soil stored. No sieve installed.','砂を保管しました。ふるいは未設置です。'),
 cargo:D('Out of stock. Check supply flights from Earth.','在庫がありません。地球からの補給便を確認できます。'),
 soil:D('Ground interference','地面と干渉'),
 slide:D('Equipment may slide','設備が滑るおそれ'),
 rail:D('Rail exceeds wheel limit','車輪の通過限界を超えるレール'),
 height:D('Set 0.30–1.50 m in 0.01 m steps.','高さは 0.30〜1.50 m を 1 cm 刻みで指定します。'),
 broken:w.failure?.open?D('Arch joint opened. Recover the stones under More.','迫石の目地が開き、アーチが脱落。「運営」で回収できます。'):w.realism.structure?D('Structural failure. Recover fallen parts under More.','構造が破損。落下部材は「運営」から回収できます。'):D('Joint broke. Recover fallen parts under More.','継手が破損。落下部材は「運営」から回収できます。'),
 tie:D('No tie rods in stock. Import one from Earth.','タイロッドの在庫がありません。地球から取り寄せてください。'),
 yardModule:D('A separate frame takes frames, solar panels, batteries, heat blocks and insulation. Machines need the rails beside the base stores.','離れたフレームに載るのは、フレーム・太陽電池・蓄電池・蓄熱ブロック・断熱材です。機械は材料を運ぶ基地のレール上に置きます。'),
 yardGap:D('Leave 2 m between the base and a separate frame.','離れたフレームとの間は 2 m 空けてください。'),
 yardDown:D('A separate frame tipped over','離れたフレームが倒れました'),
 high:D('Too high for the arm on the rover.','ローバーに乗ったロボットのアームが届かない高さです。'),
 reach:D('The rover crew cannot set a part from below.','ローバーからは下側に部材を付けられません。'),
 heavy:D('Too heavy for the rover to carry with a builder on board.','結合ロボットを乗せたローバーには重すぎます。'),
 route:D('The rover cannot get beside this spot.','ローバーがこの場所の横まで行けません。'),
 rover:D('Free and charge the site rover.','工事担当の採掘ローバーの待機・充電が必要です。'),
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
 lock:D('Check the hardware and available supplies.','設備と在庫を確認してください。'),
 range:D('Outside the construction zone.','建設可能範囲の外です。'),
 busy:D('Wait for the current operation.','作業が終わるまでお待ちください。'),
 stock:D('Not enough sinter feed.','焼結材が足りません。'),
 load:w.realism.structure?D('Strength limit exceeded','強度限界を超過'):D('Joint overload','継手の定格超過'),
 tip:D('Tipping risk','転倒のおそれ'),
 cores:D('Order precision cores from Earth.','地球に精密機器を発注してください。'),
 space:D('An overhead frame blocks this slot.','頭上に空きがありません。'),
 fund:D('More credits required.','予算が足りません。'),
 empty:D('Choose at least one item.','積み荷を選んでください。'),
 mass:D('Cargo exceeds the mass limit.','積載質量を超えています。'),
 volume:D('Cargo exceeds the volume limit.','貨物室の容積を超えています。'),
 slots:D('No free position at this station.','この設備に空きがありません。'),
 invalid:D('Enter whole quantities of zero or more.','数量は0以上の整数で指定してください。'),
 pad:D('Keep the landing area clear.','着陸区域を空けてください。'),
 site:D('No clear, reachable landing site for this class.','この等級の着陸・回収に適した空き地がありません。'),
 dawn:D('Sunrise  •  Arrays tracking','日の出  /  太陽光パネル追尾開始'),
 dusk:D('Sunset at the base  •  Check mast exposure','基地で日没  /  マストの日照は電力画面で確認'),
 pickup:D('Tray loaded','荷台に積みました'),
 fullLoad:D('Tray full','荷台が満杯になりました'),moveDone:D('Destination reached','目的地に到着しました'),
 cutDone:D('Digging pass complete','掘削の行程が終わりました'),chargeDone:D('Fully charged','充電が完了しました'),
 cargoStored:D('Cargo delivered','補給品を搬入しました'),contractPaid:D('Contract fulfilled','契約を達成しました'),
 unload:D('Soil in the base hopper','基地のホッパーに搬入'),spill:D('Spilled soil remains on the ground','こぼれた砂は地面に残っています'),
 metalHeight:D('Use a 1 m grid for metal beams and posts.','月で作った梁・柱の高さは 1 m に合わせてください。'),
 metal:D('Make the required part in Production first.','生産画面で月で作った部材を用意してください。'),
 metalDone:D('Process complete','材料加工が完了しました'),
 nozzle:D('Replace the drawing nozzle.','延伸ノズルを交換してください。'),crucible:D('Replace the crucible.','るつぼを交換してください。'),
 impure:D('Check Fe and Ti in the slag.','スラグの鉄・チタン量を確認してください。'),
 steelSold:D('Steel delivered','鋼材の納品が完了しました'),
 refined:D('Sinter feed ready','焼結材の準備完了'),
 sintered:D('Sintering complete','焼結が完了しました'),
 extracted:D('Oxygen extraction complete','酸素の抽出が完了しました'),
 emptyPack:D('Rover battery depleted','採掘ローバーの電池切れ'),
 coldPack:D('Cold damage reduced battery capacity by half','低温で採掘ローバーの電池容量が半減しました'),
 spares:D('Import replacement parts.','交換部品が足りません。補給便で取り寄せてください。'),
 paved:D('Landing pad paved','着陸場の舗装が完了しました'),
 portReady:D('Paving tiles ready','舗装板が完成。着陸場から敷設を指示できます。'),
 hosted:D('Client landed','客の着陸機が到着しました'),
 connected:D('Umbilical connected','ケーブルを接続しました'),
 reactorOn:D('Reactor at full power','原子炉が全出力に達しました'),
 fuelled:D('Refuelling complete','推進剤の補給が完了しました'),
 departed:D('Client departing','客の着陸機が出発しました'),
 unplugged:D('Cable stowed','ケーブルを回収しました'),
 portDamage:D('Landing pad damaged','着陸場が損傷しました'),
 power:D('Battery depleted. Loads throttled.','蓄電切れで電力不足。稼働率を下げました。'),
 tilt:D('Deck tilt has increased','甲板の傾きが大きくなりました'),
 stalled:D('Rover stuck. Retry under More.','採掘ローバーが立ち往生。「運営」から再試行できます。'),
 joined:w.realism.structure?D('Wedge seated  •  Rail live','くさびを固定  /  通電開始'):D('Dovetail locked  •  Rail live','継手を固定  /  通電開始'),
 mapped:D('Area surveyed','範囲の測量が終わりました'),rejoined:D('Cars reconnected','車をつなぎ直しました'),
 installed:D('Module online','設備の稼働開始'),
 reclaim:D('Lock released  •  Parts recovered','楔を解除  /  部材を回収'),
 newbot:D('Mining rover online','採掘ローバーを生産'),
 netLanded:D('Receiving gear landed. Its robot is setting up the net','受け取り設備が着陸しました。ロボットが網を広げます'),
 netReady:D('Receiving net is up','受け取りの網が張れました'),
 driverReady:D('Mass driver section ready','マスドライバーの区間が完成'),
 testHome:D('Test done. The cargo came back on the cart','試射が終わり、荷物は台車に載ったまま戻りました'),
 bucketHome:D('Launched. The empty cart is back','射出を終え、空の台車が戻りました'),
 driverCaught:D('Shipment received','射出貨物を捕集'),
 arrival:D('Cargo lander touched down','地球からの補給便が着陸'),
 
 missing:D('Pick a frame.','セルを選択してください。')
})[k]||podMessage(k,D)||(lines[k]?D(...lines[k]):incidentLabel(k,D)||k)
const ui=()=>({D,button,ico,name,stone:masonry(),ja,duration,elapsed,credits,txt,key,profile:profileName(),reading:equipmentReading,liveWindows,cargoList,cargoTask,onSupplyRun,workNotice,ryuguError,pauseAtEvent:!stopOff.ryuguTime})
// True while an open window stops the clock. Direct piloting and the flight
// always wait, because the player's hands are on the window.
const held=()=>!!modal&&!(liveWindows&&w&&keepsTime(modal)&&!world.teleop.active&&!u.helmet&&!inFlight())
function note(str,ms=2550){if(held())return;$('toast').hidden=false;$('toast').textContent=str;message=performance.now()+ms}
let cache={}
// Live readings change while the pointer is held down. Retain the
// controls and the scroll position even when the measured values move.
function updateInspector(s){
 const element=$('inspect')
 if(cache.inspect===s||element.matches(':active'))return
 const template=document.createElement('template')
 template.innerHTML=s
 const next=template.content
 const same=element.querySelector('h2')?.textContent===next.querySelector('h2')?.textContent
 const position=same?element.scrollTop:0
 const current=[...element.children],nodes=[...next.children]
 if(same){
  restoreSections(next,expanded(element))
  const unnamed='details:not([data-section])'
  if(element.querySelector(unnamed+'[open]')&&next.querySelector(unnamed))next.querySelector(unnamed).open=true
 }
 if(current.length!==nodes.length)element.replaceChildren(next)
 else nodes.forEach((child,i)=>{if(!child.isEqualNode(current[i]))current[i].replaceWith(child)})
 element.scrollTop=position
 cache.inspect=s
}
function html(k,s){
 if(['markers','action','eta','earthReadout','buildSummary'].includes(k)&&$(k).matches(':active'))return
 if(cache[k]!==s){let o=$(k),pos=o.firstElementChild?.scrollTop||0;o.innerHTML=s;cache[k]=s;if(pos&&o.firstElementChild)o.firstElementChild.scrollTop=pos}
}
H.innerHTML='<div id="game" hidden><div class="shade"></div><div id="markers"></div><aside id="inspect" class="panel" hidden></aside><div id="quick" class="panel" hidden></div><div id="finder" class="panel" hidden></div><header>'+brand+'<div class="panel" id="stats"></div><div class="panel" id="tools"></div></header><section id="timeline"><div class="panel" id="clock"><div id="elapsed"></div><div id="rates" class="buttons"></div></div><div id="eta"></div></section><div id="lesson" hidden></div><div id="objective" role="button" tabindex="0"></div><div id="mini" class="panel"></div><div id="rail"></div><div id="desk"></div><div id="trail"></div><div id="joy" hidden><i></i></div><footer><nav class="panel modes" id="tabs"></nav><div id="action" class="panel"></div></footer></div><div id="intro"></div><div id="toast" hidden></div><div id="modal" hidden></div>'
import {workDesk,workNotice} from './ryugu-desk.mjs'
$('eta').insertAdjacentHTML('beforebegin','<div id="workSummary" aria-live="polite"></div><aside id="workList" class="panel" hidden></aside>')
$('game').insertAdjacentHTML('beforeend','<aside id="ryWork" hidden></aside><aside id="ryTarget" hidden></aside>')
const fieldDesk=workDesk($('ryWork'),$('ryTarget'),{D,button,duration,note,ui,refresh:readout,easy:{
 on:()=>faceOf('ryugu')==='easy',
 tabs:()=>'<div class="ryTurn">'+turnTo(faceOf('ryugu'),ui())+'</div>',
 html:w=>easyDesk(w,'ryugu',ui(),easyView()),
 stamp:()=>faceOf('ryugu')+runsOf(world).map(r=>r.id+r.say?.[1]+!!r.need)
},send(orders){
 const issue=command(w,'ryugu',['plan',{orders}])
 if(issue){note(ryuguError(issue,ui()));return false}
 save()
 note(D('Plan transmitted','計画を送りました'))
 return true
}})
$('game').insertAdjacentHTML('beforeend','<aside id="challengeGoal" hidden></aside><aside id="firstSteps" hidden></aside><aside id="orderQueue" class="panel" hidden></aside><div id="dragBox" hidden></div><div id="hoverHint" hidden></div><section id="fieldMenu" class="panel" hidden></section>')
let visibleObjects=[],arrival,lastProjection
let parkDesk,heavyDesk,groundDesk
const estimateTrip=tripReader(workerSource)
let tripOrder=0
const atlas=createAtlas($('mini'),{
 D,estimate:(p,show)=>estimateTrip(w,u.rover,p,D,show),
 onOpen:()=>{introduce('guide-map');if(room.step?.id==='explore')room.close()},tap:surfaceTap,box:selectBox,closeMenu,hoverHint,
 park:({x,y,span})=>dispatch('solarPark:map:'+x+':'+y+':'+span),
 selection:()=>({rovers:selectedRovers(u),object:u.selected})
})
const introduce=id=>{if(guideMode==='all'||!lessons.has(id))control.introduce(id)}
const savedGraphics=read('graphics',null),pacer=framePacer()
H.insertAdjacentHTML('beforeend',`<div id="pilots" hidden>
 <div id="pilHud">
  <header><div id="pilStatus" class="pilStatus"></div><div id="pilModes" class="panel"></div><div id="pilTools" class="panel"></div></header>
  <div class="pilInfo"><div id="pilLink"></div><div id="pilOptions" class="flex"></div></div>
  <div id="pilStop"></div><div id="pilData"></div>
 </div>
 <div id="pilButtons" class="panel"></div>
</div><div id="earthReadout" hidden></div>`)
H.insertAdjacentHTML('beforeend','<output id="frameStats" hidden></output><output id="graphicsAlert" hidden></output><aside id="transmission" role="status" hidden></aside><aside id="call" aria-live="polite" hidden></aside>')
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
const loading=loadingScreen((a,b)=>D(a,b))
const headset=headsetEntry(D,loading,options=>stage.startXR(options),()=>!!u.graphics?.rayTracing)
const tourDesk=excursionDesk(widget(),stage,H,dialog,home,()=>u.graphics,loading,enterHeadset)
// The same scene on foot. Only one of the two is ever open.
const visitDesk=trialDesk(widget(),stage,H,dialog,home,()=>u.graphics,{breath,volume:()=>sound.levels.effects,footstep:()=>sound.footstep(),loading,enterHeadset})
// The Earth test yard draws and drives itself. The base rests meanwhile.
let yard=null
let supplyPlan='standard'
const canPlan=()=>world&&!inFlight()&&!stage.xr&&!world.challenge&&!world.teleop.active&&!u.helmet&&stage.excursion
const constructionDesk=projectDesk(widget(),stage,H,loading,{
 save:()=>trialRun||save(false,true),
 back(error,automatic){
  invalidateBatch()
  then=performance.now()
  if(automatic&&!world.project){
   send(world,'autoBase',[false])
   save(false,true)
  }
  if(error&&error!=='storage')console.error(error)
  dialog('')
  readout()
  if(manual)drawFrame(0)
  else queueGraphics(D('Returning to your base','基地に戻っています'))
  if(error==='storage'||automatic&&!stored)projectStorageWarning()
  else if(error)note(D('Construction view unavailable. Your mission is still open.','建設画面を開けませんでした。本編に戻ります。'),6000)
  else if(automatic&&!world.project)note(D('Cancelled. Stock kept. Resume automatic work in the menu.','取り消しました。在庫はそのままです。メニューから自動進行を再開できます。'),6500)
  else if(world.project)note(D('Resume from Menu → Long-term construction.','メニュー → 長期建設計画 から再開できます。'),6000)
 }
})
function projectStorageWarning(){
 note(D('Unable to save. Check browser storage before restarting automatic work.','保存できません。ブラウザの空き容量を確認してから自動進行を再開してください。'),8000)
}
function showProject(id,handoff){
 preparingGraphics?.return();preparingGraphics=null
 $('modal').hidden=$('game').hidden=$('call').hidden=$('transmission').hidden=$('toast').hidden=true
 sound.update('',null,false,true)
 return constructionDesk.open(world,u.graphics,id,handoff)
}
// Check on a rendered frame between batches. Never supersede a command,
// a save in flight, a camera controlled by the player or a paused mission.
function canHandoff(){
 return world?.autoBase?.enabled&&world.autoBase.reason==='ready'&&!world.project&&
  canPlan()&&!developer&&!manual&&!trialRun&&!modal&&!paused&&!document.hidden&&!preparingGraphics&&
  !entering&&!headset.active&&!headset.prompt&&!warpEnd&&!atlas.open&&!assignment&&!workOpen&&
  u.mode==='base'&&!u.walk&&!u.observe&&!u.selected&&!u.follow&&!u.inspectFocus&&!u.clean&&
  !u.menuPoint&&!u.town&&!u.lineDraft&&!u.gradePick&&!canvas.matches(':active')&&
  !simulation.busy&&projectTransfer(world,w)
}
function handoffProject(){
 const kg=canHandoff()
 if(!kg||covered()||simulation.saving)return false
 invalidateBatch()
 if(!save(false,true)){
  send(world,'autoBase',[false])
  projectStorageWarning()
  return false
 }
 showProject('standard',{kg,report:w,allowed:()=>canHandoff()===kg})
 return true
}
const openDesk=()=>yard||(tourDesk.active?tourDesk:visitDesk.active?visitDesk:constructionDesk.active?constructionDesk:null)
const productImages=installIcons(H,stage.iconRenderer,stage.iconHeap),hideProduct=catalogInput(H)
function graphicsReason(){
 return stage.fallback?D('WebGL 2 or HDR unavailable · 2D map','WebGL 2 または HDR が使えないため地図表示'):
  slow==='photoreal'?D('Slow rendering · reduce render scale or turn off individual effects','描画が遅くなっています。描画解像度か個別の効果を調整できます'):
  slow?D('Very slow rendering · minimum quality','描画が非常に遅いため最低画質を選択'):''
}
const usesPhoto=g=>g&&photoOptions.some(key=>g[key])
let preparingGraphics,homeSamples=0,homeBudget=0
// The wait that covers the display: the name of the place that is entered.
let entering='',waitFor=''
const picturing=()=>u.graphics.cinematic?D('Preparing the cinematic view','シネマティックの表示を準備しています'):usesPhoto(u.graphics)?D('Preparing the photoreal view','写実の表示を準備しています'):D('Preparing the base view','基地の表示を準備しています')
function preparationMessage(title=waitFor){
 waitFor=preparingGraphics?title:''
 const label=$('gPreparing')
 if(label){label.hidden=!preparingGraphics;label.textContent=preparingGraphics?picturing():''}
 if(entering||openDesk()||manual||headset.active?.waiting||headset.active?.closing)return
 // The graphics window tells it in its own place.
 if(!preparingGraphics||label||stage.xr||modal==='vrDemo'&&vrDemo&&!vrDemo.begun)loading.close()
 else if(!w||modal==='vrDemo')loading.open('',{corner:true})
 else if(title)loading.open(title,{over:true})
 // Another quality can still be chosen, which ends this one.
 else loading.open(picturing(),{over:true,back:()=>dialog('graphics'),way:D('Graphics settings','画質の設定を開く')})
}
// Into another place, behind the screen that says so. fn blocks the page for
// a moment, so the screen has to reach the display first.
async function enter(title,fn,look){
 if(manual)return fn()
 if(entering)return
 entering=title;loading.open(title,look)
 await painted()
 try{await fn()}
 catch(e){entering='';loading.close();throw e}
 if(!w)arrived()
}
function arrived(){
 if(!entering||preparingGraphics||preparingFlight)return
 entering='';loading.close()
 then=performance.now()
}
// Nothing happens at the base while nobody can see it.
const covered=()=>loading.shown&&!$('home')
function queueGraphics(title=''){
 // A new request replaces the old poller. Only the animation loop can
 // commit a frame, so a cancelled request can never restore its preset.
 if(manual||!w&&!$('home')||stage.fallback||stage.xr)return
 preparingGraphics?.return()
 preparingGraphics=prepareFrames()
 preparationMessage(title)
}
function* prepareFrames(){
 made('read')
 // Even without KHR, give the status a full paint before a blocking draw.
 yield
 if(w)yield* drawFrame(0,true)
 else yield* stage.prepareGraphics(homePreview??=init(),homeView())
}
// What costs new programs or models. The rest changes at once.
const looks=({stats,scale,cap,adaptive,...g})=>JSON.stringify(g)
function applyGraphics(g,persist=true){
 pacer.reset()
 if(stage.fallback)g={...preset('low'),stats:g.stats}
 const anew=preparingGraphics||usesPhoto(g)||usesPhoto(u.graphics)||u.graphics&&looks(g)!==looks(u.graphics)
 u.graphics=g;u.renderScale=g.scale;u.lite=g.shadow===0
 if(anew)queueGraphics()
 for(const select of H.querySelectorAll('[data-start-picture]'))select.value=g.preset
 if($('homeQuality'))$('homeQuality').textContent=pictureName(g.preset,D)
 if($('planGraphics'))showPlanQuality($('planGraphics'),g.preset,D)
 if(!w&&$('home')&&!preparingGraphics)homeSamples=1
 productImages?.quality(g)
 $('frameStats').hidden=!g.stats
 $('graphicsAlert').textContent=graphicsReason()
 $('graphicsAlert').hidden=!graphicsReason()
 if(persist&&!stage.fallback)write('graphics',g)
}
function selectProfile(g,persist){
 applyGraphics(chooseProfile(u.graphics,g),persist)
}
applyGraphics(preferences(savedGraphics),false)
// A saved profile starts with the previous lighting. Prepare the switch in
// the background once the trees of the loaded base are built.
if(!manual&&stage.rays)stage.rays.onready=()=>{if(!preparingGraphics)queueGraphics()}
// Warm the actual surface view after the opening and texture uploads.
// A missing worker must not leave Auto visibly stuck in a test forever.
let firstSurface
function measureGraphics(){firstSurface=undefined;pacer.start(16)}
function canMeasure(now){
 if(!pacer.measuring)return true
 if(inFlight()||preparingFlight)return false
 firstSurface??=now
 return soilReady&&!stage.surfacePending||now-firstSurface>4000
}
if(!stage.fallback&&!manual&&(!savedGraphics||savedGraphics.preset==='auto'&&savedGraphics.measure))measureGraphics()
const display={
 choose(level,ms,frames,warmup){
  if(__QA__)performance.mark('surface graphics measured',{detail:{firstSurface,warmup,frames,ms,level}})
  slow=ms>100
  selectProfile(preset(level,true))
  if(modal==='graphics')dialog(modal)
 },
 report(ms,typical=ms){
  const g=u.graphics
  if(g.level==='photoreal'){
   const warn=typical>Math.max(25,1250/(g.cap||60))
   if(warn!==!!slow){
    slow=warn&&'photoreal'
    $('graphicsAlert').textContent=graphicsReason()
    $('graphicsAlert').hidden=!warn
   }
  }
  if(g.adaptive)u.renderScale=reduceScale(u.renderScale,ms,g.cap)
  if(g.stats)$('frameStats').textContent=(1000/ms).toFixed(1)+' fps · '+ms.toFixed(1)+' ms · '+u.renderScale+'%'
 }
}
document.addEventListener('fullscreenchange',()=>{if(modal==='graphics')dialog(modal)})
function mode(m,reset=false,focus=true){
 closeMenu()
 delete u.group
 delete u.hover
 if(m==='drive'&&!w.rovers.length||m==='build'&&!everyCell(w).length){
  note(m==='drive'?D('No rover. Order one from Earth.','採掘ローバーがありません。「地球」から発注できます。'):txt('starter'))
  return
 }
 if(u.observe&&(m==='build'||m==='drive')){
  note(D('Leave the camera with Home to use field controls.','Home で基地の視点に戻ると現場を操作できます。'));return
 }
 if(u.observe){
  delete u.ryugu
  if(u.heavyCab){
   const {id}=u.heavyCab
   delete u.heavyCab
   const err=command(w,'heavy',[{work:'stop',id}])
   if(err)note(txt(err))
   else save()
  }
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
 delete u.selected;delete u.lineDraft;delete u.linePreview;delete u.heavyFocus;delete u.surveyFocus;assignment=false
 delete u.town;delete u.buildPreview
 delete u.detached;delete u.buildDetails
 delete u.supply;delete u.service;delete u.truck;delete u.impact;delete u.port;delete u.rack;delete u.outpost
 u.mode=m
 if(m==='drive'&&focus){
  u.follow=true;delete u.pan;delete u.inspectFocus
  Object.assign(u,{dist:9,alt:.7,snap:true})
 }else if(m==='build')introduce('lesson-14')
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
 if(!u.observe||u.heavyCab)mode('base')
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
 const k=u.k
 if(k&&open.some(c=>!['space','taken'].includes(quote(b,c.id,0,1,k).err))){
  u.sel=open.find(c=>!['space','taken'].includes(quote(b,c.id,0,1,k).err)).id;return
 }
 if(k)return note(D('No suitable slot here.','取り付けられる場所がありません。'))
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
 const r=w.rovers[u.rover]
 if(u.outpost){
  const {x,y,kind}=u.outpost
  const here=Math.round(groundTemperature(w.sun,x,y,w))
  if(kind==='driver')return [6,D('Mass driver','マスドライバー'),(w.driver?.length||0)+' m　'+here+' K']
  if(kind==='receiver'){
   const n=receivers(w.driver).find(n=>n.x===x&&n.y===y)
   return [6,D('Receiving site','受け取り場所'),D('From the mass driver ','マスドライバーから ')+Math.round(n?.range||0)+' m<br>'+(n?receiverState(w,n,ui()):'')]
  }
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
  return [6,title,D('Ice on board ','積載中の氷 ')+(r.ice||0).toFixed(2)+' kg　'+D('Heat and light ','保温・照明 ')+Math.round(r.aux||0)+' W<br>'+D('Unload at the hopper.','ホッパーに氷を降ろせます。')]
 }
 if(w.jobs[0]?.stuck&&w.jobs[0].phase==='lock')return [0,D('Tenon jammed','ほぞの挿入停止'),txt('jam')+D(' Recall the arm in Build.','「建設」で結合ロボットを戻せます。')]
 if(w.jobs[0]?.stuck)return [0,D('Carriage stopped','台車停止'),w.jobs[0].phase==='out'?D('The wheels cannot cross this rail joint. Recall the carriage in Build.','車輪がこのレール継ぎ目を越えられません。「建設」で台車を引き返せます。'):D('The wheels cannot cross this joint on return. Check the rail and footing loads.','復路の継ぎ目を越えられません。レールと足板の荷重を確認してください。')]
 const waiting=w.rovers.findIndex(v=>v.waitDock)
 if(waiting>=0)return [6,name('rover')+' '+two(waiting+1)+' · '+D('Hopper occupied','ホッパーの空き待ち'),
  D('A parked vehicle blocks the hopper. The loaded mining rover waits by the lander.','停車中の機体がホッパーの前をふさいでいます。荷を積んだ採掘ローバーは着陸船のそばで待っています。')]
 const run=w.teaching?.run
 if(run)return [6,name('rover')+' '+two(run.i+1)+' · '+D('Repeating ','くり返し中 ')+run.pc+'/'+w.teaching.tape.length,
  D('Repetitions completed ','完了した回数 ')+run.laps+D('. Open Record or repeat in Details to end this leg or stop repeating.',' 回。「詳細」の「お手本を記録・くり返す」で、今の走行を終えたり、くり返しを止めたりできます。')]
 if(r&&onSupplyRun(r))return [6,name('rover')+' '+two(u.rover+1)+' · '+cargoTask(r),
  r.service==='reactor'?D('01 is moving the imported reactor and cable. Track the work under Fission. Start the unit after connection.',
   '01が輸入炉と高圧線を輸送中。原子炉で進み具合を確認し、接続後に起動を指示します。'):
   D('Check the fleet for the current trip and destination.','機体一覧で作業と行き先を確認できます。')]
 if(w.radio?.queue.length)return [6,D('Command pending','指示の送信待ち'),D('Check the base radio and allow time for reception.','基地通信で回線を確認。受信まで時間を進めます。')]
 return [6,D('Field guide','月面の案内'),!r?D('No rover on the surface.','採掘ローバーがありません。'):D('Machines, terrain and resources','機械・地形・資源'),!!r]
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
 // Older QA scenarios can replace the live object without going through restorePower.
 const rows=world.completions??=[]
 if(!$('workSummary').matches(':active'))html('workSummary',workSummary(w,rows,ui()))
 const list=$('workList')
 list.hidden=!workOpen
 if(workOpen&&!list.matches(':active')){
  const y=list.scrollTop
  html('workList',workList(w,rows,ui()))
  list.scrollTop=y
 }
 const labels={melt:D('Melt','融解'),travel:D('Route','走行'),grade:D('Grade','整地'),print:D('Sinter','焼結'),place:D('Install','設置'),return:D('Return','帰還'),sieve:D('Sieve','ふるい'),
  metal:D('Materials','材料加工'),assembly:D('Assembly','組立'),extractor:D('Oxygen','酸素抽出'),chargeRover:D('Charge','充電'),unload:D('Unload','荷下ろし'),flight:D('Flight','補給便'),dig:D('Dig','掘削'),loading:D('Loading','積込'),fit:D('Fit','据付')}
 html('elapsed','<span class="cap">'+(paused||held()?D('PAUSED','一時停止'):D('ELAPSED','経過時間'))+'</span><b>'+elapsed(world.t)+'</b>')
 html('rates',button('pause',ico(paused?'play':'pause'),paused?'sel':'',false,D('Play / Pause','再生・一時停止')+' ('+key('pause')+')')+
  SPEEDS.map(v=>button('speed:'+v,fmt(v)+'×',attr(v,speed),false,D('Speed ','倍率 ')+fmt(v)+'×')).join(''))
 let s=storageWarning(true)+(limited&&!paused?'<em>'+D('Limited to ','計算上限 ')+Number(limited.toFixed(1))+'×</em>':'')
 s+=autoControl(w,widget(),'hud')
 if(speed===1000000&&warpEnd){
  const m=w.ryuguReport?.mission,eta=warpEnd
  s+=button('ryugu',D('Ryugu · ','リュウグウ　')+phaseName(m,D)+'　'+
   (world.t<eta?remaining(eta-world.t):D('Space to pause','空白キーで停止')))
 }else if(paused&&w.ryuguReport&&!u.observe)
  s+=button('ryugu',D('Ryugu · ','リュウグウ　')+phaseName(w.ryuguReport.mission,D)+' ›')
 else if(speed===1000000&&world.trial)s+='<em>'+D('Recording · ','実走記録中・')+remaining(Math.max(0,world.trial.end/30-world.t))+'</em>'
 if(u.observe?.startsWith('ryugu')){
  // Lunar work continues. Keep local ETAs clear of the remote inspector.
  // Reports, completions and hazards remain in Notices.
  html('eta',s)
  return
 }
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
   const unit=who==null?'':kind==='place'||kind==='return'||kind==='print'?builderLabel(who):two(who+1)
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
 const load=q.critical?.open?D('Open arch joint','迫石の目地が開く'):(w.realism.structure?D('Peak ','最大負荷率 '):D('Joint load ','接合部の負荷率 '))+Math.round(q.load*100)+'%'
 return '<div class="spread"><b>'+D('Forecast','設置予測')+'</b><span>'+D('Tilt ','傾き ')+(q.tilt*1000).toFixed(2)+' mrad</span></div>'+
  '<table id="feet"><thead><tr><th>mm</th>'+labels.map(s=>'<th>'+s+'</th>').join('')+'</tr></thead><tbody>'+
  row(D('Soil','地表'),'ground')+row(D('Gap','地面との隙間'),'gap')+'</tbody></table>'+
  '<div class="spread"><span>'+D('Corners touching soil ','地面に触れる角 ')+f.feet+'/4　'+load+'</span>'+button('grade:frame',D('Grade','整地'),'',!w.rovers.length||onSupplyRun(w.rovers[0]))+'</div>'
}
function equipmentReading(c,preview=false){
 if(!c||w.tip)return ''
 const y=yardOf(w,c.id),own=y?yardView(w,y):w
 const light=preview?{...own,cells:own.cells.map(b=>b.id===c.id?c:b)}:own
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
 const cap='<div class="spread"><span>'+D('Attach to frame ','つなぐ先のフレーム ')+c.id+'</span>'+
  (stone?button('jumpStress',D('Strength','強さの予測')):'')+button('advise',D('Find space','空きを探す'))+'</div>'
 const anchor=c.metal||stone&&c.id?(c.metal?metalName(c.metal,ja):stone.name(c.shape))+(c.tie?' + '+(c.fiberTie?metalName('brace',ja):D('tie','タイロッド')):'')+'<br>':''
 const info='<div class="extra"><small class="mono">'+anchor+'X '+c.x+' m　Y '+c.y+' m　Z '+c.z.toFixed(2)+' m</small>'+(c.k&&u.k!==c.k?'<h3>'+name(c.k)+'</h3>':'')+'</div>'
 const pick='<div class="row">'+button(stone?'shapes':'cell',stone?D('Choose shape','形を選ぶ'):D('Frame','フレーム'),u.k?'':'sel')+button('fission',D('Reactor','原子炉'))+'</div>'
 const tools='<div class="flex wrap constructionTools">'+
  button('chain',(u.chain?'✓ ':'')+D('Extend from new part','付けた先から延ばす'),u.chain?'sel':'')+button('register',D('Bind to a number','番号に登録'),assignment?'sel':'')+
  button('cancelBuild',D('Exit build','建設を終了'))+'</div>'
 const faces=D(['East','West','North','South','Up','Down'],['東','西','北','南','上','下'])
 const fits=q.yard==null?fitHeight(future(w),u):u.h
 const settings=u.k?'<h3>'+name(u.k)+'</h3>':(stone?stone.controls(w,u):'')+
  (u.metal?button('shape:frame',metalName(u.metal,ja)+' 10 kg × '+w.metal.stock[u.metal]+'　×','sel'):'')+
  (w.metal.stock.brace||u.tie==='fiber'?button('fiberTie',metalName('brace',ja)+' × '+w.metal.stock.brace,u.tie==='fiber'?'sel':''):'')+
  (w.metal.stock.tie||u.tie==='local'?button('localTie',D('Lunar tie rods','月で作ったタイロッド')+' × '+w.metal.stock.tie,u.tie==='local'?'sel':''):'')+
  '<div class="pad">'+menu(tags.map((v,i)=>[i,faces[i]+'<br>'+v]),u.dir,'d:')+'</div><div class="spread height">'+
  '<label for="frameHeight">'+D('Height','高さ')+' (m)</label>'+button('adjust:-1','−1 cm','',!!u.metal)+
  '<input id="frameHeight" type="number" required min="0.30" max="1.50" step="0.01" inputmode="decimal">'+button('adjust:1','+1 cm','',!!u.metal)+'</div>'+
  (fits<u.h?button('h:'+fits,D('Height that clears the ground ','地面に当たらない高さ ')+fits.toFixed(2)+' m'):'')
 const builders=button('who:-1',D('Auto','自動'),attr(-1,u.who))+builderChoices(w).map(i=>
  button('who:'+i,builderLabel(i),attr(i,u.who),i>=w.equipment.builder||w.lost.includes(i))).join('')
 const bottom='<div class="spread wrap"><small>'+D('Builder','結合ロボット')+'</small><div class="buttons wrap">'+builders+'</div></div><div class="hint" id="actual"></div>'+
  button('assignBuilder',D('Review and assign','担当を確認して指示'))+
  '<div class="row">'+button('prev',D('Previous','前の枠'))+button('remove',D('Detach','取り外す'),'',!c.id&&!c.k||!!j||!!w.tip)+button('next',D('Next','次の枠'))+'</div>'
 html('desk','<section class="panel"><div id="buildSummary"></div>'+button('buildDetails',u.buildDetails?D('Hide details','詳細を閉じる'):D('Details','詳細'),'buildToggle')+
  '<div id="buildOptions" '+(u.buildDetails?'':'hidden')+'>'+cap+info+pick+tools+settings+bottom+'<div id="prediction" class="hint"></div></div></section>')
 const input=$('frameHeight')
 if(input)input.disabled=!!u.metal
 if(input&&input.dataset.value!==String(u.h)){
  if(input!==document.activeElement)input.value=u.h.toFixed(2)
  input.dataset.value=u.h
 }
 const invalid=input&&!input.validity.valid
 const apart=q.yard!=null,issue=apart?'':builderIssue(w,q.who)
 q.issue=invalid?'height':u.detached?'detached':q.err||(issue==='blocked'?'worker':issue)
 $('buildOptions').querySelector('[data-key=assignBuilder]').disabled=!!q.issue||apart
 const stages=[],power=q.waitRail?'':buildPower(w,q,D,q.who,stages)
 const label=u.k?name(u.k):u.metal?metalName(u.metal,ja):masonry().name(u.shape)
 const assignmentHere=q.issue==='taken'&&w.jobs.find(t=>!t.retreat&&!t.salvage&&t.id===c.id&&t.k===q.k&&(t.k||t.dir===q.dir))
 const problem=assignmentHere?.fixed?D('Installed. Another part cannot go here.','取り付け完了。ここには重ねて置けません。'):
  assignmentHere?D('Already assigned to builder ','結合ロボット ')+builderLabel(assignmentHere.who)+D('.',' が担当しています。'):q.issue&&problemText(w,q,q.issue,ui())
 const warning=q.warnings?.map(k=>k==='load'&&q.critical?.open?D('Arch needs support on both sides','アーチの両側に支えが必要です'):txt(k)).join(' · ')
 const broken=breaks(q)&&(q.warnings.includes('tip')?D('The base would tip over here.','ここに置くと、基地が倒れます。'):
  D('Parts would break and fall here.','ここに置くと、つなぎ目が折れて崩れます。'))
 const blocked=stages.some(s=>s.blocked)
 const powerState=blocked?D('Check supply or faults','給電・故障を確認'):stages.some(s=>s.limited)?D('Limited power','電力不足'):
  stages.some(s=>s.discharge)?D('Uses battery','蓄電池も使用'):D('Enough power','電力に余裕あり')
 const rated=stages.map(s=>s.id==='furnace'?D('Kiln ','焼結 ')+PLANT.print+' kW':D('Fit ','設置 ')+s.kw+' kW').join(' · ')
 const estimate=q.waitRail?D('No arrival estimate','到着見込みなし'):eta.place==null||invalid?D('Choose a location','位置を選んでください'):duration(attachmentSeconds(eta))
 const row=(title,value,cls='')=>'<div class="'+cls+'"><small>'+title+'</small><b>'+value+'</b></div>'
 const rail=railText(q,D)
 const summary=row(D('Build','置く物'),icon(slotToken(u),label,u.k||u.metal?undefined:{h:u.h,structure:w.realism.structure,tie:u.tie})+label+(rail&&q.rail==='connected'?' · '+rail:''))+
  row(D('Have / need','在庫 / 必要'),materialText(materials(w,u,ui())))+
  row(D('At full power','所要時間の目安'),estimate)+
  row(D('Power','電力'),q.waitRail?D('No dispatch','未手配'):rated?rated+' · '+powerState:D('Select a valid site','置ける場所を選ぶと表示'),blocked?'short':'')+
  '<div class="verdict '+(assignmentHere?'':problem||broken?'short':warning||blocked||q.rail==='gap'||q.rail==='side'?'caution':'enough')+'">'+
   (rail&&q.rail!=='connected'?'⚠ '+rail+' ':'')+(problem||
   (broken?'⚠ '+broken:warning?D('Can place · ','設置可 ・ ')+warning:blocked?D('Can queue. Work may stall.','予約できます。給電まで作業は止まります。'):
    q.waitRail?D('Record a plan','予定のみ登録できます'):D('Click to place','クリックで設置できます')) )+'</div>'
 const summaryEl=$('buildSummary')
 if(summaryEl.last!==summary&&!summaryEl.matches(':active')){summaryEl.innerHTML=summary;summaryEl.last=summary}
 let status=q.err==='detached'?problem:q.err?txt(q.err):q.k==='film'?D('Extends 3 m north. Track stays open.','北へ3 m展開。レールは通行可。'):apart?D('The site rover carries it out. A builder sets it by arm from the rover.','工事担当のローバーが運び、その上の結合ロボットがアームで取り付けます。'):q.k?D('This module closes the track.','設置後は通行不可。'):''
 if(j?.stuck&&j.id===c.id)status=txt(j.phase==='lock'?'jam':'rail')
 else if(q.err==='taken'&&j&&j.id===c.id&&!j.fixed)status=w.jobs.length<w.equipment.builder-w.lost.length?
  D('Reserved. Stage the other builder on a different face.','ここは作業中です。別の面を選ぶと次の焼結を予約できます。'):txt('busy')
 else if(q.err==='taken'&&u.k&&!w.cells.some(v=>v.id&&!v.k&&route(w,v.id)))status=D('No empty rail. Add a frame first.','空きがありません。先にフレームを増やせます。')
 const warnings=q.warnings?.length?'<div class="warning">⚠ '+q.warnings.map(k=>k==='load'&&q.critical?.open?D('Support both ends of the arch.','アーチの両側に支えが必要です。'):txt(k)).join(' · ')+'</div>':''
 const timing=eta.place==null?'':'<div class="estimate">'+D('Rated times','定格での目安')+'<br>'+(eta.print?D('Sinter ','焼結 ')+duration(eta.print)+'　':'')+D('Install ','設置 ')+duration(eta.place)+(q.k==='fab'?'<br>'+D('Assembly ','採掘ローバー組立 ')+duration(eta.assembly):'')+'</div>'
 const reading=equipmentReading(c)||(!q.err&&q.k?equipmentReading(q.dest,true):'')
 if(reading&&q.k===c.k&&q.err==='taken')status=''
 const opening=j&&unroll(j)&&j.id===c.id&&j.phase==='lock'&&!j.fixed
 if(opening)status=j.reclaim?D('Folding before pickup','収納・回収中'):j.k==='reflector'?D('Deploying mirror','鏡の展開中'):D('Hold until the end bar locks.','先端の固定後に発電を開始します。')
 const orderTie=q.err==='tie'?button('tieOrder',D('Supply flight','補給便へ')):''
 const bill='<div class="requirements">'+D('Materials','必要な材料')+' · '+materialText(materials(w,u,ui()),false)+'</div>'
 const prediction=invalid?'<span class="red">'+txt('height')+'</span>':
  bill+power+(reading?'<div class="estimate">'+reading+'</div>':'')+timing+forecast(q)+warnings+'<span class="'+(q.err&&!opening?'red':'aqua')+'">'+status+'</span>'+orderTie+
  (stone?stone.forecast(q,j):'')
 const home=yardOf(w,c.id),frame=home?yardView(w,home):w
 const actual=(stone?stone.actual(frame):D('Peak bending moment','接合部の最大曲げ')+'　<span class="'+(frame.stress>.7?'red':'aqua')+'">'+Math.round(frame.stress*PLANT.joint)+' N·m ('+Math.round(100*frame.stress)+'%)</span><br>')+D('Deck tilt','作業台の傾き')+' '+(deckTilt(frame)*1000).toFixed(2)+' mrad'+(j?.contacts?'　'+D('Live ','通電 ')+j.contacts+'/2':'')
 for(const [id,s] of [['prediction',prediction],['actual',actual]]){
  const el=$(id)
  if(el.last!==s){el.innerHTML=s;el.last=s}
 }
 return q.issue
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
  html('intro',briefing(widget(),w.equipment.sieve&&w.rovers.some(r=>roverModel(r.spec).width),autoControl(w,widget(),'landing'),w.autoBase?.enabled))
  return
 }
 const {phase,time,altitude,speed,body,rate,groundSpeed,q}=u.flight
 const field=(label,id)=>'<div><div class="cap">'+label+'</div><b id="'+id+'"></b></div>'
 html('intro',brand+'<div class="buttons">'+button('clean',ico('sky'),'',false,D('Hide HUD','表示を消す')+' · '+key('clean'))+button('graphics',D('Graphics','画質'),'filmQuality')+button('menu','⚙','',false,D('Pause menu','一時停止メニュー'))+button('skip',D('Skip','スキップ')+ico('go'))+'</div>'+
  chartHTML+'<div class="film"><div id="subtitles" role="status"></div><div class="spread"><div><div class="cap">LR–01　/　<span id="primary"></span></div><h1 id="phase"></h1></div>'+
  '<div id="telemetry">'+field(D('ELAPSED','経過時間')+' <em id="warp"></em>','met')+
  field(D('ALTITUDE','高度'),'altitude')+field('<span id="speedFrame"></span>','velocity')+'</div></div><div class="meter"><div id="flight"></div></div></div>')
 const sub=preparingFlight?D('Preparing the launch camera…','発射場の映像を準備しています…'):caption?D(...lines[caption]):''
 if($('subtitles').textContent!==sub)$('subtitles').textContent=sub
 $('speedFrame').textContent=groundSpeed?D('REL. SPEED','対地速度'):D('INERTIAL','慣性速度')
 $('primary').textContent=tierName(w.plan.tier)+'　/　'+(body==='earth'?D('EARTH','地球'):D('MOON','月'))
 $('phase').textContent=D(...phases[phase])+(phase==='maxq'?'  ·  '+(q/1000).toFixed(1)+' kPa':'')
 const t=Math.abs(Math.floor(time))
 $('met').textContent=(time<0?'T−':'T+')+hms(t)
 drawFlightChart($('flightChart'),u.flight,w.plan,$('met').textContent,D)
 $('warp').textContent=Number(rate.toFixed(1)).toLocaleString('en-US')+'×'
 $('altitude').textContent=altitude<1000?altitude.toFixed(1)+' m':altitude<1e6?(altitude/1000).toFixed(1)+' km':fmt(Math.round(altitude/1000))+' km'
 $('velocity').textContent=(speed<100?speed.toFixed(1):fmt(Math.round(speed)))+' m/s'
 $('flight').style.width=(filmTime*100/filmLength(shortFlight)).toFixed(2)+'%'
}
const holdRadio=k=>u.groundTrial||!!k&&k!=='power'&&k!=='teachMenu'&&held()
// Earth Control's own corner. It stays out of the way while the player pilots,
// looks at the sky or has the whole screen.
function callPanel(bus){
 const now=performance.now(),ctx={...guideContext(now),bus}
 $('call').hidden=!!u.observe||!!u.clean||!!modal&&(held()||!$('game').classList.contains('tabsLive'))
 $('call').classList.toggle('open',room.open)
 $('call').classList.toggle('over',!!modal)
 room.update(w,ctx,now)
 if(!$('call').hidden&&!$('call').matches(':active'))html('call',(room.open?'':easyChip(w,ui()))+room.html(w,ctx,{...ui(),handOver,
  // The answer may name a tab of the detailed screens.
  away:step=>!!step.ring?.startsWith('#tabs')&&!document.querySelector(step.ring)}))
}
// The job that does what the answer describes.
// The jobs a selected machine belongs to. Looking them up takes a moment on a
// large base, so once a second is enough.
let rowCache={}
function easyRow(id){
 const now=performance.now(),runs=runsOf(world).map(r=>r.id).join()
 if(rowCache.id!==id||rowCache.runs!==runs||rowCache.ja!==ja||now-rowCache.at>1000)rowCache={id,runs,ja,at:now,html:easyFor(w,id,ui())}
 return rowCache.html
}
const jobOf={power:'power',drain:'power',film:'film',towardFilm:'power',reactor:'reactor',reactorStart:'reactor',roverBroken:'mend',roverOff:'mend',roverStuck:'mend',
 roverEmpty:'mend',failed:'mend',roverLow:'charge',dig:'soil',unload:'soil',sieveOn:'soil',frame:'frames',kit:'rover',assemble:'rover',roverSpares:'rover',towardRover:'rover',fetch:'haul'}
const handOver=step=>{
 const id=jobOf[step.toward]||jobOf[step.id]
 return id&&!runsOf(w).some(r=>r.id===id)&&id
}
// Show a machine on the ground, or put a ring around the control.
function showAdvice({spot,ring}){
 if(!spot&&ring?.startsWith('#tabs')&&!document.querySelector(ring))return dispatch('ask:open')
 if(!spot){
  if(modal)dialog('')
  readout()
  return pointAt(ring)
 }
 const p=visibleObjects.find(a=>a.id===spot)
 if(!p)return
 dispatch('where:'+spot)
 if(u.pin)delete u.pin.help // the answer is already on the screen
 readout()
}
// Open the page an answer is about, and find the control on it.
function openAdvice({open,point,pick}){
 // Advice about one control needs the side that has it.
 if((point||pick)&&pageOf(open))openFace(open,'detail')
 else dispatch(open)
 readout()
 const slot=pick?slots.indexOf(pick):-1
 const find=pick?slot<0?'[data-key="catalog"]':'#quick [data-key="slot:'+slot+'"]':point
 const control=find&&document.querySelector(find)
 if(!control)return
 for(let fold=control.closest('details');fold;fold=fold.parentElement.closest('details'))fold.open=true
 control.scrollIntoView({block:'nearest'})
 pointAt(find)
}
function readout(){
 refreshDisplay()
 if(developer)return
 document.documentElement.lang=ja?'ja':'en'
 if(!w)return
 followWindow()
 const active=world.teleop.active&&u.intro>=9
 const call=!inFlight()&&control.update(null,performance.now())
 $('transmission').hidden=!call.active||holdRadio(modal)
 if(active||inFlight())$('call').hidden=true
 if(call.active){
  const line=D(...call.text)+(ja&&call.active==='guide-rover'?' 〔地面を左クリック → ここへ移動〕':'')
  html('transmission','<strong>'+D('Earth Control','地球管制')+'</strong> '+line)
  if(!atlas.open&&!$('transmission').hidden&&call.active.startsWith('lowBattery:')&&$('toast').textContent===line)$('toast').hidden=true
 }
 $('pilots').hidden=!active
 $('earthReadout').hidden=active||w===world||!world.downlink||inFlight()||u.observe?.startsWith('ryugu')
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
 if(!cell(w,u.sel))u.sel=w.cells[0]?.id??everyCell(w)[0]?.id??0
 const score=origin(w)
 if(!w.rovers[u.rover])u.rover=0
 let r=w.rovers[u.rover],build=u.mode==='build',drive=u.mode==='drive',c=cell(w,u.sel),b=future(w),j=w.jobs[0]
 let q=u.preview=quote(b,u.sel,u.dir,u.h,u.k,u.shape,u.tie,u.k?'':u.metal,build)
 if(build){
  // A crew of its own sets the parts of a separate frame.
  if(q.yard==null)q.who=chooseBuilder(w,u.who)
  if(u.detached)q={...q,err:'detached',k:u.k,dest:u.detached===true?null:{...u.detached,shape:u.shape,metal:u.metal},path:null,foundation:null,warnings:[]}
  q.rail=railPreview(b,q)
  u.preview=q
 }
 let [ix,title,hint,idle]=tip()
 const rx=w.radio?.report||surfaceReadouts(w)
 const live=rates(w)
 samplePower(series,w)
 $('game').classList.toggle('building',build)
 $('game').classList.toggle('driving',drive)
 const preview=r&&dumpPreview(w,r)
 acknowledge()
 visibleObjects=instruments(w,D,live)
 watchSeed(w,seedMemory())
 if(w.rovers.length)visibleObjects.push(dockInstrument(D))
 $('challengeGoal').hidden=!w.challenge||!!u.first||!$('lesson').hidden||!!u.selected||build||!!u.observe
 if(!$('challengeGoal').hidden)html('challengeGoal',goalCard(w,ui()))
 $('firstSteps').hidden=!(u.first||u.mouseHelp)||!!u.observe||!!u.selected||build||!!u.pin
 if(!$('firstSteps').hidden)html('firstSteps',firstSteps(w,u,{...ui(),beginner:menus==='easy'}))
 const queued=queuePanel(w,u,ui())
 $('orderQueue').hidden=!queued||!!u.observe||!!u.selected
 if(queued)html('orderQueue',queued)
 const help=u.pin?.help
 $('lesson').hidden=!help||!!u.observe||!!u.selected||build
 if(help)html('lesson','<strong>'+(u.pin?.name||D('Field guide','案内'))+'</strong><p>'+help+'</p>'+
   button(u.pin?.cmd||'guide',D('Open','開く'))+button('unpin',D('Close','閉じる')))
 const landings=w.ryuguLog?.landings
 const bin='<b>'+D('Soil ','砂 ')+kg(w.raw)+' kg　'+D('Sinter feed ','焼結材 ')+kg(rx.feed)+' kg</b>'
 const stores=D('Base stores','基地の倉庫')
 html('stats',(landings?.length?button('pods','<small>'+stores+D(' · Sealed pods ',' · 密閉容器 ')+
  landings.reduce((n,p)=>n+(p.stored!=null?p.podCount:0),0)+' ›</small>'+bin,'binRead'):
  '<div class="binRead"><small>'+stores+'</small>'+bin+'</div>')+
  button('power','<span><small>'+D('Base power','基地の電力')+'　'+D('Stored ','蓄電 ')+w.store.toFixed(1)+' kWh</small><b>'+D('Load ','消費 ')+(live.draw*live.grid).toFixed(1)+' kW　'+D('Generation ','発電 ')+live.gen.toFixed(1)+' kW</b></span>','gridRead')+
  '<div class="fundRead"><small>'+D('Funds','資金')+'</small><b>'+fmt(w.credits)+' Cr</b></div>')
 $('game').classList.toggle('observing',!!u.observe)
 $('stats').hidden=!!u.observe?.startsWith('ryugu')
 $('finder').hidden=!u.observe
 if(u.observe?.startsWith('ryugu'))fieldDesk.update(w)
 else fieldDesk.hide()
 if(u.observe){
  const names={rover:D('Mining rover ','採掘ローバー ')+two(w.camera+1),mast:D('Spectral camera','分光カメラ'),ice:D('Cold trap','永久影'),rim:D('Ridge','尾根')}
  names.walk=D('Interior tour · WASD','内部見学 · WASD')
  const az=((-u.az*deg%360)+360)%360
  if(u.observe==='eva'){
   const v=u.helmet
   html('finder',evaButtons(w,ui(),true)+groupHelmet(v))
  }else if(u.observe==='heavy'){
   const t=w.heavy?.find(t=>t.id===u.heavyCab.id)
   // The distance changes while a button is held. Keep its click target.
   if(!$('finder').matches(':active'))html('finder',t?heavyDriving(w,t,u.heavyCab,ui()):button('resetCam',D('Back to base','基地へ')))
  }else if(u.observe.startsWith('ryugu')){
   const m=w.ryuguReport?.mission,panelHidden=$('ryWork').hidden
   html('finder',button('resetCam',D('Moon','月面に戻る'))+viewLinks(ui())+
    (panelHidden&&m?.phase==='surface'?button('rySelect',D('Robot 01','機体 01')):'')+
    button('ryugu',D('Expedition','遠征計画'))+'<span>'+D('Ryugu · measured shape (~11 m) · smaller rocks and pebbles assumed','リュウグウ · 実測の形状モデル（約11 m）· 細かな岩と小石は仮定')+
     (panelHidden?'　'+D('Last report · ','最後の報告 · ')+phaseName(m,D):'')+'</span>')
  }else html('finder','<span class="mono">'+names[u.observe]+'　'+(u.offline?D('No signal','信号なし'):'AZ '+az.toFixed(1)+'°　EL '+(-u.alt*deg).toFixed(1)+'°')+'</span>'+
   (u.walk?button('xr','VR'):'')+button('clean',D('Hide HUD','表示を消す')+' · '+key('clean'))+button('resetCam',D('Back to base','基地へ')))
 }
 const tool=(cmd,icon,title)=>button(cmd,ico(icon)+'<small>'+title+'</small>','',false,title+(bindings[cmd]?' · '+key(cmd):''))
 html('tools',tool('search','search',D('Search','検索'))+
  button('notices',ico('notice')+'<small>'+D('Notices','知らせ')+'</small>'+(unread?'<i>'+unread+'</i>':''),'',false,D('Notices','知らせ')+' · '+key('notices'))+
  tool('guide','goal',D('Field guide','案内'))+button('menu',ico('menu')+'<small>'+D('Menu','メニュー')+'</small>','gear',false,D('Pause menu','一時停止メニュー')+' · Esc'))
 const eta=estimates(w,build?q:null)
 u.plans=planStatus(w,eta,ui())
 timeline(eta.active)
 activity=eta.active
 callPanel(live)
 arrival=eta.active.find(a=>a.kind==='travel'&&a.who===u.rover)
 $('objective').hidden=!!w.challenge||!$('firstSteps').hidden||!$('lesson').hidden||!!u.selected||build||!!u.observe||!!idle
 $('objective').dataset.key='guide'
 $('objective').ariaLabel=D('Field guide','月面の案内')
 html('objective','<div class="cap"><em>'+title+'</em>　'+key('guide')+' ↗</div>'+
   (drive?'':'<p>'+hint+'</p>'))
 $('rail').hidden=true
 const nav=(id,icon,label,off=false)=>button(id,ico(icon)+'<span>'+label+'</span>',id===(modal||'m:'+u.mode)?'sel':'',off,label+(bindings[id]?' · '+key(id):''))
 html('tabs',nav('m:base','base',D('Base','基地'))+nav('m:drive','drive',D('Drive','運転'),!r)+
  nav('m:build','build',D('Build','建設'),!c)+
  // Simple screens all start from one list of jobs. The detailed side has a
  // tab for each field and the list of every screen.
  (menus==='easy'?nav('easy','bot',D('Leave it to us','おまかせ')):
   nav('production','lab',D('Flow','生産'))+nav('fleet','bot',D('Fleet','機体'))+nav('earth','earth',D('Earth','地球'))+nav('ops','menu',D('More','運営')))+modeSwitch(menus,widget()))
 $('desk').hidden=!build
 const quick=build||u.town&&u.town.kind!=='rooms'
 $('quick').hidden=!quick
 if(quick)html('quick',toolbar(w,u,slots,assignment,ui(),slotDesigns))
 const routeForm=u.lineDraft&&(u.lineDraft.kind==='driver'?driverEditor:lineEditor)(w,u.lineDraft,ui())
 if(routeForm)u.linePreview=routeForm.preview
 const draft=u.town&&townEditor(w,u.town,ui())
 if(draft)u.buildPreview=draft.preview
 const current=u.selected&&visibleObjects.find(a=>a.id===machineId(u.selected))
 const detail=draft?.html||routeForm?.html||(current?instrumentPanel(w,current,ui(),live,preview,menus==='easy'?easyRow(current.id):''):u.selected&&inspector(w,u.selected,ui()))
 $('inspect').hidden=!detail
 $('game').classList.toggle('inspecting',!!detail)
 if(detail)updateInspector(detail+(drive?queued:''))
 else if(u.selected)deselect()
 const siding=sidingStatus(j,D)
 const work=j?builderLabel(j.who)+'　'+(w.tip?D('Offline','作業停止'):siding&&!j.stuck?siding:j.retreat?D('Withdrawing','引き戻し中'):j.reclaim?D('Dismantling','撤去中'):j.phase==='lock'&&j.fit?masonry().lock(j):j.stuck?D('Rail stop','台車停止'):j.salvage?D('Recovery','部材回収'):j.p<1?D('Sintering','焼結中'):j.phase==='back'?D('Returning','帰還中'):j.phase==='grip'?D('Picking up','部材をつかむ'):j.phase==='out'?D('Transport','運搬中')+' '+Math.abs(j.v).toFixed(2)+' m/s':unroll(j)&&j.q>=PLANT.place&&!j.fixed?D('Deploying','展開中'):D('Fastening','取り付け中')):''
 const prog=siding?clamp(j.phase==='fetch'?1-j.s/(j.len||1):j.s/(j.len||1)):
  j?j.p<1?j.p*.5:j.phase==='back'?.8+.2*(1-j.s/(j.len||1)):j.phase==='lock'?.8+.2*clamp(j.q/(PLANT.place+unroll(j)+(j.fit?.units||j.undo||0))):.5+.3*j.s/(j.len||1):w.progress||undefined
 let action=''
 if(u.lineDraft){
  action=meter(D('ROUTE','敷設経路'),u.lineDraft.kind==='driver'?D('Mass driver','マスドライバー'):D('Click to add a waypoint','地面をクリックで経由点を追加'))+
   button('routeUndo','↶','',!u.lineDraft.points.length)+button('routeLay',D('Lay route','敷設'),'hot',!u.linePreview?.length||!!u.linePreview?.err)
 }else if(u.service&&w.maintenance?.active){
  action=meter(D('SERVICE','保守作業'),jobLabel(w.maintenance.active,D),w.maintenance.active.progress)+button('station:health',D('Schedule','保守の予定'),'main')
 }else if(u.truck!=null&&w.health?.['rover'+u.truck]?.failed){
  action=button('asset:rover'+u.truck,D('Stopped · schedule service','故障停止・保守の予定へ'),'hot')
 }else if(u.outpost){
  const kind=u.outpost.kind
  action=button('m:base',ico('home')+D('Base','基地へ'))+button(kind==='ice'?'polar':kind==='supply'?'earth':kind==='receiver'?'driver':kind,kind==='ice'?D('Ice','採氷'):kind==='fission'?D('Reactor','原子炉'):kind==='driver'||kind==='receiver'?D('Launch','射出'):D('Supply','補給便'),'hot')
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
  action=j?meter(D('Builder','結合ロボット'),work,prog):''
  if(u.plans.length)action+=button('plans',D('Plans ','予定一覧 ')+u.plans.length)
  action+=button('catalog',D('All parts','建設一覧')+' '+key('catalog'))
  if(!u.k)action+=button('rotate',D('Rotate','回転')+' '+key('rotate'))
  if(j?.stuck&&!w.tip)action+=j.phase==='out'||j.phase==='lock'?button('retreat',D('Recall carriage','台車を戻す'),'hot'):button('rail',D('Rail stop','台車停止'),'',true)
  else action+=button('place',D('Place','この位置に設置')+' '+key('place'),'hot',!!invalid)
 }else if(w.tip){
  action=button('settings',D('Factory offline · Settings','作業停止・設定'),'main')
 }else if(!r){
  action=button('earth',ico('go')+D('Earth desk','地球との窓口'),'hot')
 }else if(w.health?.['rover'+u.rover]?.failed){
  action=button('station:health',roverName(u.rover)+D(' stopped · service',' 故障停止・保守へ'),'hot')
 }else if(r.damage>=1){
  action=button('fleet',roverName(u.rover)+D(' wrecked · arrange a repair',' 衝突で走行不能・修理を手配'),'hot')
 }else if(drive&&!onSupplyRun(r)){
  const pending=u.sent?.[u.rover]||[...(w.uplink||[]),...(w.radio?.queue||[])].some(c=>c.rover===u.rover&&['target','operate','tool','stop'].includes(c.cmd))
  action=cockpit(w,u.rover,eta.active,ui(),pending)
 }else if(r.unloading){
  action=meter(roverName(u.rover),D('Unloading','荷下ろし中'))
 }else if(onSupplyRun(r)&&steerStalled(r)){
  action=button('retryOne:'+u.rover,D('Retry delivery','運搬を再始動'),'hot')+button('notices',D('Notices','知らせ'))
  if(!drive)action+=button('helm',D('Drive rover','ローバーを運転')+' '+two(u.rover+1),'main')
 }else if(onSupplyRun(r)){
  action=meter(roverName(u.rover),cargoTask(r))+button('ops',D('More','運営'),'main')
  if(!drive&&c)action+=button('m:build',D('Build','建設へ'),'hot')
 }else{
  const load=D('Load ','積載 ')+r.load.toFixed(1)+' kg'
  action=meter(j?D('Builder','結合ロボット'):w.progress?D('ASSEMBLY','生産'):roverName(u.rover),j?work:w.progress?Math.floor(100*w.progress)+'%':load,prog)
  action=button('helm',D('Drive rover','ローバーを運転')+' '+two(u.rover+1),'main')
 }
 html('action',action)
 html('trail',assignment?D('Choose a numbered slot','登録する番号を選択'):build?
  D('Point beside a frame · Click to place · Esc to exit','フレームのそばにマウスを動かす　クリックで設置　Esc で終了'):
  drive?['up','left','down','right'].map(key).join('')+D(' · Drive　Left · Move menu　Right · Dig / unload　',' で運転　左で移動メニュー　右で掘る・降ろす　')+key('atlas')+D(' · Map',' 地図'):'')
 $('trail').hidden=!!u.selected||(!drive&&!build)||!!u.gradePick
 $('joy').hidden=!u.heavyCab&&(!drive||!!w.tip||onSupplyRun(r)&&!steerStalled(r))
 $('mini').hidden=!!(u.gradePick||u.observe||w.tip||build||u.town||u.lineDraft)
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
 }
 const tag=([x,y,show],s,id,col='')=>{
  if(!show||x<42||x>innerWidth-42||y<87||y>innerHeight-68)return
  list+='<div data-key="'+id+'" class="mark '+col+'" style="left:'+x.toFixed(1)+'px;top:'+y.toFixed(1)+'px"><span>'+s+'</span></div>'
 }
 if(!u.observe&&!u.gradePick&&u.inspectFocus&&w.crew?.enabled){
  const ship=w.crew.flight||w.crew.ship
  if(ship&&w.t>=(ship.arrival??ship.arrived))tag(cam.ground(ship.x,ship.y,3.08),D('Crew flight ','有人便 ')+two(ship.id)+'　'+(ship.plan?.count??w.crew.people.length)+D(' people',' 人'),'people','dock')
 }
 if(!u.observe&&!u.gradePick)for(const [i,event] of control.warnings){
  const v=w.rovers[i]
  if(v&&(v.sliding||performance.now()<event.until))tag(cam.ground(v.x,v.y,2.15),slideLabel(event,D,true),'jump:rover:'+i,'slideDanger')
 }
 if(!u.observe&&!u.gradePick&&w.health){
  for(const [i,v] of w.rovers.entries()){
   const h=w.health['rover'+i]
   if(h?.failed)tag(cam.ground(v.x,v.y,1.48),two(i+1)+'　'+(h.stripped?D('Stripped','部品取り済み'):D('Failure','故障停止')),'asset:rover'+i,'fault')
  }
 }
 if(!$('mini').hidden)atlas.draw(w,u.rover,u.sent?.[u.rover]?.dest?{...u.sent[u.rover].dest,name:D('Sent destination','送信した行き先')}:u.pin||null,visibleObjects)
 if(!u.observe&&u.mode!=='build'&&!u.gradePick&&!w.tip&&u.supply==null&&u.truck==null&&!u.impact&&!u.port&&!u.rack&&!u.outpost)
  list+=groundMarks(cam,w,u,visibleObjects,ui(),arrival)
 if(!u.observe&&u.mode!=='build')list+=surfaceMarks(cam,w,u,visibleObjects,ui())
 if(!u.observe&&u.plans?.length)list+=planMarks(u.plans,cam)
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
 const preview={...w,rovers:w.rovers.map(r=>({...r}))}
 const valid=!grade(preview,u.rover,area)
 const estimate=valid&&estimates(preview).active.find(a=>a.kind==='grade'&&a.who===u.rover)
 $('gradeStatus').textContent=D('Ground at centre ','中央の地表高 ')+ground(area.x,area.y,w).toFixed(3)+' m'+
  (estimate?D(' · Est. ',' ・ 目安 ')+duration(estimate.seconds):'')
}
function ryuguSetting(){
 return button('stop:ryuguTime',(stopOff.ryuguTime?'○ ':'✓ ')+
  D('Ryugu · Pause at the selected time','リュウグウ　選んだ時刻に一時停止する'),stopOff.ryuguTime?'':'sel')
}
function stopSettings(){
 const options={
  incident:D('Wear, environment & losses','故障・環境・補給失敗'),maintenance:D('Service reports','保守の結果'),
  link:D('Links, commands & Earth results','通信・指示の失敗・地球の計算結果'),
  ryugu:D('Expedition reports','遠征の報告'),contract:D('Contract fulfilled','契約の達成'),
  rover:D('Rover arrival, dig, full tray, charge or delivery','ローバー到着・掘削終了・満杯・充電・補給品搬入'),
  crew:D('Crew flights & EVA','有人便と船外活動'),safety:D('Crew warnings & reports','住民への警告と調査報告'),
  impact:D('Stage impact','上段の衝突'),
  process:D('Process, construction & unloading','生産・建設・荷役の完了'),arrival:D('Cargo or visitor arrival, receiving net','補給便・客機の到着・受け取りの網の設置'),power:D('Low power','電力不足'),
  dusk:D('Sunset','日没'),dawn:D('Sunrise','日の出'),tilt:D('Tilt or sliding equipment','傾きの進行・設備の滑落'),
  broken:w.realism.structure?D('Structural failure','部材・継手の破損'):D('Joint break','継手の破断'),down:D('Base tipping','転倒の開始'),
  blocked:D('Blocked rover, empty pack or pad damage','立ち往生・電池切れ・着陸場の損傷'),
  rail:w.realism.structure?D('Builder stuck','結合ロボットの停止'):D('Carriage stuck','台車の停止')
 }
 return '<p>'+D('Speed buttons keep running through all events unless you select one below. Warnings stay visible at high speed.',
  '倍率ボタンで早送りすると、選んだ出来事だけで通常速に戻ります。警告は早送り中も表示します。')+'</p>'+
  '<h3>'+D('Return to 1× on these events','この出来事で早送りを止める（1× に戻す）')+'</h3><div class="grid" id="stops">'+
  Object.entries(options).map(([key,label])=>button('stop:'+key,(stopOff[key]?'○ ':'✓ ')+label,stopOff[key]?'':'sel')).join('')+'</div><hr>'+
  '<h3>'+D('Advance to a selected time','時刻を指定した早送り')+'</h3>'+ryuguSetting()+
  '<p>'+D('Scheduled jumps and the one-year recording ignore event stops.','時刻指定と1年間の計測の早送りは、途中の出来事では止まりません。')+'</p>'
}
// Running the plant ahead to the next sunrise is by far the longest part of a
// power page. An open page that follows the base keeps its forecast for a while.
let night,following=false
function nightForecast(){
 const start=performance.now()
 if(!following||start>night.until){
  const f=outlook(w,true),end=performance.now()
  night={f,until:end+Math.max(5000,100*(end-start))}
 }
 return night.f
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
   const vehicle=l.kind==='rover'&&w.rovers[i]
   const state=!l.enabled?shifts.off:l.kind==='grid'?D('Net ','送電 ')+(r.feeders[l.id.slice(4)].net*1000).toFixed(1)+' W':
    l.kind==='pv'?D('Net ','送電 ')+(r.pv[+l.id.slice(4)].net*1000).toFixed(1)+' W':l.kw?(l.kw*l.fraction).toFixed(3)+' kW'+(l.fraction<1?' · '+Math.round(100*l.fraction)+'%':''):vehicle?packReadout(vehicle,r.lights.rovers[i],D):D('Idle','待機中')
   s+='<div>'+label(l)+'<small class="'+(l.fraction<1?'red':'aqua')+'">'+state+'</small></div>'+select('rank',rank,ranks)+select('when',shift,shifts)
   s+=circuitPreview(w,r,l,{D,label})
  }
  return s+'</div>'+parkSchedule(w,r,D)
 }
 const f=nightForecast()
 let s=powerPanel(w,r,series,{D,label,elapsed,guided:false},f)
 s+='<details class="powerAdvanced"><summary>'+D('Power management and details','電力の管理と詳細')+'</summary>'+
  '<div class="flex wrap polarLinks">'+button('schedule',shiftsTitle,'sel')+button('winter:forecast',D('Winter outlook','越冬の見通し'))+
  button('winter:plant',D('Storage & towers','貯蔵と塔'))+button('winter:map',D('Solar atlas','日照地図'))+
  button('winter:task',D('Annual projects','年間の取り組み'))+'</div>'+caution
 s+=gridOverview(w,r,ja)
 s+='<div class="powerLines">'+line(D('Solar film','薄膜太陽電池'),(r.film*1000).toFixed(1)+' W')+
  line(D('Mirror heat / electricity displaced','集光熱 / 焼結の節電'),r.received.toFixed(2)+' / '+r.direct.toFixed(2)+' kW')+
  line(D('Heat saved · store / blanket','保温負荷低減・蓄熱 / 断熱材'),r.saved.toFixed(2)+' / '+r.insulated.toFixed(2)+' W')+
  line(D('Power delivered','供給できた電力'),(r.draw*r.grid).toFixed(2)+' kW · '+Math.round(r.grid*100)+'%')+'</div>'
 if(w.equipment.glassworks||w.lunarOnly||w.cells.some(c=>specs[c.k]?.lunar)||w.park?.units.some(t=>t.ready&&t.cell==='moon')){
  // Apply the player's present priorities at this illumination, with the
  // battery depleted. A partial base supply also disables command reception.
  const baseOnly=w.radio?rates({...w,lunarOnly:true,store:0}).loads.find(l=>l.id==='base').fraction:1
  s+='<h3>'+D('Lunar generation','月で作った電源の発電量')+'</h3><div class="powerLines">'+
   line(D('Net / generated incl. surplus','母線出力 / 累積発電量（余剰含む）'),(1000*r.lunar).toFixed(1)+' W · '+energy(w.lunarKwh)+' kWh')+
   line(D('Balance without imports','地球製発電源を切り離したときの差引'),(r.lunar-r.draw).toFixed(3)+' kW')+
   line(D('Near ice pit / heat absorbed','近い仮定の穴の受光 / 吸収熱'),(1000*r.iceBeam).toFixed(2)+' / '+(1000*r.iceHeat).toFixed(2)+' W')+'</div>'+
   (baseOnly<1?'<p class="caution">'+D('With lunar power alone at this light and an empty battery, base services receive ',
    '今の日照で月で作った電源だけを使い、蓄電が切れると、基地基本負荷への給電は ')+Math.floor(baseOnly*100)+'%'+
    D('. The radio cannot receive a reconnection command until full base power returns.',
    ' です。全量給電に戻るまで再接続の指示も受信できません。')+'</p>':'')+
   powerChange(r,{...w,lunarOnly:!w.lunarOnly},D,D('After switching','切替後'))+
   '<div class="flex wrap">'+button('lunarOnly:'+(w.lunarOnly?'off':'on'),w.lunarOnly?D('Reconnect other sources','他の発電源を再接続'):D('Use only lunar generation','月で作ったセル以外を切り離す'))+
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
 return s+'<div class="row">'+button('fission',D('Fission','原子炉'))+button('catalog',D('Equipment','設備')+' ＋')+button('kit:film',icon('kit:film',name('film'))+D('Solar film · ','薄膜太陽電池　残り ')+w.cargo.film,'hot',!w.cargo.film||!w.cells.length||!w.equipment.builder||!w.equipment.rails)+'</div></details>'
}
const tierName=k=>classLabel(k,ja)
const credits=x=>x.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2})+' Cr'
const litres=m3=>Number((1000*m3).toFixed(3))
const serviceTask=k=>({filler:D('Holding the fuel hose','給油ホースの付き添い'),park:D('Solar park construction','太陽光発電所の工事'),terminal:D('Spaceport works','宇宙港の工事'),tower:D('Ridge PV','発電塔の敷設'),steel:D('Deliver steel','鋼材を搬入'),maintenance:D('Service','保守作業中'),reactor:D('Reactor work','原子炉の設置・遮蔽'),freightPrint:D('Firing cargo tiles','補給場の舗装板を焼結'),freightLay:D('Paving freight pad','補給場の敷設'),berm:D('Building berm','土手工事'),pave:D('Firing tiles','舗装板を焼結中'),lay:D('Paving','舗装中'),connect:D('Connecting cable','ケーブル接続中'),disconnect:D('Recovering cable','ケーブル回収中'),reuse:D('Refuelling setup','給油の準備中')})[k]
const roverName=i=>D('Mining rover ','採掘ローバー ')+two(i+1)
const onSupplyRun=r=>!!(r&&(r.service||r.freight||r.loading||r.installing||r.ramp||r.goal?.id===-4||r.stalled?.id===-4))
const cargoTask=r=>podJob(r)!=null?podTask(r,D):r.service==='line'?(r.stalled?D('Stuck','立ち往生'):w.lineWork?.replace?w.lineWork.fix&&w.lineWork.fix!=='burned'?D('Repairing route','路線を修理中'):D('Replacing switch','開閉器交換中'):w.lineWork?.strip?D('Taking up route','路線を撤去中'):w.lineWork?.phase==='print'?D('Sintering','焼結中'):w.lineWork?.park?serviceTask('park'):w.lineWork?.town?D('Construction','建築中'):D('Laying line','敷設中'))+' #'+w.lineWork?.id:
 r.service==='terminal'&&w.port?.work?.task==='ryugu'?D('Loading the Ryugu flight','リュウグウへ送る機材と燃料を積み込み中'):
 r.haul?D('Transfer #','積替え #')+r.haul+' · '+kg(r.load)+' kg':
 r.service?serviceTask(r.service):r.waitDock?D('Waiting for the hopper','ホッパーの空き待ち'):r.stalled?D('Stopped','立ち往生'):r.ramp?D('Disembarking','降車中'):r.loading?D('Loading','積み込み中'):
 r.installing?D('Fitting ','据付中 ')+itemName(r.installing[0],ja):r.freight?D('Hauling ','運搬中 ')+kg(r.load)+' kg':D('To lander','着陸機へ移動中')
const cargoName=k=>k==='feed'?name(k):itemName(k,ja)
const cargoList=items=>items.pod!=null?D('Sealed pod · flight ','密閉容器 · 帰還便 ')+items.pod:
 Object.keys(freight).filter(k=>items[k]).map(k=>cargoName(k)+(k==='feed'?' '+items[k]+' kg':' × '+items[k])).join('　')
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
let supplyDesigns=[],supplyIndex=0
const surveyPanels=()=>surveyUI({D,button,tierName,elapsed,remaining})
const surveyLink=()=>w.impacts.length?button('survey',ico('goal')+D('Survey map','探査地図')+'　'+w.impacts.length):''
function focusImpact(h){
 mode('base',true)
 Object.assign(u,{impact:h,snap:true,az:.55,alt:w.t>h.t+10?.96:.33,dist:h.radius*3.25})
}
function projectNotes(){
 const notes=parkImportNotes(w,u.parkDraft,D)
 for(const [key,text] of Object.entries(heavyImportNotes(w,u.heavyDraft,D)))
  notes[key]=notes[key]?notes[key]+' · '+text:text
 return notes
}
// Keep the player's manifest and focus intact while stock and work change.
function updateParkSupply(){
 const notes=projectNotes()
 const capacity=input=>{
  const full=fittingSlots(w,input.name)<=0
  input.readOnly=full
  input.nextElementSibling.disabled=full
  input.title=full?txt('mounts'):''
 }
 for(const node of $('manifest').querySelectorAll('[data-park-part]')){
  const k=node.dataset.parkPart
  if(!notes[k]){
   capacity($('qty-'+k))
   $('qty-'+k).removeAttribute('aria-describedby')
   node.remove()
  }
 }
 for(const [k,text] of Object.entries(notes)){
  const input=$('qty-'+k)
  if(!input)continue
  capacity(input)
  let node=$('parkNeed-'+k)
  if(!node){
   node=document.createElement('small')
   node.dataset.parkPart=k;node.className='parkNeed';node.id='parkNeed-'+k
   input.setAttribute('aria-describedby',node.id)
   input.closest('.spread').append(node)
  }
  if(node.textContent!==text)node.textContent=text
 }
}
function supplyPanel(){
 const notes=projectNotes(),stock=mappingQuote(w,freight)
 if(w.order){
  const f=w.order,q=shippingQuote(stock,f.tier,f.items,null,f.roverSpecs??f.roverSpec)
  const park=Object.entries(notes).map(([k,text])=>
   '<p>'+cargoName(k)+'<small class="parkNeed">'+text+'</small></p>').join('')
  return '<p><em>'+tierName(f.tier)+D(' · Lands in ','・着陸まで ')+remaining(f.left)+'</em><br>'+cargoList(f.items)+'</p>'+
   '<p>'+D('Cargo ','貨物 ')+q.mass+' kg　'+D('Volume ','容積 ')+litres(q.volume)+' L　'+D('Budget ','現在の予算 ')+credits(w.credits)+'</p>'+
   '<small>'+D('Order again after touchdown or schedule flights at the spaceport.','通常枠は着陸後に次便を注文できます。宇宙港から定期便を予約できます。')+'</small>'+park+
   (f.stage?'<p>'+D('Upper stage impact in ','上段の衝突まで ')+remaining(f.stage.t-w.t)+'　X '+f.stage.x+'　Y '+f.stage.y+' m '+
    (inField(f.stage.x,f.stage.y)?button('crater',D('Watch','衝突地点を見る')):'')+'</p>':'')+
   '<p class="flex wrap">'+button('lander:'+w.landers.length,ico('goal')+D('View landing site','着陸地点を見る'))+surveyLink()+'</p>'+fold('landed',D('Surface cargo','月面での運搬状況'),surfaceFreight())
 }
 const choices=Object.entries(flights).map(([key,f])=>
  button('tier:'+key,'<b>'+tierName(key)+'</b><em>'+credits(launchCost(f,w.economy))+'</em><small>'+rounded(f.cargo)+' kg</small><small>'+litres(f.volume)+' L</small>',attr(tier,key))).join('')
 const row=([k,f])=>{
  const label=cargoName(k)+(k==='feed'?' (kg)':k==='tie'&&!w.realism.structure?D(' (inactive)','（使用不可）'):'')
  const price=stock.economy.prices[k].toLocaleString('en-US',{maximumFractionDigits:6})
  const unit=k==='rover'?'<small id="supplyRoverUnit"></small>':'<small>'+f.mass+' kg · '+litres(f.volume)+' L · '+price+' Cr</small>'
  return '<div class="spread"><label for="qty-'+k+'">'+icon('cargo:'+k,label,k==='rover'?supplyDesigns[0]:undefined)+label+unit+'</label>'+
   '<div class="buttons">'+button('minus:'+k,D('Remove','減らす'),'',!items[k],label+' −1')+
   '<input id="qty-'+k+'" name="'+k+'" aria-label="'+label+'" type="number" min="0" step="1" inputmode="numeric" value="'+(items[k]||0)+'">'+
   button('plus:'+k,D('Add','増やす'),'',false,label+' +1')+'</div></div>'
 }
 const rows=Object.entries(freight).filter(([k])=>!fittings[k]).map(row).join('')
 // Keep the bill visible even at the storage limit. The booking quote
 // still enforces the number of free slots for every item.
 const available=Object.entries(fittings).filter(([k])=>fittingSlots(stock,k)>0||notes[k])
 const section=(key,parts,title,hint)=>parts.length?'<details id="'+key+'" '+(parts.some(([k])=>items[k])?'open':'')+'><summary>'+
  title+'</summary><small>'+hint+'</small>'+parts.map(row).join('')+'</details>':''
 const extras=section('vitamins',available.filter(([k])=>Object.hasOwn(vitamins,k)),D('Precision parts','月で作った機械の地球製部品'),
  D('Mining rovers deliver each kit to the hopper. Quantities are whole packs.','採掘ローバーがホッパーまで運びます。数量は梱包単位です。'))+
  section('townCargo',available.filter(([k])=>Object.hasOwn(townCargo,k)),D('Habitat, solar park, heavy equipment & electronics','居住区・太陽光発電所・重機・電子機器'),
   D('One rigid ring per bay. Reserve oxygen and water before filling.','各区画に剛体枠が1個必要です。充填前に酸素と水を備蓄してください。'))+
  section('fittings',available.filter(([k])=>!Object.hasOwn(vitamins,k)&&!Object.hasOwn(townCargo,k)),D('Deck equipment','船上設備を追加'),
   D('Mining rovers bring the crates and install each complete set.','採掘ローバーが分割貨物を運び、全箱がそろうと据え付けます。'))
 return '<div class="spread wrap"><b>'+D('Flight time ','地球から着陸まで ')+duration(flights[tier].flight)+'</b><em>'+D('Budget ','予算 ')+credits(w.credits)+'</em></div>'+
  '<div class="dispatch"><div>'+
  fold('class',D('Choose a lander · ','着陸機を選ぶ ・ ')+'<span id="className"></span>','<div id="tiers">'+choices+'</div>')+
  fold('cargo',D('Choose cargo and quantities','積み荷と数量を選ぶ'),
  '<div id="supplyDesigns"></div>'+
  '<div id="manifest">'+rows+extras+'</div><small>'+D('Dispatch under Fleet → Cargo routes. Mining rovers drive down, then carry the remaining cargo into stock.','「機体」→「運搬経路」で配車すると採掘ローバーが自走で降ります。ほかの荷物は採掘ローバーが運ぶと在庫に加わります。')+'</small>')+'</div><div>'+
  fold('landing',D('Landing site and predicted damage','着陸地点と損傷予測'),landingEditor(w,tier,D,button))+
  fold('stage',D('Upper stage and impact survey','ロケット上段の行き先と衝突探査'),surveyPanels().editor(point,impact))+
  '</div></div><div id="flightSummary" class="panelNow"></div><div id="shipping" aria-live="polite"></div>'+
  fold('landed',D('Surface cargo','月面での運搬状況'),surfaceFreight())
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
 const overflow=resizeRovers(supplyDesigns,items.rover)
 $('supplyDesigns').innerHTML=flightDesigns(supplyDesigns,w.economy,D,button,'supplyDesign',overflow)
 const unit=roverCargo(overflow?undefined:supplyDesigns[0],w.economy)
 $('supplyRoverUnit').textContent=!overflow&&supplyDesigns.length>1?D('See each rover above','各機の明細は上の欄にあります'):
  unit.mass+' kg · '+litres(unit.volume)+' L · '+credits(unit.price)
 const q=shippingQuote(mappingQuote(w,items),tier,items,impact?point:null,overflow?undefined:supplyDesigns),f=flights[tier],err=invalid?'invalid':overflow||q.err||problem||siteError
 $('supplyRoverUnit').textContent+=' · '+D('Additional standard rovers that fit · '+q.roverRoom,'この便の空きは標準機であと '+q.roverRoom+' 台')
 $('className').textContent=tierName(tier)+'　'+credits(launchCost(f,w.economy))
 const riskNote=$('plumeQuote').querySelector('.hazard')
 $('flightSummary').innerHTML='<b>'+D('Cargo · ','積み荷 ・ ')+(invalid?txt('invalid'):cargoList(items)||D('None selected','未選択'))+'</b>'+
  '<small>'+D('Touchdown · ','着陸地点 ・ ')+(siteError?txt(siteError):'X '+$('land-x').value+' m　Y '+$('land-y').value+' m')+
  D('　Upper stage · ','　上段 ・ ')+(impact?D('Lunar impact','月面へ衝突'):D('Solar orbit','太陽周回'))+'</small>'+
  (riskNote?'<small class="red">'+riskNote.innerHTML+'</small>':'')
 const candidate=q.stage||stagePlan(tier,point)
 const moon=$('destination').querySelector('[data-key="stage:moon"]')
 moon.disabled=candidate.err==='propellant'
 moon.classList.toggle('sel',impact)
 moon.previousElementSibling.classList.toggle('sel',!impact)
 $('aimFields').hidden=!impact
 $('predictionStage').innerHTML=surveyPanels().preview(w,candidate,impact,regional)
 bindAim($('aimMap'),regional,D,p=>{
  point=p
  $('aim-x').value=point.x;$('aim-y').value=point.y
  updateShipping()
 })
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
 if(entry.modal==='earth')ryTab=entry.ryTab
 faceNow=entry.face?{page:windowPage(entry.modal),face:entry.face}:undefined
 dialog(entry.modal,true)
 const root=$('modal').firstElementChild
 if(root){
  restoreSections(root,entry.sections)
  for(const [i,v] of entry.values.entries()){
   const input=root.querySelectorAll('input,select')[i]
   if(input&&!input.hasAttribute('data-start-picture')&&input.name===v.name&&input.id===v.id){
    if(input.type==='checkbox')input.checked=v.checked
    else if(input.type!=='file')input.value=v.value
   }
  }
  if(modal==='search')filterSearch()
  if(modal==='pilot'||modal==='fission'||modal==='supply')root.querySelector('input')?.dispatchEvent(new Event('input',{bubbles:true}))
  root.scrollTop=entry.scroll
 }
}
const catalogUI=()=>({...ui(),direction:tags[u.dir],descriptions:{pv:D('6 m² · 4.5% · lunar Al pair','6 m²・4.5%・月で作ったアルミ線'),reflector:D('4 m² · aim at kiln or ice','4 m²・焼結炉または採氷地点へ'),insulation:D('Reduce heat loss at this frame','設置セルの保温負荷を低減'),film:D('2.4 m² · mounts on #0 too · extends north','2.4 m²・初期セルも可・北へ展開'),mirror:D('4 m² · direct heat for sintering','4 m²・追尾して炉を直接加熱'),block:D('Place in sunlight near a cold frame','保温したいセルの隣の日なたに設置'),belt:D('Move parts','部品搬送'),coil:D('Make motor windings','巻線を作る'),fab:D('Assemble mining rovers','採掘ローバーを組み立てる'),solar:D('6 m², 2.45 kW in sunlight','6 m²、日照時 2.45 kW'),battery:D('+32 kWh storage','蓄電 +32 kWh'),reactor:D('+10 kW day and night, 1.5 t','昼夜 +10 kW、質量 1.5 t'),mill:D('+67% sieve throughput','ふるい分け能力 +67%')}})
function filterSearch(){
 const query=$('query').value.normalize('NFKC').toLowerCase().trim()
 const matches=searchIndex(w,ui()).filter(row=>row.match.includes(query))
 $('results').innerHTML=matches.map(row=>button(row.cmd,'<span>'+searchImage(w,u,row)+row.title+'</span><small>'+row.tag+'　→</small>')).join('')||
  '<p>'+D('No matches. Try another name.','該当なし。別の名前を試してください。')+'</p>'
}
function earthDesk(){
 if(ryTab)return expeditionDesk(w,ryDraft,ryTab,ui())
 const radio=w.radio
 const nav=actions(button('supply',w.order?D('Track flight','飛行状況'):D('Plan supply flight','補給便を計画'),'hot'),
  radio?button('station:radio',D('Links & relay','通信と中継')):'')
 const line=(label,detail,action='')=>'<div class="spread wrap launchLine"><div><b>'+label+'</b><small>'+detail+'</small></div>'+action+'</div>'
 const record=(p,i)=>line(tierName(p.tier)+' · '+(i===-1?D('First flight','初便'):p.left?D('Arrival in ','着陸まで ')+remaining(p.left):D('Landed','着陸済み')),
  i===-1?credits(p.total)+'　'+cargoList(p.items):'X '+p.x+'　Y '+p.y+' m　'+(cargoList(p.items)||D('Empty hold','荷下ろし済み')),
  button(i===-1?'inspect:base:base':'lander:'+i,D('View','見る')))
 const status=w.order?D('Supply flight lands in ','補給便の着陸まで ')+remaining(w.order.left):
  w.landers.some(l=>cargoList(l.items))?D('Cargo awaits collection','着陸機に未回収の荷物があります'):D('No incoming supply flight','飛行中の補給便はありません')
 return overview('<div class="spread wrap"><b>'+status+'</b><em>'+D('Balance ','残高 ')+credits(w.credits)+'</em></div>'+
  '<small>'+D('Base radio · ','基地通信 ・ ')+(!radio?D('Outages off','通信障害なし'):radio.mbps+' Mbps · '+D('Pending commands ','送信待ちの指示 ')+radio.queue.length+D('',' 件'))+'</small>')+nav+
  fold('launches',D('Launch record & cargo','打ち上げ記録と積み荷'),(w.order?record(w.order,w.landers.length):'')+
  w.landers.map(record).reverse().join('')+
  (w.history||[]).filter(e=>['launchLost','landingLost'].includes(e.type)).reverse().map(e=>line(txt(e.type)+' · '+tierName(e.id),elapsed(e.t)+'　−'+credits(e.value)+'　'+cargoList(e.cargo))).join('')+
  record(w.plan,-1)+surfaceFreight()+surveyLink())+
  ryuguLink(w,ui())+
  fold('terms',radio?D('Prices & notices','料金と知らせ'):D('Pricing details','料金の詳細'),economySummary(w,D)+(radio?button('notices',D('Notices','知らせ')):''))
}
// What the selected job needs, makes and how long it takes. Selecting an
// item changes only this text.
function showOrders(){
 for(const output of document.querySelectorAll('#seedDesk output[id^=order-]')){
  const id=+output.id.slice(6),f=id?w.factories?.find(a=>a.id===id):null,select=$('batch-'+id)
  output.innerHTML=select.disabled?'':orderPreview(w,f,select.value,ui())
  $('plan-now-'+id).textContent=planNow(w,f,$('plan-recipe-'+id).value,ui())
 }
}
// Ring a control for a few seconds. The player presses it.
let ring
function pointAt(find){
 ring?.remove()
 const mark=ring=document.createElement('div'),until=performance.now()+6000
 let target
 mark.className='guideRing'
 document.body.append(mark)
 document.addEventListener('pointerdown',event=>{if(target?.contains(event.target))mark.remove()},{once:true,capture:true})
 const follow=()=>{
  const e=document.querySelector(find),box=e?.getBoundingClientRect()
  if(mark!==ring||performance.now()>until||!box?.width||e.disabled)return mark.remove()
  target=e
  // Do not draw over the rest of the page while the control is scrolled away.
  const top=document.elementFromPoint(box.left+box.width/2,box.top+Math.min(box.height/2,40)),seen=top&&(e.contains(top)||top.contains(e)&&top.closest('.modal'))
  mark.style.cssText='visibility:'+(seen?'visible':'hidden')+';left:'+(box.left-6)+'px;top:'+(box.top-6)+'px;width:'+(box.width+12)+'px;height:'+(box.height+12)+'px'
  requestAnimationFrame(follow)
 }
 follow()
}
function showSeed(id){
 const memory=seedMemory(),task=seedTasks(w,memory.seen,ui()).find(t=>t.id===id)
 if(!task)return
 if(!task.open)dialog('')
 else{
  if(id==='grow')memory.seen.add(id)
  dialog('production')
  for(const key of task.open)$('modal').querySelector('[data-section='+key+']').open=true
  document.querySelector(task.at)?.scrollIntoView({block:'center'})
 }
 pointAt(task.at)
}
let disposeLab
function dialog(k,returning=false){
 if(modal==='luna'){
  if(k==='luna')return
  disposeLab?.()
  disposeLab=undefined
  if($('home')){
   $('home').inert=false
   $('home').querySelector('[data-key=luna]')?.focus({preventScroll:true})
  }
 }
 hideProduct()
 if(k)closeMenu()
 const root=$('modal').firstElementChild
 const sections=expanded(root)
 const same=k===modal
 const position=same&&root?root.scrollTop:0
 // A link to one certain control or subject opens the detailed side.
 const page=windowPage(k),turned=page!==shownPage
 // So does whatever is opened from a detailed screen.
 const inDetail=!!modal&&$('modal').dataset.side==='detail'
 if(faceNow?.page!==page)faceNow=page&&turned&&(deepLink||inDetail)?{page,face:'detail'}:undefined
 shownPage=page
 const chosen=k==='production'&&root?[...root.querySelectorAll('#seedDesk select[id]')].map(({id,value})=>[id,value]):[]
 if(k!==modal){
  if(modal==='park'){parkDesk?.dispose();parkDesk=null}
  if(modal==='heavy'){heavyDesk?.dispose();heavyDesk=null}
  if(modal==='groundMap'){groundDesk?.dispose();groundDesk=null}
  if(modal==='vrDemo'&&vrDemo)vrDemo.more=false
  if(k&&modal&&!returning&&root){
   const prior=historyStack.findIndex(v=>v.modal===k&&(!page||!v.face||v.face===faceOf(page)))
   if(prior>=0)historyStack.splice(prior)
   else historyStack.push({modal,ryTab,face:$('modal').dataset.face,sections,scroll:root.scrollTop,values:[...root.querySelectorAll('input,select')].map(({id,name,value,checked})=>({id,name,value,checked}))})
  }
  root?.scrollTo(0,0)
  capture=''
 }
 if(!k&&!briefed){briefed=true;paused=false;then=performance.now()}
 if(!k){historyStack.length=0;catalogQuery='';catalogFilter='all'}
 if(k!=='earth')ryTab=null
 if(k!=='production')notebook=''
 $('modal').dataset.face=k==='easy'?'easy':page&&faceOf(page)
 $('modal').dataset.side=!k?'':page?faceOf(page):k==='easy'?'easy':detailed(k)||/^(settingsMore|challengeTune)$/.test(k)?'detail':''
 $('modal').dataset.screen=k
 if(k&&k!==modal&&!still.has(k))lost.visit(performance.now(),'page:'+k)
 if(k){releaseWalk();clean(false);if(!same)$('toast').hidden=true}
 modal=k;$('modal').hidden=!k;keys={};joy=[0,0]
 // Keep the real surface tabs reachable. Other controls under the scrim
 // stay out of the focus order, including the neighbouring action strip.
 const tabs=!!k&&!$('game').hidden&&!u.observe&&!k.startsWith('confirm-')&&!['tutorial','menu','replace','reset','startSettings','luna','challenges','challenge','challengeTune','challengeInfo','challengeAgain','challengeResult','checks','check'].includes(k)
 // While the clock runs behind the window, its pause and speed buttons
 // stay above the scrim too.
 const clock=!!k&&!held()
 $('game').classList.toggle('tabsLive',tabs)
 $('modal').classList.toggle('tabsLive',tabs)
 $('hud').classList.toggle('clockLive',clock)
 // Visits and base loading manage their own lock on the title.
 if($('home')&&!openDesk()&&!entering)$('home').inert=!!k
 if($('planner'))$('planner').inert=!!k
 $('game').inert=!!k&&!tabs&&!clock
 for(const child of $('game').children)child.inert=child.id==='timeline'?tabs&&!clock:child.tagName==='FOOTER'?clock&&!tabs:tabs||clock
 for(const id of ['workSummary','workList','eta'])$(id).inert=clock
 $('action').inert=tabs
 if(clock)clearClock()
 $('pilots').inert=$('earthReadout').inert=$('intro').inert=!!k
 if(k==='power'){introduce('guide-electric');control.dismiss('guide-first-power')}
 if(k==='teachMenu')introduce('guide-route')
 if(holdRadio(k))control.hold(true,performance.now())
 else{
  // A single action may dismiss a dialog and enter another lesson. Finish
  // that transition before resuming a previously paused transmission.
  const instance=control
  queueMicrotask(()=>{
   if(instance===control&&!holdRadio(modal))control.hold(document.hidden,performance.now())
  })
 }
 if(k)$('transmission').hidden=true
 $('modal').classList.toggle('grading',k==='grade')
 $('modal').classList.toggle('experiment',k==='lab')
 if(k!=='grade')u.grade=null
 u.gradePick=false
 if(!k){
  then=performance.now()
  html('modal','')
  if(preparingGraphics)preparationMessage()
  return
 }
 if(k==='luna'){
  html('modal','<section id="luna" class="modal" role="dialog" aria-modal="true" aria-label="'+
   D('Wave plate lab','波で判定する板の実験室')+'">'+D('Loading examples…','例を読み込み中…')+'</section>')
  const host=$('luna')
  import('./luna.mjs').then(({mountLab})=>mountLab(host,ja,()=>dialog(''),u.graphics)).then(dispose=>{
   if(host.isConnected)disposeLab=dispose
   else dispose?.()
  }).catch(error=>{
   if(host.isConnected)host.innerHTML=D('Unable to open the wave lab.','実験室を開けませんでした。')+button('close',D('Close','閉じる'))
   console.error(error)
  })
  return
 }
 show(k,same,sections,position,chosen)
}
const onEasy=()=>$('modal').dataset.face==='easy'
// A rover the player has just steered or sent somewhere is left alone.
const easyView=()=>({helm:steered&&performance.now()-steered.at<20000?steered.i:null})
const windowTitle=k=>({production:D('Production','生産'),catalog:D('Build','建設'),power:D('Power','電力'),fleet:D('Fleet','機体'),supply:D('Supply flight','補給便'),
 spaceport:D('Spaceport','宇宙港'),port:D('Landing pad','着陸場'),people:D('People & safety','人と安全'),safety:D('People & safety','人と安全'),suits:D('People & safety','人と安全'),
 earth:ryTab?D('Ryugu expedition','リュウグウ遠征'):D('Earth desk','地球との窓口'),polar:D('Ice and cargo','採氷と荷物'),driver:D('Mass driver','マスドライバー'),driverMap:D('Mass driver','マスドライバー'),
 fission:D('Fission power','核分裂電源'),industry:D('Oxygen & hydrogen','酸素と水素'),station:D('Mission control','機体管理と通信'),ops:D('Operations','運営')})[k]
// The pages of the detailed settings. On the title and in flight there is no
// base yet, so only what does not need one is there.
function detailParts(){
 const base=w&&!inFlight()
 const flag=(key,name,on,note='')=>'<div class="settingRow"><div><b>'+name+'</b>'+(note?'<small>'+note+'</small>':'')+'</div><div class="settingPick">'+button(key,on?D('On','入'):D('Off','切'),on?'sel':'')+'</div></div>'
 const pick=(key,name,label,note='')=>'<div class="settingRow"><div><b>'+name+'</b>'+(note?'<small>'+note+'</small>':'')+'</div><div class="settingPick">'+button(key,label)+'</div></div>'
 const rows=(...list)=>'<div class="settingRows">'+list.filter(Boolean).join('')+'</div>'
 return {
  play:rows(pick('graphics',D('Graphics','画質'),pictureName(u.graphics.preset,D)),
    base&&flag('liveWindows',D('Keep time running while a window is open','画面を開いている間も時間を進める'),liveWindows,windowNote(D)),
    base&&pick('stopOptions',D('When fast-forward stops','早送りを止める条件'),D('Fast-forward settings','早送りの設定')),
    base&&pick('guideMode',D('Calls from Earth Control','管制室の声かけ'),D(...guideModes[guideMode])),
    pick('shortOpening',D('Launch film from the next time','次回の打ち上げの映像'),shortOpening?D('Short','短縮版'):D('Full','完全版'))),
  input:base?rows(flag('edgePan',D('Pan at screen edges','画面の端で視点を動かす'),edgePan),
    pick('keys',D('Keys','キー'),D('Key bindings','キー割り当て')),
    pick('tutorial',D('How to control','操作のしかた'),D('Surface controls','月面での操作')),
    pick('resetCam',D('View','視点'),D('Reset camera','視点を戻す')),
    pick('sky',D('Sky, exposure & lights','星空・露出・照明'),D('Open','開く')+' · '+key('sky')),
    pick('pilot',D('Teleoperation / VR','遠隔操作・VR'),D('Open','開く')))+
   '<p>'+D('Pan with ','視点移動 ')+[key('up'),key('left'),key('down'),key('right')].join(' ')+' · '+D('Drive the selected rover. Drag to pan. Middle drag or Alt + arrows to rotate. Click to plan a move, right-click to dig or unload.','選択中は運転。左ドラッグで移動、中ドラッグ・Alt＋矢印で回転。左クリックで移動メニュー、右で掘る・降ろす。')+'</p>'+
   '<small>'+key('slower')+' '+key('faster')+' '+D('Speed','倍率')+' · '+key('pause')+' '+D('Pause','一時停止')+' · Esc '+D('Back. Progress saves in this browser.','一段戻る。この端末に自動保存します。')+'</small>':'',
  vr:vrSettings(widget()),
  mission:base?'<h3>'+D('Realism · ','現実度 ・ ')+profileName()+'</h3>'+settingsHTML(w,ui(),brief)+economySummary(w,D)+
    fold('rules',D('What is simulated','再現していること'),Object.entries(features).map(([k,f])=>'<p>'+(w.realism[k]?'✓ ':'○ ')+D(...f.name)+'<br><small>'+D(...f.detail)+'</small></p>').join('')+
     '<p class="hint">'+D('Materials, joints, prices and efficiencies include assumptions.','材料・継手・価格・効率には仮定を含みます。')+'</p>')+
    (w.challenge?'':'<h3>'+D('Save or start over','保存・やり直し')+'</h3>'+actions(button('save',D('Save & pause','保存して停止')),button('reset',D('Restart…','最初から…')))):'',
  terrain:terrainSettings(D)
 }
}
// The heading and the body of a window, as HTML.
function contents(k){
 let title='',s='',surveyPanel
 const page=k==='driverMap'&&u.lineDraft?.kind==='driver'?'':windowPage(k),face=page&&faceOf(page)
 if(k==='future'){
  ;[title,s]=tourDesk.card()
 }else if(k==='trial'){
  ;[title,s]=visitDesk.card()
 }else if(k==='vrDemo'){
  title=D('Walk on the Moon in VR','VR体験：月面を歩く')
  s=vrCard(widget(),vrDemo,breath.state)
 }else if(k==='vrWalk'){
  title=D('Spacewalk','船外活動')
  s=walkOptions(widget())
 }else if(k==='menu'){
  title=D('Mission paused','一時停止')
  s=w?.challenge?pauseChallenge(widget())+storageWarning():pauseMenu(widget(),!!readSlot().world,inFlight(),unsaved(),trialRun)+storageWarning()
  s+=autoControl(w,widget(),inFlight()?'landing':'menu')
  if(canPlan())s+=projectLink(w,widget())
 }else if(k==='confirm-project'){
  ;[title,s]=projectCard(w,widget(),supplyPlan,trialRun)
 }else if(k==='challenges'){
  title=D('Challenges','課題に挑む')
  s=pictureChoice()+challengeList(records,runs.run,widget())
 }else if(k==='challenge'){
  title=D(...challengeOf(chosenChallenge).name)
  s=pictureChoice()+challengeSheet(chosenChallenge,wish,records,runs.run,widget())
 }else if(k==='challengeTune'){
  title=D(...challengeOf(chosenChallenge).name)+D(' · detailed settings','　詳細設定')
  s=challengeTune(chosenChallenge,wish,widget())
 }else if(k==='challengeInfo'){
  title=D(...challengeOf(w.challenge.id).name)
  s=goalSheet(w,!briefed,widget())
 }else if(k==='challengeAgain'){
  title=D('Start this challenge over?','課題をはじめからやり直しますか？')
  s=againSheet(widget())
 }else if(k==='challengeResult'){
  title=w.challenge.won?D('Challenge solved','課題を達成しました'):D('Not this time','課題を達成できませんでした')
  s=resultSheet(w,entry,widget())
 }else if(checks&&(k==='checks'||k==='check')){
  title=checks.title(k)
  s=checks.html(k)
 }else if(k.startsWith('confirm-')){
  ;[title,s]=confirmExit(widget(),k.slice(8),trialRun)
 }else if(k==='tutorial'){
  title=D('Surface controls','月面での操作')
  s=basics(widget())+'<div class="row wrap">'+button('guide',D('Explore the guide','案内を見る'))+button('close',D('Explore freely','月面を見に行く'),'hot')+'</div>'
 }else if(k==='pointForm'){
  title=D('Enter a destination','行き先を座標で指定')
  const r=w.rovers[u.rover]
  s='<p>'+D('Mining rover ','採掘ローバー ')+two(u.rover+1)+'　X '+r.x.toFixed(2)+'　Y '+r.y.toFixed(2)+' m</p>'+
   '<div class="row">'+['x','y'].map(k=>'<label>'+k.toUpperCase()+' (m) <input id="to-'+k+'" type="number" required step="any" value="'+r[k].toFixed(2)+'"></label>').join('')+'</div>'+
   '<p>'+waypointNote(D)+'</p><output class="tripNote" id="pointEstimate"></output>'+button('point:xy',D('Drive to point','指定した場所へ移動する'),'hot')+button('point:dock',D('Drive to hopper','ホッパーの手前に移動する'))
 }else if(k==='plans'){
  title=D('Construction plans','建設の予定')
  s=planList(planStatus(w,estimates(w),ui()),ui())
 }else if(k==='assignBuilder'){
  title=D('Assign a builder','運搬・組み立てを割り当てる')
  const q=u.preview,p=q.dest,first=q.who
  s='<p>'+D('Attach to frame ','つなぐ先のフレーム ')+u.sel+' · '+(u.k?name(u.k):tags[u.dir])+'　'+(p?'X '+p.x+' m　Y '+p.y+' m　Z '+p.z.toFixed(2)+' m':'')+'</p>'+
   '<p>'+(q.waitRail?railText(q,D):D('The builder picks up the part at the bay, carries it on the rail and locks it to the frame.','結合ロボットが格納庫で部材をつかみ、レール上を運んで接合します。'))+'</p>'+
   builderChoices(w,first).map(i=>button('builderStart:'+i,D('Assign builder ','結合ロボット ')+builderLabel(i)+
    (q.waitRail?D(' · plan only',' で予定を登録'):D(' · start',' に指示して開始')),i===first?'hot':'',!!builderIssue(w,i))+
    (q.waitRail?'':buildPower(w,q,D,i))).join('')
 }else if(k==='breakage'){
  ;[title,s]=breakPage(future(w),u,ui())
 }else if(k==='teachMenu'){
  title=D('Record a trip / repeat','お手本の記録とくり返し')
  s=teachingPanel(w,D,button,u.rover)
 }else if(k==='startSettings'){
  title=D('Settings','設定')
  s=displaySettings(sound,textSize,widget(),menus)
 }else if(k==='settingsMore'){
  title=D('Detailed settings','詳細設定')
  s=detailSettings(settingsTab,detailParts(),widget())
 }else if(k==='replace'){
  title=D('Replace the current mission?','現在のミッションを置き換えますか？')
  s='<p>'+D('Your saved progress under Continue will be lost.','「続きから」で開ける、いまの進行記録が消えます。')+'</p>'+
   button('close',D('Keep current save','いまの記録を残す'))+
   button('confirmLaunch',pendingLaunch?.baseStart?D('Start here','選んだ時点から始める'):D('Launch a new mission','新しく打ち上げる'),'hot')
 }else if(k==='easy'){
  title=D('Leave it to us','おまかせ')
  s=easyDesk(w,'ops',ui())
 }else if(k==='groundMap'){
  title=D('Ground survey','地面の測量')
  s='<div id="groundDesk"></div>'
 }else if(face==='easy'){
  title=windowTitle(k)
  s=easyDesk(w,page,ui(),easyView())
 }else if(k==='earth'){
  title=ryTab?D('Earth　/　Ryugu expedition','地球　/　リュウグウ遠征'):D('Earth desk','地球との窓口');s=earthDesk()
 }else if(k==='fleet'){
  title=D('Fleet & logistics','機体と物流');s=fleet(w,plan,ui())
 }else if(k==='production'){
  title=notebook?D('Bench notebook','実験ノート'):D('Production flow','生産の流れ')
  s=notebook?button('metals:'+metalTab,D('Back to production','生産の流れに戻る'))+experimentPanel({ja},notebook):production(w,{...ui(),metalTab,seed:{seen:seedMemory().seen,hidden:seedHidden}})
 }else if(k==='bill'){
  title=D('Bill of materials','部品表');s=billPanel(w,...billTarget,ui())
 }else if(k==='goals'){
  title=D('Long-term questions','長い目で考える');s=questions(w,ui(),nightForecast())
 }else if(k==='park'){
  title=D('Solar park','太陽光発電所')
  s='<div id="parkDesk"></div>'
 }else if(k==='heavy'){
  title=D('Heavy equipment','重機')
  s='<div id="heavyDesk"></div>'
 }else if(k==='winter'){
  title=D('Winter and power planning','越冬と電力の計画')
  s='<div id="winterDesk"></div>'
 }else if(k==='guide'){
  title=D('Field guide','月面の案内')
  s=(inFlight()?'':flowGuide(w,u.rover,ui(),visibleObjects)+button('seedWhere:split',D('Seed factories: grow from one workshop to many','工場を増やす：工場ごとに別々の仕事を頼む'))+ryuguGuide(w,ui())+guideList(w,u.rover,ui()))+guide(w,ui())
 }else if(crewTabs.includes(k)){
  title=D('Operations　/　People & safety','運営　/　人と安全')
  s=residentPanel(w,k,ui(),brief)
 }else if(k==='pods'){
  title=D('Base stores','基地の倉庫')
  s=podInventory(w,ui(),u.podFocus)
 }else if(k==='notices'){
  unread=0;title=D('Notices','知らせ');s=notices(w,logs,ui())
 }else if(k==='stopOptions'){
  title=D('Fast-forward settings','早送りの設定');s=stopSettings()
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
  s=graphicsPanel(u.graphics,{D,button,canVisit:!!$('home')&&!!stage.excursion,inPlan:!!$('planner'),measuring:pacer.measuring,reason:graphicsReason(),fullscreen:!!document.fullscreenElement})
 }else if(k==='polar'){
  title=D('South pole · field operations','南極域の作業と輸送')
  s=polarPanel(w,{D,button,duration})
 }else if(k==='fission'){
  title=D('Fission power','核分裂電源')
  s=reactorPanel(w,{D,button,duration})+(!w.equipment.reactor?button('earth',D('Earth desk','地球との窓口')):'')
 }else if(k==='spaceport'){
  title=D('Spaceport','宇宙港')
  s=spaceportHTML(w,ui())
 }else if(k==='driverMap'&&u.lineDraft?.kind==='driver'){
  title=D('Mass driver · route and construction','マスドライバーの計画と工事')
  surveyPanel=driverSurveyPanel(w,u.lineDraft,shotSettings,ui())
  s=surveyPanel.html
  delete cache.modal
 }else if(k==='driver'||k==='driverMap'){
  title=D('Launch & recovery','射出と受け取り')
  s=driverPanel(w,shotSettings,ui())
 }else if(['contracts','port','industry','ledger'].includes(k)){
  ;({title,s}=business(k))
  if(k==='port')s=button('spaceport',D('Spaceport · timetable & propellant','宇宙港・時刻表と推進剤'))+s
 }else if(k==='power'||k==='schedule'){
  title=D('Power','電力')
  s=electricity(k)
 }else if(k==='settings'){
  title=D('Mission settings','ミッション設定')
  s=displaySettings(sound,textSize,widget(),menus)
 }else if(k==='reset'){
  title=D('Plan a new launch?','最初の便の計画からやり直しますか？')
  s='<p>'+D('This replaces the local mission save.','このブラウザーの現在の進行状況を置き換えます。')+'</p>'+button('restart',D('Start over','やり直す'),'hot')
 }else if(k==='shapes'){
  title=D('Sintered parts','焼結部材を選ぶ')
  s=masonry().catalog(w,u,tags[u.dir])
 }else if(k==='members'){
  title=D('Member stresses','設置済み部材の応力')
  s=masonry().details(w)
 }else if(k==='catalog'){
  title=D('Build menu','建設一覧')
  s=catalog(w,u,category,catalogUI(),catalogFilter,catalogQuery)+
   '<p>'+D('A workshop needs spares, a conveyor, a winder and robot works.','工場・採掘ローバー予備品、ベルト、巻線機、組立機で1組です。')+'</p>'
 }else if(k==='grade'){
  title=D('Grade with rover ','整地するローバー ')+two(u.rover+1)
  const field=(key,label,min,max)=>'<label>'+label+'<input type="number" name="'+key+'" required step="0.01" value="'+area[key]+'"'+(min==null?'':' min="'+min+'" max="'+max+'"')+'></label>'
  s='<p>'+D('The scoop pushes soil north (+Y). Enter the centre, side lengths and target elevation in metres.','スコップで北（+Y）へ押します。範囲の中心、辺の長さ、目標標高を m で入力します。')+'</p>'+
   button('gradePick',ico('goal')+D('Pick centre on ground','地面で中心を指定'))+
   '<form class="grid" id="gradeForm">'+field('x',D('Centre X','中心 X'),-17678,17678)+field('y',D('Centre Y','中心 Y'),-17678,17678)+
    field('width',D('Width X','幅 X'),.1,21)+field('height',D('Depth Y','奥行き Y'),.1,617)+field('z',D('Target Z','目標標高 Z'))+'</form>'+
   '<small>'+D('Keep all corners in bounds and clear of the bay.','四隅を範囲内に収め、格納庫を避けます。')+'</small>'+
   '<p id="gradeStatus" aria-live="polite"></p>'+button('gradeStart',D('Start grading','整地を開始'),'hot')
 }else if(k==='survey'){
  title=D('Impact survey map','衝突探査地図')
  s=surveyPanels().atlas(w,surveyIndex,regional)
 }else if(k==='supplyDesign'||k==='assemblyDesign'){
  title=k==='supplyDesign'?D('Configure a rover for delivery','補給便で送るローバーの構成'):D('Configure a rover for assembly','月で組み立てるローバーの構成')
  if(k==='supplyDesign')title+=' '+two(supplyIndex+1)
  s='<div id="roverEditor"></div>'
 }else if(k==='supply'){
  title=D('Supply flight','補給便')
  s=supplyPanel()+fold('pricing',D('Pricing details','料金の詳細'),economySummary(w,D))
 }else if(k==='ops'){
  title=D('Operations','運営')
  const arrival=w.order?tierName(w.order.tier)+D(' · Lands in ','・着陸まで ')+remaining(w.order.left):D('No supply flight on its way','飛行中の補給便はありません')
  s=overview(D('Balance ','残高 ')+'<em>'+credits(w.credits)+'</em>　'+D('Precision cores ','精密機器 ')+w.cores+D('',' 個')+'　'+D('Spare parts ','交換部品 ')+w.spares+' kg　'+arrival+
   (w.crew?.warnings.length?'<br>'+button('safety',D('Crew warnings ','住民への警告 ')+w.crew.warnings.length+D('',' 件'),'hot'):'')+
   (!w.tip&&w.rovers.some(r=>r.stalled)||w.debris.some(d=>d.landed)?'<br>'+button('detail:opsGear',D('Stuck rovers or fallen parts','立ち往生した機体・落下した部材'),'hot'):''))+
   screenList(w,widget())
 }else if(k==='opsStock'){
  title=D('Chips & precision parts','チップ・精密部品の備蓄');s=stockHTML(w,ui())
 }else if(k==='opsCompute'){
  title=D('Three control layers','計算の分業');s=divisionHTML(w,ui())
 }else if(k==='opsGrowth'){
  const eta=estimates(w),design=roverModel(w.roverSpec)
  title=D('Rover assembly','ローバーの増車')
  s='<p>'+D('Build another mining rover on the Moon.','月の上で、採掘ローバーをもう1台組み立てます。')+'</p><div class="grid">'+
   button('assemblyDesign',icon('cargo:rover',name('rover'),w.roverSpec)+D('Configure a rover','ローバーの構成')+'<small>'+D('Tray ','荷台 ')+design.cap+' kg · '+D('Battery ','電池 ')+design.pack+' kWh</small>','',!!w.progress)+
   button('assemble',(w.assembly?'✓ ':'')+D('Build mining rover · '+design.kit+' kg of sinter feed + '+design.parts+' kg of parts','採掘ローバーを増やす・焼結材 '+design.kit+' kg ＋ 部品 '+design.parts+' kg')+'<small>'+D('Rated time ','定格での目安 ')+duration(eta.assembly)+'</small>'+switchPower(w,'assembly',D),'',roverInWorkshop(w)||!!w.progress||!!nextKit(w))+'</div>'
 }else if(k==='opsGear'){
  const design=roverModel(w.roverSpec)
  title=D('Equipment, supplies & recovery','設備・補給と落下部材の回収')
  if(!w.progress&&w.spares<design.parts)s+='<p class="hint">'+(w.assembly?D('Queued · ','増車予約中・'):'')+D('Need another ','増車には交換部品があと ')+rounded(design.parts-w.spares)+D(' kg of parts to build. Order a replacement set.',' kg 必要です。補給便の「交換部品一式」で補充できます。')+'</p>'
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
  if(w.rovers.length>1&&!w.tip&&!w.aiAuto&&!onSupplyRun(w.rovers[0])&&!w.rovers[0].load)s+=button('park',D('Move 01 west of the hopper','採掘ローバー 01 をホッパーの西へ移動する'))
  if(!w.tip&&w.rovers.some(r=>r.stalled))s+='<p>'+button('retry',D('Retry stalled rovers','立ち往生した採掘ローバーを再始動'),'hot')+'</p>'
  const landed=w.debris.filter(d=>d.landed)
  if(landed.length){
   s+='<h3>'+D('Recover fallen parts','落下部材の回収')+'</h3><small>'+D('Requires a free rail within arm reach.','結合ロボットのアームが届く空きレールが必要です。')+'</small><div class="grid">'+landed.map(d=>
    button('salvage:'+d.id,(d.carriage!=null?D('Builder ','結合ロボット ')+builderLabel(d.carriage):d.shape&&!d.k?masonry().name(d.shape):name(d.k||''))+'<small>X '+d.x.toFixed(2)+'　Y '+d.y.toFixed(2)+'</small>','',!!w.tip||!!w.jobs.length)).join('')+'</div>'
  }
  s+='<p>'+D('Supply / demand','供給 / 需要')+'　'+w.gen.toFixed(1)+' / '+w.draw.toFixed(1)+' kW　　'+D('Battery','蓄電')+' '+w.store.toFixed(1)+' / '+w.cap+' kWh<br>'+D('Hatch radiators','放熱能力')+'　'+(w.rejection?.toFixed(2)??'—')+' kW　'+D('Thermal limit','熱による稼働上限')+' '+Math.round(w.cool*100)+'%　　'+D('Ground','地表')+' '+Math.round(w.temp)+' K</p>'+surfaceFreight()
 }
 const side=k==='trial'?visitDesk.side:face||(k==='easy'?'easy':detailed(k)||k==='settingsMore'||k==='challengeTune'?'detail':'')
 if(k==='trial')$('modal').dataset.side=side
 if(side==='detail'&&w&&!inFlight()&&k!=='ops')s=neighbours(w,k,k==='winter'?winterTab:k==='station'?station.tab:k==='earth'&&ryTab?'ryugu':'',widget())+s
 const turn=page&&!(k==='ops'&&face==='easy')?turnTo(face,widget()):''
 const mark=side?'<span class="sideMark">'+(side==='easy'?D('Simple','かんたん'):D('Detailed','詳細'))+'</span>':''
 return {surveyPanel,page:'<section class="modal"><div class="windowHead">'+
  (historyStack.length?button('back',ico('back')+D('Back','戻る')):mark?'':'<span class="bolts" aria-hidden="true"></span>')+mark+'<h2>'+title+'</h2>'+
  '<div class="windowTools">'+turn+button('close',ico('close')+D('Close','閉じる'))+'</div></div>'+s+'</section>'}
}
// The window starts below the clock, whatever the text size and the screen.
function clearClock(){$('modal').style.setProperty('--clock',Math.ceil($('clock').getBoundingClientRect().bottom)+8+'px')}
window.addEventListener('resize',()=>{if(modal&&!held())clearClock()})
let shown={}
function show(k,same,sections,position,chosen){
 const {page,surveyPanel}=contents(k)
 html('modal',page)
 if(preparingGraphics)preparationMessage()
 if(k==='production'){
  // A redraw keeps what was chosen in the other workshops.
  if(same)for(const [id,value] of chosen){
   const field=$(id)
   if(field&&!field.disabled&&[...field.options].some(o=>o.value===value))field.value=value
  }
  showOrders()
 }
 wire(k)
 shown=drawn(performance.now())
 if(same){
  restoreSections($('modal'),sections)
  // The new page arrives with its sections folded, so it is shorter than
  // the one on screen. Return to the same place once they are open again.
  const page=$('modal').firstElementChild
  if(position&&page)page.scrollTop=position
 }
 // On a phone the row of neighbours is longer than the screen.
 const row=$('modal').querySelector('.neighbours'),open=row?.querySelector('.sel')
 if(open)row.scrollLeft=open.offsetLeft-row.offsetLeft-(row.clientWidth-open.offsetWidth)/2
 if(k==='groundMap'){
  groundDesk?.dispose()
  groundDesk=mountGroundMap($('groundDesk'),w,u.groundDraft??={},ui(),{simple:onEasy(),trial:u.groundTrial,issue(p){
   invalidateBatch()
   const err=u.groundTrial&&p.do==='break'?breakCar(world,p.id,p.k,'fault'):
    u.groundTrial&&p.do==='cut'?faultFeed(world,world.mapping.feeds?.find(f=>f.id===p.id),p.index):command(w,'mapping',[p])
   if(!err)save()
   readout()
   return {err,w}
  }})
 }
 if(onEasy())return
 if(k==='heavy'){
  heavyDesk?.dispose()
  heavyDesk=mountHeavy($('heavyDesk'),w,u.heavyDraft??={},ui(),{
   issue(p){
    invalidateBatch()
    const err=command(w,'heavy',[p])
    if(!err)save()
    refreshDisplay();readout()
    return {err,w}
   },
   task(p,e){
    if(u.mode!=='drive')return D('Select a rover to send a task.','作業を指示するにはローバーを選択します。')
    dialog('');surfaceTap(p,e,true)
   }
  })
 }
 if(k==='park'){
  parkDesk?.dispose()
  parkDesk=mountPark($('parkDesk'),w,u.parkDraft??={},ui(),{workerSource,
   issue(options){
    invalidateBatch()
    const err=command(w,'park',[options])
    if(!err)save()
    refreshDisplay();readout()
    return {err,w}
   },
   task(p,e){
    if(u.mode!=='drive')return D('Select a rover to send a task.','作業を指示するにはローバーを選択します。')
    dialog('');surfaceTap(p,e,true)
   }
  })
 }
 surveyPanel?.bind($('modal'),()=>{dialog('driverMap');readout()})
 if(k==='earth'&&ryTab)bindCharts($('modal'),w,ryDraft,ryTab,ui(),dispatch,()=>dialog('earth'))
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
  warp(){dialog('');warpEnd=null;speed=world.trial?.done?10000:1000000;limited=0;paused=false;then=performance.now()},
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
 if(k==='pilot')bindPilot($('pilotSetup'),world.teleop,D)
 if(k==='grade')gradePreview()
 if(k==='supply'&&!w.order){updateParkSupply();updateShipping()}
 if(k==='supplyDesign'||k==='assemblyDesign'){
  const lunar=k==='assemblyDesign'
  editRover($('roverEditor'),{D,spec:w.roverSpec,list:lunar?null:supplyDesigns,index:supplyIndex,realism:w.realism,economy:w.economy,world:lunar?w:null,site:w,reference:w.rovers[u.rover],
   advice(spec){
    if(lunar)return
    if(!items.rover)return D('No rover in the manifest.','積み荷にローバーが含まれていません。')
    const {err}=shippingQuote(mappingQuote(w,items),tier,items,impact?point:null,spec)
    if(err==='mass'||err==='volume')return txt(err)
   },
   apply(spec){
    if(lunar){
     invalidateBatch()
     const err=command(w,'roverSpec',[spec])
     if(err)return note(txt(err))
     save()
    }else supplyDesigns=spec
    back()
   }})
 }
}
// What a page needs once its HTML is in place, when it opens and after every
// refresh.
function wire(k){
 if(onEasy())return
 if(k==='people')bindPlan(w,ui())
 if(k==='fission')bindReactor(w,{D,button,duration,reactor,save,dialog})
 if(k==='polar')$('via').onsubmit=e=>e.preventDefault()
 if(k==='station'&&station.tab==='history'&&!$('station').querySelector('[data-key=notices]')){
  $('station').insertAdjacentHTML('afterbegin',button('notices',D('All notices','すべての知らせ')))
 }
}
// Follow the base about once a second. A page that takes long to write waits
// longer, so that an open window costs at most a few percent of the time.
// The clock is the base's own: orders on their way change between two reports.
function drawn(start){
 const at=performance.now(),cost=at-start
 return {t:world?.t,at,cost,wait:Math.max(1000,25*cost),order:!!w?.order}
}
function followWindow(){
 const k=modal,start=performance.now()
 if(!k||held()||world.t===shown.t||start-shown.at<shown.wait||$('modal').matches(':active'))return
 if(k==='park'){parkDesk?.refresh(w);shown=drawn(start);return}
 if(k==='heavy'){heavyDesk?.refresh(w);shown=drawn(start);return}
 if(k==='groundMap'){groundDesk?.refresh(w);shown=drawn(start);return}
 if(onEasy()){}
 else if(k==='supply'){
  // Switch between the form and the countdown on launch or touchdown.
  if(shown.order!==!!w.order){dialog(k);return}
  if(!w.order){updateParkSupply();shown=drawn(start);return}
 }else if(!followsBase(k)||k==='earth'&&ryTab||k==='production'&&notebook)return
 try{
  following=true
  const {page}=contents(k)
  following=false
  if(page!==cache.modal){
   const next=document.createElement('template')
   next.innerHTML=page
   refreshPage($('modal').firstElementChild,next.content.firstElementChild)
   cache.modal=page
  }
  if(k==='production')showOrders()
  wire(k)
  shown=drawn(start)
 }catch(error){
  // Leave the page as it was. The clock and the base must not stop with it.
  following=false
  console.error(error)
  shown.wait=Infinity
 }
}
// An order on a large base waits for the next committed tick, a fraction of a
// second, instead of holding up the picture. Leaving, pausing or an explicit
// save always writes at once.
function save(explicit=false,now=explicit){
 if(developer)return false
 if(!world||(inFlight()||trialRun)&&explicit!==true)return false
 if(!now&&saveMs>20&&simulation.active&&!paused&&!held()&&!document.hidden&&!world.teleop.active&&!u.helmet){
  saveDue=true
  return stored
 }
 trialRun=false
 stored=write('world',world)
 saveTime=performance.now()
 return stored
}
// Only right after a commit, when the worker holds this exact world.
function saveBehind(){
 if(developer||inFlight()||trialRun)return
 if(simulation.saving){saveDue=true;return}
 const serial=saveSerial
 if(!simulation.save(world,{pack:savePacked},(text,ms)=>{
  if(developer||serial!==saveSerial)return
  saveMs=ms
  try{
   savePacked=storeMission(storeWorld,text)
   stored=true
  }catch{stored=false}
 }))return save(false,true)
 saveDue=false
 saveTime=performance.now()
}
function unsaved(){
 if(saveDue)save(false,true)
 try{
  return !matchesSave(world.challenge?runs.run?.text:savePlace().getItem(prefix+'world'),world)
 }catch{return true}
}
function resetConsole(){
 preparingGraphics?.return()
 preparingGraphics=null
 preparationMessage()
 workOpen=false
 ryDraft=ryTab=warpEnd=null;fieldDesk.reset()
 tripOrder++
 saveSerial++;saveDue=false
 stored=true;lowStorage=savePacked=false
 atlas.toggle(false)
 invalidateBatch()
 dialog('')
 sound.stop();breath.close()
 control=radioDesk(sound,true,voiceLanguage)
 briefed=judged=true;entry=null
 atGoal=shortFlight=preparingFlight=paused=assignment=stereo=trialRun=false
 if(vrDemo){
  vrDemo=null
  const saved=read('graphics',null)
  applyGraphics(preferences(saved),false)
  if(!stage.fallback&&!manual&&u.graphics.preset==='auto'&&(!saved||saved.measure))measureGraphics()
 }
 caption=lastProgress=undefined
 speed=1;limited=fraction=filmTime=unread=0
 logs.length=series.length=plan.length=0
 station=stationState()
 tier='small';items={};impact=regional=false;point={x:16,y:-4};supplyDesigns=[]
 if(stage.xr)stage.endXR()
 releaseWalk();clean(false)
 for(const k of Object.keys(u))if(!['graphics','renderScale','lite','optics'].includes(k))delete u[k]
 Object.assign(u,initialView(),{lite:u.lite,optics:u.optics})
 $('pilots').hidden=$('earthReadout').hidden=$('toast').hidden=$('transmission').hidden=$('call').hidden=true
}
function saveFromMenu(){
 const ok=save(true)
 if(modal==='menu')dialog('menu')
 $('menuStatus').textContent=ok?D('Mission saved','保存しました'):D('Save failed. Check browser storage. Your mission is still open.','保存できません。ブラウザの空き容量と権限を確認してください。ミッションは開いたままです。')
 return ok
}
async function leaveMission(action,discard=false){
 if(action==='load'){
  const slot=readSlot()
  if(!slot.world){
   $('menuStatus').textContent=D('The save could not be read.','保存データを読み込めません。')
   return
  }
  loaded=slot
  enter(D('Your base','保存した基地'),resume)
  return
 }
 if(!discard&&!saveFromMenu())return
 exited=action==='quit'
 home()
 if(!exited)return
 $('home').querySelector('article').insertAdjacentHTML('afterbegin','<div id="exitNotice" role="status">'+
  (discard?D('You can close this tab to quit.','このタブを閉じて終了できます'):D('Saved. You can close this tab to quit.','保存しました。このタブを閉じて終了できます'))+'</div>')
 if(document.fullscreenElement)await document.exitFullscreen().catch(()=>{})
 // Let the browser decide whether this tab may close. The persistent title
 // message is already visible if close() has no effect.
 if(exited){await runs.settled();window.close()}
}
function home(cold=false){
 entering=''
 if(world){resetConsole();loaded=readSlot()}
 else dialog('')
 $('planner')?.remove()
 $('home')?.remove()
 $('game').hidden=$('intro').hidden=true
 world=w=null
 planLanguage=null
 document.documentElement.lang=ja?'ja':'en'
 homePage=''
 H.insertAdjacentHTML('afterbegin',titlePage())
 stage.rays?.renew()
 // Let the menu paint and remain usable while the actual title
 // materials link. A visitor opening the tour need not wait for the
 // lander, mirrors and flight view to be rendered first.
 const preparing=cold===true&&!manual&&!stage.fallback
 if(preparing)queueGraphics()
 else{
  drawHome()
  if(u.graphics.cinematic){homeSamples=6;homeBudget=120}
 }
 if(!preparing)loading.close(manual)
 // The title shows the ship of a new mission. What is prepared for it here
 // also serves the landing, which follows without a pause.
 if(!preparing&&u.graphics.rayTracing)queueGraphics()
 setTimeout(()=>{if($('home')&&!openDesk())stage.primeFlight?.(u.graphics)},1250)
}
const pictureChoice=()=>stage.fallback?'':startPicture(u.graphics,D)
const titlePage=()=>departure(!!loaded.world,{...widget(),picture:homePage?pictureChoice():'',quality:pictureName(u.graphics.preset,D)},[...starts,...arrivals],trials,homePage,!!checks)
// Another page of the title. The picture behind it stays.
function turnTitle(page=''){
 const from=homePage
 homePage=['visit','more'].includes(page)?page:''
 $('home').outerHTML=titlePage()
 const next=$('home').querySelector(homePage?'.homeBack':from?'[data-key="homePage:'+from+'"]':'button')
 next?.focus({preventScroll:true})
}
const homeView=()=>({...u,homeScene:true,pan:null,inspectFocus:null,mode:'base',intro:9,launch:PRELUDE,flight:null,snap:true,az:.63,alt:.28,dist:innerWidth/innerHeight>1.4?21:24})
function drawHome(){
 if(!$('home')||openDesk()||preparingGraphics)return
 homePreview??=init()
 stage.draw(homePreview,homeView(),0)
}
window.addEventListener('resize',()=>{homeSamples=Math.max(homeSamples,stage.rays?.admitted?60:0);requestAnimationFrame(drawHome)})
const places={survey:['Survey rough ground','不整地の測量'],moonwalk:['Walk on the Moon','月面を歩く'],workshop:['Seed factories','工場を増やしてみる'],advanced:['A developed base','発展した基地'],
 ready:['Ready for Ryugu','送り出しの準備が整った基地'],arrival:['Above Ryugu','リュウグウの上空'],direct:['Above Ryugu','リュウグウの上空']}
async function launch(plan){
 const trial=trials.some(a=>a.id===plan?.baseStart)
 if(loaded.world&&!trial){pendingLaunch=plan;dialog('replace');return}
 if(plan?.baseStart){
  const screen=$('home')
  if(!screen||screen.inert)return
  screen.inert=true
  if(!manual){
   entering=D(...places[plan.baseStart]||places.advanced)
   loading.open(entering)
   await painted()
  }
  try{
   const base=await startWorld(plan.baseStart)
   if(screen!==$('home')){entering='';loading.close();return}
   loaded={source:SAVE_VERSION,world:base}
   resume()
   paused=true
   trialRun=trial
   save()
   // The card can be read while the base is still being made behind it.
   if(plan.baseStart==='moonwalk'){paused=false;startVRDemo();entering='';preparationMessage()}
   else if(plan.baseStart==='survey'){
    paused=false
    Object.assign(u,{groundTrial:true,inspectFocus:{x:9,y:5,z:.7},az:2.66,alt:.56,dist:innerWidth<innerHeight?24:14,snap:true})
    openFace('groundMap','detail')
   }
   else if(trial){u.first='seed';introduce('guide-seed')}
   readout()
   if(base.ryuguReport)dispatch('ryugu')
  }catch(error){
   screen.inert=false
   entering='';loading.close()
   $('homeStatus').textContent=D('Unable to read the saved base.','基地の保存を読み込めません。')
   console.error(error)
  }
  return
 }
 if(!manual){
  if(entering)return
  loading.open(entering=D('The first landing','最初の着陸'))
  await painted()
 }
 resetConsole()
 sound.start()
 world=markAutoStart(fieldLaunch(init(plan)))
 if(plan?.autoBase===true&&canAutoBase(world)){
  send(world,'autoBase',[true])
  u.autoLanding=!!world.autoBase?.enabled
 }
 control=radioDesk(sound,true,voiceLanguage,world.operator)
 room.reset(control,world.operator);lost.resume(landedAt=performance.now())
 refreshDisplay()
 control.observe(w)
 $('planner')?.remove()
 $('home')?.remove()
 planLanguage=null
 shortFlight=shortOpening&&read('seenOpening',false)
 radioFlight=flightRadio(voiceLanguage)
 preparingFlight=manual?false:'paint'
 showFilm(0)
 paused=false;then=performance.now();saveTime=0
 if(manual)sound.set('flight')
 readout()
 if(manual){stage.draw(w,u,.2);flightSubmitted()}
}
// ---- challenges ----
const editWish=next=>{wish=next;write('challengeWish',wish)}
function playChallenge(id,run){
 const a=challengeOf(id)
 return enter(D(...a.name),async()=>{
  let base
  if(run)base=loadMission(key=>key==='lrfs'+run.v+'.world'?run.text:null).world
  else base=beginChallenge(await positionWorld(a.start),id,wish)
  if(!base)throw Error('The challenge could not be read')
  loaded={source:SAVE_VERSION,world:base}
  resume()
  paused=true
  briefed=false
  // A run that ended already goes on as a base to play with.
  judged=!unsettled(base)
  // The wide view of the base, not the one of the last machine looked at.
  mode('base',true)
  save(true)
  dialog('challengeInfo')
 },{hint:D(...a.aim)})
}
function concludeChallenge(){
 judged=true
 paused=true;warpEnd=null;speed=1;limited=fraction=0
 if(w.challenge.won){
  entry=enterRecord(records,w)
  records=entry.records
  write('challengeRecords',records)
 }
 save(true)
 dialog('challengeResult')
 sound.set(w.challenge.won?'received':'warning')
}
function challengeAction(action,value){
 if(action==='open'){chosenChallenge=value;return dialog('challenge')}
 if(action==='level'||action==='pace'||action==='reset'){
  editWish(action==='level'?freshWish(value,wish):action==='pace'?{...wish,pace:value}:freshWish(wish.preset,{pace:wish.pace}))
  return dialog(action==='reset'?'challengeTune':'challenge')
 }
 if(action==='tune')return dialog('challengeTune')
 if(action==='info')return dialog('challengeInfo')
 if(action==='again')return dialog('challengeAgain')
 if(action==='resume')return runs.run&&playChallenge(runs.run.id,runs.run)
 if(action==='start')return playChallenge(value)
 if(action==='restart'&&world?.challenge){
  // The same difficulty as this run, whatever the sheet was set to since.
  editWish({...readWish(world.realism),pace:world.challenge.pace})
  return playChallenge(world.challenge.id)
 }
 if((action==='leave'||action==='next')&&world?.challenge){
  if(unsettled(world))save(true)
  else runs.clear()
  home()
  if(action==='next'){chosenChallenge=value;return dialog('challenge')}
  return dialog('challenges')
 }
}
// Sliders and boxes of the sheet. The page is not written again while one is
// held, so that the pointer keeps it.
function tuneChallenge(e){
 const {multiplier,feature}=e.target.dataset
 if(multiplier){
  editWish({...wish,multipliers:{...wish.multipliers,[multiplier]:e.target.valueAsNumber}})
  e.target.previousElementSibling.value='×'+e.target.valueAsNumber.toFixed(2)
  if(e.type==='change')dialog('challengeTune')
 }else if(feature&&e.type==='change'){editWish({...wish,[feature]:e.target.checked});dialog('challengeTune')}
}
// ---- system tests with debug saves ----
// Only on a page that serve-vr.mjs --checks serves. The tests, their screens
// and the guide are in checks-ui.mjs. This is what they need from the game.
function openChecks(){
 return checkDesk({D,button,ico,dialog,u,root:H,stage,build:__BUILD_STAMP__,
  get modal(){return modal},get world(){return w&&!inFlight()?w:null},get speed(){return speed},
  get clock(){return w?elapsed(w.t):''},get occupied(){return !!(openDesk()||developer||entering)},
  // The steps are written for the simple screens. The player's own choice
  // comes back when the tests end.
  plain(on){menus=on?'easy':read('menus',plainStart);faceNow=undefined},
  press:carryOut,launch,
  home(){if(!world)loaded=readSlot();home()},
  back(){dialog(vrDemo&&!stage.xr?'vrDemo':'')},
  open:(name,load)=>enter(name,async()=>{
   const text=await load(),key='lrfs'+JSON.parse(text).v+'.world',next=loadMission(k=>k===key?text:null)
   if(!next.world)throw Error('The debug save could not be read')
   loaded=next
   resume()
   save(true)
  })
 })
}
function planFlight(){
 preparingGraphics?.return();preparingGraphics=null;preparationMessage()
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
  get quality(){return u.graphics.preset},chooseQuality:chooseGraphics,fallback:stage.fallback,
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
  windows:{get running(){return liveWindows},set(on){liveWindows=on;write('liveWindows',on)}},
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
// Send only input changes. Releases and stop commands travel over the same
// link as acceleration, so the displayed vehicle can still be moving.
function sampleHeavy(x=0,y=0,cab=u.heavyCab){
 const packet={work:'drive',id:cab.id,throttle:clamp(y,-1,1),turn:clamp(-x,-1,1),lift:cab.lift,spin:cab.spin}
 const unit=w.heavy?.find(t=>t.id===cab.id),boom=unit&&cabPacket(unit,cab,clamp(x,-1,1),clamp(y,-1,1))
 if(boom)Object.assign(packet,{throttle:undefined,turn:undefined,lift:undefined,spin:undefined},boom)
 // The legs of the carrier keep moving until told otherwise, so the drive
 // sticks stay silent meanwhile.
 if(unit?.kind==='carrier'&&cab.spin&&!x&&!y)return ''
 if(unit?.kind==='carrier'&&(x||y))cab.spin=0
 const code=JSON.stringify(packet)
 if(cab.last===code)return ''
 cab.last=code
 const err=command(w,'heavy',[packet])
 if(!err)simulation.invalidate()
 return err
}
function remotePacket(){
 if(!world||u.intro<9)return null
 const p=world.teleop
 if(p.active)return {...pilotFrame(p,world.t),ja,stereo,spacing:p.spacing,onMode:setPilotMode,onInput:directInput,onResume:()=>directInput({resume:true})}
 if(w!==world&&world.downlink)return {...externalFrame(world.downlink,world.t,propagation(p)),ja,cab:u.heavyCab?.id,fov:u.fov,
  report:{...world.downlink.report,realism:w.realism},pan:u.pan,inspectFocus:u.inspectFocus,preview:u.mode==='build'?u.preview:null,frames:p.frames,az:u.az,alt:u.alt,dist:u.dist}
 return null
}
function drawFrame(dt,prepare=false){
 if(u.surveyFocus){
  const camera=surveyCamera(w,u.surveyFocus)
  if(camera)u.inspectFocus=camera.inspectFocus
  else delete u.surveyFocus
 }
 if(u.heavyFocus!=null){
  const t=w.heavy?.find(t=>t.id===u.heavyFocus)
  if(t)u.inspectFocus={x:t.x,y:t.y,z:(t.z??ground(t.x,t.y,w))+({shop:3.5,crane:9,carrier:3.5,paver:2,depot:3,tower:16,passage:1.4,lights:1,home:4,shelter:5,cruiser:2.2}[t.kind]||1.5)}
 }
 if(u.observe?.startsWith('ryugu')){
  const r=w.ryuguReport,m=r?.mission
  if(m)u.ryugu={ja,edgePan,...fieldDesk.display(m,w.t),t:m.phase==='surface'?w.t:Math.min(w.t,(m.phase==='back'||m.phase==='home'?m.back:m.out).end)}
 }
 if(u.walk)u.walk.keys=modal?{}:keys
 if(u.helmet)u.helmet.ja=ja
 if(!modal&&!world.teleop.active&&!u.observe&&u.intro>=9){
  const x=Number(!!(keys[bindings.right]||keys.ArrowRight))-Number(!!(keys[bindings.left]||keys.ArrowLeft))
  const y=Number(!!(keys[bindings.up]||keys.ArrowUp))-Number(!!(keys[bindings.down]||keys.ArrowDown))
  const pos=edgePan&&!u.clean&&(atlas.open?atlas.edge:edge)
  const ex=pos?Number(pos.x>(pos.width??innerWidth)-14)-Number(pos.x<14):0
  const ey=pos?Number(pos.y<14)-Number(pos.y>(pos.height??innerHeight)-14):0
  const dx=(u.mode==='drive'?0:x)+ex,dy=(u.mode==='drive'?0:y)+ey
  if(dx||dy){
   if(atlas.open)atlas.panKeys(dt,dx,dy)
   else displace(panBy(u.az,u.dist,dt,dx,dy))
  }
 }
 u.remote=remotePacket()
 // Pass no simulation object through the remote render path.
 if(prepare)return stage.prepareGraphics(u.remote?null:displayWorld(),u)
 u.walkFraction=fraction
 const projection=stage.draw(u.remote?null:displayWorld(),u,dt)
 flightSubmitted()
 lastProjection=projection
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
  if(settings.kind==='rover'&&w.rovers[0].spec?.camera===false){
   $('roundTrip').textContent=D('Mining rover 01 has no camera','採掘ローバー 01 にカメラがありません')
   return
  }
  const restart=!p.active||['kind','path','delay','processing','relay','minutes'].some(k=>p[k]!==settings[k])
  if(restart&&p.active){recordInput(world,'close',[]);closePilot(world)}
  if(u.observe)mode('base')
  Object.assign(p,settings)
  if(p.delay&&p.path!=='mars'&&!localDesk(world))introduce('guide-delay')
  recordInput(world,restart?'open':'settings',settings)
  if(restart)openPilot(world,p.kind)
  else{transmit(world);p.lastInput=''}
  warpEnd=null;speed=1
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
  else enterHeadset()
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
function selectRover(i,focus=true){
 if(!w.rovers[i])return note(D('No rover at this number.','この番号のローバーはありません。'))
 dialog('')
 delete u.pin
 introduce('guide-rover')
 u.rover=i
 mode('drive',false,focus)
}
function chooseObject(obj,focus=false){
 if(obj?.kind==='mapping'){
  const robot=surveyRobot(w,obj.id)
  if(!robot)return
  const draft=u.groundDraft??={}
  const feed=robot.kind==='feed'
  const point=feed?surveyCamera(w,obj.id).inspectFocus:robot.t
  draft.selected=robot.t.id
  draft.view={x:point.x,y:point.y,span:robot.kind==='pillar'?65:32}
  openFace('groundMap','detail')
  const row=$('groundDesk')?.querySelector(feed?'#gmWorks [data-section="gmUnit'+draft.selected+'"]':'.gmSelected')
  const section=row?.closest('details')
  if(section)section.open=true
  row?.scrollIntoView({block:'center'})
  return
 }
 if(obj?.kind==='heavy'){dispatch('heavy:'+obj.id);return}
 if(obj?.kind==='samplePod'){dispatch('pods:'+obj.id);return}
 const id=machineId(obj)
 if(id?.startsWith('rover'))return selectRover(+id.slice(5),focus)
 if(visibleObjects.some(a=>a.id===id)){
  dialog('');mode('base');delete u.pin
  lost.visit(performance.now(),'machine:'+id)
  u.selected={kind:'equipment',id}
  // The operator describes a machine the first time it is opened.
  const first={hopper:'guide-hopper',sieve:'guide-sieve',furnace:'guide-kiln'}[id]||(id.startsWith('builder')&&'guide-builder')
  if(first)introduce(first)
  if(focus){
   const a=visibleObjects.find(p=>p.id===id)
   delete u.pan
   u.inspectFocus={x:a.x,y:a.y,z:a.z};u.dist=7;u.snap=true
   u.az=clearAzimuth(w,u.inspectFocus,u.az,u.alt,u.dist)
  }
  return
 }
 if(obj?.kind==='driver'){dialog('driver');return}
 const fromPanel=!!modal
 dialog('')
 if(fromPanel||u.mode!=='base'||focus)mode('base',focus)
 u.selected=obj
 if(focus){
  const p=locate(w,obj)
  if(p&&Number.isFinite(p.x)){
   u.inspectFocus={x:p.x,y:p.y,z:p.z}
   const tall=obj.kind==='tower'||obj.kind==='park'
   u.dist=tall?1.85*(p.height+3):obj.kind==='lander'?13:6
   u.alt=tall?.16:.55;u.snap=true
   u.az=clearAzimuth(w,u.inspectFocus,u.az,u.alt,u.dist)
  }
 }
}
function objectFrom(kind,value){
 const id=['line','cell','rover','builder','site','lander','debris'].includes(kind)?Number(value):value
 return kind==='ground'?u.selected:{kind,id}
}
function goPoint(i,p){
 if(!p||![p.x,p.y].every(Number.isFinite))return 'invalid'
 const dest={x:p.x,y:p.y}
 const err=command(w,'target',[i,'point',null,dest],i)
 if(!err){
  u.rover=i;delete u.pin;save();dialog('');if(u.selected?.kind!=='rover')delete u.selected
  const order=++tripOrder
  estimateTrip(w,i,dest,D,text=>{
   if(order===tripOrder&&i===u.rover&&text)note(text,6500)
  })
 }
 return err
}
function assign(i,k){
 if(!canAssign(w,i))return 'busy'
 return goPoint(i,k==='point'?u.selected:k==='ice'?ICE_BASIN:k==='dock'?dock:w.sites.find(s=>s.id===+k))
}
function slot(i,register){
 if(register){
  if(u.mode!=='build'&&(!u.town||u.town.kind==='rooms'))return
  slots[i]=slotToken(u)
  slotDesigns[i]=u.town?{...u.town}:null
  write('slotDesigns',slotDesigns)
  assignment=false;write('slots',slots)
  note(D('Assigned to ','登録 ')+(i+1))
 }else if(permitted(w,slots[i])){
  dispatch(slots[i])
  if(u.town&&slotDesigns[i])Object.assign(u.town,slotDesigns[i],{x:u.town.x,y:u.town.y})
 }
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
 return '<div class="residentActions">'+button('xr','VR')+button('vrWalk',D('Walk in VR · ','VR の歩き方・')+modeName(ja))+
  button('comfort:stereo',D('Stereo','両眼'),v.stereo?'sel':'')+
  button('comfort:step',v.step?D('Stepped','段階表示'):D('Smooth','滑らか'))+
  button('comfort:stable',D('Stable view','揺れ軽減'),v.stable?'sel':'')+
  button('breath:next',D('Breath: ','息：')+{mic:D('microphone','マイク'),auto:D('automatic','自動'),off:D('none','なし')}[breath.state.mode])+
  button('clean',D('Hide HUD','表示を消す'))+button('resetCam',D('Leave view','視点終了'))+'</div>'
}
import {sampleWalk,finishWalk,directionOrder,walkOrder} from './vr-walk.mjs'
function releaseWalk(){
 const e=world?.crew?.eva
 if(e?.phase==='outside'&&u.helmet?.moving&&!e.task&&!e.auto)command(w,'eva',['move',{x:0,y:0}])
 if(u.helmet){u.helmet.moving='';u.helmet.stickWalking=false}
}
function walkInput(ticks){
 const v=u.helmet
 if(developer?.blocked)return releaseWalk()
 if(!v||world.crew?.eva?.phase!=='outside')return
 const held=(a,b)=>Number(!!(keys[a]||keys[b]))
 const x=held('KeyD','ArrowRight')-held('KeyA','ArrowLeft')
 const y=held('KeyW','ArrowUp')-held('KeyS','ArrowDown')
 const direction=directionOrder(u.az+(stage.xr?v.yaw||0:0),x,y,stage.xr?v:null)
 if(stage.xr&&v.tracking){
  const order=!direction&&walkOrder(v,world.crew.eva,u.az,ticks,fraction)
  if(!order)v.tracking.metres=0
  v.tracking.follow=order?.[0]==='walk'
  if(v.gait?.freeze)return releaseWalk()
  if(order){
   if(!command(w,'eva',order)){v.moving=order[0];v.stickWalking=false}
   return
  }
 }
 if(!direction){releaseWalk();return}
 if(developer)developer.replay=null
 const sig=JSON.stringify(direction[1])
 if(v.moving!==sig&&!command(w,'eva',direction))v.moving=sig
 v.stickWalking=!x&&!y&&v.moving===sig&&!world.crew.eva.auto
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
  mode('base');dialog('');warpEnd=null;speed=1
  const [x,y,z]=world.sun.earthDir
  Object.assign(u,{observe:'eva',az:Math.atan2(-x,y),alt:.055,fov:70,snap:true,
   helmet:{ja,stable:read('stable',true),step:read('step',false),stereo:false,
    action:key=>dispatch('suit:'+(key==='part'?(world.crew.eva?.part?'replace':'pickup'):key))}})
  const savedBreath=read('breath','auto')
  breath.set(vlogOnly&&savedBreath==='mic'?'auto':savedBreath)
  refreshDisplay()
  if(!stage.xr)queueGraphics(D('Outside in the spacesuit','宇宙服で外へ'))
  // With a headset connected, get its picture ready before it is put on.
  const suit=u.helmet
  navigator.xr?.isSessionSupported?.('immersive-vr').then(ready=>{
   if(ready&&u.helmet===suit){suit.headset=true;queueGraphics(D('Outside in the spacesuit','宇宙服で外へ'))}
  }).catch(()=>{})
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
function visitWork(item){
 workOpen=false
 atlas.toggle(false)
 if(!item)return
 if(item.type==='broken'&&item.id==='driver'){dialog('driver');return}
 if(Number.isFinite(item.x)&&Number.isFinite(item.y)){
  // A rover may already be on its next assignment. Show the reported
  // location of the completed job, not a live vehicle or its destination.
  chooseObject({kind:'ground',x:item.x,y:item.y},true)
  return
 }
 if(item.type==='ryuguUpdate'||item.type==='contractPaid'&&item.id.startsWith('ry')){
  dispatch(w.ryuguReport?.mission.phase==='surface'?'ryView:ryuguMap':'ryugu')
  return
 }
 const where=item.type==='contractPaid'?noticeRows(w,[]).find(row=>row.c?.id===item.id)?.where:item.where
 if(u.observe)mode('base',true)
 dispatch('jump:'+(where||'base:base'))
}
function dispatch(key){
 if(checks){
  if(key.startsWith('check:'))return checks.action(...key.slice(6).split(':'))
  checks.press(key)
 }
 const before=deepLink
 deepLink=key.includes(':')&&!key.startsWith('easy:')
 try{return carryOut(key)}
 finally{deepLink=before}
}
// Open a window on one of its two sides.
function openFace(key,face){
 const page=pageOf(key)
 if(page&&modal===key&&faceOf(page)!==face)return easyAction('face',face)
 if(page)faceNow={page,face}
 dispatch(key)
 const root=$('modal').firstElementChild
 if(root)root.scrollTop=0
}
// The simple or the detailed screens, for the whole game.
function setMenus(value){
 if(value!=='easy'&&value!=='detail')return
 menus=value;faceNow=undefined;write('menus',menus)
 for(const entry of historyStack)entry.face=''
 if(modal)return dialog(modal)
 if(!w||inFlight())return
 readout()
 note(menus==='easy'?D('Simple screens. Choose a job, and Earth Control gives the orders.','「かんたん」にしました。やりたいことを選ぶと、管制室が進めます。'):
  D('Detailed screens. Every machine and figure is under your control.','「詳細」にしました。設備や数値を、自分で細かく決められます。'),4000)
}
function easyAction(action,value,id){
 if(!action){
  dialog('easy')
  return
 }
 if(action==='open')return openFace(value,'easy')
 if(action==='face'){
  // Beside the view of Ryugu the same choice belongs to the robot's desk.
  const page=windowPage(modal)||(u.observe==='ryugu'?'ryugu':'')
  if(!page)return
  if(!modal){faceNow={page,face:value};return readout()}
  // The other screen of the subject. Back leads to this one again.
  const last=historyStack.at(-1),root=$('modal').firstElementChild
  if(last?.modal===modal&&last.face===value)return back()
  historyStack.push({modal,ryTab,face:faceOf(page),sections:expanded(root),scroll:root.scrollTop,values:[]})
  faceNow={page,face:value}
  dialog(modal)
  $('modal').firstElementChild.scrollTop=0
  return
 }
 if(action==='stop'){
  const order=leaveOff(world,value)
  if(order)send(world,...order.do)
  note(D('Stopped: ','やめました：')+taskTitle(value,ui()))
 }else if(action==='start'&&!runsOf(world).some(r=>r.id===value)){
  steered=undefined
  const {blocked,answer}=entrust(world,w,value,easyContext(w,easyView()))
  if(blocked||answer.done)note(D(...(blocked||answer).say),6000)
  else{
   note(D('Leave it to us: ','おまかせを始めました：')+taskTitle(value,ui()),5000)
   easyAt=0;easyStep()
  }
 }
 save()
 refreshDisplay()
 if(modal)dialog(modal)
 else readout()
}
// Give the next order of the running jobs. Only between two batches, and never
// for more than a few percent of the time.
let easyAt=0,steered
function easyStep(){
 const start=performance.now()
 if(!world||inFlight()||start<easyAt||!runsOf(world).length)return
 const {events,run,order}=automate(world,w,easyView())
 if(run){
  answered(world,w,run,order,send(world,...order.do))
  simulation.invalidate()
 }
 for(const e of events){
  note((e.ok?'✓ ':'× ')+taskTitle(e.id,ui())+(e.say?'　'+D(...e.say):''),6000)
  sound.set('received')
 }
 if(run||events.length)saveDue=true
 const end=performance.now()
 easyAt=end+Math.max(50,15*(end-start))
}
// Built on first use, behind the loading screen. Nothing of the mission goes in.
async function openYard(){
 if(yard||w)return
 const mine=yard={active:true,tick(){if(!stage.setAnimationLoop)requestAnimationFrame(loop)},key(){},action(){},stop(){}}
 const title=D('Earth test yard','地球の試験場')
 preparingGraphics?.return();preparingGraphics=null
 loading.open(title,{scene:'yard'});made('yard')
 $('home').inert=true
 const back=()=>{
  if(yard!==mine)return
  yard=null;then=performance.now()
  if(__QA__)delete globalThis.yardLab
  $('home').inert=false
  $('home').querySelector('[data-key=testyard]')?.focus({preventScroll:true})
  preparationMessage()
  homeSamples=stage.rays?.admitted?60:1
 }
 try{
  await painted()
  const {mountYard}=await import('./earth-lab.mjs')
  const lab=await mountYard({ja,graphics:u.graphics,close:back,progress:part=>{made('yard',part,1);loading.tick()}})
  if(__QA__)globalThis.yardLab=lab
 }catch(error){
  console.error(error);back()
  const line=$('home')?.querySelector('[data-key=testyard] small')
  if(line)line.textContent=D('It could not be opened. It needs WebGL 2.','開けませんでした。WebGL 2 が必要です。')
 }
 loading.close()
}
// Every button and shortcut ends here. key is "cmd:value:more". Screens of the
// title and the opening are handled first, then the groups of buttons below.
// To find what a button does, search for cmd==='name'.
function carryOut(key){
 if(developer)return
 if(!w&&!openDesk()&&(key==='future'||key==='trial'||key==='arrival'||key==='cinematic'&&stage.excursion)){
  preparingGraphics?.return();preparingGraphics=null;preparationMessage()
  // The title mixer stops ticking for the whole visit. End any old radio line first.
  if(key==='arrival'||key==='cinematic')sound.silence()
  if(key==='cinematic')return visitDesk.action(key)
  return key==='future'?tourDesk.action():visitDesk.action(key==='arrival'?'arrive':undefined)
 }
 const desk=openDesk()
 if(desk){
  if(desk===constructionDesk)return key.startsWith('project:')&&desk.action(key.slice(8))
  if(key.startsWith(desk===visitDesk?'trial:':'future:'))return desk.action(key.slice(key.indexOf(':')+1))
  if(desk===visitDesk&&key.startsWith('vrWalk:')){chooseWalk(key);dialog('trial')}
  if(key==='close'){if(desk.entered)desk.action('date-close');else{desk.stop();home()}}
  return
 }
 if(key==='debug')return openDeveloper()
 exited=false
 sound.start()
 sound.set('select')
 if(key==='startSettings'||(key==='settings'&&(!w||inFlight())))return dialog('startSettings')
 if(key==='settingsMore'||key.startsWith('settingsMore:')){
  settingsTab=key.slice(13)||settingsTab
  dialog('settingsMore')
  $('modal').firstElementChild.scrollTop=0
  return
 }
 if(key.startsWith('easy:default:'))return setMenus(key.slice(13))
 if(key==='shortOpening'){
  shortOpening=!shortOpening;write('shortOpening',shortOpening)
  return dialog(modal)
 }
 if(key==='resume')return loaded.world&&enter(D('Your base','保存した基地'),resume)
 if(key==='homePage'||key.startsWith('homePage:'))return $('home')&&turnTitle(key.slice(9))
 if(key==='luna')return dialog('luna')
 if(key==='testyard')return openYard()
 if(key==='challenges')return runs.ready.then(()=>dialog('challenges'))
 if(key.startsWith('challenge:'))return challengeAction(...key.split(':').slice(1))
 if(key==='liftoff')return launch()
 if(key.startsWith('startBase:'))return launch({baseStart:key.split(':')[1]})
 if(key==='confirmLaunch'){
  const plan=pendingLaunch
  pendingLaunch=undefined;loaded.world=null
  dialog('');launch(plan);return
 }
 if(key==='planFlight')return planFlight()
 if((!w||inFlight())&&key==='close')return dialog('')
 if((!w||inFlight())&&key==='back')return back()
 if(key.startsWith('vrWalk:')){chooseWalk(key);return dialog(modal)}
 if(!w&&!/^(lang|graphics|gPreset:|textSize:|full|back$)/.test(key))return
 if(key.startsWith('vrDemo:'))return vrDemoAction(key.slice(7))
 if(key==='vrWalk')return dialog('vrWalk')
 if(key.startsWith('breath:'))return chooseBreath(key.slice(7))
 if(key==='seedHelp'){seedHidden=!seedHidden;write('seedHidden',seedHidden);return dialog('production')}
 if(key.startsWith('seedWhere:'))return showSeed(key.slice(10))
 invalidateBatch()
 const [cmd,value]=key.split(':')
 if(cmd==='easy'&&w&&!inFlight())return easyAction(value,key.split(':')[2])
 if(cmd==='detail'&&w&&!inFlight())return openFace(key.slice(7),'detail')
 if(['advise','rotate','shape','kit','d','cell','next','prev','adjust','anchor'].includes(cmd))delete u.detached
 if(cmd==='menu')return dialog('menu')
 if(cmd==='project'&&canPlan()){
  supplyPlan='standard'
  return dialog('confirm-project')
 }
 if(cmd==='projectPlan'&&modal==='confirm-project'&&!world.project&&Object.hasOwn(projectPlans,value)){
  supplyPlan=value
  return dialog('confirm-project')
 }
 if(cmd==='projectStart'&&modal==='confirm-project'&&canPlan()&&projectReady(world)){
  return showProject(supplyPlan)
 }
 if(cmd==='autoBase'){
  if(!canAutoBase(world)||!['start','stop'].includes(value))return
  const start=value==='start',issue=command(w,'autoBase',[start])
  if(!issue){
   delete u.autoLanding
   if(start&&u.first===true)u.first=false
   save()
   refreshDisplay()
   if(modal==='menu')dialog('menu')
  }
  return finish(issue)
 }
 if(cmd==='continue'){paused=false;return dialog('')}
 if(cmd==='store')return saveFromMenu()
 if(world?.challenge&&['store','load','save','reset','restart'].includes(cmd))return finish()
 if(['load','title','quit'].includes(cmd))return !world?.challenge&&unsaved()?dialog('confirm-'+cmd):leaveMission(cmd)
 if(cmd==='confirm'||cmd==='discard')return leaveMission(value||cmd,cmd==='discard')
 if(cmd==='guide')return dialog('guide')
 if(flightButtons.some(group=>group(cmd,value,key)))return
 if(!w||inFlight())return
 if(w.tip&&['collect','gather','rock','grade','gradeStart','auto','assemble','order'].includes(cmd)){dialog('');note(txt('down'));finish()}
 else if(!surfaceButtons.some(group=>group(cmd,value,key)))finish()
}
// Explains a refusal and brings the texts up to date. Always true, so that a
// group can end with it.
function finish(err=''){
 if(err){note(txt(err));turnedDown(txt(err))}
 if(!modal&&(world?.radio?.queue.length||world?.uplink?.length))save()
 readout()
 return true
}
// The groups of buttons. A group returns false for a name that is not its own,
// and true once the button is dealt with. The first groups also work during the
// flight. The order matters only where two groups share a name: rotate and place
// go to the town plan before the frame, stop:value is an option while plain stop
// halts a rover, and spaceport without a value only opens its window.
const flightButtons=[displayButtons,guideButtons,findButtons,driveButtons,switchButtons]
const surfaceButtons=[missionButtons,watchButtons,townButtons,ryuguButtons,routeButtons,
 supplyButtons,factoryButtons,energyButtons,fleetButtons,groundButtons,
 serviceButtons,buildButtons,placeButtons,windowButtons]
// Language, text size, screen and graphics. These also work on the title.
function chooseGraphics(value){
 slow=false
 if(value==='auto'&&!stage.fallback){
  selectProfile(preset('high',true),false)
  measureGraphics()
  // A reload at the title must keep Auto and still measure the first surface.
  write('graphics',{...u.graphics,measure:true})
 }
 else if(graphicsLevels.includes(value))selectProfile(preset(value))
}
function displayButtons(cmd,value){
 if(cmd==='lang'){
  sound.silence()
  ja=!ja;write('ja',ja)
  if(!w){if($('planner'))planLanguage?.();else{const page=homePage;home();if(page)turnTitle(page)}document.documentElement.lang=ja?'ja':'en';dialog('startSettings')}
  else{
   if(u.pin?.id){
    const area=u.pin.id.startsWith('area')
    const pin=possibilities(w,u.rover,ui()).find(p=>area?p.id.startsWith('area')&&p.x===u.pin.x&&p.y===u.pin.y:p.id===u.pin.id)
    if(pin)u.pin={...u.pin,id:pin.id,name:pin.name,help:pin.help}
   }else if(u.pin)dispatch('pinDock')
   if(modal)dialog(modal)
  }
  $('toast').hidden=true;$('graphicsAlert').textContent=graphicsReason()
 }
 else if(cmd==='textSize'){textSize=+value;write('textSize',textSize);applySize();dialog(modal)}
 else if(cmd==='full'){
  const change=document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen()
  change.catch(()=>{if($('gCurrent'))$('gCurrent').textContent=D('Full screen unavailable','全画面表示を利用できません')})
 }
 else if(cmd==='graphics')dialog(cmd)
 else if(cmd==='gPreset'){
  chooseGraphics(value)
  dialog('graphics')
 }
 else if(cmd==='clean'){if(modal)dialog('');clean(!u.clean)}
 else return false
 return finish()
}
// Mission Control and the first steps.
function guideButtons(cmd,value,key){
 if(cmd==='call'||cmd==='ask'){
  const now=performance.now(),ctx={...guideContext(now),bus:rates(w)},action=key.slice(4),step=room.step
  if(cmd==='call')room.call(w,ctx,now)
  else if(action==='where'){if(step)showAdvice(step)}
  else if(action==='open'){if(step?.open){openAdvice(step);return true}}
  else room.press(action,w,ctx,now)
 }
 else if(cmd==='guideMode'){
  const list=Object.keys(guideModes)
  guideMode=list[(list.indexOf(guideMode)+1)%list.length];write('guideMode',guideMode)
  if(modal)dialog(modal)
 }
 else if(cmd==='firstSteps'){u.first=u.mouseHelp=true;delete u.pin;mode('base');dialog('')}
 else if(cmd==='hideFirst')u.first=false
 else if(cmd==='hideMouse')u.mouseHelp=false
 else if(cmd==='tutorial')dialog('tutorial')
 else if(cmd==='skip'||cmd==='begin')beginSurface()
 else return false
 return finish()
}
// Finding things: the map, pins and what is selected. key() in here is the helper
// that names a shortcut, so there is no parameter of that name.
function findButtons(cmd,value){
 if(cmd==='where'){
  const frame=value==='build'&&w.cells[0]
  const p=frame||visibleObjects.find(a=>a.id===value)
  if(p){
   dialog('');atlas.toggle(false);mode('base',true)
   u.pin={x:p.x,y:p.y,id:value,name:frame?D('Frame','フレーム'):p.name,cmd:frame?'m:build':'machine:'+value,help:frame?D('Select Build to preview a frame.','建設でフレームを予告できます。'):p.description}
   u.inspectFocus={x:p.x,y:p.y,z:p.z};u.dist=10;u.snap=true
  }
 }
 else if(cmd==='atlas'){
  dialog('')
  if(u.mode==='build')mode('base')
  atlas.toggle()
  if(atlas.open&&u.pin&&!u.pin.id?.startsWith('area'))atlas.focus(u.pin)
 }
 else if(cmd==='pin'){
  const pin=possibilities(w,u.rover,ui()).find(a=>a.id===value)
  if(pin?.id.startsWith('area')){
   dialog('')
   if(u.mode==='build')mode('base')
   delete u.selected
   u.pin=pin
   atlas.focus(pin,pin.span)
  }else if(pin){
   dialog('');mode('base',true);u.pin=pin
   u.inspectFocus={x:pin.x,y:pin.y,z:visibleObjects.find(a=>a.id===pin.id)?.z??ground(pin.x,pin.y,w)+.5}
   Object.assign(u,{dist:12,alt:.76,snap:true})
  }
 }
 else if(cmd==='pinDock'){
  delete u.selected
  u.pin={...dock,name:D('Unloading position','砂を降ろす位置'),cmd:'rover:'+u.rover,
   help:D('Select the loaded rover. ','砂を積んだローバーを選び、')+key('unload')+D(' drives here, aligns and tips the tray.',' でこの位置まで走り、荷台の向きを合わせて砂を降ろします。')}
 }
 else if(cmd==='unpin'){delete u.pin;control.input(performance.now())}
 else if(cmd==='machine')chooseObject({kind:'equipment',id:value})
 else if(cmd==='findMachine')chooseObject({kind:'equipment',id:value},true)
 else if(cmd==='details35'){
  if(u.selected)delete u.selected
  else u.selected={kind:'rover',id:u.rover}
 }
 else if(cmd==='track01'){u.follow=true;delete u.pan;delete u.inspectFocus;delete u.selected;Object.assign(u,{dist:9,alt:.7})}
 else return false
 return finish()
}
// Orders to the rover at hand: where to go, its tools, taught routes.
function driveButtons(cmd,value,key){
 const vehicle=w?.rovers[u.rover]
 let err=''
 if(cmd==='helm'||cmd==='rover')selectRover(cmd==='helm'?u.rover:+value)
 else if(cmd==='surveyView'){
  const target=key.slice('surveyView:'.length),camera=surveyCamera(w,target,innerWidth/innerHeight)
  if(!camera)return finish('missing')
  dialog('');mode('base',true)
  Object.assign(u,camera,{surveyFocus:target})
 }
 else if(cmd==='heavyView'||cmd==='heavyDrive'){
  const t=w.heavy?.find(t=>t.id===+value)
  if(!t)return finish('missing')
  const shop=fixed(t)
  if(cmd==='heavyView'){
   dialog('');mode('base',true)
   Object.assign(u,{heavyFocus:t.id,dist:{shop:33,crane:44,carrier:24,paver:21,depot:40,tower:64,passage:12+(t.width||0)+(t.depth||0),lights:90,home:26,nuclear:34,fusionLab:20,heliumMill:30,fusionPlant:62,shelter:40+10*((t.units||1)-1),cruiser:16}[t.kind]||17,az:.77+(t.a||0),alt:.32,snap:true})
  }else{
   if(!t.ready||shop||world.teleop.active||u.heavyCab)return finish('busy')
   const restore={az:u.az,alt:u.alt,dist:u.dist,fov:u.fov,pan:u.pan,inspectFocus:u.inspectFocus,heavyFocus:u.heavyFocus}
   const cab={id:t.id,lift:t.lift>.5?1:0,spin:0,restore}
   err=sampleHeavy(0,0,cab)
   if(!err){
    dialog('');mode('base',true)
    Object.assign(u,{heavyCab:cab,observe:'heavy',az:0,alt:.32,dist:24,fov:67,snap:true})
    speed=1;warpEnd=null;save()
   }
  }
 }
 else if(cmd==='heavyTool'&&u.heavyCab){
  const cab=u.heavyCab
  if(value==='ahead')Object.assign(u,{az:0,alt:.32,fov:67})
  else{
   const unit=w.heavy?.find(t=>t.id===cab.id)
   if(value==='hitch'||value==='release'){
    err=command(w,'heavy',[{work:value,id:cab.id}])
    cab.last=null
    if(!err)simulation.invalidate()
   }else if(value==='mode'){cab.boom=!cab.boom;cab.spin=0}
   else if(value==='lift')cab.lift=1-cab.lift
   else{
    const spin=value==='dig'?1:value==='dump'?-1:0
    cab.spin=spin===cab.spin?0:spin
    if(unit?.kind==='carrier'){
     err=command(w,'heavy',[cab.spin?{work:'height',id:cab.id,h:cab.spin>0?CARRIER.low:CARRIER.high}:{work:'stop',id:cab.id}])
     cab.last=null
     if(!err)simulation.invalidate()
    }
   }
   const [x,y]=steeringAxes()
   err||=sampleHeavy(x,y)
   if(!err)save()
  }
 }
 else if(cmd==='heavyExit'&&u.heavyCab){
  const {id,restore}=u.heavyCab
  mode('base',true)
  Object.assign(u,restore)
  return dispatch('heavy:'+id)
 }
 else if(cmd==='menuOrder'){
  const point=u.menuPoint
  closeMenu()
  if(value!=='cancel'&&point)issueOrders(()=>({kind:value,...point}))
 }
 else if(cmd==='cancelOrder'){
  err=command(w,'field',[+value,{kind:'cancel',seq:+key.split(':')[2]}],+value)
  if(!err)save()
 }
 else if(cmd==='teachMenu'||cmd==='pointForm')dialog(cmd)
 else if(cmd==='teach'){
  err=command(w,'teach',[value],Number(value.match(/\d+$/)?.[0]??w.teaching?.recording?.i??u.rover))
  dialog('');if(!err)save()
 }
 else if(cmd==='point'){
  if(value==='xy'&&(!$('to-x').reportValidity()||!$('to-y').reportValidity()))return true
  const p=value==='xy'?{x:$('to-x').valueAsNumber,y:$('to-y').valueAsNumber}:dock
  err=goPoint(u.rover,p);dialog('')
  if(err==='blocked'){note(D(...routeReason(w,vehicle,p)));err=''}
 }
 else if(cmd==='tool'||cmd==='collect'||cmd==='unload'){
  if(!vehicle||u.mode!=='drive'||onSupplyRun(vehicle))return true
  err=cmd==='tool'?command(w,'tool',[u.rover,value],u.rover):command(w,'operate',[u.rover,cmd==='collect'?'cut':'unload'],u.rover)
  err=toolIssue(err,cmd==='tool'?value:cmd==='collect'?'cut':cmd,vehicle)
  if(!err&&cmd!=='tool')control.dismiss('guide-first')
  if(!err){if(value==='dump')sound.set('tip');save()}
 }
 else return false
 return finish(err)
}
// Switches and priorities of the power panel.
function switchButtons(cmd,value){
 let err=''
 if(cmd==='supplySwitch'||cmd==='rank'){
  const {rank,when}=rule(w,value)
  err=command(w,'configure',[value,cmd==='rank'?(rank+1)%3:rank,cmd==='rank'?when:when==='off'?'all':'off'],value.startsWith('rover')?+value.slice(5):null)
  if(!err&&cmd==='supplySwitch'&&value==='sieve'&&when==='off'&&w.raw)introduce('lesson-12')
  save()
 }
 else if(cmd==='sieveOn'){
  err=command(w,'configure',['sieve',rule(w,'sieve').rank,'all'])
  save()
 }
 else if(cmd==='serviceArray'){err=command(w,'serviceArray',[!w.serviceIsolated]);save()}
 else if(cmd==='switchGenerator'||cmd==='isolate'){
  err=cmd==='isolate'?command(w,'isolateBattery',[!w.batteryIsolated]):command(w,'onboardOff',[!w.onboardOff])
  save()
 }
 else return false
 return finish(err)
}
// Time, saving, the mode and the options.
function setClockSpeed(value){
 warpEnd=null;speed=value;limited=0;paused=false;then=performance.now()
}
function missionButtons(cmd,value,key){
 if(cmd==='close')dialog('')
 else if(cmd==='pause'){paused=!paused;if(paused)save();else then=performance.now()}
 else if(cmd==='speed'&&SPEEDS.includes(+value))setClockSpeed(+value)
 else if(cmd==='m'){
  dialog('');mode(value,value==='base')
  if(value==='build'&&u.pin?.placement)Object.assign(u,u.pin.placement)
  delete u.pin;joy=[0,0]
 }
 else if(cmd==='resetCam'){mode('base',true);dialog('')}
 else if(cmd==='save'){save(false,true);paused=true;dialog('');note(stored?D('Mission saved','保存しました'):D('Storage unavailable','保存先にアクセスできません'))}
 else if(cmd==='restart'){
  // A hidden restart button can retain keyboard focus until the next paint.
  document.activeElement?.blur()
  tier='small';items={};supplyDesigns=[];impact=regional=false;point={x:16,y:-4};dialog('');paused=false;speed=1;limited=fraction=0;mode('base');Object.assign(u,{sel:0,k:'',shape:'frame',tie:false,metal:'',dir:0,h:1,who:-1,snap:true})
  loaded.unavailable=null
  loaded.world=null;write('migrated'+(SAVE_VERSION-1),true);write('world',null)
  home()
  return true
 }
 else if(cmd==='rebind'){capture=key.slice(7);dialog('keys')}
 else if(cmd==='defaults'){bindings={...defaults};capture='';write('bindings',bindings);dialog('keys')}
 else if(cmd==='liveWindows'){liveWindows=!liveWindows;write('liveWindows',liveWindows);dialog('settings')}
 else if(cmd==='edgePan'){edgePan=!edgePan;write('edgePan',edgePan);dialog('settings')}
 else if(cmd==='stop'&&value){stopOff[value]=!stopOff[value];write('stopOff',stopOff);dialog('stopOptions')}
 else return false
 return finish()
}
// Moving the view to something, and the list of finished work.
function watchButtons(cmd,value,key){
 if(cmd==='inspect'||cmd==='locate'||cmd==='jump'){
  const id=key.split(':')[2]
  if(cmd==='jump'&&[...crewTabs,'earth','crater','survey','metals'].includes(value)){
   if(value==='crater'&&!inField(w.impacts[id]?.x,w.impacts[id]?.y))dispatch('survey:'+id)
   else dispatch(key.slice(5))
   return true
  }
  let obj=objectFrom(value,id)
  if(cmd==='jump'&&['cell','rover','debris','lander'].includes(value)&&!locate(w,obj)){
   obj={kind:'base',id:'base'}
   note(D('Subject no longer present. Showing base.','対象が現存しないため基地を表示します。'))
  }
  chooseObject(obj,cmd!=='inspect')
 }
 else if(cmd==='deselect')deselect()
 else if(cmd==='workList')workOpen=!workOpen
 else if(cmd==='workVisit')visitWork(world.completions[+value])
 else if(cmd==='workClear'){
  world.completions.length=0
  workOpen=false;save()
 }
 else if(cmd==='look')look(value)
 else if(['pilot','lab','pilotApply','viewMode','overlay','cycleModel','resumePilot','waypoint','brake','pilSpeed','stereo','xr','leavePilot'].includes(cmd))pilotAction(cmd,value)
 else if(cmd==='lander'||cmd==='truck'){
  dialog('');mode('base',true)
  if(cmd==='lander'){
   u.supply=+value
   u.dist=11.25*flights[(w.landers[u.supply]||w.order).tier].scale
  }else{u.truck=+value;u.dist=6}
  u.az=2.27;u.alt=.5
 }
 else if(cmd==='crater'){
  const h=value==null?w.order?.stage:w.impacts[+value]
  if(h){dialog('');focusImpact(h)}
 }
 else if(cmd==='metalView'){
  chooseObject({kind:'equipment',id:value},true)
  Object.assign(u,demoId(value)?{az:0,alt:.1,dist:bench(value).distance,snap:true}:
   {az:.3,alt:.22,dist:value==='mre'?1.85:1.5,snap:true})
 }
 else if(cmd==='watchDriver'&&w.driver){
  outpost(w.driver,'driver');Object.assign(u,{az:2.4,dist:27})
 }
 else if(cmd==='watchReceiver'&&receivers(w.driver)[+value]){
  outpost(receivers(w.driver)[+value],'receiver');Object.assign(u,{az:.7,alt:.42,dist:92})
 }
 else if(cmd==='watchService'){
  dialog('');mode('base',true)
  const arm=w.maintenance?.active?.actor.startsWith('builder')
  Object.assign(u,{service:true,snap:true,dist:arm?2.4:4.5,alt:arm?.47:.52,az:arm?-.24:-.45})
 }
 else if(cmd==='watchIce')outpost(value==='near'?NEAR_ICE:ICE_BASIN,'ice')
 else if(cmd==='watchReactor'&&w.fission)outpost(w.fission,'fission')
 else if(cmd==='watchLanding')outpost({x:$('land-x').valueAsNumber,y:$('land-y').valueAsNumber},'supply')
 else if(cmd==='watchRack'){dialog('');mode('base',true);Object.assign(u,{rack:true,az:.15,alt:.1,dist:2.6,snap:true})}
 else if(cmd==='watchPort'){dialog('');mode('base',true);Object.assign(u,{port:true,az:2.55,alt:.42,dist:10,snap:true})}
 else return false
 return finish()
}
// Homes, halls and the people in them.
function townButtons(cmd,value,key){
 let err=''
 if(['residents','protection','suit','helmet','comfort','watchCrew'].includes(cmd))residentAction(cmd,value,key.split(':')[2])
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
 }
 else if(cmd==='walk'){
  dialog('');mode('base')
  const h=w.habitats.find(a=>a.id===+value),peer=w.habitats.find(a=>a.id===h?.doors.find(d=>d.open)?.to)
  const surface=shaft(h)&&key.split(':')[2]==='surface'
  const az=shaft(h)?(outerFace(h,w.habitats)+(surface?1:-1))*Math.PI/2:peer?Math.atan2(h.x-peer.x,peer.y-h.y):0
  Object.assign(u,{observe:'walk',walk:{id:+value,surface},az,alt:surface?.59:.08,fov:76,snap:true})
 }
 else if(u.town&&(cmd==='townTurn'||cmd==='rotate'))u.town.rot=(u.town.rot+1)%4
 else if(u.town&&cmd==='townSave'){
  err=command(w,'blueprint',[{...u.town}])
  if(!err){save();note(D('Blueprint submitted','青写真の保存を指示'))}
 }
 else if(u.town&&(cmd==='townLay'||cmd==='place')&&u.town.kind!=='rooms'){
  const p=u.town
  err=command(w,'town',[{...p}],0)
  if(!err){
   if(p.chain){
    advanceDraft(w,p)
   }
   save()
  }
 }
 else if(cmd==='patchDelivery'||cmd==='sealDelivery'){
  const h=w.habitats.find(h=>h.id===+value)
  if(h)err=command(w,'town',[{kind:cmd==='sealDelivery'?'deliverSeals':'resupplyPatch',x:h.x,y:h.y}],0)
  if(!err)save()
 }
 else if(cmd==='transfer'){
  const get=k=>Number(document.querySelector('.stock27 [name="'+k+'"]').value)
  const a=[...w.buildings,...w.habitats].find(b=>b.id===get('storeId'))
  if(a)err=command(w,'town',[{kind:value,x:a.x,y:a.y,processor:get('processor'),precision:get('precision')}],0)
  if(!err){dialog('');save()}
 }
 else if(cmd==='habControl'){
  err=command(w,'habitat',JSON.parse(key.slice('habControl:'.length)))
  if(!err)save()
 }
 else return false
 return finish(err)
}
// The flight to Ryugu and its robots.
function ryuguButtons(cmd,value){
 let err=''
 if(cmd.startsWith('ry')&&fieldDesk.act(cmd,value)){
  // Unsent edits belong to the remote inspector.
 }
 else if(cmd==='ryScroll'){
  const target={craft:'.ryCraft',compare:'.ryCompare',quote:'.rySplit',plot:'.ryPlots',site:'#rySite'}[value]
  if(target)$('modal').querySelector(target)?.scrollIntoView({block:value==='site'?'center':'start'})
 }
 else if(cmd==='ryExit'){
  ryTab=null;dialog('earth')
 }
 else if(cmd==='ryugu'){
  ryDraft??=newDraft(w.t)
  ryDraft.relay=false
  ryTab=w.ryuguReport?'status':'out'
  introduce('guide-ryugu-route')
  dialog('earth')
  $('modal').firstElementChild.scrollTop=0
 }
 else if(['ryTab','ryRoute','ryPick','ryPreset','ryTier'].includes(cmd)){
  delete ryDraft.issue
  if(cmd==='ryTab'){ryTab=value;ryDraft.epoch=null}
  if(cmd==='ryRoute')ryDraft.route=value
  if(cmd==='ryTier'){
   ryDraft.autoTier=value==='auto'
   if(!ryDraft.autoTier)ryDraft.tier=value
  }
  if(cmd==='ryPreset')Object.assign(ryDraft,craftDraft(value))
  if(cmd==='ryPick'){
   const [day,days,back]=value.split(',').map(Number)
   Object.assign(ryDraft,back?{backDay:day,backDays:days}:{day,days})
   centreChart(ryDraft,back,day,days)
   ryDraft.epoch=day*86400
  }
  dialog('earth')
  if(cmd==='ryTab')$('modal').firstElementChild.scrollTop=0
  if(cmd==='ryPick'){
   const graph=$('ryDates')
   if(graph)graph.parentElement.scrollIntoView({block:'start'})
   else $('modal').firstElementChild.scrollTop=0
  }
 }
 else if(cmd==='ryDo'){
  const {day,days,g,route,craft,brace,braces,reserve,gear,mirror,backDay,backDays,grams,x,y}=ryDraft
  const tier=route==='earth'?launcherOptions(w,ryDraft).tier:ryDraft.tier
  const o=value==='return'?{day:backDay,days:backDays,kg:grams/1000,site:{x,y}}:
   {day,days,tier,g,route,craft:{...craft},brace,braces,reserve,gear,mirror}
  const issue=command(w,'ryugu',[value,o])
  ryDraft.issue=issue
  if(!issue){
   const remote=world.radio&&!localDesk(world)
   if(value!=='hold'&&!remote)ryTab='status'
   ryDraft.relay=null
   if(remote){
    const link=radioStatus(w)
    ryDraft.relay={action:value,receive:link.mbps?world.t+link.delay:null}
   }
   save()
  }
  dialog('earth')
  $('modal').firstElementChild.scrollTop=0
 }
 else if(cmd==='ryView'&&w.ryuguReport){
  dialog('');mode('base',true)
  Object.assign(u,{observe:value,ryuguViewId:(u.ryuguViewId||0)+1,az:0,alt:0,fov:42,snap:true})
 }
 else if(cmd==='ryWarp'&&Number.isFinite(+value)&&+value>world.t){
  dialog('');warpEnd=Number(value);speed=1000000;limited=fraction=0;paused=false;then=performance.now()
 }
 else if(cmd==='ryTake'){
  const [id,i]=value.split(',').map(Number)
  err=command(w,'collectPod',[id,i],i)
  dialog('')
  if(!err){
   if(!u.observe||u.observe.startsWith('ryugu')){mode('base',true);u.truck=i;u.dist=6}
   save()
   note(delaySeconds(w)?D('Pickup request sent to the Moon.','運搬の指示を月へ送りました。'):
    D('Mining rover ','採掘ローバー ')+two(i+1)+D(' assigned. Run the clock to watch the pickup.',' に運搬を指示しました。時間を進めると動きます。'),4800)
  }
 }
 else if(cmd==='ryHome'&&w.ryuguLog?.landings?.length){
  dialog('');mode('base',true)
  const {x,y}=findPod(w,+value)||w.ryuguLog.landings.at(-1)
  Object.assign(u,{inspectFocus:{x,y},alt:.42,az:.75,dist:2.8,snap:true})
 }
 else return false
 return finish(err)
}
// The mass driver, and drawing and running lines: cables, pipes, roads.
function routeButtons(cmd,value,key){
 let err=''
 if(cmd==='driver'){
  if(value)shotSettings={target:value}
  else if((shotSettings.target??'test')==='test'&&!testAgain){
   // Tested once: go on to real shots, unless the player asks for a test.
   const last=w.driver?.last?.target
   if(last&&last!=='test')shotSettings={target:last}
   else if(w.driver?.tested)shotSettings={target:'surface'}
  }
  dialog('driver')
 }
 else if(cmd==='shot'){
  err=command(w,'driver',[value,{...shotSettings}])
  if(!err)save()
  dialog(err||w.radio||value==='fire'||value==='repeat'?'':'driver')
 }
 else if(cmd==='route'){
  dialog('');mode('base')
  u.lineDraft=value==='driver'?driverDraft(w):{kind:value,points:[],options:{}}
 }
 else if(cmd==='routeCancel'||cmd==='cancelBuild')mode('base')
 else if(cmd==='routeStudy'&&u.lineDraft){
  const {points,kind,options}=u.lineDraft
  if(value==='grade'){
   const q=stripReport(w,points,kind,options.mu)?.work[+key.split(':')[2]]
   if(!q)return finish('missing')
   area=Object.fromEntries(['x','y','z','width','height'].map(k=>[k,+q[k].toFixed(2)]))
   dialog('grade')
  }else if(value==='bend'){
   const bend=alternative(w,points,kind,options.mu)
   if(bend)u.lineDraft.points=bend.points
  }else{
   const p=value==='strip'?{do:'strip',points}:{do:'feed',method:value,points}
   err=command(w,'mapping',[structuredClone(p)])
   if(!err){
    mode('base')
    save()
    openFace('groundMap','detail')
   }
  }
 }
 else if(cmd==='routeReuse'){
  const area=w.mapping?.areas.find(p=>p.id===+key.split(':')[2])
  if(!area?.strip)return finish('missing')
  dialog('')
  mode('base')
  u.lineDraft={kind:value,points:structuredClone(area.strip),options:{}}
 }
 else if(cmd==='routePoint'){
  const yard=w.yards?.find(y=>'yard'+y.id===value)
  const unit=value==='solarPark'?$('routePark')?.value:value
  const park=w.park?.units.find(t=>t.id===unit&&t.ready)
  const p=park?parkApproach(park):yard?yardEnd(w,yard,u.lineDraft?.points.at(-1)||dock):({coords:{x:$('routeX')?.valueAsNumber,y:$('routeY')?.valueAsNumber},dock,ice:ICE_BASIN,
   near:NEAR_ICE,reactor:w.fission,port:w.port})[value]||w.winter.towers.find(t=>t.id===value)||
   w.lines.find(a=>'stop'+a.id===value)?.points.at(-1)
  addVertex(p)
 }
 else if(cmd==='routeUndo'){
  u.lineDraft?.points.pop()
  if(u.lineDraft?.kind==='driver')delete u.lineDraft.tool
  if(modal==='driverMap')dialog(modal)
 }
 else if(cmd==='routeLay'&&u.lineDraft){
  const {kind,points,options}=u.lineDraft
  err=kind==='driver'?command(w,'driver',['build',alignment(u.lineDraft)],0):
    command(w,'line',[kind,structuredClone(points),{...options}],0)
  if(!err){
   if(modal==='driverMap')dialog('')
   mode('base')
   if(!w.radio&&kind!=='driver')u.selected={kind:'line',id:w.lines.at(-1).id}
   save()
  }
 }
 else if(cmd==='dispatchLine'||cmd==='grid'){
  const [,,action,v]=key.split(':')
  const n=v==='true'||v==='false'?v==='true':Number.isFinite(Number(v))?+v:v
  const rover=action==='skip'?0:action==='collect'&&n>=0?n:null
  err=command(w,cmd,[+value,action,n],rover)
  if(!err)save()
  if(modal)dialog(w.radio||err?'':modal)
 }
 else return false
 return finish(err)
}
// Orders from Earth, where they land, and the spaceport.
function supplyButtons(cmd,value,key){
 let err=''
 if(cmd==='tier'){
  tier=value
  for(const b of $('tiers').children)b.classList.toggle('sel',b.dataset.key===key)
  updateShipping()
 }
 else if(cmd==='plus'||cmd==='minus'){
  $('qty-'+value).value=Math.max(0,items[value]+(cmd==='plus'?1:-1))
  updateShipping()
 }
 else if(cmd==='copyRover'){
  resizeRovers(supplyDesigns,supplyDesigns.length+1,supplyDesigns[+value])
  $('qty-rover').value=supplyDesigns.length
  updateShipping()
 }
 else if(cmd==='order'){
  err=command(w,'order',[tier,items,impact?point:null,w.landing||null,supplyDesigns])
  if(err){updateShipping(err);return true}
  items={};supplyDesigns=[];impact=regional=false;save()
  dialog('')
 }
 else if(cmd==='item'){
  dialog('earth');dialog('supply')
   const input=$('qty-'+value)
   if(input){
    for(let d=input.closest('details');d;d=d.parentElement.closest('details'))d.open=true
    input.focus()
   }
   else if(!w.order){
    const msg=document.createElement('p')
    msg.className='caution';msg.textContent=itemName(value,ja)+' · '+txt('mounts')
    $('modal').querySelector('.windowHead').after(msg)
   }
 }
 else if(cmd==='landing'){if(chooseLanding(w,value)){dialog('supply');save()}else updateShipping()}
 else if(cmd==='stage'){
  impact=value==='moon'
  updateShipping()
 }
 else if(cmd==='region'){
  regional=!regional
  if(modal==='survey')dialog('survey')
  else updateShipping()
 }
 else if(cmd==='survey'&&w.impacts.length){
  surveyIndex=value==null?w.impacts.length-1:+value
  const h=w.impacts[surveyIndex]
  regional=!inField(h.x,h.y)
  dialog('survey')
 }
 else if(cmd==='service'){
  const issue=command(w,'service',[value,w.landing||null],['lay','freightLay','berm','connect','localLine','steel','reuse','disconnect','recall'].includes(value)?0:null)
  if(issue){dialog('');note(serviceError(issue,D))}
  else if(w.radio){save();dialog('')}
  else{save();dialog('')}
 }
 else if(cmd==='spaceport'&&value){
  const [action,options]=portInput(value,w)
  const issue=command(w,'spaceport',[action,options])
  if(!issue)save()
  dialog(w.radio||issue?'':'spaceport')
  if(issue)note(portError(issue,D))
 }
 else return false
 return finish(err)
}
// Making parts from lunar metal.
function factoryButtons(cmd,value,key){
 let err=''
 if(cmd==='notebook'){
  notebook=value;metalTab=value==='core'?13:value==='amp'?14:12
  dialog('production');$('modal').firstElementChild.scrollTop=0
 }
 else if(cmd==='metals'){
  notebook=''
  metalTab=+value;dialog('production')
  $('metalFlow').closest('details').open=true
  const recipe=$('recipe-'+key.split(':')[2])
  if(recipe){
   for(let d=recipe.closest('details');d;d=d.parentElement.closest('details'))d.open=true
   recipe.focus({preventScroll:true})
  }
  ;(recipe||$('metalFlow')).scrollIntoView({block:'start'})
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
 else if(cmd==='design'){
  err=command(w,'design',[value,key.split(':')[2]])
  if(!err)save()
  dialog(w.radio||err?'':'production')
  $('machineDesign')?.querySelector('[data-key="'+key+'"]')?.focus({preventScroll:true})
 }
 else if(cmd==='productionPlan')return planButton(key)
 else if(cmd==='expandBuilders'){
  err=command(w,cmd,[!w.metal.expandBuilders])
  if(!err)save()
  dialog('production')
 }
 else if(cmd==='factory'){
  const [,action,keyId,part]=key.split(':'),id=+keyId
  const selected=$('batch-'+id)?.value
  const units=()=>Object.fromEntries([...document.querySelectorAll('#seedDesk [data-unit]')].map(a=>[a.dataset.unit,+a.value]))
  if(!id&&action!=='connect')err=command(w,'metal',[part||selected])
  else err=command(w,'factory',[action==='once'?'order':action,id,action==='connect'?units():part||selected])
  if(!err)save()
  dialog('production')
  const added=action==='connect'&&!err&&!w.radio?.queue.length&&w.factories?.at(-1)
  if(added){
   $('modal').querySelector('[data-section=connect]').open=false
   $('station-'+added.id).scrollIntoView({block:'start'})
   pointAt('#station-'+added.id+' .seedOrder')
  }
  if($('batch-'+id)&&selected)$('batch-'+id).value=selected
  showOrders()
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
 else return false
 return finish(err)
}
// The rows of a production plan. key is "productionPlan:action:factory:row".
function planButton(key){
 const [,action,keyId,i]=key.split(':'),id=+keyId
 const recipe=$('plan-recipe-'+id),target=$('plan-target-'+id),edit=$('plan-edit-'+id)
 const notice=$('plan-notice-'+id),add=$('plan-add-'+id)
 const plan=id?w.factories?.find(f=>f.id===id)?.schedule:w.productionPlan
 const rows=plan?.rows||[]
 if(action==='select'||action==='cancel'){
  const row=rows[+i]
  edit.hidden=!row;add.hidden=!!row
  edit.dataset.index=i||''
  edit.querySelector('b').textContent=row?'#'+(+i+1):''
  notice.textContent=''
  if(row)recipe.value=row.recipe
  target.value=row?.target??1
  recipe.focus()
  return true
 }
 const index=action==='edit'?+edit.dataset.index:+(i||0)
 const args=[action,id,index]
 if(action==='add'||action==='edit'){
  if(!Number.isFinite(target.valueAsNumber)||target.valueAsNumber<=0){
   notice.textContent=D('Enter a target greater than zero.','目標には 0 より大きい数を入力してください。')
   target.focus()
   return true
  }
  args.push(recipe.value,target.valueAsNumber)
 }
 const err=command(w,'productionPlan',args)
 if(err){notice.textContent=txt(err);return true}
 add.hidden=false;edit.hidden=true;notice.textContent=''
 save()
 dialog('production')
 const field=$('plan-recipe-'+id)
 if(field){
  field.value=recipe.value
  if(w.radio?.queue.some(c=>c.cmd==='productionPlan'&&c.args[1]===id)){
   $('plan-notice-'+id).textContent=D('Order in transit. Close the panel to let time pass.','指示を送信中です。画面を閉じると時間が進みます。')
  }else{
   const at=action==='up'?index-1:action==='down'?index+1:action==='add'?Math.max(0,rows.length-1):index
   const row=$('plan-row-'+id+'-'+at)
   const active=action==='pause'?$('station-'+id).querySelector('.seedPlan strong'):row||field
   active.scrollIntoView({block:'nearest'})
  }
 }
 return finish()
}
// Heat, light, ice, the reactor and who computes.
function energyButtons(cmd,value,key){
 let err=''
 if(cmd==='switch'||cmd==='contact'||cmd==='calibrate'){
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
 else if(cmd==='aim'||cmd==='lunarOnly'){
  err=command(w,cmd,cmd==='aim'?[+value,key.split(':')[2]]:[value==='on'])
  if(!err)save()
  if(modal)dialog(w.radio?'':'power')
 }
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
 else if(cmd==='lamp'){
  const [,,i,on]=key.split(':')
  command(w,'lamp',[value,on==='linked'?on:on==='true',+i],['head','work'].includes(value)?+i:null)
  save();dialog('sky')
 }
 else if(cmd==='optic'){u.optics.photo=value==='photo';write('optics',u.optics);dialog('sky')}
 else if(cmd==='iceInput'){command(w,'ice',[value==='ice']);save();dialog('industry')}
 else if(cmd==='haul'){command(w,'haul',[value]);save();dialog('polar')}
 else if(cmd==='via'){
  const form=$('via')
  if(value==='set'&&!form.reportValidity())return true
  command(w,'via',[value==='set'?{x:form.elements.x.valueAsNumber,y:form.elements.y.valueAsNumber}:null])
  save();dialog('polar')
 }
 else if(cmd==='fissionJob')runReactor(w,value,{D,reactor,save,dialog})
 else return false
 return finish(err)
}
// Several rovers: the work list, charging, rescue, assembly.
function fleetButtons(cmd,value,key){
 let err=''
 if(cmd==='planTask'){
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
 else if(cmd==='siteLead'){
  err=command(w,'lead',[+value],null)
  if(!err)save()
  dialog(w.radio||err?'':modal)
 }
 else if(cmd==='autoCharge'||cmd==='rescue'){
  const i=+value
  if(cmd==='autoCharge')err=command(w,'autoCharge',[i,w.rovers[i].autoCharge===false],i)
  else{
   const [,,actor,action]=key.split(':')
   const fixed=actor.startsWith('builder')
   err=command(w,'maintain',[{actor:fixed?actor:'rover'+actor,target:'rover'+i,action}],fixed?null:+actor)
  }
  if(!err)save()
  if(err||w.radio||cmd==='rescue')dialog('')
  else if(modal)dialog(modal)
  if(!err&&cmd==='rescue')note(D('Recovery requested','救出を指示しました'))
 }
 else if(cmd==='standby'||cmd==='retryOne'){
  err=cmd==='retryOne'?command(w,'retry',[],+value):command(w,'standby',[+value,!w.rovers[value].standby],+value)
  save()
 }
 else if(cmd==='retry'){
  for(const [i,v] of w.rovers.entries())if(v.stalled)command(w,'retry',[],i)
  dialog('');save()
 }
 else if(cmd==='assemble'){err=command(w,'assemble',[!w.assembly]);save();dialog('ops')}
 else return false
 return finish(err)
}
// Digging and grading.
function groundButtons(cmd,value){
 const r=w.rovers[0],vehicle=w.rovers[u.rover]
 let err=''
 if(cmd==='digIce'){
  dialog('')
  if(r&&!w.aiAuto&&!r.load&&!goPoint(0,value==='near'?NEAR_ICE:ICE_BASIN)){mode('drive');save()}
  else note(D('No free rover or accessible ice patch.','採掘ローバーが使用中か、到達できる氷の採掘点がありません。'))
 }
 else if(cmd==='digSite'){
  if(r&&!w.aiAuto&&!r.load&&!goPoint(0,w.sites.find(a=>a.id===+value))){dialog('');mode('drive');save()}
  else{dialog('');note(D('No free rover route to this site.','この採掘点へ走行できません。'))}
 }
 else if(cmd==='park'&&r&&!w.aiAuto&&!onSupplyRun(r)&&!r.load){err=goPoint(0,parking);dialog('');mode('base')}
 else if(!r&&['collect','gather','rock','stop','grade','gradeStart'].includes(cmd)){note(D('No rover','採掘ローバーがありません'))}
 else if(onSupplyRun(vehicle)&&['collect','gather','rock','stop','grade','gradeStart'].includes(cmd)){note(cargoTask(vehicle))}
 else if(vehicle?.unloading&&['collect','gather','rock','dock','stop','grade','gradeStart'].includes(cmd))note(txt('busy'))
 else if(cmd==='stop'){err=command(w,'stop',[],u.rover);save()}
 else if(cmd==='grade'){
  if(value==='frame'){
   const {x,y}=u.preview.dest,at=w.yards?.find(y=>y.id===u.preview.yard)||{x:0,y:0}
   area={...area,x:at.x+x,y:at.y+y}
  }
  dialog('grade')
 }
 else if(cmd==='gradePick'){
  dialog('');mode('drive');u.gradePick=true
 }
 else if(cmd==='gradeStart'){
  if(!$('gradeForm').reportValidity())return true
  gradePreview()
  const issue=command(w,'grade',[u.rover,area],u.rover)
  if(issue){
   $('gradeStatus').textContent=issue==='range'?D('Outside the grading zone or too close to the bay.','整地範囲外か格納庫に重なっています。'):issue==='blocked'?D('No rover route to this site.','整地場所への走行経路がありません。'):txt(issue)
   return true
  }
  dialog('');mode('drive');save()
 }
 else return false
 return finish(err)
}
// Checking and repairing machines.
function serviceButtons(cmd,value){
 if(cmd==='station'||cmd==='asset'||cmd==='part'||cmd==='page'||cmd==='showCommands'){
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
  if(!$('waitMinutes').reportValidity())return true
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
 else return false
 return finish()
}
// Choosing the part, its place and its shape.
function buildButtons(cmd,value,key){
 if(cmd==='member'){
  if(!w.cells.length){dialog('');note(txt('starter'));return true}
  if(u.mode!=='build')mode('build',false)
  u.k=''
  if(value==='tie'||value==='brace')u.tie=value==='brace'?'fiber':'local'
  else{u.metal=value;u.h=1;u.shape=value==='beam'?'lintel':'column'}
  dialog('')
 }
 else if(cmd==='anchor'){
  const who=key.split(':')[2]
  dialog('');mode('build',false)
  u.sel=+value;u.k=''
  if(who!=null)u.who=+who
 }
 else if(cmd==='category'||cmd==='filterCatalog'){
  if(cmd==='category'){category=value;catalogQuery='';catalogFilter='all'}
  else catalogFilter=value
  dialog('catalog');$('modal').firstElementChild.scrollTop=0
  $('modal').querySelector('[data-key="'+key+'"]')?.focus({preventScroll:true})
 }
 else if(cmd==='register'){assignment=!assignment;if(assignment)note(D('Select slot 1–6','登録先を 1〜6 から選択'))}
 else if(cmd==='slot'||cmd==='bindSlot')slot(+value,cmd==='bindSlot')
 else if(cmd==='cell'){u.k='';u.metal='';u.shape='frame'}
 else if(cmd==='shape'&&permitted(w,key)){if(u.mode!=='build')mode('build');u.k='';u.metal='';u.shape=value;dialog('')}
 else if(cmd==='fiberTie')u.tie=u.tie==='fiber'?false:'fiber'
 else if(cmd==='localTie')u.tie=u.tie==='local'?false:'local'
 else if(cmd==='tie'&&w.realism.structure)u.tie=u.tie!==true
 else if(cmd==='kit'){
  if(!w.cells.length){dialog('');note(txt('starter'));return true}
  if(u.mode!=='build')mode('build')
  u.k=value;u.metal='';dialog('')
 }
 else if(cmd==='rotate'&&u.mode==='build'&&!u.k)u.dir=nextFace(u.dir)
 else if(cmd==='chain')u.chain=!u.chain
 else if(cmd==='advise'){advise()}
 else if(cmd==='d')u.dir=+value
 else if((cmd==='adjust'||cmd==='h')&&!u.metal){
  u.h=rounded(clamp(cmd==='h'?+value:u.h+(+value)/100,.3,1.5))
  if($('frameHeight'))$('frameHeight').value=u.h.toFixed(2)
 }
 else if(cmd==='who')u.who=+value
 else if(cmd==='buildDetails')u.buildDetails=!u.buildDetails
 else if(cmd==='next'||cmd==='prev'){const all=everyCell(w),i=all.findIndex(c=>c.id===u.sel);u.sel=all[(i+(cmd==='next'?1:-1)+all.length)%all.length].id}
 else if(cmd==='jumpStress')($('stress')||$('prediction')).scrollIntoView({block:'start'})
 else if(cmd==='backToShape')$('desk').firstElementChild.scrollTo(0,0)
 else return false
 return finish()
}
// Orders to the builder robots.
function placeButtons(cmd,value,key){
 let err=''
 const sure=modal==='breakage'&&(cmd==='placeAnyway'||cmd==='placeFit')
 if((cmd==='place'||sure||cmd==='builderStart'&&modal==='assignBuilder')&&u.mode==='build'){
  if(u.preview.issue){note($('buildSummary').lastElementChild.innerText);return true}
  const who=sure?u.riskWho:cmd==='builderStart'?+value:chooseBuilder(w,u.who)
  if(!sure&&breaks(u.preview)){
   u.riskWho=who
   dialog('breakage')
   return true
  }
  dialog('')
  err=command(w,u.preview.waitRail?'waitRail':'request',[u.sel,u.dir,cmd==='placeFit'?+value:u.h,u.k,who,u.shape,u.tie,u.k?'':u.metal])
  if(!err){sound.set('assign');save()}
  if(!err&&u.preview.yard!=null)note(D('The site rover and a builder carry it out and set it.','工事担当のローバーと結合ロボットが運んで取り付けます。'))
  else if(!err&&u.preview.waitRail)note(railText(u.preview,D))
  else if(!err&&!w.radio){
   const p=w.jobs.at(-1),label=p.metal?metalName(p.metal,ja):w.realism.structure&&!p.k?masonry().name(p.shape):name(p.k)
   note(D('Builder ','結合ロボット ')+builderLabel(p.who)+'  /  '+label+(p.metal||specs[p.k]?.lunar?'　−1':p.cost?'　−'+rounded(p.cost)+' kg':D(' · roll from hold','　船内から1組'))+
    (p.tie?'　−1 '+(p.localTie?metalName(p.fiberTie?'brace':'tie',ja):itemName('tie',ja)):''))
   save()
  }
 }
 else if(cmd==='assignBuilder'&&u.mode==='build'&&!u.preview.issue)dialog('assignBuilder')
 else if(cmd==='remove'){err=command(w,'remove',[u.sel]);if(!cell(w,u.sel))u.sel=everyCell(w).at(-1).id}
 else if(cmd==='cancelPlan'||cmd==='retryPlan'){
  const [op,who,id,dir,k,token]=key.split(':')
  const plan=op==='retryPlan'&&token==='waiting'&&w.railPlans?.find(j=>j.who===+who&&j.id===+id&&j.dir===+dir&&(j.k||'')===k)
  if(plan){
   // The rail was still open when this was planned, so nobody has seen
   // yet what the part does to the base.
   const [sel,dir,h,k,who,shape,tie,metal]=plan.args
   if(breaks(quote(future(w),sel,dir,h,k,shape,tie,metal))){
    dialog('');mode('build',false)
    delete u.detached
    Object.assign(u,{sel,dir,h,k,shape,tie,metal,riskWho:who})
    readout();dialog('breakage')
    return true
   }
  }
  err=command(w,op,[+who,+id,+dir,k,token==='waiting'?token:+token])
  if(!err)save()
  dialog(!err&&plans(w).length?'plans':'')
 }
 else if(cmd==='salvage'){
  err=command(w,'salvage',[+value]);dialog('')
  if(err==='range'){note(D('No free rail within arm reach.','アームが届く空きレールがありません。'));err=''}
  else if(!err)save()
 }
 else if(cmd==='retreat'){err=command(w,'retreat');if(!err)save()}
 else return false
 return finish(err)
}
// Buttons that open a window, or go back to the last one.
function windowButtons(cmd,value,key){
 if(cmd==='back')back()
 else if(cmd==='groundMap'){if(atlas.open)atlas.toggle(false);dialog(cmd)}
 else if(cmd==='heavy'){
  const draft=u.heavyDraft??={}
  if(value){draft.mode='list';draft.selected=+value}
  if(atlas.open)atlas.toggle(false)
  dialog('heavy')
 }
 else if(cmd==='supply'&&modal==='heavy'){
  // The requested imports live in two cargo sections on the detailed
  // manifest. Reveal them for this visit without changing menu defaults.
  faceNow={page:'supply',face:'detail'}
  dialog('supply')
  for(const note of $('manifest')?.querySelectorAll('[data-park-part]')||[]){
   const section=note.closest('details')
   if(section)section.open=true
   note.closest('[data-section="cargo"]').open=true
  }
 }
 else if(cmd==='solarPark'){
  const draft=u.parkDraft??={}
  if(value==='map'){
   const [,,x,y,span]=key.split(':')
   draft.view={x:+x,y:+y,span:span?+span:500}
  }
  draft.selected=value&&value!=='map'?value:null
  if(atlas.open)atlas.toggle(false)
  dialog('park')
 }
 else if(['fleet','earth','guide','goals','keys','notices','stopOptions','search'].includes(cmd))dialog(cmd)
 else if(['fission','polar','settings','ops','opsGrowth','opsStock','opsCompute','opsGear','catalog','reset','power','schedule','supply','contracts','port','ledger','industry'].includes(cmd)){dialog(cmd)}
 else if(crewTabs.includes(cmd))dialog(cmd)
 else if(cmd==='brief'){brief=!brief;write('brief',brief);dialog(modal)}
 else if(cmd==='production'){dialog('production');$('modal').firstElementChild.scrollTop=0}
 else if(cmd==='winter'){winterTab=value||'task';dialog('winter')}
 else if(cmd==='sky')dialog('sky')
 else if(cmd==='pods'){u.podFocus=value?+value:null;dialog('pods')}
 else if(cmd==='cargoInfo'||cmd==='tieOrder')dialog('earth')
 else if(cmd==='plans')dialog('plans')
 else if(w.realism.structure&&(cmd==='shapes'||cmd==='members'))dialog(cmd)
 else if(cmd==='driverMap'||cmd==='spaceport')dialog(cmd)
 else if(cmd==='supplyDesign'){supplyIndex=Number(value||0);dialog(cmd)}
 else if(cmd==='assemblyDesign')dialog(cmd)
 else return false
 return finish()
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
 const habitat=e.target.closest('[data-hab]')
 if(habitat){dispatch('habControl:'+habitat.dataset.hab);return}
 let k=e.target.closest('[data-key]')
 if(k){
  if(modal&&k.closest('#tabs'))dialog('')
  dispatch(k.dataset.key)
 }
 else if(e.target===$('modal'))dialog('')
})
H.addEventListener('change',e=>{
 if(e.target.hasAttribute('data-start-picture'))return chooseGraphics(e.target.value)
 if(modal==='challengeTune')return tuneChallenge(e)
 if(/^(batch|plan-recipe)-/.test(e.target.id))return showOrders()
 if(e.target.closest('.ryDesk')&&e.target.name){
  const {name,type,value,checked}=e.target
  const [key,part]=name.split('.')
  const v=type==='checkbox'?checked:value===''&&name==='backDay'?null:Number(value)
  if(part)ryDraft[key][part]=v
  else ryDraft[key]=v
  delete ryDraft.issue
  ryDraft.mirror=!!ryDraft.craft.mirrors
  if(['day','days','backDay','backDays'].includes(name)){
   const back=name.startsWith('back')
   const day=back?ryDraft.backDay:ryDraft.day,days=back?ryDraft.backDays:ryDraft.days
   if(day!=null&&day>=0&&day<=1e6&&days>=60&&days<=730)centreChart(ryDraft,back,day,days)
   ryDraft.epoch=null
  }
  dialog('earth');return
 }
 if(e.target.id==='railMetres'&&modal==='driverMap'){
  u.lineDraft.metres=Number(e.target.value)
  dialog(modal);return
 }
 if(e.target.closest('#shotPlan')&&e.target.name){
  const {type,name,value}=e.target
  shotSettings[name]=type==='number'?Number(value):value
  if(name==='target'){
   delete shotSettings.speed
   if(value!=='surface')delete shotSettings.range
   testAgain=value==='test'
   if(testAgain){
    shotSettings.key='feed'
    delete shotSettings.receiverUnits
   }
  }
  dialog(modal);return
 }
 if(u.town&&e.target.closest('#inspect .townFields')&&e.target.name){
  const {type,checked,name,value}=e.target
  u.town[name]=type==='checkbox'?checked:['mm','depth','outlet'].includes(name)?Number(value):type==='number'?(name==='sand'?Number(value)/100:name==='h'?rounded(Number(value)):Math.round(Number(value))):value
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
  if(u.lineDraft.kind==='driver'&&(name==='work'||name==='at')){
   const sel=u.lineDraft.selected
   driverWork(w,u.lineDraft,name==='work'?value:u.lineDraft.options.work,name==='at'?+value:sel<w.driver.length?sel:0)
  }else u.lineDraft.options[name]=type==='checkbox'?checked:['fluid','storage','switching'].includes(name)?value:Number(value)
  if(modal==='driverMap')dialog(modal)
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
let pointTimer,pointRevision=0
H.addEventListener('input',e=>{
 if(e.target.hasAttribute('data-start-picture'))return
 if(modal==='challenge')return tuneChallenge(e)
 if(e.target.id==='to-x'||e.target.id==='to-y'){
  clearTimeout(pointTimer)
  const out=$('pointEstimate'),serial=++pointRevision
  out.textContent=D('Estimating travel energy…','走行に必要な電池量を計算しています…')
  pointTimer=setTimeout(()=>{
   if(out.isConnected)estimateTrip(w,u.rover,{x:$('to-x').valueAsNumber,y:$('to-y').valueAsNumber},D,text=>{
    if(out.isConnected&&serial===pointRevision)out.textContent=text
   })
  },200)
  return
 }
 if(e.target.dataset.mix){
  sound.volume(e.target.dataset.mix,+e.target.value/100)
  e.target.nextElementSibling.textContent=e.target.value+'%'
  write('mix',sound.levels);return
 }
 if(e.target.id==='catalogQuery'){
  catalogQuery=e.target.value
  $('catalogResults').innerHTML=catalogResults(w,u,category,catalogUI(),catalogFilter,catalogQuery)
  for(const b of $('modal').querySelectorAll('.categories button'))b.classList.toggle('sel',!catalogQuery&&catalogFilter==='all'&&b.dataset.key==='category:'+category)
  return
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
  if(k==='filmTone'){
   // The sensor reads this uniform each frame. Leave Auto and any
   // in-progress preparation alone when just the colour changes.
   u.graphics.filmTone=value
   input.previousElementSibling.textContent=value?'ON':'OFF'
   if(!w&&$('home')&&!preparingGraphics)homeSamples=1
   write('graphics',pacer.measuring?{...u.graphics,measure:true}:u.graphics)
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
 lost.input(performance.now())
 // Reading a long hint on a narrow display must not dismiss the hint.
 if(modal||e.type!=='keydown'&&e.target.closest?.('#lesson')&&
    (e.type==='wheel'||!e.target.closest('button')))return
 control.input(performance.now())
},{capture:true,passive:true})
const stepSpeed=by=>dispatch('speed:'+SPEEDS[clamp(SPEEDS.indexOf(speed)+by,0,SPEEDS.length-1)])
window.addEventListener('keydown',e=>{
 if(headset.active?.waiting||headset.active?.closing||headset.prompt){
  if(e.key==='Escape'&&!headset.prompt){e.preventDefault();headset.active.back()}
  return
 }
 if(openDesk())return openDesk().key(e)
 if(developer&&!developer.walkKey(e))return
 if(!w){if(e.key==='Escape')modal?back():home();return}
 if(e.target===$('objective')&&e.code==='Enter'){dispatch('guide');return}
 if(e.altKey&&e.code.startsWith('Arrow')&&!modal&&!inFlight()&&!u.observe&&!world.teleop.active){
  e.preventDefault()
  const dx=Number(e.code==='ArrowRight')-Number(e.code==='ArrowLeft')
  const dy=Number(e.code==='ArrowUp')-Number(e.code==='ArrowDown')
  if(atlas.open)atlas.rotate(dx*.09)
  else orbit(dx*.09,dy*10)
  return
 }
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
 if(modal==='catalog'&&!e.isComposing){
  if(e.shiftKey&&/^Digit[1-6]$/.test(k)&&e.target.classList.contains('pickProduct')){
   const token=e.target.dataset.key
   if(/^(kit|town|shape|member):/.test(token)){
    e.preventDefault()
    const index=Number(k.slice(-1))-1
    slots[index]=token;slotDesigns[index]=null
    write('slots',slots);write('slotDesigns',slotDesigns)
    $('catalogBind').textContent=D('Assigned to ','登録 ')+(index+1)+' · '+e.target.querySelector('b').textContent
   }
   return
  }
  if(catalogArrows(e,$('modal')))return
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
  const cmd=!inFlight()&&windowKey(bindings,modal,k)
  if(k==='Escape')back()
  else if(!held()&&k===bindings.pause)dispatch('pause')
  else if(!held()&&k===bindings.call)dispatch('call')
  else if(!held()&&(k===bindings.faster||k===bindings.slower))stepSpeed(k===bindings.faster?1:-1)
  else if(cmd){
   e.preventDefault()
   if(cmd===modal)dialog('')
   else dispatch(cmd)
  }
  return
 }
 if(k==='Escape'&&workOpen){workOpen=false;readout();return}
 if(u.observe?.startsWith('ryugu')){
  if(k==='Escape'){if(fieldDesk.escape())readout();else dispatch('menu');return}
  if(k==='KeyM'){dispatch('ryView:'+(u.observe==='ryuguMap'?'ryugu':'ryuguMap'));return}
  if(k==='Space'){dispatch('pause');return}
  if(k==='Home'){dispatch('resetCam');return}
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
 if(u.heavyCab){
  if(k==='Escape')dispatch('heavyExit')
  else if(k===bindings.collect)dispatch('heavyTool:dig')
  else if(k===bindings.unload)dispatch('heavyTool:dump')
  else if(k===bindings.pause)dispatch('pause')
  else if(k===bindings['m:base'])dispatch('m:base')
  else if(k===bindings.lang)dispatch('lang')
  else keys[k]=true
  return
 }
 if(u.helmet&&k==='KeyV'){dispatch('suit:visor');return}
 if(u.helmet&&k==='KeyR'){dispatch('suit:return');return}
 if((u.walk||u.helmet)&&['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowLeft','ArrowDown','ArrowRight'].includes(k)){keys[k]=true;return}
 if(inFlight()){
  if(k==='Escape')dispatch('menu')
  if(['Space','Enter'].includes(k))dispatch('skip')
  return
 }
 if(u.clean&&k!==bindings.pause&&k!==bindings.sky)return
 if(k==='Escape'&&u.menuPoint){closeMenu();return}
 if(atlas.open&&k==='Escape'){atlas.toggle(false);return}
 if(k==='Escape'){
  if(assignment){assignment=false;readout()}
  else if(u.lineDraft||u.town)dispatch('routeCancel')
  else if(u.gradePick)dispatch('grade:resume')
  else if(u.mode==='drive'){mode('base');readout()}
  else if(u.selected)dispatch('deselect')
  else if(u.mode==='build')dispatch('cancelBuild')
  else if(u.observe)dispatch('m:base')
  else dispatch('menu')
  return
 }
 if(/^Digit[1-9]$/.test(k)&&!u.observe&&u.mode!=='build'&&!u.town&&!u.lineDraft&&!assignment&&!e.shiftKey){
  e.preventDefault();atlas.toggle(false);dispatch('rover:'+(+k.slice(-1)-1));return
 }
 if(/^Digit[1-6]$/.test(k)){e.preventDefault();dispatch((e.shiftKey||assignment?'bindSlot:':'slot:')+(+k.slice(-1)-1));return}
 const cmd=Object.keys(bindings).find(c=>bindings[c]===k)
 if(cmd)e.preventDefault()
 if(cmd==='faster'||cmd==='slower')stepSpeed(cmd==='faster'?1:-1)
 else if(cmd&&!['up','left','down','right'].includes(cmd))dispatch(cmd)
 else keys[k]=true
})
window.addEventListener('keyup',e=>delete keys[e.code])
window.addEventListener('blur',()=>{keys={};joy=[0,0];releaseWalk();if(!held())save()})
document.addEventListener('visibilitychange',()=>{
 if(stage.xr)return
 control.hold(document.hidden||holdRadio(modal),performance.now())
 lost.resume(performance.now())
 then=performance.now()
 if(document.hidden){
  if(constructionDesk.active&&!constructionDesk.entered)constructionDesk.stop()
  invalidateBatch()
  if(!held()){save();if(!inFlight()&&!developer)paused=true}
  sound.update('',null,false,true)
 }
})
window.addEventListener('pagehide',()=>{invalidateBatch();save(false,true)})
const canvas=$('surface')
let edge=null,previousTap
function closeMenu(){
 delete u.menuPoint
 $('fieldMenu').hidden=true
 hideHover()
}
function hideHover(){
 cancelAnimationFrame(hoverFrame)
 delete u.hover
 $('hoverHint').hidden=true
}
function placePopup(el,x,y){
 el.hidden=false
 el.style.left=clamp(x+12,6,innerWidth-el.offsetWidth-6)+'px'
 el.style.top=clamp(y+14,6,innerHeight-el.offsetHeight-6)+'px'
}
const orderText=(err,i,p)=>err==='blocked'&&p.x!=null?D(...routeReason(w,w.rovers[i],p)):txt(err)
function digReason(p){
 const no=digRefusal(w,selectedRovers(u),p)
 return no?orderText(no.issue,no.i,p):''
}
function showMenu(p,e){
 const menu=$('fieldMenu')
 const point=u.menuPoint={x:p.x,y:p.y},reason=digReason(point)
 menu.innerHTML=button('menuOrder:move',actionName('move',D),'main')+'<small>…</small>'+
  button('menuOrder:dig',actionName('dig',D),'',!!reason)+(reason?'<small class="refused">'+reason+'</small>':'')+button('menuOrder:cancel',D('Cancel','取り消し'))
 placePopup(menu,e.x,e.y)
 estimateTrip(w,u.rover,point,D,text=>{
  if(point!==u.menuPoint)return
  menu.querySelector('small').textContent=text
  placePopup(menu,e.x,e.y)
 })
}
function issueOrders(make,append=false){
 invalidateBatch()
 const errors=[]
 let count=0
 for(const i of selectedRovers(u)){
  const o=make(i)
  if(!o)continue
  const err=command(w,'field',[i,o,append],i)
  if(err){
   errors.push(two(i+1)+' · '+orderText(err,i,o))
   turnedDown(orderText(err,i,o))
  }
  else{
   count++
   control.dismiss({move:'guide-rover',dig:'guide-first',unload:'guide-first'}[o.kind])
  }
 }
 // An accepted order clears the reason the last one was refused.
 if(count){save();sound.set('assign');$('toast').hidden=true}
 if(errors.length)note(errors.join(' / '))
 else if(!count)note(u.mode==='drive'?actionName('',D):D('Select a rover first.','ローバーを選んでください。'))
 else if(append||count>1)note(D('Orders sent · ','指示を送信 ・ ')+count)
 readout()
}
function groupSelect(ids){
 const group=[...new Set([...selectedRovers(u),...ids])]
 if(!ids.length)return
 selectRover(ids.at(-1),false)
 u.group=group
 readout()
}
function selectBox(rect,done,project){
 const box=$('dragBox')
 box.hidden=!rect||!!done
 if(!rect)return
 if(!done){
  Object.assign(box.style,{left:rect.x+'px',top:rect.y+'px',width:rect.width+'px',height:rect.height+'px'})
  return
 }
 const selected=[]
 for(const [i,r] of w.rovers.entries()){
  const [x,y,shown]=project?project(r):lastProjection.ground(r.x,r.y,.5)
  if(shown!==false&&inside(rect,x,y))selected.push(i)
 }
 groupSelect(selected)
}
function hoverHint(obj){
 if(obj.kind==='mapping'){
  $('hoverHint').classList.remove('refused')
  return D('Open ground survey','地面の測量を開く')
 }
 const order=selectedRovers(u).map(i=>rightOrder(w,i,obj)).find(Boolean)
 const reason=order?.kind==='dig'?digReason(order):''
 $('hoverHint').classList.toggle('refused',!!reason)
 if(reason)return D('Cannot dig here · ','ここは掘れません ・ ')+reason
 return D('Right · ','右 ・ ')+(u.mode==='drive'?actionName(order?.kind,D):D('Select a rover first','ローバーを選択'))
}
function surfaceTap(obj,e,onMap=false){
 closeMenu()
 if(!obj)return
 if(checks&&machineId(obj))checks.press('machine:'+machineId(obj))
 // Selecting a rover replaces its old pin. A second click at that same
 // screen point can now hit bare soil underneath the former label.
 const again=!e.shift&&e.button===0&&previousTap?.onMap===onMap&&performance.now()-previousTap.t<400&&
  Math.hypot(e.x-previousTap.x,e.y-previousTap.y)<8
 if(again&&terrainHit(obj)&&previousTap.identity.startsWith('rover'))obj=previousTap.object
 if(terrainHit(obj)||e.button===2)previousTap=null
 if(e.button===2){
  if(obj.kind==='samplePod'&&u.mode!=='drive'){atlas.toggle(false);chooseObject(obj);return}
  issueOrders(i=>rightOrder(w,i,obj),e.shift)
 }else if(!terrainHit(obj)){
  const id=machineId(obj),t=performance.now(),identity=id||obj.kind+':'+obj.id
  const focus=again&&previousTap?.identity===identity
  previousTap=focus||e.shift?null:{identity,t,x:e.x,y:e.y,object:obj,onMap}
  if(e.shift&&id?.startsWith('rover'))groupSelect([+id.slice(5)])
  else{
   if(focus&&onMap)atlas.focus(obj.x!=null?obj:locate(w,obj),8)
   chooseObject(obj,focus&&!onMap);readout()
  }
 }else if(u.mode==='drive')showMenu(obj,e)
 else{deselect();readout()}
}
function orbit(turn,tilt){
 delete u.surveyFocus
 const scale=u.observe?u.fov/52:1
 u.az-=turn*scale
 u.alt=clamp(u.alt+tilt*.006*scale,u.observe?-Math.PI/2:.09,1.45)
 u.snap=true
}
function displace(delta){
 if(!delta||!Number.isFinite(delta.x+delta.y))return
 delete u.heavyFocus
 delete u.surveyFocus
 if(u.follow){
  u.inspectFocus=u.subject?{...u.subject}:{...w.rovers[u.rover]}
  delete u.follow
 }
 const pan=u.pan??={x:0,y:0}
 pan.x+=delta.x;pan.y+=delta.y;u.snap=true
}
function zoom(factor,mouse){
 if(u.observe){u.fov=clamp(u.fov*factor,8,85);return}
 const dist=u.dist
 u.dist=clamp(dist*factor,3,u.impact||u.outpost?u.outpost?.kind==='receiver'?160:65:1100)
 const anchor=mouse&&stage.pick(mouse.x,mouse.y,false,true),origin=u.subject
 if(anchor&&origin){
  const centre={x:origin.x+(u.pan?.x||0),y:origin.y+(u.pan?.y||0)}
  displace(anchorDelta(centre,anchor,u.dist/dist))
  const pan=u.pan
  if(Number.isFinite(anchor.z))pan.z=(pan.z||0)+(anchor.z-origin.z-(pan.z||0))*(1-u.dist/dist)
 }
}
function panPointer(a,b){
 if(u.observe){orbit((b.x-a.x)*.007,b.y-a.y);return}
 const delta=lastProjection?.panDelta?.(a,b)
 if(delta){displace(delta);return}
 const p=stage.pick(a.x,a.y,false,true),q=stage.pick(b.x,b.y,false,true)
 if(p&&q)displace({x:p.x-q.x,y:p.y-q.y})
}
let cursorFrame,buildPointer
function aimPart(x,y0){
 if(!w||u.mode!=='build'||u.buildDetails||modal||u.observe||u.clean||u.alt<0)return
 const pointAt=stage.buildRay?.(x,y0)??lastProjection?.buildRay?.(x,y0)
 if(!pointAt)return
 // Each separate frame has its own floor plane under the pointer.
 let pick=snapPart(w.cells.length?w.cells:everyCell(w),u,pointAt)
 for(const y of w.yards||[])if(!y.tip&&pick.detached){
  const at=stage.buildRay?.(x,y0,y.id)??lastProjection?.buildRay?.(x,y0,y.id)
  const near=at&&snapPart(y.cells,u,at)
  if(near&&!near.detached)pick=near
 }
 // Keep the attachment point when the pointer is over a tall module
 // or the deployed end of a panel, beyond its mounting frame.
 if(u.k&&pick.detached&&!u.detached&&stage.pick(x,y0,true)?.place)return
 if(!pick.detached&&!u.detached&&pick.sel===u.sel&&pick.dir===u.dir)return
 delete u.detached
 Object.assign(u,pick)
 readout()
}
function cancelAim(){
 cancelAnimationFrame(cursorFrame)
 buildPointer=null
}
function surfaceHover({x,y}){
 edge={x,y}
 if(u.mode==='build'&&!u.buildDetails){
  canvas.style.cursor='crosshair'
  cancelAim();buildPointer=[x,y]
  cursorFrame=requestAnimationFrame(()=>{cursorFrame=null;aimPart(...buildPointer)})
  return
 }
 cancelAnimationFrame(hoverFrame)
 if(inFlight()||u.clean||u.observe||u.menuPoint)return
 hoverFrame=requestAnimationFrame(()=>hoverAtPoint(x,y))
}
function hoverAtPoint(x,y){
 const obj=stage.pick(x,y,false)
 if(!obj){hideHover();return}
 u.hover=obj
 const hint=$('hoverHint')
 canvas.style.cursor=terrainHit(obj)?u.mode==='drive'?'crosshair':'grab':'pointer'
 hint.textContent=(obj.kind==='mapping'?surveyLabel(w,obj.id,D):labelOf(obj,visibleObjects,ui()))+'　'+hoverHint(obj)
 placePopup(hint,x,y)
}
function leaveSurface(){
 edge=null;cancelAim();hideHover()
 if(u.detached){delete u.detached;readout()}
}
function tapCanvas(e){
 if(developer)return developer.tap(e)
 const {x,y}=e
 if(u.remote&&!u.remote.external)return
 if(u.clean){clean(false);return}
 if(u.intro<9||u.observe||u.alt<0)return
 if(u.mode==='build'&&e.button===0&&!u.buildDetails){
  aimPart(x,y);cancelAim();dispatch('place')
  return
 }
 const build=u.mode==='build'&&e.button!==2,p=stage.pick(x,y,build,u.gradePick||!!u.lineDraft||!!u.town)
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
 else if(build&&p.place){dispatch('place')}
 else if(build&&p.id!=null){u.sel=p.id;readout()}
 else if(!build)surfaceTap(p,e)
}
bindGestures(canvas,{enabled:()=>w&&!modal&&!atGoal&&!inFlight()&&!u.observe?.startsWith('ryugu'),
 begin:()=>{closeMenu();edge=null},tap:tapCanvas,orbit,zoom,pan:panPointer,box:selectBox,hover:surfaceHover,leave:leaveSurface})
// Map labels are targets in their own right. A right click on the
// lettering must behave exactly like a click on the mesh underneath.
const pinOf=e=>e.target.closest('[data-key^="machine:"]')
const pinObject=pin=>({kind:'equipment',id:pin.dataset.key.slice(8)})
$('markers').addEventListener('contextmenu',e=>{
 e.preventDefault()
 if(e.pointerType==='touch'||longPin)return
 const pin=pinOf(e)
 if(pin)surfaceTap(pinObject(pin),{button:2,shift:e.shiftKey})
})
$('markers').addEventListener('pointerover',e=>{
 const pin=pinOf(e)
 if(!pin)return
 u.hover=pinObject(pin)
 const el=$('hoverHint')
 el.textContent=labelOf(u.hover,visibleObjects,ui())+'　'+hoverHint(u.hover)
 placePopup(el,e.clientX,e.clientY)
})
$('markers').addEventListener('pointerout',hideHover)
let longPin
$('markers').addEventListener('pointerdown',e=>{
 clearTimeout(longPin);longPin=null
 if(e.pointerType!=='touch'||!pinOf(e))return
 const p=pinObject(pinOf(e))
 longPin=setTimeout(()=>{longPin='used';surfaceTap(p,{button:2})},550)
})
for(const event of ['pointercancel','pointerup','pointerleave'])$('markers').addEventListener(event,()=>{
 if(longPin!=='used'){clearTimeout(longPin);longPin=null}
})
$('markers').addEventListener('click',e=>{
 const pin=pinOf(e)
 if(!pin)return
 e.stopPropagation()
 if(longPin!=='used')surfaceTap(pinObject(pin),{x:e.clientX,y:e.clientY,button:0,shift:e.shiftKey})
 longPin=null
})
const stick=$('joy')
stick.onpointerdown=e=>{stick.setPointerCapture(e.pointerId);moveStick(e)}
function moveStick(e){
 let b=stick.getBoundingClientRect(),x=e.clientX-b.x-b.width/2,y=e.clientY-b.y-b.height/2,s=Math.max(30,Math.hypot(x,y))
 joy=[x/s,-y/s];stick.firstChild.style.transform='translate('+joy[0]*29+'px,'+(-joy[1]*29)+'px)'
}
stick.onpointermove=e=>{if(stick.hasPointerCapture(e.pointerId))moveStick(e)}
stick.onpointerup=stick.onpointercancel=()=>{joy=[0,0];stick.firstChild.style.transform=''}
let limited=0,then=performance.now(),fraction=0,uiTime=-1,soundTime=-1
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
 if(elapsed&&speed===1&&w&&!paused&&!held()){
  const wanted=fraction+elapsed/DT,ticks=Math.floor(wanted)
  fraction=wanted-ticks
  if(ticks)report(simulate(world,controls(ticks,Infinity)))
 }
 if(__QA__)physicsMs=0
}
function displayWorld(){
 return motionBetween(previous,w,(performance.now()-committedAt)/(DT*1000))
}
function playingExpedition(){
 const phase=w.ryuguReport?.mission.phase
 return !!warpEnd||speed!==1000000&&(!!u.observe?.startsWith('ryugu')||
  ['preparing','out','surface','back'].includes(phase))
}
function observingFast(){
 return speed>1&&speed<=10000&&u.observe?.startsWith('ryugu')
}
function steeringAxes(){
 const x=joy[0]+Number(!!(keys[bindings.right]||keys.ArrowRight))-Number(!!(keys[bindings.left]||keys.ArrowLeft))
 const y=joy[1]+Number(!!(keys[bindings.up]||keys.ArrowUp))-Number(!!(keys[bindings.down]||keys.ArrowDown))
 return [x,y]
}
function controls(ticks,budget){
 ticks=warpTicks(ticks,world.t,warpEnd,stopOff.ryuguTime)
 if(u.helmet){
  const s=__QA__&&stage.xr&&u.helmet.tracking,start=s&&performance.now()
  walkInput(ticks)
  if(s)s.cpu+=performance.now()-start
 }
 if(world.teleop.active){
  samplePilot()
  return {ticks,steer:[0,0],speed,off:stopOff,budget}
 }
 const [x,y]=steeringAxes()
 if(u.heavyCab){
  const err=sampleHeavy(x,y)
  if(err)note(txt(err))
 }
 const h=Math.max(1,Math.hypot(x,y)),a=Math.cos(u.az)/h,b=Math.sin(u.az)/h
 const steer=u.observe||u.mode!=='drive'||onSupplyRun(w.rovers[u.rover])&&!steerStalled(w.rovers[u.rover])?[0,0]:[x*a-y*b,y*a+x*b,u.rover]
 if(steer[0]||steer[1])steered={i:steer[2],at:performance.now()}
 if((steer[0]||steer[1])&&delaySeconds(w))introduce('guide-delay')
 return {ticks,steer,speed,off:stopOff,expedition:!!warpEnd,budget,helmet:!!u.helmet,focusTime:u.impact?.t}
}
function report({used,free,paid,reason,last,focus,suggest,select,cutting,notifications=[],completions=[],slides}){
 mergeWork(world.completions,completions)
 if(developer){refreshDisplay();return used}
 // The sheet with the result says it. No line at the edge as well.
 if(last?.startsWith('challenge'))last=undefined
 if(u.helmet&&(world.crew?.eva?.phase!=='outside'||world.crew.people.find(p=>p.id===world.crew.eva.person)?.health==='dead'))mode('base')
 refreshDisplay()
 if(u.intro>=9)samplePower(series,w)
 if(cutting)introduce('guide-bucket')
 for(const e of notifications)if(e.type==='ryuguUpdate'){
  if(e.phase==='out')introduce('guide-ryugu-launch')
  if(e.phase==='hover')introduce('guide-ryugu-arrival')
  if(e.phase==='landed'||e.phase==='fixed'||!e.reason&&['touch','jet','hop'].includes(e.action))introduce('guide-ryugu-touch')
  if(e.phase==='home')introduce('guide-ryugu-home')
  if(e.phase==='lost')introduce('guide-ryugu-loss')
 }
 const calls=control.observe(w,notifications,undefined,playingExpedition(),slides)
 logs.push(...notifications,...calls)
 if(logs.length>240)logs.splice(0,logs.length-240)
 if(last||paid!==w.accounts.latest||calls.length)unread+=warpEnd?Math.max(1,notifications.length+calls.length):1
 // An impact is reported in Notices. Only an explicit visit moves the view.
 if(u.mode==='build'){
  if(u.chain){
   const joined=notifications.filter(e=>e.type==='joined').at(-1)
   if(joined||select!=null)u.sel=select??+joined.where.split(':')[1]
  }
 }
 if(reason&&!warpEnd){
  warpEnd=null
  speed=1;limited=0;fraction=0
 }
 if(speed===1000000&&!warpEnd&&world.trial?.done){
  speed=1;limited=0;fraction=0;save()
  note(w.trial?.done&&world.trial.start===w.trial.start?D('Year recorded · open Records to export.','1年の計測が完了。「記録」から書き出せます。'):
   D('Year complete. Awaiting the next downlink.','1年が経過しました。次の通信で記録を受信します。'))
 }
 if(last||paid!==w.accounts.latest){
  const low=last==='lowBattery'&&w.history?.findLast(e=>e.type==='lowBattery')
  const label=last==='ryuguUpdate'&&notifications.at(-1)?.phase?workNotice(notifications.at(-1),D):low?D(...batteryMessage(+low.id.slice(5))):last==='crewWarning'&&w.crew?.warnings.length?hazardText(w.crew.warnings[0].key,ja).name:last==='commandFailed'?D('Rejected · see event log','指示を実行できません。記録を確認'):last==='blocked'?D('No route to this site. Check the slope and clearance.','指定地点まで走れません。傾斜と通り道の幅を確認してください。'):txt(last)
  const receipt=paid!==w.accounts.latest&&w.accounts.paid[w.accounts.latest]
  const stalled=last==='stalled'&&w.history?.findLast(e=>e.type==='stalled'&&e.x!=null)
  note((receipt?D('Contract paid ','地球から入金 ')+'+'+credits(receipt.cr)+'　':'')+(stalled?routeReport(stalled,D):label||'')+(reason?D('  ·  Back to 1×','  ·  1× に戻しました'):''))
  sound.set(reportCue(reason,last))
 }
 const danger=calls.find(e=>e.type==='slideDanger')
 if(danger){note(slideLabel(danger,D),5000);sound.set('warning')}
 else if(!last&&calls.length){
  const e=calls[0]
  note((e.i!=null?two(e.i+1)+' · ':'')+txt(e.type))
  if(e.type!=='guide-slide')sound.set('received')
 }
 const v=w.rovers[u.rover]
 const progress=v&&[!!v.goal,v.lift===1,v.lift===0,!!v.aligning,!!v.tipping,v.stalled?.id,w.jobs.length].join('/')
 const reached=warpEnd&&!stopOff.ryuguTime&&!remainingTicks(world.t,warpEnd)
 if(reached){
  paused=true;warpEnd=null;speed=1
  waiting=limited=fraction=0
  note(D('Paused at '+elapsed(world.t),elapsed(world.t)+' に一時停止しました'))
 }
 // A full base save on every reported step can interrupt rendering five
 // times in a single jump. Share the three-second periodic save used by
 // fast-forward. Manual pause, page exit and reaching a target still save.
 if(reached||paused||held()){
  if(reached||held()||saveDue||performance.now()-saveTime>3000)save()
 }else if(saveDue||performance.now()-saveTime>Math.max(3000,30*saveMs)||!warpEnd&&!observingFast()&&
   (reason||last||paid!==w.accounts.latest||progress!==lastProgress))saveMs>20||!saveMs?saveBehind():save()
 lastProgress=progress
 if(!judged&&w.challenge&&!unsettled(w))concludeChallenge()
 return used
}
// Preserve synchronous manual QA stepping for existing scripts.
function advance(ticks=1,deadline=Infinity){
 invalidateBatch()
 const used=report(simulate(world,controls(ticks,deadline-performance.now())))
 easyStep()
 return used
}
function play(dt,sync=false){
 if(developer?.held)return
 if(paused||held()||inFlight()||covered()||document.hidden&&!stage.xr||dt<=0)return
 if(!sync&&canHandoff())return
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
 // Bound wall-clock work, never the size of a physics tick. While watching
 // Ryugu, retain unserved time across busy frames at a chosen speed.
 // A command, pause or speed change clears waiting in invalidateBatch.
 const background=!sync&&simulation.active
 const amount=warpEnd?ticks:
  speed===1000000&&world.trial&&!world.trial.done?Math.min(ticks,world.trial.end-Math.round(world.t*30)):ticks
 const job=controls(amount,speed===1?Infinity:background?48:clamp(dt*700,12,65))
 if(!sync&&speed===1)pendingRealTime=job
 function done(next,result){
  pendingRealTime=null
  // The count belongs to the operator. Worker mirrors omit updates to this
  // list between commands, so carry it across only accepted responses.
  next.completions=world.completions
  const site=w.impacts.indexOf(u.impact)
  if(site>=0)u.impact=(next.downlink?.report||next).impacts[site]
  previous=world===next||next.downlink?null:w
  world=next;committedAt=performance.now()
  if(__QA__)physicsMs+=result.ms
  const used=report(result)
  easyStep()
  if(background&&observingFast()&&!paused&&!held()&&used<ticks)waiting+=(ticks-used)*DT/speed
  limited=speed>1&&!held()&&used<ticks?used*DT/dt:0
  if(result.reason||held()||paused){
   waiting=0;then=performance.now()
   readout()
  }else if(background&&simulation.active&&waiting>0){
   // During a long haul one or more display frames may have elapsed
   // while the worker was busy. Submit those requests without a RAF gap.
   const elapsed=waiting;waiting=0
   play(elapsed)
  }
 }
 if(sync)done(world,(u.helmet&&!world.teleop.active?simulateHere:simulate)(world,job))
 else simulation.run(world,job,done)
}
// One display frame: play() asks for the ticks that are due, usually in the
// worker, and drawFrame() shows the latest world that came back.
function loop(now,frame){
 developer?.watch()
 loading.tick()
 watchVRDemo()
 // A headset that was laid down sends no frames. Do not make up for them.
 const dt=Math.min(stage.xr?.25:Infinity,Math.max(0,(now-then)/1000));then=now
 if(headset.active?.closing||headset.prompt&&!headset.active)return
 if(openDesk()){openDesk().tick(dt,frame,now);return}
 if(handoffProject())return
 if(headsetSign&&stage.xr){if(frame)headsetSign.draw(frame,stage.xrSpace,now);return}
 if(headset.active?.waiting)return
 // The clock stopped before the postponed save found a tick to follow.
 if(saveDue&&w&&(paused||held()))save(false,true)
 if(!w){
  sound.update('title',null,false,document.hidden||exited)
  if(preparingGraphics&&!document.hidden){
   if(preparingGraphics.next().done){
    preparingGraphics=null
    preparationMessage()
    // A still picture. Traced light needs a second to average, then rests.
    homeSamples=stage.rays?.admitted?60:1
    homeBudget=u.graphics.cinematic?120:0
   }
  }else if(homeSamples&&!document.hidden){
   homeSamples--;drawHome()
   // The landing site adds nearby stones in batches. Let the still settle
   // after the last tile, but also stop if an optional texture never arrives.
   if(homeBudget>0&&u.graphics.cinematic&&$('home')){
    homeBudget--
    if(!soilReady||stage.terrainPending)homeSamples=6
   }
  }
  if(!stage.setAnimationLoop)requestAnimationFrame(loop)
  return
 }
 if(preparingFlight==='paint'){
  // Paint the controls and the preparation message before shader compilation.
  preparingFlight=true
  if(!stage.setAnimationLoop)requestAnimationFrame(loop)
  return
 }
 // The opening may still be linking when the landing is selected.
 // Keep its controls responsive. Skipping cancels this wait immediately.
 if(preparingFlight&&!modal&&!document.hidden&&stage.primeFlight?.(u.graphics,u.flight)===false){
  if(!stage.setAnimationLoop)requestAnimationFrame(loop)
  return
 }
 if(stage.xr&&u.helmet)sampleWalk(u,w,frame,stage.xrSpace,now)
 if(u.intro<9&&!document.hidden&&!modal&&!preparingFlight&&!covered()){
  // A shader compile or a restored tab must not skip an entire shot.
  showFilm(filmTime+Math.min(dt,.25))
 }
 else play(dt)
 if(stage.xr&&u.helmet)finishWalk(u,w,fraction)
 if(stage.xr&&u.helmet?.gait&&u.helmet.tracking.feet?.landing)sound.footstep()
 breathe(dt)
 if(now-soundTime>90){
  sound.update(inFlight()?'flight':'surface',w,u.mode==='drive'||u.mode==='build',document.hidden||paused||held()||preparingFlight,
   u.flight?{phase:u.flight.phase,...cabinSignals(u.flight,u.intro)}:undefined,u.rover)
  soundTime=now
 }
 // Nobody reads the monitor's panels from inside a headset. Keep them near the
 // world, but not at the cost of a missed picture ten times a second.
 if(now-uiTime>(stage.xr?1000:90)||$('game').hidden&&!world.teleop.active&&!inFlight()){readout();uiTime=now}
 if(message<now)$('toast').hidden=true
 // Programs of the flat view are no use in the headset. Put it on while they
 // are still linking, and its own picture comes first.
 // On the initial spacewalk card there is no desktop view to show yet.
 // Submitting its shader links here can stall the first XR waiting sign
 // behind an entire abandoned compile queue. The flat action closes the
 // card and resumes this same generator with its normal loading message.
 if(modal==='vrDemo'&&vrDemo&&!vrDemo.begun&&preparingGraphics&&!stage.xr){
  if(!manual&&!stage.setAnimationLoop)requestAnimationFrame(loop)
  return
 }
 if(stage.xr&&preparingGraphics&&!u.helmet?.headset){
  preparingGraphics.return()
  preparingGraphics=null
  preparationMessage()
 }
 if(preparingGraphics&&!document.hidden){
  if(preparingGraphics.next().done){
   drawFrame(0)
   lastDraw=now
   preparingGraphics=null
   preparationMessage()
   arrived()
  }
 }else if(stage.xr||!document.hidden&&pacer.tick(now,u.graphics,display,canMeasure(now))){
  drawFrame(Math.min(.22,Math.max(0,(now-lastDraw)/1000)))
  if(stage.xr&&u.helmet?.stickWalking&&u.helmet.gait&&u.helmet.tracking.lastPose?.landings.length)sound.footstep()
  lastDraw=now
  arrived()
  if(preparingFlight&&!modal){
   // Three creates the launch models and GPU programs on the first draw.
   // Count down only after that frame has actually been submitted.
   preparingFlight=false
   arrived()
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
 window.lab={home,get iconStats(){return {count:productImages?.cache.size,waiting:productImages?.waiting.size,bytes:productImages?.bytes}},async iconSheet(jp){ja=jp;return iconSheet(H,world,ja,name,productImages)},get projection(){return lastProjection},get objects(){return visibleObjects},atlas,get w(){return world},u,adapt:render,plan:planFlight,launch(s){seek(s);render()},render(t){
   if(t===9){atGoal=false;setFlight(PRELUDE,t)}
   else if(t!=null)seek(PRELUDE+t)
   render()
  },film(t){showFilm(t);render()},
  quality(level,changes){
   slow=false
   const g=chooseProfile(u.graphics,preset(level))
   applyGraphics(Object.keys(changes).length?preferences({...g,preset:'custom',...changes}):g,false)
  },
  async prepareView(){
   if(!manual||stage.fallback)return
   for(const _ of drawFrame(0,true))await new Promise(requestAnimationFrame)
  },
  sampleCatalog(){return productImages.sample([...document.querySelectorAll('#shapeList img')])},
  manufacture(options){stage.manufacture(options)},
  run(s){if(!held()&&!paused)advance(Math.round(30*s));readout()},
  benchmark(dt,now=performance.now()){
   play(dt)
   // The page's own readouts and an open window, at the rate of the live loop.
   if(now-uiTime>90){readout();uiTime=now}
   const physics=physicsMs,end=performance.now()
   physicsMs=0
   if(!pacer.tick(now,u.graphics,display))return {skip:true,physics,worker:simulation.active}
   u.benchmark=true
   drawFrame(Math.min(dt,.22))
   u.benchmark=false
   const {calls,triangles}=stage.info.render
   return {physics,draw:performance.now()-end,calls,triangles,worker:simulation.active}
  },
  future:tourDesk,trial:visitDesk,project:constructionDesk,get waiting(){return !!headsetSign},get worker(){return simulation.active},get busy(){return simulation.busy},
  frame(s){play(s,true);readout()},cmd:dispatch,advance,get modal(){return modal},get shown(){return shown},get speed(){return speed},get call(){return {...guideContext(),reason:lost.offered,offer:room.offer}}}
}
if(checks)checks=openChecks()
readout();if(!w){home(true);photosReady.then(drawHome)}else loading.close(true)
// The VR launcher opens the page at the trial itself.
if(!w&&location.hash==='#moonwalk')photosReady.then(()=>{if($('home'))launch({baseStart:'moonwalk'})})
if(!w&&location.hash==='#cinematic')photosReady.then(()=>{if($('home'))dispatch('cinematic')})
if(!w&&location.hash==='#visit')photosReady.then(()=>{if($('home'))dispatch('trial')})
if(!w&&location.hash==='#arrival')photosReady.then(()=>{if($('home'))dispatch('arrival')})
if(!w&&location.hash==='#testyard')photosReady.then(()=>{if($('home'))dispatch('testyard')})
if(!w&&location.hash==='#debug')photosReady.then(openDeveloper)
if(checks&&!w&&location.hash==='#checks')Promise.all([photosReady,checks.ready]).then(()=>{if($('home')&&!checks.run)dialog('checks')})
if(!manual)photosReady.then(()=>{then=performance.now();if(stage.setAnimationLoop)stage.setAnimationLoop(loop);else requestAnimationFrame(loop)})
