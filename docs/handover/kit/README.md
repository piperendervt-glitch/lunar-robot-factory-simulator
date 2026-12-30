# 依頼書、報告、測る道具の写し

フォトリアル化の作業で使った物の写しです。元は、開発 PC の `logs/`（git が無視するフォルダー）にあり、リポジトリには入っていませんでした。開発 PC が無くても、作業の続きと、同じ測り方ができるように、ここに置きます。

- 写した日：2026-12-30。その後に元が変わっても、ここは追いかけません。**開発 PC では、元の方を使ってください。**
- 個人の情報にあたる文字列と、依頼主の別のプロジェクトの名前は、写す時に取り除きました。ほかは、元のままです。
- 道具は、作った時の場所を、中に書き込んであります（`C:/dev/lunar-robot-factory-simulator/logs/photoperf` など）。別の場所で使う時は、先頭の `ROOT`、`HERE`、`PP_WORK`、`cd` の行を直します。
- 絵、動画、測った結果の JSON、Astra とのやり取りの記録（`*.log`）は、大きいので、写していません。
- **依頼書と報告の中のリンクと場所は、元のまま**です（作業フォルダーの `logs/…`、`../out/…` など）。リポジトリの上では、たどれません。開発 PC の、元の場所の物を指しています。

## briefs/：依頼書

