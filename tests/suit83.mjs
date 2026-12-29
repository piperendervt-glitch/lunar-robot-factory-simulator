// Inspect the merged stream consumed by the ray worker and the raster
// material. A scrub removes loose grains but keeps the underlying wear.
import assert from 'node:assert/strict'
import {PerspectiveCamera,Scene,Vector3} from 'three'
import {suitModel,soilSuit} from '../src/suit-model.mjs'
import {residentView} from '../src/resident-view.mjs'
import {helmetView} from '../src/helmet.mjs'
import {openSuit} from '../src/eva-physics.mjs'

const attributes=root=>root.children[0].geometry.attributes
const link=(root,name)=>root.userData.links.find(l=>l.name===name)
const standing=suitModel({person:1})
const folded=suitModel({person:1,fallen:true})
const distant=suitModel({person:1,far:true})

// Compare cloth reflectance before lighting. Weight by physical area
// so a densely stitched seam has no more influence than a plain panel.
{
 const driver=suitModel({person:1,driving:true,riding:true})
 soilSuit(driver,.18)
 const {position:p,color,surf,weather}=attributes(driver)
 const a=new Vector3(),b=new Vector3(),c=new Vector3()
 function cloth(parts,low,high){
  let area=0,flux=0
  for(const {name,first,end} of driver.userData.links){
   if(!parts.includes(name.replace(/-?1$/,'')))continue
   for(let i=first;i<end;i+=3){
    if(Math.abs(surf.getY(i)-.94)>.001)continue
    a.fromBufferAttribute(p,i)
    b.fromBufferAttribute(p,i+1).sub(a)
    c.fromBufferAttribute(p,i+2).sub(a)
    const weight=b.cross(c).length()/6
    for(let j=i;j<i+3;j++){
     const cover=weather.getX(j)
     flux+=weight*((1-cover)*color.getY(j)+cover*.1345)
     area+=weight
    }
   }
  }
  assert.ok(area>0&&flux/area>=low&&flux/area<=high,parts+' reflectance '+flux/area)
 }
 cloth(['hut'],.46,.52)
 cloth(['shoulder','arm','elbow','forearm'],.46,.52)
 cloth(['pelvis'],.40,.46)
 cloth(['thigh'],.36,.42)
 cloth(['shin'],.27,.33)
 cloth(['boot'],.20,.26)
}

function swatch(root,name,rough,film){
 const {wear,surf,color}=film?film.geometry.attributes:attributes(root)
 const {first,end}=film?{first:0,end:surf.count}:link(root,name)
 let count=0,sum=0,peak=0,low=1,bright=0
 for(let i=first;i<end;i++){
  if(rough!==undefined&&Math.abs(surf.getY(i)-rough)>1e-5)continue
  const w=wear.getW(i)
  assert.ok(w>=0&&w<=1)
  sum+=w
  peak=Math.max(peak,w)
  low=Math.min(low,w)
  bright=Math.max(bright,color.getY(i))
  count++
 }
 assert.ok(count>20&&sum/count>.01&&peak-low>.05,name+' missing or uniform wear '+rough)
 return {mean:sum/count,bright}
}

// Check the strip of white fabric immediately above the dark knee
// facing, separately from the tracks left farther up by the fingers.
function legWear(root,s){
 const {wear,rub,surf}=attributes(root)
 const bands=[[],[],[],[],[],[]]
 let left=false,right=false
 for(const part of ['knee','thigh','pelvis']){
  const {first,end}=link(root,part==='pelvis'?part:part+s)
  for(let i=first;i<end;i++){
   if(Math.abs(surf.getY(i)-.94)>.001)continue
   const x=wear.getX(i)*s,y=wear.getY(i),h=wear.getZ(i),w=wear.getW(i)
   if(part==='pelvis'){
    if(x>.05&&x<.16&&y>.06&&h>.05&&h<.09)bands[4].push(w)
    continue
   }
   if(Math.abs(x)>.075)continue
   // Keep the front and seat samples the same distance below the hip (+32 mm).
   if(h>.847&&h<.892&&y<-.06)bands[5].push(w)
   if(y<.06)continue
   // Sample the same strips relative to the raised knee bearing (+13 mm).
   if(h>.583&&h<.626)bands[0].push(w)
   if(h>.653&&h<.707)bands[1].push(w)
   if(h>.755&&h<.813)bands[2].push(w)
   if(h>.847&&h<.892)bands[3].push(w)
   if(rub.getY(i)<-.22){
    left||=rub.getX(i)<-.35
    right||=rub.getX(i)>.35
   }
  }
 }
 const [edge,middle,top,hip,waist,rear]=bands.map(b=>b.reduce((a,w)=>a+w,0)/b.length)
 assert.ok(edge>.72&&edge>middle+.1&&middle>top+.15,'knee fade '+s+' '+[edge,middle,top])
 assert.ok(top>hip&&hip>waist&&rear>hip+.025,'upper thigh and seat '+s+' '+[top,hip,waist,rear])
 assert.ok(left&&right,'contact across the thigh '+s)
}

