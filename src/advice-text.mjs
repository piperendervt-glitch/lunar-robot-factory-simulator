// What Earth Control says when it is called. Every line here is spoken, so a
// line is one breath long and leaves out live numbers and key names. The
// panel adds those as text. `say` is the whole answer. `how` and `why` are
// only spoken after the player asks for more.
export const advice={
 // Something has stopped.
 tip:{
  say:['The base has tipped over. All work has stopped.','基地が傾いて倒れました。作業はすべて止まっています。'],
  how:['Use the menu to return to an earlier save, or start over.','メニューから、前に保存した所へ戻るか、最初からやり直せます。'],
  why:['Too much weight on one side, or ground dug away at the feet, takes the base off balance.','片側に重い物が増えすぎたり、足元の地面が削れたりすると、基地は釣り合いを失います。']},
 crew:{
  say:['There’s a warning about the people living here. Check that first.','住んでいる人に、警告が出ています。先に確認しましょう。'],
  how:['Open People and Safety. It lists the cause and what you can do.','「人と安全」の画面に、原因と、できる対処が並んでいます。']},
 power:{
  say:['The base is short of power. The machines have slowed down.','電力が足りません。機械の動きが遅くなっています。'],
  how:['Turn off a machine you don’t need right now, or lower its priority. More solar film solves it for good.','いま使わない機械の電源を切るか、優先度を下げてください。太陽電池を増やせば、根本から解決します。'],
  why:['When the load exceeds generation, the battery fills the gap. Once it’s empty, the lowest priority stops first.','使う電力が発電を上回ると、蓄電池が補います。それも空になると、優先度の低い機械から止まります。']},
 drain:{
  say:['At this rate, the base battery will soon be empty.','いまの使い方だと、蓄電池がもうすぐ空になります。']},
 roverEmpty:{
  say:['A rover has run out of battery and can’t move.','電池が切れて、動けないローバーがいます。'],
  how:['Select another rover and right-click the stranded one to recover it. In sunlight, its own panels will charge it slowly.','別のローバーを選んで、動けない機体を右クリックすると、助けに行けます。日なたなら、自分の太陽電池でも少しずつ充電します。'],
  why:['Driving and digging both use the battery. It charges from the base whenever the rover stops at the dock.','ローバーは、走っても掘っても電池を使います。充電ドックに停めておけば、基地から充電できます。']},
 roverBroken:{
  say:['A rover has broken down and can’t move.','ローバーが一台、壊れて動けなくなっています。'],
  how:['Open Fleet to see what failed and arrange the repair.','「機体」を開くと、壊れた所が分かり、修理の手配もできます。']},
 roverStuck:{
  say:['A rover has stopped. Its way is blocked.','ローバーが、道をふさがれて止まっています。'],
  how:['Try restarting it once. If it stops again, clear the way or choose another destination.','まず、再始動を試してください。また止まるようなら、ふさいでいる物をどかすか、行き先を変えます。'],
  why:['Deep cuts, steep slopes and parked vehicles can close off every route.','深く掘った跡や、急な斜面、停まっている機体があると、通れる道がなくなります。']},
 roverOff:{
  say:['A rover’s power is switched off.','電源が切れているローバーがいます。']},
 roverLow:{
  say:['A rover’s battery is running low.','ローバーの電池が、残り少なくなっています。'],
  how:['Select the rover, then right-click the charging dock. It will charge while it’s parked.','ローバーを選んで、充電ドックを右クリックしてください。停まっている間に充電します。']},
 jobStuck:{
  say:['A builder has stopped partway through its job.','結合ロボットが、作業の途中で止まっています。'],
  how:['Open Build and recall its carriage. Once the way is clear, you can place the part again.','「建設」を開いて、台車を戻してください。道が空いたら、もう一度設置を指示できます。'],
  why:['Its wheels can’t climb a large step between two frames.','フレームの段差が大きいと、車輪が越えられません。']},
 dockBusy:{
  say:['A rover is waiting for its turn at the hopper.','ホッパーの前で、ローバーが順番を待っています。'],
  how:['Move the rover parked in front a little farther away.','前に停まっているローバーを、少し離れた所へ動かしてください。']},
 link:{
  say:['We’ve lost contact with the Moon for now.','いま、月との通信が途切れています。'],
  how:['Wait until Earth is in view again, or arrange a relay under Links and relay at the Earth desk.','地球が見える時間まで待つか、「地球」の「通信と中継」で、中継を頼めます。'],
  why:['When Earth drops below the horizon, radio can’t reach the base. It carries on with the last orders it received.','地球が地平線に隠れると、電波が届きません。基地は、最後に受け取った指示で動き続けます。']},
 failed:{
  say:['A machine has failed and stopped.','故障して、止まっている機械があります。'],
  how:['Select it to see which part wore out and how to replace it.','その機械を選ぶと、すり減った部品と、交換のしかたが分かります。']},
 refused:{
  say:['Your last order couldn’t be carried out. The reason is on the screen.','さっきの指示は、実行できませんでした。理由を、画面に出します。']},

 // The material loop.
 dig:{
  say:['Next, let’s collect some soil. On the Moon, soil is our raw material.','次は、砂を集めましょう。月では、砂が部品の材料になります。'],
  how:['Select a mining rover and right-click the ground nearby. It will drive there and dig.','採掘ローバーを選んで、近くの地面を右クリックしてください。そこまで走って、砂を掘ります。'],
  why:['Fired at high heat, the fine grains become parts for the base. That’s less to ship from Earth.','細かい砂を焼き固めると、基地の部品になります。その分だけ、地球から運ぶ荷物を減らせます。']},
 digging:{
  say:['The rover is digging. Give it time to fill the tray.','いま、砂を掘っています。荷台がいっぱいになるまで、見守りましょう。']},
 unloading:{
  say:['The rover is bringing its soil back to base.','いま、砂を基地へ運んでいます。']},
 unload:{
  say:['The tray has soil in it. Let’s bring it back to base.','荷台に砂がたまりました。基地に降ろしましょう。'],
  how:['With the rover selected, right-click the glowing hopper. The rover lines itself up.','ローバーを選んだまま、光っているホッパーを右クリックしてください。位置合わせは、ローバーがやります。'],
  why:['Soil falls through the hopper into the sieve below.','降ろした砂は、ホッパーの下にある、ふるいに落ちます。']},
 sieveOn:{
  say:['The soil is in. Now switch on the sieve.','砂は届いています。ふるいの電源を入れましょう。'],
  how:['Click the sieve and choose Turn on.','ふるいをクリックして、「電源を入れる」を押してください。'],
  why:['The sieve picks out the fine grains that can be fired into parts. It uses a lot of power, so it starts switched off.','ふるいは、焼き固められる細かい粒だけを取り出します。電気をよく使うので、最初は切ってあります。']},
 sieveWait:{
  say:['The sieve is running. It takes a while to build up enough material.','ふるいが動いています。材料がたまるまで、少し時間がかかります。'],
  why:['The sieve can only work as fast as its power allows.','ふるいの速さは、使える電力で決まります。']},
 frame:{
  say:['You have enough material to extend the base by one frame.','材料がそろいました。基地を、フレーム一つ分、広げられます。'],
  how:['Open Build, choose a direction, then press Place.','「建設」を開いて、置く向きを選び、「この位置に設置」を押してください。'],
  why:['A frame is the floor that machines stand on. Its rails also let the builders travel farther out.','フレームは、機械を載せる土台です。レールもつながるので、結合ロボットがその先へ進めます。']},
 building:{
  say:['Your part is being made and fitted. Wait for it to finish.','いま、部品を作って取り付けています。終わるまで待ちましょう。'],
  why:['The furnace fires the grains into a part. A builder then carries it out and locks it in place.','焼結炉が粒を焼き固めて、結合ロボットが運んで取り付けます。']},

 // Power.
 film:{
  say:['Unroll the solar film we brought. It starts generating right away.','積んできた太陽電池を、広げましょう。すぐに発電が増えます。'],
  how:['In Build, choose the solar film and place it on a frame with nothing on it.','「建設」で薄膜太陽電池を選んで、何も載っていないフレームに置いてください。'],
  why:['With more power, the sieve and the furnace can keep running.','電気が増えると、ふるいも焼結炉も、止まらずに動かせます。']},
 reactor:{
  say:['The reactor is still aboard the lander. Once it’s set up, you’ll have power at night too.','原子炉が、まだ船の中にあります。設置すれば、夜でも電気を使えます。'],
  how:['On the Fission power page, choose a site and start the installation.','「核分裂電源」の画面で、置く場所を決めて、設置を始めてください。'],
  why:['It gives off strong radiation, so it goes far from the base, at the end of a long cable.','強い放射線を出すので、基地から離して置きます。そのために、長い電線を引きます。']},
 reactorWork:{
  say:['The reactor is being set up. It takes many trips, so this will be a while.','原子炉を設置しています。何度も運ぶので、時間がかかります。']},
 reactorStart:{
  say:['The reactor is ready. All that’s left is to start it.','原子炉の準備ができました。あとは、動かすだけです。'],
  how:['Press Start reactor on the Fission power page.','「核分裂電源」の画面で、「炉を起動」を押してください。']},
 powerOk:{
  say:['You have enough power for now.','電力は、いまのところ足りています。'],
  how:['To add more, order solar film or a battery from Earth. Later, you can make solar cells here.','もっと増やすなら、太陽電池や蓄電池を、地球から取り寄せます。いずれは、月でも作れます。']},

 // More rovers.
 kit:{
  say:['Next, install the machines that build rovers: a conveyor, a coil winder and the robot works.','次は、ローバーを作る設備です。搬送ベルト、コイル巻線機、ロボット組立機の三つを載せましょう。'],
  how:['In Build, choose a machine and place it on an empty frame. Each one needs its own frame.','「建設」で設備を選んで、空いているフレームに置いてください。フレームは、一つの設備に一つ必要です。'],
  why:['With all three in place, you can assemble rovers here on the Moon.','三つがそろうと、月でローバーを組み立てられます。']},
 assemble:{
  say:['The rover workshop is complete. You can build another rover.','ローバーを作る設備がそろいました。もう一台、増やせます。'],
  how:['Open More. Under rover assembly, press Build mining rover.','「運営」を開いて、「ローバーの増車」の中から、「採掘ローバーを増やす」を押してください。'],
  why:['With more rovers, some can dig while others haul.','台数が増えると、掘る係と、運ぶ係を分けられます。']},
 assembling:{
  say:['A new rover is being assembled.','いま、新しいローバーを組み立てています。']},
 roverSpares:{
  say:['You need more replacement parts from Earth to build a rover.','ローバーを作るには、地球から届く交換部品が、まだ足りません。'],
  how:['At the Earth desk, plan a supply flight and load replacement parts.','「地球」で補給便を選んで、交換部品を積んでください。']},

 // Haulage.
 record:{
  say:['Show a rover the job once, and it can repeat it for you.','ローバーに、お手本を一度見せましょう。同じ仕事を、くり返してくれます。'],
  how:['Open the example page and start recording. Then drive one full trip, from digging to unloading.','お手本の画面で記録を始めて、掘って降ろすまでを、一度だけ運転してください。'],
  why:['Soil will keep arriving even when you’re not at the controls.','あなたが運転しなくても、砂が届くようになります。']},
 recording:{
  say:['We’re recording your example. Remember to save it when you’re done.','いま、お手本を記録しています。終わったら、保存を忘れずに。'],
  how:['Raise the bucket and stop. Then you can save the example.','バケットを上げて停まると、「お手本を保存」を押せます。']},
 replay:{
  say:['Your example is saved. Now have the rover repeat it.','お手本は、保存できています。あとは、くり返すだけです。'],
  how:['On the example page, press Repeat for the rover you want.','お手本の画面で、任せたいローバーの「くり返す」を押してください。']},
 replaying:{
  say:['The rover is repeating your example. You can leave it to work.','ローバーが、お手本をくり返しています。このまま任せて大丈夫です。']},

 // Supplies from Earth.
 order:{
  say:['You can order a supply flight from Earth.','地球に、補給便を頼めます。'],
  how:['At the Earth desk, choose the cargo, compare its mass and cost, then order the launch.','「地球」で荷物を選んで、重さと費用を見くらべてから、発注してください。'],
  why:['More mass means a higher price. It pays to make what you can on the Moon.','重いほど、費用も上がります。月で作れる物は、月で作るほうが安くつきます。']},
 flight:{
  say:['The supply flight is on its way. Let’s wait for touchdown.','補給便が、月へ向かっています。到着を待ちましょう。']},
 fetch:{
  say:['The supply flight has landed. Let’s go and get the cargo.','補給便は、もう着陸しています。荷物を取りに行きましょう。'],
  how:['Under Fleet, open Cargo routes and press One trip. A free rover will bring it in.','「機体」の「運搬経路」で、「一往復する」を押してください。空いているローバーが運びます。'],
  why:['The landing exhaust throws up dust, so supply flights land away from the base.','着陸の噴射が砂を飛ばすので、補給便は、基地から離れた所に降ります。']},
 fetching:{
  say:['A rover is bringing in the cargo.','ローバーが、補給便の荷物を運んでいます。']},

 // Places to go.
 explore:{
  say:['You’re free to look around. Pick any place on the map that interests you.','月面は、自由に見て回れます。気になる場所を、地図で選んでみてください。'],
  how:['Click a marker to see what’s there. You can decide afterwards whether to go.','地図の印を押すと、どんな場所か分かります。行くかどうかは、それから決められます。'],
  why:['Around this ridge there are hills that are almost always lit, and valleys no light ever reaches.','この尾根のまわりには、ほとんど日の沈まない丘と、光の届かない谷があります。']},
 ryugu:{
  say:['You can plan an expedition to Ryugu from the Earth desk.','リュウグウへの遠征は、「地球」の画面から計画できます。'],
  how:['Choose a departure date and equipment to see how much fuel you need. The page lists anything that’s missing.','出発の日と機材を選ぶと、必要な燃料が分かります。足りない物も、画面に出ます。']},
 contract:{
  say:['You still have open contracts. Pick one from the list.','まだ終わっていない契約があります。一覧から、選んでみてください。']},
 free:{
  say:['You’ve finished all the big tasks. What comes next is up to you.','大きな仕事は、ひととおり終わりました。次に何をするかは、あなたが決めてください。']}
}

