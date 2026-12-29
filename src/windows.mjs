// A window either leaves the Moon's clock running or stops it. Questions that
// wait for an answer, settings and the pause menu stop it. So do the pilot's
// own setup and the experiments. Every other window is part of the work.
export const still=new Set(['menu','tutorial','replace','reset','startSettings','settings','settingsMore','stopOptions','graphics','keys','luna','lab','pilot','vrDemo','vrWalk','future','trial','challenges','challenge','challengeTune','challengeInfo','challengeAgain','challengeResult','checks','check'])
export const keepsTime=k=>!!k&&!still.has(k)&&!k.startsWith('confirm-')
export const windowNote=D=>D('Applies to Production, Fleet, Power and the other work windows. Settings and confirmations still stop time.',
 '生産・機体・電力など、作業の画面に効きます。設定と確認の画面では、時間は止まります。')

// Windows written whole from the state of the base. The others hold a form, a
// chart or a map that looks after itself.
const reports=new Set(['production','fleet','power','schedule','ops','opsGrowth','opsStock','opsCompute','opsGear','earth','notices','goals','guide','contracts','port','industry','ledger',
 'spaceport','plans','pods','polar','station','fission','driver','people','safety','inquiry','suits','members','teachMenu','bill','catalog','sky','easy'])
export const followsBase=k=>reports.has(k)

const mark=node=>node.id||node.getAttribute('data-key')||node.getAttribute('data-section')||node.getAttribute('data-icon')||node.getAttribute('name')||''
// The glossary wraps the words it knows inside the text on screen. Such a
// stretch of text is still the one piece it was in the page.
const words=node=>node.nodeType===3||node.tagName==='ABBR'&&node.hasAttribute('data-meaning')
function pieces(parent){
 const list=[]
 for(const node of parent.childNodes){
  if(words(node)&&list.length&&words(list.at(-1)[0]))list.at(-1).push(node)
  else list.push([node])
 }
 return list
}
const alike=([first],node)=>words(first)?words(node):first.tagName===node.tagName&&mark(first)===mark(node)

function attributes(live,next,keep=[]){
 for(const {name,value} of next.attributes)if(!keep.includes(name)&&live.getAttribute(name)!==value)live.setAttribute(name,value)
 for(const {name} of [...live.attributes])if(!keep.includes(name)&&!next.hasAttribute(name))live.removeAttribute(name)
}
const first=select=>([...select.options].find(o=>o.defaultSelected)||select.options[0])?.value

// A choice that has not been sent yet belongs to the player. The page only
// replaces values that still read the way it wrote them.
function choice(live,next){
 attributes(live,next)
 const chosen=live.value,own=chosen!==first(live)
 if(live.innerHTML!==next.innerHTML)live.innerHTML=next.innerHTML
 const kept=own&&!live.disabled&&[...live.options].some(o=>o.value===chosen&&!o.disabled)
 live.value=kept?chosen:first(live)
}
function entry(live,next){
 const tick=live.type==='checkbox'||live.type==='radio'
 const own=tick?live.checked!==live.defaultChecked:live.value!==live.defaultValue
 attributes(live,next,own?['value','checked']:[])
 if(own)return
 if(tick)live.checked=next.defaultChecked
 else if(live.type!=='file'&&live.value!==next.defaultValue)live.value=next.defaultValue
}

// Bring the page on screen up to date in place. The elements stay, and with
// them the focus, the scroll position, the open sections and the button under
// the pointer.
export function refreshPage(live,next){
 if(live===document.activeElement&&/^(INPUT|SELECT|TEXTAREA)$/.test(live.tagName))return
 if(live.tagName==='SELECT')return choice(live,next)
 if(live.tagName==='INPUT')return entry(live,next)
 // A picture arrives after its element. Its address is not in the page.
 attributes(live,next,live.tagName==='DETAILS'?['open']:live.tagName==='IMG'&&live.dataset.icon?['src']:['aria-describedby'])
 if(live.tagName==='TEMPLATE'){
  if(live.innerHTML!==next.innerHTML)live.innerHTML=next.innerHTML
  return
 }
 // Error lines and estimates are written into an empty place by their own code.
 if(!next.hasChildNodes()&&live.id)return
 const have=pieces(live),wanted=[...next.childNodes]
 const drop=piece=>{for(const node of piece)node.remove()}
 for(const [i,node] of wanted.entries()){
  while(have.length&&!alike(have[0],node)&&!wanted.slice(i+1).some(later=>alike(have[0],later)))drop(have.shift())
  const n=have.findIndex(piece=>alike(piece,node))
  if(n<0){
   live.insertBefore(node,have[0]?.[0]??null)
   continue
  }
  const [piece]=have.splice(n,1)
  if(n)for(const moved of piece)live.insertBefore(moved,have[0][0])
  if(!words(node))refreshPage(piece[0],node)
  else if(piece.map(part=>part.textContent).join('')!==node.data){
   piece[0].before(node)
   drop(piece)
  }
 }
 have.forEach(drop)
}
