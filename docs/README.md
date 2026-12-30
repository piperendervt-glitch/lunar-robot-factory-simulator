# Documents / 文書の案内

Start with the player guide, or with the code guide to change the game. Everything below the table is a development record, mostly in Japanese. A number such as 依頼42 is the order in which the work was requested.

遊ぶ方は「遊び方の手引き」、ソースを読む方は「ソースコードの案内」からご覧ください。表の下は開発の記録です。「依頼42」などの番号は、作業を頼まれた順番です。

| | English | 日本語 |
|---|---|---|
| Player guide | [manual.md](manual.md) | [manual.ja.md](manual.ja.md) |
| Code guide: where to start, physics models, files, tests | [code-guide.md](code-guide.md) | [code-guide.ja.md](code-guide.ja.md) |
| World model, formulas and assumptions | [MODEL.md](../MODEL.md) (partly Japanese) | [MODEL.md](../MODEL.md) |
| Hand-over: state of the work, what is left, rules, how the work is done, the repository | (Japanese only) | [handover/README.md](handover/README.md) |
| For coding agents | | [AGENTS.md](../AGENTS.md) |

## Development records / 開発の記録

- **Screens and controls / 画面と操作**: [かんたんと詳細の画面](screens92.md), [おまかせと詳細操作](easy60.md), [課題モード](challenge89.md), [地球の試験場](earth90.md), [ローバーの実機試験と遠隔操作](rover91.md), [管制室に聞く](guide59.md), [操作の早見表](controls42.md), [時間の進み方](live57.md), [用語](wording35.md)
- **Building and logistics / 建設と物流**: [結合ロボット、離れたフレーム、荷の受け渡し](ground61.md), [種工場](seed50.md), [月の核分裂炉](nuclear80.md), [核融合とヘリウム3](fusion81.md), [マスドライバー](driver43.md), [最初の建設](build36.md)
- **Rovers / ローバー**: [構成と選び方](rover38.md), [遠出と給電](range36.md), [滑り](slide42.md), [掘った跡](surface36.md), [不整地の測量：ミミズ型ロボットと塔（依頼書。コードは別のブランチ）](mapping100.md)
- **Ryugu / リュウグウ**: [遠征](ryugu41.md), [実測の形](ryugu46.md), [岩と地面](ryugu48.md)
- **Graphics and sound / 描画と音**: [写実の描画](photo49.md), [レイトレーシング](ray54.md), [VR の影](vr60.md), [VR で月面を歩く体験版](vr63.md), [ヘルメットの中の息](breath64.md), [宇宙服の形](suit62.md), [宇宙服の布と材質](suit82.md), [宇宙服の汚れ](suit83.md), [宇宙服の兜](suit84.md), [宇宙服の人体比率](suit85.md), [貨物用着陸機](lander85.md), [音源表](audio-list.md)
- **VR and the visit / VR と体験版**: [VR での歩き方](walk86.md), [約 13 年後の基地を歩く体験版](visit87.md), [連絡艇で月面基地に着く体験版](arrival96.md), [見学の記録（動きとマイク）](record88.md), [連絡艇 S04](shuttle99.md), [体験版のフォトリアル化（1〜8 番の記録と、残りの指示書）](handover/photoreal.md), [Quest 3 の実機テスト](handover/quest3-test.md), [VR の中で修正依頼を残す](debug66.md), [デバッグ用セーブと試験項目](checks96.md)
- **Projected base / 将来の基地**: [基地と見学](future72.md), [資材、電力、工期の見積もり](future-estimate.md), [大型の機械と施設の引き継ぎ](heavy-later.md)
- **Reviews and speed / 点検と速さ**: [システム全体](review58.md), [画面と操作](review56.md), [描画と計算の速さ](perf57.md), [性能を保ちながらフォトリアル品質を上げる検討](handover/study.md)

Links to `logs/` in these records point to screenshots and test output kept on the development computer. They are not in this repository.

記録の中の `logs/` へのリンク先は、開発用パソコンに残した画像と測定結果です。このリポジトリには入っていません。

## Every record / 全部の記録

All development records in `docs/`, by request number. The list above picks the ones to start from.

`docs/` にある開発の記録の全部を、依頼の番号順に並べた物です。上の一覧は、その中から、入口になる物を選んでいます。番号の無い物は、終わりにまとめました。古い記録には、今は変わっている所があります。今の動きは、コードと、新しい番号の記録が正しい方です。

