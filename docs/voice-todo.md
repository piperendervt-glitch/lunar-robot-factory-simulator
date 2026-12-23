# 管制官の収録表　依頼42

**追記（依頼59）**　「管制室に聞く」の答え `ask-*` を日本語と英語で 147 本ずつ収録した。台本は [advice-text.mjs](../src/advice-text.mjs)、決まりは [guide59.md](guide59.md)。着陸後の `guide-welcome` は `ask-welcome` に替えた。初めて触った物の説明（`guide-rover` など 15 本）は、設定を「初めての物も説明」にした時と「これは何？」と聞いた時に流れる。下の表は依頼42 の時点の記録。

月面とリュウグウを合わせ、声を出す対象は **41 ID**。日本語41本、英語41本とも収録済み（2026-12-21、同じ声、無線風の加工）。英語の電池の知らせは、日本語と同じく機体番号を一桁ずつ読む（"zero one"、"twenty percent"）。滑りは文字だけで、収録対象から外した。声のある録音は一つの世界で各 ID 一度だけ流れる。

## 音声の置き場所と切り替え

- 日本語は `src/audio/voice/<id>.ogg`、英語は `src/audio/voice/en/<id>.ogg`。どちらも単一ストリームの Ogg Vorbis。例は `src/audio/voice/en/guide-first.ogg`。元の日本語台本と音声は変更していない。新しい台本と英訳は [control-voice.mjs](../src/control-voice.mjs) にある。
- `node build.mjs` と `node build.mjs --qa` が [言語別のファイルと長さ](../tools/voice-length.mjs) を読み、HTML に直接埋め込む。内部キーは日本語が ID、英語が `en/<id>`。長さは最終ページのサンプル数を周波数で割った秒数。未収録、ヘッダーが読めない場合、声の音量が 0 の場合は字幕だけ。音声合成や外部取得はしない。字幕の長さは選んだ言語の録音長、同じ ID の日本語録音長、8 秒の順で決める。初便は従来の各場面用の秒数を予備に持つ。
- 言語の切り替えで現在の声を止め、表示中の字幕は訳し直す。次のせりふから新しい言語で鳴る。言語の切り替え、長い早送り、遠征からの復帰で既読の印は消えない。番号付きの電池通知は機体ごと。10 号機以降は共通の `battery-any` を使い、字幕と記録には個別の番号を出す。
- 初便の最初と最後は、前後の映像を長い方の録音に合わせる。中間 02〜05 は飛行の進行に従う。長すぎると次の場面で切れるので既存の日本語と同程度を目安にする。短縮再生は 02 と 06。
- 保存 37 の `operator` に初回の提示済み `seen`、録音の再生を要求した ID `spoken`、開始前の列 `pending` を置く。再開時は途中まで流れた声を再生し直さない。無音で提示した ID も既読になる。版 36 以前の端末保存は `introductions`、`pendingGuides` と受信済みの低電池履歴を引き継ぐ。旧形式で記録されなかった警報や、旧待ち列の先頭が再生中だったかどうかは判別できず、移行直後に一度流れる場合がある。
- 受信した二度目以降の事象は通知で確認できる。低電池など同種の警報が一度の更新に集中した時は合図音を共有する。滑りについては [停止位置と警告の予測](slide42.md) を参照。

## 新規の収録原稿　日本語と英語

