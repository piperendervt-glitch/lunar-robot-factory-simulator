// Guide bookmarks only. The coordinates point to the existing terrain.
// Use current observations so new terrain, daylight and mast height matter.
import {atlasPlaces} from './atlas-terrain.mjs'
import {groundObservation} from './atlas-route.mjs'

export function regionPlaces(w,D){
 const about={
  base:D('The hopper is on the south side of the lander.','着陸船の南側に砂を降ろすホッパーがあります。'),
  pad:D('Check the landing area and its approaches.','着陸場と周りの道を見られます。'),
  ice:D('Dig here to collect soil that may contain ice.','この近くで氷を含む砂を掘れます。'),
  sun:D('Annual sunlight at ground level. A solar tower sees a different skyline.','地表の年平均日照率です。発電塔の高さで日照が変わります。'),
  power:D('Check where the reactor is relative to the base.','原子炉と基地の位置関係を調べられます。'),
  extent:D('The surveyed area is 25 km across.','地形を測量した範囲は一辺25 kmです。')
 }
 if(!w.equipment.sieve)about.base=D('The lander is the centre of the factory.','着陸船を中心に工場を広げられます。')
 const places=atlasPlaces(w,D).map(p=>({...p,help:about[p.icon]}))
 const unknown=D('No local readings received.','現地の観測値は届いていません。')
 const add=(x,y,name,describe,radio=false)=>{
  const p={x,y,name,icon:'pin',span:200}
  const obs=groundObservation(w,p,radio)
  p.help=obs.unknown?unknown:describe(obs)
  places.push(p)
 }
 add(-1,650,D('Radio coverage to the north','北の通信の影を調べる'),o=>o.visible?
  D('The base antenna is in sight here.','ここから基地のアンテナを見通せます。'):
  w.realism.radio?D('Terrain blocks the base antenna. Another active rover may relay signals.','地形が基地のアンテナを遮ります。別の稼働中の機体で中継できる場合があります。'):
  D('Terrain blocks the base antenna. Radio outages are off.','地形が基地のアンテナを遮ります。今の設定では通信は切れません。'),true)
 add(0,200,D('Surface temperature to the north','北の地表温度を調べる'),o=>
  D('Surface at selection ','選んだ時の地表温度 ')+Math.round(o.kelvin)+' K · '+D('direct sun ','直射日光 ')+Math.round(o.light*100)+'%')
 add(200,360,D('Northeast slope','北東の斜面を調べる'),o=>
  D('Local slope ','この地点の勾配 ')+(100*o.grade).toFixed(1)+D('%. Routes avoid grades above 20%.','%。自動走行では勾配が20%を超える道を避けます。'))
 return places
}
