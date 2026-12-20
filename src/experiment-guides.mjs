// The console and the printable field sheets share the same diagrams and instructions.
export const pages=['lvdt','relay','core','amp']
export const translate=ja=>(en,jp)=>ja?jp:en
export const names=ja=>{
 const d=translate(ja)
 return {lvdt:d('Differential transformer','差動変圧器'),relay:d('Latching relay','保持型継電器'),
  core:d('Core memory','磁気コア記憶'),amp:d('Magnetic amplifier','磁気増幅器')}
}

const path=(p,cls='')=>'<path class="'+cls+'" d="'+p+'"/>'
const label=(x,y,s,cls='')=>'<text class="'+cls+'" x="'+x+'" y="'+y+'">'+s+'</text>'
const dot=(x,y)=>'<circle cx="'+x+'" cy="'+y+'" r="3.5" class="dot"/>'
const coil=(x,y)=>path('M'+x+' '+y+' '+('a9 9 0 0 1 18 0 '.repeat(4)),'coil')
const resistor=(x,y,r,dy=-14)=>path('M'+x+' '+y+'h8l5 -7 10 14 10 -14 10 14 10 -14 5 7h8')+label(x+33,y+dy,r)
const block=(x,y,w,s)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="40" rx="5"/>'+label(x+w/2,y+25,s)
const meter=(x,y,v)=>'<circle cx="'+x+'" cy="'+y+'" r="23"/>'+label(x,y+5,v,'meter')
const diagram={
 lvdt:d=>path('M64 54H81 M127 54H144 M210 54H302 M374 54H624V22H64V54')+
  meter(104,54,'~')+resistor(144,54,'100 Ω',27)+coil(302,54)+label(338,81,'P · 300')+
  label(104,93,'1 kHz')+label(520,45,'0.50 V rms')+
  path('M182 99H502 M182 106H502','rod')+label(575,108,d('← rod →','← 鉄棒 →'))+
  coil(202,137)+coil(402,137)+dot(279,126)+dot(397,126)+
  path('M274 137H402 M202 137H160V175H315 M474 137H516V175H361')+
  label(235,161,'S1 · 200')+label(440,161,'S2 · 200')+meter(338,175,'V~'),
 relay:d=>{
  // Rectifier cathode (bar) faces the positive terminal of each coil.
  const leg=(y,s)=>path('M93 '+y+'H153l32 -13 M185 '+y+'H237 M309 '+y+'H380 M220 '+y+'v41h42m21 0h45v-41')+
   label(170,y-23,s)+coil(237,y)+dot(220,y)+dot(328,y)+
   path('M262 '+(y+30)+'v22 M262 '+(y+41)+'l21 -11v22Z','diode')+label(246,y+34,'K')
  return path('M93 55V139 M380 55V139')+leg(55,'SET')+leg(139,'RESET')+
   label(53,104,'+V')+label(410,104,'0 V')+path('M53 84H93 M380 84H410')+
   label(506,37,'+V')+path('M506 44V74l39 13 M545 107H626V150H606 M544 150H516 M450 150H430V176')+
   resistor(450,150,'1 kΩ',26)+block(544,130,62,'LED')+label(430,193,'0 V')+
   label(471,85,'COM')+label(580,96,'NO')+label(619,142,'+')
 },
 core:d=>block(99,35,100,'+   0   −')+label(149,23,'DPDT')+
  path('M39 45H99 M39 66H99 M199 45H299 M371 45H463V104H199V65 M255 45V81H292 M378 81H414V45')+
  label(49,31,'+5 V')+label(84,87,'R')+coil(299,45)+label(335,23,'100')+
  block(292,61,86,'Z ↔ Z')+dot(255,45)+dot(414,45)+
  path('M39 66V81 M39 121V141H83 M149 141H175V172')+block(10,81,58,'Rvar')+resistor(83,141,'100 Ω')+label(175,191,'0 V')+
  label(52,163,'CH1')+dot(39,141)+path('M258 120H413 M258 126H413','rod')+
  coil(299,155)+label(335,178,'20')+path('M371 155H516 M299 155H253V188H620V155H590')+
  block(516,135,74,'CH2')+label(558,110,d('Sense','検出'))+label(617,142,'0 V'),
 amp:d=>path('M72 49H93 M139 49H181 M247 49H315 M387 49H477 M549 49H622V13H72V49')+
  meter(116,49,'~')+label(116,91,'1 kHz')+resistor(181,49,'100 Ω',31)+label(214,103,'Vᵣ')+
  coil(315,49)+coil(477,49)+dot(310,38)+dot(472,38)+label(352,72,'100')+label(514,72,'100')+
  path('M302 89H400 M302 95H400 M464 89H562 M464 95H562','rod')+
  coil(315,136)+coil(477,136)+dot(310,125)+dot(554,125)+
  path('M75 136H124 M190 136H203 M269 136H315 M387 136H477 M549 136H622V186H75 M295 136V165H389 M475 165H574V136')+
  resistor(124,136,'220 Ω',29)+resistor(203,136,'0–1 kΩ',29)+label(74,123,'+5 V')+label(82,171,'0 V')+dot(75,186)+dot(75,136)+
  label(352,157,'150')+label(514,157,'150')+block(389,145,86,'Z ↔ Z')+dot(295,136)+dot(574,136)
}
export function circuit(id,ja){
 const d=translate(ja),title=names(ja)[id]+d(' wiring','の配線図')
 return '<svg class="ex-circuit" role="img" aria-label="'+title+'" viewBox="0 0 680 207"><title>'+title+'</title>'+diagram[id](d)+'</svg>'
}

