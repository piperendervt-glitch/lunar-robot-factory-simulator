// The same vocabulary appears on the monitor and on the board in the suit.
import * as T from 'three'

export function debugLabels(ja){
 return ja?{
  category:{appearance:'見た目',motion:'動き',controls:'操作',sound:'音',text:'文字',request:'追加の希望',other:'その他'},
  priority:{urgent:'急ぎ',normal:'ふつう',later:'いつか'},
  status:{open:'未対応',done:'対応済み'},
  phrases:['見た目が変','浮いている','めり込んでいる','大きすぎる','小さすぎる','ちらつく','動きが変','質感が安っぽい','文字が読めない','音が変','もっと大きく','消してほしい','ここに追加してほしい']
 }:{
  category:{appearance:'Appearance',motion:'Motion',controls:'Controls',sound:'Sound',text:'Text',request:'Request',other:'Other'},
  priority:{urgent:'Urgent',normal:'Normal',later:'Later'},
  status:{open:'Open',done:'Done'},
  phrases:['Looks wrong','Floating','Clips through','Too large','Too small','Flickers','Moves oddly','Looks cheap','Hard to read','Sounds wrong','Make it bigger','Remove this','Please add this here']
 }
}

// One kana, including a voicing mark, occupies one cursor position. Only
// change a character if the result is a single, valid kana in the same script.
const hira=['わらやまはなたさかあ','、りーみひにちしきい','をるゆむふぬつすくう','。れ？めへねてせけえ','んろよもほのとそこお']
const kata=s=>s.replace(/[ぁ-ゖ]/g,ch=>String.fromCharCode(ch.charCodeAt(0)+96))
const latin=['1234567890','qwertyuiop','asdfghjkl;',"zxcvbnm,.'",'!?-+:/()_#']
const small='ぁぃぅぇぉっゃゅょゎゕゖ',large='あいうえおつやゆよわかけ'
const from=small+large+kata(small+large),to=large+small+kata(large+small)
function changeKana(ch,action){
 if(action==='small')return to[from.indexOf(ch)]||ch
 if(!/[ぁ-ゖァ-ヺ]/.test(ch))return ch
 const [plain,old]=ch.normalize('NFD'),mark=action==='voice'?'\u3099':'\u309a'
 if(old===mark)return plain
 const combined=(plain+mark).normalize('NFC')
 return combined.length===1?combined:ch
}
export function debugType({text,cursor},action,insert=''){
 const chars=Array.from(text)
 switch(action){
  case 'insert':chars.splice(cursor,0,...insert);cursor+=Array.from(insert).length;break
  case 'left':cursor=Math.max(0,cursor-1);break
  case 'right':cursor=Math.min(chars.length,cursor+1);break
  case 'back':if(cursor)chars.splice(--cursor,1);break
  case 'clear':return {text:'',cursor:0}
  case 'voice':case 'half':case 'small':
   if(cursor)chars[cursor-1]=changeKana(chars[cursor-1],action)
 }
 return {text:chars.join(''),cursor}
}

// All dimensions below are millimetres, including the canvas coordinates.
// Even at a corner, a 60 mm key subtends over 2° at the initial distance.
const W=1400,H=840,distance=1.02,gap=7
const ice='#85f1ed',gold='#ffc05d',white='#f3f7fa',muted='#c0cddb',dark='#0b111a',red='#ff947b'
const font=size=>'bold '+size+'px Arial,"Yu Gothic UI","Hiragino Kaku Gothic ProN",sans-serif'
function panel(scene,width,height,order){
 const canvas=document.createElement('canvas')
 canvas.width=width*1.5;canvas.height=height*1.5
 const ctx=canvas.getContext('2d')
 ctx.scale(1.5,1.5);ctx.textBaseline='middle'
 const map=new T.CanvasTexture(canvas)
 map.colorSpace=T.SRGBColorSpace
 const mesh=new T.Mesh(new T.PlaneGeometry(width/1000,height/1000),
  new T.MeshBasicMaterial({map,transparent:true,depthTest:false,depthWrite:false,toneMapped:false}))
 mesh.renderOrder=order;mesh.visible=false
 scene.add(mesh)
 return {ctx,map,mesh}
}
function buzz(pad){
 const motor=pad?.hapticActuators?.[0]||pad?.vibrationActuator
 try{
  const pulse=motor?.pulse?motor.pulse(.26,30):
   motor?.playEffect?.('dual-rumble',{duration:30,weakMagnitude:.26,strongMagnitude:.12})
  pulse?.catch?.(()=>{})
 }catch{} // Haptics can disappear when a controller goes to sleep.
}

