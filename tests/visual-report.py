"""Build the local Japanese comparison from measured tables. No new simulation."""
from pathlib import Path
from re import search

root = Path('logs/visual17')
def read(key):
    return (root/(key+'.md')).read_text(encoding='utf8').splitlines()

def results(key):
    rows=[line.strip('|').split('|') for line in read(key)[4:]]
    return {(r[0],r[1]):r[2:] for r in rows}

def one(key,scene):
    return results(key)['default',scene]

scenes=dict(base='基地全景',rover='回収車',reactor='原子炉',ice='永久影',warp='1,000倍')
levels=dict(low='低',medium='中',high='高',ultra='最高')
stages=dict(before='変更前',reflection='砂の反射',shadows='影・遮蔽・反射光',detail='近景と撮影',
            graphics='設定画面',worker='Worker 導入',basin='処理予算・盆地・接地',grid='遠方の地形を細分化',after='測光と部材一覧の競合を修正')
def table(columns,rows):
    return '\n'.join('| '+' | '.join(r)+' |' for r in [columns,['---']+['---:']*(len(columns)-1),*rows])

def timings(key,scene):
    return ' / '.join(one(key,scene)[:2])

def measured():
    columns=['画質・段階','場面','中央値 ms','95% ms','呼出','三角形','物理 ms','描画 ms','実効倍率']
    base=table(columns,[[label,scene,*one(k,s)] for s,scene in scenes.items() for k,label in [('before','前'),('after','後')]])
    quality=table(columns,[[levels[q],scenes[s],*data] for (q,s),data in results('presets').items()])
    steps=table(['追加した項目',*scenes.values()],[[f'[{v}]({k}.md)',*[timings(k,s) for s in scenes]] for k,v in stages.items()])
    speed=[]
    for title,a,b in [('基地待機','before','after'),('原子炉運搬','haul-before','haul-final')]:
        for rate in [1,10,100,1000,10000]:
            s='warp' if title=='基地待機' and rate==1000 else str(rate)+'x'
            speed.append([title,str(rate),one(a,s)[-1],one(b,s)[-1],timings(a,s),timings(b,s)])
    speeds=table(['条件','指定 ×','実効 前 ×','実効 後 ×','前 ms','後 ms'],speed)
    return base,quality,steps,speeds

