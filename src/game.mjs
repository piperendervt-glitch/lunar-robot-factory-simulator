import {view} from './view.mjs'
import {step,init,dock,cell,count,DT,specs,kits,prices,quote,request,remove,clamp,ground,route,future,order,target,deposit,foundation,nextKit} from './sim.mjs'
const $=s=>document.getElementById(s),H=$('hud')
const path={
 logo:'M2 17L12 2l10 15-4 4H6l-4-4Zm5 0 5-8 5 8H7Z M2 17h5m10 0h5',
 cell:'M3 7l9-5 9 5v10l-9 5-9-5z M3 7l9 5 9-5m-9 5v10',
 feed:'M3 5h18v4H3z M3 12h18v3H3z M3 18h18v3H3z',
 ore:'M2 15 7 5l8-2 7 10-5 7H7z M7 5l6 6-6 9m6-9 9 2',
 power:'M13 2 4 14h7l-1 8 10-13h-8z',
 bot:'M4 6h16v13H4z M8 10v2m8-2v2M8 16h8M12 6V2M1 9v7m22-7v7',
 cr:'M19 8a9 9 0 1 0 0 8M21 4v5h-5M8 10h8M8 14h8',
 settings:'M3 6h5m4 0h9M3 12h11m4 0h3M3 18h4m4 0h10 M8 4h4v4H8zm6 6h4v4h-4zM7 16h4v4H7z',
 drive:'M3 15h18l-2-6H5z M3 15v4h3v-4m12 0v4h3v-4M8 9l2-4h4l2 4M3 12H1m20 0h2',
 base:'M2 18a10 10 0 1 1 20 0H2Zm1-5h18M12 3v15M7 18C5 9 12 3 12 3m5 15c2-9-5-15-5-15',
 build:'M3 19h18v3H3zM6 19l5-9L7 5l2-2 6 6-3 10M15 9l4-5m-2-1h4v4',
 lab:'M3 21V8l6 3V7l6 4V3h4l2 18H3zM7 16h2m4 0h2',
 goal:'M12 1v5m0 12v5M1 12h5m12 0h5M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0Z',
 go:'M3 12h17m-6-6 6 6-6 6',pause:'M8 5v14m8-14v14',play:'M6 4l13 8-13 8Z',
 back:'M21 12H4m6-6-6 6 6 6',close:'M5 5l14 14M5 19 19 5',home:'M4 21V10l8-7 8 7v11h-5v-7H9v7z'
}
const ico=k=>'<svg class="ico" viewBox="0 0 24 24"><path d="'+path[k]+'"/></svg>'
const brand='<div class="brand">'+ico('logo')+'<div><strong>LUNAR</strong><small>ROBOT FACTORY SIMULATOR</small></div></div>'
const button=(k,s,cls='',off=false,tt='')=>'<button data-key="'+k+'" class="'+cls+'" '+(off?'disabled ':'')+(tt?'aria-label="'+tt+'" title="'+tt+'"':'')+'>'+s+'</button>'
const attr=(k,sel)=>k===sel?'sel':''
const read=(k,d)=>{try{return JSON.parse(localStorage.getItem('lrfs9.'+k))??d}catch{return d}}
const write=(k,d)=>{try{localStorage.setItem('lrfs9.'+k,JSON.stringify(d));return true}catch{return false}}
let w=read('world',null),ja=read('ja',false),audio=read('audio',true)
let u={intro:w?.v===9?9:0,mode:'base',sel:0,dir:0,h:1,k:'',who:-1,snap:true,az:.4,alt:.31,dist:14.45,lite:read('lite',false)}
if(!w||w.v!==9)w=init()
let speed=1,paused=false,modal='',saveTime=0,stored=true,keys={},joy=[0,0],message=0,ctx
const D=(a,b)=>ja?b:a, fmt=x=>Math.floor(x).toLocaleString('en-US')
const name=k=>({
 belt:D('Conveyor','搬送ベルト'),coil:D('Coil winder','コイル巻線機'),fab:D('Robot works','ロボット組立機'),
 solar:D('Solar array','太陽光パネル'),battery:D('Battery bank','蓄電池'),reactor:D('Fission unit','小型核分裂電源'),
 hotel:D('Habitat','観光居住棟'),ai:D('AI cluster','AI計算施設'),mine:D('He-3 extractor','He-3採取精製機'),
 driver:D('Mass driver','マスドライバー'),mill:D('Refinery boost','追加精製機'),
 '':D('Power cell','給電セル'),core:D('Precision cores','精密機器'),feed:D('Print feed','印刷材'),rover:D('Collector','回収車')
})[k]
const txt=k=>({
 soil:D('Ground collision. Try 0.5 m or climb +Z.','地面に干渉。高さ0.5 m か +Z を選択。'),
 ship:D('Launch hull or starter rail. Choose another face.','機体・初期レールに干渉。別の面を選択。'),
 taken:D('Occupied. Select a vacant frame or face.','設置済み。空いたセルか別の面を選択。'),
 blocked:D('No builder route. Bypass the machine or remove it.','経路が塞がっています。迂回路か設備の取り外しを。'),
 bridge:D('Remove the dependent branches first.','先に枝の先端から取り外してください。'),
 lock:D('Build your first rover to unlock.','最初の回収車を生産すると解放。'),
 range:D('Outside the construction zone.','建設可能範囲の外です。'),
 busy:D('Wait for the current operation.','作業が終わるまでお待ちください。'),
 stock:D('Gather more print feed.','回収車で印刷材を補充してください。'),
 cores:D('Order precision cores from Earth.','地球に精密機器を発注してください。'),
 space:D('An overhead frame blocks this slot.','頭上に空きがありません。'),
 fund:D('More credits required.','予算が足りません。'),
 impact:D('Payload impact  •  South basin','地球からの資材が南側に着弾'),
 pickup:D('Cargo secured  /  Return to refinery','回収完了  /  精製機へ戻ろう'),
 unload:D('Hopper loaded  •  Refining','投入完了  /  精製開始'),
 refined:D('Feedstock ready','精製完了  /  印刷材を補充'),
 joined:D('Dovetail locked  •  Rail live','継手を固定  /  通電開始'),
 installed:D('Module online','設備の稼働開始'),
 reclaim:D('Lock released  •  Parts recovered','楔を解除  /  部材を回収'),
 newbot:D('Collector online  +50','回収車を生産  +50'),
 arrival:D('Cargo received','地球からの補給便が到着'),
 launch:D('He-3 received on Earth  +250','地球で He-3 を受領  +250'),
 missing:D('Pick a frame.','セルを選択してください。')
})[k]||k
function note(str){if(modal)return;$('toast').hidden=false;$('toast').textContent=str;message=performance.now()+2550}
function tone(f=600,l=.08){
 if(!audio||!ctx)return
 let a=ctx.createOscillator(),g=ctx.createGain(),t=ctx.currentTime
 a.type='sine';a.frequency.setValueAtTime(f,t);a.frequency.exponentialRampToValueAtTime(f*1.29,t+l)
 g.gain.setValueAtTime(.025,t);g.gain.exponentialRampToValueAtTime(.00001,t+l)
 a.connect(g).connect(ctx.destination);a.start();a.stop(t+l+.01)
}
let cache={}
function html(k,s){
 if(cache[k]!==s){let o=$(k),pos=o.firstElementChild?.scrollTop||0;o.innerHTML=s;cache[k]=s;if(pos&&o.firstElementChild)o.firstElementChild.scrollTop=pos}
}
H.innerHTML='<div id="game" hidden><div class="shade"></div><div id="markers"></div><header>'+brand+'<div class="panel" id="stats"></div><div class="panel" id="clock"></div></header><div id="objective"></div><div id="mini" class="panel"></div><div id="rail"></div><div id="desk"></div><div id="trail"></div><div id="joy" hidden><i></i></div><footer><nav class="panel modes" id="tabs"></nav><div id="action" class="panel"></div></footer></div><div id="intro"></div><div id="toast" hidden></div><div id="modal" hidden></div>'
let stage
try{stage=view($('surface'))}catch(e){$('intro').innerHTML='<h1>WebGL 2 required</h1><p>Chrome / Edge  •  GPU acceleration ON<br>ブラウザーのグラフィック アクセラレーションを有効にしてください。</p>';throw e}
function mode(m,focus=true){
 Object.assign(u,{mode:m,az:m==='build'?.63:.4,alt:m==='build'?.54:m==='drive'?.48:.31,dist:m==='build'?7.65:m==='drive'?7.1:14.45})
 if(m==='build'&&focus)advise()
}
function advise(){
 let b=future(w)
 let open=b.cells.filter(c=>cell(w,c.id)&&!c.k&&route(b,c.id)).reverse()
 let k=nextKit(b)
 if(!b.free&&b.cells.length>=4&&k&&open.some(c=>c.id&& !['space','taken'].includes(quote(b,c.id,0,1,k).err))){
  u.sel=open.find(c=>c.id&& !['space','taken'].includes(quote(b,c.id,0,1,k).err)).id;u.k=k;return
 }
 const order=[u.dir,0,2,3,1,4,5]
 for(let c of open)for(let d of order)for(let h of [1,.5]){
  let q=quote(b,c.id,d,h);if(!q.err||q.err==='stock'){
    Object.assign(u,{dir:d,h,k:'',sel:c.id});return
  }
 }
 Object.assign(u,{sel:0,k:''})
}
function tip(){
 let r=w.rovers[0],a=nextKit(w),c=w.cells.length-1
 if(w.free)return [6,D('Open construction','自由建設'),D('Earn credits with AI or tourism. Pair He-3 extraction with a mass driver to boost deliveries.','AI・観光で稼ぐか、He-3 採取機とマスドライバーを揃えて補給頻度を上げよう。')]
 if(!a)return [5,D('Commission the works','回収車を生産'),w.progress?D('Building a self-driving collector…','自動回収車を組み立て中…'):D('Reserve 2 feed for your first new rover.','印刷材をあと2単位用意すると自動で生産。')]
 if(r.load||!w.delivered&&r.goal?.id===-1)return [1,D('Load the refinery','精製機に投入'),D('Send the rover to the blue intake. Two raw units make one print unit.','水色の投入口へ。原料2単位を印刷材1単位に精製します。')]
 if(!w.delivered||!w.feed&&!w.raw&&!w.jobs.length)return [0,D('Recover a payload','地球からの資材を回収'),D('Click a gold beacon or drive to a capsule. Its contents become print feed.','金色のマーカーを押すか、回収車でカプセルに近づこう。')]
 if(c<3)return [2,D('Extend the rail','給電レールを延ばす')+'  '+c+'/3',c===2?D('The ridge is high. A 0.5 m frame keeps both rails level.','正面は地面が高い。0.5 m のセルでレールの高さを揃えよう。'):D('Print three powered frames. Choose a face and lock the sliding joint.','セルを3個印刷。延ばす向きを選び、継手を固定しよう。')]
 return [a==='belt'?3:4,D('Install ','設置する設備　')+name(a),D('Install from the far end first. Builders cannot cross machinery.','設備上は通行できません。奥のセルから順に取り付けよう。')]
}
function stat(icon,key,n,unit=''){return '<div class="stat">'+ico(icon)+'<div><small>'+key+'</small><b>'+n+'</b><sub> '+unit+'</sub></div></div>'}
const tags=['+X','−X','+Y','−Y','+Z','−Z']
const menu=(list,sel,prefix)=>list.map(([v,s])=>button(prefix+v,s,attr(sel,v))).join('')
const meter=(title,l,n)=>'<div><span class="cap">'+title+'</span><br><b>'+l+'</b>'+(n===undefined?'':'<div id="bar"><div style="width:'+clamp(n)*100+'%"></div></div>')+'</div>'
const sec=x=>Math.floor(x/60).toString().padStart(2,'0')+':'+Math.floor(x%60).toString().padStart(2,'0')
function readout(){
 document.documentElement.lang=ja?'ja':'en'
 if(u.intro<9){
  $('intro').hidden=false;$('game').hidden=true
  const percent=(u.intro*100/9).toFixed(1)
  html('intro',brand+'<div class="buttons">'+button('lang',ja?'EN':'日本語')+button('skip',D('Skip descent','着陸をスキップ')+ico('go'))+'</div><div class="film"><div class="cap">LR–01　 /　 MARE TRANQUILLITATIS</div><h1>'+D('Lunar Robot Factory Simulator','Lunar Robot Factory Simulator')+'</h1><div class="meter"><div id="flight"></div></div><div class="spread"><b id="phase"></b><small>V 0.9　 /　 BETA</small></div></div>')
  $('flight').style.width=percent+'%';$('phase').textContent=u.intro<3.1?D('01   Powered descent','01　逆噴射・軟着陸'):u.intro<7.2?D('02   Thruster-assisted rotation','02　姿勢制御スラスターで水平展開'):D('03   Deploy the mobile factory','03　格納庫を開放')
  return
 }
 $('intro').hidden=true;$('game').hidden=false
 let r=w.rovers[0],build=u.mode==='build',drive=u.mode==='drive',c=cell(w,u.sel)||w.cells[0],b=future(w),j=w.jobs[0]
 let q=u.preview=quote(b,c.id,u.dir,u.h,u.k)
 let [ix,title,hint]=tip()
 html('stats', stat('ore',D('RAW','原料'),r.load+w.raw)+stat('feed',D('FEED','印刷材'),w.feed)+stat('cell',D('CELLS','セル'),w.cells.length-1)+stat('power',D('GRID','電力'),w.draw.toFixed(w.draw%1?1:0)+'/'+Math.floor(w.gen),'kW')+stat('bot',D('UNITS','機体'),2+w.rovers.length)+stat('cr',D('CREDITS','予算'),fmt(w.credits)))
 html('clock',button('pause',ico(paused?'play':'pause'),paused?'sel':'',false,D('Play / Pause','再生・一時停止'))+button('speed',speed+'×',speed!==1?'sel':'')+button('lang',ja?'EN':'日本語')+button('settings',ico('settings'),'',false,D('Settings','設定')))
 html('objective','<div class="cap"><em>'+(w.free?D('FREE BUILD','自由建設'):D('TRAINING','初期任務')+'　0'+(ix+1)+' / 06')+'</em></div><h2>'+title+'</h2><p>'+hint+'</p>'+(w.free?'':'<div id="steps">'+Array.from({length:6},(_,i)=>'<i class="'+(i<=ix?'on':'')+'"></i>').join('')+'</div>'))
 $('rail').hidden=build
 html('rail','<span class="cap">T + '+sec(w.t)+'</span><br>'+D('Next arrival','次の着弾')+'　<b>'+(w.rocks.length>=12?'—':Math.ceil(w.fall?w.fall.born+1.5-w.t:w.next+1.5-w.t)+'s')+'</b><br>'+D('Score','スコア')+'　<b>'+fmt(w.score)+'</b><br><small>'+D('Earth supply','地球供給率')+'　<em>'+(w.sent*.025).toFixed(3)+'%</em></small>')
 html('tabs',menu([['drive',ico('drive')+D('Rover','回収車')],['base',ico('base')+D('Base','基地')],['build',ico('build')+D('Build','建設')]],u.mode,'m:')+button('ops',ico('lab')+D('Industry','運営')))
 $('desk').hidden=!build
 const work=j?(j.who?'B':'A')+'　'+(j.p<1?D('Printing','印刷中'):j.fixed?D('Returning','帰還中'):j.time<.66?D('Gripping','把持'):j.time<.68+j.road?D('Transport','運搬中'):D('Locking','締結中')):''
 const prog=j?(j.p*j.duration+j.time)/(j.duration+1.98+2*j.road):w.progress||undefined
 let action=''
 if(build){
  let status=q.err?txt(q.err):q.k?D('This module closes the track.','設置後は通行不可。'):D('Grounded feet ','接地脚 ')+foundation(q.dest).feet+'/4　'+D('Power link','給電')+' ✓'
  if(q.err==='taken'&&j&&j.id===c.id&&!j.fixed)status=D('Reserved. Stage the other builder on a different face.','ここは作業中です。別の面を選ぶと次の印刷を予約できます。')
  else if(q.err==='taken'&&u.k&&!w.cells.some(v=>v.id&&!v.k&&route(w,v.id)))status=D('No empty rail. Choose Suggest to add a frame.','空きセルなし。「候補」で先にセルを追加してください。')
  let cap='<div class="spread"><span class="cap">'+D('ANCHOR','接合元')+'　#'+c.id+'</span>'+button('advise',ico('goal')+D('Suggest','候補'))+'</div>'
  let info='<div class="extra"><h3>'+name(c.k)+'</h3><small class="mono">X '+c.x+'　Y '+c.y+'　Z '+c.z.toFixed(2)+' m</small></div>'
  let pick='<div class="row">'+button('cell',ico('cell')+D('Cell','セル'),u.k?'':'sel')+button('catalog',D('Equipment','設備')+' ▾',u.k?'sel':'')+'</div>'
  let settings=u.k?'<h3>'+name(u.k)+'</h3>':'<div class="pad">'+menu(tags.map((v,i)=>[i,v]),u.dir,'d:')+'</div><div class="row">'+menu([.5,1,1.5].map(v=>[v,v+' m']),u.h,'h:')+'</div>'
  html('desk','<section class="panel">'+cap+info+'<hr>'+pick+settings+'<div class="hint '+(q.err?'red':'aqua')+'">'+status+'</div><hr><div class="spread"><small>'+D('Builder','結合機')+'</small><div class="buttons">'+menu([[-1,D('Auto','交互')],[0,'A'],[1,'B']],u.who,'who:')+'</div></div><div class="hint">'+D('Load index','傾斜指標')+'　<span class="'+(w.stress>.7?'red':'aqua')+'">'+Math.round(100*w.stress)+'%</span>　'+D('Tilt','傾き')+' '+(Math.hypot(w.pitch,w.roll)*57.2958).toFixed(1)+'°'+(j?.contacts?'　'+D('Live ','通電 ')+j.contacts+'/2':'')+'</div><div class="row">'+button('prev','‹')+button('remove',D('Detach','取り外す'),'',!c.id||!!j)+button('next','›')+'</div></section>')
  action=meter(j?D('JOB ','作業 ')+w.jobs.length:D('PRINT COST','必要量'),j?work:q.cost+' '+D('feed','印刷材')+(q.core?' + '+q.core+' ◆':''),prog)
  if(q.err==='stock')action+=button('gather',D('Collect feed','回収に行く'),'hot')
  else action+=button('place',ico('build')+(u.k?D('Print & install','印刷・設置'):D('Print & join','印刷・結合')),'hot',!!q.err||w.jobs.length>=2)
 }else{
  const cmd=r.goal?.id===-1?D('Returning','帰投中'):r.goal?D('En route','回収中'):r.load?D('Return & unload','帰投・投入'):D('Collect nearest','近くを回収')
  const enough=w.feed>0||w.raw>0||j
  action=meter(j?D('BUILDER','結合機'):w.progress?D('ASSEMBLY','生産'):D('ROVER 01','回収車 01'),j?work:w.progress?Math.floor(100*w.progress)+'%':w.raw?D('Refining','精製中')+' '+w.raw:r.load?D('Cargo ','積載 ')+r.load:D('Empty','空荷'),prog)
  if(w.aiAuto)action+=button('auto',D('Take control','手動へ'),'main')
  else action+=button(r.goal?'stop':'collect',r.goal?cmd+' ×':cmd+ico('go'),enough&&!r.load?'main':'hot',!r.goal&&!r.load&&!w.rocks.length)
  if(enough&&!r.load)action+=button('m:build',D('Build','建設へ'),'hot')
 }
 html('action',action)
 html('trail',paused?D('Paused  /  Space to resume','一時停止  /  Space で再開'):w.grid<.995?D('Low power • Build solar panels. Tools running at ','電力不足。太陽光パネルを設置してください。稼働率 ')+Math.round(w.grid*100)+'%':build?D('Select a frame　•　Drag to orbit　•　Wheel to zoom　•　B to print','セルを選択　・　ドラッグで回転　・　ホイールでズーム　・　B で印刷'):D('WASD  Drive　　E  Collect / unload　　Drag  Orbit　　Wheel  Zoom','WASD  移動　　E  回収・投入　　ドラッグ  回転　　ホイール  拡大'))
 $('joy').hidden=!drive;$('mini').hidden=build||drive
}
function markers(cam){
 if(u.intro<9)return
 let list='',n=0,r=w.rovers[0]
 const tag=([x,y,show],s,id,col='')=>{
  if(!show||x<42||x>innerWidth-42||y<87||y>innerHeight-68)return
  list+='<div data-key="'+id+'" class="mark '+col+'" style="left:'+x.toFixed(1)+'px;top:'+y.toFixed(1)+'px"><span>'+s+'</span></div>'
 }
 if(u.mode!=='build'){
  if(r.load)tag(cam.post(-2.7,-1.48,1.67),D('UNLOAD','投入'),'collect','dock')
  if(!r.load&&!w.aiAuto)for(let a of w.rocks.slice().sort((a,b)=>Math.hypot(r.x-a.x,r.y-a.y)-Math.hypot(r.x-b.x,r.y-b.y))){
   n++;if(n>5)break
   tag(cam.ground(a.x,a.y,.53),'+'+a.n+'  '+D('RAW','原料'),'rock:'+a.id,n>2?'dim':'')
  }
  if(r.load)tag(cam.r,D('CARGO ','積載 ')+r.load,'collect')
  let dot=({x,y},r,fill)=>'<circle cx="'+(x*6.5+73)+'" cy="'+(31-y*6.5)+'" r="'+r+'" fill="'+fill+'"/>'
  html('mini','<div class="cap">SOUTH　 /　01</div><svg viewBox="0 0 146 106"><path stroke="#9bbfd327" d="M0 31h146M0 64h146M0 96h146M21 20v80M73 20v80M125 20v80"/><rect x="16" y="21" width="57" height="16" fill="#607181" rx="5"/>'+w.cells.map(a=>dot(a,2.9,'#bdcdd4')).join('')+w.rocks.map(a=>dot(a,2.4,'#ffb84a')).join('')+dot(dock,3,'#7bfafa')+w.rovers.map((a,i)=>dot(a,i?2.5:4,i?'#82f5ec':'#ffffff')).join('')+'</svg><i>5 m</i>')
 }
 html('markers',list)
}
function dialog(k){
 if(k)$('toast').hidden=true
 modal=k;$('modal').hidden=!k;keys={};joy=[0,0]
 if(!k){cache.modal='';return}
 let title='',s=''
 if(k==='settings'){
  title=D('Mission settings','ミッション設定')
  s='<p>Lunar Robot Factory Simulator　0.9 β</p><div class="grid">'+button('lang',D('Language · 日本語','言語 · English'))+button('quality',D('Shadows','影')+' '+(u.lite?'OFF':'ON'))+button('audio',D('Sound','効果音')+' '+(audio?'ON':'OFF'))+button('resetCam',D('Reset camera','視点を戻す'))+'</div><p>'+D('Click gold cargo, then return to the cyan hopper. Use 1 / 2 / 3 for rover, base and build. Pick a frame, select a face and print. Install from the far end. Use +Z next to a machine, then bridge a level above it with 0.5 m frames.','金のマーカーで回収、水色の投入口へ帰投。1 / 2 / 3 で回収車・基地・建設を切替。セルと方向を選んで印刷。設備は奥から設置。設備の隣で +Z に積み上げ、上段から横へ低いセルを渡すと屋根になります。')+'</p><small>'+D('Drag to orbit, pinch or scroll to zoom. Space pauses. The game auto-saves in this browser.','ドラッグで回転、ピンチやホイールで拡大。Space で一時停止。このブラウザーに自動保存。')+'</small><hr><div class="row">'+button('save',D('Save & pause','保存して停止'))+button('reset',D('Restart…','最初から…'))+'</div><p class="hint">'+D('Game units. Fictional delivery, production and Earth energy scores. No live equipment link.','物資・生産・地球供給率はゲーム用の仮定。実機接続はありません。')+'</p>'
 }else if(k==='reset'){
  title=D('Restart the landing?','着陸からやり直しますか？')
  s='<p>'+D('This replaces the local mission save.','このブラウザーの現在の進行状況を置き換えます。')+'</p>'+button('restart',D('Start over','やり直す'),'hot')
 }else if(k==='catalog'){
  title=D('Module printer','設備の印刷')
  let desc={belt:D('Move parts','部品搬送'),coil:D('Make motor windings','巻線を作る'),fab:D('Assemble collectors','回収車を組み立てる'),solar:D('Up to +7 kW','最大 +7 kW'),battery:D('+100 kJ storage','蓄電 +100 kJ'),ai:D('Auto / compute credits','自動化・計算収入'),mine:D('Process He-3','He-3を抽出'),driver:D('Ship He-3 to Earth','He-3を地球へ'),hotel:D('Tourism credits','観光収入'),reactor:D('+17 kW continuous','常時 +17 kW'),mill:D('60% faster refining','精製速度 +60%')}
  s='<p>'+D('Feed ','印刷材 ')+w.feed+'　◆ '+name('core')+' '+w.cores+'</p><div class="grid">'+Object.entries(specs).map(([key,[feed,p,core]])=>button('kit:'+key,name(key)+' <em>×'+count(w,key)+'</em><small>'+desc[key]+'</small><small>'+feed+' '+D('feed','印刷材')+(core?'　◆ '+core:'')+(p>0?'　'+p+' kW':'')+'</small>',attr(key,u.k),!w.free&&!kits.includes(key))).join('')+'</div><p>'+D('A workshop uses one conveyor, one winder and one robot works. Extra modules unlock after your first build.','ベルト・巻線機・組立機で1組。最初の回収車を生産すると他の設備が解放されます。')+'</p>'
 }else if(k==='ops'){
  title=D('Factory operations','工場運営')
  s='<p>'+D('Credits','予算')+' <em>'+fmt(w.credits)+' Cr</em>　　 ◆ '+w.cores+'　　'+D('Score','スコア')+' '+w.score+'</p><div class="grid">'+button('catalog',ico('lab')+name('fab')+' ＋')+button('assemble',(w.assembly?'✓ ':'')+D('Build rover · 2 feed','増車予約・印刷材 2'),'',!w.free||w.rovers.length>=9||!!w.progress||!!nextKit(w))+button('auto',D('AI auto-haul','AI自動回収')+' '+(w.aiAuto?'ON':'OFF'),attr(true,w.aiAuto),!count(w,'ai'))+button('m:build',ico('cell')+D('Extend grid','給電網を延長'))+'</div>'
  s+='<p>'+D('Energy','電力')+'　'+w.gen.toFixed(1)+' / '+w.draw.toFixed(1)+' kW　　'+D('Battery','蓄電')+' '+Math.round(w.power)+' / '+w.cap+' kJ<br>He-3　'+w.he.toFixed(2)+'　　'+D('Returned','地球受領')+' '+w.sent+'　　'+(w.sent*.025).toFixed(3)+'%<br>'+D('Income','収入')+'　'+(w.free?.24+count(w,'hotel')*3.5+count(w,'ai')*(w.aiAuto?.42:1.15):0).toFixed(2)+' Cr/s</p>'
  s+='<small>'+D('Each He-3 shipment adds 250 points, 90 Cr and faster resupply. AI auto-haul uses part of your computing income. The energy share is a fictional game metric.','He-3 1便で250点、90 Cr、地球からの補給を加速。AI自動回収中は計算収入が低下します。供給率は架空の換算値。')+'</small><hr><h3>'+D('Request flight','補給便の要請')+'</h3><p>'+(w.free?w.order?name(w.order.type)+' · '+Math.ceil(w.order.left)+'s':D('12 seconds to arrival','到着まで12秒'):txt('lock'))+'</p><div class="grid">'+Object.keys(prices).map(t=>button('order:'+t,name(t)+' ×'+({feed:12,core:2,rover:1})[t]+'<small>'+prices[t]+' Cr</small>','',!w.free||!!w.order||w.credits<prices[t]||t==='rover'&&w.rovers.length>=9)).join('')+'</div>'
 }else if(k==='complete'){
  title=D('Your first robot is online','最初の回収車が完成')
  s='<p><em>+125 Cr　　+50 pts　　T + '+sec(w.finish)+'</em></p><p>'+D('Your new rover collects and unloads automatically. All modules are unlocked. Build power and AI next, or return helium-3 to Earth.','新しい回収車は回収と投入を自動で繰り返します。全設備が解放されました。発電とAI、あるいはHe-3の地球輸送に挑戦できます。')+'</p>'+button('m:build',D('Free construction','自由建設へ'),'hot')
 }
 html('modal','<section class="modal"><div class="spread"><span class="cap">LUNAR　 /　 01</span>'+button('close',ico('close'),'',false,D('Close','閉じる'))+'</div><h2>'+title+'</h2>'+s+'</section>')
}
function save(){if(u.intro>=9){stored=write('world',w);saveTime=w.t}}
function dispatch(key){
 let [cmd,value]=key.split(':'),r=w.rovers[0],err=''
 if(!ctx&&audio)try{ctx=new AudioContext()}catch{}
 tone(360,.044)
 if(cmd==='lang'){ja=!ja;write('ja',ja);if(modal)dialog(modal);$('toast').hidden=true}
 else if(cmd==='skip'){u.intro=9;u.snap=true}
 else if(u.intro<9)return
 else if(['settings','ops','catalog','reset'].includes(cmd)){dialog(cmd)}
 else if(cmd==='close')dialog('')
 else if(cmd==='restart'){
  w=init();dialog('');paused=false;speed=1;mode('base');Object.assign(u,{sel:0,k:'',dir:0,h:1,who:-1,snap:true,intro:0});write('world',null);saveTime=0
 }else if(cmd==='save'){save();paused=true;dialog('');note(stored?D('Mission saved','保存しました'):D('Storage unavailable','保存先にアクセスできません'))}
 else if(cmd==='audio'){audio=!audio;write('audio',audio);dialog(modal)}
 else if(cmd==='quality'){u.lite=!u.lite;write('lite',u.lite);dialog(modal)}
 else if(cmd==='resetCam'){mode(u.mode,false);dialog('')}
 else if(cmd==='pause'){paused=!paused;if(paused)save()}
 else if(cmd==='speed'){speed=speed===1?2:speed===2?4:1;paused=false}
 else if(cmd==='m'){dialog('');mode(value);joy=[0,0]}
 else if(cmd==='collect'||cmd==='gather'||cmd==='rock'){
  if(cmd==='gather')mode('base')
  if(!w.aiAuto){
   if(r.load){if(!deposit(w,0))target(w,0,'dock')}
   else if(!target(w,0,'rock',value?+value:null))note(D('Waiting for an unclaimed capsule.','次の資材を待ちます。'))
  }
 }else if(cmd==='stop')r.goal=null
 else if(cmd==='cell')u.k=''
 else if(cmd==='kit'){
  if(u.mode!=='build')mode('build')
  u.k=value;dialog('')
  if(!u.sel||cell(w,u.sel)?.k){let a=w.cells.slice().reverse().find(c=>c.id&&!c.k&&route(w,c.id));if(a)u.sel=a.id}
 }else if(cmd==='order'){err=order(w,value);dialog('')}
 else if(cmd==='auto'){if(count(w,'ai'))w.aiAuto=!w.aiAuto;dialog('')}
 else if(cmd==='assemble'){w.assembly=!w.assembly;dialog('')}
 else if(cmd==='advise'){advise()}
 else if(cmd==='d')u.dir=+value
 else if(cmd==='h')u.h=+value
 else if(cmd==='who')u.who=+value
 else if(cmd==='next'||cmd==='prev'){let i=w.cells.findIndex(c=>c.id===u.sel);u.sel=w.cells[(i+(cmd==='next'?1:-1)+w.cells.length)%w.cells.length].id}
 else if(cmd==='remove'){err=remove(w,u.sel);if(!cell(w,u.sel))u.sel=w.cells.at(-1).id}
 else if(cmd==='place'&&u.mode==='build'){
  err=request(w,u.sel,u.dir,u.h,u.k,u.who)
  if(!err){let p=w.jobs.at(-1);note((p.who?'B':'A')+'  /  '+name(p.k)+'　−'+p.cost);save()}
 }
 if(err)note(txt(err))
 readout()
}
H.addEventListener('click',e=>{
 let k=e.target.closest('[data-key]')
 if(k)dispatch(k.dataset.key)
 else if(e.target===$('modal'))dialog('')
})
window.addEventListener('keydown',e=>{
 if(e.ctrlKey||e.metaKey||e.altKey)return
 let k=e.code
 if(['Space','KeyE','KeyB','Escape','ArrowUp','ArrowLeft','ArrowRight','ArrowDown'].includes(k))e.preventDefault()
 if(e.repeat)return
 if(modal){if(k==='Escape')dialog('');return}
 if(u.intro<9){dispatch('skip');return}
 const cmd={Digit1:'m:drive',Digit2:'m:base',Digit3:'m:build',KeyB:'place',KeyE:'collect',Space:'pause',Escape:'settings',KeyF:'ops',KeyR:'advise',KeyJ:'lang'}[k]
 if(cmd)dispatch(cmd);else keys[k]=true
})
window.addEventListener('keyup',e=>delete keys[e.code])
window.addEventListener('blur',()=>{keys={};joy=[0,0];save()})
document.addEventListener('visibilitychange',()=>{if(document.hidden){save();if(u.intro>=9)paused=true}})
window.addEventListener('pagehide',save)
const touch=new Map(),canvas=$('surface')
let moved=false
function pinch(){let [a,b]=touch.values();return Math.hypot(a.x-b.x,a.y-b.y)}
canvas.onpointerdown=e=>{
 if(modal)return
 canvas.setPointerCapture(e.pointerId)
 if(!touch.size)moved=false
 touch.set(e.pointerId,{x:e.clientX,y:e.clientY,sx:e.clientX,sy:e.clientY})
}
canvas.onpointermove=e=>{
 let a=touch.get(e.pointerId)
 if(!a)return
 let dx=e.clientX-a.x,dy=e.clientY-a.y,d=touch.size>1?pinch():0
 a.x=e.clientX;a.y=e.clientY
 if(d){u.dist=clamp(u.dist*d/(pinch()||1),3.1,34);moved=true}
 else if(moved||Math.hypot(a.x-a.sx,a.y-a.sy)>5){u.az-=dx*.007;u.alt=clamp(u.alt+dy*.006,.065,1.45);moved=true}
}
canvas.onpointercancel=e=>touch.delete(e.pointerId)
canvas.onpointerup=e=>{
 touch.delete(e.pointerId);if(moved||touch.size||u.intro<9||modal)return
 const build=u.mode==='build',p=stage.pick(e.clientX,e.clientY,build)
 if(!p)return
 if(build&&p.place)dispatch('place')
 else if(build&&p.id!=null){u.sel=p.id;readout()}
 else if(!build&&p.id!=null)dispatch('rock:'+p.id)
 else if(!build&&p.y< -1.5&&!w.aiAuto){
  if(w.rovers[0].load&&Math.hypot(p.x-dock.x,p.y-dock.y)<1.8)dispatch('collect')
  else w.rovers[0].goal={x:clamp(p.x,-10,11),y:clamp(p.y,-11,-2.04),id:-2}
 }
}
canvas.onwheel=e=>{e.preventDefault();u.dist=clamp(u.dist*Math.exp(e.deltaY*.001),3,34)}
const stick=$('joy')
stick.onpointerdown=e=>{stick.setPointerCapture(e.pointerId);moveStick(e)}
function moveStick(e){
 let b=stick.getBoundingClientRect(),x=e.clientX-b.x-b.width/2,y=e.clientY-b.y-b.height/2,s=Math.max(30,Math.hypot(x,y))
 joy=[x/s,-y/s];stick.firstChild.style.transform='translate('+joy[0]*29+'px,'+(-joy[1]*29)+'px)'
}
stick.onpointermove=e=>{if(stick.hasPointerCapture(e.pointerId))moveStick(e)}
stick.onpointerup=stick.onpointercancel=()=>{joy=[0,0];stick.firstChild.style.transform=''}
function advance(){
 let x=joy[0]+Number(!!(keys.KeyD||keys.ArrowRight))-Number(!!(keys.KeyA||keys.ArrowLeft)),y=joy[1]+Number(!!(keys.KeyW||keys.ArrowUp))-Number(!!(keys.KeyS||keys.ArrowDown))
 const h=Math.max(1,Math.hypot(x,y)),a=Math.cos(u.az)/h,b=Math.sin(u.az)/h,old=w.rev,free=w.free
 step(w,u.mode==='build'?[0,0]:[x*a-y*b,y*a+x*b])
 if(w.rev!==old&&u.mode==='build'){
  let j=w.jobs[0]
  if(!w.free)advise()
  else if(j?.fixed&&!j.k)u.sel=j.dest.id
 }
 if(!free&&w.free){if(u.mode==='build')mode('base');w.events=[];dialog('complete');save()}
 if(w.t-saveTime>3)save()
 if(w.events.length&&!modal){
  let k=w.events.pop();w.events=[]
  if(k!=='impact'||message<performance.now())note(txt(k))
  tone(k==='impact'?78:k==='pickup'?680:k==='newbot'?1020:537,.19)
 }
}
let then=performance.now(),time=0,uiTime=-1
function loop(now){
 const dt=clamp((now-then)/1000,.001,.22);then=now
 if(u.intro<9&&!document.hidden)u.intro=clamp(u.intro+dt,0,9)
 else if(!paused&&!modal&&!document.hidden){
  time+=dt*speed
  while(time>=DT&&!modal){advance();time-=DT}
 }
 if(now-uiTime>90||$('game').hidden&&u.intro>=9){readout();uiTime=now}
 if(message<now)$('toast').hidden=true
 if(!document.hidden)markers(stage.draw(w,u,dt))
 if(!manual)requestAnimationFrame(loop)
}
let manual=false
if(__QA__){
 manual=location.search.includes('manual')
 window.lab={get w(){return w},u,render(t){if(t!=null)u.intro=t;u.snap=true;readout();markers(stage.draw(w,u,.2))},run(s){for(let i=0;i<30*s&&!modal;i++)advance();readout()},cmd:dispatch,advance,get modal(){return modal}}
}
readout();if(!manual)requestAnimationFrame(loop)
