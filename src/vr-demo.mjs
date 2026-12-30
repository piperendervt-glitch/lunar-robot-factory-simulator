// The title's spacewalk trial: what the wearer reads before putting the
// headset on, and the picture each choice gives. Display only.
import {preset} from './graphics.mjs'
import {breathControls} from './breath.mjs'
import {walkOptions,modeName,fogOption,filmOption,vrFilmTone,vrDust,vrExterior} from './vr-options.mjs'

// Drawn twice, 72 times a second. "smooth" drops what costs most per part.
// Traced shadows stop a base of this size for seconds (docs/vr63.md), so the
// card does not offer them. The graphics settings still do.
export const headsetPictures={
 smooth:(view,landing=false)=>({...preset('high'),preset:'custom',scale:100,cap:0,shadow:2,distance:240,soft:false,aa:2,density:1,particles:50,stars:4000,
  ...view==='visit'&&{tourVR:true,soft:true,aa:4,reach:8,filmTone:vrFilmTone,rideCab:!landing,rideCrew:!landing,
   ...vrExterior!==72&&{exteriorScale:vrExterior/100},...vrDust!==1&&{dustTier:vrDust}}}),
 fine:()=>({...preset('ultra'),preset:'custom',scale:100,cap:0})
}
export function vrCard({D,button},{ready,begun,error,picture,more},breath){
 const pictures={smooth:D('Smooth','なめらか優先'),fine:D('Finer','きれいさ優先')}
 if(more)return '<div class="vrCard">'+walkOptions({D,button})+
  '<div class="vrPictures"><small>'+D('Picture in the headset','ヘッドセットの絵')+'</small>'+Object.entries(pictures).map(([k,name])=>button('vrDemo:'+k,name,k===picture?'sel':'')).join('')+filmOption({D,button})+fogOption({D,button})+'</div>'+
  (breath?breathControls({D,button},breath):'')+
  '<div class="row wrap">'+button('vrDemo:more',D('Done','決定'),'hot')+'</div></div>'
 const state=ready===undefined?D('Looking for a headset…','ヘッドセットを探しています…'):
  ready?D('A headset is ready.','ヘッドセットの準備ができています。'):
  D('No headset found yet. This line changes when one is connected.','ヘッドセットがまだ見つかりません。つながると、この表示が変わります。')
 const step=(n,s)=>'<li><b>'+n+'</b><span>'+s+'</span></li>'
 return '<div class="vrCard"><p>'+(begun?D('The clock is stopped. Enter again to go on from here.','時間は止まっています。もう一度入ると、続きから始まります。'):
   D('You stand outside the base in a spacesuit. Earth hangs low over the landers, a rover fetches ice and the mass driver is being loaded.','宇宙服で基地の外に立っています。着陸船の向こうに地球が低く見え、ローバーが氷を運び、マスドライバーが試し撃ちの準備をしています。'))+'</p>'+
  '<div class="vrState '+(ready?'on':'')+'" role="status">'+state+'</div>'+
  (error?'<p class="refused">'+error+'</p>':'')+
  '<div class="row wrap">'+button('vrDemo:enter',D('Enter in VR','VR で入る'),'hot')+button('vrDemo:flat',D('Walk on this screen','この画面で歩く'))+'</div>'+
  button('vrDemo:more',D('VR settings · walking: ','VR の詳細設定 ・ 歩き方：')+modeName(D('en','ja')==='ja'),'toDetail')+
  (ready?'':'<ol class="vrSteps">'+
   step(1,D('On the headset: Settings → Quest Link, switch it on, choose this PC and launch it (cable or Wi-Fi). SteamVR works too.','Quest 3 の「設定」→「Quest Link」をオンにし、この PC を選んで起動する（ケーブルでも Wi-Fi でも可）。SteamVR でもつながります。'))+
   step(2,D('On the PC: in the Meta Horizon Link app, Settings → General → OpenXR Runtime, set Meta Horizon Link as active. Only needed once.','PC の Meta Horizon Link アプリの「設定」→「一般」→「OpenXR ランタイム」で、Meta Horizon Link をアクティブにする（初回だけ）。'))+
   step(3,D('Press “Enter in VR” here. If it was not found, restart Chrome after connecting.','ここで「VR で入る」を押す。見つからない時は、つないだ後に Chrome を開き直す。'))+'</ol>')+
  '<small>'+D('Left stick: walk. Right stick: turn. A: visor. X: get up. B: back to the airlock. You can sit or stand. Take the headset off if you feel unwell.','左スティックで歩く、右スティックで向きを変える、A 日よけ、X 起き上がる、B エアロックへ帰る。座っても立っても遊べます。気分が悪くなったら、すぐに外してください。')+'</small></div>'
}