// Later goals. The hint that belongs to each one is written in the guide
// already (console-ui.mjs), so only the first sentence is spoken.
export const goalLines={
 iron:['Next is metal. You can extract iron and aluminium from the coarse grains left by the sieve.','次は、金属です。ふるいに残った粗い粒から、鉄やアルミを取り出せます。'],
 lunarTie:['Now that you have metal, you can make rods that reinforce the base.','金属が取れるようになりました。棒に加工すると、基地の補強に使えます。'],
 glass:['Next is glass. The slag left in the cell can be made into sheets and fibre.','次は、ガラスです。電解炉に残ったかすから、板や繊維を作れます。'],
 lunarKW:['You can make solar cells from lunar material alone. Then even your power is home-made.','月の材料だけで、太陽電池を作れます。発電も、自分たちでまかなえるようになります。'],
 motor:['Next is a motor, wound with aluminium wire you made here.','次は、モーターです。月で作ったアルミの線を巻いて、回してみましょう。'],
 localRover:['You have most of the parts now. You can assemble a rover made on the Moon.','部品がそろってきました。月で作った部品で、採掘ローバーを組み立てられます。'],
 closure:['It’s time to copy the factory itself. Let’s see which machines are still missing.','工場そのものを、もう一つ作る段階です。どの設備が足りないか、確かめましょう。'],
 road:['You can pave a busy route. Rovers won’t sink, and they’ll drive faster.','行き来の多い道は、焼き固めて舗装できます。ローバーが沈まずに、速く走れます。'],
 iceLine:['You can build a route for ice from the valley. Ropeway or rail, it’s your choice.','谷の氷を運ぶ道を、作れます。ロープで渡すか、レールを敷くかは、お任せします。'],
 waterLine:['You can now send water through a pipe. Check the slope and the temperature so it doesn’t freeze.','水を、管で送れます。凍らないように、高低差と温度を確かめましょう。'],
 gridLink:['You can connect a distant solar tower to the base with wire made on the Moon.','離れた発電塔の電気を、月で作った電線で、基地につなげます。'],
 autoTon:['You can leave the hauling entirely to the rovers. Decide who goes where.','砂を運ぶ仕事は、ローバーに任せきりにできます。担当を決めましょう。'],
 hangar:['You can build a hangar that’s big enough for large vehicles.','大きな機体も入る格納庫を、建てられます。'],
 stockpile:['Chips from Earth are easily damaged by radiation. A store covered with soil will protect them.','地球から届くチップは、放射線に弱い荷物です。土をかぶせた倉庫なら、守れます。'],
 airtight:['Let’s prepare rooms for people. First, test whether they hold air.','人が暮らす部屋の準備です。まず、空気が漏れないか試しましょう。'],
 town:['You have several rooms now. Connect them, and people can move around without suits.','部屋が増えてきました。通路でつなぐと、宇宙服なしで行き来できます。'],
 ready:['Before anyone arrives, go through the checklist for air, water and the way out.','人を迎える前に、空気と水、それに逃げ道を、点検表で確かめましょう。'],
 firstCrew:['You’re ready for people. Decide how many will come, and for how long.','人を迎える準備ができました。何人を、何日招くか、決めてください。'],
 safeMonth:['The next goal is one safe month on the Moon. Keep an eye on the air and the radiation.','次の目標は、一か月、無事に暮らしてもらうことです。空気と放射線を、見守りましょう。'],
 sheltered:['Let’s prepare for a solar storm. Choose the shelter and the way there before it comes.','太陽の嵐に備えましょう。避難する部屋と道を、先に決めておきます。'],
 suitService:['Some repairs need someone outside. Check the suit and the way back first.','外に出て直せる物があります。宇宙服の残りと帰り道を、先に確かめましょう。'],
 rotation:['It’s time to plan a relief flight for the people living here.','住んでいる人たちの、交代の便を考える時期です。'],
 cleanPad:['A paved landing pad keeps the exhaust from throwing up so much dust.','着陸場を舗装すると、噴射で飛び散る砂を減らせます。'],
 hydroReuse:['You can refuel a lander with propellant made on the Moon and fly it again.','着陸機に、月で作った燃料を入れて、もう一度飛ばせます。'],
 driverTest:['You can test a mass driver, which launches cargo with electricity. Start with a hundred metres.','電気で荷物を打ち出す、マスドライバーを試せます。まずは、百メートルからです。'],
 ballistic:['Next, launch cargo to a point ten kilometres away. Prepare the receiving site first.','次は、十キロ先まで荷物を飛ばします。先に、受け取る場所を用意しましょう。'],
 proof:['You can pressure-test a metal room. Take a good look at the welds.','金属でできた部屋に、圧力をかけて試せます。溶接した所を、よく見てください。'],
 buried:['Bury a store under soil to protect it from radiation and changes in temperature.','倉庫を土に埋めると、放射線と、温度の変化から守れます。'],
 deepYear:['Now you can find out whether people can live underground for a whole year.','横穴の中で、一年を通して暮らせるか、試す段階です。'],
 division:['Decide who does what when contact is lost, so the work never stops.','通信が切れても仕事が続くように、役割を分けておきましょう。'],
 orbital:['You can accelerate cargo to orbital speed. Compare the length and power that takes.','荷物を、月を回る速さまで加速できます。必要な長さと電力を、くらべてみましょう。']
}

