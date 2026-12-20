import {ICE_BASIN,NEAR_ICE,iceGrade,ground} from './terrain.mjs'
import {MOON} from './physics.mjs'
import {groundTemperature,terrainLight} from './physics.mjs'
import {earthVisible} from './solar.mjs'
import {freightBatch,pickup} from './supply.mjs'
import {cargoSeconds} from './timing.mjs'

export function polarPanel(w,{D,button,duration}){
 const r=w.rovers[0],{x,y}=ICE_BASIN,route=w.freightRoute||{}
 const line=(a,b)=>'<div class="bookLine"><span>'+a+'</span><b>'+b+'</b></div>'
 const deg=a=>(a*180/Math.PI).toFixed(2)+'°'
 const light=terrainLight(w.sun,x,y,ground(x,y,w),w)
 const via=route.via||{x:-2,y:-100}
 let s='<div class="polar">'+line(D('South polar ridge','月の南極・尾根'),deg(-MOON.lat)+' S　'+deg(-MOON.lon)+' W')+
  line(D('Sun / local horizon','太陽高度 / 地平線'),deg(w.sun.el)+' / '+deg(w.sun.horizon))+
  line(D('Earth / direct link','地球高度 / 直接見通し'),deg(w.sun.earthEl)+'　'+(earthVisible(w)?D('Clear','見通しあり'):D('Blocked','遮蔽')))+
  '<small>'+D('LRO / LOLA · terrain below 20 m is synthetic. Ice content is hypothetical.','LRO / LOLA 標高。20 m 未満の地形は作り物で、含氷率は仮定です。')+'</small>'+
  '<h3>'+D('Permanent shadow · ice','永久影のクレーター・採氷')+'</h3>'+
  line('X '+x+'　Y '+y+' m',Math.round(groundTemperature(w.sun,x,y,w))+' K　'+Math.round(light*100)+'% '+D('light','日照'))+
  line(D('Ice fraction at centre (assumed)','中央の含氷率（仮定）'),(iceGrade(x,y,w.seed)*100).toFixed(2)+'%')+
  line(D('Ice / water at dock','搬入済みの氷 / 水'),w.ice.toFixed(2)+' / '+w.water.toFixed(2)+' kg')+
  '<div class="row">'+button('watchIce',D('View crater','永久影を見る'))+
  button('digIce',D('Drive 01 to crater','01 を氷の地点へ移動'),'hot',!r||!!(w.aiAuto||r.load||r.service||r.goal||r.dig||w.tip))+
  button('industry',D('Electrolysis','水の電解'))+'</div>'+
  line(D('Small crater · simulated, mirror target','小クレーター・生成地形・鏡の照射先'),'X '+NEAR_ICE.x+'　Y '+NEAR_ICE.y+' m')+
  '<div class="row">'+button('watchIce:near',D('View crater','小クレーターを見る'))+
  button('digIce:near',D('Drive 01 to near crater','01 を小クレーターへ移動'),'',!r||!!(w.aiAuto||r.load||r.service||r.goal||r.dig||w.tip))+
  button('winter:map',D('Solar atlas','日照地図'))+'</div>'+
  '<p>'+D('Choose Dig to lower the bucket and drive forward. Return near the hopper and choose Unload. Lights and heating draw power.',
  '「掘る」でバケットを下ろして前進します。ホッパーの近くに戻って砂を降ろせます。影での照明や保温は電力を使います。')+'</p>'+
  '<hr><h3>'+D('Cargo routes','補給貨物の回収経路')+'</h3>'
 const mode=route.mode||(w.fieldControl?'hold':'repeat')
 s+='<div class="row">'+[['repeat',D('Repeat','くり返す')],['once',D('One trip','1 往復する')],['hold',D('Hold','新規出発を停止')]]
  .map(([id,name])=>button('haul:'+id,name,mode===id?'sel':'')).join('')+'</div>'+
  '<p>'+D('Choose one trip or repeat to send an idle mining rover for supply cargo. A trip in progress finishes.',
   '補給便の貨物は「1 往復する」か「くり返す」で空き車両に回収を指示します。進行中の往復は続きます。')+'</p>'+
  '<form id="via" class="spread wrap"><label>X <input name="x" type="number" min="-620" max="620" step=".5" required value="'+via.x+'"></label>'+
  '<label>Y <input name="y" type="number" min="-620" max="-3" step=".5" required value="'+via.y+'"></label>'+
  button('via:set',D('Set via','経由地を指定'),route.via?'sel':'')+
  button('via:clear',D('Direct','直行'),route.via?'':'sel')+'</form>'
 for(const ship of [...w.landers,...(w.order?[w.order]:[])]){
  let trips=0
  const stock={...ship.items}
  while(true){
   const batch=freightBatch(stock)
   if(!batch.mass)break
   trips++
   for(const [k,n] of Object.entries(batch.items))stock[k]-=n
  }
  if(!trips)continue
  s+=line('X '+ship.x+'　Y '+ship.y+' m',trips+D(' loads · ≥ ',' 往復・最短 ')+duration(trips*cargoSeconds(w,pickup(ship))))
 }
 return s+'<p>'+D('Estimates start at the dock and exclude flight, grades, slip, fitting, waits and charging. Grade the road with the blade to reduce sinkage.',
 'ホッパーから直線走行した場合の概算です。飛行・坂・滑り・据付・待ち・充電は別です。「整地」で走路を締め固めると沈下を抑えられます。')+'</p>'+
 '<div class="row">'+button('fission',D('Fission / dose','原子炉・線量'))+button('earth',D('Earth desk','地球との窓口'),'',!w.free)+'</div></div>'
}
