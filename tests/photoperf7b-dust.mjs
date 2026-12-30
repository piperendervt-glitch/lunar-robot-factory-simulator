import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import {Scene} from 'three'
import {vrOptions,vrFilmTone,vrDust,chooseWalk,loadWalk} from '../src/vr-options.mjs'
import {headsetPictures} from '../src/vr-demo.mjs'
import {trialDesk} from '../src/trial-desk.mjs'
import {seenUtc,setSeen} from '../src/future-date.mjs'
import {wheelDustTier} from '../src/future-traffic.mjs'
import {dustOcclusion} from '../src/future-dust.mjs'
import {curtain} from '../src/future-scatter.mjs'
import {budgets,branches,drawBudget,lastLaunch,launchGLSL} from '../src/future-grain-launch.mjs'
import {preset} from '../src/graphics.mjs'
import {uploadVisit} from '../src/visit-geometry.mjs'
import {playLog} from '../src/play-log.mjs'
import {readLog} from '../src/play-lines.mjs'

const original={vrWalk:{...vrOptions},vrFilmTone,vrDust},day=seenUtc()
const noop=()=>{},screen=preset('photoreal'),device={graphics:screen,vrWalk:{mode:'arms'}}
const load=()=>loadWalk(k=>device[k],(k,v)=>{device[k]=v})
const globals={__QA__:true,window:{addEventListener:noop},document:{addEventListener:noop,
 getElementById:()=>({}),body:{classList:{add:noop,remove:noop}}}}
