# 依頼：実機の Quest 3 で VR の絵が出るようにする

## 分かっている事（2026-12-30、実機、Chrome 159、Quest Link、RTX 5060 Ti）

- `XRWebGLLayer`（従来の方式）の小さなページは、8 秒で 568 枚描けた。
- `XRWebGLBinding.createProjectionLayer`（WebXR Layers、新しい方式）の同じページは、12 秒で 0 枚だった。`requestAnimationFrame` は 1 回受け付けられたが、呼び返されなかった。エラーは無い。`session.enabledFeatures` に `layers` は入っていなかった（`optionalFeatures` で頼んではいる）。
- three.js 0.180 は、`XRWebGLBinding.prototype.createProjectionLayer` があれば必ず新しい方式を使う（`WebXRManager.setSession`）。ゲームの VR は、実機で 3 回とも「このページは応答していません」のままだった。
- 記録：`logs/photoperf/out/vrcheck/log.txt`。確認用のページ：同じ場所の `start-vr-check.cmd`。
- 分からない事：新しい方式が動かない理由。Chrome と Link のどちらの側か。

## 作る物

1. `src/remote-view.mjs` の `startXR()` で、three.js が `XRWebGLLayer` を使うようにする。`optionalFeatures` から `layers` を外す。three.js 自体は書き換えない。VR の入口は全部ここを通る事を確かめる。方式を戻せる切り替えを 1 か所だけ残す（既定は従来の方式）。
2. 1 枚の途中で例外が出ても、次の絵を頼み続ける。three.js は、例外が出ると次を頼まない。例外は 1 度だけ記録に出す。
3. VR に入って 5 秒間 1 枚も描けない時は、PC の画面にそう書き、「入り直す」と「この画面で続ける」を出す。勝手に入り直さない。
4. `src/trial-desk.mjs` の `scanSet(...).prepare()` に失敗の受け口を付ける。今は、失敗すると待ちが終わらない。

## 確かめる事

- 模擬のヘッドセットで、`fakeLayers` の真偽のどちらでも `XRWebGLLayer` が使われる。月面を歩く、基地の見学、連絡艇、開発モードの 4 つの入口で見る。
- 模擬のヘッドセットに、隠れている状態、合図の来ない状態、`getViewerPose` が例外を出す状態を足し、2 と 3 の試験を書く。
- 絵と速さが、直す前と変わらない事（片目 1651 × 1766、前、後、後、前の順）。従来の方式の縁のなめらかさも見る。
- 実機での最後の確認は依頼主が行う。模擬で通っただけで「直った」と書かない。

git の操作はしない。`logs/photoperf/work` は触らない。