// The broad deposit and a local scrape are independent. A whole sleeve
// covered in sharp marks must fail even if its mean colour is right.
function jacketWear(root){
 const {wear,rub,surf}=attributes(root)
 for(const {name,first,end} of root.userData.links){
  if(!/^(arm|forearm|elbow|hut|pelvis|helmet)/.test(name))continue
  let count=0,contacts=0,heavy=0,age=0
  for(let i=first;i<end;i++){
   const r=Math.round(surf.getY(i)*1000)
   if(name==='helmet'){
    // 84 separates the satin shell from the glossy wrist equipment.
    if(r!==406||wear.getZ(i)<.145)continue
    assert.ok(wear.getW(i)<.27,'dark blotch on the crown')
   }else{
    if(r!==940)continue
    if(rub.getY(i)>.56)contacts++
    if(rub.getY(i)>.56&&rub.getX(i)>.38)heavy++
   }
   age+=wear.getW(i)
   count++
  }
  assert.ok(count>20&&age/count>.045,name+' missing film')
  if(name==='helmet'){
   assert.ok(age/count>.11,'missing crown haze')
   continue
  }
  assert.equal(heavy>0,['hut','forearm1','elbow-1'].includes(name),name+' rubbed cloth')
  if(name==='pelvis'){
   assert.ok(contacts===0&&age/count>.2,'continuous hip film')
  }else assert.ok(contacts>0&&contacts<count*.14,name+' isolated marks '+contacts+'/'+count)
 }
}

for(const root of [standing,folded,distant]){
 soilSuit(root,0)
 jacketWear(root)
 assert.equal(root.children.length,root===distant?1:2)
 for(const {name} of root.userData.links)swatch(root,name)
 for(const r of [.406,.31,.91])swatch(root,'helmet',r)
 // Near gold moved to the glass batch but still carries the same wear.
 swatch(root,'helmet',.087,root.children[1])
 for(const s of [-1,1]){
  const cap=swatch(root,'hand'+s,.57),shield=swatch(root,'hand'+s,.84)
  assert.ok(cap.mean>.8&&cap.bright>.18&&shield.mean>.73,'grey caps with exposed tips and worn shield '+s)
  legWear(root,s)
  swatch(root,'forearm'+s,.68)
  swatch(root,'knee'+s,.84)
  const boot=swatch(root,'boot'+s,.94),shin=swatch(root,'shin'+s,.94)
  const thigh=swatch(root,'thigh'+s,.94)
  assert.ok(boot.mean>.3&&shin.mean>thigh.mean,'old dust below knee '+s)
 }
 // Green-channel maxima of the unweathered shell and white cloth.
 assert.ok(swatch(root,'helmet',.406).bright>.9*.815)
 assert.ok(swatch(root,'hut',.94).bright>.9*(root===distant?.817:.827))
}
swatch(standing,'hatch',.96)
swatch(standing,'console',.52)

