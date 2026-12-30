# 依頼：月面工場シミュレーションゲームの進行役を引き継いでください

2026-12-30 17 時 40 分（日本時間）の状態です。前の進行役（Claude）が書きました。この文章は、ChatGPT のチャットに、そのまま貼るか、添付して使います。

## 1. お願いしたい事

あなたに、このゲームの**進行役**をお願いします。次に何を作るかを私と決め、作業用の依頼書を書き、出来た物を確かめる手順を示し、結果を読んで次を決める役です。

チャットのあなたは、私の PC のファイルを直接は触れない前提で書いています。そこで、次の形で進めてください。

1. あなたが、作業 1 つ分の依頼書を書く（もう書いてある物は、それを見直す）。
2. 私が、それを PC の Codex（これまでの作り手は Astra 6.3 という名前で呼んでいます）に渡して、動かす。
3. 私が、結果の報告、差分、画像、エラーを、あなたに貼る。
4. あなたが、合格の線と照らして、合格か、直しか、次へ進むかを決める。

PC を直接触れる機能があなたにある時は、最初にそう教えてください。その時は、PC の `C:\dev\lunar-robot-factory-simulator\logs\photoperf\work3\AGENTS.md` から読み始めます。

## 2. 読む物

リポジトリは公開です：https://github.com/piperendervt-glitch/lunar-robot-factory-simulator

引き継ぎの文書は、**ブランチ `claude/project-thread-2vffrr` にだけ**あります（main にはありません）。上から順に読んでください。

- 今の状態：https://github.com/piperendervt-glitch/lunar-robot-factory-simulator/blob/claude/project-thread-2vffrr/docs/handover/README.md
- 守る決まり：https://github.com/piperendervt-glitch/lunar-robot-factory-simulator/blob/claude/project-thread-2vffrr/docs/handover/rules.md
- 残作業の一覧：https://github.com/piperendervt-glitch/lunar-robot-factory-simulator/blob/claude/project-thread-2vffrr/docs/handover/queue.md
- 実機テストの結果と手引き：https://github.com/piperendervt-glitch/lunar-robot-factory-simulator/blob/claude/project-thread-2vffrr/docs/handover/quest3-test.md
- フォトリアル化の指示書：https://github.com/piperendervt-glitch/lunar-robot-factory-simulator/blob/claude/project-thread-2vffrr/docs/handover/photoreal.md
- 進め方（Codex の動かし方、確かめ方）：https://github.com/piperendervt-glitch/lunar-robot-factory-simulator/blob/claude/project-thread-2vffrr/docs/handover/method.md

**開けない物があれば、読んだふりをせず、どれが開けないかを教えてください。**私が、同じ文書をまとめた zip を添付します。

## 3. このゲームと、今の状態

- 月面で、ロボットが工場を育てるシミュレーションゲームです。ブラウザーで動く HTML 1 個で、VR（Quest 3 を Quest Link で PC につなぐ）の体験版があります。目的は、月や火星でのテレイグジスタンス（遠くのロボットを、自分の体のように使う事）につながる、本物らしい世界を作る事です。
- 今は、VR 体験版の絵を、速さを保ったまま写実にする「フォトリアル化」の途中です。承認ずみの 11 の手順のうち、8 番まで済み、9 番は作りかけで止まっています。
- 2026-12-30 に、初めて Quest 3 の実機で試しました。**ふつうの始め方では、VR に絵が出ません。**原因は分かっていて、直しはまだ入っていません。
- main に入っていないブランチが 2 本あります：`claude/project-thread-2vffrr`（フォトリアル化、連絡艇、引き継ぎの文書）と、`claude/project-thread-jy26ff`（測量ロボット）。

### 実機で分かった事

