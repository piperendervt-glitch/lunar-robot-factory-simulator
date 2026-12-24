# ローバーの構成と航続距離　依頼37

> `logs/` へのリンク先は開発用パソコンに残した測定記録と画像で、このリポジトリには入っていません。 / Links to `logs/` point to test records kept on the development computer. They are not in this repository.

最初の画面で「打ち上げ」を押すと、**中型、荷台200 kg、幅60 cmのバケット、電池1.2 kWh、側面と後面の計3枚、駆動500 W** で始まる。南極の低い太陽に合わせ、左右と後ろに太陽電池を立てた。着陸直後の同じ姿勢で、側面3枚は約223 W、上向き1枚は約3 W。正面から光が来れば後面は発電しない。

[初便の構成](../logs/rover37/rover-config.png)・[補給便](../logs/rover37/rover-supply.png)・[月の組立機](../logs/rover37/rover-moon.png)・[各機体の外形と撮影手順](rover37-view.md)・[設計値の仮定と出典](../MODEL.md)

## どこで選ぶか

- 地球からは初便の詳細画面と補給の計画で選ぶ。同じ便の全機が同じ構成。別便や月面組立で違う車を加えられる。標準の初便の総質量は4,191 kgで、既定車から遠出用へ換えると68.1 kg、運搬用なら45 kg増す。積めなくなった場合は別の積み荷を減らすか、別便に回せる。
- 月面では組立機の次の製造分を変更し、「運営」で組立を指示する。焼結材と輸入部品、組立機・巻線機・ベルトの電力が必要。製造開始後の仕様は固定する。金属工場でモーターなどから製造する月産機は従来の210 kgの別設計。
- [機体](../logs/rover37/hud/fleet.png)で搭載品、[運転画面](../logs/rover37/hud/instrument.png)で電池と発電、[地図](../logs/rover37/hud/map.png)と[座標指定](../logs/rover37/hud/estimate.png)で往復の見通しを確認できる。表示を開いたまま下のタブで切り替えられる。

| 用途を選ぶボタン | 機体 kg | 荷台 kg | 駆動 W | 電池 kWh | 太陽電池 | 入門の機体価格 Cr | 焼結材＋部品 kg | 3.5 kW組立実測 秒 |
|---|---:|---:|---:|---:|---|---:|---|---:|
| [近場で採掘](../logs/rover37-view/near.png) | 180 | 200 | 500 | 1.2 | 側面0.4 m²×3 | 104.50 | 60＋120 | 15,085.73 |
| [遠出・氷取り](../logs/rover37-view/ice.png) | 248.1 | 200 | 800 | 5.42 | 追尾0.6 m² | 144.04 | 85＋163.1 | 25,228.60 |
| [運搬](../logs/rover37-view/haul.png) | 225 | 300 | 800 | 2.4 | 側面0.4 m²×3 | 130.63 | 85＋140 | 20,457.17 |

遠出用は向きが変わっても光を受けられるマストと大きな電池を優先した。運搬用は刃を外し、腕と荷台を使う。[組立試験](../tests/rover37-config.mjs)では運搬用に300 kgを1回で運ばせた。これら2台は目的別の選定案。次の順位は近場の採掘用に限る。

## 既定構成を選んだ計算

[探索スクリプト](../tests/rover37-search.mjs)を `node tests/rover37-search.mjs` で実行した。[上位12件の記録](../logs/rover37/search-final.log)を保存した。

効率を、**地球の1日に12時間稼働したときの、機体の打ち上げ質量1 kgあたりの理論搬送量** とした。単位は kg/(kg・日)。基地設備の質量、ロケットの推進剤は分母に含めない。片道100 mを平地80 m、勾配20%の下り20 mと仮定し、満載で逆に戻る。入門の定常車輪速度で4区間を積算。前後の荷重で速度が変わる。空車で支えられる力と刃の抵抗で掘削速度を制限し、荷降ろしに4秒を見込む。得点は 43,200 秒 × 荷台容量 ÷ 周期秒数 ÷ 機体質量。加減速、旋回、掘削跡の変化、充電待ち、渋滞を省いた比較用の上限である。