// Person 5 has exactly the same assignment tape as 1. Reuse the actual
// view cache so a stale suit or a seed based on the tape alone will fail.
const scene=new Scene(),render=residentView(scene)
function wearer(person){
 const eva={person,phase:'outside',suit:{grit:0},visor:true,x:0,y:0,z:0,move:{x:0,y:1}}
 const crew={enabled:true,eva,people:[{id:person}]}
 render({crew,habitats:[]},{x:0,y:20,z:1},()=>0,false)
 const {color,wear,rub}=attributes(scene.children.find(o=>o.visible))
 return [color.array.slice(),wear.array.slice(),rub.array.slice()]
}
const a=wearer(1),b=wearer(5),c=wearer(1)
for(let k=0;k<a.length;k++){
 assert.ok(c[k].every((v,i)=>v===a[k][i]),'repeatable pattern '+k)
 let changed=0
 for(let i=0;i<a[k].length;i++)if(a[k][i]!==b[k][i])changed++
 assert.ok(changed>.05*a[k].length,'wear follows wearer '+k)
}

// Compare the overlapping surfaces in the same 5 mm cells, rather
// than averaging over the entire cuff, hand or waist.
function seam(root,from,to){
 const {position:p,wear,weather,surf}=attributes(root)
 const a=link(root,from),b=link(root,to),cells=new Map()
 const cell=i=>[p.getX(i),p.getY(i),p.getZ(i)].map(x=>Math.floor(x/.005)).join()
 for(let i=a.first;i<a.end;i++)cells.set(cell(i),i)
 let n=0,old=0,fresh=0
 for(let j=b.first;j<b.end;j++){
  // The waist seam is the turned hem under the belt. Exclude the
  // buckle, webbing and the belly that touches the lap when kneeling.
  if(to==='hut'&&(Math.abs(surf.getY(j)-.94)>1e-5||Math.abs(wear.getZ(j))>.04))continue
  const i=cells.get(cell(j))
  if(i===undefined)continue
  n++
  old+=Math.abs(wear.getW(i)-wear.getW(j))
  fresh+=Math.abs(weather.getX(i)-weather.getX(j))
 }
 assert.ok(n>10&&old/n<.12&&fresh/n<.12,from+' to '+to+' '+[n,old/n,fresh/n])
}
// At the boot the gaiter lies over the overshoe. Compare the two
// strips at the same height rather than assuming welded vertices.
function ankle(root,s){
 const {wear,weather,surf,color}=attributes(root)
 function edge(name){
  const {first,end}=link(root,name+s)
  let n=0,age=0,coat=0,albedo=0
  for(let i=first;i<end;i++){
   const h=wear.getZ(i)
   if(h<.145||h>.18||Math.abs(surf.getY(i)-.94)>.001)continue
   n++
   age+=wear.getW(i)
   coat+=weather.getX(i)
   albedo+=color.getY(i)
  }
  assert.ok(n>100)
  return [age/n,coat/n,albedo/n]
 }
 const foot=edge('boot'),leg=edge('shin')
 assert.ok(foot.every((v,i)=>Math.abs(v-leg[i])<.1),'ankle '+s+' '+foot+' vs '+leg)
}
for(const root of [standing,folded,distant]){
 const {color,wear,dust,weather}=attributes(root)
 const base=color.array.slice(),fixed=wear.array.slice()
 for(const grit of [.1,.35,.65,1]){
  const before=dust.array.slice(),coating=weather.array.slice()
  soilSuit(root,grit)
  assert.ok(dust.array.every((v,i)=>v>=before[i]))
  assert.ok(weather.array.every((v,i)=>v>=coating[i]))
  for(const {name,first,end} of root.userData.links){
   if(!/^(pelvis|hut|console|plss|thigh|knee|shin|boot|forearm|hand)/.test(name))continue
   let rise=0
   for(let i=first;i<end;i++)rise+=weather.array[i]-coating[i]
   assert.ok(rise>0,name+' no additional grains at '+grit)
  }
  if(root!==distant&&[.35,1].includes(grit)){
   seam(root,'pelvis','hut')
   for(const s of [-1,1]){
    ankle(root,s)
    seam(root,'hand'+s,'forearm'+s)
    seam(root,'pelvis','thigh'+s)
    seam(root,'shin'+s,'knee'+s)
    seam(root,'knee'+s,'thigh'+s)
   }
  }
 }
 soilSuit(root,0)
 assert.ok(wear.array.every((v,i)=>v===fixed[i]))
 assert.ok(color.array.every((v,i)=>v===base[i]))
 assert.ok(weather.array.every(x=>x===0)&&dust.array.every(x=>x===0))
}

