# 月面の案内と管制音声

現行で鳴る録音と、次回の録音候補を分けた。今回、音声ファイル・収録台本は変更していない。案内を閉じたままでも、すべての操作を使える。初めて聞いた説明の印は保存先の `introductions` に置き、工場の動作や会計には使わない。

## 今回の割り当て

|録音 ID|鳴る条件|内容|
|---|---|---|
|opening-01〜06|[初便の発声表](flight35.md)の物理的な出来事を描画した後|打ち上げ、離昇確認、遷移、月への接近、降下、接地|
|opening-06|映像を飛ばして接地後の操作画面に入ったとき、まだ聞いていなければ案内を閉じた後に一度|月からの受信とあいさつ|
|lesson-12|砂が入った状態でふるいを初めて開く、またはそこで電源を入れる|ふるいの所要時間と時計の早送り|
|lesson-14|初めて建設画面を開く|方向は自由で、設置前に材料・電力・傾斜を調べられる|
|event-power-low|受信した電力不足、または供給率が 100 % から低下|電力の不足|
|event-spill|荷台からの累積こぼれの増分が 10 kg 以上|砂が地面に残ったこと|
|event-night|日照の低下を観測|蓄電の確認|
|event-supply|着陸した補給機が増えたことを受信|着陸と荷下ろし|

同種の通知は実時間 60 秒以内に重ねない。60 秒の操作なしで出す案内は文字だけ。移動や工事は始めない。初便の短縮再生では離昇と接地を残す。lesson-01〜11、13、15〜17、lesson-done、event-teach は現在の月面案内で再生しない。場所の指定、順番、古い機械名、往復後の機能追加を含むため。従来の 17 項目は回帰検査の比較用に限る。

## 次の収録案

以下は未収録。録音が届くまではこの ID の音源を要求しない。

|提案 ID|最初に触れた対象・状況|日本語のせりふ案|English subtitle|
|---|---|---|---|
|guide-rover|採掘ローバー|この機体は、運転しても、地面に行き先を指定しても動かせます。|Drive this rover yourself or point to a destination on the ground.|
|guide-delay|遠隔操縦|月まで電波が届くのに、およそ一秒三かかります。破線の印は予測位置です。|Radio commands take about 1.3 seconds to reach the Moon. The dashed marker is a prediction.|
|guide-bucket|バケットの降下|刃が地面を削ると、砂がねじで荷台に送られます。削ったあとは溝になります。|The blade cuts a trench. A screw conveyor carries the soil into the tray.|
|guide-hopper|ホッパー|光っている格子が、砂を受けるホッパーです。荷台の向きはローバーに任せられます。|The glowing grate marks the hopper. The rover can line up the tray for you.|
|guide-sieve|ふるい|ふるいは砂を粒の大きさで分けます。細かい粒を焼き固めると、部材になります。|The sieve sorts soil by grain size. The fine grains can be sintered into parts.|
|guide-kiln|焼結炉|この炉では、砂を高温にして粒どうしをくっつけます。使う電力はここで確認できます。|Heat bonds the grains in this furnace. Its power draw is shown here.|
|guide-builder|結合ロボット|部材を運んで取り付けるロボットです。レールがつながった範囲を移動します。|This robot carries and fastens parts. It travels on connected rails.|
|guide-electric|電力画面|発電が足りなくなると、蓄電池が補います。電気をどの機械に優先して送るかは、ここで選べます。|The battery covers shortages. You can choose which machines get power first.|
|guide-route|お手本の画面|お手本を見せると、制御器が走った道と作業を覚えます。地形が変われば結果も変わります。|The controller learns your route and actions. A changed surface can change the outcome.|
|guide-map|広域地図|日当たりのいい尾根も、光の届かない谷もあります。地図で気になる場所を調べられます。|Explore sunlit ridges and permanently dark valleys on the map.|
|guide-slide|静止摩擦を超えた滑り|車輪を止めても、斜面を滑っています。|The wheels are stopped, but the rover is sliding downhill.|
|guide-spill|こぼれを受信|一部の砂がホッパーの外に落ちました。落ちた場所に砂が残っています。|Some soil missed the hopper and remains where it landed.|
|guide-landing|補給機の着陸を受信|補給便の着陸を確認。積荷はまだ船内にあります。|Supply flight touchdown confirmed. The cargo is still aboard.|


## 依頼41　リュウグウ（未収録）

地球側の女性管制官からの無線。各場面の初回だけを対象とする。送信ボタンを押しただけで、機体が行動を完了したとは伝えない。未収録の ID は再生待ちにも字幕にも入れず、端末の音声も使わない。日本語版と英語版は同じ ID を使う。

|ID|流す場面|日本語|English subtitle|
|---|---|---|---|
|guide-ryugu-route|リュウグウへの行き方を初めて開いた時|こちら地球管制です。図で出発日を動かすと、運べる重さや必要な燃料を比べられます。|Earth Control here. Try different departure dates on the chart to compare payloads and fuel needs.|
|guide-ryugu-launch|リュウグウへ向かう軌道に入った時|リュウグウへの出発を確認しました。飛行中も、月の基地からの報告はここに届きます。|We’ve confirmed departure for Ryugu. We’ll keep receiving reports from the lunar base during the flight.|
|guide-ryugu-arrival|上空への到着を知らせる電波を受信した時|リュウグウの上空から、最初の報告が届きました。地図には、報告をもとに推定した現在の位置も出ています。|We’ve received the first report from above Ryugu. The map also shows our estimate of the spacecraft’s current position.|
|guide-ryugu-touch|地表に触れたことを初めて報告で確認した時|地表に触れたのを確認しました。ここでは、地面を掘る反動だけでも機体が浮きます。|We’ve confirmed contact with the surface. Even the push from digging can lift the spacecraft off the ground here.|
|guide-ryugu-home|帰還便が月に着いた時|月面への着陸を確認しました。密閉容器は、腕のある採掘ローバーで倉庫まで運べます。|We’ve confirmed touchdown on the Moon. A mining rover with a lifting arm can carry the sealed pod to the store.|
|guide-ryugu-loss|機体の喪失が判明した時|こちら地球管制、機体を失いました。最後に分かった状況を遠征の記録で確認できます。|Earth Control here, we’ve lost the spacecraft. You can check its last known status in the flight record.|
