# 依頼 36　画面の点検

> `logs/` へのリンク先は開発用パソコンに残した測定記録と画像で、このリポジトリには入っていません。 / Links to `logs/` point to test records kept on the development computer. They are not in this repository.

[建設の新旧画面と操作](build36.md)・[採掘の前後](surface36.md)・[地図と遠出](range36.md)・[2回のプレイ感想への対応](playtest-status36.md)

着陸直後の同じ入門の世界で22画面を開き、Chrome の 1280 × 720 で撮影した。旧は依頼 36 の作業前、新は今回の日本語版。英語も同じ設定で撮影した。中盤以降の7画面を含めて計87枚。各行のリンクで画像を開ける。

日英2言語と幅1280・390・320 pxを組み合わせた初期表示の検査は、[132件すべて合格](../logs/build36/panels36.log)。表示後に詳細を開く操作も確認した。

初めて開いたときの主操作は 3 つ以内にした。「閉じる」「戻る」と、内容を展開するだけの見出しは含めていない。見出しはクリックまたは Enter・Space で開閉できる。入力で同じ画面を描き直すときは、開いていた項目を保つ。

|画面|直した点|残したものと使い道|画像|
|---|---|---|---|
|生産|採掘・ふるい・焼結炉の在庫、毎時の量、止まっている理由を表示。各機械を押すと操作画面へ移る。|組立・建設の進み具合は冒頭に残し、材料の内訳・製造・運搬経路は必要時に開く。|[旧](../logs/screens36/before/production.png)・[新](../logs/screens36/after/production.png)・[英語](../logs/screens36/after-en/production.png)|
|機体|各機体の動きと電源、採掘ローバーの積載量を先に表示。配車の並べ替えと取り消しを動詞に変更。|位置・摩耗・操作は機体別に開く。未送信の指示は配車で確認してから送れる。|[旧](../logs/screens36/before/fleet.png)・[新](../logs/screens36/after/fleet.png)・[英語](../logs/screens36/after-en/fleet.png)|
|地球|補給便の有無と残高、基地との通信状態を表示。補給便・契約・知らせへ移れる。|便ごとの費用や搭載品は過去の発注と見比べられるように記録に残した。|[旧](../logs/screens36/before/earth.png)・[新](../logs/screens36/after/earth.png)・[英語](../logs/screens36/after-en/earth.png)|
|運営|残高、精密機器の個数、交換部品の重さ、便の所要時間を明記。電力・地球・契約を上に置いた。|居住、輸送、設備、計算の分担などは目的別に開く。住民への警告があれば件数を表示する。|[旧](../logs/screens36/before/ops.png)・[新](../logs/screens36/after/ops.png)・[英語](../logs/screens36/after-en/ops.png)|
|電力|発電の余り・不足を区別し、消費電力と需要、電池の容量と残量を単位つきで表示。|「いま」「24 時間」「配線」の切替を維持。今の電力を使っている機械を追えるようにした。|[旧](../logs/screens36/before/power.png)・[新](../logs/screens36/after/power.png)・[英語](../logs/screens36/after-en/power.png)|
|契約|入金済みの件数、受取総額、ふるい分け済みの量を先に表示。全 53 件を 7 分野に分けた。|分野を開くと個別条件と金額が分かる。契約はどれからでも確認できる。|[旧](../logs/screens36/before/contracts.png)・[新](../logs/screens36/after/contracts.png)・[英語](../logs/screens36/after-en/contracts.png)|
|補給便の計画|費用と積み荷、上段の行き先、着陸地点と危険の予測を発注前に確認。数量を「増やす」「減らす」に変更。|着陸機、積み荷、着陸地点、衝突探査は別々に開く。発注に必要な条件と危険の表示は閉じても読める。|[旧](../logs/screens36/before/supply.png)・[新](../logs/screens36/after/supply.png)・[英語](../logs/screens36/after-en/supply.png)|
|設定|使用言語と文字の大きさ、言語変更・画質・次回の映像をまとめた。|音量、字幕の説明と文字サイズ、地形の測量範囲と仮定は見出しから開く。|[旧](../logs/screens36/before/settings.png)・[新](../logs/screens36/after/settings.png)・[英語](../logs/screens36/after-en/settings.png)|
|手引き|K から周辺と今できることを調べられる。操作・物流・居住などの手引きと用語集を項目別にした。|周辺を調べたあとの行き先の指示は任意。分野ごとの操作や作業条件は自由に参照できる。|[旧](../logs/screens36/before/guide.png)・[新](../logs/screens36/after/guide.png)・[英語](../logs/screens36/after-en/guide.png)|
|通知（知らせ）|直近の知らせを押して対象を確認。何もないときは何が記録されるかを説明。|以前の知らせは新しい順。事故と指示の記録、時間を 1 倍に戻す条件を残した。|[旧](../logs/screens36/before/notices.png)・[新](../logs/screens36/after/notices.png)・[英語](../logs/screens36/after-en/notices.png)|
|実験ノート|実験の目的、測定値の影響範囲、端末内保存を明記。配線と安全の確認から測定値の比較へ進める。|回路図、単位、測定手順と換算の限界は実験ごとに読める。書き出しは従来の 2 形式。|[旧](../logs/screens36/before/experiment.png)・[新](../logs/screens36/after/experiment.png)・[英語](../logs/screens36/after-en/experiment.png)|
|遅延と予測の比較実験|平地での平均位置誤差を cm で表示。各予測法の名前を動きが分かる表現に変更。|場面別の誤差表と試験条件は再現・比較のために残した。|[旧](../logs/screens36/before/delay.png)・[新](../logs/screens36/after/delay.png)・[英語](../logs/screens36/after-en/delay.png)|
|検出・継電器|位置測定と焼結炉の非常停止が実施済みかを表示。製造ラインの状態と区別した。|設備・材料、試験回路、製造指示、交換を別に開く。実験ノートから実測値を比較できる。|[旧](../logs/screens36/before/elements.png)・[新](../logs/screens36/after/elements.png)・[英語](../logs/screens36/after-en/elements.png)|
|コア制御|モーターの位置合わせの実施状況、鉄心の選択と試験の関係を表示。|制御器の消費電力と周期は部品選択に必要なので試験回路の比較表に残した。|[旧](../logs/screens36/before/core.png)・[新](../logs/screens36/after/core.png)・[英語](../logs/screens36/after-en/core.png)|
|磁気増幅|電力調節の実施状況と、変換器の取付先や負荷の選択を説明。|制御電流や損失は試験回路を開いて確認できる。操作や配線を自動化しない。|[旧](../logs/screens36/before/amp.png)・[新](../logs/screens36/after/amp.png)・[英語](../logs/screens36/after-en/amp.png)|
|越冬の見通し|基地の発電と蓄電を冒頭に置き、現在の条件で 1 年分を試算できる。|日照地図、貯蔵、仮定の比較や記録は別途開く。測量地点や版は試算の条件をたどれるようにした。|[旧](../logs/screens36/before/winter.png)・[新](../logs/screens36/after/winter.png)・[英語](../logs/screens36/after-en/winter.png)|
|年間の取り組み|原子炉の状態、記録の開始、発電を止めた場合の電力予測を表示。未実装の候補を外した。|越冬の記録条件は自由に確認できる。射出量とチップの使用量は別々に開く。|[旧](../logs/screens36/before/annual.png)・[新](../logs/screens36/after/annual.png)・[英語](../logs/screens36/after-en/annual.png)|
|居住・住民|人数、帰還船、研究収入と安全の警告を表示。滞在中は緊急帰還を見える位置に置いた。|有人便の計画、勤務・備蓄、調査や船外活動を分けた。到着前の設備不足も調べられる。|[旧](../logs/screens36/before/people.png)・[新](../logs/screens36/after/people.png)・[英語](../logs/screens36/after-en/people.png)|
|居住区|部屋がなければ必要な設備と点検件数を案内。建設後は部屋の状態、展開率、消費電力と内圧を表示。|ハッチ操作、補修、環境の計測、見学、部屋の切替を個別に開ける。|[旧](../logs/screens36/before/rooms.png)・[新](../logs/screens36/after/rooms.png)・[英語](../logs/screens36/after-en/rooms.png)|
|着陸場の運用|舗装と空きの有無、使用中の船を表示。状態に合う作業と必要な焼結材を示す。|料金、推進剤、補給と再使用は詳細に残し、受け入れ条件と収支を確認できる。|[旧](../logs/screens36/before/port.png)・[新](../logs/screens36/after/port.png)・[英語](../logs/screens36/after-en/port.png)|
|宇宙港|有人便用と補給便用を区別。空き、補給便用着陸場の数と予定を表示した。|着陸場の整備、推進剤、軌道への販売、通路、発着枠は作業別に開く。|[旧](../logs/screens36/before/spaceport.png)・[新](../logs/screens36/after/spaceport.png)・[英語](../logs/screens36/after-en/spaceport.png)|
|射出と受け取り|未建設なら走路の用途と建設への入口を表示。建設後は目的地、荷物と危険の予測を示す。|軌道、加速条件、予測数値、履歴は詳細へ。走路の破損などの警告と発射の判断は表に残す。|[旧](../logs/screens36/before/driver.png)・[新](../logs/screens36/after/driver.png)・[英語](../logs/screens36/after-en/driver.png)|