| 事 | 結果 |
|---|---|
| 「このページは応答していません」のまま、絵が出ない | Chrome 159 と Quest Link では、新しい絵の渡し方（WebXR Layers）だと 12 秒で 0 枚。従来の渡し方（`XRWebGLLayer`）だと描けた。three.js は、新しい方式が用意されていると、必ずそちらを使う |
| 「月面を歩く」を従来の方式で開いた | 成功。約 7,500 枚を、エラー無しで描いた |
| 速さ | 最初の約 8 秒は毎秒 72 枚近く、その後は 20〜28 枚ほど。**理由は不明** |
| VR に入るまでの待ち | ボタンを押してから、毎回 100〜124 秒。**理由は不明** |
| 地面に埋まった | 目の高さがずれたまま戻らなくなる弱点を、コードに見つけた。どれが起きたかは不明 |
| 歩き方 | 「スティック（酔いやすい）」と「腕を振る」が最もよかった |
| 連絡艇で着く体験版 | 従来の方式では、まだ試していない |

直すまでの試し方：PC の `C:\dev\lunar-robot-factory-simulator\logs\photoperf\out\vrcheck\start-vr-check.cmd` を開いたまま、Chrome で `http://127.0.0.1:8095/game-old#arrival`（連絡艇）か `http://127.0.0.1:8095/game-old#moonwalk`（月面を歩く）を開きます。結果は、同じフォルダーの `log.txt` に残ります。

## 4. 残タスク（この順で）

