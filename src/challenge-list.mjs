// The problems themselves. Each one names the base it starts from (see
// tools/challenges.mjs for how that base was played), what has to be true at
// the end and how long there is. Nothing here says how to do it: every
// problem was solved in at least two different ways (tests/challenge.mjs).
//
//  days   time allowed at each level of realism, at the normal pace
//  hold   problems that are about lasting: the time to get through instead
//  funds  money at the start, before the player's own multiplier
import {capacity} from './rover.mjs'

export const ready=r=>!r.stalled&&!r.coldBoard&&!(r.damage>=1)&&r.kwh>=.5*capacity(r)-1e-9
const worst=w=>Math.max(0,...w.cells.map(c=>c.damage||0))
const all=days=>({intro:days,standard:days,realistic:days})
const gone=w=>!w.port?.guest

export const challenges=[
 {id:'dig',kind:'learn',start:'factory',icon:'ore',funds:480,days:all(.6),
  name:['First material','はじめての材料づくり'],
  scene:['The workshop stands, but the store is almost empty. One rover is ready, the other is parked and switched off.',
   '工場は建ちましたが、材料置き場はほとんど空です。ローバーは1台が待機中、もう1台は電源を切って駐車しています。'],
  aim:['Get 600 kg of building material into the store.','建設の材料を 600 kg ためてください。'],
  clue:['The sieve turns half of the soil you bring in into material. A full tray takes the least driving.',
   '持ち帰った砂の半分が、ふるいで材料になります。荷台をいっぱいにすると、往復が少なくて済みます。'],
  goals:w=>[{name:['Material in the store','材料の在庫'],now:w.feed,want:600,unit:'kg'}]},
 {id:'rescue',kind:'learn',start:'collector',icon:'settings',funds:300,days:all(.25),
  name:['A rover that ran dry','電池の切れたローバー'],
  scene:['Rover 02 has stopped with an empty battery. Rovers 01 and 03 are fit for work.',
   'ローバー 02 が、電池を使い切って止まっています。ローバー 01 と 03 は動けます。'],
  aim:['Bring rover 02 back to half a battery or more.','ローバー 02 の電池を半分以上まで回復させてください。'],
  clue:['A rover can hand some of its own charge to another. The charger beside the hopper holds one rover at a time.',
   'ローバーは、自分の電気を別のローバーに分けられます。ホッパー横の充電場所に入れるのは1台ずつです。'],
  goals:w=>[{name:['Battery of rover 02','ローバー 02 の電池'],now:w.rovers[1]?100*w.rovers[1].kwh/capacity(w.rovers[1]):0,want:50,unit:'%'}]},
 {id:'fleet',kind:'learn',start:'tie',icon:'drive',funds:260,days:{intro:5,standard:5,realistic:5.5},
  name:['One more pair of wheels','働き手を増やす'],
  scene:['Two rovers cannot keep up with the work. There is some money, and a workshop that can build rovers.',
   'ローバー2台では仕事が追いつきません。いくらかの資金と、ローバーを組み立てられる工場があります。'],
  aim:['Have three rovers fit for work, each with half a battery or more.','働けるローバーを3台にしてください。どれも電池は半分以上必要です。'],
  clue:['A finished rover from Earth is quick to use but dear. Imported parts and lunar material are cheaper.',
   '完成品を地球から運べば手間はかかりませんが高くつきます。部品だけ輸入して月の材料と組み合わせれば安くなります。'],
  goals:w=>[{name:['Rovers fit for work','働けるローバー'],now:w.rovers.filter(ready).length,want:3,unit:''}]},
 {id:'metal',kind:'learn',start:'electrolysis',icon:'lab',funds:300,days:{intro:2.5,standard:2.5,realistic:4},
  name:['Metal from soil','砂から金属をつくる'],
  scene:['The metal workshop is ready. A little iron and aluminium is left over from earlier work.',
   '金属工場は動かせる状態です。前の作業で残った鉄とアルミが少しだけあります。'],
  aim:['Make one metal beam and one 100 m power cable.','金属の梁を1本と、100 m の電線を1本つくってください。'],
  clue:['A beam needs iron, a cable needs aluminium. Look at what is in stock before you melt more soil.',
   '梁には鉄、電線にはアルミを使います。砂を溶かす前に、いまの在庫を見てみましょう。'],
  goals:w=>[{name:['Metal beams','金属の梁'],now:w.metal.stock.beam||0,want:1,unit:''},
   {name:['Power cables','電線'],now:w.metal.stock.cable||0,want:1,unit:''}]},

 {id:'ice',kind:'real',start:'tie',icon:'cell',funds:300,days:{intro:.5,standard:1,realistic:3},
  name:['Ice in the shade','日陰の氷'],
  scene:['Two craters never see the Sun: a small one 26 m from the base, and a large one 300 m away. Their soil holds a little ice, most of it near the middle.',
   '日の当たらないクレーターが2つあります。基地から 26 m の小さいものと、300 m 先の大きいものです。砂に氷が少し混じっていて、中心に近いほど多く含まれます。'],
  aim:['Bring in 20 kg of ice.','氷を 20 kg 持ち帰ってください。'],
  clue:['The same place gives less each time. Cold ground drains the battery, so mind the way back. With radio outages on, orders may not reach the floor of a crater for hours. At a fifth of its battery a rover heads home by itself, if the charging place is free.',
   '同じ場所は、掘るたびに氷が減ります。冷えた場所では電池が早く減るので、帰りの分を残しましょう。「通信障害」が入だと、クレーターの底には地球の指示が届かない時間があります。電池が2割を切ったローバーは、充電場所が空いていれば自分で戻ってきます。'],
  goals:(w,c)=>[{name:['Ice brought in','持ち帰った氷'],now:w.ice+w.water-c.base.ice-c.base.water,want:20,unit:'kg'}]},
 {id:'visitor',kind:'real',start:'guestPad',icon:'feed',funds:400,days:{intro:12,standard:12,realistic:12.5},
  name:['Oxygen for a visitor','探査機に酸素を渡す'],
  scene:['The landing pad is paved and an oxygen plant stands ready, but the tank is empty. Visiting landers need oxygen to fly home.',
   '着陸場は舗装済みで、酸素の装置もありますが、タンクは空です。よそから来る探査機は、帰りの酸素を必要としています。'],
  aim:['Take in a visiting lander, give it 50 kg of oxygen and see it off.','探査機を1機受け入れ、酸素を 50 kg 渡して送り出してください。'],
  clue:['The oxygen plant is not the only machine here that releases oxygen from soil.',
   '砂から酸素を取り出せる機械は、酸素の装置だけではありません。'],
  goals:(w,c)=>{
   const given=(w.port?.sold||0)-c.base.sold
   return [{name:['Oxygen handed over','渡した酸素'],now:given,want:50,unit:'kg'},
    {name:['Visitor sent off','探査機の出発'],now:Number(given>=50-1e-6&&gone(w)),want:1,yes:true}]
  }},
 {id:'plume',kind:'real',start:'mirror',icon:'earth',funds:560,days:{intro:10,standard:10,realistic:10.5},
  name:['Landing beside glass','割れ物のそばに降ろす'],
  scene:['The solar panels are new. A lander throws up fast grit from bare ground, and the grit ruins the panels.',
   '太陽電池はどれも新品です。着陸船が地面に降りると砂を高速で吹き飛ばし、太陽電池を傷めます。'],
  aim:['Bring in 450 kg of cargo from Earth. No panel may lose more than 5 %.','地球から 450 kg の荷物を運び込んでください。太陽電池の傷みは、どれも 5 % までです。'],
  clue:['Distance, the size of the lander, the number of flights and the ground under it all matter. Any cargo counts.',
   '距離・着陸船の大きさ・便の数・降りる場所の地面、どれも効きます。荷物の中身は自由です。'],
  goals:(w,c)=>[{name:['Cargo brought in','運び込んだ荷物'],now:w.accounts.imported-c.base.imported,want:450,unit:'kg'},
   {name:['Worst panel damage','いちばん傷んだ太陽電池'],now:100*worst(w),want:5,most:true,unit:'%'}],
  fails:w=>worst(w)>.05?'damage':''},
 {id:'night',kind:'real',start:'night',icon:'power',funds:400,hold:{calm:4.5,normal:5.5,tight:6},
  name:['Through the lunar night','月の夜を越える'],
  scene:['This base has no reactor. The Sun has set and only the stores are left: batteries, a fuel cell with filled tanks and a hot sand bath.',
   'この基地に原子炉はありません。日が沈み、頼れるのは蓄えだけです。蓄電池、タンクが満ちた燃料電池、熱した砂の蓄熱槽があります。'],
  aim:['Keep the radio and the heaters running for the days shown below.','下に示す日数のあいだ、通信と保温の電気を絶やさないでください。'],
  clue:['The stores do nothing by themselves. The fuel cell also gives off heat, and heating uses half of the power.',
   '蓄えは、使う設定にしないと役に立ちません。燃料電池は熱も出します。電力の半分は保温に使われています。'],
  goals:(w,c)=>[{name:['Time held out','持ちこたえた時間'],now:(w.t-c.from)/86400,want:(c.end-c.from)/86400,unit:'d'},
   {name:['Time without power','停電した時間'],now:(c.marks.dark||0)/3600,want:1,most:true,unit:'h'}],
  watch(w,c,s){
   const load=s.rates?.loads,cut=id=>{const l=load?.find(l=>l.id===id);return !!l&&l.kw>0&&!(l.enabled&&l.fraction>.999)}
   if(cut('base')||cut('heater'))c.marks.dark=(c.marks.dark||0)+w.t-(c.marks.at??c.from)
   c.marks.at=w.t
  },
  fails:(w,c)=>(c.marks.dark||0)>3600?'dark':''},
 {id:'crew',kind:'real',start:'rooms',icon:'home',funds:1900,days:{intro:24,standard:24,realistic:24},
  name:['People on the Moon','月で暮らす'],
  scene:['Five rooms are finished and tested, and nobody has lived in them yet.',
   '5つの部屋が完成し、点検も済みました。まだ誰も住んだことはありません。'],
  aim:['Reach 28 person-days on the Moon with everybody well. Two people for 14 days and four people for 7 days both count as 28.',
   '全員が元気なまま、滞在をのべ 28 人日にしてください。2人で14日でも、4人で7日でも 28 人日です。'],
  clue:['More people reach the total sooner, but use up air, water and room faster.',
   '人数が多いほど早く届きますが、空気・水・場所の余裕は減ります。'],
  goals:(w,c)=>[{name:['Stay so far','これまでの滞在'],now:c.marks.stay||0,want:28,unit:'pd'},
   {name:['People unwell','体調を崩した人'],now:w.crew?.people.filter(p=>p.health!=='well').length||0,want:0,most:true,unit:''}],
  watch(w,c){
   // Only time spent in the rooms counts, not the flight.
   const n=w.crew?.people.filter(p=>p.room&&p.health!=='dead').length||0
   c.marks.stay=(c.marks.stay||0)+(c.marks.n||0)*(w.t-(c.marks.at??c.from))/86400
   c.marks.n=n;c.marks.at=w.t
  },
  fails:w=>w.crew?.people.some(p=>p.health==='dead')?'crew':''},
 {id:'orbit',kind:'real',start:'caught',icon:'go',funds:1500,days:all(.8),
  name:['Freight to lunar orbit','月の軌道へ荷を送る'],
  scene:['A 700 m mass driver points at a ship in lunar orbit. It has fired only once.',
   '700 m のマスドライバーが、月を回る船に向いています。撃ったのは、まだ1回だけです。'],
  aim:['Deliver 30 kg to the ship in orbit.','軌道上の船に 30 kg 届けてください。'],
  clue:['Harder acceleration needs less rail but more current. A heavier load needs more energy in one shot.',
   '加速を強くすると短いレールで足りますが、電流が増えます。荷が重いほど、1発に必要なエネルギーも増えます。'],
  goals:(w,c)=>[{name:['Freight received in orbit','軌道で受け取った荷'],now:(w.driver?.received||0)-c.base.received,want:30,unit:'kg'}]}
]