小・中・大の3車体に収まる荷台はそれぞれ2、3、5通り。バケットなし・幅0.4・0.6・0.8 m、定格300・500・800 W、電池0.6・1.2・2.4・5.42 kWhを比較。太陽電池はなし、側面1〜3枚・上向き・追尾の各0.2・0.4・0.6 m²で16通り。通信の中継、カメラ、照明、保温、腕は初便で使える機能を保つためすべて装備した。

1. 7,680通りのうち、採掘でき、分割しない原子炉の1箱187.5 kgを運べ、標準の初便の積み荷を維持して入門の質量・体積・予算に収まるのが400通り。
2. 80 Kで制御器と保温を12時間維持でき、水平な車体の真後ろ・左・右からそれぞれ高度2°の太陽が当たる3姿勢のすべてで、追尾電力を引いても160 W以上残るのが41通り。160 Wは制御60 Wと工具100 Wの合計。12時間と3姿勢は用途を絞る仮定で、全方位や月の夜全体の保証ではない。
3. この41通りを上記効率で並べた。表の上位は全て中型、荷台200 kg、電池1.2 kWh、500 W。

| 順位 | 刃幅 m | 受光面 | 質量 kg | 3姿勢の最小出力 W | 周期 秒 | 効率 |
|---:|---:|---|---:|---:|---:|---:|
| 1 | 0.6 | 側面0.4 m²×3 | 180 | 163.22 | 173.61 | 276.48 |
| 2 | 0.4 | 側面0.4 m²×3 | 176 | 163.22 | 178.53 | 274.98 |
| 3 | 0.6 | 追尾0.6 m² | 181 | 236.98 | 173.62 | 274.94 |
| 4 | 0.8 | 側面0.4 m²×3 | 184 | 163.22 | 171.45 | 273.88 |
| 5 | 0.4 | 追尾0.6 m² | 177 | 236.98 | 178.53 | 273.41 |

60 cmの刃は40 cmに比べ4 kg重くなるが、掘削が約5秒速くなる。80 cmはさらに4 kg増えて短縮は約2秒。追尾機は向きに強いが、この条件では1 kg増しても作業時間が縮まらない。上位の差は小さく、実際の地形で順位が入れ替わり得る。目的を変えるなら、電力の乏しい地点では運んだ kg/消費 Wh、運賃込みの費用では kg/Cr、長時間の永久影では満載帰還時の残量、荷役の混雑時は1便あたりの搬送量も指標になる。

### 同じ41台を動かして確認

`node tests/rover37-search.mjs --course --field` で、条件を満たした41台を1台ずつ走らせた。下表の順位はどちらも単位打ち上げ質量、単位時間あたりの搬送量で比較したもの。時間の短さだけで並べると、重くても速い車が上位に来る。

| 刃幅と定格 | 受光面 | 100 m試験路の順位 | 周期 秒 | 着陸点すぐ近くの順位 | 5往復 秒 |
|---|---|---:|---:|---:|---:|
| 60 cm・500 W 既定 | 側面3枚 | 1 | 186.07 | 12 | 106.87 |
| 40 cm・500 W | 側面3枚 | 2 | 190.97 | 27 | 131.53 |
| 60 cm・500 W | 追尾 | 3 | 186.07 | 14 | 106.87 |
| 80 cm・500 W | 側面3枚 | 4 | 183.67 | 3 | 94.50 |
| 40 cm・500 W | 追尾 | 5 | 190.97 | 29 | 131.53 |
| 80 cm・300 W | 側面3枚 | 16 | 192.47 | 1 | 95.67 |

- [100 m試験路](../logs/rover37/course-search.log)では10 cm格子に上記の平地80 mと坂20 mを作り、30 Hzで発進、採掘、満載での登坂と帰着まで測った。試験路の始点にホッパーはないため、荷降ろしだけ同じ4秒の仮定。上位5台は定速予測と同じ順。既定車の効率は257.97 kg/(kg・日)相当で、加減速と向き直りを含むため定速値より約7%低い。これも1周期からの換算で、日ごとの日照や充電時間を含む継続実績ではない。
- [着陸点の近く](../logs/rover37/field-search.log)では各候補を標準の初便に積み、地形を変えず、すぐ近くの3地点から200 kgを5回掘って運び、ホッパーで荷降ろしした。5回目の完了で計時を止めた。短距離では掘っている時間の比率が上がり、登坂に余分な駆動力を要しない。着陸直後の搬送効率を優先するなら、既定からバケットだけ80 cmに、駆動を300 Wに変更するとよい。両者の質量は180 kgで同じ。坂を含む100 m試験路で1位の車を既定とした。

