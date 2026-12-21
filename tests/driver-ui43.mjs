import assert from 'node:assert/strict'
import {init} from '../src/sim.mjs'
import {driverScene,ratedScene} from './driver-scenes.mjs'
import {driverDraft,driverPanel,driverSurveyPanel,driverWork,alignment,driverEditor,failure} from '../src/driver-ui.mjs'

const language=ja=>({ja,D:(en,jp)=>ja?jp:en,duration:String,credits:String,
 button:(key,title,cls,off)=>'<button data-key="'+key+'"'+(off?' disabled':'')+'>'+title+'</button>'})
const JP=language(true),EN=language(false)
const w=init(),draft=driverDraft(w)
draft.points=[{x:-5,y:-18},{x:13,y:-36}]
assert.equal(alignment(draft).az,135)
draft.options.follow=true
const before=structuredClone(w)
for(const ui of [JP,EN]){
 const {html}=driverSurveyPanel(w,draft,{target:'escape',kg:1000,g:30},ui)
 for(const name of ['rc','levelAt','follow','fillHeight','banks','supports','speed'])assert.ok(html.includes('name="'+name+'"'))
 for(const id of ['railMap','railProfile','railMetres'])assert.ok(html.includes('id="'+id+'"'))
 assert.ok(html.includes(ui.D('Interval min','間隔 分')))
 assert.ok(html.includes(ui.D('sinter feed','焼結材')))
 // A previously selected motor weighs 6.5 kg. The feed-only survey must
 // reflect the entered mass and ignore hidden settings from the launch panel.
 const previous={target:'escape',kg:1000,g:30,key:'motor',range:0,seconds:0,receiverUnits:0}
 assert.equal(driverSurveyPanel(w,draft,previous,ui).html,html)
 assert.ok(html.includes('<td>1000.0</td>'))
 assert.ok(!/NaN|Infinity|undefined/.test(html))
}
assert.deepEqual(w,before)
Object.assign(draft.options,{rc:500,levelAt:1})
assert.ok(driverEditor(w,draft,JP).html.includes('この先はモデルの範囲外です'))
draft.options.follow=false
assert.ok(!('rc' in alignment(draft))&&!('levelAt' in alignment(draft)))
assert.notEqual(driverEditor(w,draft,JP).preview.err,'model')
draft.options.pitch=46
assert.ok(driverEditor(w,draft,EN).html.includes('Beyond the limits of this model'))
const base=driverScene()
const warning=driverPanel(base,{},JP)
assert.ok(warning.includes('壊れる見込み')&&warning.includes('0–100 m')&&warning.includes('基礎の滑り'))
assert.ok(warning.includes('積み荷と台車を失います')&&warning.includes('必要な設備と物資が揃った場合'))
assert.ok(failure({at:0,phase:'pulse',mode:'anchor',stress:1.001},EN.D).includes('＞1.00×'))
assert.ok(warning.includes('<button data-key="shot:fire">'))
const local=driverScene(300,128,{switching:'local',supports:3})
local.driver.sections[0].pairs=[{limit:400}]
local.driver.sections[1].broken=true
local.driver.sections[2].pairs=[{limit:600}]
const powerDraft=driverDraft(local)
assert.ok(driverSurveyPanel(local,powerDraft,{},JP).html.includes('給電 0.4 kW'))
driverWork(local,powerDraft,'repair',100)
assert.ok(driverSurveyPanel(local,powerDraft,{},EN).html.includes('Charge limit 1.7 kW'))
const changed=driverDraft(base)
driverWork(base,changed,'upgrade',0)
changed.options.supports=3
const quote=driverEditor(base,changed,JP)
assert.equal(quote.preview.result.supports,3)
assert.equal(base.driver.sections[0].supports,1)
driverWork(base,changed,'bucket')
changed.options.bucket=45
assert.equal(driverEditor(base,changed,EN).preview.seg.bucket,45)
const rig=ratedScene()
rig.driver.legacyRisk=true
const risk=driverPanel(rig,{target:'escape',kg:350,receiverUnits:2},JP)
assert.ok(risk.includes('次の射出で壊れる見込み')&&risk.includes('受取能力')&&risk.includes('捕集船を契約 × 2'))
for(const ui of [JP,EN]){
 const message=driverPanel(rig,{speed:3000000},ui)
 assert.ok(message.includes(ui.D('Beyond the limits of this model','この先はモデルの範囲外です')))
}
console.log('PASS driver survey, stage selection, orders, physical limits and warnings in Japanese and English')
