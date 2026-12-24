# 依頼38　永久影での待機と救出、便ごとのローバーの選択

> `logs/` へのリンク先は開発用パソコンに残した測定記録と画像で、このリポジトリには入っていません。 / Links to `logs/` point to test records kept on the development computer. They are not in this repository.

既定の 01 を地図で (168, −244) m へ送った。**約 15 時間半後は 55%、0.66 / 1.20 kWh**。同じとき日なたに停めた 02 は 100%。自動退避を切った 01 は到着を確認してから約 34.52 時間で空になった。さらに約 174.78 時間放置すると電池の容量が半減した。

[地図の予測](../logs/rover38/stay.png) ・ [現在地での予測](../logs/rover38/fleet.png) ・ [実操作、全画像と録音の確認](rover38-hands.md) ・ [機体ごとの積み込み](rover38-config.md) ・ [機体の比較](rover38-search.md)

## 試し方

「機体」で 01 の「構成・操作と救出」を開くと、現在地で休眠した場合の目安、発電、機内温度、実際の保温電力、自動退避の設定が分かる。地図で目的地にポインターを置くと、そこまで走ったあとに休める時間を表示する。作業や帰りの分は自分で残す。日なたの「減りません」は、今の日照が続く場合の値。

- [自動退避 入](../logs/hands38/on.txt)では 20% で[字幕が出て](../logs/hands38/on-05-warning.png)、走り始め、[ドックに着いた](../logs/hands38/on-06-docked.png)。既存の探索範囲に届く充電場所がなければ、救出を要する場合がある。
- [自動退避 切](../logs/hands38/off.txt)では同じ知らせの後もその場に残った。[15 時間半後](../logs/hands38/off-04-standby.png)の消費は 0.033 kW、残り約 19 時間。[日なたの 02](../logs/hands38/off-04b-sun.png) は 212 W 発電。01 が空になった後は 02 の腕と電池で[現地充電](../logs/hands38/off-07-charging.png)し、02 を先に移動させ、01 をドックに戻した。
- [放置してから救出](../logs/hands38/cold.txt)した便では、[低温故障](../logs/hands38/cold-06c-damage.png)の後に 02 へ部品交換を指示。02 が在庫から 3 kg を運び、接触して加温・交換した。[交換後](../logs/hands38/cold-06d-refit.png)は 234 K、**0 / 1.2 kWh**。現地充電を別に頼み、[帰還した](../logs/hands38/cold-10-home.png)。
- これらの操作は配布用 HTML でマウスとキーだけを使用。手順の途中で内部指令や保存データを使っていない。録音ファイルの内容と一致する Chrome の再生開始、非ミュート、音量 0.8、4.6 秒での再生終了と字幕を確認した。物理スピーカーでの実音は測定していない。[日英の検査記録](../logs/rover38/hud-check.txt)。音声素材は既存の 53 本を使用。

## 熱と電力

