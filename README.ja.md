# Lunar Robot Factory Simulator

**The realer the game, the nearer the Moon.**

月面に工場を着陸させ、次の工場をつくるロボットを生み出そう。

[English](README.md) · **0.10.0-beta.1** · [遊び方の手引き](docs/manual.ja.md) · [世界モデルと仮定](MODEL.md) · [開発に参加する](CONTRIBUTING.md)

![発展した基地。着陸船、ローバー、生産設備と建設の操作欄](docs/images/base-ja.jpg)

ブラウザーで動く、工場自動化シミュレーションゲームです。土台には月面のシミュレーションがあります。プレイヤーは地球から指示を出し、ロボットが砂を kg 単位で掘り、焼いて部品にし、機械を増やして、自分で育つ基地を目指します。太陽は 29.5 日周期で空を巡り、電力、熱、構造の負荷もそこから決まります。水平でない基地は傾き、荷重を超えたレールは壊れます。

[9分のプレイ動画を見る](https://youtu.be/gtDPajJqfw4)（YouTube）

| 着陸 | 月の夜 | 小惑星リュウグウ |
|---|---|---|
| ![地表の間近で噴射する着陸船](docs/images/landing.jpg) | ![夜の索道と着陸機。空に地球が見える](docs/images/night.jpg) | ![リュウグウの岩の間に固定した採掘ロボット](docs/images/ryugu.jpg) |

## 遊び方

1. [ゲーム本体](https://github.com/piperendervt-glitch/lunar-robot-factory-simulator/releases/download/v0.10.0-beta.1/LunarRobotFactorySimulator.html)（約 43 MB の HTML 1 個）を保存します。
2. パソコンの Chrome でファイルを開きます。インストールも登録も不要で、ゲームは通信をしません。
3. **最初の着陸から** を選びます。

3D 表示には WebGL 2 と HDR が必要です。使えない場合は理由を表示し、平面の地図に切り替えます。画質「写実」のレイトレーシングには WebGPU も必要です。初回に描画の速さを測り、画質を自動で選びます。言語は日本語と英語です。

**月面での最初の数分**

- 採掘ローバーを左クリックし、砂地を右クリックして掘ります。
- ホッパーを右クリックして砂を降ろします。
- ふるいを選んで電源を入れます。炉で焼いて部品にする細かい粒を取り出せます。

ボタンが多いと感じたら、左下の **おまかせ** でやりたい事を選んでください。次に何をするか迷ったら **管制室に聞く**（Y）を押します。金属部品、太陽電池、住民、工場の増殖、リュウグウなどは[遊び方の手引き](docs/manual.ja.md)にまとめています。

## 実測、計算、仮定

開発中のゲームであり、設計用の道具ではありません。

- **実測データ**　月の南極の地形は NASA の LRO / LOLA（20 m 格子）、リュウグウの形は「はやぶさ2」、星は輝星星表を使っています。
- **計算**　重力、車輪の滑り、日照、電力、熱、構造の負荷、軌道。`tests/physics.mjs` で手計算の値と比べています。
- **仮定**　価格、設備の効率、継手の強さ、測量より細かい地形、氷の量。それぞれの出典と仮定は [MODEL.md](MODEL.md) にあります。
- **未確認**　VR と、マイクで拾う息は、模擬のヘッドセットだけで試しています。実機では確かめていません。

開発の記録は [docs](docs/README.md) にあります。

## ソースから作る

Node.js 24 を使います。

```sh
npm ci
npm run build    # play/LunarRobotFactorySimulator.html を作る
npm test         # 全部のテスト。15 分以上かかる
```

**開発者モード**では、ミッションの複製を制限のない宇宙服で歩けます。直したい所をマウスか Quest 3 のコントローラーで指して、修正依頼を残せます。ビルド後に Windows で `start-vr-debug.cmd` を開くか、`node serve-vr.mjs 8089 --debug` を実行して [PC 内のページ](http://127.0.0.1:8089/#debug)を開きます。`debug-reports/REPORT.md` から、その時の絵と世界を参照できます。[操作とレポートの読み方](docs/debug66.md)に、ブラウザー内に保存した場合の手順もあります。

**ソースを読む方へ：**[ソースコードの案内](docs/code-guide.ja.md)に、読み始める場所、物理モデル、ファイルの役割、テストの選び方をまとめました。ブラウザーの通しテストと Windows 用ランチャーの作り方は[英語版の README](README.md#build-from-source) に載せています。不具合の報告、提案、プルリクエストを歓迎します。[CONTRIBUTING.md](CONTRIBUTING.md) をご覧ください。

## ライセンス

コード、画像、文書は [MIT License](LICENSE) です。**音声は対象外です**。`src/audio` の BGM、効果音、声（ゲームの HTML にも入っています）は ElevenLabs で作りました。このゲームの一部として配布できますが、取り出して別の用途に使うことはできません。[src/audio/LICENSE.txt](src/audio/LICENSE.txt) と、Three.js や測量データの出典をまとめた [THIRD-PARTY.txt](THIRD-PARTY.txt) をご覧ください。
