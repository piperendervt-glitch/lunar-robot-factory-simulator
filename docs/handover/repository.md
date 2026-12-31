# このリポジトリの説明

リポジトリの全体を、初めて開く人のためにまとめた物です。遊び方は [README](../../README.ja.md) と[手引き](../manual.ja.md)に、ソースの読み方は[ソースコードの案内](../code-guide.ja.md)にあります。ここは、その 2 つをつなぐ地図と、どこにも書いていなかった事（入口、開始ファイル、道具、開発 PC にしか無い物）を書きます。

2026-12-30 の状態です。この文書と、ここに書いた「このブランチで足した物」（ブランチ `claude/project-thread-2vffrr`）は、同じ日の夜に main に入れました。もう 1 本の作業のブランチ（`claude/project-thread-jy26ff`）には、まだありません。

## 1. これは何か

- ブラウザーで動く、月面の工場自動化シミュレーションゲームです。**できあがりは HTML 1 個**（約 100 MB）で、インストールも登録も要らず、ゲームは通信をしません。
- 土台に、月面のシミュレーションがあります（日照、熱、電力、土、構造、飛行）。その上に、工場と建設と物流の遊びがあり、さらに、VR の体験版、課題モード、地球の試験場、ローバーの遠隔操作の土台があります。
- 描画は three.js 0.180 の WebGLRenderer と、自前の GLSL です。画質「写実」のレイトレーシングだけ WebGPU を使います。まとめるのは esbuild です。
- 言語は日本語と英語です。ライセンスは MIT です。ただし `src/audio` の音は MIT ではありません（[THIRD-PARTY.txt](../../THIRD-PARTY.txt)）。
- ソースの版は `0.10.0-beta.3` です。できあがったページは、GitHub の Releases にだけ置きます。
- 作り方の背骨は「世界シミュレーション先行」です（[決まりの 3 章](rules.md#3-シミュレーション)）。

## 2. 文書の地図

| 知りたい事 | 読む物 |
|---|---|
| 遊び方 | [README.ja.md](../../README.ja.md)、[手引き](../manual.ja.md) |
| 開発の決まり（外向け）、ビルド、公開の手順 | [CONTRIBUTING.md](../../CONTRIBUTING.md) |
| 世界のモデル、式、出典、仮定 | [MODEL.md](../../MODEL.md)（約 1 MB） |
| ソースの読み方（1 コマの流れ、時間、物理、ファイルの分野、よくある変更） | [ソースコードの案内](../code-guide.ja.md) |
| 文書の一覧 | [docs/README.md](../README.md) |
| 作業ごとの記録 | `docs/` の、依頼の番号が付いた文書（`visit87.md` は依頼 87） |
| 引き継ぎ（今の状態、残作業、決まり、進め方） | [この引き継ぎの入口](README.md) |
| コーディング エージェントが最初に読む物 | ルートの [AGENTS.md](../../AGENTS.md) |

文書の中の `logs/` へのリンクは、開発 PC に残した絵や測定の結果を指します。リポジトリには入っていません。

## 3. フォルダーとファイル

| 場所 | 中身 |
|---|---|
| `src/` | ゲームの本体。階層の無い 1 つのフォルダーに、約 720 ファイル。分野は名前の頭で分かります（`future-` 140、`ryugu-` 25、`suit-` 22、`trial-` 16、`heavy-` 16 など） |
| `src/starts/` | 題名の画面で選べる、進んだ状態から始めるための世界 |
| `src/rooms/` | 体験版の部屋の、焼いた形と光（`tools/rooms` で作る） |
| `src/tex/`、`src/scan/`、`src/art/`、`src/audio/` | 表面の絵、読み取りの素材、挿絵、音 |
| `src/*-data.mjs` | 固めた測量のデータ。自動で作る物で、手で直しません |
| `tests/` | 試験。約 560 の `.mjs`（Node で動く）と、約 140 の `.py`（ブラウザーを操作する） |
| `tools/` | データ、質感、音、動画、部屋を作った道具と、開発用の小さいサーバー。ビルドには要りません（7 章） |
| `docs/` | 手引きと、開発の記録（約 130 の文書）。`docs/handover/` が、この引き継ぎ |
| `rover/` | 実機のローバーの側で動かすプログラム（`rover.mjs`）と、封の計算（`seal.mjs`） |
| `research/`、`validation/` | 別の研究（月で作る三極管など）と、卓上の試験の解析。ゲームからは読み込みません |
| `win/` | Windows 用の、通信をしない起動プログラムの元（`launch.c`、`build.ps1`。Zig が要る） |
| `build.mjs` | ビルド。コード、2 つの作業スレッド、絵、音、データを、HTML 1 個にまとめる |
| `serve-vr.mjs` | 手元で見るための小さいサーバー。作ったページ 1 個だけを返す（5 章） |
| `start-*.cmd` | ダブルクリックで始めるためのファイル（5 章） |
| `terrain.py` | 土の、繰り返しの絵を作り直す道具（月の標高のデータではありません） |
| `AGENTS.md` | コーディング エージェントへの指示（短い入口） |

git が無視する物（`.gitignore`）：`node_modules/`、`play/`（作ったページ）、`*.log`、`private/`、`logs/`、`debug-reports/`、`recordings/`、`tools/terrain/raw/`、`__pycache__/`。

## 4. 作る、試す

Node.js 24 を使います（開発 PC は v24.24.0）。ブラウザーの試験と測定には、Python 3.12 と Playwright、Chrome が要ります。

```sh
npm ci --ignore-scripts          # 入れる。前後に npm audit
node build.mjs                   # play/LunarRobotFactorySimulator.html
node build.mjs --qa              # play/qa.html（試験と測定用。lab などの口が付く）
node build.mjs --film            # play/film.html（記録から動画を作る時だけ）
node tests/physics.mjs           # 試験を 1 つ
node tools/page.mjs && node tests/run.mjs   # 全部。24 分ほど（npm test と同じ）
```

- `tools/page.mjs` は、ページが無いか、元より古い時に、作り直します（約 30 秒）。開始ファイルと `npm test` が、これを呼びます。
- パッケージは `three` と `esbuild` の 2 つだけです。足す時の決まりは[決まりの 12 章](rules.md#12-セキュリティ)にあります。
- 試験の名前の数字は、依頼の番号です（`tests/yard61.mjs`）。フォトリアル化で足した試験は `tests/photoperf*.mjs` です。
- `.py` の試験は、`tests/run.mjs` には入っていません。1 つずつ、ほかの重い処理と重ねずに流します。手元の Chrome を使うには `PW_CHANNEL=chrome` を付けます。
- **模擬ヘッドセット**（`tests/fake-headset.js`）：Chrome の上で、WebXR のヘッドセットのふりをします。VR の試験と測定は、これで行っています。`tests/play-replay.js` は、記録した見学を再生します。

## 5. 入口と開始ファイル

ページを開くと、題名の画面が出ます。3 ページあります：最初のページ（5 つのボタン）、「見学・VR 体験」、「詳しい始め方・実験場」。

アドレスの末尾（`#…`）で、場面を直接開けます。開始ファイルは、`serve-vr.mjs` を起動して、Chrome でそのアドレスを開きます。

| 開始ファイル | 中身 | 番号 | 末尾 |
|---|---|---|---|
| `start-vr-trial.cmd` | 13 年後の基地を、案内つきで歩いて、車で巡る体験版 | 8087 | `#visit` |
| `start-vr-arrival.cmd` | 連絡艇で基地に着く体験版 | 8087 | `#arrival` |
| `start-vr-trial-record.cmd` | 案内つきの体験版を、頭と手の動きと声ごと記録する（`recordings/` へ） | 8087 | `#visit` |
| `start-vr-demo.cmd` | 月面を歩く体験版（VR の歩き方の試し） | 8088 | `#moonwalk` |
| `start-vr-debug.cmd` | VR のデバッグ（直しの札、ワープ。`debug-reports/` へ） | 8089 | `#debug` |
| `start-rover-desk.cmd` | 地球の試験場を、ローバーとの回線つきで開く | 8090 | `#testyard` |
| `start-checks.cmd` | デバッグ用の保存データと、48 の試験項目（`private/debug-saves/` が要る） | 8131 | `#checks` |

- どれも Node.js が要ります。ページが古ければ、作り直してから開きます。
- サーバーは、自分の PC からの要求にだけ答え、ページ 1 個だけを返します（`--rover-listen` を付けた時だけ、ほかの機械からのローバーの回線を受けます）。
- **同じ番号の窓が残っていると、2 つ目は、前のサーバーのページを開きます。**別のフォルダーの古いページが出る事があります。前の黒い窓を閉じてから、始めます。
- VR は、Quest 3 を Quest Link で PC につなぎ、PC の Chrome で開きます。

## 6. ソースの地図（このブランチで足した物）

分野ごとの主なファイルは、[ソースコードの案内](../code-guide.ja.md)の表にあります。フォトリアル化で足した物は、その表にも書き足してあります。

| 分野 | ファイル | 役目 |
|---|---|---|
| ヘッドセットの絵の設定 | `visit-picture` | 場所ごとの描く大きさと平滑化。両眼で 1 つの判断 |
| 入場前の準備 | `visit-warm` `visit-geometry` `prepare-view` | プログラムのリンク、形と絵の転送を、待機の表示の裏で済ませる |
| 影（近く） | `visit-sun` | 両眼の影の地図の、奥行きの範囲 |
| 影（遠く、焼いた物） | `future-sun-survey` `future-sun-bake` `future-sun-stock` `future-ground-sun` `future-sun-volume` | 動かない物の長い影の、測量図と縦の断面。地面と、車、人、岩、土の粒が読む |
| 照り返し | `future-apron-light` `future-terminal-light` `future-wall-light` | 日なたの地面、発着場、壁から、影の中の人と車へ届く光 |
| 減圧室 | `future-lock-fixed` `future-lock-light` `future-lock-finish`、`tex/lock-paths.bin` | 動かない灯具の光を、前もって焼いた物 |
| 乗っている車と乗員 | `future-seat` `future-skin` | 後ろの席から見える範囲だけを、細かい形で描く |
| 自分の体 | `helmet-opening` `visor-suit` `trial-neck` `trial-suit` | ヘルメットの縁を形から作る。腕の端末の値をバイザーへ。頭を大きく回した時の上半身 |
| 砂ぼこり | `future-scatter` `future-traffic` `future-grain-launch` | 車輪が飛ばす土の粒（9 番で作り直している所） |
| 連絡艇 S04 | `shuttle` `shuttle-spec` `shuttle-cabin` `shuttle-roof` `shuttle-service` `shuttle-gear` `shuttle-finish` `shuttle-weave` `shuttle-visibility` | 外観。`tools/lander/shuttle.py` と `shuttle-visibility.mjs` が作る物を含む |
| 記録からの撮影 | `tools/film.py` `tools/film-build.mjs` `film-camera` `film-rig` `film-sample` `film-sound` `film-visor`、`src/play-lines` | 記録した頭の位置に、撮影のカメラを置いて、1 枚ずつ描き、声を重ねる |

よく出る名前：`lab`（QA のページにだけある、試験と測定の口）、`tourVR`（ヘッドセットで見学している時の切り替え）、`density`（形と粒の細かさの段）、`plan`（13 年後の基地の配置）、`seenUtc()` と `rideDay`（眺めている日）。

## 7. 道具

| 場所 | 役目 |
|---|---|
| `tools/astra.py` | 依頼書を Codex CLI（Astra 6.3）に渡して、見張る（[進め方の 3 章](method.md#3-astra-の動かし方)） |
| `tools/page.mjs` | ページを、要る時に作る |
| `tools/film.py`、`tools/film-*.mjs` | 記録した見学から、動画を作る |
| `tools/play-log.mjs`、`tools/play-http.mjs` | 見学の記録を読む、受け取る |
| `tools/rooms/` | 体験版の部屋（居住区、管制室、酸素工場、温室、客室、通路）の形を作り、光を焼き（`bake.mjs`。温室は約 15 分。CPU だけ）、まとめる（`pack.mjs`） |
| `tools/lock-bake/` | 減圧室の灯具の光を焼く |
| `tools/texgen/` | 形から正投影の絵を書き出し、画像生成で色の絵を描かせ、検査して取り込む（[説明](../../tools/texgen/README.md)） |
| `tools/lander/` | 荷物輸送機と連絡艇の、布の絵と、自分の体が遮る光 |
| `tools/suitgen/` | 宇宙服の布の絵と形 |
| `tools/audiogen/` | 声、効果音、音楽を作り、音量をそろえる |
| `tools/terrain/`、`tools/stars/` | 月の南極の標高と、星の表 |
| `tools/gameplay/`、`tools/promo/` | 紹介の動画を撮る道具 |
| `tools/debug-report.mjs`、`debug-http.mjs`、`debug-store.mjs` | VR のデバッグの札 |
| `tools/checks-http.mjs` | デバッグ用の保存データを渡し、結果を書く |
| `tools/rover-http.mjs` | ローバーとの回線 |

測定の道具（模擬ヘッドセットで、場所ごとの速さ、入場の待ち、入場後の記録を取る物）は、開発 PC の `logs/` にあり、リポジトリには入っていませんでした。写しを [kit/tools/](kit/README.md) に置きました。

## 8. ブランチと版

| ブランチ | 中身 | main との関係 |
|---|---|---|
| `main` | 公開している線。2026-12-30 の夜に、フォトリアル化の 1〜8 番と引き継ぎの文書を入れた | |
| `claude/project-thread-2vffrr` | フォトリアル化の 1〜8 番（と、その先）、作り直した連絡艇、この引き継ぎの文書 | 2026-12-30 の夜に入れた。続きもここで |
| `claude/project-thread-jy26ff` | 不整地の測量（ミミズ型と塔のロボット）の依頼書と作業 | 先に進んでいる。プルリクエスト無し |
| そのほかの `claude/…` | 済んだ作業。どれも main に入っている | 入っている |

- 2026-12-30 の夜の時点で、開いているプルリクエストはありません。
- 公開した版は `v0.10.0-beta.2`（2026-12-28）と `v0.10.0-beta.1` です。
- main に入れる事、公開する事は、依頼主が決めます（[決まりの 11 章](rules.md#11-git-とリリース)）。

## 9. 開発 PC にしか無い物

リポジトリを複製しただけでは、手に入らない物です。場所は、開発 PC の、元のフォルダー（最初に複製したフォルダー）から見た物です。

| 場所 | 中身 | 無くなると |
|---|---|---|
| `logs/photoperf/` | フォトリアル化の測る道具、結果、依頼主に見せた絵と動画、作業フォルダー `work`〜`work4` | 道具は kit の写しから戻せる。絵と結果は戻らない |
| `logs/photoperf/work4/logs/` | 依頼書、Astra の報告と記録、場所ごとの絵 | 依頼書と報告は kit に写しがある |
| `logs/photoperf/out/cabin/pack/` | 客室の参考の動画とコマ、今の客室の絵 | 参考の動画は、依頼主にもう 1 度もらう |
| `private/debug-saves/` | デバッグ用の保存データ 17 場面と、試験の結果 | `private/debug-saves/make.mjs` で作り直す物かどうかは、確かめていません |
| `private/rover-key.txt` | ローバーの回線の鍵 | 作り直す |
| `recordings/`（始めたフォルダーごと） | 依頼主の見学の記録（声を含む） | 戻らない |
| `debug-reports/`（始めたフォルダーごと） | VR の中で付けた直しの札 | 戻らない |
| `logs/<題>/work` | 済んだ作業の作業フォルダー | main に入っているので、困らない。消す前に依頼主に聞く |
| 外のサービスの鍵 | Nano Banana 3、ElevenLabs | 依頼主が管理している。読まない |

## 10. 開発 PC

- Windows 11。GPU は RTX 5060 Ti（16 GB）、論理 CPU は 16。
- Node.js 24、Python 3.12（Playwright、psutil、Pillow、NumPy）、Chrome、ffmpeg、Codex CLI、Blender 5.1（布の計算に使える）。
- Quest 3 は、Quest Link で、PC の Chrome につなぎます。
- 電源につないだ PC は、眠りません。
- 使い方の決まりは[決まりの 13 章](rules.md#13-開発-pc-の使い方)にあります。
