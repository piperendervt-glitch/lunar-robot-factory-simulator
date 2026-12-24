# Contributing

Bug reports, ideas and pull requests are welcome, in English or Japanese.

## Report a bug

Open an issue with the browser and its version, the graphics card, the realism setting, what you did, what you expected and what happened. A screenshot helps. If the problem needs a developed base, say which start on the title screen shows it.

## Run and build

The game itself needs no install: open `play/LunarRobotFactorySimulator.html` in Chrome. To change it, use **Node.js 24**. The rules are the same on Node.js 22, but one recorded comparison (`tests/pace44-replay.mjs`) gives a different hash there.

```sh
npm ci
npm run build                   # writes play/LunarRobotFactorySimulator.html
node tests/physics.mjs          # one test on its own
npm test                        # everything, well over 15 minutes
```

Most files in `tests/` run on their own, so start with the ones near your change. The `.py` files are browser tests for Python Playwright.

## Rules for the simulation

- Every mechanism answers three questions: what moves it, where its power comes from, and who made its parts. Nothing appears or joins by itself.
- The world does not balance itself for the player. If a base is not level, it tilts.
- A new number needs a source, or the word "assumption" next to it in `MODEL.md`.
- Add a repeatable test for a change to the simulation, with the expected number worked out by hand.
- Commit the rebuilt `play/LunarRobotFactorySimulator.html` together with the source change.

## 日本語

不具合の報告、提案、プルリクエストは日本語でも歓迎します。報告には、ブラウザーと版、グラフィックボード、現実度の設定、行った操作、期待した結果と実際の結果を書いてください。開発には Node.js 24 を使います。シミュレーションを変えるときは、手計算した値と比べるテストを加え、新しい数値には出典か「仮定」の表示をつけてください。
