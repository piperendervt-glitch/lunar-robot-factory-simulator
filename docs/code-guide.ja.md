# ソースコードの案内

[English](code-guide.md)

ソースを読みたい人、直したい人（と AI）のための地図です。フォルダー、入口、開始ファイル、道具の全体は[このリポジトリの説明](handover/repository.md)に、守る決まりと残っている作業は[引き継ぎ](handover/README.md)にあります。遊び方は[遊び方の手引き](manual.ja.md)、数値の出典と仮定は [MODEL.md](../MODEL.md) にあります。

## まず読む場所

次の 6 か所を順に読むと、全体のつながりが分かります。

1. `src/physics.mjs`：月そのもの。日照、熱、土、車輪、接地、ロケットの計算式。
2. `src/sim.mjs` の `init()`：世界を表すオブジェクト `w`。保存データの中身はすべてここにあります。
3. `src/sim.mjs` の `advanceTicks()`、`interval()`、`integrate()`：時間の進め方。
4. `src/power.mjs` の `rates()`：誰が発電し、誰が求め、誰に届くか。
5. `src/sim.mjs` の `executeCommand()`：プレイヤーが出せる指示の全部。
6. `src/game.mjs` の `loop()` と `play()`：画面が時間の進行を頼み、結果を描く流れ。

## 1 フレームの流れ

```mermaid
flowchart LR
  input["マウス、キー、ボタン<br>game.mjs"] -->|"command()"| world
  loop["loop() と play()<br>game.mjs"] -->|"進める刻みの数"| worker["sim-worker.mjs<br>sim-batch.mjs"]
  worker -->|"advanceTicks()"| world["世界 w<br>sim.mjs"]
  world -->|"日照や力を尋ねる"| physics["physics.mjs<br>terrain.mjs"]
  world -->|"新しい世界"| view["view.mjs と *-ui.mjs"]
  world -->|"地球に届いた報告"| earth["earth.mjs"]
  earth --> view
```

- **シミュレーションは画面を見ません。** `sim.mjs` とその読み込み先は、カメラ、フレームレート、DOM を使いません。だから作業スレッドでも、Node でも、テストでも動きます。
- **描画は何も決めません。** `view.mjs` は世界を読んで描くだけです。
- **プレイヤーが見るのは報告です。** 設定によっては、地球に届いたことしか分かりません。`game.mjs` では `world` が本当の状態、`w` が見せてよい状態です。表示には `w` を使い、変更は必ず `command()` で行います。

## 時間の進め方

時計は 1/30 秒の刻みを数えます。`advanceTicks()` は次のどちらかで進めます。

- **何かが動いている**：1 刻みずつ。車輪、結合ロボット、落下、転倒はここで解きます。
- **何も動いていない**：最長 60 秒の長い区間を一度に。それぞれの仕組みが、自分に次の変化が起きるまでの秒数（電池が空になる、焼結が終わるなど）を `until(秒)` で伝え、いちばん短いものが区間の終わりになります。

そのため多くの仕組みは 2 つの関数の組になっています。例えば `lineInterval()` が開始時の量を控えて `until()` を呼び、`lineStep()` が `dt` 秒後の量を求めます。

1 倍速でも 1 万倍速でも同じ結果にするための決まりは 2 つです。

- 区間の始まりから計算します（`量 = 開始時の量 + 速さ * dt`）。フレームごとに少しずつ足し込みません。
- 電力、熱、作業に影響する変更をしたら `w.span = null` とし、区間を解き直させます。

`tests/clock.mjs` は、同じ運転をさまざまに区切って進め、世界全体が一致するかを調べます。

## 物理モデル

名前に断りがなければ SI 単位です。電力は kW、蓄えた電力量は kWh。座標は X が東、Y が北、Z が上です。

### 日照と地形

`physics.mjs` の `sky()` が太陽と地球の方向を返します。`horizon()` が地形に光線を飛ばし、`discFraction()` が太陽の円盤のうち稜線より上に出ている割合を求めます。`solar.mjs` は基地自身の影を加えます。地面は LOLA の実測値（`lola.mjs`）に、掘った跡、わだち、クレーターを重ねたものです。変化した高さは 10 cm の格子で持ちます（`terrain.mjs`）。高さは必ず `ground(x, y, w)` で調べます。

### 熱

| 対象 | モデル | 場所 |
|---|---|---|
| 基地の地面 | 1 枚の板。吸収した日射 + 地下からの 2 W/m² − 放射 `εσT⁴` を 1.9 × 10⁵ J/m²K で割る | `physics.mjs` の `heat()` |
| 他の場所の地面 | 同じ項がつり合う温度。その場所の傾きと影を使う | `groundTemperature()` |
| 放熱 | 330 K の貨物扉の内面 2 枚から空と地面へ放射。発熱が上回ると、組立ライン、計算ラック、酸素の抽出が遅くなる | `radiator()`、`power.mjs` の `rejection()` |
| フレーム | 断熱材から逃げる熱をヒーターで補う。夜は 1 台あたり約 63 W | `heater()`、`power.mjs` の `thermal()` |
| ローバー | 断熱された 1 つの熱容量。電池は 233 K、基板は 193 K を下回ると故障 | `rover.mjs` の `thermalRate()` |

