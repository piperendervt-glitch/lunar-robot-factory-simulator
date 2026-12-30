// One screen for every wait: what is being made ready, how far it has come and
// for how long. The makers write their progress between two of their yields and
// never read it. Whatever moves here is moved by the style sheet, so that it
// keeps moving while the page itself is busy.
const making={step:'',part:0}
export function made(step,done=0,total=0){making.step=step;making.part=total?Math.min(1,done/total):0}

// Shares of the bar. They only have to be about right: the bar never goes back.
const share={read:.06,build:.3,maps:.12,light:.42,rays:.06,draw:.04}
const steps={
 read:['Reading the base','基地の記録を読み込んでいます'],
 build:['Putting up the base and its machines','建物と機械を組み立てています'],
 maps:['Working the surfaces of metal and cloth','金属や布の表面を仕上げています'],
 light:['Setting up light and shadow','光と影を準備しています'],
 rays:['Setting up the traced light','光の照り返しを準備しています'],
 yard:['Laying the soils and planting the trees','土と砂を敷き、木を植えています'],
 draw:['Drawing the first picture','最初の画面を描いています']}
export function reckon(was,{step,part}=making){
 if(step==='yard')return Math.max(was,part)
 let sum=0
 for(const [k,n] of Object.entries(share)){
  if(k===step)return Math.max(was,sum+n*part)
  sum+=n
 }
 return was
}

export function loadingScreen(D){
 const el=document.getElementById('loading'),$=q=>el.querySelector(q)
 let opened=0,bar=0,second=-1,leave=null,shown=!el.hidden,closing,connecting=false
 function line(){
  const text=connecting?D('Waiting for a response','接続先からの応答を待っています'):D(...(steps[making.step]||['Getting ready','準備しています']))
  if($('.step').textContent!==text)$('.step').textContent=text
  bar=reckon(bar)
  $('.bar i').style.transform='scaleX('+Math.max(.02,bar).toFixed(3)+')'
  const n=Math.floor((performance.now()-opened)/1000)
  if(n!==second){second=n;$('.time').textContent=n?D(n+' s',n+' 秒経過'):''}
 }
 el.querySelector('button').onclick=()=>leave?.()
 return {
  // over: the picture that stands still shows through.
  open(title,{over=false,corner=false,scene='base',hint='',back,way=D('Back to the title','やめてタイトルに戻る'),connecting:pending=false}={}){
   clearTimeout(closing)
   connecting=pending
   const fresh=!shown||el.classList.contains('corner')&&!corner
   shown=true;leave=back
   if(fresh){opened=performance.now();bar=0;second=-1;made('')}
   el.className=(over?'over ':corner?'corner ':'')+scene
   $('.cap').textContent=D('LOADING','準備中')
   $('h2').textContent=title;$('.hint').textContent=hint
   $('button').hidden=!back;$('button').textContent=way
   el.hidden=false
   line()
  },
  tick(){if(shown)line()},
  close(now){
   if(!shown)return
   shown=false;leave=null
   el.classList.add('done')
   if(now){el.hidden=true;return}
   closing=setTimeout(()=>{el.hidden=true},350)
  },
  // The same words for the sign in the headset.
  words:()=>D(...(steps[making.step]||['Getting ready','準備しています'])),
  get part(){return bar=reckon(bar)},
  get shown(){return shown}
 }
}
// Two pictures of the browser: the first carries the screen to the display.
export const painted=()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))