依頼の「元素」は、現行の生産画面で `elements` が扱っている検出・継電器、コア制御、磁気増幅の 3 分野を対象にした。化学元素の独立画面は見当たらなかった。金属加工の鉄やチタンの割合は「設備・材料の在庫と電力」にある。

## 居住・輸送が進んだ基地での確認

既存の入門の実走記録 `logs/35/pass/intro/deepYear.json` を使った。606 日目で住民 4 人、走路 100 m の状態。初期状態だけでは出ない表示を同じ記録で照合した。

|画面|確かめた状態|画像|
|---|---|---|
|検出・継電器|位置測定と非常停止は実施済み。製造ライン直近の品は板ガラス。|[旧](../logs/screens36/before/late-elements.png)・[新](../logs/screens36/after/late-elements.png)・[英語](../logs/screens36/after-en/late-elements.png)|
|越冬の見通し|現在の構成の重さと費用が初期値から変わる。|[旧](../logs/screens36/before/late-winter.png)・[新](../logs/screens36/after/late-winter.png)・[英語](../logs/screens36/after-en/late-winter.png)|
|居住・住民|4 人が 365 日滞在。帰還船の整備期限と緊急帰還を表示。|[旧](../logs/screens36/before/late-people.png)・[新](../logs/screens36/after/late-people.png)・[英語](../logs/screens36/after-en/late-people.png)|
|居住区|部屋 66 の内圧、展開、消費電力と気密試験の操作を表示。|[旧](../logs/screens36/before/late-rooms.png)・[新](../logs/screens36/after/late-rooms.png)・[英語](../logs/screens36/after-en/late-rooms.png)|
|着陸場の運用|帰還機が駐機中のため、住民を扱う画面へ案内。|[旧](../logs/screens36/before/late-port.png)・[新](../logs/screens36/after/late-port.png)・[英語](../logs/screens36/after-en/late-port.png)|
|宇宙港|有人便用は使用中。補給便用は 1 か所。|[旧](../logs/screens36/before/late-spaceport.png)・[新](../logs/screens36/after/late-spaceport.png)・[英語](../logs/screens36/after-en/late-spaceport.png)|
|射出と受け取り|焼結材 10 kg の弾道輸送。走路の破損予測を詳細を閉じても表示。|[旧](../logs/screens36/before/late-driver.png)・[新](../logs/screens36/after/late-driver.png)・[英語](../logs/screens36/after-en/late-driver.png)|