### 電力

`rates()` が回路ごとに必要な kW を並べ、`allocate()` が優先度 2、1、0 の順に配ります。何かを止める前に、まず電池を使います。足りなくなった優先度の中では、どの回路にも同じ割合で届きます。`w.grid` は「使える電力 ÷ 求められた電力」で、最大 1 です。電力が半分なら作業の速さも半分です。作業量はいつもジュールで数えます。

### 土、車輪、掘削

- `wheel()`：車輪は土が支えられる深さまで沈み（Bekker）、滑ることで前へ押します（Janosi-Hanamoto）。`sim.mjs` の `drive()` が、そこから転がり抵抗と坂の分を引いて動きにします。
- `blade()`：土を切るのに必要な力。車輪が押せる深さまでしか掘れません。
- `collector.mjs` が刃と地面の接触を求め、`terrain.mjs` の `sweepBlade()` がその体積を地面から取り除きます。同じ質量が荷台に入り、入りきらない分はこぼれます。
- 標準と現実では、停車中の腕が 1 回に 5 kg、毎秒およそ 0.05 kg を運びます。入門ではずっと速く掘れます（`realism.mjs`）。

### 土から部品まで

| 工程 | エネルギー | 場所 |
|---|---|---|
| ふるい | 入門 30 kJ/kg、他は 36 kJ/kg。質量の半分が原料になる | `sieveWork()`、`plant()` |
| 焼結 | 1.5 MJ/kg、最大 8 kW | `sim.mjs` の `plant()` |
| ふるい残りから酸素 | 6 MJ/kg | `industry.mjs` |
| 金属、ガラス、セル、機械 | 製品ごとの工程の一覧 | `metallurgy.mjs`、`glassworks.mjs`、`steel.mjs`、`machines.mjs` |

### 構造

`sim.mjs` の `balance()` が、すべての質量をフレームに、すべての足を土のばねに載せ、つり合う傾きを求めます（`physics.mjs` の `settle()`）。重心が支えの外へ出ると `startTip()` で倒れ始めます。標準と現実では `structure.mjs` が曲げ、せん断、継手を調べ、限界を超えた所を `fracture()` が壊し、残りを解き直します。プレイヤーの代わりに基地を支える仕組みはありません。

### 飛行

`physics.mjs` の `mission()` が最初の打ち上げを噴射ごとに計算します。補給便も同じ軌道を使います。クレーターと飛び散る土は `impact.mjs`、砂ぼこりは `deposition.mjs`、マスドライバーは `driver-physics.mjs`、小惑星への往復は `ryugu-orbit.mjs` です。

## フォルダー

| 場所 | 中身 |
|---|---|
| `src/` | ゲーム本体。階層のない 1 つのフォルダー（下で説明） |
| `src/starts/` | タイトル画面で選べる、進んだ状態から始めるための世界 |
| `src/audio/`、`src/tex/`、`src/art/` | 音（MIT ではありません。同梱のライセンスを参照）、表面の写真、挿絵 |
| `src/*-data.mjs` | 固めた測量データ。自動で作るもので、手で直しません |
| `tests/` | `.mjs` は Node で動き、`.py` はブラウザーを操作します |
| `tools/` | データ、質感、音、動画を作ったスクリプト。ビルドには不要です |
| `research/`、`validation/` | 別の研究。1 つのテストが使う測量ファイルを除き、ゲームからは読み込みません |
| `docs/` | 手引きと、依頼番号ごとの開発記録 |
| `play/` | できあがったゲーム（HTML 1 つ） |

## `src` のファイル

名前の終わりで役割が分かります。

| 終わり | 役割 |
|---|---|
| `-physics.mjs` | その分野の計算式 |
| なし（`reactor.mjs` など） | その分野のルールと状態 |
| `-ui.mjs`、`-panel.mjs`、`-desk.mjs` | その窓 |
| `-view.mjs`、`-hardware.mjs` | 描き方と立体の形 |

