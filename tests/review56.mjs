import assert from 'node:assert/strict'
import {init,command} from '../src/sim.mjs'
import {fieldLaunch} from '../src/field.mjs'
import {presets} from '../src/manifest.mjs'
import {cutIssue,digRefusal} from '../src/field-orders.mjs'
import {radioDesk} from '../src/control-voice.mjs'
import {defaults,rebind,searchIndex,windowKey} from '../src/console-ui.mjs'
import {masonryUI} from '../src/masonry-ui.mjs'
import {besidePin,labelSide} from '../src/explore.mjs'

const start=()=>fieldLaunch(init({...presets.standard,realism:{preset:'intro'}}))
const copy=w=>JSON.parse(JSON.stringify(w))
{
 // The reason shown before the click is the reason the order would return.
 const w=start(),r=w.rovers[0],before=copy(w),told=new Set()
 for(let ring=1;ring<14;ring++)for(let k=0;k<24;k++){
  const a=k*Math.PI/12,p={x:r.x+ring*Math.cos(a),y:r.y+ring*Math.sin(a)}
  const no=digRefusal(w,[0],p)
  const trial=copy(w)
  const err=command(trial,'field',[0,{kind:'dig',...p},false],0)
  if(no){assert.equal(err,no.issue);assert.equal(no.i,0);told.add(no.issue)}
  // Only the way there can still fail once the ground itself is clear.
  else assert.ok(!err||err==='blocked',err)
 }
 assert.ok(told.has('steepCut')&&told.has('pavedCut'))
 assert.deepEqual(copy(w),before)
}
{
 const w=start(),r=w.rovers[0],point={x:-1,y:-5},deck={x:-4,y:0}
 assert.equal(cutIssue(w,0,point),'')
 assert.equal(digRefusal(w,[0],point),undefined)
 assert.deepEqual(digRefusal(w,[0],deck),{i:0,issue:'pavedCut'})
 assert.equal(digRefusal(w,[],deck),undefined)
 // One rover of the group that can dig is enough.
 r.load=1e4
 w.rovers.push({...copy(r),load:0})
 assert.equal(digRefusal(w,[0],point).issue,'trayFull')
 assert.equal(digRefusal(w,[0,1],point),undefined)
 // A queued unload may empty the tray first.
 r.fieldTask={kind:'unload'}
 assert.equal(digRefusal(w,[0],point),undefined)
}
{
 // Ground that has not been reported is not judged.
 const w=start(),deck={x:-4,y:0}
 w.rovers[0].stale=true
 assert.equal(digRefusal(w,[0],deck),undefined)
 w.rovers[0].stale=false
 w.terrain={...w.terrain,estimated:true}
 assert.equal(digRefusal(w,[0],deck),undefined)
}
{
 const said=[],sound={say:key=>said.push(key),silence(){}}
 const state={seen:{},spoken:[],pending:[]},desk=radioDesk(sound,true,()=> 'ja',state)
 for(const id of ['opening-06','guide-welcome','guide-first'])desk.introduce(id)
 desk.update(null,0)
 desk.dismiss('guide-first')
 desk.dismiss('guide-rover')
 desk.dismiss(undefined)
 assert.deepEqual(desk.pending,['opening-06','guide-welcome'])
 desk.introduce('guide-first')
 desk.introduce('guide-rover')
 for(let now=0;now<2e5;now+=5000)desk.update(null,now)
 assert.deepEqual(said,['opening-06','guide-welcome'])
 // What has been spoken stays recorded as spoken.
 desk.dismiss('guide-welcome')
 assert.deepEqual(state.spoken,['opening-06','guide-welcome'])
}
{
 assert.equal(windowKey(defaults,'production','KeyP'),'production')
 assert.equal(windowKey(defaults,'production','KeyK'),'guide')
 assert.equal(windowKey(defaults,'guide','KeyG'),undefined,'driving is not a window')
 assert.equal(windowKey(defaults,'fleet','Space'),undefined)
 for(const open of ['confirm-title','keys','grade','lab','supply','menu',''])
  assert.equal(windowKey(defaults,open,'KeyP'),undefined,open)
 assert.equal(windowKey(rebind(defaults,'fleet','KeyP'),'ops','KeyP'),'fleet')
}
{
 const w=start()
 for(const ja of [true,false]){
  const D=(en,jp)=>ja?jp:en,button=(k,s)=>k+s
  const ui={D,button,ja,name:k=>k||'cell'}
  ui.stone=masonryUI(ui)
  const list=searchIndex(w,ui),at=cmd=>list.findIndex(row=>row.cmd===cmd)
  assert.equal(at('inspect:rover:0'),0)
  const last=list.findLastIndex(row=>row.cmd.startsWith('inspect:'))
  assert.ok(list.slice(0,last+1).every(row=>row.cmd.startsWith('inspect:')))
  for(const cmd of ['town:pod','kit:fab','item:core','rooms:0','heavy'])assert.ok(at(cmd)>last,cmd)
  assert.equal(list.find(row=>row.match.includes(ja?'大型掘削機':'large excavator'))?.cmd,'heavy')
  const occupied=searchIndex({...w,heavy:[{id:801,kind:'excavator'}]},ui)
  assert.deepEqual(occupied.filter(row=>row.match.includes(ja?'大型掘削機':'excavator')).map(row=>row.cmd),
   ['inspect:heavy:801','heavy','item:drumDrive','item:drumBits'])
  assert.ok(list.find(row=>row.match.includes(ja?'ふるい':'sieve')).cmd==='inspect:equipment:sieve')
 }
}
{
 const pin=[800,447,true],name='ホッパー'
 assert.equal(labelSide(pin,name,[]),'')
 assert.equal(labelSide(pin,name,[[760,402]]),' labelRight')
 assert.equal(labelSide(pin,name,[[760,402],[826,386]]),' labelBelow')
 assert.equal(labelSide(pin,name,[[760,402],[850,402]]),' labelHigh')
 assert.equal(labelSide(pin,name,[[800,400]],true),' labelHigh')
 assert.equal(labelSide(pin,name,[[800,400]],true,true),'')
 // With every side taken, the usual one is as good as any.
 assert.equal(labelSide(pin,name,[[760,402],[850,402],[800,370],[800,500]]),'')
 assert.deepEqual(besidePin([800,447,true],pin),[800,468,true])
 assert.deepEqual(besidePin([806,455,true],pin),[812.6,463.8,true])
 assert.deepEqual(besidePin([850,447,true],pin),[850,447,true])
 assert.deepEqual(besidePin([800,447,false],pin),[800,447,false])
}
console.log('PASS 56 reasons before a dig order, prompts already done, window keys, search order and hopper label')