## 検査の範囲

依頼の「元素」は、既存の `elements` 画面とそこから選ぶ検出・継電器、コア制御、磁気増幅を指すと解釈した。独立した化学元素の一覧画面は見当たらない。

Chrome で 22 画面 × 2 言語 × 3 幅の 132 件を確認した。初期表示の主操作は 0～3 個。運営の画面は旧版の幅 1280 px で内容が 150 px はみ出していたが、新版の初期表示では横のはみ出しがなくなった。中盤以降の 7 画面を含めて画像は 87 枚ある。

- `tests/screens36.mjs` でふるいの電源表示、全契約の条件、配車、通知の順番、詳細の再表示、画面を見るだけで世界が変化しないことを日英で確認する。
- `tests/screens36.py` は `tests/shot.py` を使って画面を開き、画像を残す。旧版は `QA_HTML=logs/before36/qa.html` で引数 `before`、新版はビルドした QA を指定して `after` と `after-en` を使う。表示の比較用に QA の画面切替と既存の実走記録を使用した。キーとマウスだけで遊ぶ検査とは別に行った。
- `tests/panels36.py` で日英の幅 1280・390・320 px の初期表示を確認する。対象は各画面と、生産の中では選択した部品分野。主操作数、画面の横幅、数値の異常、記号だけのボタンを検査し、配車の追加・取り消し、有人便への移動と戻る操作、補給便の数量変更、実験の切替も行う。
- `tests/deep30-browser.py` で居住区の冷却、計算の分担、横穴の見学を、`tests/port29-browser.py` で走路の建設、射出と受け取りを再確認した。
- 機器の操作に必要な電気・圧力・速度などの単位や専門用語は、該当する設備の詳細や比較表に残している。すべての故障、機器の組合せ、文字拡大時の表示までは網羅していない。