## 手計算と実走

[手計算](../tests/physics.mjs)と[走行試験](../tests/rover37.mjs)は以下を独立に検査する。

- 同じ着陸地点で初期残量300 Whから60秒の停車。側面3枚は223.03 Wで303.345 Wh、上向きは3.15 Wで300.047 Wh、追尾0.4 m²は163.32 Wで302.330 Wh。追尾には8 Wを使い、余剰の90%を蓄える。永久影では3車とも1時間後も300 Wh。
- 発電なし、カメラ60 Wだけで、0.6、1.2、2.4 kWhから停止まで9.5、19、38時間。放電効率95%。荷待ちで制御と保温を続ける場合は80 Kでさらに27 W。既定機は1,140 Wh ÷ 87 W ≈ 13.10時間。完全休眠時の漏電は省略している。
- 平地と斜面は試験用の地形を10 cm格子で用意し、小・中・大の満載車で5秒間前進。計算した沈み込み16.96、17.34、16.49 mmと実測が一致した。平地の予測速度1.098、1.288、1.479 m/sに対し、5秒後は1.086、1.269、1.444 m/s。限界勾配35.10、37.35、39.35%の各3ポイント手前では0.4 m以上進み、3ポイント超では推力不足で0.1 m未満だった。すべりの限界では小刻みな前後動が起こる。
- 実地形の (2, −6) から (2, −22) mを往復。試験用のおもりを折り返しで満載にし、発電・ヒーター・灯火を使わない。小・中・大の実測は1.849、1.818、1.789 Wh。各走行刻みの車輪推力×周速÷効率と制御器負荷を積算した値に一致した。定常走行予測は1.252、1.261、1.251 Wh。短い経路では発進・減速・向き直りの割合が大きい。

### 構成画面と同じ片道100 mの平地

[平地試験](../tests/rover37-bench.mjs)では、直線の試験路を用意し、片道100 mを空荷で走り、折り返しで試験用のおもりを載せ、同じ道を満載で戻した。実際の停止位置までの走行は各車199.8 m。構成画面の計算条件に合わせ、車輪の実測推力と周速から駆動と制御に使った分を積算し、放電効率で割った。太陽電池で賄えた分も含み、照明と保温は別。[測定値](../logs/rover37/bench.log)には発進と減速も入る。

| 車 | 復路の荷重 kg | 定速予測 Wh | 実走 Wh | 予測からの増加 |
|---|---:|---:|---:|---:|
| 近場 | 200 | 8.974 | 9.433 | 5.1% |
| 遠出 | 200 | 9.596 | 10.241 | 6.7% |
| 運搬 | 300 | 10.504 | 11.170 | 6.3% |

### 同じ仕事を3台で比較

[実走コード](../tests/rover37-trials.mjs)と[記録](../logs/rover37/trials2.log)。各仕事は入門の同一地点に別々に着陸して開始。遠出用を積めるよう全便で標準の積み荷から工場予備品を外した。太陽電池なしは既定機から6 kgのパネルだけを外した174 kg機。基地での満充電待ちは含めず、荷降ろし完了時の残量差を測った。発電は受光総量で、満充電時に捨てた分も含む。

| 仕事 | 車 | 秒 | 走行 m | 発電 Wh | 電池の正味減少 Wh |
|---|---|---:|---:|---:|---:|
| 近傍200 kg×5 | 近場 | 106.87 | 38.87 | 3.74 | 1.81 |
| 同上 | 遠出 | 104.57 | 40.77 | 5.08 | 2.01 |
| 同上 | 太陽電池なし | 106.93 | 38.91 | 0 | 5.58 |
| 永久影から200 kg | 近場 | 722.57 | 625.69 | 9.39 | 28.82 |
| 同上 | 遠出 | 629.90 | 625.82 | 10.33 | 30.45 |
| 同上 | 太陽電池なし | 722.40 | 625.70 | 0 | 37.59 |

