// Pure display preferences. Do not put these fields on the mission.
export const levels=['low','medium','high','ultra']
// The automatic ladder, base renderer levels and selectable styles are distinct.
export const manualLevels=[...levels,'photoreal','vr']
// Cinematic uses the Photoreal renderer, with a different finish and exposure.
export const profiles=[...manualLevels.slice(0,-1),'cinematic','vr']
const names=['低','中','高','最高','写実','シネマティック','VR']
export function profileName(k,D){
 const i=profiles.indexOf(k)
 return k==='auto'?D('Auto','自動'):k==='custom'?D('Custom','カスタム'):
  D(['Low','Medium','High','Ultra','Photoreal','Cinematic','VR'][i],names[i])
}
// This control changes the desktop preference, not the conditions of a saved game.
export function startPicture(g,D){
 const list=['auto',...profiles]
 if(g.preset==='custom')list.push('custom')
 return '<label class="startPicture">'+D('PC graphics','PC の画質')+'<select data-start-picture>'+
  list.map(k=>'<option value="'+k+'"'+(k===g.preset?' selected':'')+(k==='custom'?' disabled':'')+'>'+profileName(k,D)+'</option>').join('')+
  '</select></label>'
}
export const photoOptions=['solarDisc','indirectAO','screenBounce','particulate','photoFinish','specularAA','localSky','microRelief','weathering','rayTracing']
const fields={
 scale:[65,85,100,135],cap:[30,60,60,0],shadow:[0,1,2,3],distance:[80,240,600,800],
 soft:[false,false,true,true],ao:[false,true,true,true],bounce:[false,true,true,true],
 earth:[true,true,true,true],texture:[0,1,2,2],density:[0,1,2,3],reach:[4,8,14,24],
 particles:[25,50,75,100],stars:[1000,4000,9096,9096],galaxy:[false,true,true,true],
 bloom:[false,true,true,true],aa:[0,1,4,4],dof:[false,false,false,false],
 grain:[false,false,false,false],adaptive:[false,false,false,false],stats:[false,false,false,false]
}
const choices={cap:[30,60,120,0],distance:[40,80,160,240,500,600,800],
 shadow:[0,1,2,3],texture:[0,1,2],density:[0,1,2,3],particles:[0,25,50,75,100],
 stars:[0,1000,4000,9096],aa:[0,1,2,4,8]}
export function preset(level='high',auto=false){
 if(auto&&!levels.includes(level))return preset('high',true)
 if(level==='cinematic')return {...preset('photoreal'),preset:level,cinematic:true,filmTone:true,bloom:true,rayTracing:false}
 if(level==='vr')return {...preset('low'),preset:'vr',level,scale:80,cap:0,stars:0,particles:0,stats:true}
 if(level==='photoreal')return {...preset('ultra'),level,preset:level,scale:100,bloom:false,aa:8,
  ...Object.fromEntries(photoOptions.map(k=>[k,true]))}
 const i=levels.indexOf(level)
 if(i<0)throw new Error('Unknown graphics preset')
 return {preset:auto?'auto':level,level,filmTone:false,...Object.fromEntries(Object.entries(fields).map(([k,v])=>[k,v[i]])),
  ...Object.fromEntries(photoOptions.map(k=>[k,false]))}
}
// Of the photographic options a headset can only afford traced sunlight.
export const headset=g=>g?.rayTracing&&g.shadow>0?{rayTracing:true,headset:true}:null
export function preferences(saved){
 if(!manualLevels.includes(saved?.level))return preset('high',true)
 const film=saved.level==='photoreal'&&(saved.preset==='cinematic'||saved.preset==='custom'&&saved.cinematic===true)
 const g=preset(film?'cinematic':saved.level,saved.preset==='auto')
 if(film&&saved.regularFilmTone===true)g.regularFilmTone=true
 // A colour preference is independent of the quality ladder, even in Auto.
 g.filmTone=typeof saved.filmTone==='boolean'?saved.filmTone:film
 if(saved.preset==='custom'){
  g.preset='custom'
  if(g.level!=='vr')for(const k of photoOptions)if(typeof saved[k]==='boolean')g[k]=saved[k]
  // Old custom Photoreal profiles predate this switch. Keep their appearance.
  g.weathering=g.level==='photoreal'&&saved.weathering===true
  for(const key in fields){
   const v=saved[key]
   if(key==='scale'||key==='reach'){
    if(Number.isInteger(v))g[key]=Math.min(key==='scale'?200:32,Math.max(key==='scale'?50:2,v))
   }else if(typeof g[key]==='boolean'){
    if(typeof v==='boolean')g[key]=v
   }else if(choices[key].includes(v))g[key]=v
  }
 }
 return g
}
// Preserve the independent colour preference when leaving the film profile.
export function chooseProfile(previous,g){
 const regular=previous.cinematic?!!previous.regularFilmTone:previous.filmTone
 if(!g.cinematic)return {...g,filmTone:regular}
 return regular?{...g,regularFilmTone:true}:g
}
export function automatic(ms){
 return ms>28?'low':ms>18?'medium':ms>12?'high':'ultra'
}
export function reduceScale(scale,ms,cap){
 return ms>1150/(cap||60)?Math.max(50,scale-5):scale
}
// Limit drawing alone, independently of physics and the playback clock.
export function framePacer(){
 let next=0,previous=0,window=[],probe,warmup
 return {
  reset(){next=previous=0;window=[];probe=null},
  start(skip=4){this.reset();probe=[];warmup=skip},
  get measuring(){return !!probe},
  tick(now,g,display,ready=true){
   // Continue drawing through the launch and asset preparation. Never
   // include the interval spanning the switch to the complete surface.
   if(probe&&!ready){
    previous=next=probe.length=0
    return true
   }
   const step=g.cap&&!probe?1000/g.cap:0
   if(now<next-.65)return false
   next=step&&next&&now-next<step?next+step:now+step
   const elapsed=previous?now-previous:0
   previous=now
   if(elapsed>0&&(probe||elapsed<1000)){
    if(probe){
     probe.push(elapsed)
     if(probe.length===warmup+18){
      const frames=probe
      const ms=frames.slice(warmup).sort((a,b)=>a-b)[14]
      probe=null
      display.choose(automatic(ms),ms,frames,warmup)
     }
    }else{
     window.push(elapsed)
     if(window.length===30){
      const ms=window.reduce((a,b)=>a+b)/window.length
      // One long frame, such as a new part's first appearance, moves the
      // mean but not the middle frame. Sustained slowness moves both.
      const typical=window.sort((a,b)=>a-b)[15]
      window=[]
      display.report(ms,typical)
     }
    }
   }
   return true
  }
 }
}