詳しい収支と比較資料は [MODEL.md の依頼38](../MODEL.md) に記載した。比較対象の VIPER は 5,420 Wh ÷ 約 50 h ≈ 108 W。NASA 資料は前回と同じ [IAC 2024](https://ntrs.nasa.gov/api/citations/20240010794/downloads/20240818%20VIPER%20Manuscript%20IAC%202024.pdf) と [LSIC 2024](https://ntrs.nasa.gov/api/citations/20240013903/downloads/LSIC_2024-Tech%20Infusion_Panel-VIPER_Mob-HW.pdf)。約 450 kg の別機種の合計から、受信機だけの電力やこの車両の耐寒性は決められない。

| 項目 | 設定と根拠 |
|---|---|
| 待機（仮定） | 受信機と時計に 8 W。通常 60 W の制御回路のうち残す部分。駆動を切っても電池に接続する。カメラ使用、走行、作業時の制御電力に重ねて加えない。 |
| 断熱面積（仮定） | 中型車体の内部を覆う 1 × 0.6 × 0.25 m の箱から 2 m²。外形倍率の二乗を掛ける。 |
| 熱容量（仮定） | 積み荷を除いた質量 × 既存の比熱 900 J/(kg K)。電池と基板を含む単一温度。出荷・組立完了時と旧版からの再開時に 293 K。 |
| 放射と温調（仮定） | 地表と既存の断熱材を通した放射で熱をやり取りする。設定 293 K。再加温時には 0 K に対する設計損失を上限に、次の 60 秒で戻せる分までを追加。走行・作業中は依頼37の保温のみ。 |
| 耐寒性（仮定） | 233 K 未満で同容量 2 系統の電池の一方を切り離す。容量は半分、残量は新しい上限まで。193 K 未満で制御基板も故障。昇温だけでは直らない。 |
| 整備（仮定） | 故障したセルは既存の 200 Wh/kg、基板は 2 kg。既存の部品交換と同じ 4 動作と取出し 1 動作。作業機の駆動電力を接触加熱に振り向ける。支援車 300〜800 W または結合ロボット 300 W に稼働率を掛け、伝熱 100% と仮定。再故障を避けるため下限に 1 K 足した 234 K で交換。旧部品は現地の廃材になる。 |

保温がないときの加熱は 0 W。電池が空で日射もなければ待機回路も止まる。日なたでは追尾、待機、保温などを差し引いた余剰が電池に入る。ドックでは満充電でも待機と保温の分を基地に請求し、充電中は充電器の負荷も加える。基地から足りない分の待機・保温は車載電源から取る。充電効率 90%、放電効率 95% は従来値。

### 手計算と世界の時計での照合

[式ごとの手計算](../tests/physics.mjs)と[稼働中の世界での検査](../tests/rover38.mjs)を分けた。中型の外向きの放射は、屋外で Q = 3.4022244 × 10⁻⁹ × (T⁴ − S⁴) W。T は内部、S は地表の絶対温度。休眠時の設定温度では保温に max(0, Q) W を使う。電池が出せるのは 1,200 × 0.95 = 1,140 Wh。発電もドックもなければ、休眠時間は 1,140 ÷ (8 + 保温 W) 時間。

| 地表 K | 内部 K | 保温 W | 満充電からの休眠 h |
|---:|---:|---:|---:|
| 78 | 293 | 24.948633 | 34.599311 |
| 200 | 293 | 19.631008 | 41.257996 |
| 293 | 293 | 0 | 142.500000 |
| 293、発電 160 W | 293 | 0 | 減らない |

地表 78 K で、加熱できない 60 秒後の温度は T − Q × 60 / (質量 × 900)。保温装置を積まない車は 2 kg 軽い。233 K と 193 K の例は下限から始め、区間内で下回る。故障の記録は 30 Hz の最初の該当時刻。

| 初めの T (K) | 損失 W | 保温なし 178 kg (K) | 電池が空 180 kg (K) |
|---:|---:|---:|---:|
| 293 | 24.948633 | 292.990656 | 292.990760 |
| 250 | 13.164006 | 249.995070 | 249.995124 |
| 233 | 9.901427 | 232.996292 | 232.996333 |
| 193 | 4.594612 | 192.998279 | 192.998298 |

永久影の地点では実際の地表は 78.059124 K。次の表では各機に 1.2 kWh を積み、初期内部温度 293 K で停車させた。満充電から空になる時刻は 1,140 ÷ (8 + 保温 W) と 1 刻み以内で一致。20% の知らせもその 0.8 倍の時刻に各 1 回出た。右の 2 列は**初めから空**の別の実走で、機内の温度によって毎回変わる放射を積算した結果。

| 車体 | 保温 W | 満充電から空 h | 保温なし 60 秒後 K | 空で 60 秒後 K | 容量半減まで 秒 | 基板故障まで 秒 |
|---|---:|---:|---:|---:|---:|---:|
| 小 | 19.10100 | 42.06486 | 292.991482 | 292.991595 | 691698.60 | 1760168.87 |
| 中 | 24.94825 | 34.59971 | 292.990656 | 292.990760 | 629203.53 | 1601139.13 |
| 大 | 31.57513 | 28.80597 | 292.990344 | 292.990432 | 607624.93 | 1546228.63 |

| 既定機の停車場所 | 初めの発電 W | 初めの保温 W | 15.5 h 後の残量 kWh |
|---|---:|---:|---:|
| (168, −244) m の永久影 | 0 | 24.94825 | 0.662423 |
| (−3, −6) m の日陰、開始時刻 1,500,000 秒 | 0 | 24.94825 | 0.662423 |
| 同じ場所の日なた、開始時刻 0 秒 | 218.89314 | 11.07188 | 1.200000 |

暗い 2 地点は 1.2 − 32.94825 × 15.5 / 950 = 0.662423 kWh。地表温度が同じなら、永久影という分類だけで余分な罰は加わらない。さらに合計 36 時間まで進めると、永久影と日陰は 34.599713 時間で空になり、日なたは発電が消費を上回って 1.2 kWh のままだった。太陽電池なしでドックに停めた満充電の別の機体では、基地負荷 0.032948 kW、1 時間後 1.2 kWh。給電を切ると 60 秒後 1.199422 kWh、つなぎ直すと 0.532948 kW を要求し、満充電で元の負荷に戻った。

## 1 台ずつの設計と用途別の比較

[初便の画像](../logs/rover38/config/ja-JP-first.png)では、小型 145.5 kg と大型 225 kg を一緒に打ち上げた。2 台で 370.5 kg、2.5 m³、入門 215.10 Cr。[01](../logs/rover38/config/ja-JP-rover-1.png)と[02](../logs/rover38/config/ja-JP-rover-2.png)をそれぞれ運転し、各自の装備を確認した。補給も機体別に積み、斜路で保存・再開して両方を走らせた。数量の追加は既定の機体。「＋ 同じ構成」で 1 台複製し、「この便の全機に適用する」で一括指定もできる。詳細は[明細と実操作](rover38-config.md)。

| 選択 | 荷台 kg | 刃幅 cm | 駆動 W | 電池 kWh | 質量 kg | 78 K での休眠 h |
|---|---:|---:|---:|---:|---:|---:|
| 既定、中型 | 200 | 60 | 500 | 1.2 | 180 | 34.60 |
| 近場、中型 | 200 | 80 | 300 | 0.6 | 177 | 17.30 |
| 遠出・氷取り、中型、追尾 0.6 m² | 200 | 40 | 500 | 5.42 | 198.1 | 156.27 |
| 運搬、大型 | 300 | なし | 500 | 0.6 | 210 | 14.40 |

- 7,680 通りから初便の他の積み荷と掘削・運搬条件を満たす 400 通りを抽出。3 方向で発電 160 W 以上、休眠 12 時間以上なら 67 通り。休眠だけで絞ると従来の既定は搬送効率 8 位、先頭は同じ設計の 0.6 kWh 版。起動したまま 12 時間の荷待ちもできる 41 通りでは従来の既定が 1 位のため、汎用の初便にはこちらを残した。この用途の重み付けは仮定。
- 近場は 5 往復 1,000 kg を 95.67 秒。運搬は 36 台で補給貨物を比較。遠出は 216 台すべてで (168, −244) m へ行き、すぐ掘る場合と 20% まで待つ場合の両方で氷を含む砂 200 kg を届けた。正面からの低い日照でも発電でき、20% まで長く待てる車を 1 時間単位で比べ、同順位なら輸送効率で選択。採用機は 20% まで実測 124.97 時間、空までの予測 156.25 時間。待ってから掘った氷は 13.575 kg、帰着時 1.0526 kWh。旧大型機より往復が約 98 秒遅く、20% まで約 21 時間長い。[候補、選び方、全件の実測](rover38-search.md)。


## 保存、画面、検査の条件

- 版 **33** は機内温度、損傷、熱収支の途中経過と便内の個別構成を保存する。旧版の再開時は 293 K と仮定し、以前の停車時間から過去の消費を差し引かない。未着の便も発注時の構成と支払いのまま。版 32 の言語・音量などの設定も読む。
- [移行検査](../tests/rover37-migration.py)で、版 31 の blocked と caught、版 32 の adit0 と caught を Chrome で各 2 回再開した。元の保存文字列を保持し、圧縮を含む最初の正常保存を展開して時計、全機の残量と温度、版 32 の構成・自動退避を照合。停車中の 01 の 1.177619304221378 kWh、空の機体の 0 kWh も引き継いだ。[記録](../logs/rover38/migration-check.txt)。
- 休眠中に 17 秒進めて保存・再開した世界で、次の 4,000 秒を一度に進めた場合と 11、97、1,812、2,080 秒に分けた場合の機体と出来事の一致を検査。ほかに斜路の途中、混載便、区間内の速度変更と既存の再生検査を使用。
- [フレーム測定](../tests/frame35.py)は Chrome、配布版、1280 × 720、高画質、等速。[最終版の測定](../logs/rover38/final/frames.json)では掘削 681 フレームの中央値 16.7 ms、95 パーセンタイル 33.4 ms、最大 50.3 ms。荷降ろし 835 フレームは順に 16.7、16.8、33.5 ms。[同時に別の検査を多く走らせた測定](../logs/rover38/frames.json)では、掘削の中央値 33.3 ms、95 パーセンタイル 50.1 ms、最大 66.7 ms。GPU と同時負荷に依存する。
- マウスとキーだけの実操作検査と、時刻・温度・装備を指定して式を照合する検査は区別した。機体と地図の表示は [撮影手順](../logs/rover38/steps.json) を tests/shot.py に渡して目視でも確認した。

## 残る制約と提案

- 温度は機内一つ。地表の放射以外に筐体への直射吸収、電池の内部抵抗による自己発熱、タイヤから地面への伝導、貨物との熱交換は加えていない。今後は表面の吸収率と機体の向き、日射の投影面積が分かれば直射の熱収支を追加できる。
- 電池化学系、放電率、温度ごとの実容量の根拠がないため、一時的に使える容量が減って温めると戻る効果は保留した。実測曲線が得られれば、不可逆の故障と分けて導入できる。現状の半減・故障温度と焼結品の比熱の転用はいずれも仮定。
- 滞在時間は現在の条件で電池が尽きるまでの目安。特に保温なしでは、電池を使い切る前に故障する場合がある。帰路の確保、救助機の残量、部品の在庫、接近できる地形はプレイヤーが判断する。支援車も途中で止まり得る。
- 初便の着陸演出は従来どおり先頭車の出庫までで、他の車は月面の時計が動く時点で展開済み。補給便では 1 台ごとに降ろす。


## 入門の 53 契約

[通し実走](../tests/through31.mjs)で入門の標準便から始め、同じ世界で 53 件を受領し、軌道捕捉まで進めた。途中の再開はその実走自身の保存を使用した。テスト側から月面に指令が届いた時点の操作を行う。世界に時刻、材料、機体や達成記録を足していない。画面だけの試走は上記の永久影の 3 分岐で別に行った。

[全 53 契約の前回との差・各機の履歴](../logs/rover38/contracts.log)は[比較スクリプト](../tests/rover38-report.mjs)で出力した。再走は[着陸から生命維持設備の到着まで](../logs/rover38/recheck.log)、[採掘車の現地充電](../logs/rover38/service02.log)、[乗員帰還と旧補給計画の行き止まり](../logs/rover38/service-intro.log)、[同じ乗員帰還時点から補給計画を変更して捕捉まで](../logs/rover38/mission.log)の順。[乗員帰還時の保存](../logs/rover38/mission/intro/surfaceAgain.json)と[捕捉時の保存](../logs/rover38/mission/intro/caught.json)を残した。実走中に現地充電の最初の 1 刻みと微小な放電残りの扱いを修正したため、その影響がある区間を再走した。[初回完走](../logs/rover38/ledger38.log)と再走では途中の時刻や砂の在庫に小さな差があるが、捕捉時刻と残高は一致した。

| 経過 | 依頼 37 | 依頼 38 | 差 |
|---|---:|---:|---:|
| 通信分担の契約 日 | 649.083334 | 649.083334 | 0 秒 |
| 最後の契約 日 | 861.059090 | 861.450756 | +33,840 秒 |
| 軌道での捕捉 日 | 861.079031 | 861.470698 | **+9 時間 24 分** |
| 捕捉時の残高 Cr | 7,875.92 | 7,790.51 | −85.41 |

01 がドックを空けて東の (約 4.94, −7.96) m に待機し、外から届く新車 05 が通信試験を担当した。01 の太陽電池はそれまでの採掘と運搬で砂に覆われており、光が戻っても発電はほぼ 0 W。入門でも熱と電池は進み続ける。旧手順のままでは、試験後に 01 にドックへの移動を指示しても基板故障で動けず、交換部品は 1 kg しか残っていなかった。

実走の手順を見直し、乗員帰還後の補給に遠出用の 05 と交換部品 120 kg を積んだ。計 318.1 kg なので中型便を選んだ。発注は 233.0331 Cr。以前の小型便・既定機 1 台との差は 85.4068 Cr で、同じ契約には同じ金額が支払われた。以下はこの運用での各機の経過。

| 機体 | 初めて空になった日 | その後 |
|---|---:|---|
| 01 | 610.60 | 617.88 日に容量半減、629.13 日に基板故障。649.08 日に 160.56 K。05 に交換と現地充電を順に指示。 |
| 02 | 14.10 | 初回の採掘は日照が戻って再開。43.65 日に容量半減。73.55 日に 01 から充電して再び採掘。74.19 日に空、83.68 日に基板故障。以降の必要な採掘を 01 に 1 往復ずつ指示。 |
| 03 | 42.34 | 63.51 日に容量半減。昼夜で充放電を繰り返し、捕捉時は 0 / 0.6 kWh。 |
| 04 | 103.57 | 138.39 日に容量半減。地下工事前に搬送路を空けるため、163.72 日に 01 から充電し北へ移動。 |
| 05 | 668.20 | 01 を救出後に西で待機。暗い間に空になることがあったが、基板・電池に低温故障はなく、捕捉時 5.42 kWh。 |

05 は 5 kg の部品を運び、01 を 234 K まで温めて交換した。部品在庫は 121 → 116 kg、01 はまだ空で、05 の電池は 5.42 → 1.859 kWh。現地充電で 01 が 0.270 kWh、05 は 1.503 kWh。05 を移動し 01 が自走してドックで満充電になったのは 649.476766 日。前回の同じ作業点より約 33,956.5 秒遅れた。以降の荷役・施工と発射時刻の差で約 116.5 秒縮まり、捕捉時の差が 33,840 秒になった。

[標準と現実の試走](rover38-levels.md)はそれぞれ 20 件と 17 件まで。02 の電池切れ後、01 から現地充電し、次に空になった 01 を 02 から充電した。どちらもこの範囲で低温故障はなかった。[6 航程の収支再計測](../logs/rover38/cash.log)は別の既存検査で、ふるいから酸素販売までの残高と時刻を MODEL.md で更新した。

### 検査の再現

[全件検査](../logs/rover38/npm-final.log)、[配布用ビルド](../logs/rover38/build-final.log)、[QA ビルド](../logs/rover38/build-qa-final.log)、[Chrome の通し操作と小画面](../logs/rover38/browser-final.log)はすべて成功。2 つのビルドで既存の管制音声 53 本を読み込んだ。6 航程の収支検査は時間と金額の比較条件を維持している。

作業ルートで PowerShell を使用。入門の実走に指定する保存先は新しい記録用の例。

```powershell
npm.cmd test
node build.mjs
node build.mjs --qa
$env:PW_CHANNEL = 'chrome'
python tests/browser.py
python tests/hands38.py on off cold
python tests/rover38-config.py --shots
python tests/rover37-migration.py
$env:PASS31_ALL = '1'
$env:PASS31_DIR = 'logs/rover38/replay'
node tests/through31.mjs intro
node tests/rover38-report.mjs logs/rover38/replay/intro
```

## English summary

The Intro run completed 53 contracts and caught the orbital payload at day 861.47, 9 hours 24 minutes later than the previous run. After the communications trial, rover 05 brought 5 kg of replacement parts, warmed rover 01 from 160.56 K, replaced the damaged cells and controller, then provided a separate charge for the return to the dock. Standard and Realistic were checked through 20 and 17 contracts respectively.

Each rover on the first flight or a supply flight can have its own design. Increasing the count adds a default rover. Copy a design to add an identical vehicle, or apply it to every rover on the flight. The default retains the 1.2 kWh battery because it can also wait 12 hours with the controller running. If only sleep endurance matters, the lighter 0.6 kWh variant leads the initial comparison. The ice preset uses 5.42 kWh and a tracking panel. It waited 124.97 hours before the 20% alert at (168, −244) m, dug 200 kg of icy soil, and returned with 1.0526 kWh.

An idle rover in permanent shadow uses 8 W for its receiver and clock plus about 24.95 W for heating on the default chassis. From full charge it lasts about 34.6 hours. A real trip left 55% after about 15½ hours parked. The map estimate does not reserve energy for digging or the return. Only a rover with automatic charging trips enabled will leave its parking spot at the warning. The player can dispatch an arm-equipped rover to charge, tow, or repair it.

The 8 W draw, thermal geometry, common internal temperature, failure thresholds and extent of damage are assumptions. A cold pack loses half its usable capacity below 233 K. The controller fails below 193 K. Warming alone does not repair either. You can order the dockside builder or another rover to bring spares and heat the vehicle to 234 K. Replacement adds no charge. Save version 33 retains each rover’s stored energy and settings from version 32 and starts it at 293 K.

