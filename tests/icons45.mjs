import assert from 'node:assert/strict'
import {Box3,MeshStandardMaterial} from 'three'
import {init,quote,request,builderIssue,future,SAVE_VERSION} from '../src/sim.mjs'
import {chooseBuilder} from '../src/construction.mjs'
import {presets,items,itemName} from '../src/manifest.mjs'
import {freight} from '../src/supply.mjs'
import {specs,rates} from '../src/power.mjs'
import {instruments,instrumentPanel} from '../src/cockpit.mjs'
import {roverPresets} from '../src/rover.mjs'
import {shapes} from '../src/masonry.mjs'
import {buildingKinds,blueprints} from '../src/architecture.mjs'
import {habKinds,townQuote} from '../src/town.mjs'
import {townDraft} from '../src/town-ui.mjs'
import {serviceQuote} from '../src/services.mjs'
import {kinds as lines} from '../src/line-build.mjs'
import {driverDraft,alignment} from '../src/driver-ui.mjs'
import {driverPlan} from '../src/driver-work.mjs'
import {recipes,metalMass,metalName,metalQuote} from '../src/metallurgy.mjs'
import {options,machineIds,bill} from '../src/machines.mjs'
import {metalGroups,recipePart,partKey} from '../src/production-items.mjs'
import {production,productionIconKeys} from '../src/production-ui.mjs'
import {billPanel} from '../src/machine-ui.mjs'
import {masonryUI} from '../src/masonry-ui.mjs'
import {catalog,catalogRows,categoryOrder,categories,searchIndex,searchImage,permitted,toolbar,defaultBar} from '../src/console-ui.mjs'
import {modelKeys,modelAliases} from '../src/icon-models.mjs'
import {materialKeys,materialAliases} from '../src/icon-materials.mjs'
import {iconObject} from '../src/icon-renderer.mjs'
import {enableIcons} from '../src/icons.mjs'

const available=new Set([...modelKeys,...materialKeys])
assert.equal(available.size,modelKeys.length+materialKeys.length,'duplicate model registration')
const requireKey=k=>assert.ok(available.has(k),'No object drawing for '+k)
for(const [key,source] of Object.entries({...modelAliases,...materialAliases})){
 requireKey(key)
 requireKey(source)
 assert.notEqual(key,source)
}
assert.deepEqual(new Set(Object.keys(items)),new Set(Object.keys(freight)))
for(const k of Object.keys(freight)){
 requireKey('cargo:'+k)
 for(const ja of [false,true])assert.ok(itemName(k,ja))
}
for(const k of Object.keys(metalMass))requireKey('metal:'+k)
for(const k of productionIconKeys)requireKey(k)
assert.deepEqual(new Set(metalGroups.flatMap(([, ,ids])=>ids)),new Set(Object.keys(recipes)))
assert.deepEqual(new Set(categoryOrder),new Set(Object.keys(categories)))
assert.equal(SAVE_VERSION,40)

const u={sel:0,dir:0,h:1,shape:'frame',k:'',metal:'',tie:false,who:-1}
function view(ja){
 const D=(en,jp)=>ja?jp:en
 const ui={ja,D,direction:'+X',ico:()=>'<svg></svg>',duration:String,elapsed:String,txt:String,
  name:k=>items[k]?itemName(k,ja):metalName(k,ja),button:(k,s,c='')=>'<button data-key="'+k+'" class="'+c+'">'+s+'</button>'}
 ui.stone=masonryUI(ui)
 return ui
}
function images(html){
 const keys=[]
 for(const [img] of html.matchAll(/<img\b[^>]*>/g)){
  const key=img.match(/data-icon="([^"]+)"/)?.[1]
  assert.match(img,/alt="[^"]+"/)
  assert.doesNotMatch(img,/alt="(?:undefined|null|NaN)"/)
  requireKey(key)
  keys.push(key)
 }
 return keys
}