const saved=[...Object.keys(globals),'location','fetch'].map(k=>[k,Object.getOwnPropertyDescriptor(globalThis,k)])
try{
 Object.assign(globalThis,globals)
 load()
 assert.equal(vrDust,1)
 for(const ja of [true,false])for(const landing of [false,true]){
  const ui={D:(en,jp)=>ja?jp:en,button:(k,s,c='')=>'<button data-key="'+k+'" class="'+c+'">'+s+'</button>'}
  // Inspect the preset selected at requestSession, after the card preview.
  const stage={}
  const enterHeadset=({prepare})=>{stage.excursion=()=>({scene:{userData:{}}});return prepare(()=>true)}
  const t=trialDesk(ui,stage,{},noop,noop,()=>screen,{enterHeadset})
  await t.action(landing?'arrive':'')
  assert.equal(t.side,'easy')
  assert.doesNotMatch(t.card()[1],/vrWalk:dust/)
  assert.equal(wheelDustTier(t.u.graphics),1)
  await t.action('more')
  assert.equal(t.side,'detail')
  const html=t.card()[1]
  assert.match(html,ja?/ヘッドセットの砂ぼこり.*軽い.*細かい/:/Dust in the headset.*Lightweight.*Fine/)
  assert.match(html,/vrWalk:dust:1" class="sel"/)
  assert.doesNotMatch(html,/vrWalk:dust:2/)
  chooseWalk('vrWalk:dust:3')
  assert.match(t.card()[1],/vrWalk:dust:3" class="sel"/)
  assert.equal(device.vrDust,3)
  load()
  assert.equal(vrDust,3)
  assert.equal(wheelDustTier(t.u.graphics),1)
  await t.action('more')
  await t.action('vr')
  assert.ok(t.entered)
  assert.equal(t.side,'')
  const g=t.u.graphics
  assert.equal(wheelDustTier(g),3)
  assert.equal(g.density,1)
  assert.equal(g.aa,4)
  assert.equal(Object.hasOwn(headsetPictures.smooth(),'dustTier'),false)
  chooseWalk('vrWalk:dust:1')
  assert.equal(wheelDustTier(g),3,'frozen until the next visit')
  assert.equal(wheelDustTier(headsetPictures.smooth('visit',landing)),1)
  assert.deepEqual(device,{vrDust:1,graphics:preset('photoreal'),vrWalk:{mode:'arms'}})
  t.stop()
 }
 for(const [qa,tier,expected] of [[true,2,2],[false,2,1],[false,3,3],[true,'3',1],[true,0,1],[true,4,1]]){
  globalThis.__QA__=qa
  device.vrDust=tier
  load()
  assert.equal(wheelDustTier(headsetPictures.smooth('visit')),expected)
 }
 // Exercise the actual header writer with an in-memory recorder.
 globalThis.location={protocol:'http:'}
 let header,done
 const savedLog=new Promise(resolve=>{done=resolve})
 globalThis.fetch=async(url,options)=>{
  if(url==='/record/')return {ok:true,json:()=>({folder:'test'})}
  header=readLog(new TextDecoder().decode(options.body)).head
  return {ok:true,json:()=>({size:options.body.length})}
 }
 const recorder=playLog({D:en=>en},noop,done)
 recorder.mic.open=noop
 await recorder.arm()
 chooseWalk('vrWalk:dust:3')
 assert.equal(recorder.begin({visit:'tour'}),true)
 chooseWalk('vrWalk:dust:1')
 recorder.end()
 await savedLog
 assert.equal(header.dustTier,3)
}finally{
 setSeen(day)
 loadWalk(k=>original[k])
 for(const [k,d] of saved)if(d)Object.defineProperty(globalThis,k,d);else delete globalThis[k]
}

// Both the eye and the sparse solar pass allocate their largest geometry
// at construction. Exercise the upload before letting the clock advance.
const sun={x:1,y:0,z:.01},scene=new Scene(),uploaded=[]
const renderer={xr:{getSession:noop},getRenderTarget:noop,setRenderTarget:noop,
 getClearColor:noop,getClearAlpha:noop,setClearColor:noop,clear:noop,initTexture:noop,
 render(o){if(o.isScene)for(const child of o.children)uploaded.push(child.geometry)}}
const shade=dustOcclusion(sun,renderer),dust=curtain(sun,null,shade)
scene.add(dust.root)
scene.userData.visitGeometry=()=>[shade.pass.geometry]
for(const _ of uploadVisit(renderer,scene,null,null,[])){}
const {geometry:g,material:m}=dust.root,u=m.uniforms,pass=shade.pass.geometry
assert.ok(uploaded.includes(g)&&uploaded.includes(pass))
assert.equal(g.attributes.position.count,drawBudget(3))
assert.equal(pass.attributes.position.count,budgets[3]/8)
const car={x:0,y:0,z:0,yaw:0},frame={car,lead:{...car,x:18}}
function sample(t,graphics){
 const tier=wheelDustTier(graphics)
 dust.update(t,tier,false,null,frame,graphics.tourVR)
 assert.equal(dust.root.material,m)
 assert.equal(dust.root.geometry,g)
 assert.equal(shade.pass.geometry,pass)
 assert.equal(u.grainSlots.value,budgets[tier])
 assert.equal(u.grainBranches.value,branches[tier])
 assert.equal(g.drawRange.count,drawBudget(tier))
 assert.equal(pass.drawRange.count,budgets[tier]/8)
 return [u.now.value,u.grainSlots.value,u.grainBranches.value,u.grainShare.value,g.drawRange.count]
}
const fine={tourVR:true,density:1,dustTier:3}
const start=sample(50,fine)
// Work from the shader's actual rounded constants. At the first skipped
// picture even the oldest possible birth (4 s before) is past the soil.
const speed=Number(launchGLSL.match(/const float cruise=([\d.]+)/)[1])
const end=Number(launchGLSL.match(/chain>([\d.]+)/)[1])
const [,lag,head]=launchGLSL.match(/rideChain\(birth-carID\*([\d.]+),v,drive\)\+carID\*([\d.]+)/).map(Number)
assert.ok(launchGLSL.includes('float period=group<.45?1.08:(group<.75?1.85:4.0)'))
for(const id of [0,1]){
 const t=lastLaunch-id*lag
 assert.ok(t>4&&Math.fround(speed*(t-2)+id*head)>end)
}
for(const dustTier of [1,2,3]){
 sample(lastLaunch+3.99,{...fine,dustTier})
 for(const t of [lastLaunch+4,155,295]){
  dust.update(t,dustTier,false,null,frame,true)
  assert.equal(g.drawRange.count,0)
  assert.equal(u.dustCount.value,0)
  assert.equal(u.now.value,t)
 }
 sample(155,{...screen,dustTier})
 assert.deepEqual(sample(50,fine),start)
 assert.deepEqual(sample(50,{...screen,dustTier}),start)
}
assert.equal(wheelDustTier(preset('high')),2)
assert.equal(wheelDustTier(preset('low')),0)

// A different machine may have a different local choice. Restore the
// recorded cut before the first step. Earlier recordings were always 1.
const replay=readFileSync(new URL('./play-replay.js',import.meta.url),'utf8')
for(const [tier,expected] of [[3,3],[2,2],[1,1],[undefined,1],[9,1]]){
 const u={graphics:{...fine,dustTier:tier===3?1:3}},window={}
 const trial={u,log:{mark:noop},follow:noop,landing:false}
 runInNewContext(replay,{window,lab:{trial},fakeHeadset:{step:noop}})
 await window.replayVisit({head:{visit:'tour',dustTier:tier},events:[],frames:[]})
 assert.equal(wheelDustTier(u.graphics),expected)
 assert.equal(wheelDustTier(screen),3)
}
console.log('PASS P7b headset dust, entry choice, resident geometry and replay')