base,quality,steps,speeds=measured()
normal=Path('play/LunarRobotFactorySimulator.html').stat().st_size
qa=Path('play/qa.html').stat().st_size
run=(root/'playthrough.txt').read_text(encoding='utf-16')
assert 'PASS end-to-end' in run
delivery=search(r'from touchdown ([0-9.]+)',run)[1]
assert all((root/f'{q}-{s}.png').is_file() for q in ['before-default',*['presets-'+k for k in levels]] for s in scenes)
header=read('after')[0]
assert all(read(k)[0]==header for k in [*stages,'presets','haul-before','haul-final'])
old=one('haul-before','1000x')
new=one('haul-final','1000x')
report=f"""# 依頼17　月面ロボット工場の描画と早送り

[画像を重ねて比較する](compare.html)　｜　[通常版](../../play/LunarRobotFactorySimulator.html)　｜　[仮定・式・出典](../../MODEL.md)

**原子炉運搬を1,000倍で指示したとき、実効倍率は{old[-1]}倍から{new[-1]}倍、フレーム時間の中央値は{old[0]} msから{new[0]} msになった。** 基地で待機中の早送りと、物理計算が続く運搬中では負荷が大きく異なる。

通常版・QA版のビルド、[Node の全検査](node.txt)、[Edge の通し検査](playthrough.txt)、画質・保存・Worker の比較、画像の数値検査に合格。物理層の src/physics.mjs と src/sim.mjs の計算を維持した。端末の4画質で同一の操作を601 tick 実行した保存文字列と、同じ操作を Blob Worker で実行した保存文字列が一致した。別途、走行・掘削・荷下ろし・焼結・中断・再開を含む [Worker の検査](../../tests/worker.mjs)でも同じ時刻の保存内容を照合した。

## 試験条件

{header}

同一端末の Edge でローカルの QA 版を開き、各場面で15回の描画を捨ててから60区間を採った。各区間は描画開始間の実時間。中央値と小さい順の57番目を示す。呼出と三角形は影生成・後処理を含む全パスの中央値。物理と描画は1表示あたりの JavaScript 側の平均経過時間で、物理は確定した計算バッチ、描画は投影・描画命令の発行までを測った。GPU 単独の実行時間や転送、待機、通常画面の全 UI 更新は分離していない。Worker の物理時間は描画と重なるため足し合わせない。

基地は着陸直後、回収車は採掘に向かう13秒後、原子炉は基地から南西へ500 mの設置作業を終えた9,711.23秒、永久影は着陸直後の含氷盆地。早送り画像は同じ基地で正確に1,000秒まで進めた。時計と視点は画質間で固定。比較ページの原子炉の通常写真は遠隔施設を21 mから見たもの。別の望遠写真で500 m離れた受光面も確認した。

## 変更前と最終版

手動 QA の初期値は「高」相当で自動計測を行わない。通常版の初回は高で22フレームを計って選択する。測定機では表示の更新が約60 Hzで頭打ちとなる。16.7 msで同じでも処理量は増えている。内蔵 GPU と120 Hz環境は未測定。

{base}

## 各段階のフレーム時間

各セルは中央値 / 95%値、単位は ms。上から順に追加したので直上の行が導入前にあたる。リンク先に各段階の詳細がある。配布は同じ WebGL 2 経路で、別の描画方式への変更はない。

{steps}

## プリセットを固定して測定

低は65%・上限30 fps、中は85%・60 fps、高は100%・60 fps、最高は135%・無制限。低は接地影を残して太陽影を省く。各項目は「設定 → グラフィック」で即時変更できる。設定だけを端末内に記録し、全画面と動的な解像度低下は一時的に扱う。WebGL 2 または浮動小数点 HDR が使えない端末では、理由を表示して軽量の2D地図を描く。自動計測で100 msを超えると低を選び理由を表示する。

{quality}

## 早送り

各時間欄は中央値 / 95%値。実効倍率は世界の進んだ秒数を観測区間の実秒数で割った。短時間の測定であり、要求の発行と返信が区間をまたぐ。待機は変更前から最終版、運搬は同じ500 mの敷設指示直後から Worker 導入直前と最終版を比較した。待機中の長区間積分と違い、走行中は車輪と地形を毎 tick 解くので上限がある。

{speeds}

[運搬の導入直前](haul-before.md) と [単独測定](haul-final.md) を参照。途中版で Node の通し計算と重なった[追加測定](haul-after.md)では1,000倍指定で466.35倍、10,000倍指定で284.67倍に落ちた。実効倍率は他の処理の影響を受ける。フレーム時間と実効倍率は別々に評価する。

## 画像で確認した点

* **月の砂**　Lommel–Seeliger に Hapke の影隠しと粗面の近似を掛けた。満月の正面と縁の正規化した円盤関数はともに1.70。車載カメラで太陽高度を21.77°に固定し、方位差30°から背後へ移すと影のすぐ上の緑成分が146.13から163.33、横の地面では133.77から142.50に変わった。露出後の8ビット値で、アポロの写真の絶対輝度には合わせていない。自然光の組では太陽を動かさずカメラを回した。
* **影**　高度2°で平地の高さ2 mの物がつくる影は57.27 m。太陽視直径は0.5332°。基地上空14 mから画角3°で見た原子炉の影で、中間調の画素が406から804に増えた。近くの車輪下の緑成分は接地・細部遮蔽で55.79から35.37へ低下。これは固定した領域の画像検査で、角直径や放射輝度の実測値ではない。遠くでは細線の消失や半影の粒、低い斜面での縞が残り得る。
* **地形と機体**　遠くの地面を正方形の帯に分けて標本化し、500 m先でケーブルと地面が離れて見える問題を修正した。小石や掘削端、断熱材のしわは色・法線・材質の凹凸。わだちは圧力から向きを推定し、回転位相を復元しない。面取り、継ぎ目、ボルト、配線、レンズは既存部品の外観で質量は変わらない。レンズは表面反射を再現し、内部の透過や屈折を省略した。地球照と地面の反射は代表点と焼き込みからの近似。全域の相互反射は解いていない。写真機のぼけと粒状感は任意。

## ケーブルの搬入待ち

以前の失敗時には両車の座標が記録されていなかったため、過去2回の原因を断定できない。従来は実時間240秒の制限があり、さらに完成画面を閉じてから発注までに、描画とクリック待ちに応じて世界も進んだ。これが運搬車と自動回収車の出会う時刻を変える。

[再現試験](../../tests/delivery.mjs)では完成時刻に発注すると着陸から6,711.8秒で設置。発注を世界時間900秒遅らせると両車の中心間隔は最小1.156174 m（接触限界1.156 m）となり、12,000秒後も25 kgのケーブルが車上に残った。単に待ち時間を延ばしても解消しない場合がある。

通し検査は完成直後の駐車操作と同じ tick で一時停止し、その時刻で発注。両車を動かしたまま飛行・荷下ろし・設置を追う。着陸時の船内貨物、設置後の空荷と未開梱ゼロ、再読込後の設備と精算を検査する。転倒・走行不能・電池切れを拒否し、着陸後12,000世界秒が期限。実時間60秒は保存時計が動かない場合の監視用。最終通し検査では着陸から{delivery}世界秒の保存で設置を確認した。プレイヤーの運転や渋滞時の挙動は変えていない。

## 部材一覧で生じた別の不具合

通し検査を繰り返す中で、部材見本が8枚とも同じになる場合があった。Three.js r180 は非同期の露出計測で GPU を待つ間、読み出しバッファを接続したままにする。その間に部材画像を同期で読むと WebGL が INVALID_OPERATION を返した。計測の開始直後に接続を外し、完了処理は Three.js が再接続するようにした。修正前は同じフレームで一覧を開くと8枚中1種類、エラー番号1282。修正後は8種類、エラーなし。元の通し検査を維持し、[画質の検査](../../tests/graphics.py)にもこの順序を追加した。

## 配布と再現

通常版は{normal:,}バイト、QA版は{qa:,}バイト。Worker を単一 HTML に含め Blob から起動する。起動失敗時は同じ計算を主スレッドで実行する。15 MB未満で追加の資産版は不要だった。保存版16を維持した。隣り合う確定 tick 間で支持・荷重が同じ姿勢だけを補間し、早送りで経路を横切る直線移動は描かない。

手元の Three.js r180 の [WebGPURenderer](../../node_modules/three/src/renderers/webgpu/WebGPURenderer.js) は WebGL 2 へのフォールバックを持つ。一方、[Material](../../node_modules/three/src/materials/Material.js) の onBeforeCompile は WebGLRenderer 用。現行の地表・投影・遮蔽と HDR 合成は ShaderChunk の差し替え、GLSL と深度テクスチャに依存する。TSL・NodeMaterial と後処理への書き換え、両バックエンドでの測光検証が必要になるため移行を見送った。WebGPU 実機比較は行っていない。

作業ルートの PowerShell で次のコマンドを実行できる。計測は他の重い試験を終えてから一つずつ実行する。履歴の before と各段階の表はその時点のビルドによる記録なので、現行版の再測定には別名を使う。

~~~powershell
npm.cmd test
node build.mjs
node build.mjs --qa
$env:PW_CHANNEL='chrome'
$env:PYTHONIOENCODING='utf-8'
python tests/browser.py
python tests/graphics.py
node tests/delivery.mjs
python tests/performance.py repeat --rates --shots
python tests/performance.py repeat-presets --quality low medium high ultra --shots
python tests/performance.py repeat-haul --haul
python tests/visual-shots.py
python tests/visual-checks.py
~~~

[計測手順](../../tests/performance.py) は各試行の Markdown と毎フレームの JSON を同名で保存する。画像は [撮影手順](../../tests/visual-shots.py) と計測の --shots から tests/shot.py に保存世界と操作列を渡して作成した。画像の数値検査には Pillow を使った。
"""
(root/'report.md').write_text(report,encoding='utf8')
print(root/'report.md')
