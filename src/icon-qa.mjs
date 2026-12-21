import {modelKeys,modelAliases} from './icon-models.mjs'
import {materialKeys,materialAliases,materialLabels} from './icon-materials.mjs'
import {metalName} from './metallurgy.mjs'
import {itemName} from './manifest.mjs'
import {shapes} from './masonry.mjs'
import {lineName} from './line-ui.mjs'
import {townToken} from './town-ui.mjs'
import {icon,escapeHTML} from './icons.mjs'

const names={
 'town:iron':['Lunar shell','月で作った殻'],'route:driver':['Mass driver','マスドライバー'],
 'route:spaceport':['Spaceport','宇宙港'],'route:bucket':['Launch cart','射出台車'],
 'route:cart':['Rail cart','貨物台車'],'route:gondola':['Gondola','索道搬器'],
 'route:tower':['PV tower','太陽電池塔'],'route:base':['Base lander','基地着陸船'],
 'route:lander':['Supply lander','補給着陸機'],'port:wall':['Revetment','土留め'],...materialLabels
}
const aliases={...modelAliases,...materialAliases}
const keys=[...modelKeys,...materialKeys].sort()
const design={'town:blueprint':{pieces:[{kind:'base'},{kind:'post',rot:0},{kind:'post',rot:1},{kind:'beam',rot:0}]}}
function label(key,ja,name){
 const [type,k]=key.split(':'),D=(en,jp)=>ja?jp:en
 if(names[key])return D(...names[key])
 if(type==='kit')return name(k)
 if(type==='shape')return shapes[k][ja?'ja':'en']
 if(type==='town')return townToken(k,D)
 if(type==='cargo')return itemName(k,ja)
 if(type==='route')return lineName(k,D)
 return metalName(k,ja)
}

// Only imported into the QA branch. Snapshot the actual world, not the
// display report. Pixel equality uses lossless canvas output.
export async function iconSheet(root,world,ja,name,store){
 const before=JSON.stringify(world),start=performance.now(),heap=performance.memory?.usedJSHeapSize
 const sheet=document.createElement('div')
 sheet.id='iconSheet'
 sheet.style.cssText='position:fixed;inset:0;z-index:500;background:#20241f;display:grid;grid-template-columns:repeat(15,minmax(0,1fr));line-height:1.18;grid-auto-rows:1fr;gap:3px;padding:6px;color:#fffdf4;text-align:center;font-size:13px;overflow-wrap:anywhere'
 sheet.innerHTML=keys.map(key=>{
  const title=label(key,ja,name)
  return '<div style="background:#353a32;display:grid;grid-template-rows:minmax(0,1fr) 51px;align-items:center;justify-items:center;min-height:0">'+
   icon(key,title,design[key])+'<b>'+escapeHTML(title)+'</b></div>'
 }).join('')
 root.querySelector('#iconSheet')?.remove()
 root.append(sheet)
 const images=Array.from(sheet.querySelectorAll('img'))
 for(const el of images)el.style.cssText='width:100%;height:100%;min-height:0;min-width:0;object-fit:contain'
 await new Promise(resolve=>requestAnimationFrame(resolve))
 while(store.waiting.size)await new Promise(resolve=>requestAnimationFrame(resolve))
 await Promise.all(images.map(el=>el.decode()))
 const elapsed=performance.now()-start,delta=performance.memory?.usedJSHeapSize-heap
 if(JSON.stringify(world)!==before)throw Error('Drawing icons changed the save')
 if(!images.length||images.length!==keys.length)throw Error('Incomplete sheet')
 const c=document.createElement('canvas'),g=c.getContext('2d',{willReadFrequently:true})
 c.width=c.height=images[0].naturalWidth
 const seen=new Map(),duplicates=[],blank=[],edge=[],counts={}
 for(const el of images){
  const key=el.dataset.icon
  g.clearRect(0,0,c.width,c.height);g.drawImage(el,0,0)
  const image=g.getImageData(0,0,c.width,c.height).data
  let count=0,touches=false
  for(let i=3;i<image.length;i+=4)if(image[i]){
   count++
   const n=(i-3)/4
   if(n<c.width||n>=c.width*(c.height-1)||n%c.width===0||n%c.width===c.width-1)touches=true
  }
  if(count<.005*c.width*c.height)blank.push(key)
  if(touches)edge.push(key)
  counts[key]=count
  const bytes=c.toDataURL(),other=seen.get(bytes)
  if(other&&(aliases[key]||key)!==(aliases[other]||other))duplicates.push([key,other])
  seen.set(bytes,key)
 }
 return {keys:keys.length,unique:seen.size,blank,duplicates,edge,elapsed,heapDelta:delta,blobBytes:store.bytes,smallest:Object.entries(counts).sort((a,b)=>a[1]-b[1]).slice(0,10)}
}