| 依頼 | 文書 | 題 |
|---|---|---|
| 29 | [port29.md](port29.md) | 依頼 29 A 宇宙港 |
| 30 | [compute30.md](compute30.md) | 依頼30 地球での計算と月面での分業 |
| 30 | [deep30.md](deep30.md) | 依頼 30 月産の金属殻、地下の町、地球との分業 |
| 30 | [safety30.md](safety30.md) | 受け入れ点検と居住区の使い分け |
| 30 | [view30.md](view30.md) | 依頼30 圧力殻と地下区画の近景・内部見学 |
| 31 | [crew31-results.md](crew31-results.md) | 365日の安全試験結果 |
| 31 | [crew31.md](crew31.md) | 居住区の標示と個人線量 |
| 31 | [driver31.md](driver31.md) | 依頼31 高架の構造予測と射出の反力 |
| 31 | [flow31.md](flow31.md) | 依頼 31 通しの確認と手直し |
| 31 | [lines31.md](lines31.md) | 依頼31 配管と開閉器の手直し |
| 31 | [perf31.md](perf31.md) | 依頼31 後半基地での負荷測定 |
| 31 | [scenes31.md](scenes31.md) | 標準初便から地下居住まで |
| 31 | [through31.md](through31.md) | 初便からの達成契約 |
| 33 | [haul33.md](haul33.md) | 依頼 33 最初の材料と運搬の教示 |
| 33 | [viewport33.md](viewport33.md) | 全画面と拡大表示の検査 |
| 34 | [cinema34.md](cinema34.md) | 初便の空と撮影 |
| 34 | [mission34.md](mission34.md) | 依頼 34 初便から最初の月産部材まで |
| 34 | [surface34.md](surface34.md) | 依頼 34 電力と最初の往復 |
| 34 | [through34.md](through34.md) | 依頼 34 教示から全契約への通し検査 |
| 35 | [atlas35.md](atlas35.md) | 月面地図と測量範囲の移動 |
| 35 | [dig35.md](dig35.md) | 依頼35 刃先が通る範囲、溝と横こぼれ |
| 35 | [flight35.md](flight35.md) | 初便の出来事、飛行経路と建設の初回描画 |
| 35 | [playtest-2026-12-20b.md](playtest-2026-12-20b.md) | 依頼35 月面を自分で調べて動かす |
| 35 | [through35.md](through35.md) | 依頼35 入門での全契約の通し試走 |
| 35 | [wording35.md](wording35.md) | 月面の操作と用語 |
| 36 | [build36.md](build36.md) | 依頼36 初めての建設と実操作の記録 |
| 36 | [playtest-status36.md](playtest-status36.md) | 依頼36 2回のプレイ感想を現在の版で確認 |
| 36 | [range36.md](range36.md) | 依頼36 月面を走って確かめたこと |
| 36 | [screens36.md](screens36.md) | 依頼 36 画面の点検 |
| 36 | [surface36.md](surface36.md) | 依頼36 掘った跡を確かめる |
| 37 | [rover37-view.md](rover37-view.md) | 依頼 37 ローバーの外形と実走画像 |
| 37 | [rover37.md](rover37.md) | ローバーの構成と航続距離 依頼37 |
| 38 | [rover38-config.md](rover38-config.md) | 同じ便で構成の違うローバーを送る |
| 38 | [rover38-hands.md](rover38-hands.md) | 永久影へ送って、電池の減りと救出を確かめる |
| 38 | [rover38-levels.md](rover38-levels.md) | 依頼38 標準・現実での確認 |
| 38 | [rover38-search.md](rover38-search.md) | 依頼38 同じ仕事でローバーを比較する |
| 38 | [rover38.md](rover38.md) | 依頼38 永久影での待機と救出、便ごとのローバーの選択 |
| 39 | [ryugu39.md](ryugu39.md) | リュウグウへの遠征 依頼39 |
| 40 | [ryugu-view40.md](ryugu-view40.md) | リュウグウの地図と視点 依頼40 |
| 40 | [ryugu40.md](ryugu40.md) | 依頼40 リュウグウの全体を移動する |
| 40 | [start40.md](start40.md) | 発展した基地と送り出しの準備 |
| 40 | [world40.md](world40.md) | 依頼40 リュウグウの形、日照、移動 |
| 41 | [ryugu-clock41.md](ryugu-clock41.md) | 依頼 41 リュウグウでの時刻、届いた報告と飛行の高さ |
| 41 | [ryugu41-craft.md](ryugu41-craft.md) | 依頼41 リュウグウへ送る機体の比較 |
| 41 | [ryugu41-pods.md](ryugu41-pods.md) | リュウグウから月へ届いた密閉容器 |
| 41 | [ryugu41-wording.md](ryugu41-wording.md) | リュウグウに関わる日本語と英語 |
| 41 | [ryugu41.md](ryugu41.md) | 依頼41 リュウグウへの行き方、機体と帰還 |
| 42 | [controls42.md](controls42.md) | 依頼42 月面の操作と検証記録 |
| 42 | [ryugu42.md](ryugu42.md) | 依頼42 遠征の計画と視点 |
| 42 | [slide42.md](slide42.md) | 月面で車輪を止めたまま滑ると何が起きるか |
| 42 | [time42.md](time42.md) | 早送りと完了の知らせ（依頼42） |
| 43 | [driver43-terrain.md](driver43-terrain.md) | 依頼43 測量で見つかった線形と支えの計算 |
| 43 | [driver43.md](driver43.md) | 依頼43 マスドライバーを建てて大きくする |
| 44 | [haul44.md](haul44.md) | 依頼 44・0 補給着陸機の脇で止まった工事 |
| 44 | [pace44.md](pace44.md) | 依頼 44・A 走行中の早送り |
| 44 | [starts44.md](starts44.md) | 依頼 44・B タイトルから遊べる 4 つの基地 |
| 45 | [icons45.md](icons45.md) | 依頼45 絵と名前で選ぶ建設・生産・補給 |
| 46 | [ryugu46-starts.md](ryugu46-starts.md) | 依頼46 上空の出発点と試料の回収 |
| 46 | [ryugu46.md](ryugu46.md) | 依頼46 リュウグウの実測地形 |
| 47 | [luna47.md](luna47.md) | 依頼47 波で判定する板の実験室 |
| 48 | [ryugu48.md](ryugu48.md) | リュウグウの岩と地面 依頼48 |
| 49 | [photo49.md](photo49.md) | 写実の描画と比較 |
| 50 | [seed50.md](seed50.md) | 依頼 50 工場を増やす仕組み（種工場）の設計と試走 |
| 51 | [material51.md](material51.md) | 依頼51 月面の機体と設備の材質 |
| 52 | [weather52.md](weather52.md) | 写実の砂ぼこりと使用の跡 |
| 54 | [ray54.md](ray54.md) | レイトレーシング（WebGPU の計算シェーダーと BVH） |
| 55 | [seed55.md](seed55.md) | 工場を増やす機能の体験版と案内 |
| 56 | [review56.md](review56.md) | 依頼56 画面と操作の点検 |
| 57 | [live57.md](live57.md) | 依頼57 画面を開いている間も時間を進める |
| 57 | [perf57.md](perf57.md) | パフォーマンス最適化 57 |
| 58 | [review58.md](review58.md) | 依頼58 システム全体の見直し |
| 59 | [guide59.md](guide59.md) | 依頼59 管制室に聞く |
| 60 | [easy60.md](easy60.md) | 依頼60 おまかせと詳細操作 |
| 60 | [vr60.md](vr60.md) | VR の影をレイトレーシングで描く |
| 61 | [ground61.md](ground61.md) | 依頼61 運ぶ・建てる・載せる・受け取る、の担い手をはっきりさせる |
| 62 | [suit62.md](suit62.md) | 船外活動の宇宙服 |
| 63 | [vr63.md](vr63.md) | VR で月面を歩く体験版 |
| 64 | [breath64.md](breath64.md) | ヘルメットの中の息 |
| 65 | [film65.md](film65.md) | 映画のような絵作り（写実） |
| 66 | [debug66.md](debug66.md) | 開発者モードで月面に修正依頼を残す |
| 67 | [park67.md](park67.md) | 34 m の太陽光発電所 |
| 68 | [heavy-production68.md](heavy-production68.md) | 重工場と大型掘削機の部品・組み立て |
| 68 | [heavy-ui68.md](heavy-ui68.md) | 重機を使う |
| 68 | [heavy-view68.md](heavy-view68.md) | 重工場と大型掘削機の描画、写真の点検 |
| 68 | [heavy68.md](heavy68.md) | 重工場と大型掘削機 |
| 69 | [heavy69.md](heavy69.md) | クレーン、六脚運搬機、舗装機 |
| 70 | [heavy70.md](heavy70.md) | 大きな宇宙港 |
| 71 | [heavy71.md](heavy71.md) | 人が住む月面基地 |
| 71 | [photo71.md](photo71.md) | 低い太陽の下で見る月面 画質の第2ラウンド |
| 72 | [driver72.md](driver72.md) | 太いマスドライバー |
| 72 | [future-port72b.md](future-port72b.md) | 見学で見る着陸場、貯蔵設備、通信塔 |
| 72 | [future72.md](future72.md) | 約13年後の基地を見学する |
| 74 | [photo74.md](photo74.md) | 月の土、靴跡と太陽のまぶしさ |
| 75 | [photo75.md](photo75.md) | 断熱箔と基地の外装 依頼75 |
| 80 | [nuclear80.md](nuclear80.md) | 月の核分裂炉 |
| 81 | [fusion81.md](fusion81.md) | 核融合とヘリウム3 |
| 82 | [suit82.md](suit82.md) | 82・82b・82c・82d・82e 船外活動の宇宙服 |
| 83 | [suit83.md](suit83.md) | 宇宙服 布に残った灰と船外活動中の砂 |
| 84 | [suit84.md](suit84.md) | 84e 金の面の奥に見える顔 |
| 85 | [lander85.md](lander85.md) | 貨物用着陸機 L27 |
| 85 | [suit85.md](suit85.md) | 85・85b 宇宙服の人体比率と首・肩の仕立て |
| 86 | [walk86.md](walk86.md) | VR での歩き方 |
| 87 | [visit87.md](visit87.md) | VR 体験版：約 13 年後の基地を歩く |
| 88 | [record88.md](record88.md) | VR 体験版の記録：動きとマイク |
| 89 | [challenge89.md](challenge89.md) | 課題モード |
| 90 | [earth90.md](earth90.md) | 地球の試験場 |
| 91 | [rover91.md](rover91.md) | ローバーの実機試験・遠隔操作・結果の反映 |
| 92 | [screens92.md](screens92.md) | 依頼92 画面を「かんたん」と「詳細」に分け直す |
| 96 | [arrival96.md](arrival96.md) | VR 体験版：連絡艇で月面基地に着く |
| 96 | [checks96.md](checks96.md) | 依頼96 試験項目をデバッグ用セーブデータとしてゲームに入れる |
| 99 | [shuttle99.md](shuttle99.md) | 連絡艇 S04 |
| | [audio-list.md](audio-list.md) | 月面管制の音源表 |
| | [driver-estimate.md](driver-estimate.md) | 脱出線の総量と公開課題の試算 |
| | [driver-physics.md](driver-physics.md) | 電磁マスドライバーの線形と電力 |
| | [experiment-model.md](experiment-model.md) | 実験値の世界の試験条件 |
| | [future-bounce.md](future-bounce.md) | 日陰の車を下から照らす地面 |
| | [future-estimate.md](future-estimate.md) | 見学する基地の見積もり |
| | [heavy-later.md](heavy-later.md) | これから造る大きな機械と施設 |
| | [heavy-machines.md](heavy-machines.md) | 4台の重機の形 |
| | [playtest-2026-12-20.md](playtest-2026-12-20.md) | プレイ感想への対応 2026 年 12 月 20 日 |
| | [port-view.md](port-view.md) | 依頼29 宇宙港とマスドライバーの表示と検査 |
| | [ryugu-orbit.md](ryugu-orbit.md) | 太陽を回る往復の軌道と通信 |
| | [ryugu-surface.md](ryugu-surface.md) | リュウグウの表面と作業 |
| | [ryugu-view.md](ryugu-view.md) | リュウグウ遠征の視点、地形、測光 |
| | [scan.md](scan.md) | 月面の素材と石 / Surface scans and lunar samples |
| | [voice-todo.md](voice-todo.md) | 管制官の収録表 依頼42 |
