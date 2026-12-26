# 月面の素材と石 / Surface scans and lunar samples

## 素材写真

[ambientCG](https://ambientcg.com/) が [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) で提供する素材を使用した。表のリンク先はそれぞれの作者ページ。寸法は見た目から決めた本作の仮定で、計測された試料寸法ではない。番号は部品の `finish.x` の下位 5 ビット。印刷した絵の有無と、使い込みの程度は別に持つ。

| 出典 | 幅 × 高さ（m） | 番号と用途 |
|---|---|---|
| [Foil002](https://ambientcg.com/view?id=Foil002) | 0.4 × 0.4 | 4 金、5 銀の断熱箔 |
| [PaintedMetal001](https://ambientcg.com/view?id=PaintedMetal001) | 0.35 × 0.35 | 6、11、17、21 塗装の傷と粗さ。顔料は機材の色を使う |
| [Metal038](https://ambientcg.com/view?id=Metal038) | 0.5 × 0.5 | 3、16、22 めっき板、座席下の箱 |
| [Metal009](https://ambientcg.com/view?id=Metal009) | 0.3 × 0.3 | 1、12、15、18、23 研磨した板、管、車輪の蓋と踏み板の歯 |
| [Metal062C](https://ambientcg.com/view?id=Metal062C) | 0.6 × 0.6 | 2、14、20 鋼と車輪の荒れ。法線と粗さのみ |
| [Fabric048](https://ambientcg.com/view?id=Fabric048) | 0.48 × 0.48 | 10 袋や背もたれの縫い目 |
| [Fabric019](https://ambientcg.com/view?id=Fabric019) | 0.06 × 0.06 | 19 帯の織り目 |
| [Plastic018B](https://ambientcg.com/view?id=Plastic018B) | 0.5 × 0.5 | 7、13 樹脂の表面 |
| [Concrete034](https://ambientcg.com/view?id=Concrete034) | 1.6 × 0.8 | 24 焼結タイル、積層した壁 |
| [Scratches005](https://ambientcg.com/view?id=Scratches005) | 0.4 × 0.4 | 8、9、18 透明板や磨いた板の擦れ |
| [Smear001](https://ambientcg.com/view?id=Smear001) | 0.25 × 0.25 | 箔や透明板を拭いた跡 |
| [SurfaceImperfections015](https://ambientcg.com/view?id=SurfaceImperfections015) | 0.5 × 0.5 | 砂のむら、車輪から飛んだ筋 |

各組の A は接平面の法線 XY と粗さ、B は明暗の倍率、金属率または摩耗・汚れの分布、高さを記録する。RGB の各成分を独立に JPEG 圧縮した。法線の拡大比較では箔の細い反射が残り、復号による角度誤差の平均は 0.86°。1 枚 35 cm の塗装は 1 画素が約 0.34 mm。距離 3.4 m、縦 30°、高さ 1080 画素では 1 画素が約 1.69 mm に相当するので、縮小した階層を補間する。

## 月の石

[NASA Astromaterials 3D](https://ares.jsc.nasa.gov/astromaterials3d/) の Apollo 16 試料 60019-4、60025-241、60639-0、65035-0、67016-2 の形状と写真を使用した。公開データはパブリックドメイン。形状の簡略化、写真に残る照明の補正、色と配置の選択は本作で行った。NASA による推奨や監修を意味しない。

[Credit requested by NASA](https://ares.jsc.nasa.gov/astromaterials3d/faqs.htm)

Apollo Lunar Sample Credit: NASA/These 3D reconstructed image data were produced at the Lunar Sample Laboratory Facility for Astromaterials 3D in NASA’s Acquisition & Curation Office and were funded by NASA Planetary Data Archiving, Restoration, and Tools Program, Proposal No.: 15-PDART15_2-0041.

各試料は 12,000、2,000、300 三角形の 3 段で、位置の索引を共有する閉じた表面にした。元の切り口や試料加工の溝を下へ回し、高さの 24〜32 % を土に埋めた。鉱物の明暗は残したが、方向ごとの照明の差は写真から推定して除いた。表面の反射率や大岩の寸法は描画用の仮定である。

## 作り直し

元の素材と試料を収めた親フォルダーと、作業用の出力先を指定して `python -I -B tools/scan-pack.py INPUT OUTPUT --no-shots` を実行する。変換時には Pillow、NumPy、SciPy、Node.js と本作の開発用依存パッケージを使う。出力から `materials/`、`rocks/`、`materials.json`、`rocks.json` だけを `src/scan/` に採用する。ゲームのビルドと起動に原画像や通信は不要。