function furnished(){
 const w=init({...presets.standard,realism:{preset:'standard'}})
 Object.assign(w,{feed:5000,tailings:6000,free:true,spares:900,cores:12,ties:5})
 Object.assign(w.cargo,{film:1,mirror:1})
 for(const k of Object.keys(w.metal.stock))w.metal.stock[k]=20
 w.metal.slag=24
 for(const k of ['earthBorer','earthLock','earthDock','earthTunnel','earthPod','ebm','coilKit','driverHead','pulser','rotorBank'])w.equipment[k]=10
 w.blueprints.push({name:'Plate',pieces:[{x:0,y:0,kind:'base',rot:0,level:0,material:'ceramic'}]})
 return w
}

// Compare the filter against the command path independently. An unspecified
// route still needs waypoints. A delivery opens the ordering screen.
function canPlace(w,state,cmd){
 const [group,k,index]=cmd.split(':')
 if(cmd==='spaceport')return !serviceQuote(w,w.port.ready?'lay':'pave')
 if(group==='route')return k==='driver'&&!driverPlan(w,alignment(driverDraft(w))).err
 if(group==='item'||!permitted(w,cmd))return false
 if(group==='town'){
  const point=w.habitats.find(h=>h.id===state.town?.room)||state.town||w.habitats[0]
  const p=townDraft(k==='iron'?'pod':k,point?.x,point?.y)
  if(k==='iron')p.shell='iron'
  if(k==='blueprint')p.index=+index
  return !townQuote(w,p).err
 }
 const {sel,dir}=state,who=chooseBuilder(w,state.who)
 const part={...state,k:'',metal:''}
 if(group==='kit')part.k=k
 else if(group==='shape')part.shape=k
 else if(k==='tie'||k==='brace'){
  part.metal=state.metal
  part.tie=k==='tie'?'local':'fiber'
 }else{
  part.metal=k
  part.shape=k==='beam'?'lintel':'column'
  part.h=1
 }
 const q=quote(future(w),sel,dir,part.h,part.k,part.shape,part.tie,part.metal)
 const ok=!q.err&&!builderIssue(w,who)
 // A successful construction check must also succeed as a real order
 // on a separate copy with the same inventories and reservations.
 if(ok)assert.equal(request(structuredClone(w),sel,dir,part.h,part.k,who,part.shape,part.tie,part.metal),'',cmd)
 return ok
}
const counts={},catalogued=new Set()
function checkCatalogue(w,state,ui){
 for(const row of searchIndex(w,ui))images(searchImage(w,state,row))
 const before=JSON.stringify(w),expected=new Set(),short=new Set()
 for(const section of categoryOrder){
  const rows=catalogRows(w,state,section,ui)
  const html=catalog(w,state,section,ui)
  images(html)
  const buttons=new Map([...html.matchAll(/<button data-key="([^"]+)" class="pickProduct[^"]*">([\s\S]*?)<\/button>/g)].map(([,cmd,body])=>[cmd,body]))
  assert.equal(buttons.size,rows.filter(r=>r.picture).length,section)
  counts[section]=Math.max(buttons.size,counts[section]||0)
  for(const row of rows){
   const {cmd}=row
   if(!row.picture){
    assert.doesNotMatch(cmd,/^(kit|member|shape|town|route|item):|^spaceport$/)
    continue
   }
   catalogued.add(cmd)
   const img=cmd==='spaceport'?'route:spaceport':cmd==='town:iron'?'town:pod':cmd==='town:yard'?'shape:frame':cmd.replace(/^item:/,'cargo:').replace(/^(town:blueprint):\d+$/,'$1')
   if(cmd==='town:iron')assert.match(buttons.get(cmd),/&quot;shell&quot;:&quot;iron&quot;/)
   assert.equal(images(buttons.get(cmd))[0],img,cmd)
   const ready=canPlace(w,state,cmd)
   assert.equal(row.ready,ready,cmd+' on #'+state.sel+' in '+section)
   if(ready)expected.add(cmd)
   if(row.list.some(part=>!part.ok))short.add(cmd)
  }
 }
 const filter=k=>catalogRows(w,state,'structure',ui,k).map(r=>r.cmd)
 assert.deepEqual(filter('ready'),[...expected])
 assert.deepEqual(filter('short'),[...short])
 // The menu offers what the stores and machines on hand can supply. The
 // chosen face is a separate fact, shown on each card.
 const stocked=filter('stocked')
 for(const cmd of expected)assert.ok(stocked.includes(cmd),cmd+' can be placed and must be listed as supplied')
 for(const cmd of stocked)assert.ok(!short.has(cmd)&&!cmd.startsWith('item:'),cmd+' is short or comes from Earth')
 assert.equal(JSON.stringify(w),before,'opening and filtering the catalogue must be read-only')
}