// “What is this?” A machine or a page that already had an introduction keeps
// that recording. These are the ones that never had one.
export const whatLines={
 generator:['This is the lander’s own power source. It’s the base’s first supply of electricity.','着陸船の発電設備です。基地の電気は、まずここから来ます。'],
 battery:['This battery stores spare power and gives it back when generation falls short.','余った電気をためておく、蓄電池です。発電が足りない時に、ここから補います。'],
 lander:['This is the lander that arrived first. It holds the base systems and the supplies we brought.','最初に降りた着陸船です。基地の機器と、地球から運んだ資材が入っています。'],
 dock:['This is the charging dock. A rover parked here draws power from the base.','充電ドックです。ここに停めたローバーは、基地の電気で充電します。'],
 production:['This page shows how material flows, and where it’s held up.','物の流れを見る画面です。どこで止まっているかも、ここで分かります。'],
 fleet:['This lists every vehicle, with its position, battery and current job.','機体の一覧です。居場所と電池、いまの仕事が、まとめて見られます。'],
 earth:['This is your line to Earth. Order supply flights and check contracts here.','地球との窓口です。補給便の手配と、契約の確認ができます。'],
 ops:['Everything else is here, from building more rovers to picking up fallen parts.','そのほかの仕事を、まとめた画面です。ローバーを増やすのも、落ちた部品を拾うのも、ここからです。']
}