|ID|きっかけ|日本語 秒|日本語の原稿|English recording script|
|---|---|---:|---|---|
|`guide-first`|着陸後、刃付きローバーとふるいがある時|10.8|迷ったら、まず採掘ローバーを選んで、地面を右クリックして砂を掘ってみましょう。ホッパーを右クリックして砂を降ろすと、ふるいにかけられます。|Unsure where to start? Select a mining rover and right-click the ground to dig. Right-click the hopper to unload the soil for the sieve.|
|`guide-first-power`|着陸後、刃付きローバーかふるいがない時|10.9|迷ったら、まず「基地の電力」を開いて、最初の便の電気で何が動かせるか見てみましょう。機械の役割は案内でも確認できます。|Unsure where to start? Open Base power to check what your lander can run. The field guide shows where each machine fits in.|
|`guide-ryugu-route`|行き方の画面を開く|7.5|こちら地球管制です。図で出発日を動かすと、運べる重さや必要な燃料を比べられます。|Earth Control here. Try different departure dates on the chart to compare payloads and fuel needs.|
|`guide-ryugu-launch`|往路に入った報告|6.8|リュウグウへの出発を確認しました。飛行中も、月の基地からの報告はここに届きます。|We’ve confirmed departure for Ryugu. We’ll keep receiving reports from the lunar base during the flight.|
|`guide-ryugu-arrival`|上空保持の報告|8.4|リュウグウの上空から、最初の報告が届きました。地図には、報告をもとに推定した現在の位置も出ています。|We’ve received the first report from above Ryugu. The map also shows our estimate of the spacecraft’s current position.|
|`guide-ryugu-touch`|接地などの報告|6.6|地表に触れたのを確認しました。ここでは、地面を掘る反動だけでも機体が浮きます。|We’ve confirmed contact with the surface. Even the push from digging can lift the spacecraft off the ground here.|
|`guide-ryugu-home`|月面着陸の報告|7.2|月面への着陸を確認しました。密閉容器は、腕のある採掘ローバーで倉庫まで運べます。|We’ve confirmed touchdown on the Moon. A mining rover with a lifting arm can carry the sealed pod to the store.|
|`guide-ryugu-loss`|喪失の報告|7.5|こちら地球管制、機体を失いました。最後に分かった状況を遠征の記録で確認できます。|Earth Control here, we’ve lost the spacecraft. You can check its last known status in the flight record.|

## 既存の収録と英語の原稿

**録り直しの確認箇所**　`guide-rover` の日本語録音は行き先の指定方法を明言していない。字幕の末尾に「〔地面を左クリック → ここへ移動〕」を補っている。新しく録るなら「自分で運転することも、地面を左クリックして『ここへ移動』を選ぶこともできます。」が対応する。ほかの使用中の声に、右クリックで移動を指示する録音はない。旧手順の個別録音は下の未使用一覧に残した。

