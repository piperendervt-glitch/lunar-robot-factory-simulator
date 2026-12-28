import {builderIssue,cell,dirs,foundation,quote,suggestedBuilder} from './sim.mjs'
import {specs} from './power.mjs'
import {ceramicMass} from './masonry.mjs'
import {spareMass} from './contracts.mjs'
import {metalName} from './metallurgy.mjs'

// Pick on a plane parallel to the tilted deck. An unsupported drawing is
// only a cursor. It cannot supply coordinates to a construction order.
export function deckPoint(o,d,z){
 if(!d.z)return null
 const t=(z-o.z)/d.z
 return t<0?null:{x:o.x+t*d.x,y:o.y+t*d.y}
}
export function snapPart(cells,u,pointAt){
 const level=z=>z+(u.k?0:-u.h/2)
 let best,limit=.76
 const points=new Map()
 for(const c of cells){
  const z=level(c.z)
  if(!points.has(z))points.set(z,pointAt(z))
  const p=points.get(z)
  if(!p)continue
  // A vertical extension is selected explicitly in Details. A pointer
  // over the middle of a frame keeps the currently chosen side.
  const face=u.k?[u.dir]:[0,1,2,3]
  for(const dir of face){
   const [dx,dy]=u.k?[0,0]:dirs[dir]
   const dist=Math.hypot(c.x+dx-p.x,c.y+dy-p.y)
   if(dist<limit||dist===limit&&c.id===u.sel){
    best={sel:c.id,dir};limit=dist
   }
  }
 }
 if(best)return best
 const c=cells.find(a=>a.id===u.sel)||cells[0],p=points.get(level(c.z))
 return {detached:p?{...p,z:c.z,h:u.h,k:u.k}:true}
}
// The rails of two neighbours meet at the top, so uneven ground can only be
// taken up by the legs. A leg pressed into a rise lifts the deck like a
// crowbar and breaks the first joint at the lander. Shorten the frame until
// all four feet are clear. The furnace works in steps of 1 cm from 0.30 m.
// Keeping the base level is the player's work. This is only ever an offer.
export function fitHeight(w,{sel,dir,h,k,metal,shape}){
 const a=k||metal||shape!=='frame'||dir>3?null:cell(w,sel)
 if(!a)return h
 const [x,y]=dirs[dir]
 const {low}=foundation({x:a.x+x,y:a.y+y,z:a.z,h},w)
 return low<0?Math.max(.3,Math.floor((h+low)*100+1e-6)/100):h
}
// The order would break or tip the base. The player may still give it, but
// only after reading what will happen.
export const breaks=q=>!!q.warnings?.some(k=>k==='load'||k==='tip')
// What the player reads before such an order, on w with all queued parts fitted.
export function breakPage(w,u,{D,button}){
 const q=quote(w,u.sel,u.dir,u.h,u.k,u.shape,u.tie,u.k?'':u.metal),tip=q.warnings.includes('tip')
 const rise=q.yard==null&&!u.k&&q.dest?-foundation(q.dest,w).low:0
 const h=q.yard==null?fitHeight(w,u):u.h
 const better=h<u.h&&!breaks(quote(w,u.sel,u.dir,h,'',u.shape,u.tie,u.metal))
 return [tip?D('The base would tip over','ここに置くと、基地が倒れます'):D('The frames would break','ここに置くと、フレームが崩れます'),
  '<p>'+(rise>.005?D('The ground here is '+Math.round(rise*100)+' cm higher than the feet of the frame. It pushes the legs up and lifts the whole deck.',
   'ここの地面は、フレームの脚の先より '+Math.round(rise*100)+' cm 高くなっています。脚が地面に押されて、基地全体が持ち上がります。')+'</p><p>':'')+
  (tip?D('The weight would no longer rest on the legs.','重さを脚で支えきれなくなる予測です。'):
   D('The most loaded joint would carry '+Math.round(q.load*100)+'% of its limit. When it breaks, every frame, machine and builder beyond it falls with it.',
    'いちばん力のかかるつなぎ目が、限界の '+Math.round(q.load*100)+'% になる予測です。そこが折れると、その先のフレーム、設備、結合ロボットがまとめて落ちます。'))+'</p>'+
  '<div class="row wrap">'+(better?button('placeFit:'+h,D('Place one '+h.toFixed(2)+' m high','高さ '+h.toFixed(2)+' m のフレームを置く')):'')+
  button('close',D('Do not place it','置かない'))+
  (rise>.005?button('grade:frame',D('Level the ground first','先に地面をならす'),'',!w.rovers.length):'')+
  button('placeAnyway',D('Place it anyway','それでも置く'))+'</div>']
}
export function chooseBuilder(w,who){
 if(who>=0)return who
 const first=suggestedBuilder(w)
 if(w.equipment.builder>2)return first
 return builderIssue(w,first)&&!builderIssue(w,1-first)?1-first:first
}