近傍は3つの採掘地点を順に1、2、1、2、3と指定し、各回ホッパーへ運んだ。永久影は (168, −244) mで発電0 Wを確認し、前進掘削で氷を約13.51 kg含む土を回収。出発時の経路予測は片道310.4 m、往復の上り10.82 m、日照92%。往復の走行だけで近場20.95、遠出21.78、太陽電池なし29.65 Wh。実走には掘削と荷降ろしも入る。遠出用は約93秒速く戻り、残量は5.390 kWh。消費電力量は近場用より多い。

## 電池が足りない場合

手動では[片道分しかない表示](../logs/rover37/hud/estimate.png)を見た後も送信できる。[残量20%の警告](../logs/rover37/hud/low.png)は車番を明示し、端末にある音声で読み上げを要求する。外部の音声サービスには送らない。

自動退避は「機体」で各車ごとに切れる。初期設定では、お手本や自動運搬の途中で20%になると、空いていて届くドックを優先する。80%未満で新しい行程に入るときも、往復が難しければ早めに退避する。0.6 kWh機を残量25%で (0, −2,100) mに向かわせた試験では、往路は足りるが満載の復路は足りず、「入」はドックに向かい、「切」は指定先に向かった。ドックを使えず現在地での発電が60 Wに届かない場合、半径2、5、10 mの順に8方位を調べる。到達可能で60 Wを超える候補が見つかった最初の円で、最も発電できる地点を選ぶ。候補がなければ今いる場所で待つ。通常は80%から再開し、荷降ろし待ちの車はドックが空けば先に荷を届ける。立ち往生したら[別の機体を派遣](../logs/rover37/hud/recovery.png)し、[現地で充電](../logs/rover37-view/rescue.png)または牽引できる。1.2 kWhの無発電車2台の試験で、受電車が空から0.30 kWh、支援車は走行・接続・損失を含め約0.786 kWhとなり、受電車は再び走れた。

## 版31の再開

版32は既存の機体を既定の車輪、荷台、工具、電池・太陽電池に対応付ける。以前からの月産機の質量と制御器は保持する。既存の残量を引き継ぎ、残量の項目がない旧記録に限り満充電から始める。入門・標準でも遠隔地は車載電力で走り、日照・砂・進路・電池待ちで到着時刻や運べる量が変わる。途中の組立も以後の進捗には充電仕事を含む。旧保存は元の枠に残す。

[移行の照合](../tests/rover37-report.mjs)には依頼36の実際の保存を2件使った。21件達成時に止まった保存は03号車の残量0、積荷8 kgを保持した。53件達成時の旧入門は全5台とも残量の記録がなく、移行後は各1.2 kWh。両方で時刻、残高、支払い、貨物と位置を照合し、移行直後に300刻み進めた世界が、版32で保存・再開して1刻みずつ300回進めた世界と一致した。旧版で既に電池切れを起こした機体に移行時の充電は行わない。

製品版の [Chrome移行検査](../tests/rover37-migration.py)も旧版の2件を使い、それぞれ再開を2回繰り返した。[実際の保存欄](../logs/rover37/migration-final.log)では、旧版の53件達成時の3,686,078文字を保持したまま、版32を約125万文字で保存した。容量が足りない場合だけ数字などの頻出文字を3文字ずつまとめて保存し、読み込み時に元に戻す。地形の精度や履歴は保持する。短縮後も端末の空きが足りない場合は保存できない。

## 入門の53契約と前回との差

**53件すべての入金と、打ち上げた荷物の軌道上での捕集を確認した。** [台帳](../logs/rover37/pass/intro/ledger.json)・[途中の電池と最終結果](../logs/rover37/report.json)・[前回の比較条件](range36.md)。標準の初便で着陸し、場内の在庫・時計・残高を書き換えずに走らせた。下表の経過日数は1日を86,400秒とする。

| 経過日数 | 03号車とドック | 積荷 kg | 残量 kWh | 発電 W |
|---:|---|---:|---:|---:|
| 39.9766 | 01がドックを使用中。03は (−15.00, −21.47) mで検査器を持って待つ | 8 | 1.200 | 138.16 |
| 42.1708 | 残量20%を通知して作業を中断 | 8 | 0.240 | — |
| 47.4275 | 同じ場所で休眠中 | 8 | 0.240 | 0 |
| 60.7042 | 同じ場所で太陽電池から再充電済み | 8 | 1.200 | 157.34 |
| 70.2092 | 21件目の支払い後、まだドック待ち | 8 | 1.200 | 108.36 |
| 70.2126 | 01を移動。03が荷を届けた後 (−4.97, −6.07) mに停車 | 0 | 1.200 | 84.67 |