| 分野 | 主なファイル |
|---|---|
| 中心 | `physics` `terrain` `lola` `sim` `power` `solar` `realism` `timing` |
| 実行と保存 | `sim-worker` `sim-batch` `sim-bridge` `playback` `save` `earth` |
| 課題モード | `challenge` `challenge-list` `challenge-setup` `challenge-ui` `challenge-store` |
| [デバッグ用セーブと試験項目](checks96.md) | `checks` `checks-list` `checks-ui` |
| 地球の試験場 | `earth-env` `earth-yard` `earth-rover` `earth-log` `earth-lab` `earth-view` `earth-ground` `earth-sky` `earth-scenery` `earth-parts` |
| 離れたローバー | `rover-link` `rover-onboard` `rover-remote` `rover-standin` `rover-record` `rover-fit` `rover-desk`、`rover/` のプログラム |
| ローバーと掘削 | `rover` `collector` `traverse` `field-orders` `teaching` `reliability` `maintenance` |
| 建設 | `masonry` `structure` `building-space` `builder-berths` `carriage` `yards` `yard-build` |
| 製造 | `metallurgy` `steel` `glassworks` `machines` `factories` `production-plan` `industry` |
| エネルギー | `energy` `reactor` `winter-plant` `line-grid` `switchboard` |
| 輸送 | `supply` `services` `spaceport` `logistics` と `line-*`、`driver` と `driver-*` |
| 人 | `crew` `habitat` `town` `safety` `eva` `residency`。`architecture` はコードの設計ではなく、月面の建物です |
| [VR の歩行](walk86.md) | `vr-gait` `vr-room` `vr-arms`（姿勢から歩みを求める）、`vr-walk`（WebXR と命令）、`eva-pace`（目標点と速さ、帰路の記録）、`vr-walk-view`（視野の案内）、`vr-options` `vr-options.css`（設定） |
| [宇宙服の体の動き](walk86.md#体の動き) | `vr-buttons`（握りと作業の判定）、`suit-motion`（表示位置の補間）、`suit-gait`（着地と足運び）、`suit-rig`（関節と布の変形）、`resident-view` `helmet`（外観と一人称）、`track-surface`（着地点の靴跡） |
| [約 13 年後の基地の体験版](visit87.md) | `trial`（流れと時計）、`trial-desk`（画面と操作）、`trial-walk` `trial-ground` `trial-movers`（足元と壁）、`trial-path`（案内の道のり）、`trial-doors`、`trial-script` `trial-sound`（声と音）、`trial-date` `future-date`（眺める日）、`room-view` `room-pictures` `room-dome`（建物の中）。`trial-arrival`（連絡艇で着く体験版の流れ、扉、足元）、`arrival-path` `arrival-spec` `arrival-site` `shuttle`（降りる道筋、寸法、外側）、`room-live`（窓から外が見える部屋）。部屋の形と光は `tools/rooms` で作り、`src/rooms` に入ります |
| [体験版の絵と速さ](handover/photoreal.md)（ヘッドセットでの写実） | `visit-picture`（場所ごとの描く大きさと平滑化）、`visit-warm` `visit-geometry` `prepare-view`（入場前に、プログラムと形を用意する）、`visit-sun`（両眼の影の地図の奥行き）、`future-sun-survey` `future-sun-bake` `future-sun-stock` `future-ground-sun` `future-sun-volume`（動かない物の長い影を、前もって焼いた測量図と断面）、`future-apron-light` `future-terminal-light` `future-wall-light`（日なたの地面と壁から、影の中へ届く光）、`future-lock-fixed` `future-lock-light`（減圧室の、動かない物に当たる光）、`future-seat` `future-skin`（乗っている車と乗員の細かい形）、`helmet-opening` `visor-suit` `trial-neck` `trial-suit`（自分のヘルメットの開口、バイザーの表示、上半身、手と体）、`future-scatter` `future-traffic` `future-grain-launch`（車輪が飛ばす土）。連絡艇の外観は `shuttle` と `shuttle-*`（[記録](shuttle99.md)）。記録した見学からの撮影は `play-lines` と、`tools/film.py` `tools/film-*.mjs`（[記録](record88.md)） |
| リュウグウ | `ryugu`（遠征）、`ryugu-world`（表面）、その他の `ryugu-*` |
| 通信と地球からの操作 | `radio` `teleop` `predict` `remote-*` |
| プレイヤーの手助け | `easy` と `easy-*`（おまかせ）、`advice` `control-room` `control-voice` |
| 画面と窓 | `game` `console-ui` `production-ui` `dispatch-ui` `windows` `icons` |
| 描画 | `view` `hardware` `mesh` `surface` `shadows` `photo-*` `ray-*` `planets` `stars` `helmet*` `breath` `suit-*` |
| 別の実験 | `luna` `luna-*`：波の実験室。世界には影響しません |

`npm run build` は `build.mjs` を動かし、コード、2 つの作業スレッド、画像、音、データを 1 つの HTML にまとめます。`sim-worker.mjs` と `ray-worker.mjs` は先にまとめ、文字列として埋め込みます。

## よく出てくる名前

短い名前が多く、同じ文字がファイルによって別の意味になることがあります。

| 名前 | 意味 |
|---|---|
| `w` | 世界。`game.mjs` では、プレイヤーに見せてよい状態 |
| `r` | ローバー。`interval()` の中では `rates()` の結果 |
| `s` | 計算中の区間（`w.span`） |
| `c`、`c.k` | フレームの部品と、その種類 |
| `j` | 結合ロボットの仕事。`j.p` は焼結の進み、`j.phase` は腕の動作 |
| `u` | 画面の状態。カメラ、選択、モード |
| `P` | `physics.mjs` が公開するものすべて |
| `D(en, ja)` | 今の言語の文を選ぶ |
| `w.grid`、`powerShare` | 求めた電力のうち届く割合（0〜1）。セーブデータでは `grid`、関数の中では `powerShare` と呼ぶ |
| `ROVER`、`spec` | `ROVER` は標準のローバー。`spec` は `vehicle(r)` で得る、そのローバー自身の寸法と道具 |
| `r.v`、`r.w`、`r.a` | 速さ、車輪の周速、向き |
| `solar`、`pv` | 地球製のパネル、月で作ったパネル |
| `driver` | たいていはマスドライバー |
| `site`、`raw`、`feed` | 掘る場所、ホッパーの土、炉に入れられるふるい済みの土 |

`controls42` や `tests/yard61.mjs` の数字は、作業を頼まれた順の番号です（依頼42）。

## ビルドとテスト

Node.js 24 を使います。Node.js 22 でもビルドとゲームは動きますが、記録した結果の一部が末尾の桁で食い違います。

```sh
npm ci
npm run build              # play/LunarRobotFactorySimulator.html を作る
node tests/physics.mjs     # 計算式を手計算の値と比べる
node tests/clock.mjs       # 時間の区切り方で結果が変わらないか調べる
npm test                   # 全部。15 分よりかなり長い
```

個別の 2 つはそれぞれ 10 秒ほどです。直した所に近いものを選んで動かします。

| 直した所 | 動かすテスト |
|---|---|
| 計算式 | `physics.mjs` と、その分野の `-physics.mjs` |
| 時間の刻み、電力、在庫 | `clock.mjs` `worker.mjs` |
| 保存、`w` の新しい項目 | `clock.mjs` `worker.mjs` `radio.mjs` |
| ローバーと土 | `terrain19.mjs` `dig35.mjs` `controls42.mjs` |
| 窓と文章 | `production-ui.mjs` `live57.mjs` `easy60.mjs` |

ブラウザーのテストには Python の Playwright が必要です。`node build.mjs --qa` は確認用の `play/qa.html` を作り、多くの `.py` がこれを使います。手元の Chrome を使うには `PW_CHANNEL=chrome` を設定します。

## よくある変更

**数値を変える。** `physics.mjs`、`power.mjs`（`specs`、`ROVER`、`PLANT`）、`realism.mjs`、`economy.mjs` を単位や名前で探します。`MODEL.md` の出典か「仮定」の表示も直します。

**指示を増やす。** `executeCommand()` に `case` を足します。受け付けたら `''`、だめなら短い理由を返します。画面からは `command(w, '名前', [引数])` で送ります。

**世界に項目を増やす。** `init()` で値を入れ、`restorePower()` で古い保存データに初期値を与えます。窓に出すなら `earth.mjs` の `channels` に名前を足します。足さないと、報告だけを見る設定で空になります。世界は JSON で保存し、作業スレッドへ写すので、ただのデータにします。

**電力を使うものを増やす。** `rates()` で `load()` を呼び、返ってきた `fraction` を使います。

**ボタンを増やす。** `名前:値` の形の `data-key` を付けると、`game.mjs` の `carryOut()` に届きます。`carryOut()` は、`driveButtons()`、`townButtons()`、`supplyButtons()` など分野ごとの関数へ順に渡します。合う分野の関数に `else if(cmd==='名前')` の行を足してください。今あるボタンの働きは `cmd==='名前'` で検索すると見つかります。

## 読みやすさが先、速さは要る所だけ

はっきりした名前や小さな関数にしても、できあがったゲームは遅くなりません。気をつけるのは、刻み、フレーム、画素ごとに動く所だけです。

- 刻みごと：`rates()`、`drive()`、`ground()`、`horizon()`、`solar.mjs` の影の判定
- フレームごと：`view.mjs` の `draw()`。`game.mjs` の `readout()` は毎秒 10 回ほど
- 光線や画素ごと：`ray-*kernel.mjs` とシェーダーの文字列

ここではオブジェクトを増やさず、控えた値（キャッシュ）を残します。速さのために変わった書き方をしたら、理由をコメントに書きます。変更前後の測り方は [perf57.md](perf57.md) にあります。

コメントには「なぜそうしたか」、単位、座標の基準を書きます。何をしているかはコードに書いてあります。