const purpose={
 frame:['Extend the powered rail','レールと電路を延ばす'],belt:['Move parts along the line','部品を次の工程へ運ぶ'],
 coil:['Wind motor coils','モーターの線を巻く'],fab:['Assemble mining rovers','採掘ローバーを組む'],
 film:['Generate power in sunlight','日光で発電する'],block:['Store heat for the night','熱をためて夜に使う'],
 mirror:['Heat the kiln with sunlight','日光で焼結炉を熱する'],mill:['Sort soil by grain size','砂を粒の大きさで分ける'],
 solar:['Track the Sun for power','太陽を追って発電する'],battery:['Store surplus electricity','余った電力をためる'],
 reactor:['Supply steady power','昼も夜も発電する'],pv:['Generate solar power','日光で発電する'],
 reflector:['Reflect light to the kiln','日光を焼結炉に集める'],insulation:['Slow heat loss','熱を逃がしにくくする']
}
const amount=n=>String(+n.toFixed(2))
// Large stores are rounded down and grouped, as on the status bar.
const held=n=>n>=1000?Math.floor(n).toLocaleString('en-US'):amount(n)
export function materials(w,{k,shape,h,metal,tie},{D,name,ja}){
 const list=[]
 const add=(key,label,have,need,kg=false)=>{
  if(!need)return
  list.push({key,label,have:have||0,need,unit:kg?' kg':D(' set',' 組'),ok:(have||0)>=need-1e-6})
 }
 const kit=specs[k]
 if(metal&&!k)add('metal:'+metal,metalName(metal,ja),w.metal.stock[metal],1)
 else add('cargo:feed',name('feed'),w.feed,k?kit.print:ceramicMass(shape,h),true)
 if(kit?.lunar)add('metal:'+k,name(k),w.metal.stock[k],1)
 if(kit?.imported)add('cargo:'+k,name(k),w.cargo[k],1)
 if(k){
  add('cargo:spares',D('Replacement parts','交換部品'),w.spares,spareMass(k),true)
  add('cargo:core',name('core'),w.cores,kit.core)
 }else if(tie){
  const id=tie==='fiber'?'brace':'tie'
  add(tie===true?'cargo:tie':'metal:'+id,tie===true?D('Tie rods','タイロッド'):metalName(id,ja),tie===true?w.ties:w.metal.stock[id],1)
 }
 return list
}
export function materialText(list,stock=true){
 return list.map(m=>'<span class="'+(m.ok?'enough':'short')+'">'+m.label+' '+
  (stock?held(m.have)+' / ':'')+amount(m.need)+m.unit+'</span>').join(' · ')
}
export function partCard(w,u,group,key,ui){
 const {D}=ui
 const kit=group==='kit'
 const list=materials(w,{h:u.h,k:kit?key:'',shape:kit?'frame':key,tie:u.tie},ui)
 const missing=list.some(m=>!m.ok)
 const task=purpose[kit?key:key==='frame'?'frame':'']||[kit?'Fit to the rail':'Support the frame',kit?'レールに設備を付ける':'構造を支える']
 return '<small>'+D(...task)+'</small><small class="'+(missing?'short':'enough')+'">'+
  (missing?D('Short · ','不足　'):D('Ready · ','あり　'))+materialText(list,false)+'</small>'
}
export function problemText(w,q,issue,{D,button,txt}){
 if(issue==='detached')return q.k?D('No support here. Point at a frame.','支えがありません。フレームの上を選べます。'):D('No support here. Point beside a frame.','支えがありません。フレームの隣を選べます。')
 if(issue==='busy')return D('The builder or kiln is busy.','結合ロボットか焼結炉が作業中です。')
 if(issue==='worker')return D('The selected builder cannot work.','指定した結合ロボットが動けません。')
 if(issue==='ship')return D('The lander or starter rail is in the way.','着陸船か最初のレールに重なります。')
 if(issue==='space')return D('Not enough space for this part.','部材を広げる空間が足りません。')
 if(issue==='taken'){
  if(q.k)return D('Choose an empty frame for this device.','設備を載せる空きフレームが必要です。')
  const p=q.dest
  const installed=p&&(w.yards?.find(y=>y.id===q.yard)||w).cells.some(c=>c.x===p.x&&c.y===p.y&&c.z===p.z)
  return installed?D('Frame installed. Choose another spot to extend it.','取り付け済みです。隣に延ばせます。'):D('Another part occupies this space.','別の部材と重なります。')
 }
 if(issue==='metal')return D('Make the part in the metal or glass workshop.','金属加工かガラス加工で部材を作れます。')
 if(issue==='stock'){
  const need=amount(q.cost)+' kg'
  if(!w.equipment.sieve)return D('Need '+need+' of feed. Order a sieve or feed from Earth.','焼結材 '+need+' が必要です。ふるいか焼結材を補給便で注文できます。')
  const hopper=button('findMachine:hopper',D('hopper','ホッパー'),'materialLink')
  const sieve=button('findMachine:sieve',D('sieve','ふるい'),'materialLink')
  return D('Fill the '+hopper+', then start the '+sieve+'.','砂を'+hopper+'に入れ、'+sieve+'を動かすと作れます。')
 }
 return txt(issue)
}
// Forecast at rated power. Does not include queuing or the empty return.
export const attachmentSeconds=eta=>eta.place==null?null:eta.print+eta.place