進行役が Astra 6.3 に渡した指示です。「私」は進行役、「あなた」は作る側です。文中の「Claude」は、前の進行役の事です。書き方は[進め方の 2 章](../method.md#2-依頼書の書き方)にあります。

| ファイル | 中身 | 状態 |
|---|---|---|
| `astra-consult-photoreal.md` `astra-consult-scenes.md` `astra-consult-suit.md` | 検討の 1〜3 回目で、案を求めた問い合わせ | 済み（[検討](../study.md)） |
| `photoperf4.md` `photoperf4b.md` | 1、2 番（外の景色と室内の画質） | 済み |
| `photoperf5.md` `photoperf5c.md` | 3、4 番（車と乗員の細かい形、白い布） | 済み |
| `photoperf-f1.md` | 1 回目の確認の後の直し（ヘルメットの中のちり、縁、腕の端末） | 済み |
| `photoperf-m1.md` | main（PR 51）の取り込み | 済み |
| `shuttle-s1.md` | 連絡艇 S04 の外観の作り直し | 済み |
| `photoperf6.md` `photoperf6b.md` | 5、6 番（減圧室、自分の体）と、3 つの直し | 済み |
| `photoperf7.md` `photoperf7b.md` `photoperf7c.md` | 7、8 番（記録からの撮影、長い影）と、その直し | 済み |
| `photoperf8.md` | **9 番**（車輪の土、描画命令、入場の待ち） | 途中 |
| `vr-entry.md` | **最初の作業**。実機の VR で絵が出るようにする直しと、視点のリセット | 未着手 |
| `photoperf9.md` | **10 番**（温室、管制室の窓、目の慣れ）。`__STATE__` を埋めてから使う | 下書き |
| `ground100a.md` 〜 `ground100i.md` | 不整地の測量ロボット（ブランチ `claude/project-thread-jy26ff`）。順番と読み方は[残タスク](../ground-survey.md) | a と b は済み、c〜h は途中、i は未着手 |
| `cabin-c1.md` | **連絡艇の客室の内装**。フォルダー名と `__STATE__` を直してから使う | 下書き |

始め方は[フォトリアル化](../photoreal.md)の 3、4、7 章にあります。

## reports/：Astra の報告

| ファイル | 中身 |
|---|---|
| `study1-astra.md` `study2-astra.md` `study3-astra.md` | 検討の 1〜3 回目の、Astra の案（22 案、31 案、42 案）。進行役が確かめた結果は[検討](../study.md)にある |
| `p4-report.md` 〜 `p7b-report.md`、`f1-report.md`、`m1-report.md`、`shuttle-s1-report.md` | 手順ごとの、作った側の報告（変えたファイルと行、測った表、やらなかった事）。`p7b-report.md` の終わりに、格子の模様の直し（P7c）の章がある |
| `ground100a.md` 〜 `ground100h.md` | 測量ロボットの、作業ごとの途中の記録 |
| `p6-draws.md` | 走行中の描画命令の内訳（9 番の B の元） |
| `p7b-dust-notes.md` | ヘッドセットの砂ぼこりの仕組みと数字 |
| `photoperfN.final.md` | それぞれの仕事の、最後の言葉 |

**報告の中の速さの数字は、ほかの仕事が動いている時に測った物が混じっています。**合否に使った数字は、進行役が静かな PC で測り直した物で、[フォトリアル化](../photoreal.md)と `results/` にあります。

## results/：測った結果

| ファイル | 中身 |
|---|---|
| `checkpoint4-quiet-pc.txt` | 4 回目の確認の時の、静かな PC での測定（入場の待ち、29 か所の速さ、砂ぼこりの段の差、日付の切り替え、入場後の記録）。`tools/out/c4c/summary.py` の出力 |

読み方：`PLACES` の行は、3 回目の確認のページと、今のページを、前、後、後、前の順に測った、1 コマの中央の値（かっこの中は遅い 5 %）です。右に、差、描画命令の数、PC 全体の使用率（`pc`）、砂ぼこりの段（`tier`）、測り始めの車の向き（rad）が並びます。`<<<` は、0.3 ms を超えて増えた場所です。

## tools/：測る道具

置き場所ごとに分けてあります。**動かす時の場所**が、道具ごとに決まっています。

| フォルダー | 元の場所（開発 PC） | 動かす場所 |
|---|---|---|
| `tools/logs-photoperf/` | `logs/photoperf/` | どこからでも。`PP_WORK` で、作業フォルダーを選ぶ |
| `tools/worktree-logs/p6/`、`p6b/`、`c4c/`、`c5/` | 作業フォルダーの `logs/p6/` など | 作業フォルダーのルートで、`python -B logs/c5/pace.py …` |
| `tools/out/c4b/`、`c4c/`、`c5/` | `logs/photoperf/out/c4b/` など | `bash logs/photoperf/out/c5/check.sh` |
| `tools/scan.py` | `logs/photoperf/out/handover/scan.py` | どこからでも |

主な道具：

| 道具 | 役目 |
|---|---|
| `logs-photoperf/pp.py` | 共通の部品。Chrome の起動（本物の GPU、垂直同期なし）、GPU の時間と三角形の数を、描画の段ごとに測る |
| `worktree-logs/p6/trial.py` | 両方の体験版を、模擬ヘッドセットで、場所ごとに測る。`--arrival`（連絡艇）、`--only <場所…>`、`--page <ページ>`、`--secs`、`--shots <フォルダー>`（絵。入場後の記録も取る）、`--trace`、`--rooms`、`--room-views` |
| `worktree-logs/p6/check_trace.py` | 入場後の記録を検査する（リンク、形、索引、絵の転送、GL のエラーが 0 か） |
| `worktree-logs/p6/entry_landing.py`、`logs-photoperf/entry.py` | 入場の待ち（連絡艇、案内） |
| `worktree-logs/p6b/heading.py` | 走行中の場所を、車の向きをそろえて測る方法 |
| `worktree-logs/c5/pace.py`、`entry.py`、`day.py`、`common.py` | 9 番の後の確かめ用。札の頭で、開くページが決まる（`c3` は 3 回目の確認、`p8s` は 9 番の前、`p8a` は A だけ、ほかは `qa-final.html`）。`pace-before-tour-3.json` と `pace-final-tour-2.json` が、そろえる向きの元 |
| `out/c5/check.sh` | 上の道具を、順に 1 つずつ流す（`shots fine entry pace aonly dust day`）。`work4` の中で動く。段ごとの終了コードを `steps.txt` に残す |
| `out/c5/summary.py` | 9 番の後の結果を、1 枚の表にする。失敗した段と、無い結果も出す |
| `out/c4c/check.sh`、`summary.py` | 4 回目の確認の時の物。**見本。そのまま動かさない**（実機テスト用のフォルダー `work` の中で動き、そこへ結果を書く） |
| `out/c4c/diff.py`、`lattice.py` | 前後の絵の差。規則的な細かい模様が出た場所を探す |
| `out/c4c/sheet4.py`、`out/c4b/pairsheet.py`、`logs-photoperf/sheet.py` | 依頼主に見せる、前後を並べた絵 |
| `logs-photoperf/clip.py`、`sidebyside.sh`、`out/c4c/material.sh` | 左眼の短い動画と、前後を左右に並べた動画。`material.sh` は、4 回目の確認の時の見本で、中で `PP_WORK=work` に決めてある。そのまま動かさない |
| `out/c4c/smoke.py` | 開始ファイルと同じ道（`serve-vr.mjs`）で、両方の入口に入れるかを確かめる |
| `logs-photoperf/astra_resume.py`、`astra_follow.py` | 止まった仕事を続ける（`--reason` に、止まった本当の理由）。済んだ仕事の会話に、続きの依頼書を送る |
| `logs-photoperf/waitquiet.py` | PC が静かになるまで待つ |
| `scan.py` | 見えない文字と、個人の情報にあたる文字列を探す |

`worktree-logs/p6/` の残りは、5、6 番の時に Astra が作った調べ物の道具です（減圧室、自分の体、道順ごとの描画命令）。`trial.py` が読むのは、`entry_landing.py`、`journey.js`、`monitor.js`、`units.js` です。

要る物：Python 3.12、Playwright（Chrome）、psutil、Pillow、NumPy、ffmpeg、`nvidia-smi`。

## 元に戻す時

開発 PC のフォルダーが無くなった時は、次の場所に置き直します。

```sh
# リポジトリのルートで
mkdir -p logs/photoperf/out && cp -r docs/handover/kit/tools/logs-photoperf/. logs/photoperf/
cp -r docs/handover/kit/tools/out/. logs/photoperf/out/
# 作業フォルダー（例：logs/photoperf/work4）のルートで
mkdir -p logs && cp -r <リポジトリ>/docs/handover/kit/tools/worktree-logs/. logs/
cp <リポジトリ>/docs/handover/kit/briefs/photoperf9.md logs/
```

比べるためのページ（`qa-p8start.html` など）は、そのコミットを取り出して `node build.mjs --qa` で作り直せます（[進め方の 4 章](../method.md#4-作業フォルダー)）。