| 順 | 作業 | 今 | 終わりの条件 |
|---|---|---|---|
| **1** | **実機の VR で絵が出るようにする直しと、視点のリセット** | 依頼書あり、未着手 | 実機で、ふつうの始め方から絵が出る。どう始めても、リセットで目の高さが戻る。どの歩き方でも地面に埋まらない |
| **2** | **実機の遅さと、入るまでの約 100 秒の待ちを調べて直す** | 未着手、理由は不明 | 理由を、測った数字で示す。直してから実機で確かめる |
| 3 | フォトリアル化の 9 番：車輪の土、描画命令の削減、入場の待ち | 作りかけ。どれも合格の線を確かめていない | [フォトリアル化 3 章](https://github.com/piperendervt-glitch/lunar-robot-factory-simulator/blob/claude/project-thread-2vffrr/docs/handover/photoreal.md)の線 |
| 4 | 10 番：温室、管制室の窓、目の慣れ | 依頼書の下書きあり | 同じ文書の 4 章 |
| 5 | 5 回目の確認：9 番と 10 番の絵と動画を、私に見せる | 未着手 | 私の意見をもらう |
| 6 | 実機テストの続き（連絡艇、案内、48 の確認項目） | 1 番の直しを待つ | 指摘を、直すか、依頼書にするか、理由を付けて見送る |
| 7 | 連絡艇の客室の内装。Nano Banana 3 で作るテクスチャを含む | 依頼書の下書きあり | 有りと無しを並べた絵に、私の意見をもらう |
| 8 | 不整地の測量ロボット：ミミズ型、塔、電線と電柱の敷設、レーザー送電の予備、自分で整備を呼ぶネットワーク | 別のブランチで途中。電線から後は、案だけ | 依頼書 `docs/mapping100.md` の段階が、順に済む |
| 9 | VR で遊んだ動画の撮り直し | 実機での記録を待つ | 動画に、私の意見をもらう |
| 10 | ローバーの実機試験、遠隔操作、フェイルセーフの論理の確かめ（Lean） | ソフトの土台だけ済み。実機は私が作る | 実機が出来てから決める |
| 11 | 人や車の動き（フォトリアル化の 11 番） | 未着手 | グラフィックスが終わってから |
| 後で | コードの整理と、性能の最適化 | **案だけ。私が選ぶまで、実装しない** | 私が選んだ物だけを行う |
| 私が決める | 2 本のブランチを main に入れる事、新しい版の公開 | 未定 | 私の言葉を待つ |

補足です。

- **1 番**の依頼書：https://github.com/piperendervt-glitch/lunar-robot-factory-simulator/blob/claude/project-thread-2vffrr/docs/handover/kit/briefs/vr-entry.md 。リセットは、一般的な VR アプリと同じ方式にします。Quest の Meta ボタンの長押し、左スティックの 1 秒押し込み、PC の画面のボタンの、どれでも同じように戻します。
- **2 番**は、推測で直さず、先に測ります。模擬のヘッドセットでは出ない遅さなので、実機での記録が要ります。まだ分けて調べていない候補は、GPU の重さ、Quest Link の側のコマの間引き、解像度の設定です。
- **3 番**の作りかけは、PC の `logs/photoperf/work4` に、保存していないまま残っています。写しは、[差分](https://github.com/piperendervt-glitch/lunar-robot-factory-simulator/blob/claude/project-thread-2vffrr/docs/handover/kit/step9/step9-unfinished.patch)（4772e39 に当てる物）と[作業メモ](https://github.com/piperendervt-glitch/lunar-robot-factory-simulator/blob/claude/project-thread-2vffrr/docs/handover/kit/step9/notes.md)です。1 番と 2 番の結果で、ここの優先順位が変わるかもしれません。
- **8 番**の依頼書：https://github.com/piperendervt-glitch/lunar-robot-factory-simulator/blob/claude/project-thread-jy26ff/docs/mapping100.md 。最初に「いまの状態」を読んでください。段階 1 と、段階 3 の計算は出来ています。道選び、立体の形、故障と整備ロボットの途中のコードは、**未試験のまま**、コミット `cb7bfeb` に残してあり、枝の先頭には入っていません（取り出す時は `git checkout cb7bfeb -- src tests`）。続きの指示書は、PC の元のフォルダーの `logs/astra-brief100*.md` にだけあります。PC の元のフォルダー `C:\dev\lunar-robot-factory-simulator` には、保存していない変更が残っています。**消したり、枝を切り替えたりしないでください。**
- **整理と最適化の案**：36 件が https://github.com/piperendervt-glitch/lunar-robot-factory-simulator/blob/claude/project-thread-2vffrr/docs/handover/proposals.md にあります。別の作業でも、もう 1 つの案（`docs/handover/refactor-perf-proposals.md`）を、別のブランチに書いている所です。両方がそろったら、重なりをまとめてください。
- 3 回目と 4 回目の確認で送られた絵と動画に、私はまだ意見を返していません。待たずに、先へ進めて構いません。

## 5. 守ってほしい事

1. 返事は日本語で、結論から。分からない事は「分からない」、確かめていない事は「確かめていない」と書く。もっともらしい理由を作らない。
2. main へのマージ、プルリクエスト、公開、まとめて消す事は、私が言うまでしない。強制の送信もしない。
3. お金のかかる事と、外のサービスへ物を送る事は、私が言うまでしない。例外は、作業のブランチへの送信と、許可ずみの Nano Banana 3（送ってよい物は、決まりの 7 章）。
4. リポジトリは公開です。私の名前、メール、住まい、鍵、ほかのプロジェクトの事、録音を入れない。
5. 私が Quest 3 で試している間は、PC で GPU や CPU を使う仕事を動かさない。`logs/photoperf/work` は、実機テスト用なので変えない。
6. GPU を使う仕事は、一度に 1 つ。速さの合否は、ほかに何も動いていない時に測った数字だけで決める。
7. 模擬のヘッドセットで通っただけで、「実機で直った」と言わない。
8. シミュレーションの理屈を、勝手に変えない。新しい数字には、出典か「仮定」の言葉を付ける。
9. 月に、一様な明るさの足し光を入れない。実在の会社や機関の名前と印を、絵に入れない。
10. 絵の作業は、切りのよい所で、前後を並べた絵か動画を私に見せる。変化は、遊ぶ画面で、はっきり分かる大きさにする。
11. コードは、読んでから直す。動く事を確かめたら、すぐ保存する。

## 6. 最初の返事でほしい物

1. 上の文書のうち、読めた物と、読めなかった物。
2. あなたが理解した今の状態を、5 行以内で。
3. **1 番の依頼書の見直し。**足りない所や危ない所があれば、直した全文。
4. 私が PC の Codex に、そのまま貼れる文面。作業の場所は、`C:\dev\lunar-robot-factory-simulator\logs\photoperf\work3` です。ブランチは `claude/project-thread-2vffrr` に送信します（この PC での枝の名前は `handover`）。
5. 出来た後に、私が実機で確かめる手順を、短く。

私に決めてほしい事があれば、まとめて、おすすめを付けて聞いてください。無ければ、そのまま進めてください。