export function debugKeyboard(scene,{ja,save,cancel,edit,remove,sameWorld,warpTag,places,visit}){
 const D=(en,jp)=>ja?jp:en,labels=debugLabels(ja)
 const name=tag=>tag.target.name[ja?'ja':'en']
 const {ctx,map,mesh}=panel(scene,W,H,100),toast=panel(scene,880,90,103)
 // Neither moving a pointer nor holding it still re-uploads a canvas. Two
 // translucent planes carry the independent hover and press feedback.
 const lights={}
 for(const side of ['left','right']){
  const light=new T.Mesh(new T.PlaneGeometry(1,1),
   new T.MeshBasicMaterial({transparent:true,depthTest:false,depthWrite:false,toneMapped:false}))
  light.renderOrder=101;light.visible=false;mesh.add(light)
  lights[side]=light
 }
 const plane=new T.Plane(),normal=new T.Vector3(),hit=new T.Vector3(),local=new T.Vector3()
 const keys=[]
 let placed=false,layout,original,draft,isNew,field,cursor,confirm,tags,page,openOnly,waiting,until=0
 let locations

 function box(x,y,w,h,color,border){
  ctx.beginPath();ctx.roundRect(x,y,w,h,7)
  ctx.fillStyle=color;ctx.fill()
  if(border){ctx.lineWidth=2;ctx.strokeStyle=border;ctx.stroke()}
 }
 function print(text,x,y,width,color=white,size=36,align='left'){
  ctx.font=font(size);ctx.fillStyle=color;ctx.textAlign=align
  ctx.fillText(text,x,y,width)
 }
 function button(x,y,w,text,press,style='',size=36,id=text){
  const selected=style==='selected',hot=style==='hot'
  box(x,y,w,63,hot?gold:selected?'#123e45':style==='phrase'?'#1c3140':'#293949',selected?ice:hot?gold:'#526576')
  print(text,x+w/2,y+32,w-13,hot?dark:selected?ice:style==='warn'?red:white,size,'center')
  keys.push({x,y,w,h:63,id,press})
 }
 function row(x,y,w,items){
  const unit=(w-gap*(items.length-1))/items.reduce((sum,a)=>sum+(a[3]||1),0)
  for(const [label,press,style,weight,size] of items){
   const width=unit*(weight||1)
   button(x,y,width,label,press,style,size)
   x+=width+gap
  }
 }
 function type(action,insert){
  if(action==='insert'&&draft[field].length+insert.length>4000){
   message(D('Limit of 4,000 characters','4,000 文字までです'))
   return
  }
  const next=debugType({text:draft[field],cursor},action,insert)
  draft[field]=next.text;cursor=next.cursor
 }
 function choose(key){field=key;cursor=Array.from(draft[field]).length}
 function input(){
  box(22,94,1171,133,'#040b12','#537584')
  const text=draft[field]
  // Wrap by measured width, not UTF-16 units. Scroll with the caret.
  ctx.font=font(36)
  const lines=[''],widths=new Map()
  let pos=0,width=0,line=0,caret=0
  for(const ch of text){
   if(!widths.has(ch))widths.set(ch,ctx.measureText(ch).width)
   const dx=widths.get(ch)
   if(width+dx>1110){lines.push('');width=0}
   if(pos++===cursor){line=lines.length-1;caret=width}
   if(ch==='\n'){lines.push('');width=0}
   else{lines[lines.length-1]+=ch;width+=dx}
  }
  if(pos===cursor){line=lines.length-1;caret=width}
  const first=Math.max(0,Math.min(line-1,lines.length-3))
  if(!text)print(field==='text'?D('Choose a category or type a request','種類だけでも保存できます'):D('Resolution notes','対応の覚え書き'),50,118,1090,muted)
  for(let i=first;i<Math.min(lines.length,first+3);i++)print(lines[i],42,118+(i-first)*42,1110)
  ctx.fillStyle=gold;ctx.fillRect(40+caret,99+(line-first)*42,4,38)
  if(first)print('↑',1152,118,36,ice)
  if(first+3<lines.length)print('↓',1152,202,36,ice)
  button(1206,94,172,D('Request','依頼'),()=>choose('text'),field==='text'?'selected':'')
  button(1206,164,172,D('Notes','覚え書き'),()=>choose('note'),field==='note'?'selected':'')
 }
 function keyboard(){
  const kana=layout==='hiragana'||layout==='katakana'
  const tabs=[['ABC','upper',10],['abc','lower',10]]
  if(ja)tabs.unshift(['ひらがな','hiragana',16],['カタカナ','katakana',16])
  row(22,331,680,[...tabs.map(([label,k,w])=>[label,()=>layout=k,k===layout?'selected':'',w]),
   ['←',()=>type('left'),'',7,45],['→',()=>type('right'),'',7,45]])
  const rows=kana?layout==='katakana'?hira.map(kata):hira:layout==='upper'?latin.map(s=>s.toUpperCase()):latin
  for(const [i,letters] of rows.entries()){
   row(22,401+70*i,680,Array.from(letters,ch=>[ch,()=>type('insert',ch),'',1,43]))
  }
  const controls=[
   [D('Space','空白'),()=>type('insert',' '),'',9],
   [D('Enter','改行'),()=>type('insert','\n'),'',9],
   [D('Erase','１字消す'),()=>type('back'),'',15],
   [D('Clear','全消し'),()=>type('clear'),'warn',12]]
  if(kana)controls.unshift(['゛',()=>type('voice'),'',6.3,47],['゜',()=>type('half'),'',6.3,47],['小字',()=>type('small'),'',9])
  row(22,751,680,controls)
  for(const [i,s] of labels.phrases.entries()){
   button(726+i%2*330,331+70*Math.floor(i/2),i===12?652:322,s,()=>type('insert',s),'phrase')
  }
 }
 function editor(){
  print(D('Tag','タグ')+'  #'+draft.id,22,53,225,gold,41)
  const object=name(draft)
  button(257,21,isNew?550:394,'＋ '+object,()=>type('insert',object),'phrase',36,object)
  if(!isNew)button(661,21,146,D('Delete','削除'),()=>confirm='delete','warn')
  button(817,21,180,labels.status[draft.status],()=>draft.status=draft.status==='open'?'done':'open',draft.status==='done'?'selected':'')
  button(1007,21,172,D('Cancel','やめる'),()=>{
   if(['text','note','category','priority','status'].some(k=>draft[k]!==original[k]))confirm='discard'
   else cancel()
  })
  button(1189,21,189,D('Save','保存'),()=>save({...draft}),'hot',40)
  input()
  const options=(key,weights)=>Object.entries(labels[key]).map(([k,label],i)=>[
   label,()=>draft[key]=k,draft[key]===k?'selected':'',weights[i]])
  row(22,247,927,options('category',ja?[12,10,10,8,10,19,12]:[21,13,16,12,9,16,11]))
  row(977,247,401,options('priority',[1,1,1]))
  keyboard()
  if(confirm){
   keys.length=0
   box(0,0,W,H,'#000b')
   box(261,273,878,294,dark,gold)
   const drop=confirm==='delete'
   print(drop?D('Delete this tag?','このタグを削除しますか？'):D('Discard your changes?','変更を取り消しますか？'),700,356,816,white,46,'center')
   button(323,434,362,D('Keep editing','編集を続ける'),()=>confirm=null)
   button(715,434,362,drop?D('Delete tag','削除する'):D('Discard','取り消す'),()=>drop?remove(original):cancel(),'warn')
  }
 }
 function listing(){
  const rows=locations||(openOnly?tags.filter(t=>t.status==='open'):tags)
  const pages=Math.max(1,Math.ceil(rows.length/5))
  print((locations?D('Places','場所'):D('Tags','タグ一覧'))+'  ·  '+rows.length,28,55,370,gold,44)
  if(places)button(410,21,234,D('Places','場所'),()=>{locations=places();page=0},locations?'selected':'')
  button(670,21,224,labels.status.open,()=>{locations=null;openOnly=true;page=0},!locations&&openOnly?'selected':'')
  button(904,21,224,D('All','全部'),()=>{locations=null;openOnly=false;page=0},!locations&&!openOnly?'selected':'')
  button(1154,21,224,D('Close','閉じる'),cancel,'hot')
  if(!rows.length)print(D('No tags','タグはありません'),700,420,1000,muted,44,'center')
  for(const [i,t] of rows.slice(5*page,5*page+5).entries()){
   const y=108+i*125
   box(22,y,1356,114,'#1c3140','#526576')
   if(locations){
    print(t.name,48,y+57,930,white,42)
    button(1016,y+25,337,D('Warp here','ここへワープ'),()=>visit(t),'hot',36,t.name)
    continue
   }
   const id='#'+t.id
   const canWarp=sameWorld?.(t)
   print(id,44,y+32,132,gold)
   print(name(t),172,y+32,320)
   print(labels.category[t.category],510,y+32,196,ice)
   print(labels.priority[t.priority],720,y+32,144,t.priority==='urgent'?red:muted)
   print(labels.status[t.status],880,y+32,135,ice)
   const text=(t.text||t.note||'—').split('\n')[0]
   print(text.length>26?text.slice(0,25)+'…':text,44,y+82,canWarp?936:1280,muted)
   keys.push({id,x:22,y,w:canWarp?980:1356,h:114,press:()=>edit(t)})
   if(canWarp)button(1016,y+25,337,D('Warp · this world','ワープ（今の世界）'),()=>warpTag(t),'hot',34,'warp'+id)
  }
  if(page)button(304,751,244,D('Previous','前へ'),()=>page--)
  print((page+1)+' / '+pages,700,783,255,muted,38,'center')
  if(page+1<pages)button(852,751,244,D('Next','次へ'),()=>page++)
 }
 function draw(){
  keys.length=0
  ctx.fillStyle=dark;ctx.fillRect(0,0,W,H)
  ctx.fillStyle=gold;ctx.fillRect(0,0,W,7)
  if(tags)listing()
  else editor()
  map.needsUpdate=true
 }
 function show(){
  placed=false;mesh.visible=true;confirm=null
  draw()
 }
 function close(){
  mesh.visible=false;tags=original=draft=locations=null
  keys.length=0
  for(const light of Object.values(lights)){light.visible=false;light.userData.until=0}
 }
 // Fix the board in space on opening. Chasing the gaze while the wearer
 // looks from one row to another would move the key out from under the ray.
 function face(panel,eye,head,offset){
  panel.quaternion.copy(head)
  panel.position.set(0,offset,-distance).applyQuaternion(head).add(eye)
  panel.updateMatrixWorld()
 }
 // Only an explicit change of tracking origin carries the open panel.
 // Move the visible keys and the ray intersection plane together.
 function recenter(before,after){
  if(!mesh.visible||!placed)return
  const delta=new T.Vector3().subVectors(after,before)
  mesh.position.add(delta)
  mesh.updateMatrixWorld()
  plane.translate(delta)
 }
 function place(eye,head){
  const now=performance.now()
  if(mesh.visible){
   if(!placed){
    face(mesh,eye,head,-.045)
    plane.setFromNormalAndCoplanarPoint(normal.set(0,0,1).applyQuaternion(head),mesh.position)
    placed=true
   }
   for(const light of Object.values(lights))if(now>light.userData.until)light.visible=false
  }
  if(toast.mesh.visible){
   toast.mesh.visible=now<until
   if(toast.mesh.visible)face(toast.mesh,eye,head,mesh.visible?-.54:-.22)
  }
 }
 function point(side,ray,pressed,pad){
  const light=lights[side],now=performance.now()
  if(!light.userData.pressed||now>light.userData.until)light.visible=false
  if(!mesh.visible||!placed||!ray.intersectPlane(plane,hit))return null
  mesh.worldToLocal(local.copy(hit))
  const x=W/2+1000*local.x,y=H/2-1000*local.y
  if(x<0||x>W||y<0||y>H)return null
  const key=keys.find(k=>x>=k.x&&y>=k.y&&x<=k.x+k.w&&y<=k.y+k.h)
  if(key&&!waiting){
   if(pressed||!light.visible){
    light.visible=true;light.scale.set(key.w/1000,key.h/1000,1)
    light.position.set((key.x+key.w/2-W/2)/1000,(H/2-key.y-key.h/2)/1000,.001)
    light.material.color.set(pressed?gold:ice);light.material.opacity=pressed?.62:.23
    light.userData.pressed=pressed
    light.userData.until=now+(pressed?125:50)
   }
   if(pressed){
    buzz(pad)
    const result=key.press()
    if(result?.then){
     waiting=result
     const ready=()=>{if(waiting===result)waiting=null}
     result.then(ready,ready)
    }
    if(mesh.visible)draw()
   }
  }
  return hit.clone()
 }
 function message(text,duration=4200){
  const {ctx,map,mesh}=toast
  ctx.fillStyle=dark;ctx.fillRect(0,0,880,90)
  ctx.fillStyle=ice;ctx.fillRect(0,0,8,90)
  ctx.fillStyle=white;ctx.font=font(39);ctx.textAlign='center';ctx.fillText(text,440,46,830)
  until=performance.now()+duration;map.needsUpdate=true;mesh.visible=true
 }
 return {
  get visible(){return mesh.visible},
  clearMessage(){toast.mesh.visible=false},
  get draft(){return mesh.visible&&!tags?draft:null},
  open(tag,fresh){
   original=tag;isNew=fresh;draft={...tag};tags=null
   layout=ja?'hiragana':'lower';choose('text');show()
  },
  list(items){tags=items;locations=null;page=0;openOnly=false;show()},
  close,place,recenter,point,message,
  qa(){
   return Object.fromEntries(keys.map(({id,x,y,w,h})=>[id,
    mesh.localToWorld(new T.Vector3((x+w/2-W/2)/1000,(H/2-y-h/2)/1000,0)).toArray()]))
  },
  dispose(){
   for(const panel of [mesh,toast.mesh]){
    panel.removeFromParent()
    panel.traverse(o=>{o.geometry.dispose();o.material.map?.dispose();o.material.dispose()})
   }
  }
 }
}
