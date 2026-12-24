# 依頼38　標準・現実での確認

> `logs/` へのリンク先は開発用パソコンに残した測定記録と画像で、このリポジトリには入っていません。 / Links to `logs/` point to test records kept on the development computer. They are not in this repository.

[標準の台帳](../logs/rover38/levels/standard/ledger.json) と [現実の台帳](../logs/rover38/levels/realistic/ledger.json) は、それぞれ標準の初便（着陸時 4,191 kg）から始めた一つの世界の記録。計算途中の保存を同じ版で再開した。機体は既定の中型 1.2 kWh で、完成した月産車はその製法の仕様を使う。試験の指示は [通し実走](../tests/through31.mjs) が月面で受信した時点に出す。地球との往復通信や画面操作はこの比較に含めない。

標準は 20 件、現実は 17 件までの部分試走。表は契約の入金時刻とその時点の残高。どちらも遠隔の原子炉を設置し、掘削のお手本を再生した。3 件目の最初の組立までの時刻・残高は [依頼37](rover37.md) と一致した。

| 件数 | 標準 秒 | 標準 Cr | 現実 秒 | 現実 Cr |
|---:|---:|---:|---:|---:|
| 3 | [195,119.0](../logs/rover38/standard-factory.log) | 260.46 | [195,119.1](../logs/rover38/realistic-factory.log) | 250.46 |
| 7 | [572,761.9](../logs/rover38/standard-tie.log) | 281.18 | [572,762.0](../logs/rover38/realistic-tie.log) | 271.18 |
| 13 | [1,798,140.0](../logs/rover38/standard-mirror.log) | 506.89 | [1,801,080.0](../logs/rover38/realistic-mirror.log) | 496.89 |
| 17 | [2,373,756.9](../logs/rover38/standard-motor.log) | 400.61 | [2,376,625.8](../logs/rover38/realistic-motor.log) | 390.61 |
| 19 | [3,280,867.6](../logs/rover38/standard-electrolysis.log) | 680.61 | — | — |
| 20 | [5,333,714.9](../logs/rover38/standard-closure.log) | 625.32 | — | — |

## 貨物を待つ間に 02 が止まり、採掘の間に 01 が止まった

| 出来事 | 標準　経過日 | 現実　経過日 |
|---|---:|---:|
| 01 が初めて 20% に到達 | 3.62294 | 3.62294 |
| 02 が 20% に到達 | 13.85352 | 13.85351 |
| 02 の電池が空になる | 14.14185 | 14.14184 |
| 02 の電池が再び空になる | 20.55606 | 20.55536 |
| 鏡が氷の地点を照らす | 20.81181 | 20.84583 |
| 01 から 02 への現地充電完了 | 20.84263 | 20.87666 |
| 01 が 20% に到達 | 21.45952 | 21.49352 |
| 01 の電池が空になる | 21.74785 | 21.78185 |
| 02 から 01 への現地充電完了 | 21.92306 | 21.95601 |

工場を建て、運搬のためにドックを空けた。7 件目の契約が終わったときは 01 も 02 も満充電。02 は採掘後、走行回路を切って (3.79, −4.07) m 付近で待機した。回路を切っても受信機と保温器は電池を使う。13 件目の鏡の契約を終えたときの 02 は 0 kWh。機内は標準 252.69 K、現実 252.96 K で、この時点まで電池も基板も無傷だった。[標準の保存](../logs/rover38/levels/standard/mirror.json)・[現実の保存](../logs/rover38/levels/realistic/mirror.json)

次の採掘に備えて 01 に現地充電を指示した。02 が標準 0.2920 kWh、現実 0.2913 kWh まで回復したとき、01 の電池はどちらも約 0.7561 kWh。今度は 01 の自動退避を切って (−7, −2.5) m に停め、02 を採掘に使った。駐車中の 01 は電池切れになり、採掘から戻った 02 に現地充電を指示した。終了時に標準の 01 は 0.2605 kWh、02 は 0.8219 kWh。現実の 01 は 0.2600 kWh、02 は 0.8219 kWh。01 はドックへ戻り満充電になった。試験者がこの順に指示している。[標準の指示と結果](../logs/rover38/standard-motor.log)・[現実の指示と結果](../logs/rover38/realistic-motor.log)

02 は再び停車して標準 23.23020 日、現実 23.24967 日に電池切れ。17 件目のとき 01 はどちらも満充電、02 は 0 kWh で標準 264.38 K、現実 264.50 K だった。貨物を運ぶ 01 は (2.8, −6.2) m 付近で何度も立ち往生し、標準 12 回、現実 10 回の再試行を指示した。[現実の最終保存](../logs/rover38/levels/realistic/motor.json)

標準では 18 件目の月産車完成後に全 3 台が満充電まで戻った。次の機材の製造中に 03 は 42.94047 日、02 は 43.03556 日に電池切れ。50.23974 日時点で 03 は 241.71 K、02 は 240.38 K だった。02 は 50.36538 日にも再び空になった。工場を複製できる割合が 90% に達した 61.73281 日の残量は 01 が 1.2、02 が 0.687、03 が 1.2 kWh。3 台とも 293 K、低温故障なし。[標準の最終保存](../logs/rover38/levels/standard/closure.json)

## 再現手順

以下は新しい記録先で標準を再現する例。現実は `$level` を `'realistic'` に替える。

```powershell
$env:PASS31_DIR='logs/rover38/replay-levels'
$env:PASS31_ALL='1'
$level='standard'
$env:PASS31_STOP='factory'
node tests/through31.mjs $level
$env:PASS31_STOP='tie'
node tests/through31.mjs $level factory
$env:PASS31_STOP='mirror'
node tests/through31.mjs $level tie
$env:PASS31_STOP='motor'
node tests/through31.mjs $level mirror
if ($level -eq 'standard') {
    $env:PASS31_STOP='electrolysis'
    node tests/through31.mjs $level motor
    $env:PASS31_STOP='closure'
    node tests/through31.mjs $level electrolysis
}
```

## Standard and Realistic

Partial runs reached 20 paid contracts in Standard and 17 in Realistic. Both reached the first assembled rover at the same time and balance as in request 37. While parked with the drive circuit off, rover 02 ran out of energy on day 14.14. On day 20 the operator sent 01 to supply 02 in the field. After mining, 02 returned the favor when 01 ran out with automatic retreat disabled. No battery or controller reached its cold damage threshold in these two runs.
