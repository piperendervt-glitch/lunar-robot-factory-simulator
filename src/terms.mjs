const terms=[
 ['Regolith','レゴリス','Loose grains and rock fragments covering the Moon.','月の表面を覆う砂や砕けた岩。'],
 ['Sintering','焼結','Heating grains so they bond without completely melting.','粒を完全には溶かさず、熱でくっつけて固める工程。'],
 ['Sinter feed','焼結材','Fine grains sorted by the sieve for the kiln.','ふるいで分けた、炉に入れる細かな砂。'],
 ['Seed factory','独立した工場','A workshop that can make the equipment for another like it. In Flow, choose orders under Seed factories and compare doubling times and delays under Seed factory growth.',
  '主工場とは別の仕事を頼める工場です。同じ設備をもう一式作れるので、工場をさらに増やせます。生産画面の「工場を増やす」で工場ごとに仕事を選び、「工場の増える速さと、待ち時間」で倍になるまでの日数や待ち時間を比べられます。'],
 ['Permanent shadow','永久影','A place where direct sunlight never reaches the ground.','地形に遮られ、直射日光が届かない場所。'],
 ['Share made on the Moon','月で作った割合','Operating lunar hardware mass divided by local plus imported mass.','基地で使っている月の材料の重さを、これと地球から運んだ荷物の重さの合計で割った値。'],
 ['Hopper','ホッパー','The receiving bin above the sieve.','砂の投入口。ふるいの上にあり、採掘ローバーから砂を受け取ります。'],
 ['TLI','月遷移噴射','A burn that sends the lander from Earth orbit towards the Moon.','地球を回る軌道から月へ向かうための噴射。']
]
export function glossary(D){
 return terms.map(([en,ja,a,b])=>'<dt>'+D(en,ja)+'</dt><dd>'+D(a,b)+'</dd>').join('')
}
// Keep text nodes in buttons and their original event handlers intact.
export function explain(root,{read,write,language}){
 const bubble=document.createElement('aside')
 bubble.id='definition'
 bubble.hidden=true
 bubble.setAttribute('role','status')
 document.body.append(bubble)
 const seen=new Set(read('terms',[]))
 const pending=new Set()
 const modal=root.querySelector('#modal')
 let timer,frame,active
 function visible(el){
  if(!el.isConnected||!el.offsetWidth||el.closest('[inert]'))return false
  const r=el.getBoundingClientRect()
  if(r.top<0||r.bottom>innerHeight||r.left<0||r.right>innerWidth)return false
  for(const selector of ['#planBody','#loadout','.modal']){
   const clip=el.closest(selector)?.getBoundingClientRect()
   if(clip&&(r.top<clip.top||r.bottom>clip.bottom))return false
  }
  return true
 }
 function position(el){
  const rect=el.getBoundingClientRect()
  const width=bubble.offsetWidth,height=bubble.offsetHeight
  const left=x=>Math.max(8,Math.min(x,innerWidth-width-8))
  const top=Math.max(8,root.getBoundingClientRect().top)
  const scope=el.closest('.modal,#planner')||root
  const protect=scope===root?'#stats,#tools,#clock,#eta,#lesson,#objective,#tabs,#action,#mini,#desk,#inspect,#rail,.mark.lit':
   'button,input,select,summary,#checkout,.planHead,#levels,h2'
  const obstacles=[rect,...[...scope.querySelectorAll(protect)].map(node=>node.getBoundingClientRect())
   .filter(r=>r.height&&r.width&&r.bottom>=0&&r.top<=innerHeight)]
  // Keep the definition next to its term if possible. On a short display
  // the clock can sit directly beneath the stores, then the current lesson.
  let best=Infinity
  for(const r of obstacles)for(const y of [r.bottom+6,r.top-height-6]){
   if(y<top||y+height>innerHeight-6)continue
   for(const x of [left(rect.left),left(r.right+6),left(r.left-width-6)]){
    const distance=Math.hypot(x-rect.left,y-rect.bottom)
    if(distance>=best||obstacles.some(b=>x<b.right&&x+width>b.left&&y<b.bottom&&y+height>b.top))continue
    bubble.style.left=x+'px';bubble.style.top=y+'px';best=distance
   }
  }
  if(!Number.isFinite(best)){
   // Even when the planner is full of controls, its pinned launch row
   // must remain legible. Prefer the space just above the term.
   const edge=el.closest('#planner')?.querySelector('#checkout')?.getBoundingClientRect().top??innerHeight
   const y=rect.bottom+height+14<=edge?rect.bottom+6:Math.min(rect.top-6,edge-8)-height
   bubble.style.left=left(rect.left)+'px'
   bubble.style.top=Math.max(top,y)+'px'
  }
 }
 function hide(){
  clearTimeout(timer)
  active=null
  bubble.hidden=true
 }
 function next(){
  if(frame||active||root.hidden||!pending.size||modal&&!modal.hidden)return
  frame=requestAnimationFrame(()=>{
   frame=null
   if(active||root.hidden||modal&&!modal.hidden)return
   // A hidden objective and the live stores may both name the same term.
   // Resolve its visible occurrence after layout, including after a redraw.
   const words=[...root.querySelectorAll('abbr[data-meaning]')]
   for(const term of pending){
    pending.delete(term)
    if(seen.has(term))continue
    const el=words.find(word=>word.textContent===term&&visible(word))
    if(!el)continue
    show(term,el.dataset.meaning,el,false)
    break
   }
  })
 }
 function show(term,def,el,manual){
  hide()
  active={el,manual}
  pending.delete(term)
  if(!seen.has(term)){seen.add(term);write('terms',[...seen])}
  bubble.textContent=term+'　'+def
  bubble.hidden=false
  position(el)
  timer=setTimeout(()=>{hide();next()},5000)
 }
 const touch=e=>{
  const el=e.target.closest('[data-meaning]')
  if(el)show(el.textContent,el.dataset.meaning,el,true)
 }
 for(const evt of ['pointerover','pointerdown','focusin'])root.addEventListener(evt,touch)
 for(const evt of ['pointerout','focusout'])root.addEventListener(evt,e=>{
  if(active?.manual&&e.target===active.el){hide();next()}
 })
 const switchView=new MutationObserver(()=>{
  hide()
  next()
 })
 switchView.observe(root,{attributes:true,attributeFilter:['hidden']})
 if(modal)switchView.observe(modal,{attributes:true,attributeFilter:['hidden','data-screen']})
 function reposition(){
  if(!active)return
  if(visible(active.el))position(active.el)
  else {hide();next()}
 }
 window.addEventListener('resize',reposition)
 root.addEventListener('scroll',reposition,true)
 const pattern=ja=>new RegExp(ja?'焼結材|'+terms.map(t=>t[1]).join('|'):'\\b(?:'+terms.map(t=>t[0]).join('|')+')\\b','gi')
 const patterns=[pattern(false),pattern(true)]
 const watch=new MutationObserver(changes=>{
  const ja=Number(language()),exp=patterns[ja]
  for(const {addedNodes} of changes)for(const node of addedNodes){
   if(!node.isConnected||node.parentElement?.closest('abbr,svg,script,select,textarea,#markers,#timeline')||node.matches?.('abbr,svg,script,select,textarea'))continue
   const walk=document.createTreeWalker(node,NodeFilter.SHOW_TEXT)
   const todo=[]
   if(node.nodeType===3)todo.push(node)
   else while(walk.nextNode())todo.push(walk.currentNode)
   for(const text of todo){
    const matches=[...text.data.matchAll(exp)]
    if(!matches.length||text.parentElement.closest('abbr,svg,textarea,select,#markers,#timeline,#intro,.radioLine,#transmission'))continue
    const part=document.createDocumentFragment()
    let n=0
    for(const m of matches){
     const term=m[0],value=terms.find(t=>t[ja].toLowerCase()===term.toLowerCase())
     const el=document.createElement('abbr')
     el.dataset.meaning=value[ja+2]
     el.textContent=term
     el.setAttribute('aria-description',el.dataset.meaning)
     part.append(text.data.slice(n,m.index),el)
     // Definitions appear on hover, focus or touch.
     n=m.index+term.length
    }
    part.append(text.data.slice(n))
    text.replaceWith(part)
   }
  }
  next()
 })
 watch.observe(root,{childList:true,subtree:true})
}
