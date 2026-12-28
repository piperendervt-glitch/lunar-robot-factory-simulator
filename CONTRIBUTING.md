# Contributing

Bug reports, ideas and pull requests are welcome, in English or Japanese.

## Report a bug

Open an issue with the browser and its version, the graphics card, the realism setting, what you did, what you expected and what happened. A screenshot helps. If the problem needs a developed base, say which start on the title screen shows it.

## Run and build

The game itself needs no install: save the page from the [Releases](https://github.com/piperendervt-glitch/lunar-robot-factory-simulator/releases) and open it in Chrome. To change it, use **Node.js 24**. On Node.js 22 the game builds and runs the same way, but `npm test` stops at `tests/balance.mjs`, because recorded times differ by up to 0.3 s there. `tests/pace44-replay.mjs` fails for a similar reason.

```sh
npm ci
npm run build                   # writes play/LunarRobotFactorySimulator.html
node tests/physics.mjs          # one test on its own
npm test                        # everything, well over 15 minutes
```

The [code guide](docs/code-guide.md) explains how the source is laid out and which tests fit which change. Most files in `tests/` run on their own, so start with the ones near your change. The `.py` files are browser tests for Python Playwright.

## Rules for the simulation

- Every mechanism answers three questions: what moves it, where its power comes from, and who made its parts. Nothing appears or joins by itself.
- The world does not balance itself for the player. If a base is not level, it tilts.
- A new number needs a source, or the word "assumption" next to it in `MODEL.md`.
- Add a repeatable test for a change to the simulation, with the expected number worked out by hand.
- Do not commit the built page. `play/` is ignored by git.

## Publish a version

The page goes only into the GitHub Releases, where one file may be up to 2 GiB.

1. Raise `version` in `package.json` and `package-lock.json`, and the version and download links in `README.md`, `README.ja.md`, `docs/manual.md` and `docs/manual.ja.md`.
2. Merge to `main`, then run `npm ci`, `npm run build` and `npm test` there.
3. `gh release create v<version> play/LunarRobotFactorySimulator.html --target main --prerelease --title <version> --notes-file <notes>`

## 日本語

不具合の報告、提案、プルリクエストは日本語でも歓迎します。報告には、ブラウザーと版、グラフィックボード、現実度の設定、行った操作、期待した結果と実際の結果を書いてください。開発には Node.js 24 を使います。ソースの読み方は[ソースコードの案内](docs/code-guide.ja.md)にあります。シミュレーションを変えるときは、手計算した値と比べるテストを加え、新しい数値には出典か「仮定」の表示をつけてください。