// These rigid parts have the same cut in both poses. Compare matching
// vertices, including the boots after the calves have folded underneath.
for(const root of [standing,folded])soilSuit(root,.35)
function sameCut(a,b,first,other,count,name){
 for(const [key,component] of [['wear','getX'],['wear','getY'],['wear','getZ'],
  ['wear','getW'],['rub','getX'],['rub','getY'],['weather','getX'],['color','getY']]){
  let sum=0
  for(let i=0;i<count;i++)sum+=Math.abs(a[key][component](first+i)-b[key][component](other+i))
  assert.ok(sum/count<.0001,name+' moves in '+key+'.'+component+' '+sum/count)
 }
}
for(const name of ['helmet','plss','hand-1','hand1','boot-1','boot1']){
 const a=link(standing,name),b=link(folded,name)
 assert.equal(a.end-a.first,b.end-b.first)
 sameCut(attributes(standing),attributes(folded),a.first,b.first,a.end-a.first,name)
}

// Flat stereo preview. Only canvas text needs a stub. The left glove has the
// exact same cut as the exterior model. The right one grips a tool.
{
 const preview=new Scene(),view=helmetView(preview,{xr:{isPresenting:false}})
 const eva={unlimited:true,person:1,task:{action:'inspect'},suit:{...openSuit(),grit:.35}}
 const original=globalThis.document
 try{
  globalThis.document={createElement:()=>({getContext:()=>({fillRect(){},fillText(){}})})}
  view.update({crew:{eva},habitats:[],teleop:{}},{az:0,helmet:{stereo:true}},new PerspectiveCamera())
 }finally{
  if(original===undefined)delete globalThis.document
  else globalThis.document=original
 }
 const arms=[]
 preview.traverseVisible(o=>{if(o.material?.defines?.EVA_WRIST)arms.push(o.geometry.attributes)})
 assert.equal(arms.length,2)
 // The extra 4 mm of forearm length go towards the elbow. In stereo the
 // equipment scales to 84%, but the display stays at reading distance.
 const [box,tool]=preview.children.filter(o=>o.userData.debugArm)
 const screen=box.children.find(o=>o.isMesh)
 assert.deepEqual(box.position.toArray(),[-.055,.51,-.234])
 assert.deepEqual(box.rotation.toArray(),[Math.PI/2-.45,0,.045,'ZXY'])
 assert.deepEqual(screen.position.toArray(),[0,0,.01])
 const size=screen.getWorldScale(new Vector3())
 assert.ok(Math.abs(size.x*screen.geometry.parameters.width-.84*.295)<1e-6)
 assert.ok(Math.abs(size.y*screen.geometry.parameters.height-.84*.1194)<1e-6)
 assert.deepEqual(tool.position.toArray(),[0,0,0])
 assert.deepEqual(tool.scale.toArray(),[.84,.84,.84])
 assert.deepEqual(tool.children[0].position.toArray(),[.008,.012,0])
 for(const {surf,wear,weather} of arms){
  let sleeves=0,tips=0,tool=0
  for(let i=0;i<surf.count;i++){
   const r=Math.round(surf.getY(i)*1000)
   if(r===299){
    assert.equal(wear.getW(i),0)
    assert.equal(weather.getX(i),0)
    tool++
   }else if(wear.getW(i)>0&&weather.getX(i)>0){
    if(r===570)tips++
    if(r===940)sleeves++
   }
  }
  assert.ok(sleeves>100&&tips>100&&tool>100)
 }
 const hand=link(standing,'hand-1'),left=arms[0]
 let start=0
 while(start<left.surf.count&&left.surf.getY(start)<.98)start++
 sameCut(attributes(standing),left,hand.first,start,hand.end-hand.first,'preview glove')
}
console.log('PASS baked wear by wearer and joint, overlapping seams, deposition and scrub')