for(const ja of [true,false]){
 const ui=view(ja),w=furnished()
 const bus=rates(w)
 for(const item of instruments(w,ui.D,bus)){
  const panel=instrumentPanel(w,item,ui,bus,{fraction:1})
  assert.ok(images(panel.split('</h2>')[0]).length,item.id)
 }
 checkCatalogue(init(presets.minimum),u,ui)
 checkCatalogue(init(),u,ui)
 checkCatalogue(w,u,ui)
 const blocked=structuredClone(w)
 blocked.buildings.push({kind:'base',x:6,y:-9,rot:0,level:0,z:0})
 const hangar=catalogRows(blocked,u,'architecture',ui).find(r=>r.cmd==='town:hangar')
 assert.ok(hangar.list.some(part=>part.key==='cargo:feed'&&part.need>0)&&!hangar.ready)
 assert.doesNotMatch(hangar.summary,/^0$/)
 // An occupied face does not hide what the stores can supply. The card
 // says so, and the strict placement test still refuses it.
 const occupied=structuredClone(w)
 assert.equal(request(occupied,0,0),'')
 const frameRow=world=>catalogRows(world,u,'structure',ui).find(r=>r.cmd==='shape:frame')
 assert.ok(frameRow(w).ready&&frameRow(w).stocked)
 const taken=frameRow(occupied)
 assert.ok(!taken.ready&&taken.stocked&&!taken.missing)
 assert.equal(taken.state,ja?'材料あり · 設置先を選び直す':'Materials in hand · pick another spot')
 assert.ok(catalogRows(occupied,u,'structure',ui,'stocked').some(r=>r.cmd==='shape:frame'))
 assert.ok(!catalogRows(occupied,u,'structure',ui,'ready').some(r=>r.cmd==='shape:frame'))
 const bare=structuredClone(occupied)
 bare.feed=0
 assert.ok(frameRow(bare).missing&&!frameRow(bare).stocked)
 assert.match(catalog(w,u,'structure',ui),/data-key="filterCatalog:stocked"/)
 assert.match(catalog(Object.assign(structuredClone(w),{feed:43615.179}),u,'structure',ui),/43,615 \/ /)
 const find=text=>catalogRows(w,u,'observation',ui,'all',text)
 assert.ok(find(ja?'格納庫':'ＨＡＮＧＡＲ').some(r=>r.cmd==='town:hangar'))
 assert.deepEqual(find('xxxx-not-present'),[])
 assert.deepEqual(images(toolbar(w,u,defaultBar,false,ui)),defaultBar)
 // An additional face in the pending plan is available to a second
 // builder, except if a reservation already occupies that cell.
 assert.equal(request(w,0,0),'')
 const target={...u,sel:w.jobs[0].dest.id}
 checkCatalogue(w,target,ui)
 checkCatalogue(w,{...target,who:w.jobs[0].who},ui)
 assert.equal(request(w,0,2),'')
 checkCatalogue(w,target,ui)
}
for(const [prefix,keys] of [['shape',Object.keys(shapes)],['kit',Object.keys(specs)],
 ['town',[...Object.keys(buildingKinds),...Object.keys(blueprints),...habKinds,'iron','probe','blueprint:0']],
 ['route',[...lines,'driver']]]){
 for(const k of keys)assert.ok(catalogued.has(prefix+':'+k),'Absent in catalogue '+prefix+':'+k)
}
console.log('PASS construction pictures and placement filters',counts)

