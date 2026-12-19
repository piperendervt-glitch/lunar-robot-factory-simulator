# 正投影の参照画像と表面テクスチャ

プロジェクトのルートで実行します。書き出しには Node.js 22 または 24 とプロジェクトの Three.js を使います。検査には Python、Pillow、NumPy、JPEG 保存には SciPy も使います。すべてローカル処理です。

## 1. 参照画像を書き出す

```powershell
node tools/texgen/export.mjs
```

対象を絞る場合は `node tools/texgen/export.mjs rover builder` のように機体名を並べます。着陸船の閉鎖時は `lander-closed`、展開時は `lander-open`、回収車は `rover`、結合ロボットとアームは `builder`、高さ 1 m のフレームは `frame`、補給着陸機は `supply` です。回収車、結合ロボット、フレームは個別の素材として切り出し、着陸船には重ねていません。

機体の前を +X、左を +Y、上を +Z とし、`front`、`back`、`left`、`right`、`top` は順に +X、−X、+Y、−Y、+Z 側から見た姿です。画像はすべて背景透過の 1536 × 1536 px です。回収車の右側を例にすると、次のファイルができます。

| ファイル | 内容 |
|---|---|
| `logs/texgen/rover/right/white.png` | 白模型。形を読むための照明と近傍の遮蔽を付けます。 |
| `logs/texgen/rover/right/color.png` | 表面色。照明、汚れ、影のない元の頂点色です。 |
| `logs/texgen/rover/right/depth.png` | 線形の 16 ビットグレーと 16 ビットアルファ。手前が 0、奥が 65535、背景はアルファ 0 です。 |
| `logs/texgen/views.json` | 各投影のカメラ位置、基底、中心、視野幅、1 m あたりの画素数、奥行き範囲を記録します。 |

各画素の中心を左上から `(x+0.5, y+0.5)` とします。`n = size`、深度値を `D` とすると、メートル単位の機体座標を次の式で復元できます。

```text
distance = near + (far - near) * D / 65535
p = position - normal * distance
    + right * span * ((x + 0.5) / n - 0.5)
    + up    * span * (0.5 - (y + 0.5) / n)
```

表面の絵を作るときは、カメラ、余白、部品の位置、開口部を保ちます。太陽やランプの照明、影、周囲からの反射、作業で付く砂はゲームで計算します。色画像はこれらを含めず、透明背景の正方形 PNG にすると輪郭を正確に測れます。

## 2. 生成画像を検査して取り込む

たとえば回収車右の生成画像を `logs/texgen/rover/right/generated.png` に置きます。

```powershell
node tools/texgen/check.mjs rover right logs/texgen/rover/right/generated.png
node tools/texgen/check.mjs rover right logs/texgen/rover/right/generated.png --write
node build.mjs
```

検査は 1536 角にそろえ、以下がすべて成立すれば合格です。数値は位置合わせを選別するための目安です。

* `iou` ≥ 0.94。白模型と候補の不透明領域の共通部分を和集合で割ります。アルファの境界は 128/255 です。アルファのない画像は外周と同じ単色を背景とみなします。各 RGB 値の許容差は 20/255 です。機体と背景の色が近いと誤判定します。
* `depthEdgeRecall` ≥ 0.60。隣接する物体画素間で、画面上の 4 px 分の長さより大きく、両隣の勾配の 2 倍以上の深度変化を断差とします。そのうち同じ軸の ±3 px 内で候補にも 14/255 以上の色差がある割合です。
* `adjusted` ≥ 0.35。断差以外も 257 画素ごとに調べ、偶然の一致率 `chance` を求めます。`(depthEdgeRecall - chance) / (1 - chance)` により、細かいノイズだけで合格するのを防ぎます。平坦な塗装で部品の境が見えない画像も不合格になることがあります。

不合格は終了コード 1 です。`--write` では合格時にだけ `src/tex/rover/right.jpg` へ **上書き** します。1024 角の JPEG に縮小し、輪郭の外を近傍の色で 12 px 埋めて縮小表示時の黒い縁を抑えます。検査には余白を埋める前の元画像を使います。粗さは同じ投影のグレー画像を `src/tex/rover/right.rough.jpg` に置きます。黒は滑らか、白は粗い表面です。

## 3. 格子で投影を確認する

```powershell
python -B tools/texgen/grid.py
node tools/texgen/check.mjs rover right logs/texgen/grid/rover/right.png
```

白模型に縦横の格子と方向・行・列を示す文字を重ね、検査用 PNG と貼り付け用 JPEG を `logs/texgen/grid/<機体>/` に書きます。引数に機体名を並べると対象を絞れます。試験用 JPEG は `src/tex` に自動配置しません。
