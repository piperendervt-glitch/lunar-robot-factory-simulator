# 写実の描画と比較

> `logs/` へのリンク先は開発用パソコンに残した測定記録と画像で、このリポジトリには入っていません。 / Links to `logs/` point to test records kept on the development computer. They are not in this repository.

**設定 → 画質・全画面 → 写実（Photoreal）** で選ぶ。最初の自動計測も再計測も低・中・高・最高の4段階から選ぶ。VR は従来通り独立した手動設定。画質は端末の `lrfs40.graphics` にだけ記録する。9番目の「砂ぼこりと使用の跡」は写実を選ぶと入になる。追加前のカスタム設定を読み込んだ場合は切のまま。

[全14画角と機能別の比較を開く](../logs/photo49/index.html)　各組の左が変更前、右が変更後。画質名から原寸の PNG、各表の増分からその機能だけを切り替えた比較を開ける。

![ローバーの同一画角。左が最高、右が写実](../logs/photo49/final/rover.jpg)

## 何が変わるか

「最高」との違いが見やすいのは、月面の車輪や設備の足元、リュウグウの岩肌とその影、機体や設備を近くから見たときの断熱膜・塗装・金属の反射。月面の日陰は、照り返しを地表の反射率から見積もった量に合わせた分だけ暗くなる。見えにくいときは「周囲の映り込み」を切るか、灯火を使う。依頼49の通常版で「発展した基地から」（866日 16:37、太陽が低い）を開き、同じ視点で8項目を1つずつ切って画面の8ビット輝度の平均を測ると、日陰のローバー付近は最高16.1、写実11.1、「周囲の映り込み」だけ切ると17.0。ほかの7項目は10.7〜11.1で、日陰の明るさをほとんど変えなかった。日陰の地面は順に6.4、5.0、7.2。画面全体の平均は最高25.0、写実24.0。最初の着陸地点では58.8と50.9、送り出しの準備が整った基地では56.3と49.1だった。

[地球の打ち上げ場](../logs/photo49/final/launch.jpg)と[飛行中](../logs/photo49/final/flight.jpg)の画角は、にじみが消え、機体の材質や映り込みが少し変わるほかは「最高」とほぼ同じ。空や海、煙、地球そのものの描き方は共通している。[依頼49の比較用 PNG](../logs/photo49/final/) で、画素ごとに RGB 各成分の差の絶対値を取り、画面全体で平均すると、8ビットで打ち上げは3.10、飛行中は0.71。月面のローバーは12.95、リュウグウ近景は6.48だった。

次の改良候補は、打ち上げ場では空での光の散乱、波による海面の反射、噴射炎に照らされる煙。飛行中は宇宙から見た地球の雲の厚みや地平に沿う大気の層をより詳しく描く余地がある。いずれも今回は手を加えていない。

写実は最高を基に、描画倍率を135%から115%にして MSAA 4倍を維持した。（[レイトレーシング](ray54.md)を足した時に、初期値を 100% に変えた。以下の測定は 115% の時のもの。）1920 × 1080なら内部は約2208 × 1242。にじみ・被写界深度・粒状感・解像度の自動低下は初期状態で切。30描画の平均が25 msと目標間隔の1.25倍の大きい方を超えると警告する。ユーザーが解像度の自動低下を指定した場合だけ既存の倍率調整を使う。段階は変えない。

| 切り替えられる項目 | 採用した処理と見分ける場所 |
|---|---|
| 太陽の影の細部 | 月は既存の2段の重なりを残し、近い影を4096から最大5120画素へ。近い窓の横1画素が7.81 mmから6.25 mmになる。リュウグウの岩と地面は日心距離と深度差に応じて半影を変え、傾斜面での深度比較を補正した。 |
| 間接光の遮蔽 | 月の脚・車輪・基礎と、リュウグウの岩の下の遮蔽を間接成分に移した。画面の奥行きから8方向を調べ、機体の継ぎ目にも適用する。太陽と作業灯の直射はこの係数で暗くしない。 |
| 画面内の照り返し | 地表の直射拡散色と深度を同じフレームの縦横1/4の画像に取り、下面への光を半球推定と合わせる。間接遮蔽と画像を共用する。両方切れば追加描画はない。月の注視点からの高さが32 mを超える全景でも省く。 |
| 粒状面の反射 | 月は既に衝効果と縁の反射を含む。リュウグウにも同じ位相関数を仮定し、地色は従来のまま。全景の明暗境界と岩の面を比較できる。 |
| 材質の作り | [依頼51](material51.md) で月面の機体・設備に板の継ぎ目と留め具、面取り、加工の目、断熱膜の折れ、投影写真の凹凸を追加。付着している砂の分だけ弱める。飛行中の機体、リュウグウ機、見本の細部は依頼49のまま。以下の依頼49当時の測定では旧名「材質の細部」を使用。 |
| 鏡面のちらつき抑制 | 法線の画素内分散で粗さに下限を設ける。ローバーの金色の膜や近くの金属に効く。遠景の差は小さい。 |
| 周囲の映り込み | 月の地形、リュウグウの現地鉛直、飛行中の地球と月の立体角・位相を使う。方角や位置が変わったときだけ粗さ別の環境を再生成。太陽と地球照には既存の方向光を使い二重に加算しない。 |
| 砂と岩の微細な凹凸 | 月面に2.5 mm・8 mmの粒度を重ね、わだちでは弱める。リュウグウは既存の岩肌に短周期の法線を加えた。画素より細かくなるにつれて消える。 |
| [砂ぼこりと使用の跡](weather52.md) | 写実のみ。月面で付着した砂の量に応じて、継ぎ目や留め具の周りに砂がたまる。摩耗した部品の角や、走行・掘削で磨かれた車輪の踏面とバケットの刃先を確認できる。切ると従来の砂と摩耗の表示に戻る。 |