|ID|きっかけ|日本語 秒|日本語の原稿|English recording script|
|---|---|---:|---|---|
|`opening-01`|発射台|6.8|こちら地球管制。これより、月面ロボット工場計画、最初の便を打ち上げます。|Earth Control here. We’re about to launch the first flight of the Lunar Robot Factory project.|
|`opening-02`|離昇|2.96|上昇を確認。すべて正常です。|Liftoff confirmed. All systems nominal.|
|`opening-03`|月へ向かう噴射|7.1|月へ向かう軌道に入りました。ここから三十八万キロ。到着までおよそ三日です。|We’re on course for the Moon. Another 380,000 kilometres to go. We’ll arrive in about three days.|
|`opening-04`|月への接近|11.6|目的地は月の南極。ほとんど日が沈まない尾根の上です。近くの谷の底には、何十億年も日の当たらない場所があり、氷が眠っています。|We’re headed for a ridge near the Moon’s south pole where the Sun almost never sets. Down in the nearby valleys, ice lies in places that haven’t seen sunlight for billions of years.|
|`opening-05`|降下|8.5|降下を始めます。ここから先は、あなたの指示でロボットが動きます。私は地球から、ずっと見ています。|Beginning our descent. From here on, the robots will follow your orders. I’ll be watching from Earth all the way.|
|`opening-06`|接地。映像を飛ばした時も未提示なら再生|5.6|接地を確認。月面から信号が届きました。ようこそ、月へ。|Touchdown confirmed. We’re receiving a signal from the surface. Welcome to the Moon.|
|`lesson-12`|原土がある時に電源の切れていたふるいを操作|10.7|ふるい分けには時間がかかります。この世界の時間は、現実と同じ速さで流れます。待つときは、画面の上で時間を早送りできます。|Sieving takes time. The clock here runs at the same speed as on Earth. While you wait, you can fast-forward at the top of the screen.|
|`lesson-14`|建設画面を開く|9.5|どこに、どの向きで伸ばすかは、あなたが決めます。置く前に、必要な材料と、電力と、地面の傾きが出ます。|You decide where to extend the base and in which direction. Before you place a part, you’ll see the materials and power it needs and the slope of the ground.|
|`event-power-low`|基地の電力不足|7.2|管制です。基地の電力が足りなくなっています。電力の窓で、何を止めるか決めてください。|Control here. The base is short of power. Open Base power and decide what to switch off.|
|`event-night`|受信した日照低下|5.6|管制です。まもなく日が陰ります。電気のたくわえを確かめてください。|Control here. We’ll be in shadow soon. Check your power reserves.|
|`guide-rover`|ローバー選択|4.8|この機体は、運転しても、地面に行き先を指定しても動かせます。|Drive this rover yourself or left-click the ground and choose Move here.|
|`guide-delay`|遅延のある運転指示|7.7|月まで電波が届くのに、およそ 1.3 秒かかります。破線の印は、予測した位置です。|Radio commands take about 1.3 seconds to reach the Moon. The dashed marker is a prediction.|
|`guide-bucket`|実際に地面を削り始める|7.6|刃が地面を削ると、砂がねじで荷台に送られます。削ったあとは、溝になって残ります。|The blade cuts the ground and a screw carries the soil into the tray. The cut stays as a trench.|
|`guide-hopper`|ホッパーを選択|6.4|光っている格子が、砂を受けるホッパーです。荷台の向きは、ローバーに任せられます。|The glowing grate is the hopper that receives soil. The rover can line up the tray for you.|
|`guide-sieve`|ふるいを選択|6.8|ふるいは、砂を粒の大きさで分けます。細かい粒を焼き固めると、部材になります。|The sieve sorts soil by grain size. The fine grains can be sintered into parts.|
|`guide-kiln`|焼結炉を選択|7.6|この炉では、砂を高い温度にして、粒どうしをくっつけます。使う電力は、ここで確認できます。|Heat bonds the grains in this furnace. Its power draw is shown here.|
|`guide-builder`|結合ロボットを選択|5.6|部材を運んで取り付けるロボットです。レールがつながった範囲を移動します。|This robot carries and fastens parts. It travels on connected rails.|
|`guide-electric`|電力を開く|7.7|発電が足りなくなると、蓄電池が補います。電気をどの機械に優先して送るかは、ここで選べます。|The battery covers shortages. You can choose which machines get power first.|
|`guide-route`|お手本を開く|8|お手本を見せると、制御器が、走った道と作業を覚えます。地形が変われば、結果も変わります。|Show the controller once and it learns your route and actions. A changed surface can change the outcome.|
|`guide-map`|広い地図を開く|7|日当たりのいい尾根も、光の届かない谷もあります。地図で、気になる場所を調べられます。|There are sunlit ridges and valleys no light reaches. Use the map to look into any place that interests you.|
|`guide-spill`|荷台からこぼれた時|5.9|一部の砂が、ホッパーの外に落ちました。落ちた場所に、砂が残っています。|Some soil missed the hopper and remains where it landed.|
|`guide-landing`|補給便の着陸を受信|4.8|補給便の着陸を確認。積み荷は、まだ船内にあります。|Supply flight touchdown confirmed. The cargo is still aboard.|
|`guide-welcome`|初便後の案内|16.7|こちら地球管制。月面から信号が届いています。ここから先は、あなたの自由です。どこへ行って、何を作るかは、あなたが決めてください。分からないことがあれば、気になる物を選ぶか、案内を開いてください。|Earth Control here. We have your signal from the surface. From here on, the choices are yours: where to go and what to build. If something is unclear, select the thing you are curious about or open the guide.|
|`battery-01`|電池 20 % ・ 01号機|4.6|採掘ローバー 01 の電池が残り 20% です。|Mining rover 01 has 20% battery remaining.|
|`battery-02`|電池 20 % ・ 02号機|4.6|採掘ローバー 02 の電池が残り 20% です。|Mining rover 02 has 20% battery remaining.|
|`battery-03`|電池 20 % ・ 03号機|4.6|採掘ローバー 03 の電池が残り 20% です。|Mining rover 03 has 20% battery remaining.|
|`battery-04`|電池 20 % ・ 04号機|4.6|採掘ローバー 04 の電池が残り 20% です。|Mining rover 04 has 20% battery remaining.|
|`battery-05`|電池 20 % ・ 05号機|4.5|採掘ローバー 05 の電池が残り 20% です。|Mining rover 05 has 20% battery remaining.|
|`battery-06`|電池 20 % ・ 06号機|4.6|採掘ローバー 06 の電池が残り 20% です。|Mining rover 06 has 20% battery remaining.|
|`battery-07`|電池 20 % ・ 07号機|4.6|採掘ローバー 07 の電池が残り 20% です。|Mining rover 07 has 20% battery remaining.|
|`battery-08`|電池 20 % ・ 08号機|4.7|採掘ローバー 08 の電池が残り 20% です。|Mining rover 08 has 20% battery remaining.|
|`battery-09`|電池 20 % ・ 09号機|4.7|採掘ローバー 09 の電池が残り 20% です。|Mining rover 09 has 20% battery remaining.|
|`battery-any`|電池 20 % ・ 10号機以降で共通|3.6|採掘ローバーの電池が残り 20% です。|A mining rover has 20% battery remaining.|