export const phrases={
 welcome:['Earth Control here. We have your signal from the surface. From now on, the choices are yours: where to go and what to build. If you’re ever unsure, call us any time.',
  'こちら地球管制。月面からの信号を受け取りました。ここから先は、あなたの自由です。どこへ行って、何を作るかは、あなたが決めてください。迷った時は、いつでも管制室を呼んでください。'],
 call1:['Control here.','はい、管制室です。'],
 call2:['Earth Control. Go ahead.','こちら管制室。どうぞ。'],
 ask:['What would you like to know?','何について、知りたいですか。'],
 fast:['You can shorten the wait by speeding up time at the top of the screen.','待ち時間は、画面の上にある早送りで、短くできます。'],
 clear:['Nothing is stuck. Everything’s going well.','止まっている物は、見当たりません。順調です。'],
 done1:['Confirmed. Keep it up.','確認しました。その調子です。'],
 done2:['That worked nicely.','うまくいきましたね。'],
 done3:['We can see it from here too.','はい、こちらでも確認できました。'],
 later:['Understood. We’ll keep quiet for a while.','分かりました。しばらく、静かにしています。'],
 towardRover:['The machines that build rovers need frames to stand on, and sinter feed.','ローバーを作る設備には、載せるためのフレームと、焼結材が必要です。'],
 towardFilm:['More solar film needs an empty frame to sit on.','太陽電池を広げるには、何も載っていないフレームが必要です。'],
 offerIdle:['Control here. If you’re wondering what to do next, we can help.','管制室です。次に何をするか迷っていたら、お手伝いします。'],
 offerRefused:['Control here. Shall we find out why that isn’t working?','管制室です。うまくいかない理由を、一緒に確かめましょうか。'],
 offerSearch:['Control here. Looking for something? We can point you to it.','管制室です。何かお探しですか。場所を、ご案内します。'],
 offerTrouble:['Control here. Something seems to have stopped. Shall we take a look?','管制室です。止まっている物があるようです。確認しましょうか。']
}

// One flat table for the subtitles, the recording list and the build.
export const calledLines=Object.fromEntries([
 ...Object.entries(advice).flatMap(([id,a])=>['say','how','why'].filter(k=>a[k]).map(k=>['ask-'+id+(k==='say'?'':'-'+k),a[k]])),
 ...Object.entries(goalLines).map(([id,l])=>['ask-goal-'+id,l]),
 ...Object.entries(whatLines).map(([id,l])=>['ask-what-'+id,l]),
 ...Object.entries(phrases).map(([id,l])=>['ask-'+id,l])
])
export const lineId=(id,part='say')=>'ask-'+id+(part==='say'?'':'-'+part)