const rows=[
 ['scale',2,'描画解像度','Render scale','内部の画素数を調整','Change internal pixel count'],
 ['cap',0,'フレーム上限','Frame limit','描画頻度を制限して負荷を抑制','Limit frames per second'],
 ['adaptive',1,'解像度の自動低下','Dynamic resolution','目標未達が続くと50%まで低下。無制限時は60 fps基準','Lower to 50% on sustained misses. Uncapped targets 60 fps'],
 ['stats',0,'fps とフレーム時間','Frame statistics','実効速度とミリ秒を表示','Show fps and milliseconds'],
 ['filmTone',0,'映画の色調','Film colour','影を青く、明るい面を少し暖かい色にします。','Cool the shadows and give highlights a slight warmth.'],
 ['shadow',2,'影の品質','Shadow quality','太陽の影の精細さ','Resolution of solar shadows'],
 ['distance',1,'影の描画距離','Shadow distance','遠くの地形と機体の影を描画','Extend coverage around the subject'],
 ['soft',2,'半影','Penumbra','光を遮る物から離れるほど柔らかく','Soften edges with distance from the caster'],
 ['ao',1,'細かい遮蔽','Ambient occlusion','継ぎ目の陰を強調。接地影は常時表示','Shade joints. Contact shadows remain on'],
 ['bounce',0,'反射光','Ground bounce','日なたの地面から下面を照らす','Reflect sunlit ground onto undersides'],
 ['earth',0,'地球の照り返し','Earthshine','地球が見える夜の青い光','Blue light from the visible Earth'],
 ['texture',1,'テクスチャ解像度','Texture resolution','塗装・砂の精細さ','Paint and soil sharpness'],
 ['density',1,'近景の細部','Near detail','機体・建物の形状と表面、わだちの溝、小石','Hardware and structure detail, tread marks and gravel'],
 ['reach',1,'近景の距離','Detail distance','細かな地表を描く範囲','Range of surface relief'],
 ['particles',1,'粒子の量','Particles','砂煙と噴出物の表示数','Visible dust and ejecta'],
 ['stars',0,'星の数','Star count','明るい恒星から順に表示','Draw the brightest stars first'],
 ['galaxy',1,'天の川','Milky Way','銀河とマゼラン雲を表示','Show galaxy and Magellanic Clouds'],
 ['bloom',1,'にじみ','Bloom','高輝度部の散乱とレンズの映り込み','Scatter at bright edges and lens ghosts'],
 ['aa',2,'アンチエイリアス','Anti-aliasing','輪郭のぎざぎざを抑える','Smooth jagged edges'],
 ['dof',1,'被写界深度','Depth of field','写真機のみ。画面中央に合焦','Photographic mode only. Focus on centre'],
 ['grain',0,'粒状感','Film grain','写真機のみ。微細な粒を加える','Photographic mode only. Add fine grain'],
 ['solarDisc',1,'太陽の影の細部','Solar disc shadows','月の4096 pxの近景影を最大5120 pxに。リュウグウの半影は日心距離に連動','Increase 4096 px near shadows to 5120 px on the Moon. Scale asteroid penumbrae by solar distance'],
 ['indirectAO',2,'間接光の遮蔽','Indirect occlusion','接地と奥行きの陰を間接光だけに適用','Apply contact and depth occlusion to indirect light only'],
 ['screenBounce',2,'画面内の照り返し','Screen-space bounce','反射光が有効なとき、周囲の日なたの地色を測る','Sample nearby sunlit ground when ground bounce is enabled'],
 ['particulate',0,'粒状面の反射','Granular reflectance','リュウグウの砂と岩にも衝効果を適用','Extend the opposition effect to asteroid dust and rocks'],
 ['photoFinish',1,'材質の作り','Manufactured surfaces','板の継ぎ目と留め具、角の面取り、加工の跡、断熱膜の折れ、材料ごとの反射','Panel joints and fasteners, bevels, machining marks, folded insulation and material reflections'],
 ['specularAA',0,'鏡面のちらつき抑制','Specular filtering','画素内の法線のばらつきから反射を広げる','Filter reflections according to normal variation within a pixel'],
 ['localSky',1,'周囲の映り込み','Local reflections','場所と太陽の向きに応じて反射する景色を更新','Update reflections for the site and sunlight direction'],
 ['microRelief',1,'砂と岩の微細な凹凸','Fine surface relief','画素で区別できる近距離に小さな起伏を重ねる','Resolve finer relief on nearby soil and stone'],
 ['weathering',1,'砂ぼこりと使用の跡','Dust and wear marks','写実・シネマティックで、付着量や使用履歴に応じて継ぎ目の砂や角のすれを描く','Photoreal and Cinematic. Show dust in seams and worn edges from recorded deposits and use'],
 ['rayTracing',2,'レイトレーシング','Ray tracing','太陽の影、照り返し、映り込みを光線で計算（WebGPU が必要。使えない時は今までの方式）','Trace sunlight, bounced light and reflections (needs WebGPU, otherwise the previous method)']
]
export function graphicsPanel(g,{D,button,measuring,reason,fullscreen,canVisit=false,inPlan=false}){
 const label=k=>profileName(k,D)
 const name=i=>label(levels[i])
 const costs=[D('Small','小'),D('Medium','中'),D('Large','大')]
 const cost=i=>'<small class="gCost">'+D('Cost ','負荷')+costs[i]+'</small>'
 const row=(k,i,ja,en,j,e)=>{
  const v=g[k],attr=' data-graphics="'+k+'"'+(k==='weathering'&&g.level!=='photoreal'?' disabled':'')
  const text=n=>{
   if(k==='cap')return n?n+' fps':D('Unlimited','無制限')
   if(k==='aa')return ['OFF','FXAA','MSAA 2×','','MSAA 4×'][n]||D('Over time','時間平均')
   if(k==='shadow')return n?[0,1024,2048,4096][n]+' px':'OFF'
   if(k==='density')return n?name(n):'OFF'
   if(k==='texture')return ['25%','50%','100%'][n]
   return n+(k==='particles'?'%':k==='distance'?' m':'')
  }
  const control=typeof v==='boolean'?'<input type="checkbox"'+attr+(v?' checked':'')+'>':
   choices[k]?'<select'+attr+'>'+choices[k].map(n=>'<option value="'+n+'"'+(n===v?' selected':'')+'>'+text(n)+'</option>').join('')+'</select>':
   '<span><output>'+v+(k==='scale'?'%':' m')+'</output><input type="range"'+attr+(k==='scale'?' min="50" max="200"':' min="2" max="32"')+' value="'+v+'"></span>'
  const entry=k==='filmTone'?'<span><output>'+(v?'ON':'OFF')+'</output>'+control+'</span>':control
  return '<label><span>'+D(en,ja)+' '+cost(i)+'<small>'+D(e,j)+'</small></span>'+entry+'</label>'
 }
 const active=measuring?D('Measuring…','計測中…'):label(g.preset)+(g.preset==='auto'?' · '+label(g.level):'')
 return '<div class="gfx"><div class="spread"><b id="gCurrent">'+active+'</b>'+(inPlan?button('close',D('Back to flight plan','計画に戻る')):button('settings',D('Back to settings','設定へ戻る')))+'</div>'+
  '<div class="gPresets">'+['auto',...profiles].map(k=>button('gPreset:'+k,k==='auto'?D('Auto test','自動計測'):label(k),g.preset===k?'sel':'')).join('')+'</div>'+
  '<small>'+D('Saved on this device for launch, missions and PC visits. VR has separate settings.','この端末に保存し、打ち上げ・本編・PC 見学に適用します。VR は専用設定です。')+'</small>'+
  (canVisit?'<div class="spread filmPreview"><small>'+D('Try the cinematic look in a separate visit. Your mission and settings are kept.','本編の記録と設定を変えずに、シネマティックを体験できます。')+'</small>'+
   button('cinematic',D('Visit lookout','展望台を見学'))+'</div>':'')+
  '<output id="gPreparing" hidden></output>'+
  (reason?'<p>'+reason+'</p>':'')+rows.filter(([k])=>g.level!=='vr'||!photoOptions.includes(k)).map(args=>row(...args)).join('')+
  '<div class="spread"><span>'+D('Full screen','全画面表示')+' '+cost(1)+'<small>'+D('Fill the display · Esc to exit','画面いっぱいに表示・Esc で解除')+'</small></span>'+
  button('full',fullscreen?D('Exit','解除'):D('Enter','全画面'),'',!globalThis.document?.fullscreenEnabled)+'</div></div>'
}
