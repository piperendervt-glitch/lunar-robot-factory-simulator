# 重機を使う

「機体」→「重機」を開きます。地図ではドラッグで移動し、ホイールで拡大・縮小します。数字を直接入れることもできます。X は東、Y は北が正です。

1. **作る**　作る物と部材の出所を選び、地図で組み立て場所の中心を押します。重工場の床は東西18 m、南北12 m。北の積み下ろし口まで基地から100 m以内に収め、東の砂の受け口と周囲の通路を空けます。「組み立てを指示」で注文し、「補給便」で輸入品の在庫、輸送中の数、不足を確認します。表示する工期は部品と電力の待ち時間を、輸入品の代金は打ち上げ費用を除きます。
2. **一覧と操業**　完成した重工場を選び、基地の原料と量を決めて「基地から運ぶ」を押します。掘削機からも受け取れます。砂が届いたら処理量を入れて「電解を始める」を押します。金属が8,400 kgたまったら用途を「大型掘削機」にして「部材を作る」を押します。加工後、「作る」でこの重工場を部材の出所に選びます。基地の金属加工も使えます。
3. **土工の指示**　完成した掘削機を選び、掘る形と地表からの深さを指定します。地図で中心、縁か角、砂を降ろす場所の順に押します。斜路は北ほど深くなります。土手なら高さと斜面の角度を決めます。重工場や発電所の箱にも降ろせます。量、往復回数、電力量、降ろせる量を見てから「土工を指示」を押します。日数は傾斜、充電、停止で変わります。道幅や障害物も確認してください。衝突すると故障し、荷を降ろせなくなると止まります。
4. **充電と点検**　基地か発電所の接続箱から15 m以内に停車し、「ここで充電」を押します。最大60 kWです。「往復ごとに充電する」を選ぶと、次の往復の前に指示を受けた位置に戻ります。その位置で充電できない場合は基地の (0, 12) に戻ります。点検には空いたローバーを機体中心から4 m以内に止めます。故障の修理には充電できる場所と予備品2 kgも必要です。
5. **自分で運転**　「一覧と操業」で掘削機を選びます。外から見るには「位置を見る」、運転席に移るには「自分で運転」を押します。初期設定では WASD か矢印で走り、キーを離すと減速します。「ドラムを下ろす」を押し、E で掘ります。Z で砂を降ろします。回転は同じキーか「回転を止める」で止まります。Esc で運転を終えます。地球からは指示と報告の両方が遅れます。

**出発の前に**　運転席と指示画面で「前の空き」「後ろの空き」を確かめます。これは今の向きのまま直進して接触するまでの距離です。30 mまで調べます。点線の円はその場で回る時に車体とドラムが通る範囲です。地図にも同じ円が出ます。左右に回した時の最初の接触角度、ぶつかる部位と相手を赤字で示します。指示では最初の目的地で向きを合わせるまでの警告も読みます。相手の移動、止まるまでに進む距離、通信の遅れは含みません。警告が出ても操作や指示はそのまま実行されます。

# Using heavy equipment

Open **Fleet → Heavy equipment**. Drag the map to pan and use the wheel to zoom. You can also type coordinates. Positive X points east and positive Y points north.

1. **Build** — Choose the machine and parts source, then click the centre of the assembly site. The workshop floor measures 18 m east–west by 12 m north–south. Keep its north loading point within 100 m of the base and leave room to reach the soil inlet on the east side. Select **Order construction**. Open **Supply flight** to check stock, deliveries and shortages. Site time excludes waits for parts and power. Parts cost excludes launch fees.
2. **Fleet & workshop** — Select a finished workshop. Choose the material and mass, then **Haul from base**. Excavators can also deliver soil. Once it arrives, set the batch mass and choose **Start electrolysis**. With 8,400 kg of metal, select **Large excavator** and **Make parts**. When ready, select this workshop as the source under **Build**. The base metalworks can also supply parts.
3. **Earthworks** — Select a completed excavator. Set the shape and depth below the surface. Click the centre of the cut, its rim or corner, then the unloading point. A ramp deepens northward. Set the height and slope for a berm, or send soil to a workshop or solar park bin. Check the mass, trips, energy and receiving capacity before choosing **Send work order**. Allow time for slopes, charging and stops. Check clearances yourself. Collisions can damage the machine and a full destination stops unloading.
4. **Charging and service** — Stop within 15 m of the base or a solar park connection and choose **Connect here** for up to 60 kW. With **Recharge on each trip**, the excavator returns to the spot where it received the order before the next trip. If that spot was out of range, it returns to (0, 12) at the base. Park an idle rover within 4 m of the machine centre to inspect it. Repairs also need a nearby charging point and 2 kg of spares.
5. **Drive** — In **Fleet & workshop**, select the excavator and choose **View** to watch it from outside or **Drive** for the cab. With default bindings, drive with WASD or the arrows and release to slow down. Choose **Lower drums**, then E to dig or Z to unload. Press the same key again or select **Stop drums**. Esc ends the drive. Commands and reports both take time to travel between Earth and the Moon.

**Before moving** — Check **Ahead** and **Behind** in the cab or order view for the distance to first contact, up to 30 m. The dashed circle on the diagram and map shows the area swept by a pivot. Red text gives the first contact angle on each side and identifies what the drum or chassis would hit. Check the warning for the first leg of an order, including the turn at the destination. These estimates use the last reported positions and exclude braking, communications delay and movement of other vehicles. Warnings still allow you to move or send an order.