// Audit the actual quoted inputs and outputs. Some are determined by ore,
// return stock and the selected drive, rather than by a static recipe.
const productionKeys=new Set(productionIconKeys)
for(const ja of [true,false]){
 const w=furnished(),ui=view(ja),before=JSON.stringify(w)
 for(const [metalTab,[, ,ids]] of metalGroups.entries()){
  const html=production(w,{...ui,metalTab})
  images(html)
  for(const id of ids){
   const article=html.split('<article id="recipe-'+id+'"')[1]?.split('</article>')[0]
   assert.ok(article,'Missing recipe card '+id)
   const keys=images(article.split('<template>')[0]),q=metalQuote(w,id)
   assert.equal(keys[0],partKey(recipePart(id)),id)
   for(const [k,n] of [...Object.entries(q.input),...Object.entries(q.output)]){
    assert.ok(productionKeys.has(partKey(k)),id+' inventory '+k)
    if(n>0)assert.ok(keys.includes(partKey(k)),id+' icon '+k)
   }
   for(const k of q.machines)requireKey('cargo:'+k)
  }
 }
 for(const id of machineIds){
  const keys=images(billPanel(w,'plan',id,ui))
  assert.equal(keys[0],'metal:'+id)
  for(const r of bill(id,w.metal.design).rows)assert.ok(keys.includes(partKey(r.key)),r.key)
 }
 assert.equal(JSON.stringify(w),before,'opening recipes and bills must be read-only')
}
for(const id of machineIds)for(const [field,choices] of Object.entries(options))for(const choice of choices){
 const b=bill(id,{[field]:choice})
 for(const key of [...Object.keys(b.input),...b.rows.map(r=>r.key)]){
  assert.ok(productionKeys.has(partKey(key)),id+' '+field+' '+choice+' '+key)
 }
}
console.log('PASS',productionKeys.size,'production pictures,',Object.keys(recipes).length,'recipes,',Object.keys(freight).length,'manifest entries')

const w=furnished(),ui=view(false),before=JSON.stringify(w)
enableIcons(false)
try{
 const page=catalog(w,u,'architecture',ui)
 assert.ok(page.includes('town:hangar')&&page.includes('Hangar'))
 assert.doesNotMatch(page+production(w,ui),/<img\b/)
}finally{enableIcons(true)}

const paint=new MeshStandardMaterial({vertexColors:true})
function geometry(key,design){
 const model=iconObject(key,design,paint)
 assert.ok(model,key)
 model.updateMatrixWorld(true)
 const box=new Box3().setFromObject(model)
 assert.ok(!box.isEmpty()&&[...box.min.toArray(),...box.max.toArray()].every(Number.isFinite),key)
 let vertices=0
 model.traverseVisible(o=>{vertices+=o.geometry?.attributes.position.count||0})
 assert.ok(vertices>0,key)
 model.traverse(o=>{
  if(o.isInstancedMesh)o.dispose()
  o.geometry?.dispose()
  if(o.material!==paint)o.material?.dispose?.()
 })
 return [vertices,...box.min.toArray(),...box.max.toArray()]
}
for(const key of available)geometry(key,key==='town:blueprint'?w.blueprints[0]:undefined)
assert.notDeepEqual(geometry('cargo:rover',w.roverSpec),geometry('cargo:rover',roverPresets.haul))
assert.notDeepEqual(geometry('town:pod',{shell:'cloth'}),geometry('town:pod',{shell:'iron'}))
assert.notDeepEqual(geometry('route:bucket',{bucket:10}),geometry('route:bucket',{bucket:80}))
assert.notDeepEqual(geometry('town:blueprint',w.blueprints[0]),geometry('town:blueprint',blueprints.hangar))
paint.dispose()
assert.equal(JSON.stringify(w),before,'drawing from a design must preserve every world byte')
console.log('PASS',available.size,'finite object meshes, design-specific drawings, map fallback and unchanged saves')
