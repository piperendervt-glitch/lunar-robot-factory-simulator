# リュウグウの形状モデル

出所は [ISAS/JAXA, DARTS](https://data.darts.isas.jaxa.jp/pub/hayabusa2/paper/Watanabe_2019/)。Watanabe ほか (2019), *Science* 364, 268–272, [doi:10.1126/science.aav8032](https://doi.org/10.1126/science.aav8032) の SfM 形状モデルを使う。

- 原本は [SHAPE_SFM_49k_v20180804.obj](source/SHAPE_SFM_49k_v20180804.obj)（2,639,581 バイト、SHA-256 `012421d8fc981cede420b71ca34805cf71e6abfef26cdb750534600cc3adbd16`）と[公開元の説明](source/README.html)。
- [ISAS のデータ方針](https://www.isas.jaxa.jp/en/researchers/data-policy/)に従い、出所を ISAS/JAXA と表示する。公開データは商用・非商用のいずれにも利用でき、複製、転送、改変ができる。公開元の説明によれば現状のまま、無保証。
- 同梱の説明は派生データの位置を天体固定座標・km としている。OBJ の軸が公開の天体固定座標（+Z 北極、+X 経度 0、東経が正）と一致する事は、南極近くの大岩（地名表：南緯 69.8°、東経 274.4°。OBJ：南緯 75.1°、東経 268.8°）で確かめた。+Z が自転ベクトルの向きである事は国際的な取り決めに拠る。ゲームの北は自転と逆向きなので、元の km 座標に行列 1000 diag(1, −1, −1) を掛けて m にする。ゲームの緯度・経度は公開の値と符号が逆になる（緯度 = −公開値、東経 = 360° − 公開値）。地名表は [USGS Gazetteer of Planetary Nomenclature](https://planetarynames.wr.usgs.gov/Feature/15799)。

ルートで `node tools/ryugu-shape.mjs` を実行すると、0.5° ごとの最外交点までの距離を 2 cm 刻みで格納した [配布用データ](../../src/ryugu-data.mjs) が再現できる。`node tests/ryugu-shape.mjs` は原本の照合、再生成とバイト比較、形状・補間誤差の計測を行う。張り出しの下に隠れる面はこの格子で表せない。測定値と近似は [MODEL.md](../../MODEL.md) に記す。
