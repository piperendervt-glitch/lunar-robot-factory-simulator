# 全画面と拡大表示の検査

> `logs/` へのリンク先は開発用パソコンに残した測定記録と画像で、このリポジトリには入っていません。 / Links to `logs/` point to test records kept on the development computer. They are not in this repository.

2026-12-20、Windows の Chrome 159.0.8154.110 をヘッドレスで使用。日本語、通常版 `play/LunarRobotFactorySimulator.html`、新しいブラウザープロファイルで、最初の画面 → 打ち上げの詳細設定 → 戻る → 打ち上げ → スキップ → 着陸直後の手ほどきへ進んだ。

## 検査範囲

| 表示方法 | 実行した操作と確認できたこと |
|---|---|
| ブラウザー全画面 | ページへの F11 入力では Chrome の全画面に切り替わらなかった。そこで、テストで起動した Chrome のプロセスと非表示ウィンドウを限定して、Windows の F11 キー押下・解放メッセージを送った。Chrome が自ら `windowState: fullscreen` に切り替わり、`display-mode: fullscreen` が真、`document.fullscreenElement` が空になった。`report.json` の `nativeF11` と `F11` に記録。 |
| Fullscreen API | ゲームの歯車 → グラフィック → 全画面ボタンを押した。各撮影時に `document.fullscreenElement` が設定されていることを確認した。 |
| 100・125・150 % | Ctrl と + のキー入力ではヘッドレスの拡大率が変わらなかった。そこで、画面画素数を倍率で割って整数に丸めた CSS 表示領域と、同じ倍率の deviceScaleFactor を指定した。Chrome の実際のズームメニューは未確認。 |
| Esc の案内帯 | ブラウザーが重ねる帯はページキャプチャに入らない。検査用に画面上中央 440 × 72 CSS px を予約し、主要項目の矩形と重ならないことを確認した。実機の帯の長さ・高さ・表示時間は未確認。 |

## 画像と測定値

[撮影一覧](../logs/33/sizes/index.html) から各画像を開ける。[測定記録](../logs/33/sizes/report.json) に実際の CSS 表示領域、画素寸法、機能ごとの全画面状態、主要部品の座標、スクロール量を保存した。下表は CSS px。各欄は「幅 × 高さ ／ 計画本文を下端までスクロールした量」を示す。

| 画面の指定 | 100 % | 125 % | 150 % |
|---|---|---|---|
| 1280 × 720 | 1280 × 720 ／ 83 | 1024 × 576 ／ 501 | 853 × 480 ／ 2999 |
| 1366 × 768 | 1366 × 768 ／ 54 | 1093 × 614 ／ 178 | 911 × 512 ／ 2967 |
| 1920 × 1080 | 1920 × 1080 ／ 161 | 1536 × 864 ／ 128 | 1280 × 720 ／ 83 |
| 2560 × 1440 | 2560 × 1440 ／ 176 | 2048 × 1152 ／ 167 | 1707 × 960 ／ 147 |

表示領域を整数化するため、150 % のうち幅 1366、2560 指定の PNG はそれぞれ幅 1367、2561 画素になった。画像の切り取りや拡縮はしていない。

4 サイズ × 3 倍率 × 2 種類の全画面 × 3 場面、計 72 件すべてで主要部品が画面内に収まった。有効なボタンの中央を別の要素が覆う箇所、検査対象パネルの横にはみ出す箇所、上中央の予約領域への重なりは 0 件。計画画面では本文の先頭と末尾で「打ち上げ」の位置が同じであることも確認した。長い計画や設備一覧は内部で縦にスクロールして読む。

さらに CSS 表示領域 853 × 480 で、計画画面を経由せず「打ち上げ」から開始した。「レゴリス」「焼結材」の初出説明が順に現れ、手ほどき・時計・操作ボタンと重ならないこと、表示を消すキーで説明も隠れること、説明済みの語にポインターを置くと再表示し、電力を開くと隠れることを確認した。

同じ最小サイズの [電力](../logs/33/sizes/api-1280x720-150-power.png) と [優先順位と時間割](../logs/33/sizes/api-1280x720-150-schedule.png) でも、両方の全画面で横のはみ出しはなく、閉じるボタンと画面切り替えが押せた。縦に収まらないグラフ、配線図、回路のリストは窓の内側でスクロールする。

| 全画面 | 最初の画面 | 計画 | 着陸直後 |
|---|---|---|---|
| Chrome F11 | [12 枚](../logs/33/sizes/review-window-title.png) | [12 枚](../logs/33/sizes/review-window-plan.png) | [12 枚](../logs/33/sizes/review-window-hud.png) |
| Fullscreen API | [12 枚](../logs/33/sizes/review-api-title.png) | [12 枚](../logs/33/sizes/review-api-plan.png) | [12 枚](../logs/33/sizes/review-api-hud.png) |

## 再実行

作業ルートで通常版をビルドしてから、PowerShell で以下を実行する。最後のコマンドは `tests/shot.py` による一覧撮影。個々の PNG は指定した拡大率を保つため、同じ Chrome セッションの `Page.captureScreenshot` で取得する。

```powershell
$env:PW_CHANNEL='chrome'
python tests/sizes33.py --quick --panels
python tests/sizes33.py --terms
python tests/sizes33.py --review
```