export const commonSafety=ja=>translate(ja)(
 'Work unpowered on an insulated surface. Use isolated, current-limited 5 V equipment on batteries. Use only the indicated low signal levels. No mains wiring, chargers, motors or heaters. Fit clamps before energising. Connect meter leads in the voltage jacks. Share only the indicated 0 V. Stop on heating or a smell.',
 '絶縁台で電源を切って配線。電池駆動の絶縁された電流制限付き 5 V 機器を使い、信号は図の低電圧に限定。商用電源、充電器、モーター、ヒーターはつながない。逆起電力対策を先に付け、テスターは電圧端子へ。測定器の共通線は指定の 0 V だけに接続。発熱・異臭があれば直ちに電源を切る。')

export function guide(id,ja){
 const d=translate(ja)
 const ac=d('Battery sine generator, 1 kHz, 0.50 V rms under load, limit 10 mA. Noninductive 100 Ω, ¼ W resistor. True-rms meter rated at 1 kHz.','電池式正弦波発生器を 1 kHz、負荷時 0.50 V 実効値、上限 10 mA に設定。無誘導抵抗 100 Ω・¼ W、1 kHz 対応の真の実効値テスター。')
 const z=d(' Z ↔ Z is a pair of 5.1 V, 1 W Zener diodes in series, bands facing each other.','Z ↔ Z は 5.1 V・1 W のツェナー 2 本を帯どうしで直列接続。')
 switch(id){
 case 'lvdt':return {
  goal:d('Find the electrical centre and the slope on either side.','鉄棒を動かし、電気的な中心と両側の傾きを求める。'),
  kit:ac+d(' Use an 8 mm OD insulating tube, sliding 5 × 20 mm soft iron rod, 0.2 mm enamelled copper wire, ruler and a meter with 0.1 mV resolution.',' 外径 8 mm の絶縁管、滑らかに入る軟鉄棒（径 5 × 長さ 20 mm）、径 0.2 mm の被覆銅線、定規。テスターの分解能は 0.1 mV。'),
  wiring:d('Wind three adjacent 10 mm sections in the order S1, P, S2. All windings start at the same end of their section and turn in the same direction. Join the two secondary starts (dots). Read across the two free ends.','長さ各 10 mm の区画に左から S1・P・S2 を同じ向きで 200・300・200 回巻く。● の二次巻き始めどうしを接続し、残る両端間を交流電圧計へ。'),
  steps:[
   d('Secure tube and rod stops. With power off check that all three wires are continuous and the primary is insulated. Drive P only. Read current from the 100 Ω drop divided by 100 Ω.','管と棒の抜け止めを固定。電源 OFF で断線と一次・二次間の絶縁を確認。P だけを励磁し、100 Ω の実効電圧を 100 Ω で割って電流を出す。'),
   d('Mark the minimum as zero. Move ±1 mm at a time through ±5 mm. Log both secondary voltages individually and the differential rms. A meter loses phase. Infer sign by which secondary is larger. A differential scope shows the reversal.','差電圧が最小の位置をゼロにする。左右 1 mm 刻みで ±5 mm まで、各二次電圧と差電圧の実効値を記録。テスターは位相を失うため二次電圧の大小で符号を推定。差動オシロなら位相反転も見る。'),
   d('Estimate slope from signed readings at ±1 mm. Log the largest symmetric half-span with deviations ≤10% of predicted magnitude at every nonzero point. Reject a large null.','±1 mm の符号付き出力差を 2 mm で割る。ゼロ以外の各点で直線予測からのずれが予測値の 10% 以内に収まる左右共通の片幅を記入。中心残差が大きければ測り直す。')],
  expected:d('Assume differential mutual inductance changes by 50–200 µH/mm at 4 mA. S = 2πfI × ΔM/Δx gives 1.26–5.03 mV/mm, or 0.00126–0.00503 V/mm.','相互インダクタンス差の変化を 50〜200 µH/mm、電流を 4 mA と仮定。S = 2πfI × ΔM/Δx より 1.26〜5.03 mV/mm、入力欄では 0.00126〜0.00503 V/mm。'),
  trouble:d('No null suggests additive wiring. Reverse just S2 with the source off. For weak output check rod travel, bandwidth and enamel removal.','中心で下がらないときは加算接続を疑い、電源を切って S2 だけ反転。小さすぎるときは棒の位置、測定帯域、端末の被覆除去を確認。'),
  safety:d('Keep fingers clear of the sliding rod. Ramp excitation to zero before disconnecting coils to reduce inductive kick.','可動棒で指を挟まない。切断時の逆起電力を抑えるため、巻線を外す前に振幅をゼロまで下げる。'),
  limits:d('This swaps the measured sensitivity and half-span at the bench excitation. Winding ratio, temperature drift and lunar iron permeability cannot be inferred.','卓上の励磁条件での感度と片幅を代入。巻数比や温度ドリフト、月で作った鉄の透磁率は推定できない。')
 }
 case 'relay':return {
  goal:d('Set and reset the contact and verify that it stays put without coil power.','接点を切り替え、コイルの通電をやめても状態が残るか調べる。'),
  kit:d('5 V dual-coil latching signal relay, continuous rated coils ≥200 Ω, contacts rated for low-level LED currents. Two momentary buttons and two rectifiers (≥20 V, 0.5 A). Red LED, 1 kΩ ¼ W resistor, 0–5 V supply limited to 35 mA, voltmeter.','5 V 二巻線ラッチング信号リレー（各 200 Ω 以上、連続通電可、微小電流対応接点）、押しボタン 2 個、整流ダイオード 2 本（20 V・0.5 A 以上）、赤色 LED、1 kΩ・¼ W、0〜5 V 可変電源（35 mA 制限）、テスター。'),
  wiring:d('Use a relay rated for diode clamps. Follow its pin diagram. Wire one diode across each coil, stripe K to the positive side. From +V feed COM. Connect NO to the LED anode, cathode through 1 kΩ to 0 V. Leave NC open.','ダイオード保護可能な品を使い端子図で極性を確認。各巻線に逆並列でダイオードを付け、帯 K は正側へ。+V → COM、NO → LED の陽極、陰極 → 1 kΩ → 0 V。NC は開放。'),
  steps:[
   d('Check resistance unpowered. At 5 V press RESET then SET separately for 0.1 s each, observing the rated pulse width. Release each time and verify that the LED follows and holds.','無通電で抵抗を測る。5 V で RESET、SET の順に各 0.1 秒、仕様のパルス幅を守って押す。離すごとに消灯・点灯と保持を確認。'),
   d('Preset the opposite state at 5 V before each trial. Increase test voltage in 0.2 V steps up to 5 V. Return to 5 V with buttons released to read the LED. Record the lowest reliable SET and RESET voltages across the coils over three attempts.','毎回 5 V で逆の状態に戻す。試験電圧を 0.2 V 刻みで 5 V まで上げる。ボタンを離してから 5 V に戻して点灯を判定。各方向 3 回とも切り替わる最小の巻線端子電圧を記入。'),
   d('At 5 V time coil rise to the last contact bounce on a two-channel scope. Alternatively add a second LED with its own 1 kΩ across SET and film both LEDs at 240 fps. Count frames × 4.17 ms for a coarse delay only.','5 V で二現象オシロを用い、巻線電圧の立上りから接点の跳ねが収まるまでを測る。代わりに別の 1 kΩ 付き LED を SET に並列に付け、両灯を 240 fps で撮る。コマ差 × 4.17 ms は粗い目安。')],
  expected:d('At 200 Ω, assumed pickup at 15–20 mA gives 3–4 V. A 5 V, 100 ms pulse gives 25 mA and V²t/R ≈ 12.5 mJ. Assume 5–20 ms delay.','200 Ω、作動電流を 15〜20 mA と仮定すると 3〜4 V。5 V・100 ms では 25 mA、抵抗損は V²t/R ≈ 12.5 mJ。切替は仮定 5〜20 ms。'),
  trouble:d('Check common pin, LED polarity, diode direction and minimum pulse. Stop if the supply hits its limit.','共通端子、LED とダイオードの向き、最短パルス幅を確認。電流制限が働いたら停止。'),
  safety:d('Never press both buttons. Use only an enclosed signal relay. Keep fingers out of moving parts. This experiment cannot qualify an emergency stop.','同時押し禁止。密閉型信号リレーに限り、可動部に指を入れない。実機の非常停止の安全性は検証できない。'),
  limits:d('Only pickup, reset, switching time and resistance are substituted. Contact wear and sticking in vacuum remain unknown.','作動・復帰しきい値、時間、抵抗だけを代入。真空中の接点寿命と固着は推定できない。')
 }
 case 'core':return {
  goal:d('Subtract a repeated read pulse from a reversing pulse to isolate remanence.','同方向の再読出しを差し引き、残留磁化の反転を見分ける。'),
  kit:d('Ungapped square-loop ferrite ring with known area near 40 mm² and mean path 50 mm. 0.2 mm insulated copper wire. 5 V supply limited to 55 mA, 100 Ω 1 W shunt and selectable extra 0–1 kΩ 1 W, centre-off reversing switch, meter.','角形特性の無ギャップフェライト環（断面約 40 mm²、平均磁路約 50 mm）、径 0.2 mm の被覆銅線、5 V・55 mA 制限、100 Ω・1 W 測定抵抗、追加 0〜1 kΩ・1 W、中央 OFF の極性切替器、テスター。'),
  wiring:d('Wind 100 drive and 20 sense turns. Use a wired break-before-make DPDT reverser. Feed its R return through optional resistance then CH1 shunt to zero. CH2 senses the other winding.','駆動 100 巻と検出 20 巻。先に切れてからつながる配線済み DPDT 極性切替器を使う。戻り R は追加抵抗、CH1 の測定抵抗、0 V の順。CH2 は検出巻線。')+z,
  steps:[
   d('Start with 1 kΩ extra. Read the 100 Ω voltage and divide by 100 Ω. Apply +, off, −, off, −, off, each pulse about 0.1 s. Allow current to decay between pulses.','追加抵抗 1 kΩ から始め、100 Ω 両端の電圧を 100 Ω で割る。正 → 切 → 負 → 切 → 負 → 切と各約 0.1 秒通電。毎回電流がゼロに戻るまで待つ。'),
   d('Capture each negative leading edge on a scope or battery two-channel recorder at ≥1 MS/s with ±5 V input range. Align by CH1 and subtract baselines. Integrate CH2 difference until settled. Use |Σ(V₁−V₂)Δt| with Δt in ms.','負方向 2 回の立上りをオシロまたは電池式 2 ch 記録器（各 1 MS/s 以上、入力 ±5 V）で収録。CH1 で時刻を合わせ零点を引く。CH2 が収まるまで |Σ(V₁−V₂)Δt| を計算。Δt は ms。'),
   d('Reduce extra resistance with power off. Record the first current giving ≥90% of a repeatable plateau and its integral. A meter alone gives only current. Leave unknown results blank.','電源を切って追加抵抗を段階的に減らす。再現する積分値の頭打ちの 90% に初めて届く電流と積分を記入。テスターだけなら測れるのは電流だけ。未確認値は空欄にする。')],
  expected:d('Assume H = 40–80 A/m. I = Hℓ/N gives 20–40 mA. For ΔB = 0.2–0.6 T, NₛAΔB = 0.16–0.48 V·ms.','H = 40〜80 A/m と仮定。I = Hℓ/N で 20〜40 mA。ΔB = 0.2〜0.6 T なら NₛAΔB = 0.16〜0.48 V·ms。'),
  trouble:d('No plateau may indicate low remanence. Discard switch bounce, clipped traces or pulses shorter than ten samples. Do not increase voltage.','頭打ちがなければ残留磁化不足の可能性。接点跳ね、波形の頭切れ、10 点未満のパルスは採用しない。電圧を上げない。'),
  safety:d('Keep the 100 Ω shunt and clamp in place. Insulate sharp ferrite edges and do not cut the ring.','100 Ω と保護素子は外さない。環の角を絶縁し、割れやすい環を切削しない。'),
  limits:d('The two readings replace the drive threshold and integrated sense signal. A ferrite test cannot certify Fe–Si, retention, switching loss or the error rate.','駆動しきい値と検出電圧の積分を代入。フェライトの結果から Fe–Si の可否、保持時間、反転損失、誤読率は分からない。')
 }
 case 'amp':return {
  goal:d('Measure how a DC bias changes the AC power delivered to a resistor.','直流の制御電流で抵抗へ渡る交流電力がどう変わるか調べる。'),
  kit:ac+d(' Two matched ungapped ferrite rings with ≥12 mm bore, 0.2 mm insulated copper. Separate 5 V DC supply limited to 22 mA. 220 Ω ½ W and 0–1 kΩ 1 W variable resistance.',' 内径 12 mm 以上の同一無ギャップフェライト環 2 個、径 0.2 mm の被覆銅線。別の直流 5 V・22 mA 制限、220 Ω・½ W、0〜1 kΩ・1 W 可変抵抗。'),
  wiring:d('Top AC path shares one 100-turn winding on each ring. Bottom DC path uses two 150-turn windings. Dots are starts. Join DC finishes to oppose induced AC.','上の交流側は各環 100 巻、下の直流側は各環 150 巻を直列にする。● は巻き始め。直流側は巻き終わりどうしを接続し、誘起交流を打ち消す。')+z,
  steps:[
   d('With DC disconnected, excite the AC path. Measure rms across 100 Ω at zero bias. Keep the loaded generator at 0.50 V rms for every reading.','直流を外して交流だけを加え、制御ゼロで 100 Ω の実効電圧を測る。毎回、負荷時の発生器端子電圧を 0.50 V 実効値に合わせる。'),
   d('Connect DC with maximum resistance. Measure DC volts across 220 Ω and divide by 220 Ω. Log an intermediate point and 20 mA (4.4 V). Measure the 100 Ω rms drop at each.','可変抵抗最大で直流を加える。220 Ω の直流電圧を 220 Ω で割り、途中の 1 点と 20 mA（4.4 V）で、各々の 100 Ω の実効電圧を記録。'),
   d('Calculate P = Vᵣ²/100. Repeat in descending order to check hysteresis. Use a differential scope to check waveform clipping if available.','P = Vᵣ²/100 で電力を計算。逆順でも測り履歴を確認。差動オシロがあれば波形の頭切れを確認。')],
  expected:d('Neglect winding resistance. Vᵣ ≈ 0.50 × 100/√(100² + (2πfL)²). Assume L = 50–100 mH at zero bias and 5–20 mH at 20 mA. Expect 0.079–0.152 V and 0.311–0.477 V.','巻線抵抗を無視し Vᵣ ≈ 0.50 × 100/√(100² + (2πfL)²)。合計 L を無制御 50〜100 mH、20 mA 時 5〜20 mH と仮定。順に 0.079〜0.152 V、0.311〜0.477 V。'),
  trouble:d('If flat, check winding polarity, meter bandwidth and ring gaps. An unsaturated core may barely respond. Log flat results too.','変化がなければ巻線の向き、テスター帯域、環の隙間を調べる。飽和に届かない場合もある。横ばいも記録する。'),
  safety:d('Never bypass either fixed resistor. Turn both outputs down before touching the windings. Keep the two sources isolated.','固定抵抗は両方とも外さない。両出力をゼロにしてから巻線に触る。電源間は絶縁する。'),
  limits:d('Use (Vᵣ/0.50)² as the power fraction. Map 20 mA to full control, interpolating at half drive. This does not measure conversion efficiency or furnace heat.','(Vᵣ/0.50)² を出力比とし、20 mA を制御上限に対応させ半分の点で直線補間。変換効率や実炉の熱は測れない。')
 }
 }
}