## 現行のプレイでは声を出さない ID

元の録音はすべてそのまま保管している。配布 HTML には次の20本を埋め込まない。

|ID|秒|扱い|
|---|---:|---|
|`lesson-01`|9|順番の決まった旧手ほどき|
|`lesson-02`|8.2|順番の決まった旧手ほどき|
|`lesson-03`|6.7|順番の決まった旧手ほどき|
|`lesson-04`|9.3|順番の決まった旧手ほどき|
|`lesson-05`|6.6|順番の決まった旧手ほどき|
|`lesson-06`|12.7|順番の決まった旧手ほどき|
|`lesson-07`|6.8|順番の決まった旧手ほどき|
|`lesson-08`|7.4|順番の決まった旧手ほどき|
|`lesson-09`|8.8|順番の決まった旧手ほどき|
|`lesson-10`|8.8|順番の決まった旧手ほどき|
|`lesson-11`|13.2|順番の決まった旧手ほどき|
|`lesson-13`|5.1|順番の決まった旧手ほどき|
|`lesson-15`|10.2|順番の決まった旧手ほどき|
|`lesson-16`|12.4|順番の決まった旧手ほどき|
|`lesson-17`|7.2|順番の決まった旧手ほどき|
|`lesson-done`|14.4|順番の決まった旧手ほどき|
|`event-spill`|7.6|guide-spill で報告|
|`event-supply`|4.8|guide-landing で報告|
|`event-teach`|10|往復後の機能解放は廃止|
|`guide-slide`|2.96|通常通知または理由つき警告のみ|

`departure` と `contact` は [旧ミキサー](../src/sound.mjs) の音種名。現行の管制官のせりふでは呼び出さない。

## 容量と検査

日本語の53本すべてを含めた場合の音声辞書は 4,110,604 バイト。現行で流す日本語33本は計217.26秒、辞書の実測値は2,319,641バイト。現在の[配布 HTML](../play/LunarRobotFactorySimulator.html) は29,125,976バイト。英語音声による増加はまだなく、使わなくなった録音を埋め込まないことで音声部分が約1.79 MB 小さくなる。

英語を同程度の圧縮率と長さで収録すると**仮定**する。未収録の8本を各8秒と見積もり、(217.26 + 64) 秒 × 2,319,641 ÷ 217.26 で、英語41本の追加は約 **3.00 MB**。日本語の残り8本も追加すれば約0.68 MB増える。いずれも Base64 を含む十進 MB。実際の長さと圧縮率で変わる。 **実績**　収録後の英語41本は合計 1.93 MB（235 秒）、日本語の追加8本は 0.52 MB（元ファイルの大きさ）。配布 HTML は 32,397,587 バイト。

[検査](../tests/voice42.mjs) はメモリ上に読み込んだ既存の Ogg バイト列で、英語のパスに録音がある場合とない場合を区別する。Chrome でも [着陸中の言語変更とその後の字幕・再生履歴](../tests/voice42.py)、[連続操作中の最後までの再生と保存・再開](../tests/voice36.py) を確認する。英語の発音や音量の確認には実際の収録が必要。