依頼36の電池あり試走では、この荷降ろし待ちで42.16日目には既に電池が空だった。今回は無発電の間に保った残量と、光が戻ってからの発電でその後の運転ができた。自動退避を切れば今も待ち続けて止まり得る。

| 指標 | 依頼36の入門 | 依頼37の入門 |
|---|---:|---:|
| 分業を終えた日（52件） | 649.08333 | 649.08333 |
| 射出線200 m完成日 | 661.60320 | 661.61188 |
| 射出線700 m完成日 | 857.87813 | 857.93640 |
| 周回の支払日（53件） | 861.00076 | 861.05909 |
| 捕集日 | 861.02070 | 861.07903 |
| 最終残高 Cr | 7,875.92 | 7,875.92 |

分業までの差は有人便などの待ち時間に収まった。その先の6回の延長工事では、補給のたびに運搬車を戻して充電する時間が掛かった。700 m完成で約5,035秒、捕集で**5,040秒（84分）** 遅くなった。射出速度は1,680.12 m/s。前回と同様に制動時の600 m地点の接合部に不安定の警告があり、入門は構造破損を適用しない。現実での射出線の耐力は未確認。

[最初の走行](../logs/rover37/campaign.log)は52件目で、東に停めた01の満充電を待つ検査手順がタイムアウトした。01は砂の付着が多く、充電点から離れていた。検査側で05をドックから (−8, −2.5) mに移し、01をドックへ呼び戻す操作を追加した。[同じ走行の分業直後の保存から再開](../logs/rover37/campaign2.log)して捕集まで進めた。前半の走行後に退避時の経路保存と残量の事前判定を改めたため、最終版で初便から26件目まで[再走](../logs/rover37/recheck.log)した。26件の契約名・支払時刻・金額・残高、上表のうち警告を除く5時点の03の位置・積荷・残量・発電・退避状態が一致した。中断位置の記録と積算値には差がある。26件目時点の金属工場の積算電気入力の差は約0.37 J。[52件目の保存からの再走](../logs/rover37/orbit-final.log)でも、200〜700 mの各延長時点、周回、捕集時点の保存と台帳がバイト単位で一致した。

[標準](../logs/rover37/preflight-standard.log)・[現実](../logs/rover37/preflight-realistic.log)でも既定の機体を使い、遠隔地の炉を設置し、お手本で掘って運び、3件目の月面組立まで進めた。標準は195,119.0秒、260.46 Cr、現実は195,119.1秒、250.46 Cr。どちらもこの時点で2台が各1.2 kWh。別途、3現実度と2種類の積み荷で計6航程の[経済試験](../logs/rover37/economy.log)を実施した。53件すべてを通した現実度は入門のみ。

通し実走の再現には、空の記録先を指定して次を実行する。止めた場所からの再開は同じ記録先で `node tests/through31.mjs intro division` のように保存名を指定する。[照合スクリプト](../tests/rover37-report.mjs)は今回の記録先 `logs/rover37/pass` と `logs/rover37/recheck`、前回の `logs/range36/pass` を読む。

```powershell
$env:PASS31_ALL='1'
$env:PASS31_DIR='logs/rover37/reproduction'
node tests/through31.mjs intro
```

## 実操作と表示

