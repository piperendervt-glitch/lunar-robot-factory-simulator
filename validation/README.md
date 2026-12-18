# Rail contact study / 給電接点の検証

The physical track and game run independently. This folder has no USB, serial, camera, network or motor control. It cannot change a save or game score. The sample is entirely synthetic.

卓上での試験結果と、ゲームの都合で決めた値を混ぜないための独立した解析です。実験機やAIが現実の試験を自動実行する機能はありません。実測値は同梱していません。

## Recording a pass

Each row is one complete traversal. Record the actual nonconducting width and the distance between pickup centres in millimetres. Use the same attached load, travel speed, sensor bandwidth, threshold voltage and minimum detectable interruption duration throughout a dataset. Record those conditions and instrument uncertainty in your own experiment log. If the instrument missed a sample or cannot resolve the event, exclude and report that pass separately. A camera showing a lit LED does not rule out a short interruption.

1. 1行につき1往復未満の片道1試行を記録します。試行IDは重複不可です。
2. 新しいCSVを作成し、サンプルと同じ見出しを使用します。実測は source を measured にします。実測と模擬の混在はエラーになります。
3. 測定前に独立した fit（推定用）と test（評価用）へ分けます。例えば別の印刷個体ごとに分割します。推定用は断線あり・なし両方を含む4試行以上、評価用は2試行以上が必要です。
4. gap_mm は実際に通電しない継ぎ目幅、pitch_mm は前後接点の中心間隔、dropout は規定の時間以上、負荷端電圧がしきい値を下回ったら1、下回らなければ0です。速度・負荷・しきい値・時間分解能・再現条件・観測不能試行を別途記録してください。
5. リポジトリ直下で `node validation/compare.mjs validation/sample.csv` を実行します。自分の記録に置き換えるときは別ファイルを指定してください。

A one-parameter classifier predicts dropout when pitch ≤ gap + δ. A grid search from 0 to 20 mm in 0.1 mm increments minimizes misclassification on fit only. It reports the lowest minimizing δ, the range of tied solutions, and the IDs missed on held-out data with and without the correction. The midpoint suggests a clearance to investigate. It is not a confidence bound or a safe design limit. Preserve full raw traces for later analysis. Never use the held-out passes to tune the same report.

これは有効な非通電幅の補正量だけを学習する簡易モデルです。複数の原因を特定できず、接触抵抗・振動・粉塵・摩耗について個別に妥当性を示すものではありません。実測ファイルを公開リポジトリに入れる必要はありません。