上記の数値、仮定、式、更新条件は [MODEL.md の依頼49](../MODEL.md#依頼49手動の写実表示保存版39) にまとめた。月面の通常視点、宇宙服の単眼視点、機体の光学カメラは同じ場面を描く。遠隔操作の測距画像は欠測を補わず、実測時の腕の材質だけを対象にした。予測、地図、両眼の遠隔表示、XR には追加の材質を持ち込まない。2D 代替表示と札・文字は従来の経路を使う。

## 照度と写真の確認

* 月の初期地点で太陽高度の正弦は0.037513、可視率は1。太陽に垂直な面の直射を1とすると、平地の反射は0.12 × 0.037513 ≈ 0.00450。従来の斜面分を含む上限は0.12 × (0.037513 + 0.12) ≈ 0.01890。このうち0.00660を周囲の斜面に、その残り0.01230を下面への光に割り当てた。従来はさらに拡散として0.055が加わっていた。地表標本には太陽による拡散反射だけを使い、各色の上限を超えない。地球照と灯火は別計算。
* リュウグウ着地記録では太陽距離1.000861 au、面への入射余弦0.70570、太陽放射照度1358.66 W/m²。水平面からの1回の反射は最大でその約3.18%（0.045 × 0.70570）、約43.1 W/m²。半球をすべて見通す下面を想定した上限。実画素は向き、遮蔽、材質、測光で変わる。測光後の8ビット画像から放射照度を逆算していない。
* 粒状面の式は§17の Lommel–Seeliger と Hapke (1986) の影隠しの形。入射・出射余弦が共に1でも0.01でも、位相角0の比は1.70。位相角を開くと低下する。衝付近の明るさと縁が暗くならない傾向を数式で確認した。実測 BRDF や探査写真への係数合わせはしていない。
* 試作で月面の影に砂の明暗がほとんど残らなかった。ローバー画像の左上を原点に x=50〜294、y=675〜822 の陰を8ビット輝度で比較した。試作の範囲26〜31、標準偏差0.38に対し、上記の配分では29〜42、1.36。最高は33〜75、4.25。写実で暗い場所にも模様が残る。夜は着陸点だけ陰でもカメラに太陽が写る時刻を避け、上空20 mでも遮られる時刻を使用した。灯火の有無で作業面に照射範囲が見える。
* 近景、影の境界、脚の根元、金属のハイライト、夜の暗部と建設一覧の文字を左右で確認。全14枚の写実 PNG で8ビット輝度255の画素は0。各色成分の飽和が一切ないことを意味しない。建設一覧は非同期に8点の読み出しを行うため、測光と重なったときに WebGL の転送用バッファが残る問題も直した。

![リュウグウ着地地点の比較](../logs/photo49/final/ryugu-close.jpg)

## 切り替えと読み込みの時間

依頼49b。通常版 HTML をローカルの Chrome 159.0.8154.110（ANGLE D3D11、GeForce RTX 5060 Ti、1920 × 1080、端末倍率1）で開き、「発展した基地から」で計測した。切り替えは一時停止中に設定のボタンを押し、準備が終わって新しい絵が出た後まで `requestAnimationFrame` の時刻差を記録した。読み込みは写実を端末に設定した別の新規ブラウザで、タイトルの基地ボタンを押してから基地の最初の描画を送った直後の描画通知まで。タイトル自体の起動時間は含まない。いずれも単発の実測で、GPU やドライバーのキャッシュに左右される。

| 操作 | 最長間隔 修正前 → 後 | 新規プログラム数 前 → 後 | 修正後の準備全体 |
|---|---:|---:|---:|
| 最高 → 写実、初回 | 17,283 → **83 ms** | 26 → 22 | 8.76 秒 |
| 写実 → 最高、初回 | 5,350 → 17 ms | 4 → 0 | 0.05 秒 |
| 最高 → 写実、2回目 | 17 → 33 ms | 0 → 0 | 0.07 秒 |
| 写実で発展した基地を開く | 20,234 → 600 ms | 24 → 24 | 20.30 秒から **12.49 秒** に短縮 |

修正前の初回は最長間隔の直後にも 6,017 ms の空白があり、2枚目が出るまで約23.3秒かかった。高 → 最高は依頼時の自動（高）で117 ms、修正後は高に固定して117 ms。こちらの修正前の自動判定は低になったため、同じ出発段での前後比較には依頼時の記録を使った。写実の効果を使わない低から最高までの間では新しい準備処理を通さない。

「送り出しの準備が整った基地から」でも修正後に同じ手順で確認した。高 → 最高は最長117 ms。最高 → 写実の初回は最長100 ms、準備9.09秒、新規21本。写実 → 最高は最長17 ms、2回目の最高 → 写実は最長33 msで、どちらも新規0本だった。写実でこの基地を開くと12.49秒かかり、最長間隔は683 msだった。

### どのプログラムで待ったか

WebGL の `linkProgram` を数え、各プログラムで `getProgramInfoLog` が返るまでの時間を測った。初回の最高 → 写実における同期の待ちは合計 **23,159 → 76 ms**。1本あたりの値はこの呼び出しで描画側が待った時間で、並行処理されたコンパイルの所要時間とは異なる。

| 材質 | 本数 前 → 後 | 修正前の1本あたり 最小 / 中央 / 最大 ms | 修正後の1本あたり 最大 ms |
|---|---:|---:|---:|
| 金属・塗装・写真を投影する機体など（MeshPhysicalMaterial） | 11 → 8 | 1,101 / 1,269 / 1,595 | 0.2 |
| 月面・焼結材・パネルなど（MeshStandardMaterial） | 12 → 11 | 435 / 612 / 1,269 | 0.1 |
| 環境マップ生成（ShaderMaterial） | 2 → 2 | 31 / 36 / 40 | 42 |
| 環境マップ生成（MeshBasicMaterial） | 1 → 1 | 26 / 26 / 26 | 1.3 |

修正後、プログラムを作り始めてから並行コンパイルの完了を確認するまでの実時間は、金属などの8本で 998 / 1,704 / 2,043 ms、月面などの11本で 398 / 1,162 / 2,041 ms（最小 / 中央 / 最大）。複数本の処理が重なり、順に完了を確認するため、確認順の待ち時間も含む。写実を選んで基地を読み込むときも、修正前は20.30秒のうち18.09秒を `getProgramInfoLog` で待っていた。修正後の同じ呼び出しは合計47 msだった。

最初の26本に頂点・断片の両方のソースが完全に同じ組はなかった。削れた4本は、鏡を先に描くとき、表面仕上げと地表の設定は新しく、間接光の設定だけが前のフレームのままだったために作られた。地表1本、通常と繰り返し配置の金属2本、写真を重ねる機体1本が一時的な組み合わせだった。戻すときの4本も同じ原因で、同期の待ちは合計5,326 msだった。今は鏡の前に設定を揃える。個別の切り替え順や遠近で変わっていた定義の並びも固定し、リュウグウで地面だけに効く接地処理を岩の定義から外した。

### 準備中の動き

* 画質画面に「写実の表示を準備しています」（英語では “Preparing the photoreal view”）を出し、前の絵を残す。閉じても準備は続き、選び直すと前の処理を打ち切る。保存版は39のまま。自動計測に準備中の間隔は含めない。
* 鏡と主画面で、カメラに入る物、光源と影、環境マップ、クリップ面、描画先と出力色を合わせる。three の `renderer.compile` で新規リンクを約5本ずつ投入し、`KHR_parallel_shader_compile` の完了をフレームごとに確認する。同じ材質でも配置方法や映り込みの解像度が違えば別のプログラムが必要なので、各プログラムを個別に待つ。初回は画面外で実際の描画も済ませ、GPU の完了を待ってから表示を替える。
* 拡張機能がないときも準備表示を1フレーム先に出し、その後は従来通り同期で作る。この間は操作も待たされる。拡張機能があっても、反射用画像の初回生成や基地の模型の組み立て、GPU への転送は残る。基地の模型は複数フレームに分けているが、読み込み時にはまだ 600 ms の間隔があった。
* [切り替え検査](../tests/photo49-switch.py)は QA 版の実際の描画ループで表示、選び直し、エラー、保存内容を確認する。並行時の検査上限は機種差を考慮して2秒。初回切り替えの目標250 msとは別に扱う。

QA 版（1280 × 720、各コールバックで `performance.now()` を読む）の初回切り替えは最長106 ms。写実から「材質の細部」だけを切ったときは準備4.44秒、最長79 msだった。Chrome で拡張機能を無効にした試験では、英語の案内を1フレーム確認した後、同期処理で3.94秒止まった。

### 依頼49との画素比較

`tests/photo49.py prepared` で準備を終えた後の [14画角](../logs/photo49/prepared/) を、[依頼49の PNG](../logs/photo49/final/) と原寸の RGB で比較した。写実は月面、発展した基地の全景と近景、ローバー、リュウグウ、飛行中など **12画角で全画素が一致** した。残る2画角も露出と描画回数は一致した。

| 写実で差があった場所 | 修正後の差（1920 × 1080） | 依頼49を変更せずに再撮影した差 |
|---|---|---|
| 打ち上げの噴射付近 | 2画素、赤か青が1階調 | 4画素、最大1階調 |
| 建設一覧のボタンの枠 | 10画素、最大3階調 | 8画素、最大9階調 |

打ち上げの差は左上原点で (960,858) と (963,950)。依頼49の再撮影でも噴射付近に微差が出るが、画素の位置は異なる。原因は特定できていない。建設一覧だけはブラウザの画面全体を撮るため、ボタンの角の縁取りが含まれる。差はこの部分に限られ、機材の画像にはなかった。最高では建設一覧の枠10画素（最大9階調）を除き一致した。

## 時間の読み方

Chrome 159.0.8154.110、ANGLE D3D11、GeForce RTX 5060 Ti、1920 × 1080、端末倍率1、オフラインの QA 版。フレーム間隔は準備12回後に requestAnimationFrame の実時刻差90区間を計測した中央値 / 95%点（ms）。表示の目安は16.7 / 20 ms。物理の進行を止めて同じ視点を描いた。起動、初回シェーダー生成、保存処理や早送りを含む実プレイ全体の保証ではない。

「連続描画」は垂直同期の待ち時間に隠れる差を見るため、12回の連続描画ごとに1画素を同期読み出しして完了までの時間を12で割り、3回の中央値を取った値（ms/描画）。CPU と GPU の処理を含む。描画回数は three の renderer.info.render.calls。建設一覧の連続描画は背後の場面を含み、絵の作成時間は別に測った。

<!-- frames -->
| 画角と比較画像 | 最高 ms | 写実 ms | 最高 連続描画 | 写実 連続描画 | 最高 → 写実の描画回数 |
|---|---:|---:|---:|---:|---:|
| [着陸地点](../logs/photo49/final/day.jpg) | 16.7 / 16.8 | 16.7 / 16.8 | 5.82 | 6.67 | 375 → 489 |
| [低い太陽](../logs/photo49/final/low-sun.jpg) | 16.7 / 16.8 | 16.7 / 16.8 | 6.26 | 6.58 | 375 → 489 |
| [夜の灯火](../logs/photo49/final/lamps.jpg) | 16.7 / 16.8 | 16.7 / 16.8 | 4.83 | 4.76 | 165 → 279 |
| [地球照](../logs/photo49/final/earthshine.jpg) | 16.7 / 16.8 | 16.7 / 16.8 | 4.64 | 4.58 | 165 → 279 |
| [基地全景](../logs/photo49/final/base.jpg) | 16.7 / 16.8 | 16.7 / 16.8 | 12.78 | 10.75 | 2277 → 2277 |
| [基地近景](../logs/photo49/final/base-close.jpg) | 16.7 / 16.8 | 16.7 / 16.8 | 12.52 | 12.67 | 1936 → 2180 |
| [ローバー](../logs/photo49/final/rover.jpg) | 16.7 / 16.8 | 16.7 / 16.8 | 6.43 | 6.96 | 336 → 411 |
| [機体カメラ](../logs/photo49/final/remote.jpg) | 16.7 / 16.8 | 16.7 / 16.8 | 7.41 | 7.33 | 353 → 445 |
| [打ち上げ](../logs/photo49/final/launch.jpg) | 16.7 / 16.8 | 16.7 / 16.8 | 2.73 | 2.29 | 246 → 246 |
| [飛行中](../logs/photo49/final/flight.jpg) | 16.7 / 16.8 | 16.7 / 16.8 | 2.63 | 2.09 | 229 → 229 |
| [リュウグウ全景](../logs/photo49/final/ryugu.jpg) | 16.7 / 17.2 | 16.7 / 16.8 | 2.10 | 1.48 | 7 → 7 |
| [リュウグウ近景](../logs/photo49/final/ryugu-close.jpg) | 16.7 / 16.8 | 16.7 / 17.1 | 4.28 | 4.88 | 88 → 133 |
| [岩の近景](../logs/photo49/final/rock.jpg) | 16.7 / 16.8 | 16.7 / 16.8 | 3.73 | 4.27 | 64 → 85 |
| [建設一覧](../logs/photo49/final/catalog.jpg) | 16.7 / 18.8 | 16.7 / 18.4 | 6.03 | 6.52 | 380 → 499 |
<!-- /frames -->

### 機能ごとの増分

各セルの数字を開くと、左が切替前、右が切替後。単位は ms/描画。「最高」からにじみを切る、倍率を115%にする、の順で測定。別の試行で同条件を「基準」として再計測し、その右に並ぶ依頼49当時の8項目を左から一つずつ有効にした。各値は直前の列との差。照り返し単独では補助画像の費用も掛かる。この表ではその費用が先にオンにした間接遮蔽に入る。負値は短い計測のばらつきも含み、画像差ゼロの場面にも出る。生データは [optics](../logs/photo49/optics/)、[steps](../logs/photo49/steps/)、[final](../logs/photo49/final/) の画角名と同じ JSON を参照。

<!-- deltas -->
| 画角 | 最高 | にじみ切 | 115% | 基準 | 太陽影 | 間接遮蔽 | 照り返し | 粒状面 | 材質 | 鏡面 | 周囲 | 微細起伏 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 着陸地点 | 5.67 | [-0.18](../logs/photo49/optics/day-bloomOff.jpg) | [-0.91](../logs/photo49/optics/day-scale.jpg) | 4.62 | [+0.03](../logs/photo49/steps/day-solarDisc.jpg) | [+1.86](../logs/photo49/steps/day-indirectAO.jpg) | [+0.04](../logs/photo49/steps/day-screenBounce.jpg) | [-0.73](../logs/photo49/steps/day-particulate.jpg) | [+0.61](../logs/photo49/steps/day-photoFinish.jpg) | [+0.07](../logs/photo49/steps/day-specularAA.jpg) | [-0.03](../logs/photo49/steps/day-localSky.jpg) | [-0.38](../logs/photo49/steps/day-microRelief.jpg) |
| 低い太陽 | 6.12 | [-0.06](../logs/photo49/optics/low-sun-bloomOff.jpg) | [-1.03](../logs/photo49/optics/low-sun-scale.jpg) | 5.03 | [+0.27](../logs/photo49/steps/low-sun-solarDisc.jpg) | [+1.17](../logs/photo49/steps/low-sun-indirectAO.jpg) | [-0.11](../logs/photo49/steps/low-sun-screenBounce.jpg) | [+0.12](../logs/photo49/steps/low-sun-particulate.jpg) | [-0.07](../logs/photo49/steps/low-sun-photoFinish.jpg) | [+0.12](../logs/photo49/steps/low-sun-specularAA.jpg) | [+0.06](../logs/photo49/steps/low-sun-localSky.jpg) | [-0.10](../logs/photo49/steps/low-sun-microRelief.jpg) |
| 夜の灯火 | 4.21 | [+0.31](../logs/photo49/optics/lamps-bloomOff.jpg) | [-1.59](../logs/photo49/optics/lamps-scale.jpg) | 3.98 | [-0.31](../logs/photo49/steps/lamps-solarDisc.jpg) | [+1.17](../logs/photo49/steps/lamps-indirectAO.jpg) | [+0.15](../logs/photo49/steps/lamps-screenBounce.jpg) | [-1.43](../logs/photo49/steps/lamps-particulate.jpg) | [+0.89](../logs/photo49/steps/lamps-photoFinish.jpg) | [+0.15](../logs/photo49/steps/lamps-specularAA.jpg) | [+0.03](../logs/photo49/steps/lamps-localSky.jpg) | [+0.18](../logs/photo49/steps/lamps-microRelief.jpg) |
| 地球照 | 4.58 | [-0.99](../logs/photo49/optics/earthshine-bloomOff.jpg) | [-0.74](../logs/photo49/optics/earthshine-scale.jpg) | 3.77 | [-0.77](../logs/photo49/steps/earthshine-solarDisc.jpg) | [+1.69](../logs/photo49/steps/earthshine-indirectAO.jpg) | [-0.15](../logs/photo49/steps/earthshine-screenBounce.jpg) | [-0.05](../logs/photo49/steps/earthshine-particulate.jpg) | [-0.21](../logs/photo49/steps/earthshine-photoFinish.jpg) | [-0.03](../logs/photo49/steps/earthshine-specularAA.jpg) | [+0.34](../logs/photo49/steps/earthshine-localSky.jpg) | [-0.48](../logs/photo49/steps/earthshine-microRelief.jpg) |
| 基地全景 | 12.13 | [-0.23](../logs/photo49/optics/base-bloomOff.jpg) | [-1.67](../logs/photo49/optics/base-scale.jpg) | 10.41 | [+0.79](../logs/photo49/steps/base-solarDisc.jpg) | [-0.69](../logs/photo49/steps/base-indirectAO.jpg) | [-0.23](../logs/photo49/steps/base-screenBounce.jpg) | [-0.08](../logs/photo49/steps/base-particulate.jpg) | [+0.48](../logs/photo49/steps/base-photoFinish.jpg) | [-0.34](../logs/photo49/steps/base-specularAA.jpg) | [+0.32](../logs/photo49/steps/base-localSky.jpg) | [-0.16](../logs/photo49/steps/base-microRelief.jpg) |
| 基地近景 | 11.96 | [-0.18](../logs/photo49/optics/base-close-bloomOff.jpg) | [-1.90](../logs/photo49/optics/base-close-scale.jpg) | 10.26 | [-0.05](../logs/photo49/steps/base-close-solarDisc.jpg) | [+2.09](../logs/photo49/steps/base-close-indirectAO.jpg) | [+0.19](../logs/photo49/steps/base-close-screenBounce.jpg) | [-0.48](../logs/photo49/steps/base-close-particulate.jpg) | [+0.76](../logs/photo49/steps/base-close-photoFinish.jpg) | [-0.20](../logs/photo49/steps/base-close-specularAA.jpg) | [-0.13](../logs/photo49/steps/base-close-localSky.jpg) | [+0.19](../logs/photo49/steps/base-close-microRelief.jpg) |
| ローバー | 4.95 | [-0.06](../logs/photo49/optics/rover-bloomOff.jpg) | [-1.01](../logs/photo49/optics/rover-scale.jpg) | 5.37 | [+0.14](../logs/photo49/steps/rover-solarDisc.jpg) | [+1.44](../logs/photo49/steps/rover-indirectAO.jpg) | [-0.19](../logs/photo49/steps/rover-screenBounce.jpg) | [+0.02](../logs/photo49/steps/rover-particulate.jpg) | [-0.46](../logs/photo49/steps/rover-photoFinish.jpg) | [-0.13](../logs/photo49/steps/rover-specularAA.jpg) | [+0.57](../logs/photo49/steps/rover-localSky.jpg) | [+0.23](../logs/photo49/steps/rover-microRelief.jpg) |
| 機体カメラ | 7.20 | [-0.07](../logs/photo49/optics/remote-bloomOff.jpg) | [-1.58](../logs/photo49/optics/remote-scale.jpg) | 5.80 | [+0.08](../logs/photo49/steps/remote-solarDisc.jpg) | [+1.48](../logs/photo49/steps/remote-indirectAO.jpg) | [-0.10](../logs/photo49/steps/remote-screenBounce.jpg) | [+0.15](../logs/photo49/steps/remote-particulate.jpg) | [+0.07](../logs/photo49/steps/remote-photoFinish.jpg) | [-0.16](../logs/photo49/steps/remote-specularAA.jpg) | [+0.00](../logs/photo49/steps/remote-localSky.jpg) | [-0.06](../logs/photo49/steps/remote-microRelief.jpg) |
| 打ち上げ | 2.73 | [-0.59](../logs/photo49/optics/launch-bloomOff.jpg) | [-0.47](../logs/photo49/optics/launch-scale.jpg) | 1.99 | [+0.02](../logs/photo49/steps/launch-solarDisc.jpg) | [+0.01](../logs/photo49/steps/launch-indirectAO.jpg) | [-0.18](../logs/photo49/steps/launch-screenBounce.jpg) | [-0.21](../logs/photo49/steps/launch-particulate.jpg) | [+0.62](../logs/photo49/steps/launch-photoFinish.jpg) | [-0.10](../logs/photo49/steps/launch-specularAA.jpg) | [+0.17](../logs/photo49/steps/launch-localSky.jpg) | [-0.38](../logs/photo49/steps/launch-microRelief.jpg) |
| 飛行中 | 2.27 | [-0.13](../logs/photo49/optics/flight-bloomOff.jpg) | [-0.44](../logs/photo49/optics/flight-scale.jpg) | 1.86 | [-0.04](../logs/photo49/steps/flight-solarDisc.jpg) | [+0.13](../logs/photo49/steps/flight-indirectAO.jpg) | [-0.20](../logs/photo49/steps/flight-screenBounce.jpg) | [+0.00](../logs/photo49/steps/flight-particulate.jpg) | [+0.17](../logs/photo49/steps/flight-photoFinish.jpg) | [-0.05](../logs/photo49/steps/flight-specularAA.jpg) | [-0.02](../logs/photo49/steps/flight-localSky.jpg) | [-0.07](../logs/photo49/steps/flight-microRelief.jpg) |
| リュウグウ全景 | 1.93 | [-0.43](../logs/photo49/optics/ryugu-bloomOff.jpg) | [-0.23](../logs/photo49/optics/ryugu-scale.jpg) | 1.38 | [+0.04](../logs/photo49/steps/ryugu-solarDisc.jpg) | [-0.03](../logs/photo49/steps/ryugu-indirectAO.jpg) | [+0.00](../logs/photo49/steps/ryugu-screenBounce.jpg) | [-0.02](../logs/photo49/steps/ryugu-particulate.jpg) | [-0.03](../logs/photo49/steps/ryugu-photoFinish.jpg) | [+0.02](../logs/photo49/steps/ryugu-specularAA.jpg) | [+0.02](../logs/photo49/steps/ryugu-localSky.jpg) | [-0.02](../logs/photo49/steps/ryugu-microRelief.jpg) |
| リュウグウ近景 | 3.13 | [-0.11](../logs/photo49/optics/ryugu-close-bloomOff.jpg) | [-0.29](../logs/photo49/optics/ryugu-close-scale.jpg) | 2.86 | [-0.02](../logs/photo49/steps/ryugu-close-solarDisc.jpg) | [+1.17](../logs/photo49/steps/ryugu-close-indirectAO.jpg) | [-0.08](../logs/photo49/steps/ryugu-close-screenBounce.jpg) | [+0.00](../logs/photo49/steps/ryugu-close-particulate.jpg) | [+0.01](../logs/photo49/steps/ryugu-close-photoFinish.jpg) | [-0.23](../logs/photo49/steps/ryugu-close-specularAA.jpg) | [+0.28](../logs/photo49/steps/ryugu-close-localSky.jpg) | [+0.04](../logs/photo49/steps/ryugu-close-microRelief.jpg) |
| 岩の近景 | 3.20 | [-0.09](../logs/photo49/optics/rock-bloomOff.jpg) | [-0.25](../logs/photo49/optics/rock-scale.jpg) | 2.87 | [+0.00](../logs/photo49/steps/rock-solarDisc.jpg) | [+1.31](../logs/photo49/steps/rock-indirectAO.jpg) | [-0.08](../logs/photo49/steps/rock-screenBounce.jpg) | [-0.03](../logs/photo49/steps/rock-particulate.jpg) | [+0.02](../logs/photo49/steps/rock-photoFinish.jpg) | [-0.06](../logs/photo49/steps/rock-specularAA.jpg) | [+0.02](../logs/photo49/steps/rock-localSky.jpg) | [+0.07](../logs/photo49/steps/rock-microRelief.jpg) |
| 建設一覧 | 6.48 | [-0.79](../logs/photo49/optics/catalog-bloomOff.jpg) | [-1.01](../logs/photo49/optics/catalog-scale.jpg) | 5.54 | [-0.62](../logs/photo49/steps/catalog-solarDisc.jpg) | [+1.32](../logs/photo49/steps/catalog-indirectAO.jpg) | [+0.53](../logs/photo49/steps/catalog-screenBounce.jpg) | [-0.74](../logs/photo49/steps/catalog-particulate.jpg) | [+0.74](../logs/photo49/steps/catalog-photoFinish.jpg) | [-0.47](../logs/photo49/steps/catalog-specularAA.jpg) | [+0.38](../logs/photo49/steps/catalog-localSky.jpg) | [-0.50](../logs/photo49/steps/catalog-microRelief.jpg) |
<!-- /deltas -->

<!-- icons -->
建設一覧の8点を4件ずつ再生成し、非同期読み出しと PNG 作成までを5回測った中央値は最高136.5 ms、写実148.6 ms。表示時は画質・設計別のキャッシュを再利用する。この時間は毎フレームの描画時間に足さない。
<!-- /icons -->

最初の試作では建設一覧の焼結材8形状に金属・塗装向けの処理がほとんど効かなかった。そこで設置済みの焼結材と同じ表面処理を見本にも使い、再撮影した。縮小画像の作成時には透明物の色書き込みとリュウグウの選択色も除外した。補助画像の参照を本描画の間だけに制限し、鏡のカメラに前の画面の情報が残らないようにした。

![建設一覧の中央部。各見本には差があり、文字の描画領域は左右で全画素一致](../logs/photo49/catalog-detail.jpg)

Chrome の画面合成ではボタンの外枠に差が出た。背景の月面を隠しても同じ縦枠の5画素だけが各色最大3/255違った。最初の検査は文字の行と枠を一括していたため、DOM が報告した全43個の文字列の位置、内容、画素を別途照合した。どの文字にも差はない。行全体の検査でも、縦枠の幅1画素だけ上記の差を許し、それ以外は完全一致を要求する。

### 解像度と動き

写実の全項目を有効にしたまま、左の135%と右の115%を比較。どちらも静止時の目標に収まった。最も重い基地近景では連続描画が14.45 msから11.92 msになり、16.7 msに対して約4.8 msの余裕が残る。物理とカメラ移動に伴う再描画のため、その余裕を優先して115%を既定とした。内部画素数を約27%削減し、4倍の MSAA と手前の影の解像度は維持した。解像度を優先する場合は写実を選んでから描画解像度を135%にできる。

<!-- budget -->
| 画角 | 135% 間隔 | 115% 間隔 | 135% 連続描画 | 115% 連続描画 |
|---|---:|---:|---:|---:|
| [基地全景](../logs/photo49/budget/base.jpg) | 16.7 / 16.7 | 16.7 / 16.8 | 12.31 | 10.43 |
| [基地近景](../logs/photo49/budget/base-close.jpg) | 16.7 / 16.8 | 16.7 / 16.8 | 14.45 | 11.92 |
| [打ち上げ](../logs/photo49/budget/launch.jpg) | 16.7 / 16.8 | 16.7 / 16.8 | 2.33 | 2.13 |
| [リュウグウ近景](../logs/photo49/budget/ryugu-close.jpg) | 16.7 / 16.8 | 16.7 / 16.8 | 5.18 | 4.05 |
<!-- /budget -->

方位角を1フレームあたり0.002 radずつ90区間動かして元に戻した。復帰後の画像を初めの画像と8ビット値で照合した。運動中の細いアンテナのちらつきや、実際に走る車輪・腕の全速度域での見え方は、この照合だけでは判定できない。

<!-- motion -->
| 追従した画角 | 設定 | 運動中の間隔 | 復帰時の RGB 平均絶対差 | 最大差 |
|---|---:|---:|---:|---:|
| [ローバー](../logs/photo49/optics/rover-return-ultra.jpg) | 最高 | 16.7 / 16.8 | 0.0000 / 0.0000 / 0.0000 | 1 |
| [ローバー](../logs/photo49/optics/rover-return-photoreal.jpg) | 写実 | 16.7 / 16.8 | 0.0000 / 0.0000 / 0.0000 | 0 |
| [リュウグウ近景](../logs/photo49/optics/ryugu-close-return-ultra.jpg) | 最高 | 16.7 / 16.8 | 0.0000 / 0.0000 / 0.0000 | 0 |
| [リュウグウ近景](../logs/photo49/optics/ryugu-close-return-photoreal.jpg) | 写実 | 16.7 / 16.8 | 0.0000 / 0.0000 / 0.0000 | 0 |
<!-- /motion -->

写実では両方の画角で復帰時の全画素が一致した。最高でのローバーの差は各色最大1/255だった。

### 既存段階の回帰確認

変更前と変更後の QA 版で同じ4画角を各段階で撮影し、各48区間を測定。上限の影響を分離するため、描画を許可する時刻だけを合成し、実時間はブラウザの時計で測った。低の通常プレイは従来の30 fps上限。RGB は表示寸法に縮小した画像の全画素を比較している。

<!-- legacy -->
| 画角・設定 | 回数 前 → 後 | 三角形 前 → 後 | 連続描画 前 → 後 → 再測定 | 間隔 前 | 間隔 後 | 間隔 再測定 | RGB一致 |
|---|---:|---:|---:|---:|---:|---:|---:|
| 着陸地点 low | 116 → 116 | 639,181 → 639,181 | 1.06 → 1.36 → 2.20 | 16.7 / 16.8 | 16.7 / 16.7 | 16.7 / 17.7 | 一致 |
| 着陸地点 medium | 375 → 375 | 2,841,297 → 2,841,297 | 2.33 → 2.33 → 2.26 | 16.7 / 16.8 | 16.7 / 16.8 | 16.7 / 16.8 | 一致 |
| 着陸地点 high | 375 → 375 | 2,841,297 → 2,841,297 | 3.97 → 3.97 → 3.71 | 16.7 / 16.8 | 16.7 / 16.8 | 16.7 / 16.8 | 一致 |
| 着陸地点 ultra | 375 → 375 | 2,841,297 → 2,841,297 | 5.72 → 5.74 → 5.72 | 16.7 / 16.8 | 16.7 / 16.8 | 16.7 / 16.7 | 一致 |
| 基地全景 low | 611 → 611 | 1,087,679 → 1,087,679 | 4.02 → 7.36 → 6.21 | 16.7 / 16.8 | 16.7 / 16.8 | 16.7 / 23.8 | 一致 |
| 基地全景 medium | 2,274 → 2,274 | 7,158,655 → 7,158,655 | 5.88 → 17.75 → 9.99 | 16.7 / 16.8 | 16.7 / 16.8 | 16.7 / 29.0 | 一致 |
| 基地全景 high | 2,277 → 2,277 | 7,160,815 → 7,160,815 | 7.97 → 25.06 → 11.17 | 16.7 / 16.8 | 16.7 / 17.4 | 16.7 / 25.5 | 一致 |
| 基地全景 ultra | 2,277 → 2,277 | 7,160,815 → 7,160,815 | 11.89 → 25.85 → 19.21 | 16.7 / 16.8 | 16.7 / 24.5 | 16.7 / 18.6 | 一致 |
| 打ち上げ low | 125 → 125 | 135,461 → 135,461 | 0.72 → 1.69 → 1.56 | 16.7 / 16.8 | 16.7 / 18.5 | 16.7 / 16.9 | 一致 |
| 打ち上げ medium | 246 → 246 | 496,165 → 496,165 | 1.32 → 2.65 → 3.25 | 16.7 / 16.8 | 16.7 / 17.0 | 16.7 / 17.0 | 一致 |
| 打ち上げ high | 246 → 246 | 496,165 → 496,165 | 1.83 → 2.08 → 1.94 | 16.7 / 16.8 | 16.7 / 16.9 | 16.6 / 17.1 | 差あり |
| 打ち上げ ultra | 246 → 246 | 496,165 → 496,165 | 2.72 → 3.07 → 2.44 | 16.7 / 16.8 | 16.7 / 17.8 | 16.7 / 17.1 | 一致 |
| リュウグウ近景 low | 47 → 47 | 2,317,451 → 2,317,451 | 1.13 → 1.53 → 1.22 | 16.7 / 16.9 | 16.7 / 17.7 | 16.7 / 17.0 | 一致 |
| リュウグウ近景 medium | 88 → 88 | 4,634,871 → 4,634,871 | 1.98 → 2.88 → 2.32 | 16.7 / 16.8 | 16.6 / 17.5 | 16.7 / 17.0 | 一致 |
| リュウグウ近景 high | 88 → 88 | 4,634,871 → 4,634,871 | 2.70 → 3.01 → 2.67 | 16.7 / 16.8 | 16.7 / 17.1 | 16.7 / 17.1 | 一致 |
| リュウグウ近景 ultra | 88 → 88 | 4,634,871 → 4,634,871 | 3.62 → 3.27 → 3.49 | 16.7 / 16.8 | 16.7 / 16.9 | 16.7 / 17.1 | 一致 |
<!-- /legacy -->

初回の前後比較では16組すべての RGB、描画回数、三角形数、描画寸法が一致。連続描画の時間には大きなばらつきがあり、基地全景の最高は変更前11.89 ms、変更後25.85 ms、フレーム間隔の95%点も16.8 msから24.5 msまで延びた。別の試行では12.14 ms、95%点16.8 msに戻った。原因は特定できず、既存段階の実時間に一切影響がないとは断定できない。

この別試行の[生データ](../logs/photo49/preload-repeat/)でも描画回数、三角形数、寸法は一致した。打ち上げの噴射付近に限り高で3画素、最高で8画素のRGB差（各色最大1/255）が生じ、追加の完全一致検査は一度失敗した。露出値は一致。別試行の記録を残し、下記の初回テクスチャ読み込み修正後に再度4画角を計測した。表の「再測定」はこの最終版の記録。

最終の再測定では描画回数・三角形数・描画寸法は16組とも一致、RGBは15組で一致。打ち上げの「高」の左上原点 (957,875) で緑240→239、(959,974) で青193→194の2画素が異なる。どちらも噴射の中で、露出は同じだった。原因は未特定。画像と表は作成し、末尾の全画素一致判定は失敗のまま残した。基地全景の再測定でも低・中・高の95%点が20 msを超えた。描画の指令数が同じことは、実時間が一定であることを保証しない。

## 採用しなかったもの・限界

* 月の3段目の影と全面の影解像度増加は採用しなかった。既存の近・遠の重ね合わせで地平までの範囲を維持し、画面に効く近い窓に限った。リュウグウは視距離に合わせた単一の影投影で、機体側の影判定は従来の PCF。極端な斜光、細い棒の投影や広い半影での縞・浮き・標本の段差は全条件で排除できていない。
* 過去フレームを混ぜる処理は、動く腕や遠隔の観測時点が違う輪郭を残す危険があるため見送った。アンテナなどは空間標本と鏡面フィルタを使う。追加の面取り形状は装置ごとの半径が不明なので既存の形状を使った。タイヤ・窓の係数も再推定しなかった。
* 大気のない地点への霧、光源を分離できないにじみ、縁光や色収差は追加していない。露出は従来のセンサーと星の応答、通常描画の ACES・露出1を維持。飛行中の星には従来の長短露光の合成がある。排気や弾道の砂は既存表示。光学的厚さや粒径分布の裏付けがなく、粒の群れから影を作る処理は加えていない。法線による微細起伏に独立の投影影はない。周囲の映り込みは反射方向にある全設備を追跡せず、飛行中の雲と大気の散乱も含まない。
* 建設一覧の各絵は従来の照明と透明背景を維持する。機体カメラの比較は月面のローバー光学視点。遠隔の実測腕、宇宙服、実機 VR、他 GPU・他ブラウザ、すべての時刻と設備の組合せは未検証。

## 依頼49bの検査と配布

* `tests/run.mjs` の最後にある原典照合 `tests/ryugu-shape.mjs` だけを実行対象から除いた一時ファイルを Node で実行し、1,503行の PASS と終了コード0を確認した。元の実行ファイルに変更はない。原典照合を含む `npm test` 全体の結果は未確認。
* `node build.mjs` と `node build.mjs --qa` は成功。通常版は34,417,668バイト、QA版は34,421,937バイト。配布は通常版 HTML だけ。
* Chrome で `tests/photo49-switch.py`、`tests/photo49.py prepared`、`tests/graphics.py`、`tests/browser.py` を1本ずつ実行し、すべて正常終了した。画素の差は上記のとおり。拡張機能に対応しない実機、他のブラウザ、VR は今回試していない。

## 依頼49時点の検査と配布

* 開始時の HEAD は `1207e7a186c74ba16b55bddf2141fd6cbb51cc23`。通常版の再ビルドは34,391,961バイト、QA版は34,395,745バイトだった。
* 最終の `node build.mjs` と `node build.mjs --qa` は成功。通常版は34,413,420バイト（+21,459、約0.062%増）、QA版は34,417,583バイト（+21,838）。配布は通常版 HTML だけ。
* 開始時の `npm test` は44行の PASS を出した後、リュウグウの半径格子の生成結果とファイルの一致判定で停止した。開始時の総合格数は実測できていない。参考として既存の `logs/verify48.txt` を数えると1,501行。この件数は PASS で始まる行数で、内部で繰り返す個々のアサーション数とは異なる。
* 初回の実行時に検査内部の `survey()` が禁止範囲の `research/` にある原典 OBJ を読み込んだ。以降は原典を開かないよう実行時に読み取りを遮断した。生成側の LF と作業ツリーの CRLF が違うため、比較はファイル全体が同一の改行なら両方に対応させた。混在、末尾改行の違い、数値・文字の差は失敗する。照合値、原典ハッシュ、測量の検査を残し、原典照合を最後に移した。改行以外の差の有無は未確認。
* 読み取りを遮断した `npm test` は1,503行の PASS の後、原典を開く直前で終了コード1。内訳には物理841件と本体164件の完了、新規3組の検査を含む。以前の段階での材質とシェーダー復元、カスタム設定、反射と半影、保存版39を確認した。旧版での全材質の直接採取はしていない。
* Chrome で `tests/browser.py`、`tests/opening-sound.py`、`tests/graphics.py` が成功。通しプレイ・小画面、初回飛行の音とタイミング、再計測、遅延警告、個別設定、5段階と Worker の保存一致、WebGL なしの地図と一覧の非同期読み出しを確認した。[検査ログ](../logs/photo49/verification.txt) と [npm の出力](../logs/photo49/npm-test.txt) を参照。
* 画質検査の再試行で、写真の復号前に描画した機体で WebGL のエラー1282を検出した。深度用の整数テクスチャを初回の描画から正しい型で渡すよう修正。警告の `GL_INVALID_` も失敗とする検査を追加して、画質検査と新規3組の単体検査、両ビルドが通った。14画角と機能別の写真はこの初期化修正前に取得した。撮影はすべて復号完了を待っている。

## 再現

`node build.mjs --qa` の後、既存の Python、Playwright、Pillow と Chrome を使用。各スクリプトはローカルファイルだけを開く。試験用の空は実際の `sky(t)` を使い、初期機体と電源条件を固定する。夜は t=11,383,200 s。発展基地と小惑星は既存の着地記録 t=160,625,800 s。打ち上げと飛行は既存の飛行カメラの4.75秒と52秒。画角の定義は [photo49-scenes.py](../tests/photo49-scenes.py)。

依頼49bでは次の2本を順に実行する。`prepared` は描画の準備を通した後、`logs/photo49/prepared/` に画像と測定結果を出す。`logs/photo49/final/` に依頼49の PNG があれば、異なる画素数と RGB の最大差も記録する。なければ比較元の不足を表示する。

```powershell
$env:PW_CHANNEL = 'chrome'
python tests/photo49-switch.py
python tests/photo49.py prepared
```

以下は依頼49の測定用。`final` は比較元の画像を上書きするため、依頼49bの検査には使わない。

```powershell
python tests/photo49.py optics
python tests/photo49.py budget base base-close ryugu-close launch
python tests/photo49.py steps
python tests/photo49.py final
python tests/photo49.py after
python tests/photo49.py repeat
python tests/photo49-report.py
```

変更前の測定は旧 QA 版での `python tests/photo49.py before`。保存版39の全 JSON 文字列をシーン準備後と毎回の描画後に照合する。配布は通常版 HTML 一つで、比較用画像は組み込まない。追加パッケージ、追加の three examples、追加の外部素材はなく、three 本体の MIT 表示を含む [THIRD-PARTY.txt](../THIRD-PARTY.txt) を継続する。