- 製品版を Chrome で開き、[キーとマウスだけの操作](../tests/hands36.py)で既定のまま打ち上げて着陸。1で運転、Eで200 kg採掘、Zで荷降ろし、Homeで基地へ戻り、ふるいに給電した。Q、時間倍率、Space、建設場所のクリックで焼結・搬送・取り付けまで進めた。[終了時](../logs/rover37/hands/13-finished.png)は焼結材70 kg、334 Cr。[操作記録](../logs/rover37/hands-final.log)
- [複数の機体の試験](../tests/rover37.mjs)では、太陽電池なしの小型01で進路を記録し、補給便で追尾マスト付きの大型02を迎えた。保存と再開を挟み、02で同じ進路のお手本を再生し、終点から16 cm以内に着いた。
- [日英の構成操作](../tests/rover37-config.py)と[警告・地図・救出の操作](../tests/hud37.py)を Chrome で確認。[ローカル音声の試験記録](../logs/rover37/hud-final.log)も保存した。横幅390、844、1,280 pxでタブ切替を確認した。電池の警告は機体番号・残量を含む字幕と端末内の音声合成呼び出しまで確認した。ヘッドレス Chrome は日英とも単独の読み上げでも `synthesis-failed` を返し、実際の音声出力は未確認。音声がない環境でも画面の通知が出る。
- [フレーム時間](../logs/rover37/frames.json)は製品版、Chrome 159、1,280×720、高画質で測定。採掘461フレームは中央値33.3 ms、95パーセンタイル50.0 ms、最大66.7 ms。荷降ろし835フレームは順に16.7、16.8、33.5 ms。どちらも80 msを超えるフレームはなかった。この環境での標本値である。

### 検査記録

[物理検査1,025件](../logs/rover37/physics-final.log)・[一括検査](../logs/rover37/suite32.log)・[製品版ビルド](../logs/rover37/prod32.log)・[QAビルド](../logs/rover37/qa32.log)・[Chrome](../logs/rover37/chrome32.log)・[Edge](../logs/rover37/edge-final.log)・[日英の構成](../logs/rover37/controls-final.log)。画面の撮影は [tests/shot.py](../tests/shot.py) を使った。車体別の撮影条件は[外形の記録](rover37-view.md)、機体の警告や地図は `python tests/hud37.py --shots` で確認できる。

## Choosing a rover

Open the [first manifest](../logs/rover37/rover-config-en.png), a resupply plan or the lunar assembly line to change the design. One flight carries one design. The assembly line consumes sinter feed and imported parts and charges the battery before release. The separate metallurgical production line retains its 210 kg design.

The default is a 180 kg medium rover with a 200 kg tray, a 60 cm bucket, a 500 W motor rating, a 1.2 kWh battery and three upright panels of 0.4 m² each. The design study ranked 7,680 combinations by soil delivered per kilogram of rover launched, assuming 12 operating hours per Earth day. The standard factory manifest, a one-piece 187.5 kg crate, 12 hours of cold standby, a bucket and power from three low Sun directions narrowed this to 41 candidates. The cameras, relay, lights, heater and arm were fitted throughout.

On a 100 m course with 20 m of 20% grade, the default also ranked first in the [driving trial](../logs/rover37/course-search.log). A cycle took 186.07 seconds including a 4 second unloading allowance, equivalent to 257.97 kg per kg per day before queues or charging stops. On [five short trips](../logs/rover37/field-search.log) beside the lander it ranked twelfth. A wider 80 cm bucket and 300 W drive delivered the same tonne in 95.67 seconds versus 106.87, at the same launch mass. Use the tracking mast and 5.42 kWh preset for range, or the 300 kg tray without a bucket for transport.

All realism levels now use onboard energy. Panel output depends on orientation, terrain shadows, time and dust. The battery model assumes 200 Wh/kg, 90% charging efficiency and 95% discharge efficiency. Cold operation adds heater demand if equipped. Freezing damage and capacity loss with temperature are omitted. A route forecast assumes a full return load and omits digging, handling, acceleration and turns. Actual drive energy exceeded the steady estimate by 5.1–6.7% on the flat 100 m course, with larger discrepancies on short trips.

The 20% alert names the rover. Local voice requests and captions worked in the browser test. Headless Chrome reported a synthesis error even for a standalone utterance, so audible speech remains unverified. Automatic charging detours can be disabled per rover. A carrier or repeating rover tries a free reachable dock first, then nearby sunlight, then waits. A second rover with an arm can charge a stranded vehicle on site or tow it.

Version 32 assigns the default hardware to version 31 vehicles, preserving any recorded charge, including zero. Only missing charge records start full. The [Intro run](../logs/rover37/report.json) paid all 53 contracts and caught the orbital payload on day 861.079, 84 minutes later than before. Standard and Realistic were checked through the first local rover assembly. The long run resumed from its own 52nd-contract save after correcting the operator's charging instructions. The final low-battery logic was checked again from touchdown through contract 26. Repeating the final extension and launch from the division save produced identical files for every 100 m extension, orbit, capture and the ledger.
