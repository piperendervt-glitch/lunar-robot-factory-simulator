# World model, rules and evidence

## Automated base construction and long-term planning

The opt-in controller in [auto-base.mjs](src/auto-base.mjs) issues normal orders through the simulator. It cannot award parts, soil or energy. The following are planning assumptions, not material properties.

- One hauler uses the hopper at a time. Reserve the approach and a rail for later work.
- Select heights on the existing 1 cm grid, up to 1.5 m, allowing half a step (5 mm) for seating. Reject candidates above 78% joint load to leave room for a moving carriage. Rank feasible candidates by joint load, tilt and distance from the target area, with weights 20, 50 and 0.03. The target is two grid steps west and two north.
- While the solver is active, check for work at most once per simulated second. A rejected command may retry after a minute. A missing prerequisite is checked again after ten minutes. The player's orders already in progress continue when automation is stopped.

- The automatic plan prepares the manifest's solar film, three workshop functions, two rovers and a local stockpile equal to one rover chassis kit. The standard kit uses 60 kg. At most eight consecutive extensions are attempted before asking for a rail inspection. This retry policy accommodates the five extensions needed for the standard lander and leaves the physical limits unchanged.
- On reaching the stock target, [local construction](src/auto-site.mjs) starts with a hangar, then paves the pad and builds a shielded store. Each seven-piece building consumes 156 kg of local feed. Stores also use sifted residue for 8 cm of roof cover. The initial district targets 12 hangars and six stores. After 2, 6, 10 and 14 buildings the rover can [pave another access road](src/auto-road.mjs) at 8 kg/m. These counts and routes are planning choices. Terrain, available lanes, power and parts can prevent completion.
- The crew uses the current mission clock, orders, furnace, vehicles and inventory. A shortfall after a job starts does not reset the programme to the initial stock target. No planning screen opens automatically. Old saves keep any material already transferred to a monthly estimate, without a second debit.
- [Habitat construction](src/auto-colony.mjs) follows the first district. It prepares the freight landing area, then waits for the player to order missing parts. In the default introductory mission, a single large delivery costs 698.75 Cr for 1,434 kg. Opening the quote does not spend credits. On delivery, the rovers haul the crates and the plant makes oxygen and plates. The crew of robots connects three rooms, a tunnel and an airlock. Oxygen production targets initial fill plus leakage and breathing over the readiness interval, rounded up to the next kilogram. Shielding, temperature and pressure checks use the existing habitat model. Crew flights remain under player control. See [the end-to-end test](tests/auto-colony.mjs).
- After the habitat is ready, each [expansion](src/auto-solar.mjs) targets one more solar film and one more rover. The small flight quote includes only missing rolls and spare parts packs. Each order requires the player's approval. The cost, actual landing point, cargo and pavement are checked again before dispatch. The [freight planner](src/auto-landing.mjs) tries intact paved aprons and the selected landing point, then a grid of 24 western sites with 6 m spacing to keep the eastern fleet lane open. It checks the access route with the new lander in place. These locations and the parking positions are planning assumptions. The next cycle starts with the installed equipment count, subject to money, access, construction loads and the available space.
- For PC rendering the surface reserves four spotlight slots for the two initial collectors and grows the pool on demand. The surface renderer keeps its two solar shadow bindings at night and reserves one point light for the furnace. It skips updates to existing night shadow maps and refreshes them at sunrise. This avoids changing the shader light counts as the sun sets or the furnace is installed. Tyre raster updates over 48 impressions use a 6 ms target per slice checked every eight contacts or each heavy wheel. These display budgets have no effect on time, energy or contact pressure.

The player can open [the long-term project](src/future-project.mjs) from the menu once the first base has a parts line, winder, fabricator and two rovers. It runs a **separate monthly ledger** using [the excursion estimate](docs/future-estimate.md). Its initial heavy workshop, print head, carrier and excavator belong to that scenario. It does not simulate the intervening development of that equipment or transfer its stock to the first base. The mission saves the chosen plan, elapsed month and any transferred mass. The three assumed Earth supply schedules, in tonnes per year for years 1–3, 4–6 and 7 onward, are 38/80/120 with four towers, 34/72/108 with four towers, or 48/100/150 with five towers. Construction imagery interpolates between monthly reports, leaving the ledger unchanged. See [resource and replay checks](tests/auto-base.mjs) and [month-by-month checks](tests/future-project.mjs).

> `logs/` へのリンク先は開発用パソコンに残した測定記録と画像で、このリポジトリには入っていません。 / Links to `logs/` point to test records kept on the development computer. They are not in this repository.

Version 0.10 is built world first. `src/physics.mjs` is a small simulation of the place: where the Sun and Earth are, how warm the ground is, how a wheel grips regolith, what a footing or a joint carries, what it costs in energy to sinter a kilogram. It knows nothing about scores or unlocks. `src/sim.mjs` is the game: it owns the robots, the factory and the tutorial, and wherever it can it asks the world layer instead of using a tuned timer or a unit count. `src/solar.mjs` traces light in deck coordinates. `src/power.mjs` builds the electrical loads and the thermal links. `src/masonry.mjs` handles section mass, tolerances and assembly work. `src/structure.mjs` resolves forces, moments, temperatures and failure. `src/view.mjs` draws the result.

The world layer uses SI units. Every expected number in `tests/physics.mjs` is worked out by hand in a comment next to the check.

This is still a game. A good score is no evidence that an engineering design works. The tables say what is simulated, where each constant comes from, and where the model stops.

## Cinematic first flight (display assumptions)

* The detailed desktop vehicle, gantry, water and propellant tanks, warehouse and quay use the existing attachment frames and stage envelopes. Rail profiles, pipe diameters, service panels, heat wraps, sheet roughness, geometry subdivisions, nozzle glow and joint spacing are illustrative. The 512-pixel launch finish tile replaces the 128-pixel fallback on this preset. For the second stage the vacuum plume radiance decays with distance d in metres past the bell, by a factor of 0.65 exp(−0.086 d²)/(1 + 0.76 d)². The first stage uses advected turbulence in the shear layer. The lander's edge returns, liner clips, nose sheets, service covers, grips and straps follow its existing hinges. Their dimensions and coating parameters are visual assumptions. No added mass, collision shapes, fuel, power, radiator area or change to the trajectory is implied.
* Assume a 37° vertical field of view for distance thresholds, reduced apparent distance for a longer lens, and a 55 m entry / 59 m exit band for the extra shell. Framing of the shadow map follows the sizes of the assemblies in each shot. Local terrain reflection and occlusion begin on descent, with pad contact after the 3.85 s terminal drop.
* **仮定 / Visual assumptions.** The launch site uses graded grass banks, riprap, raised kerbs and feed lines. Dimensions, aggregate and grass variation, the post-rain water distribution, roughness values (0.89 dry, 0.46 damp, 0.14 puddles) and analytic reflections of lights, tower and vehicle approximate a wet marine range. Five directional wave and wind bands (0.46 to 132 m), foam, sky reflectance, and marine haze are visual estimates. They do not change the launch conditions.
* Earth uses the Solar System Scope day, night and cloud maps credited in THIRD-PARTY.txt. These anchor geography, lights and large-scale weather in the rotating frame. The following are visual assumptions, not weather predictions. The sky integrates cloud density through a spherical shell from 1 to 10 km, traces displaced cloud shadows at 2.9 and 5.8 km, and samples ice filaments around 12.1 km. A separate field of local convective clouds follows the launch range. Slant paths approximate molecular and aerosol extinction separately. The aerosol scale height of 1.26 km, angular scattering, turbulence, cloud thickness and neighbourhood shadowing are set for appearance.
* The islands and hills north of the fictional offshore range are procedural scenery. Their bearings, heights, shore lights, waves and mist do not describe a real coast. The nearby port draws power from the terrestrial grid. The illumination of the low clouds, sea and launch vehicle includes an artistic silver key from just east of north at about 12° elevation and light reflected from the opposite sky. It does not move any astronomical body. The two gantry floodlights use narrower cones on this preset and the primary casts shadows. Lamp intensities, wet surfaces and atmospheric scattering are not calibrated photometry.
* The orbital Moon uses the NASA CGI Moon Kit LROC mosaic and LOLA 16 samples/degree heights. We store one unsigned byte per height (128 at the reference radius, 60 m per step, clamped at the endpoints). The silhouette follows the height field. The slope response, crater detail below map scale, reflected light, mixed diffuse and Lommel-Seeliger coefficients, shadow sampling and local erosion of bright rims are visual assumptions. Surface physics, wheel contact and editable terrain still use the existing ground model.
* Crater contrast, blue limb in the reflection map, exposure headroom and optical strengths of reflected light are appearance estimates. Outside the range lighting transition (up to 64 km), the shadow direction in eclipse follows the other body. Near Earth the stellar exposure gain is reduced so that individual stars do not compete with the illuminated hull. The existing stellar integration bracket extends by up to 6.4 stops far from both worlds, only away from the Sun. We approximate the visible fraction of the solar disc with smoothstep over its angular diameter. These lights and the single frame exposure are independent of the sunlight, visibility and heat computations that drive the simulation.

## One clock

After skipping the opening or choosing Take control on the mission screen, `w.t` is elapsed time in seconds on a 30 Hz grid. At 1× a real second advances everything by one second. The Sun, Earth, heat, electricity, factory, cargo and moving bodies all use this time. The display offers 1×, 10×, 100×, 1,000× and 10,000× and pause. A multiplier only requests a number of ticks from `advanceTicks`. Save format 20 adds slag composition, the silicon fraction, glass temperatures and batches, consumables, solar and mirror equipment, their exposure history, breakers and delivered power. Version 19 added metal inventories, furnace and print intervals, ore grades, local replacements and cable extensions. Version 18 added delayed control, instrument frames, estimated states, prediction errors and the Earth report buffer. Version 17 added reliability, servicing, radio queues, incident history and flight experience. Version 16 added lighting switches and the active rover camera. It preserves sections, keyed faces, firing batches, temperature at installation, fitting progress, tie rods and fracture state. It retains terrain pressure and graded strips on an expanded grid, cargo routing, ice and water, plume fronts and surface damage, worksites, cable progress and accumulated dose. It also records the original plan, realism settings, the launch-time economy and score adjustments, installed hardware, partially delivered sets, material provenance, inventories, contracts, service history, transactions, the current world and any unfinished integration interval. Current saves are version 40. Loading a supported world bypasses the planner and opening and resumes at 1×.

| Work | Basis | World time at rated power |
|---|---|---|
| First manual haul | Initial position to nearest site, 200 kg, immediate return and unload | 20.67 s including 9.90 s digging |
| Sieve one load | 200 kg × 30 kJ/kg ÷ 1.5 kW | 4,000 s for 100 kg of feed |
| Sinter a 1 m frame | 30 kg × 1.5 MJ/kg ÷ 8 kW | 5,625 s |
| Install the first frame | Grip, travel, turn and lock at the +X face of cell 0 | 15.33 s after sintering, then 8.77 s to release and return |
| Assemble the first collector | 60 kg × 0.8 MJ/kg ÷ 3.5 kW | 13,714.29 s once the three modules and feed are available |
| Molten regolith electrolysis | 6 MJ/kg ÷ 4 kW | 1,500 s/kg of sieve rejects |
| Supply flight | Same orbital solution as the opening | 265,435.1 s to contact, then powered unloading and surface travel |
| Lunar solar day | Synodic period | 2,551,443 s |

The HUD quotes the selected job at rated power before commitment. During work it divides remaining joules by presently available watts, including the electrical and thermal limits. Carriage estimates follow the rail route, turns and speed controller. Travel and grading estimates assume level ground and the current route. Changing slopes, new cuts, traffic at the bay, power changes and failures can change the actual duration. A second builder can sinter during the first builder's trip. The estimates describe individual operations.

### Realism settings and work rates

`src/realism.mjs` holds the three presets and the individual flags saved with the world. Intro (入門) is the old timing baseline used in the original work, ramp and deployment descriptions. Standard (標準) includes the longer operations while retaining the simplified continuous electrical connection. Realistic (現実) also tracks the onboard pack. All modes use the same gravity, soil, stability, heating, mass accounting and payment conditions. Tariffs vary with the preset.

| Independent option | Intro | Standard | Realistic | Basis for the changed values |
|---|---|---|---|---|
| Wear and service | Off | On | On | Usage, grit and thermal fatigue. Operators schedule work and choose a second robot. |
| Radio disruption | Off | Off | On | Terrain, Earth motion, weather, propagation delay and optional relay. |
| Space radiation | Off | Off | On | Particle events and background dose, in addition to existing reactor exposure. |
| Micrometeoroids | Off | Off | On | Random impacts per exposed area and elapsed time. |
| Charged dust | Off | Off | On | Extra deposition near the local horizon. |
| Electronics lifetime | Off | Off | On | Powered hours, dose and temperature cycles. |
| Cargo flight losses | Off | Off | On | Experience by vehicle class. The opening flight is exempt. |
| Remote sites | Near cargo proposal, onboard reactor | 500 m cargo and fission proposals | Same as Standard | Distances are editable. Intro omits reactor handling, cable losses and dose. All settings use the south pole and model landing damage. |
| Travel and grading | Rim 1.5 m/s, yaw 1.8 rad/s, blade 0.15 m/s | 0.18 m/s, 0.30 rad/s, 0.03 m/s | Same as Standard | Assumptions within the request's centimetres to decimetres per second range. A 0.6 m effective turning radius approximates the wheel locations. |
| Excavation | Continuous 20.25 kg/s before traction losses | 5 kg per 100 s | Same as Standard | Assumed wrist speed 0.03 m/s and effective path 3 m, consistent in order of magnitude with the request's several tonnes per day for RASSOR/IPEx. |
| Handling and builder | Instant unloading, powered grip and installation 4 s each, rail 0.6 m/s, climb 0.15 m/s | Unload, grip and position 80 s each, rail 0.09 m/s, climb 0.03 m/s | Same as Standard | Assumed 2.4 m effective tool stroke, powered rail drive geared to three times wrist speed. |
| Structural members | Open frames, rated joints | Section and joint stresses, 2 s insertion, 22 s per keyed face, 41.89 s for optional ties | Same as Standard, with strength and tolerance scatter | See 依頼14 for the assumed sections, forces and assembly strokes. |
| Sieve | 30 kJ/kg | 36 kJ/kg | Same as Standard | Assumption that one fifth of the feed passes the screen twice, with the same output fraction. |
| Rover pack | Onboard | Onboard | Onboard | All three default to 1.2 kWh, three vertical panels, 0.5 kW dock input. See the assumptions for request 37. |

These are engineering assumptions (仮定) based on the ranges supplied in the request. No flight qualification or measured lunar throughput is implied. No outside data were retrieved.

* Travel still solves wheel thrust, slip, compaction and grade. Limit rim speed by both the governor and the existing 500 W drive at 80% efficiency. The slow approach commands at least half the governed speed before steering losses. Manual proximity pickup requires 10% of the configured rim speed. The ramp uses 0.18 m/s in slow mode. At low speed the controller uses `slip = (rim − speed) / max(rim, speed, 0.15)` in forward drive. The blade inverts that same relation with `rim = max(speed + 0.15 slip, speed / (1 − slip))`. The available blade force and soil determine the cut depth as before. The two-strip benchmark in tests/run.mjs takes about 171 s, up from 31.73 s.
* During digging, take H as full-slip hold from six wheels and F as the old blade resistance. Effective payload is `b = 5 min(1,H/F)` kg. Assume 100 W continuous arm draw including servo losses, holding and controls, plus the existing 60 W vehicle draw. Cap the wrist at `min(0.03, 0.8 × 100 / (F + b g))` m/s. Average throughput is b times wrist speed divided by the 3 m stroke. At rated output this is 0.05 kg/s, or 4.32 t per 24 h of uninterrupted digging. A braked vehicle integrates powered work up to each 5 kg transfer or the remaining partial load. Each transfer edits the same terrain and samples the actual depth. This is a cycle average. Kinematics, individual tooth loads and transport of grains through the bucket are approximate.
* The builder retains its 60 N drive, rail adhesion, electrical pickup and 0.3 kW circuit. Assume 0.3 m effective turning radius at wrist speed for 0.10 rad/s. Assume 0.9 m to retract after seating, giving 30 s. The same handling gearing makes film deployment 240 s and stretches the collector's loading and fitting strokes to 80 s. The collector uses the existing 500 W arm allowance during unloading. Material transfers at the end of powered handling. The roller spray depicts the final discharge.
* Earth shipments arrive charged. Local assembly draws an extra 1.2 × 3.6 / 0.9 = 4.8 MJ to charge a new pack. The complete cycle needs 52.8 MJ or 15,085.71 s at 3.5 kW. A working vehicle away from the dock integrates kWh from its watts and elapsed seconds. A parked vehicle away from the dock sleeps at assumed zero draw. Each dock contact is within the existing 1.12 m intake radius. A docked arm uses shore power and an idle plugged vehicle charges at up to 450 W after losses. Circuit schedules apply to the vehicle and charger. Automatic collection waits for a full charge after unloading. Manual departures can interrupt charging. Automatic work can divert to a reachable dock or sunlight. A second rover with an arm can provide energy or a tow. Pack temperature, ageing and idle leakage are omitted. Tool and battery losses are assumed to dissipate locally.

#### Reproducible operating times

`node tests/workflow.mjs --cycle` runs a standard manifest at each setting. This benchmark issues commands at the base. For a full run including transmission and contact loss, see `tests/month.mjs` below. With remote sites enabled, deploy the imported reactor, start it at connection and wait for the collector to return. Select the first patch with at least 200 kg for each manual haul. After full sieving, print a 1 m frame to +X. Make two more hauls with full sieving, build another 1 m and a 0.5 m frame, then fit the belt, winder and workshop from far to near. Wait for the builder to return each time. Immediately after assembly, order two cores by small flight and command the first collector to move west of the intake. Leave the second rover on automatic collection through one synodic period, without retrying a blocked route. Times are seconds since surface control began, except the digging row. The Intro column reproduces the earlier work speeds with the revised economy.

| Measured milestone | Intro | Standard | Realistic |
|---|---:|---:|---:|
| Time spent digging the first load | 9.90 | 4,000 | 4,000 |
| Fission connected | 0 | 87,543.57 | 103,947.27 |
| Collector back at dock after deployment | — | 94,527.03 | 110,930.73 |
| First complete mining round trip | 20.67 | 98,693.07 | 115,096.77 |
| First 100 kg feed ready | 4,020.67 | 103,493.07 | 119,896.77 |
| First frame seated | 9,661.00 | 109,340.57 | 125,744.27 |
| First local collector | 66,642.97 | 177,643.13 | 195,418.37 |
| Both imported cores received | 332,107.07 | 449,707.93 | 469,527.77 |
| Total soil delivered by 2,551,443 s, kg | 35,170 | 11,230 | 9,520 |
| Feed still in stock, kg | 17,308 | 5,338 | 4,483 |

All three complete a small resupply and the powered night. The second collector may need service or another instruction on a blocked return. Before the reliability update, the same Standard and Realistic routes delivered 13,510 and 9,890 kg and left 6,478 and 4,668 kg of feed. The Realistic collector completed at 195,418.27 s and received both cores at 467,639.60 s. These are outcomes of one dispatch pattern. Running out of earth-made spares, changing routes or interrupting a charge changes what can be built. The first dig on Realistic takes 146 integration intervals for 120,000 clock ticks, with complete mechanical updates on motion and contact changes. The script reports measured bulk supply-flight acceleration including autonomous work. Rendering and the frame budget can lower the displayed multiplier. A purely automatic sieve batch does not request a return to 1×. A manual load in the same queue still triggers the configured completion alert.

### Integration and playback

* The time coordinate is reconstructed from integer tick counts. Wheel dynamics, excavation, grading, the hoist, carriage, arms, sliding, free fall, overturning and final cargo approach run at 1/30 s. A stationary structure keeps its last equilibrium until loads, contacts or terrain change. Automatic collectors use the same routes, slip, power and soil edits at all speeds. They stop for a new instruction if no site is reachable or if the distance to their goal fails to decrease by 0.1 m in twice the grading stall window. This also detects circling. **Industry** can retry.
* At rest the model samples the environment on intervals up to 60 s, shortened to at most 1 s at a partially visible solar disc. It bisects a horizon crossing to the first tick on the other side. The Sun itself is evaluated at the exact display time. For slab rate f(T,t) from radiative balance, predict T at the middle of a sample using its initial rate, then use the midpoint rate as a constant slope. Generation, heater and radiator power use that same midpoint. This is a numerical approximation to changing illumination and nonlinear heat loss.
* Within this representation integration is piecewise exact. In Δt seconds a load of k kW gets 1,000 k × its circuit fraction × Δt joules. Storage changes by (generation − delivered load) × Δt / 3,600 kWh, clipped to capacity. The solver splits at the last fully powered tick and uses the remaining charge on the next tick. Other boundaries include material thresholds, work completion, oxygen extraction, assembly, and the start of final approach. Completion is quantized to one tick. A partial frame evaluates from the saved interval origin. It cannot round work up early, alter sampling times or change the order of operations.
* A frame has a wall-time budget for acceleration. When that expires the HUD reports the achieved rate and drops the unfulfilled acceleration request. No motion ticks are skipped. Enabled alerts restore 1× at the event boundary and discard the rest of the request. Settings cover process completions, arrival, dawn, dusk, the onset of power throttling, a worsening tip or slide warning, joint breakage, overturning, and stuck rovers or carriages. A warned job reports tilt growth once it exceeds its starting angle by 1 µrad. Automatic pickups and unloading do not prompt for manual action.
* `tests/clock.mjs` compares whole states after one-tick calls, bulk calls and JSON reloads at irregular boundaries. A 5,625 s run with a sieve and furnace needs 96 intervals instead of 168,750 calls and has identical state. Against an independent 30 Hz Euler heat and battery calculation the absolute differences were 4.26 × 10⁻⁸ K and 3.19 × 10⁻¹² kWh. `node tests/clock.mjs --cycle` also computes all 76,543,290 Euler ticks of a solar day. The maximum difference sampled every minute and at the end was 2.67 × 10⁻⁶ K, below the 10⁻⁴ K test tolerance. These are numerical comparisons within the model.

### 依頼17　描画と物理の並行実行

配布時に `src/sim-worker.mjs` も同じシミュレーションモジュールから束ね、単一 HTML 内の文字列から Blob Worker を起動する。外部通信は不要。物理は従来の 30 Hz、休止時の積分区間を保つ。早送り中は操作に対する応答を考慮し、Worker 1回の時間予算を48 ms（**仮定**）、同期経路は従来の各回の実時間の70 %を12〜65 msに制限し、1×は無制限とする。Worker が前の要求を計算中に経過した実時間分は、返答時にまとめて次の要求に入れる。予算を超えた分は未達の倍率として扱う。位置、電力、決済が異なる時計で進むことはない。設定や GPU によって実時間あたりの進みは変わる。

Worker への要求は同時に一件まで。画面上の最終確定 tick を操作・保存の基準とし、操作、停止、再開始、非表示などで先行計算中の返答を破棄する。1× だけは操作の直前に要求済みの tick を主スレッドで確定し、遅着する同内容の応答を無視する。次の依頼では操作済みの全状態を渡す。通常の応答では圧力格子の代入・削除を差分で送り、不変の地形高差と接続済みケーブルの経路を再利用する。描画用の補間状態や計測値は版16の保存に含めない。起動失敗時と QA の同期ステップ（`lab.run`, `lab.frame`, `lab.advance`）は同じ関数を主スレッドで実行する。QA の `lab.benchmark` は本番と同じ非同期経路を使う。

回収車の平面位置・方位・輪角・沈下と台車の軌道位置・旋回角・腕の進捗は、隣接する確定 tick の間だけ線形補間する。表示上の仮定として `a + (b − a) × clamp(確定後の経過秒 / (1/30), 0, 1)` とし、補間による表示の遅れは最大 1 tick。地形や支持・荷の切替時と、早送りなどで2 tick 以上離れた状態では最新の確定姿勢を使い、実際の経路を直線で横切らない。`tests/worker.mjs` で別スレッドの全保存文字列を同一入力・同一 tick の直接実行と照合する。

### 依頼49　手動の写実表示（保存版39）

以下の係数は描画だけの仮定。世界の光量・熱・発電・地形・接触判定には戻さない。既存の物理量と仮定を区別するため、基準にした節と変数を併記する。[撮影条件・実測値](docs/photo49.md)も参照。

* 月の影は既存の二つの窓と角半径 `SUN_RADIUS`（0.2666°）を使い、4096 のとき近い窓だけ最大5120画素にする。幅32 mの窓で横1画素は7.81 mmから6.25 mmになる。リュウグウの地面と岩は太陽距離を A au とし、角半径 θ = asin(sin(0.2666°)/A)。遮蔽物距離 d で直交面の幅は 2d tan θ。深度差に直交投影の奥行きと tan θ を掛けて幅に換算する。受光面の深度勾配で比較点の深度を補正。隣接4点と深度幅の1/8に相当する十字4点の最大深度差を使い、半径0.5〜1.5画素で双線形補間から6組の対向点による等面積円盤積分へ移行する。細い遮蔽物を見落とすことがある。
* 月の砂には既存の§17の Lommel–Seeliger と Hapke (1986) 型の影隠しを使う。写実ではこの位相関数をリュウグウの砂と岩にも仮定する。B = 0.70、幅 0.06、相互遮蔽 0.28。リュウグウの地色は現行の線形 RGB (0.046, 0.045, 0.044) を基準とし、直接光の樹脂状の鏡面成分を除く。両天体の散乱特性が同じという測定結果はない。
* 画面内の光は同じカメラ・時刻で縦横1/4、半精度の補助画像を作る。機体と地表の軸方向深度、地表の太陽直射による拡散 RGB のみを記録。ランプ・地球照・鏡面・自己発光・前フレームは光源にしない。32 m以内で螺旋状の8標本を調べる。半径は0.34 mと補助画像22画素の小さい方を基準に0.15〜0.92倍、最低1画素。接平面より上の余弦を、2 mmまたは0.35画素の深度許容を設けて求める。遮蔽は0.05〜0.35 mで消し、平均余弦の0.6倍まで間接成分を減らす。脚と車輪の既存接地場、岩の下の既存係数も間接成分に掛ける。太陽・作業灯には掛けない。旧来の画面全体への暗化はこの設定で止める。
* 月の基準反射照度は既存の F = 0.12 L (max(0,sin α) + 0.12)。最初の0.12は `SOIL.albedo`、L は§17の周囲4点を含む可視率、αは太陽高度、末尾の0.12は既存の斜面分。旧来の拡散項0.055 Lを独立に加えると低太陽時に F を超えるため、写実では斜面からの拡散に0.055 × 0.12 Lを割り当て、残りを下半球に配分する。リュウグウの下半球は既存の0.045 × max(0,法線と太陽方向の内積) × その場の太陽照度。画面内の地面の放射輝度を余弦と距離で平均し、π倍した照度を各色で下半球の上限に制限して、従来の半球推定と半々にする。標本は0.4〜1.5 mで消し、重み合計が0.02以下なら半球推定を使用。下半球の受光率は (1−面法線と上方向の内積)/2。画面外、遮られた面、多重反射の厳密解を含まない。
* 金属の映り込みは128画素角の6面を粗さ別に畳み込む。月では注視点高（最低0.5 m）から16方位、4・16・64 mの地形、1 m差分の法線と既存の太陽・地球照を用い、入射余弦 × アルベド / π で反射。リュウグウは現地鉛直を軸とする半球。飛行中は地球・月の中心と半径を使って反射線との交点を求め、既存の `planetFlux` と同じ0.30、0.12を仮定。光源自体は既存の直接光で計算する。種類の変更時を除き更新は4描画以上かつ250 ms以上空ける。月では移動2 m、太陽方位0.01 rad、高度0.001 rad、照度比0.01、地形更新などが目安。飛行と小惑星では方向の差0.01が目安。
* §19の材質番号を引き継ぐ。細部は部品の座標に固定した三つの波の勾配。基準周期は膜9 mm、その他1.6 mm、方向と周波数の比は (0.91,0.43), (−0.47,0.71), (0.23,−1.27)。研磨の第1軸を0.12倍。画素内の位相幅1.57〜3.14 radで消す。膜・研磨・塗膜・被覆線の傾き係数は順に0.052, 0.023, 0.011, 0.017、粗さ補正は−0.045, −0.055, −0.035, +0.06に傾き係数の半分と余弦和の積を加える。膜の実効金属度を0.08増やし、旧型の電池も被覆セルの0.18に揃える。補正は既存の付着量に従い未被覆の割合だけ適用。窓と車輪の既存値は維持。法線 n が画素内で線形に変わると仮定して分散 V = (|∂x n|² + |∂y n|²)/12。GGX の α = r² に倣い、下地と上塗りの粗さは (r⁴+V) の4乗根と従来の幾何フィルタの大きい方を採る。
* 月面の追加起伏は格子間隔2.5 mmと8 mm、高さ幅は間隔の1割。粗い格子を cos=0.8, sin=−0.6 で回転し、三次補間の勾配を合成する。画素幅が間隔の0.3〜1倍で消し、わだち圧力に応じて従来と同じく最大82%弱める。舗装面は除く。リュウグウの岩肌は依頼48の分布を1 m当たり8反復、傾き重み0.65で追加し、画素幅1〜8 mmで消す。どちらも法線の変化で、衝突形状や投影影に追加の高さはない。
* 建設一覧の焼結材8形状には、設置済みの建材と同じ焼結面を使う。見本の微細な凹凸は既存の256画素の手続き生成マップ、照明は従来の見本撮影用のままとする。
* 写実の初期値は描画倍率115%、MSAA 4倍、にじみ・被写界深度・粒状感・解像度の自動低下は切。既存の測光、順応、星の応答を使う。既存の30描画窓で平均が25 msと目標間隔の1.25倍の大きい方を超えたら警告し、段階は変えない。倍率・負荷判定は実装上の選択。

### 依頼51　月面の材質の作り（保存版40）

材料名、寸法、金属度、粗さと反射はすべて表示上の仮定。質量、反射率を使う発電・熱の計算、摩耗、砂の付着、衝突、保存データには戻さない。写実の `photoFinish` が入の月面機器で、上記の三つの波を次の処理に置き換える。[材料ごとの対応と比較写真](docs/material51.md) を参照。

* 頂点を 0.05 mm 単位で照合し、開いた端、異色の境界、30°以上の折れで面を分ける。旋削面の周方向はつなぐ。平面は最長の境界、回転面は弧長と軸方向を使う。板割りの基準は 0.62 m、継ぎ目は幅 1.5 mm、皿頭は半径 3.4 mm、縁から 14 mm、標準間隔 86 mm。短辺 0.12 m 未満は省き、0.35 m 未満は四隅に限定する。板ごとに明度 ±3%、粗さ ±0.05、軸ごとの傾き約 ±0.39°、部品ごとに色と明度を合わせて ±2%、粗さ ±0.03 とした。
* 凸部の面取り半径は加工材 1 mm、板 1.5 mm、樹脂 1.9 mm。1画素より小さい溝と縁は占有率で弱める。機械加工の目は約 0.6 mm、粗い帯は約 38 mm。塗装のゆず肌は約 3 mm。金銀の断熱膜は 6〜14 cm の折れとふくらみ、1〜3 cm の折れ筋、ミリ単位のしわを重ねる。縫い目は約 32 cm 間隔、端のテープは幅 25 mm。織布は 0.68 mm の目と約 45 cm 間隔の二重縫い。膜と布は角を丸めない。
* 太陽や下半球を映す細い縁、皮膜越しの反射、織布の光沢は見た目の近似。溝も縫い目も幾何形状を削らない。写真の細かな輝度差から作る高さは実測の深さを表さない。異方性フィルターは機体用だけ最大16倍。新品には損傷や汚れを追加しない。

### 依頼53　新品の板金と印（保存版40）

写実（`level: 'photoreal'`）で「材質の作り」を入れた時だけ、上の板金の寸法を次のように読み替える。白い熱制御塗装、橙・青緑の焼付塗装、黒色陽極酸化、甲板の圧延アルミ、梨地鋼、硬い黒色樹脂の覆いは表示上の解釈。形状、衝突、世界の計算、保存データには影響しない。

* 板割りは基準 0.62 m。短辺 120 mm 未満は板の作りを省き、220 mm 未満は四隅のボルトと折り返しに限る。合わせ目はすき間 3.8 mm、両側の面取り各 2.8 mm、重なり 1.5 mm。六角穴付き頭と座金の半径は 5、8 mm、縁から 20 mm、基準間隔 120 mm。濃い板の凸角は 3 mm。
* 大きい板には角丸のプレス（縁から 37〜49 mm、斜面幅 11 mm、段差約 3.7 mm）、平行な筋（幅 18〜24 mm、高さ約 3 mm、間隔 91〜139 mm）、または傾き約 1.5〜2.5° の四角錐の折り目を仮定。明度 ±7.8%、粗さ ±0.08、傾き ±0.8°、ふくらみによる法線変化 ±1.5°。短辺 400 mm 以上の約 1/3 に幅 180〜320 mm の点検ふた。半径 40 mm 以上の軸に溶接の盛り 7 mm と締め帯 35 mm、円端にはボルトの輪を描く。
* 短辺 450 mm 以上の対象板が有れば、1 つの組立につき 1 つの 2 桁の型紙番号（高さ 80〜140 mm）を、組立の 6 つの向きごとに 1 回だけ置く（白い塗装、最も外側の面、大きい板の順で選ぶ）。他の印の面には銘板と向きの帯だけを置く。番号、約 64 × 42 mm の銘板か貼り札、幅 34 mm の向きの帯と三角は架空の識別用。実機の番号や作業指示を表さない。写真の投影画素、断熱膜、布、ガラス、太陽電池に印は付けない。黄黒の斜め縞（約 48 mm）は 9 本の搬送ローラーに隣接する橙のガードだけに置く。既存の熱・使用量と砂の色は印の上に重ねる。傷や汚れは追加しない。金属が斜面で拾う地面の照り返しと、大判の白い織布を見下ろした時の光沢を強くした。いずれも表示のための近似で、実測した反射率ではない。[置き方と比較結果](docs/material51.md) を参照。

### 依頼52　砂ぼこりと使用の跡（保存版40）

写実の「砂ぼこりと使用の跡」を入れた時の表示上の仮定を記す。以下の寸法、係数、色、付着限界は描画用の設定で、実測値として使わない。世界が記録する光学的厚さ τ、整備、受光、放熱、摩耗、質量は変更しない。[記録と表示の対応・比較結果](docs/weather52.md) を参照。

* 入力は既存の `coverage(τ) = 1 − exp(−τ)`。追尾鏡と折り畳み受光板は `1 − opticalClear` で同じ面の透過率を平均する。記録が 0 なら、隅にも砂を描かない。機体に固定した面の上で、先に埋まる場所を大きい順に選び、面積 10% の B と 50% の A を作る。覆い c が 0、0.1、0.5、1 の順に、画素の覆い c′ を 0、B、A、1 の間で線形補間する。薄い時の倍率 m は 10B。平均は 1 で、同じ場所に順に積もり、縮小時にも面積が保たれる。粒ごとに τ を変えて指数を取ると平均の覆いが小さくなるため、この近似を選んだ。
* 面の長さ約 0.926 m に 7、53、363 周期の揺らぎ（132、17.5、2.55 mm）と画素単位の変動を 0.35、0.45、0.52、0.28 の重みで加える。軸を交換した約 3.15 m の同じ分布を 27% 混ぜ、筒では周長に合わせて整数周にする。シャッターの各羽板は位置を 0.49 × fract(番号 × 0.618034) 周期ずらす。焼結材は既存の気孔の分布で c ± min(c,1−c) の範囲を使い、凹凸を最大 0.72 mm 加える。追尾板は一枚ごとに 256、32、4 分割した格子を縦横に置き、順位の低い c の面積を覆う。周期的なずれは幅の 2.7%、高さの 4.1%、重みは 50、34、16%。1.35 倍の画素幅が格子の 1/4〜1 倍の間で平均に戻す。高さの変動は ±0.22 mm。
* 構造面の上限は基準姿勢の上向き成分 u に対し、上半分は 0.26 + 0.70u、下半分は 0.26 + 0.18u。真上 0.96、鉛直な壁 0.26、真下 0.08、姿勢を繰り返し変える車輪とバケットは一律 0.55。厚さから付着力の桁を見積もるため、半径 r = 25 μm、密度 ρ = 3000 kg/m³、消散効率 Q = 2 の球を仮定。単粒子の断面積 Qπr² と質量 4πρr³/3 の比から、単位面積の砂の重さは 4ρrgτ/(3Q) ≈ 0.0812τ Pa（月の g = 1.624 m/s²）。上記の覆いを保持できる重さに直すと順に約 0.261、0.024、0.0068、0.065 Pa。上向きは支持と再飛散、壁はせん断付着、下面は引き離し、回転部は接触による脱落を含む有効限界と仮定した。
* 飛来方向 d に背を向けた構造面では上限に 1 − 0.22 clamp(n.xy・d,0,1) を掛ける。車体前方を +X とした (rear−front)/(rear+front+scoop) と、着陸脚・足皿に対応する噴口からの水平単位ベクトルだけを使い、分母が 0 の時と方向の記録が無い時は補正しない。受光面、窓、放熱面、反射面、集電部、がいしには上限も隅の補正も掛けない。
* 入り隅は 1〜16 mm で弱まり、遮蔽、溝と座金のくぼみに c(1−c) まで集まる。係数は min(1, くぼみ × 0.61 + 入り隅 + (1−見通し) × 0.55)。c が 0.018〜0.15 でこの効果を立ち上げる。凸角の幅 6 ± 3 mm、プレスの肩と頭の突起では最大 94% を取り除き、接触で磨いた所も露出させる。粒の線形 RGB は (0.14, 0.134, 0.126) の ±10%、粗さ 1、金属度と鏡面・透明膜は 0。粒と塊の傾きを 0.34、0.22 倍して法線に加え、板の筋を残して微細な加工目を弱める。直射は既存の月面の粒状反射を c′ で混ぜる。砂に囲まれた露出金属が拾う照り返しは、上限適用前の c が 0.05〜0.9 の間で強める。既存の下半球の光に面の向き、遮蔽、露出率、色 (0.94,0.95,0.96)、平面 0.045 と縁の加算 1.18（距離 2〜13 mm で減衰）を掛ける。
* 既存の `scuff` は使用記録がある部品に限り摩耗率の平方根を返す。使用値を s とし、塗装の下に s × (9 ± 5) mm の下塗り、その幅の 58% に地金を出す。下塗りは RGB (0.245,0.205,0.156)、粗さ 0.68、非金属。地金は (0.58,0.61,0.64)、金属度 0.94、粗さ 0.235、磨くと最小 0.155。半径 5 mm のボルト頭、角から 3〜32 mm の帯と接触部に細いすれを寄せ、入り隅では抑える。下から地金、下塗り、塗装と印、従来の焼け色、こすれ、砂の順。
* 車輪は |r.wheel| × 0.16 m を走行の目安とし、100 m で飽和。半径 142〜147 mm で接触率 0〜35%、148〜160 mm で 35〜100%。逆走は相殺され得る。刃先は格納姿勢の x = 0.764〜0.814 m、z = 0.424〜0.446 m の範囲で先端に向かって強くする。`r.cutKg` を優先し、無い時は `deposition.mjs` の掘削 1 kg 当たりの τ = 0.001 から `1000 × r.dust.scoop` kg 相当とし、200 kg で飽和。噴流や清掃の影響も受ける代用値で、掘削回数は復元しない。


### 依頼54　レイトレーシング（保存版40）

写実（`level: 'photoreal'`）で「レイトレーシング」を入れ、WebGPU が使える時だけ、太陽の影、1 バウンスの間接光、粗さ 0.62 未満の面の映り込みを光線で求める。表示だけの変更で、世界の計算、発電や熱の日当たり（`terrainLight`）、保存データには影響しない。

* 太陽は半径 `SUN_RADIUS` の一様な円盤。機体の影の縁は円盤へ 2〜8 本、地形の影は 1 フレーム 1 本を最大 60 フレーム平均する。地面から地面への影は 2 cm 浮かせた点から調べる（表示上の仮定。2 cm 未満の起伏は法線で描く）。最初の基地の開けた地面 758 点で `terrainLight` と 99.5 % 一致。
* 間接光は余弦に比例した向きへ 1 本。当たった先の太陽光（影を含む）、地球の光を集める。機体の表示灯は映り込みにだけ出る。砂は `src/regolith.mjs` と同じ散乱の式、ほかは均等拡散と金属の幅広いハイライト。2 回以上の跳ね返りは数えない。今までの「日なたの地面が下から照らす」見積もりは、光線の記録が無い点の初期値としてだけ使う。
* 当たった先の砂の量は表示に使う覆いの値。砂の線形 RGB は従来と同じ (0.14, 0.134, 0.126)。1 本の光線が運ぶ明るさは太陽光の 0.9 倍で頭打ち（ノイズ抑制のための表示上の仮定）。
* 写実の描画倍率の初期値を 115 % から 100 % に変えた。計算の時間と確かめた範囲は [レイトレーシングの文書](docs/ray54.md) を参照。
* VR で船外活動の一人称視点にした時は、両眼それぞれの視点から太陽の影だけを求める。照り返しと映り込み、写実のほかの項目は使わない。格子は画面の 20〜36 %、影の縁の光線は 1 画素 2〜4 本（表示上の仮定）。[VR の影](docs/vr60.md)を参照。

## World layer

| Topic | Simulated | Constants and source | Boundary |
|---|---|---|---|
| Gravity | 1.624 m/s² on every vehicle, load, footing and dust grain. | [NASA Moon by the Numbers](https://solarsystem.nasa.gov/moons/earths-moon/by-the-numbers/). | Uniform field. |
| Sun | South polar ridge at 89.5° S, about 50° W. Hour angle, season and terrain horizon set the visible fraction. The Sun starts at 1.933°. | Synodic month 2,551,443 s. Solar constant 1361 W/m². The request supplies the approximate latitude and 1.5° tilt. | Measured LOLA terrain (see 依頼24 below) and an assumed epoch. |
| Earth | Libration and parallax place Earth near the horizon. A ray from the antenna tests terrain and structures. Earthshine follows the Lambert phase curve up to 0.16 W/m². | Geometric albedo 0.434, radius 6371 km, distance 384,400 km. | Approximate libration. Cloud and land patterns are procedural. |
| Ground temperature | A time-integrated station slab absorbs 88 % of incident horizontal flux. Local slope and terrain shadow determine the equilibrium skin temperature elsewhere. | Albedo 0.12, emissivity 0.95, deep flux 2 W/m², slab capacity 1.9 × 10⁵ J/m²K retained as assumptions. | No depth profile. The crater floor reaches 78.06 K under the adopted deep flux. |
| Radiators | The white inside faces of the two cargo doors share the heat load of assembly, computing and oxygen extraction. A level installation rejects about 13.08 kW at the first upper culmination and 13.96 kW at the first lower culmination. | Drawn geometry, 330 K, long-wave emissivity 0.9 and solar absorptance 0.1. | Isothermal inner skin. The furnace and lander have separate loops. |
| Heaters | Each frame keeps 293 K inside 5 m² of multilayer insulation with effective emissivity 0.03, about 63 W per frame at night. | Assumed insulation. | |
| Power | Service PV 1 kW in full sun, stowed only with an onboard reactor. Added fission unit 10 kWe and 1500 kg. Two-axis tracking array 6 m² at 30 %: 2.45 kW under an unshaded beam. Battery module 32 kWh, optional lander pack 20 kWh each. Loads are only what is running. By default a flat battery throttles every load by the same fraction. See the dispatch rules below. | Kilopower-class mass and output. 200 Wh/kg cells. | No battery temperature limits. Impact dust and damage affect all deployed PV. |
| Wheel on regolith | Bekker sinkage, Janosi-Hanamoto thrust from slip, compaction resistance, weight along the grade, 500 W drive limit. A 380 kg loaded rover sinks 17 mm, needs about 15 % slip on level ground and stalls near 15° of slope. | LRV design soil: n = 1, kc = 1.4 kN/m², kφ = 820 kN/m³, c = 170 Pa, φ = 35°, K = 1.8 cm (Lunar Sourcebook, ch. 9). Rover 180 kg, six rigid wheels 0.32 m × 0.144 m. | All wheels share the load equally. No grousers, lateral slip, tipping or rover-to-rover contact. Slope is sampled at one point. |
| Excavation | A 0.6 m scoop cutting 0.15 m deep at 0.15 m/s moves 20 kg/s of 1500 kg/m³ soil. A full bin takes 9.9 s with sufficient traction. Mining removes material and grading redistributes it on one saved height field. | The same soil constants give 119 N cutting force. | See the ground model below for the scoop footprint and limits. |
| Footings | Each loaded pad or integral sole is a compression-only Bekker spring. The rigid deck and lattice settle together. The support polygon governs overturning. | Forward and aft radii 0.254 and 0.29 m from the shoe geometry. Frame radius 0.085 m. Lander 1,280–4,200 kg on contact. | One sample per sole. Ground reactions are vertical. |
| Intro joints | Sum signed moments of loads and soil reactions. A failed joint releases the branch if it has no surviving connection to the lander. | Frame mass 14 + 16 h kg. Joint rating 3.6 kN·m is an assumption. | One load path per frame at a time. No fragments. |
| Rail carriage | Adhesion limits acceleration to 0.3 × 1.624 = 0.49 m/s² or the 60 N motor limit. Travel speeds are 0.6 m/s on rail and 0.15 m/s climbing. The leading axle stops at an impassable seam. | Assumed friction and motor. Tread, flange and wheelbase from the rendered carriage. | Graph routing with a separate outside climbing face. See crossing model below. |
| Power pickup | Two shoes 0.25 m apart bridging a 0.074 m dead zone, checked every step. | Nominal geometry from the earlier concept. See the [bench study](validation/README.md). | No measured resistance, dust, arcing or bounce. |

## Game layer

| Rule | Now derived from | Still an assumption |
|---|---|---|
| Raw material | Regolith dug at surveyed patches of 570 kg (2.5 m² × 0.15 m × 1500 kg/m³). New patches are surveyed on gentle ground as needed. | Patch size and spacing. |
| Hauling time | Wheel-soil dynamics, bin mass, slope, and a route planned on a 0.5 m grid that closes grades over 20 %. | Rovers stay in the southern work zone. |
| Sieve | 30 kJ/kg in Intro, 36 in Standard and Realistic. 1.5 kW plus 1 kW per extra sieve. | 50 % of the mass passes as feed. |
| Sintering | Mass × 1.5 MJ/kg at 8 kW: 250 K to 1370 K at 0.9 kJ/kgK, 66 % furnace efficiency. | Up to one ship furnace and two builders. |
| Rover production | 60 kg fed to a 3.5 kW line at 0.8 MJ/kg plus 120 kg of imported parts. A tracked pack adds 4.8 MJ. | Specific energy. Precision parts are imported. |
| Oxygen | Electrolyse sieve rejects at up to 4 kW. Track liquid mass, boil-off, transfers and residual slag. | Specific energy and ilmenite proxy below. |
| Supply flights | Launch and lunar mass ratios, the reference transfer, receiver-level dust and collector routes | Three stack sizes, dry mass, packaging, launch tariff and landing field |
| Score | Local mass in commissioned assets divided by that mass plus dry imports, shown as a percentage. | Attribution boundary below. |
| Credits | One-off milestones, measured visitor services, transferred oxygen and billable compute. | All tariffs are assumptions. |
| Tutorial | | A complete production chain enables training. Flight plans missing a required link begin in free build with logistics available. |

The camera cuts, deployment sequence and tutorial lock are scripted. The prices are assumptions.

## 現実度ごとの経済設定

`src/economy.mjs` が初期資金、44契約、客機サービス・酸素・計算の単価、船体と65品目の価格、打ち上げ料金をまとめている。すべてゲーム上の**仮定**。この節以外の金額例と品目表は、特記しない限り「標準」の既定値。現実度と積み荷の見本は別々に選ぶ。新規の初期選択は「入門」と標準構成。

| 経済の項目 | 入門 | 標準 | 現実 |
|---|---:|---:|---:|
| 初期資金（Cr） | 1450 | 1350 | 1340 |
| 船体・全品目の標準価格に対する係数 | 0.95 | 1 | 1 |
| 船体一式（Cr） | 171 | 180 | 180 |
| 打ち上げ換算（米ドル/Cr） | 800000 | 700000 | 700000 |
| 小型・中型・大型・特大型（Cr） | 43.13 / 78.13 / 152.50 / 207.84 | 49.29 / 89.29 / 174.29 / 237.54 | 49.29 / 89.29 / 174.29 / 237.54 |
| ふるい・セル・回収車（Cr） | 42 / 54 / 150 | 35 / 45 / 125 | 35 / 45 / 125 |
| 舗装・酸素製造・越夜（Cr） | 78 / 72 / 96 | 65 / 60 / 80 | 65 / 60 / 80 |
| 分光観測・線量計（Cr） | 21.6 / 6 | 18 / 5 | 18 / 5 |
| 電解炉・鉄・タイロッド・車輪・送電（Cr） | 66 / 78 / 102 / 114 / 96 | 55 / 65 / 85 / 95 / 80 | 55 / 65 / 85 / 95 / 80 |
| 板ガラス・繊維・1 W・1 kW・採氷照射（Cr） | 48 / 54 / 78 / 150 / 108 | 40 / 45 / 65 / 125 / 90 | 40 / 45 / 65 / 125 / 90 |
| 位置検出・非常停止・コア制御・炉調節・無加熱走行（Cr） | 36 / 42 / 78 / 66 / 132 | 30 / 35 / 65 / 55 / 110 | 36 / 45 / 85 / 70 / 145 |
| 舗装路・採氷線・水管・塔連系・無人輸送（Cr） | 90 / 174 / 120 / 192 / 240 | 75 / 145 / 100 / 160 / 200 | 93.75 / 181.25 / 125 / 200 / 250 |
| 格納庫・備蓄・気密・連結・受け入れ（Cr） | 114 / 150 / 192 / 222 / 270 | 95 / 125 / 160 / 185 / 225 | 120 / 155 / 200 / 230 / 280 |
| 有人便・無事故・退避・船外交換・常駐（Cr） | 288 / 432 / 312 / 384 / 1440 | 240 / 360 / 260 / 320 / 1200 | 300 / 450 / 325 / 400 / 1500 |
| モーター・三極管・制御・月産車・増設炉・閉鎖率（Cr） | 60 / 48 / 90 / 144 / 192 / 288 | 50 / 40 / 75 / 120 / 160 / 240 | 50 / 40 / 75 / 120 / 160 / 240 |
| 鋼材販売（Cr/kg） | 0.60 | 0.50 | 0.40 |
| 無飛散・再使用・試射・弾道・周回（Cr） | 108 / 216 / 168 / 312 / 1080 | 90 / 180 / 140 / 260 / 900 | 115 / 225 / 175 / 325 / 1125 |
| 鉄殻加圧・埋め戻し備蓄・横穴常駐・分業（Cr） | 216 / 300 / 1680 / 420 | 180 / 250 / 1400 / 350 | 225 / 312.5 / 1750 / 437.5 |
| 遠征出発・会合・固定・水・帰還出発（Cr） | 108 / 168 / 90 / 132 / 216 | 90 / 140 / 75 / 110 / 180 | 112.5 / 175 / 93.75 / 137.5 / 225 |
| 着陸料（Cr/回） | 18 | 15 | 12 |
| 給電（Cr/kWh） | 0.036 | 0.03 | 0.024 |
| 通信（Cr/GB） | 0.03 | 0.025 | 0.02 |
| 全サービス加算（Cr/地球日） | 1.2 | 1 | 0.8 |
| 酸素販売（Cr/kg） | 0.12 | 0.1 | 0.08 |
| 計算（Cr/kWh） | 2.4/700000 | 2/700000 | 2/700000 |

打ち上げ料金は（固定費1,000万米ドル + ブースター質量 kg × 350米ドル/kg）÷ 表の換算額。再使用は変動費のうち節約できたTLI質量比だけ差し引く。入門の優遇換算は輸送だけに適用する。現実では従来の機体規模に応じた費用と地上計算の価格比を維持し、客機の割増契約を標準の8割と置いた。標準と現実の通常運賃・品代は同じ。実際の月面取引価格や採算を検証した値ではない。

「詳細設定」の初期資金・収入・価格は現実度の金額を各1倍とし、0.10～3.00倍を0.05刻みで指定する。収入は契約・客機・酸素・計算、価格は基本構成・全品目・初便と補給の運賃および再使用値引きに一度ずつ掛ける。計算途中では丸めない。変更して出発すると得点の収支画面に「調整あり」と記録する。現実度の選び直しは個別設定を戻し、「倍率を戻す」は経済の倍率だけを戻す。質量、容積、推進剤、電力、作業時間、契約条件、月産比率の式には経済設定を使わない。

保存版14から出発時の単価表・倍率と調整の有無を保存する。単価表のない過去の版13のデータを開発用の復元関数に渡す場合に限り、一律だった旧料金（現在の標準）を継続し、「旧料金」と表示する。ブラウザーで読み込む現行の保存形式は[依頼30](#deep30)を参照。支払済みの契約・注文は精算し直さない。

## 達成契約と月産比率（全現実度）

段階は推奨順。資金と設備があれば先に後段を試せる。入門も共通で時間給、回収車ごとの反復ボーナス、He-3 採取・射出、地球送電の収入は廃止した。旧設備を電解槽やラックに無償転用せず、それぞれの機器を地球から輸送する。保存版13で資材の原産地、契約履歴、電池の状態を導入した。版14で遠隔地形、噴射、氷、水、炉と電線などを、版15で施工済みの面、焼成ロット、補強材、破断状態などを加えた。旧版の自動変換は版25から版26のみ。

宇宙機関の月面配送・技術実証を想定する。依頼文にある CLPS 型の一括受注を参考に、実証ごとに数千万米ドル規模、小口案件はその一部と置いた**仮定**。既存の 1 Cr = 70 万米ドルを使い、実契約額との外部照合はしていない。世界が作業を終えた時点で、保存する契約 ID ごとに一度だけ支払う。最初の3件で標準と現実は205 Cr、入門は246 Cr。残額と合わせて下の中型便を手配できる。

| 検収条件 | Cr | 百万米ドル | 数え方 |
|---|---:|---:|---|
| 原土200 kgをふるう | 35 | 24.5 | 搬入累計から未処理分を引く。輸入原料を含めない |
| 月産材だけでセルを結合 | 45 | 31.5 | 最小18.8 kg。初期セルと輸入材混合品を除く |
| 月産部品60 kgの回収車を完成 | 125 | 87.5 | 追加の120 kgは地球製。完成して搬出口を出られた時点 |
| 着陸場を舗装 | 65 | 45.5 | 9組180 kgを敷設。再舗装は再請求できない |
| 酸素1 kgを抽出 | 60 | 42 | 製造累計。タンク間の移送と売買で増えない |
| 日没から日の出まで通電 | 80 | 56 | 基本負荷と設置済みセルの保温を1 tickでも欠くと次の夜に再挑戦 |
| 衝突噴煙の分光観測 | 18 | 12.6 | 搭載カメラで少なくとも1層の観測を取得 |
| 商用線量計を設置 | 5 | 3.5 | 初便は地球で取付済み、補給便は回収車が据え付けた時点。受動式、計測値や試料の地球返送は未実装 |

得点は 100 × L / (L + E) %。L は結合中のセル・搭載機器、完成済み回収車、敷設済み舗装に使う月産部材。E は初便の接地質量と補給で基地に受け入れた地球製品の累計。地球由来の在庫・容器も数え、喪失しても E は減らさない。初便の推進系に一体で見積もった残留物は船体に含める。輸送業者の着陸機、客機、燃料・液化ガス、掘った原土・残渣・スラグ、未使用の月産材は対象外。輸入焼結材を優先して消費し、その分は L に入れず回収しても原産地を保持する。例えば初号車完成時は L = 82 + 135 + 60 = 277 kg、E = 4,191 kg で6.20 %。下記2便を受け入れた後は L = 457 kg、E = 4,191 + 305 + 150 − 60 = 4,586 kg で9.06 %。別に契約数、基本負荷を満たした稼働時間、納品量、残高を記録する。

地球製の予備品は既存質量から焼結材と精密コアを引いた分を使う。初便の230 kgからベルト16、巻線機41、組立機50、回収車120 kgを出すと残り3 kg。追加セル用の追尾パネル15、蓄電池70、ふるい40、遠隔配置を省略した場合の原子炉1,200 kgも同じ勘定。専用の薄膜と鏡は別在庫とする。異種の部品を質量単位で融通できるのは簡略化。追加120 kgの価格は80 × 120 / 230 ≈ 41.74を42 Crに丸め、梱包体積0.20 m³とする**仮定**。

### 資金繰りの再現

`node tests/economy.mjs` で3現実度と2構成を実走する。初期地質シード554、個別調整なし。経済の回帰試験は基地側の受信後の操作を直接呼び、通信速度による操作の待ち時間を除く。計算・客機の売上には回線状態を反映する。残高は初期資金から初便・発注済みの全補給費を引き、検収済み契約・客機売上・計算売上を足した値と各時点で照合する。資金・在庫の注入はない。金額はCrで小数第2位まで、時刻は月面で操作を始めてからの秒数。経過時間を収入として加算しない。

**標準構成**では、標準と現実で最初に500 m先へ原子炉を運んで接続時に起動し、帰投を待つ。残量200 kg以上の地点を選んで手動で3往復し、セル3個にベルト・巻線機・組立機を設置する。回収車完成で補給が解禁される。中型便Aはケーブル・抽出装置・タンク・線量計の計305 kg。1号車を西へ退避させ、原土搬入が1,540 kgに達して2号車が東側の次の採掘地点に着いたら回路を停止する。放置すると掘削跡が敷設経路を塞ぐことがある。舗装後に客機を受け入れ、酸素在庫が51 kgを超えたら50 kgを給油する。小型便Bは計算ラックとメタン缶の計150 kg。設置後は抽出を止め、日照と地球への直接見通しが揃ってから1時間分の計算を売る。客機と通信できない期間は給電分だけを収入にする。

| 標準構成の残高（Cr） | 入門 | 標準 | 現実 |
|---|---:|---:|---:|
| 初便購入後 | 238.01 | 55.46 | 45.46 |
| 最初の契約（ふるい） | 280.01 | 90.46 | 80.46 |
| セル結合 | 334.01 | 135.46 | 125.46 |
| 回収車完成（3契約） | 484.01 | 260.46 | 250.46 |
| 中型便A発注 | 256.73 | 14.18 | 4.18 |
| 中型便A搬入・線量計設置 | 262.73 | 19.18 | 9.18 |
| 酸素1 kg製造・舗装 | 412.73 | 144.18 | 134.18 |
| 客機着陸 | 430.73 | 159.18 | 146.18 |
| 接続後24時間 | 431.60 | 159.90 | 146.75 |
| 酸素50 kg販売完了 | 440.78 | 167.54 | 152.87 |
| 小型便B発注 | 329.25 | 46.25 | 31.58 |
| 越夜達成・地球回線回復後1時間 | 432.39 | 130.89 | 115.29 |

**最小構成**は船体と基本電源だけで降りる。回収車もふるいもなく、原土の契約より先に補給が必要になる。大型便に回収車1台、追尾パネル2枚、電池・ふるい・炉・レール・初期セル・結合機・工場予備品を各1組、計1,365 kg積む。車は自走で降りて残りを据え付ける。標準・現実では長い搬入往復で消耗した車輪と軸受をここで結合機に順番に修理させ、予備品を合計2 kg使う。2地点の計1,140 kgを手動で回収し、同じ生産ラインを作る。1号車を西に移し、増車を指示する。2号車が掘り始めたら回路を止め、同じ中型便Aを発注する。敷設中に止まったら経路を再指示し、客機への接続で止まったら抽出回路を切って再指示する。入門は舗装後すぐに客機を予約する。標準・現実では500 m搬入に時間がかかり、この時点で予約すると実地形での長い日陰に到着する。給電できる時間に迎えるため、到着目標を開始後2,980,000秒として飛行時間を引いた時刻まで待って予約する。接続後は抽出回路の優先順位を下げて客機への供給を優先する。この試走では接続後の最初の24時間は地球方向が遮られ、通信料と全サービス加算はゼロ。

| 最小構成の残高（Cr） | 入門 | 標準 | 現実 |
|---|---:|---:|---:|
| 初便購入後 | 1200.88 | 1080.71 | 1070.71 |
| 大型便発注・設備搬入 | 476.48 | 304.43 | 294.43 |
| 最初の契約（ふるい） | 518.48 | 339.43 | 329.43 |
| セル結合 | 572.48 | 384.43 | 374.43 |
| 回収車完成（3契約） | 722.48 | 509.43 | 499.43 |
| 中型便A発注 | 495.20 | 263.14 | 253.14 |
| 中型便A搬入・線量計設置 | 501.20 | 268.14 | 258.14 |
| 酸素1 kg製造・舗装 | 651.20 | 393.14 | 383.14 |
| 客機着陸 | 669.20 | 408.14 | 395.14 |
| 接続後24時間 | 669.74 | 408.86 | 395.72 |
| 酸素50 kg販売完了 | 705.35 | 413.90 | 399.75 |

依頼26の走行履歴による締まりを含め、標準・最小の計6航程を同じ指示で再走した。依頼29で来訪機にも補給機と同じ噴射・砂付着を適用した。未封止の舗装で発電量の影響を受ける入門の最小構成では、酸素50 kgの販売時刻が 3,252,980.0 秒から 3,257,060.0 秒へ、滞在中の収入を含む残高が 705.82 Cr から 705.86 Cr へ変わった。標準・現実の最小構成ではどちらも販売時刻が 1.1 秒遅くなった。表には再計測した値を使う。

依頼35で車輪の静止条件、接触と掘削の計算を変更したため、同じ指示で6航程を再計測した。標準構成の初回ふるい処理や中型便の発注・搬入などで秒の小数部に差があり、表の時刻を更新した。全航程の残高は上記の表と0.01 Cr単位で一致した。

依頼37で全車の電源を車載電池と太陽電池に統一し、組立時の充電とドック待ちも含めて6航程を再計測した。入門の標準構成で回収車完成は68,014.5秒。入門の最小構成は客機滞在中の給電可能時間が変わり、給油終了時は705.16 Cr。

依頼38で停車中の受信機と保温、ドック給電を含め、同じ指示で6航程を再計測した。残高と時刻の3表にはこの値を使った。標準構成では全現実度で酸素50 kgの販売終了が120秒遅れた。入門では地球回線回復後1時間の残高が432.393969 Crになった。入門の最小構成では中型便A発注が375.3秒、酸素50 kgの販売終了が26,640秒遅れた。客機の滞在時間と給電等の実績で収入が変わり、販売終了時の残高は705.353840 Cr。標準・現実の4航程では全段階の残高が0.01 Cr単位で従来と一致した。単価は変更していない。

依頼44で経路の線分と終点の通行判定を改め、同じ 6 航程を再計測した。車庫前や補給便の脇での走行時間が変わるため下表を更新した。価格と支払い条件は同じ。入門の最小構成の酸素販売終了時の残高は 705.353853 Cr で、残高表の 0.01 Cr 単位では全航程で従来と一致する。

| 到達時刻（秒） | 入門 | 標準 | 現実 |
|---|---:|---:|---:|
| 標準構成・最初の契約 | 4020.6 | 115477.0 | 115477.0 |
| 標準構成・中型便A発注 | 68014.4 | 190999.7 | 190999.8 |
| 標準構成・中型便A搬入 | 333635.4 | 494629.2 | 494629.3 |
| 標準構成・酸素50 kg販売 | 1041320.0 | 1199180.0 | 1199180.0 |
| 最小構成・大型便搬入 | 265927.2 | 377770.4 | 377770.4 |
| 最小構成・最初の契約 | 269945.5 | 387819.5 | 387819.5 |
| 最小構成・中型便A発注 | 358924.8 | 498721.7 | 498722.1 |
| 最小構成・酸素50 kg販売 | 3206900.0 | 3071714.0 | 3071714.0 |

**調整の根拠**。変更前に全モード共通の1,350 Crで同じ手順を試すと、標準構成は中型便Aの発注後14.18 Cr、最小構成は大型便発注後304.43 Crだった。標準構成の中型便発注が最も資金に余裕のない時点となるため、これを基準にした。

- 入門は中型便Aの費用227.275 Crをもう一度払える程度にした。残高256.73 Crから、小型便で回収車を1台買い直す147.625 Crを払っても109.11 Cr残る。重複設備の発注制限や失った機体の物理的な制約は残る。
- 標準は中型便Aの246.2857 Crを払える旧設定を維持した。現実は最初の3契約後の必要初期資金 1,294.5357 + 246.2857 − 205 ≈ 1,335.82 Cr を10 Cr単位で切り上げた。中型便Aに7 Crのメタン缶を追加すると標準は購入でき、現実では2.82 Cr不足する。線量計の報酬は据付後に入るため発注資金には使えない。
- 最小構成は原子炉を運ばずに節約できるが、20 kWhと追尾パネルだけでは最初の約181.6時間の地形遮蔽を通して給電できず、越夜契約を逃す。酸素製造が止まり、入門では既に接続済みの客機への給電も止まる。販売完了は日照回復後になる。手順や作業速度が変われば受注時刻と提供可能時間も変わる。標準構成の最後の1時間に販売できた計算は各3.2 kWhで、計算収入だけでは輸送費を賄えない。

`node tests/economy.mjs --shots` は現実・標準構成の各時点を `logs/astra12b/` に保存する。`node build.mjs --qa` 後、`python tests/shot.py logs/astra12b` の次の引数に撮影手順のJSON配列を渡す。分割貨物の仕組みだけを調べる別試験 `tests/first-supply.mjs` では、資金不足を確認後に限り残高を375 Crに設定している。上表の試走とは別である。

## Planning the first flight

At Standard realism the player buys the complete mission with **1,350 Cr** before starting either clock. The standard load costs 877 Cr. The factory lander costs 180 Cr as one set and the original launcher costs (10,000,000 + 350 × 446,500) / 700,000 = 237.535714… Cr. The remaining 55.464286… Cr covers a small launch or a preflight mirror kit. Adding the mirror leaves 20.464286… Cr. Carry the exact balance to the surface. There is no income in the planner or film. The balance changes only with contract payments, delivered services and purchases.

### What can fly

The required **1,280 kg** buys landing, deployment, daytime power and communications. It comprises 550 kg of hull, legs and bay structure, 360 kg of tanks, propulsion and residuals, 210 kg of doors and plumbing and 160 kg of services. Services include controls, wiring, cooling, radio and a small tracking panel rated at the 1 kW base load. Assume it operates at 30% efficiency over about 2.45 m², scaled by visible disc fraction. It stays folded only for the simplified onboard fission option. During remote deployment it supplies the base and can continue generating after connection. The main hull, including its garage, has fixed dimensions. Assume **7 m³** of usable internal cargo space, **5,650 kg** of propellant capacity and the deck sockets listed below. These are packing allowances. The aggregate check does not solve internal three-dimensional packing.

The two flight planners share unit masses and packing volumes in `src/supply.mjs` and prices and tariffs in `src/economy.mjs`. Additional prices, sockets and crate splits are game assumptions. A dash in the mount column means the hold or fleet limits apply. The last column counts transport crates per unit on later flights.

| Optional item | kg | m³ | Cr | Ship mounts | Standard quantity | Crates |
|---|---:|---:|---:|---:|---:|---:|
| Fission, 10 kW | 1500 | 2 | 200 | 1 | 1 | 8 |
| Tracking PV, 6 m² | 55 | 0.20 | 45 | 2 | 0 | 1 |
| Battery, 20 kWh | 100 | 0.16 | 40 | 4 | 1 | 1 |
| Roll-out PV | 12 | 0.08 | 25 | — | 3 | 1 |
| Mirror membrane and drive | 9 | 0.10 | 35 | — | 0 | 1 |
| Sieve and hopper | 160 | 0.40 | 50 | 1 | 1 | 2 |
| Furnace and receiver | 350 | 1 | 120 | 1 | 1 | 4 |
| Rails, hoist and traverser | 145 | 0.40 | 45 | 1 | 1 | 2 |
| Starter frame | 30 | 0.20 | 12 | 1 | 1 | 1 |
| Builder | 60 | 0.20 | 55 | 2 | 2 | 1 |
| Collector | 180 | 1.20 | 110 | — | 1 | self-propelled |
| Workshop and rover spares | 230 | 0.40 | 80 | 1 | 1 | 2 |
| Feed, per kg | 1 | 1/1500 | 0.45 | — | 0 | bulk |
| Precision core | 60 | 0.10 | 35 | — | 1 | 1 |
| Spectral camera | 20 | 0.06 | 30 | 1 | 0 | 1 |
| Power cable, data pair, cryogenic hose and pump | 25 | 0.10 | 15 | 1 | 0 | 1 |
| Oxygen plant | 180 | 0.48 | 95 | 1 | 0 | 2 |
| Cryogenic tanks | 90 | 0.40 | 45 | 1 | 0 | 2 |
| Regenerative fuel cell | 80 | 0.20 | 110 | 1 | 0 | 1 |
| High-pressure H₂ and O₂ vessels | 65 | 0.20 | 35 | 10 | 0 | 1 |
| Molten regolith store | 75 | 0.24 | 40 | 1 | 0 | 1 |
| Methane and container | 70 | 0.20 | 7 | 1 | 0 | 1 |
| Compute rack | 80 | 0.20 | 65 | 1 | 0 | 1 |
| Commercial passive dosimeter | 10 | 0.02 | 2 | 1 | 0 | 1 |
| Replacement parts | 120 | 0.20 | 42 | — | 0 | 1 |
| Steel tie rods and anchor shoes, pair | 3 | 0.02 | 4 | — | 0 | 1 |
| Local relay mast | 12 | 0.04 | 10 | 1 | 0 | 1 |
| Molten regolith cell and foundry | 260 | 0.80 | 78 | 1 | 0 | 4 |
| Extrusion and wire mill | 140 | 0.40 | 44 | 1 | 0 | 2 |
| Wire electron-beam printer | 180 | 0.60 | 96 | 1 | 0 | 4 |
| Compact machine tool | 90 | 0.24 | 33 | 1 | 0 | 1 |
| Spare inert anode | 8 | 0.02 | 7 | 1 | 0 | 1 |
| Glass kiln, annealer and Pt drawing head | 150 | 0.44 | 52 | 1 | 0 | 2 |
| Si refiner and evaporation source | 100 | 0.32 | 74 | 1 | 0 | 2 |
| Spare Pt alloy nozzle | 1 | 0.004 | 8 | 4 | 0 | 1 |
| Spare source crucible | 2 | 0.008 | 5 | 4 | 0 | 1 |
| Dopant pack | 1 | 0.004 | 9 | 4 | 0 | 1 |
| Tracker controller and drives | 2 | 0.008 | 5 | 24 | 0 | 1 |
| Precision wiring and connectors | 1 | 0.004 | 2 | 24 | 0 | 1 |
| Rolling bearings | 0.5 | 0.002 | 2 | 24 | 0 | 1 |
| Semiconductor controller | 0.05 | 0.002 | 6 | 24 | 0 | 1 |
| Position encoders | 0.5 | 0.002 | 3 | 24 | 0 | 1 |
| Navigation camera | 1 | 0.004 | 4 | 24 | 0 | 1 |
| BaO cathode kit | 0.01 | 0.002 | 2 | 24 | 0 | 1 |
| Solid lubricant | 0.1 | 0.002 | 1 | 24 | 0 | 1 |
| Vacuum seals | 0.5 | 0.002 | 2 | 24 | 0 | 1 |
| Refractory insert | 6 | 0.012 | 6 | 24 | 0 | 1 |
| Electrode assembly | 8 | 0.02 | 7 | 24 | 0 | 1 |
| Passivation kit | 0.1 | 0.002 | 1 | 24 | 0 | 1 |
| Traction pack | 8 | 0.02 | 7 | 128 | 0 | 1 |
| Power stage and commutator | 1 | 0.004 | 4 | 24 | 0 | 1 |
| Magnetic test station | 8 | 0.018 | 12 | 24 | 0 | 1 |
| Matched ferrites | 0.015 | 0.0002 | 2 | 24 | 0 | 1 |
| Vacuum contacts | 0.01 | 0.0001 | 1 | 24 | 0 | 1 |
| Inverter | 2 | 0.006 | 6 | 24 | 0 | 1 |
| Twin screw drives, winch, clamps and gauge | 48 | 0.12 | 36 | 64 | 0 | 1 |
| Heavy shop electrodes and lining | 200 | 0.24 | 175 | 64 | 0 | 2 |
| Heavy shop power supply | 300 | 0.24 | 450 | 64 | 0 | 4 |
| Rolling and forging drive | 150 | 0.20 | 225 | 64 | 0 | 2 |
| Welder and wire feeder | 150 | 0.20 | 300 | 64 | 0 | 2 |
| Radiator pumps and valves | 120 | 0.18 | 200 | 64 | 0 | 2 |
| Heavy equipment controls | 90 | 0.12 | 270 | 64 | 0 | 1 |
| Heavy equipment seals and lubricants | 60 | 0.08 | 120 | 64 | 0 | 1 |
| Wheel drive | 80 | 0.10 | 120 | 64 | 0 | 1 |
| Drum drive | 120 | 0.16 | 180 | 64 | 0 | 2 |
| Heavy linear actuator | 40 | 0.08 | 60 | 64 | 0 | 1 |
| Drum teeth and wear plates | 60 | 0.04 | 90 | 64 | 0 | 1 |
| Crane winch, brake and rope | 110 | 0.16 | 165 | 64 | 0 | 2 |
| Crane slewing bearing and drive | 180 | 0.20 | 270 | 64 | 0 | 2 |
| Leg carrier wheel drive | 45 | 0.06 | 70 | 64 | 0 | 1 |
| Leg carrier joint drive | 35 | 0.07 | 55 | 64 | 0 | 1 |
| Paver microwave source and supply | 300 | 0.40 | 450 | 64 | 0 | 4 |
| Propellant plant electrolyser, 40 kW | 300 | 0.40 | 900 | 64 | 0 | 4 |
| Propellant plant hydrogen liquefier | 300 | 0.40 | 1100 | 64 | 0 | 4 |
| Propellant plant tank lining, valves and pumps | 240 | 0.40 | 420 | 64 | 0 | 4 |
| Propellant plant insulated line, 50 m | 100 | 0.24 | 150 | 64 | 0 | 2 |
| Landing lamp for a large pad | 14 | 0.04 | 18 | 64 | 0 | 1 |
| Control tower radar, radio and cameras | 180 | 0.24 | 700 | 64 | 0 | 2 |
| Paver power lead and reel, 250 m | 175 | 0.24 | 125 | 64 | 0 | 2 |
| Crewed base air and water recycling | 300 | 0.80 | 900 | 64 | 0 | 4 |
| Crewed base cabins, galley, workshop and medical bay | 300 | 0.96 | 900 | 64 | 0 | 4 |
| Crewed base suitport and hatch | 200 | 0.50 | 600 | 64 | 0 | 2 |
| Crewed base radiator, pumps and valves | 180 | 0.40 | 540 | 64 | 0 | 2 |
| Control tower pressure pane, three layers | 150 | 0.30 | 600 | 64 | 0 | 2 |
| Reactor quarter of a core with fuel and reflector | 340 | 0.48 | 600 | 64 | 0 | 4 |
| Reactor shield segment, lithium hydride and tungsten | 165 | 0.12 | 60 | 64 | 0 | 2 |
| Reactor heat engine and generator module | 100 | 0.20 | 150 | 64 | 0 | 1 |
| Reactor radiator panel, 10 m² | 60 | 0.20 | 60 | 64 | 0 | 1 |
| Reactor voltage converter and controls | 120 | 0.24 | 150 | 64 | 0 | 2 |
| Reactor 3 kV cable, two of four strings, 1 km | 195 | 0.24 | 90 | 64 | 0 | 2 |
| Reactor connection box at the base | 207 | 0.40 | 180 | 64 | 0 | 3 |
| Fusion superconducting magnet segment | 400 | 0.60 | 900 | 64 | 0 | 4 |
| Fusion plasma vessel section | 200 | 0.44 | 350 | 64 | 0 | 2 |
| Fusion radio-frequency heater, 100 kW | 250 | 0.60 | 400 | 64 | 0 | 3 |
| Fusion battery bank | 250 | 0.44 | 150 | 64 | 0 | 3 |
| Helium-3 oven with heat pipes, 700 °C | 400 | 0.80 | 300 | 64 | 0 | 4 |
| Helium-3 bottle, 100 g, with deuterium | 10 | 0.03 | 3 | 64 | 0 | 1 |
| Reactor frame, legs and radiator lift | 120 | 0.40 | 40 | 64 | 0 | 2 |
| Ground survey train | 57 | 0.33 | 40 | 64 | 0 | 1 |
| Service robot | 70 | 0.35 | 50 | 64 | 0 | 1 |
| Five survey cars | 26 | 0.15 | 18 | 64 | 0 | 1 |
| Survey and relay pillar (1.8 m) | 60 | 0.20 | 40 | 64 | 0 | 1 |
| Survey and relay pillar | 75 | 0.25 | 50 | 64 | 0 | 1 |
| Survey and relay pillar (5 m) | 95 | 0.33 | 65 | 64 | 0 | 1 |
| Survey drive, battery and controller | 2.15 | 0.012 | 3 | 64 | 0 | 1 |
| Cable cart | 40 | 0.30 | 35 | 64 | 0 | 1 |
| Pole erector with auger | 120 | 0.70 | 85 | 64 | 0 | 2 |
| Cable trencher | 30 | 0.20 | 30 | 64 | 0 | 1 |
| Insulated pair · 100 m | 10 | 0.04 | 4 | 64 | 0 | 1 |
| Relay pole with stays | 10 | 0.06 | 8 | 64 | 0 | 1 |
| Backup laser and receiver | 8 | 0.04 | 20 | 64 | 0 | 1 |
| Solar park · outrigger and bin | 20 | 0.20 | 30 | 64 | 0 | 1 |
| Solar park · turntable, winch and controls | 49 | 0.24 | 100 | 64 | 0 | 1 |
| Solar park · nested mast section | 10 | 0.088 | 11 | 64 | 0 | 1 |
| Solar park · folding crossbeam | 20 | 0.20 | 40 | 64 | 0 | 1 |
| Solar park · 6 m² Earth panel | 10 | 0.12 | 32 | 64 | 0 | 1 |
| Ryugu power, bags, oven & avionics | 24 | 0.15 | 55 | 64 | 0 | 1 |
| Boulder grapples | 6 | 0.03 | 9 | 64 | 0 | 1 |
| Return pod & cryocooler | 8 | 0.06 | 32 | 64 | 0 | 1 |
| 120 g launch cradle | 12 | 0.04 | 11 | 64 | 0 | 1 |
| Excavation head, skip & shaft hoist | 92 | 0.22 | 41 | 64 | 0 | 1 |
| Sealed flight tank | 1 | 0.01 | 0.5 | 64 | 0 | 1 |
| Erector, bucket and loading hoists | 130 | 0.24 | 25 | 64 | 0 | 1 |
| Buried conveyor, 5 m | 42 | 0.1 | 3 | 64 | 0 | 1 |
| Coils and guides, 10 m | 99 | 0.12 | 2 | 64 | 0 | 1 |
| Solid-state switching rack | 25 | 0.04 | 8 | 64 | 0 | 1 |
| Flywheel bank | 100 | 0.18 | 10 | 64 | 0 | 1 |
| Pulse capacitors | 100 | 0.16 | 6 | 64 | 0 | 1 |
| Ice electrolysis, liquefier and tanks | 98 | 0.24 | 74 | 64 | 0 | 1 |
| Shadow precooler and loop | 86 | 0.22 | 31 | 64 | 0 | 1 |
| Hydrolox conversion | 42 | 0.14 | 19 | 64 | 0 | 1 |
| Beacon and lights | 3 | 0.01 | 5 | 64 | 0 | 1 |
| Ceramic sealant and vacuum head | 6 | 0.02 | 3 | 64 | 0 | 1 |
| Pressurised jet bridge | 92 | 0.20 | 39 | 64 | 0 | 1 |
| Folded pressure room | 150 | 0.24 | 60 | 64 | 0 | 1 |
| Folded passage | 55 | 0.12 | 20 | 64 | 0 | 1 |
| Docking ring and hatch assembly | 28 | 0.06 | 12 | 64 | 0 | 1 |
| Airlock | 90 | 0.20 | 35 | 64 | 0 | 1 |
| Pressure window | 6 | 0.012 | 5 | 64 | 0 | 1 |
| N₂ bottle, 20 kg usable | 30 | 0.06 | 7 | 64 | 0 | 1 |
| Water container, 10 kg usable | 12 | 0.02 | 4 | 64 | 0 | 1 |
| Airtight patch | 1 | 0.004 | 2 | 64 | 0 | 1 |
| Compute chip | 0.025 | 0.002 | 8 | 64 | 0 | 1 |
| Precision cartridge | 0.04 | 0.002 | 5 | 64 | 0 | 1 |

Ship hardware is factory fitted on Earth. Up to five collectors fit the first bay by volume. The first drives down on camera. Any others finish deployment at the cut to the surface. Loose film and mirror kits start stowed. Ship batteries arrive full on the first flight, while replacements add capacity and charge from the bus. The optional camera draws 50 W and reports horizontal irradiance in Industry. Its observation is a model reading. The spares set enables installation and use of the three workshop stages. The spare parts pool is debited in kilograms when a build is committed. The ship-mounted trackers ignore mutual shading and collision with future extensions.

### Launcher and burns

| Launcher | Booster kg | Height m | TLI limit kg | Maximum whole kg at touchdown | Optional cargo kg before volume, mounts and cost | Launch Cr |
|---|---:|---:|---:|---:|---:|---:|
| Small | 70000 | 46.08 | 1544.233 | 658 | Cannot lift the base | 49.29 |
| Medium | 150000 | 54.34 | 3309.071 | 1410 | 130 | 89.29 |
| Large | 320000 | 64.93 | 7059.351 | 3010 | 1730 | 174.29 |
| Heavy, first flight only | 446500 | 70.50 | 9850.000 | 4200 | 2920 | 237.54 |

The launch stack scales the two stages by the supply mass ratio k. Their lengths and diameters scale by ∛k. The 17.5 m upper enclosure retains its full width around the same folded factory. The effective drag area and fairing mass still scale by k, an aerodynamic and structural simplification. The Small class is available for comparison. Even the bare lander needs about 3,002 kg at TLI. The pod dry-mass and 0.4% trim allowances below apply only to subsequent cargo flights.

Let L be 1,280 kg plus the manifest. Work backwards from contact with the reference descent guidance below. Mass at the start of belly braking is L exp[(Δv_brake + Δv_vertical)/(325 g₀)]. Multiply by exp[(Δv_capture + Δv_deorbit)/(342 g₀)] for the mass just before capture. Divide by the reference ratio 9,813.83760 / 9,850 to get wet mass T including trim. The difference T − L fills the tanks. Initial stack mass is 542,100k + T. Starting at T ≈ 9,850 L / 4,200, iterate the actual ascent, transfer and inverse lunar solution up to four times for agreement within 0.000001 kg. Overweight drafts use the reference ratios for the displayed estimate.

The upper stage pitch target is −10° − 5° × (1 − T / TLI limit). Solve the initial turn bias by secant iteration for zero radial velocity at circular speed. Check liftoff thrust, fairing release above 100 km at less than 50 Pa, circular velocity components within 0.01 m/s, transfer and mass convergence, reference upper-stage reserve, both lunar thrust limits and the unrounded TLI ceiling. The display uses event times and state samples from this solution. The next section gives the original full-load reference used for calibration.

| Preset | Class | Cargo m³ | Contact kg | Axial kg | Belly kg | Trim kg | Propellant kg | Wet kg | Cost Cr | Left Cr |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Standard | Heavy | 6.50 | 4191 | 2366.832 | 3234.976 | 36.085 | 5637.893 | 9828.893 | 1294.54 | 55.46 |
| Minimum | Medium | 0 | 1280 | 722.877 | 988.015 | 11.021 | 1721.912 | 3001.912 | 269.29 | 1080.71 |
| Solar | Large | 5.12 | 2950 | 1665.991 | 2277.065 | 25.400 | 3968.456 | 6918.456 | 1181.29 | 168.71 |

Solar exchanges the reactor and one builder for two tracking arrays, two more batteries and a mirror kit. The panels and service array can deliver 5.8996 kW if free of shadows and dust. Before any building, 60 kWh can cover at most 60 hours of the 103.48-hour first terrain blackout, ignoring generation at higher mounts at 1 kW. The preflight night check assumes only base services and a full battery. Other active loads shorten that time. In darkness a depleted plant can wait for sunrise. There is no permanent failure from loss of power alone.

### Surface feasibility and resupply

The warnings do not veto launch. A collector can dig without a sieve and leave raw material at the dock. The initial frame, rail set and a builder enable placement, including unrolling film without a furnace. Printing needs a furnace and feed. The assembly outlook assumes either a collector and sieve or enough packed feed for three minimum frames, the three machines and a rover (3 × 18.8 + 135 + 60 = 251.4 kg). It does not predict terrain, routing, construction choices or future power schedules.

Training starts when the ship has a collector, sieve, furnace, rails, starter, at least one builder and spares. Otherwise free build starts immediately, so that a missing component cannot lock out orders. The same local-material contract applies on either path. The mission screen in Industry retains the launch manifest separately from changing stock.

A landed supply pod waits for a powered collector. An ordered collector can drive itself down the ramp. Other deck hardware travels in one or more equal crates of at most 200 kg and 0.25 m³. When the last crate reaches the dock, the delivering collector stays there and spends 4 powered seconds per set in Intro or 80 in Standard and Realistic using its 500 W arm in addition to idle draw. Its circuit can suspend installation. The socket is reserved throughout delivery. An unpowered or absent collector cannot install equipment. Rail construction still requires a builder. The animation represents the arm operation at the dock and abstracts the routing of parts within the ship.

In the QA build `?manual` begins with the Standard loadout and Intro work rates and the film clock stopped. `lab.plan()` opens the planner for test shots. `tests/first-flight.mjs`, `tests/first-plan.mjs` and `tests/first-supply.mjs` cover the burn calculations, validation, initial conditions, empty base and rebuilding from subsequent shipments.

## LR–01 from the ocean range to the south polar ridge

Launch uses the standard manifest unless the player opens Launch details. Restart opens flight planning. The player can skip the film at any point. The opening requests its trajectory on demand. The same solver in `physics.mjs` also supplies the reference mass ratios and flight time for later orders. The table uses the original camera timeline in `opening.mjs`, comprising 76 s of `u.launch` and 9 s of `u.intro`. `flight-edit.mjs` maps it to 90.25 s on the screen, or 19.25 s for a short repeat. The surface clock remains stopped until the player takes control. A manual save during the film resumes at touchdown. Mission elapsed time starts at liftoff. The HUD shows its derivative with respect to playback time. Speeds are relative to the rotating Earth until fairing jettison, inertial in orbit and along the polar descent plane while braking. The small transverse rotational speed is omitted on descent. The reference changes from Earth to Moon at the sphere crossing.

| Camera time, s | Physical event or interval |
|---|---|
| 0–8.5 | T−3.5 s through T+10 s, hold, ignition, liftoff |
| 8.5–19.5 | Gravity turn and maximum q, first cutoff at 166.61 s |
| 19.5–26.5 | Coast 1 s, separate, clear the booster for 4 s, start the upper engine and burn 26 s |
| 26.5–34 | Split the shell at 104.75 km, reach a 187.69 km circular orbit at 402.32 s |
| 34–42.5 | Coast 3,100 s, restart for 69.48 s prograde |
| 42.5–46.5 | End thrust, release the lander after 2 s, retreat for 26 s |
| 46.5–59 | Look back at Earth, then ahead to the Moon. Transfer from TLI cutoff to perilune takes 255,583 s |
| 59–66 | Lunar insertion for 112.47 s, then 2,414 s on the 100 km polar orbit |
| 66–69.5 | Retrofire for 2.43 s, coast 3,412 s to the 15 km low point |
| 69.5–76 | Brake for 335.67 s, including the last 10 s at 4× |
| 76–85 | Vertical descent for 3.85 s, gear and factory deployment. The last 5 camera seconds play at 0.8× |

Elapsed time at contact is about 265,435 s. A cubic ramp accelerates the departure view and a quadratic ramp slows the approach. Other shots use constant rates between the time marks in `sequence`. The QA build with `?manual` accepts `lab.launch(seconds)` for the flight and `lab.render(seconds)` for the landing. Use `lab.film(seconds)` for screen time.

### Vehicle and propellant

The design is a hypothetical expendable, 70.5 m tall and 5 m in diameter under a 5.2 m shell. This table and the nominal trajectory below use the full 4,200 kg reference flight (Standard with one added mirror). The following are design allowances. Specific impulses are representative classroom values for these propellant classes, constant within each burn. See Sutton & Biblarz, *Rocket Propulsion Elements*, for the ideal rocket equation and liquid propulsion background. There is no flight article or measured engine curve. Use standard gravity 9.80665 m/s², mass flow F/(g₀ Isp) and Δv = g₀ Isp ln(m₀/m₁). Separate dry hardware between burns without crediting it as exhaust.

| Hardware | Retained or dry kg | Expendable kg | Isp s | Rated thrust kN |
|---|---:|---:|---:|---:|
| Seven-engine kerosene / oxygen booster | 28,500 | 418,000 | 315 effective | 7,750 total |
| Restartable hydrogen / oxygen stage including adapter | 7,000 | 87,000 | 450 | 1,250 |
| Two shell halves | 1,600 | 0 | — | — |
| Lander including factory | 4,200 at contact | 5,650 at launch | 342 axial, 325 belly | 110 axial, 4 × 18 belly |

| Budget item | Working mass before → after, kg | Δv used, m/s |
|---|---:|---:|
| Booster | 551,950 → 133,950 | 4,374.1 |
| Upper with shell | 105,450 → 98,085 | 319.5 |
| Upper to parking orbit | 96,485 → 38,501 | 4,054.2 |
| TLI | 38,501 → 18,821 | 3,158.5 |
| Lunar capture | 9,813.8 → 7,485.2 | 908.4 |
| Lower perilune | 7,485.2 → 7,441.9 | 19.5 |
| Braking and vertical landing | 7,441.9 → 4,200 | 1,812.5 + 10.7 |

The integrated ascent consumes 8,747.9 m/s of ideal impulse per unit instantaneous mass. Rotation provides 464.58 m/s eastward at launch. Gravity, drag and steering are included in the integration. Total main propulsion demand is 14,657.5 m/s. The upper stage retains 1,970.8 kg, equivalent to a further 488.1 m/s before release. This reserve leaves with the stage. No landing credit is taken for it.

The full reference manifest below uses every kilogram. Working backwards, 4,200 exp[1,823.2/(325 g₀) + 927.9/(342 g₀)] = 9,813.8 kg before lunar capture. Thus a 4,200 kg **wet** limit would leave only 1,797.5 kg at contact, 2,402.5 kg short of the manifest. Carry 5,613.8 kg of usable storable bipropellant **in addition** to the manifest, plus 36.2 kg allocated to cruise attitude control and trim before capture. The nominal flight assumes this allocation is spent. Attitude jets use opposed pairs, with no net translation in the trajectory. Later fine pointing uses engine control and electrically driven wheels. At an assumed bulk density of 1,150 kg/m³ the load occupies about 4.91 m³. Assume internal tanks inside the 4.27 m long rear barrel (gross envelope about 29 m³), with tank and engine hardware charged to the existing propulsion line. Internal packaging, margins, slosh, boil-off, the roughly six-g peak booster load and structural qualification remain unverified. No new hardware or extra fuel enters the surface inventory.

Launch support and the water deluge use the range grid and water tower. Stage batteries run avionics, valves and latches. Assume the service bus powers transit, deployment and communications, with a dedicated flight buffer included in services. The flight buffer is unavailable for surface loads. Optional lander batteries arrive full. Only the surface bus is simulated in detail. The folded ship and chosen cargo ride the aft shoulder clamp inside the shell. Small dedicated separation motors are charged to the discarded stages' inert mass allowance. Assume 2 m/s booster retreat and 1.2 m/s upper-stage retreat. The shell halves eject at 5 m/s outwards and 5 m/s forward to clear the shoulder. The local gap model includes the continuing stage acceleration at release, ignores recoil of order 0.08 m/s and stops following hardware after it leaves the camera. No debris or disposal orbit is predicted.

### Trajectory and rendering limits

* Rounded two-body constants follow the conventional planetary data in orbital mechanics texts such as Curtis, *Orbital Mechanics for Engineering Students*. Earth GM = 3.9860044 × 10¹⁴ m³/s², mean radius 6,371 km, spin 7.292115 × 10⁻⁵ rad/s. Moon GM = 4.9028 × 10¹² m³/s², mean radius 1,737.4 km and circular separation 384,400 km. Retain the existing local 1.624 m/s² for the final metres. Use the sea-level density of the U.S. Standard Atmosphere 1976 with a single assumed 8.5 km scale height. All values are offline textbook approximations.
* In equatorial polar coordinates integrate radial and tangential speeds with an explicit midpoint step ≤0.25 s. Include central gravity, rotating air and drag opposite the relative velocity, magnitude ½ρv² × 0.35 × π(2.6 m)². Hold vertical for 12 s, apply a 10 s sine steering bias peaking at 2.74947° towards the east relative to the airflow direction, then follow the gravity turn. Peak q is 33.77 kPa at 69.75 s, 13.35 km. After staging, ramp pitch linearly from the relative flight angle towards −10° over 255 s, cutting off at circular speed. The steering bias was solved for zero radial speed at cutoff. No lift, winds, Mach-dependent drag or range safety model.
* The upper stage follows inertial velocity during TLI. Bisect burn duration for the specific energy −GM/(2a) with a = 255,000 km. Propagate with Kepler's equation. At the Laplace sphere D(μₘ/μₑ)⁰·⁴ ≈ 66,183 km subtract the moving Moon's position and velocity. Solve the crossing geometry for h² = rₚ(2μₘ + rₚv∞²) at rₚ = 1,837.4 km, then propagate the incoming hyperbola. Position and velocity agree across the patch. Solve the encounter geometry in three dimensions to obtain a southbound polar orbit as detailed in the polar model. Solar perturbations and navigation errors are omitted.
* Capture and descent-orbit injection use 8 m/s² tangential braking plus the radial component μ/r² − v²/r needed at constant radius. Coast half an ellipse to 15 km. The belly engines then follow a guided trajectory. With τ = 335.668 s and x = t/τ, height loss D to the handoff and B = τ × 4.46753 m/s, set r = r₀ − (5D−B)x⁴ + (4D−B)x⁵. Multiply the initial angular rate in the polar plane by 1 − (8x−x⁸)/7. Differentiate these functions to get thrust components r″ + μ/r² − rθ′² and rθ″ + 2r′θ′. Their direction gives pitch and their magnitude determines the fuel needed by backward integration at ≤0.1 s. Peak axial and combined belly demands are about 81.0 and 42.9 kN. At 8.6 m, horizontal speed along the meridian vanishes, the deck is level and downward speed is 4.468 m/s. The final h = 8.6(1−t/3.85)² brakes to rest.
* Planet sizes follow the camera rays and distances. Geography, the 4 km cloud layer, atmospheric scattering and crater relief are procedural illustrations. Flight and surface views use the same Yale catalogue, diffuse sky, sensor and display response. The inertial Sun vector during flight reproduces the local polar sky at touchdown. Camera cuts reverse the view from receding Earth to approaching Moon. The final close view uses the game's local terrain. Exhaust expansion follows ambient density qualitatively. No external sound is played in vacuum.

## Supply flights

### Classes and payload limits

The planner uses the same booster family and tariffs as `SUPPLY`. Subsequent flights use a separate cargo pod. We assume a family of expendable vehicles with wet booster masses B of 70,000, 150,000 and 320,000 kg. Set k = B / 446,500. Scale each stage's masses, thrust, fairing mass and effective drag area by k, retaining the opening vehicle's specific impulses. This similarity assumption preserves acceleration and drag per kg on the nominal trajectory. It does not establish that the vehicles can be built or fit under real fairings.

For a candidate wet lander mass T delivered to trans-lunar injection (TLI), define A = 95,600k + T (upper ignition), M = B + A (liftoff), and C = A − 26 × 1,250,000k / (450g₀) (just before shell release). Use the existing `rocketDV` and bisection to solve

`g₀ [315 ln(M/(M−418000k)) + 450 ln(A/C) + 450 ln((C−1600k)/(7000k+T))] = Δv_ascent + Δv_TLI + Δv_reserve`

The right side is about 8,747.869 + 3,158.486 + 488.121 m/s. The reserve stays with the upper stage. Allow 0.004T for lander attitude and trim, near the opening's 36.2/9,850 ratio. Apply the integrated axial and belly impulses separately. For the nominal flight, touchdown mass L = 0.996T exp[−927.8964/(342g₀) − 1,823.1991/(325g₀)]. Total lander propellant is T − L. Dry hardware D = 60 kg for shared avionics and equipment plus 0.20T for tanks, structure, ramp, hoist and propulsion. These dry allowances are assumptions. The maximum payload is L − D. Assume usable cargo volume 1.5 m³ for the small bay and scale it with B / 70,000. Linear dimensions scale as λ = (B / 70,000)^(1/3).

| Class | TLI kg | Dry kg | Propellant kg | Landed kg | Cargo kg | Bay m³ | Launch USD million | Launch Cr |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Small | 1544.233 | 368.847 | 885.996 | 658.237 | 289.391 | 1.500000 | 34.5 | 49.285714… |
| Medium | 3309.071 | 721.814 | 1898.562 | 1410.509 | 688.695 | 3.214286 | 62.5 | 89.285714… |
| Large | 7059.351 | 1471.870 | 4050.265 | 3009.085 | 1537.215 | 6.857143 | 122 | 174.285714… |

The table shows full-load limits rounded for display. The model retains the unrounded results. For lighter manifests assume a proportionally smaller propellant requirement and throttled lunar burns at the same acceleration. Unused capacity earns no discount or material. All classes follow the same parking orbit, transfer conics, capture and descent. Assume an immediate launch window and negligible targeting differences across this site. Touchdown occurs on tick ceil(30 × mission().touchdown), 265,435.1 s after ordering. Final approach uses the last seven seconds of the reference altitude curve above the landing site.

### Launch tariff and cargo prices

For historical context, NASA's publicly announced launch service awards for the asteroid deflection demonstration (2019, about USD 69 million) and Europa mission (2021, about USD 178 million) illustrate the scale of dedicated launch contracts including related services. These are offline reference points, unverified against the announcements during this change. Mission scope, year and destination vary. No current vendor quote or actual lunar delivery price is implied. Assume a fixed USD 10 million mission cost plus USD 350 per kg of wet booster, a proxy for vehicle size. The dedicated fee includes the assumed lander service. Goods are charged separately at the original lot prices.

Standard and Realistic keep **1 Cr = USD 700,000** for launches. Intro uses USD 800,000 per launch credit. A 125 Cr local-assembly contract alone can pay 49.285714 Cr for a small launch plus 70 Cr for two precision cores, leaving 5.714286 Cr. A large launch alone costs 174.285714 Cr. The former 0.24 Cr/s added 62,208 Cr in 72 hours, or 62,551.016 Cr in a 260,629.233 s supply flight at full power after training. Waiting with no new achievement or sold service now adds 0 Cr.

| One order unit | kg | m³ | Cr | Basis |
|---|---:|---:|---:|---|
| Sintering feed, 1 kg | 1 | 1/1500 | 0.45 | Assume the original bulk soil density for packed feed, 45 Cr per 100 kg |
| Precision core | 60 | 0.10 | 35 | Initial manifest, 70 Cr per pair |
| Collector | 180 | 1.20 | 110 | Existing empty vehicle |
| Roll-out PV kit | 12 | 0.08 | 25 | Packed laminate, reel and booms |
| Mirror kit | 9 | 0.10 | 35 | Packed membrane and drive, 12 kg more sintered locally |

Non-bulk volumes are assumed packing envelopes. Only aggregate volume and mass are tested. Each quantity must be a nonnegative whole number. Empty orders, surplus mass or volume, insufficient budget and insufficient vehicle slots are refused before spending. The nine-collector limit includes assembly reservations, vehicles in flight and those still stowed. One flight may be underway. Once it lands, another may launch while unloading continues. The browser only loads version 16. Legacy lot conversion remains covered at the simulation API level.

### Landing and collection

回収車同士の接触は、前後車軸の間隔0.836 mとタイヤ径0.320 mを合わせた直径1.156 mの円で近似する**仮定**。中心間距離がこれより小さくなる進行を止め、離れる動きは許す。車輪は空転し得る。衝突時の跳ね返り、車体角・張り出したアーム相互の干渉は省略した。経路探索には停止中の別車両の周囲に格子半分の0.25 mを加算する。補給車は投入口から直径と荷下ろし判定半径0.75 mの和以内に別車両がある間、荷役位置で60 Wの待機電力を使い、充電・荷下ろしの終了と移動を待つ。充電中や電源を切った車両をどかす制御はしない。「西へ退避」は開けた地表 (−7, −2.5) m を目的地に設定するプレイヤーの操作。途中の採掘跡、行き違い、停車位置によっては退避や後続車の運行が止まる。

Intro's default candidate search surveys the southern strip from Y = −13.5 to −26 m in 0.5 m steps, X = −10 to 11 m in 1 m steps starting near X = −2 m. The strip extends the original mining area's route grid for supply trips. Use a 1.6λ m footprint radius with a 1.5 m gap between footprints. Check the height difference from centre at the four cardinal edges against the planner's 20% grade limit and require a route to the pickup point. Reserve the location against subsequent frame construction. Landers stay in the world after unloading. The field is finite. An order with no suitable site costs nothing. A new cut, loss of power or blocked route can still delay a delivery. Stalled vehicles use the existing retry command.

For these Intro candidates alone, assume a peak dust weight of 0.01 at the base, using the distance factor 1/(1+d²) in Dust history. Keep at least 0.60λ + √99 metres from the southern garage edge (Y = −2.9 m) and from the edges of installed or queued cells. With the existing 9 m/s upper horizontal speed and slope 0.25, the outer root of 0.05 + 0.25d − 1.624d²/162 = 0 gives a level reach of 25.136845 + 0.60λ metres. Thus even a clear site can dust the base. At each approach tick compute actual exposure from site elevation, receiver position and height, and the existing height-dependent emission below 4 m. Players may specify a closer cargo touchdown. Fast abrasive particles follow the separate model in the polar landing section below. Upper-stage targeting has no exclusion radius.

At contact the manifest stays aboard. New collectors descend one at a time under motor control. The illustrated deck is 0.60λ m high with a ramp from 0.75λ to 2.75λ m north, adjusted to terrain. The vehicle centre clears it at 3.45λ m north. Use 0.6 m/s in Intro or 0.18 m/s in Standard and Realistic, and 0.30g adhesion acceleration as governed ramp limits, with the existing 80% drive efficiency and 60 W idle draw. Wheel-soil calculations resume on the ground. The hoist then serves one available collector at a time at this same point. Allow 0.25 m³ on the bin rack and the existing 200 kg load. Pack whole cores, rolls and mirror kits in that order, then deck equipment crates, then fill spare capacity with feed. Use the 4 s Intro or 80 s Standard and Realistic grip interval at full power and charge the 500 W tool load to the collector circuit. The case moves from the lander inventory to the vehicle only when loading finishes. The collector returns under the ordinary wheel, terrain, dust and power rules with the actual cargo mass. Docking transfers sealed cargo to inventory without generating raw soil, oxygen, mining credit or hopper spray. Trips repeat as needed.

The planner leaves half the outside wheel width (0.457 + 0.144/2 m from the centreline) beyond a parked lander's footprint. It requires another 1 m between the pickup point and another lander's footprint for manoeuvring. Reserve a 0.75 m allowance for the corners of a new 1 m frame beside a parked vehicle. The hoist approach uses the grading controller's 8 cm, 4 cm/s capture tolerances. When retrying the same stalled destination, the controller reduces its waypoint radius from 0.55 m to one wheel radius (0.16 m), slows at corners using the existing 0.9 per metre throttle gain and respects the −2.04 m northern driving boundary. This avoids skipping a 0.5 m route segment on a steep crater rim.

The renderer shows the next stowed vehicle and one case per exposed load. Internal arrangements, detailed hoist dynamics, leg strength and collision clearance are unverified. Empty landers have no assigned salvage yield. Only small landers support the reuse procedure below.

## Early power equipment

### Full reference manifest

This is the tank-limit reference allocation, including the optional mirror. Entries marked assumed are engineering allowances. No structural mass model or flight qualification follows from the sum. Propellant spent before touchdown is excluded.

| Item | kg | Basis |
|---|---:|---|
| Fission power unit | 1500 | Same mass as the 10 kWe add-on |
| Battery | 100 | 20 kWh at the existing 200 Wh/kg |
| Collector | 180 | ROVER.mass |
| Two builders | 120 | 2 × 60 kg |
| Starter frame | 30 | 14 + 16 × 1 |
| Precision core | 60 | One, assumed |
| Three PV cassettes | 36 | 3 × 12 kg including booms |
| Mirror kit | 9 | One membrane, tensioner, mast and drive |
| Hull and legs | 550 | Assumed |
| Propulsion, tanks and residuals | 360 | Assumed |
| Opening doors and plumbing | 210 | Assumed |
| Furnace and optical receiver | 350 | Assumed |
| Hopper and sieve | 160 | Assumed |
| Rails, hoist and traverser | 145 | Assumed |
| Wiring, controls and cooling | 160 | Assumed |
| Imported workshop and rover parts | 230 | Assumed first set of non-printed parts, 16 + 41 + 50 + 120 kg plus 3 kg packing |
| **Total** | **4200** | **PLANT.lander, no remaining margin** |

The budget is checked in `tests/run.mjs`. Workshop spares are treated as an interchangeable mass of imported components. Container mass is included in the unit mass. Feed brought from Earth and cores leave the hull load on transfer to a build. Local and reclaimed print stock are stored at the dock. New mirror and PV kits are reserved once on dispatch. Detaching and returning a kit restores the imported stock separately from printed feed. The original reclamation command abstracts disassembly and transfer. Dust remains on the returned sheet. One replacement roll costs 25 Cr and one mirror kit 35 Cr, plus the launch fee for the flight. Both goods prices are assumed.

### Film data and mounting

The following references identify the engineering inputs used offline. The original sheets were not included with the repository and were not fetched or independently checked during this change. Numbers for the lunar installation are design assumptions.

* **PV.** United Solar Ovonic, UNI-SOLAR *PowerBond PVL-136 photovoltaic laminate* product data, mechanical dimensions, weight and STC rating. Use 5.486 × 0.394 m, 7.7 kg and 136 W at 1,000 W/m². Dividing by gross area gives 3.5624 kg/m² and 6.292% module efficiency. The proposed 0.8 × 3 m cut uses these gross values, plus 3 kg for reel, leads, hooks and paired edge booms, rounded up with packing to 12 kg. Adapting a terrestrial laminate to this format, repeated winding, vacuum, temperature and AM0 illumination is unverified.
* **Mirror.** DuPont *Kapton HN Polyimide Film* data sheet, nominal 100HN gauge rounded to 25 µm and density 1.42 g/cm³. Assume a 100 nm aluminium coating at 2.70 g/cm³ (CRC Handbook of Chemistry and Physics, elemental aluminium). The combined areal density is 25 × 10⁻⁶ × 1420 + 10⁻⁷ × 2700 = 0.03577 kg/m². Use the 0.88 front reflectivity of the conventional NASA reference solar sail optical model described in Heaton and Artusio-Glimpse, *An Update to the NASA Reference Solar Sail Thrust Model* (2015). This is a proxy for aluminised film. The 4 m² skin weighs 0.14308 kg. Allow 8 kg for the drive and support hardware, rounded up with packing to 9 kg. The player also sinters 12 kg of local frame at the unchanged 1.5 MJ/kg. A player can pack the drive kit before launch or order it later. Standard carries none.

The builder picks up a roll at the transfer bed without a print. It travels to the anchor, seats the cassette in 4 s and supplies the extension drive through its existing 0.3 kW circuit. Edge booms pull the end bar north at an assumed 0.25 m/s for 12 powered seconds. The sheet is connected at full extension. Its lower edge is 0.54 m north of the cell centre (1.34 m on the starter to clear the traverser), 0.20 m above the rail plane. It leaves the anchor rail accessible. The construction check excludes overlapping deployed sheets and obstructing volumes. General arm and wing collisions remain approximate.

For the fixed sheet, multiply 1361 W/m² by area, efficiency, visible disc fraction, positive Sun/deck-normal cosine, unshaded fraction and mean exp(−τ) over eight deposition receivers. The original tracking wing still uses `panel()`. The new kit adds zero output while packed or in transit. There is no cleaning during storage.

### Direct solar sintering

The builder installs a folding 2 × 2 m concentrator with its axis 1.94 m above the rail. The imported two-axis servo requests an assumed 20 W when reflection can deliver power to the receiver and the player permits operation. In deck coordinates bisect the unit directions to the Sun and to the open receiver at (−2.7, 0, 2.45) m. Assume slight facet curvature or individual canting to bring all nine subapertures to that receiver. Use the centre normal for projected area. A perfectly flat sheet could not form this focus.

For each of nine equal-area samples trace both the incident ray and the segment to the receiver. The clear fraction counts only pairs of open paths. Use opaque bounding boxes for frames, hull, open doors, furnace and equipment, including three tapered sections for each half of the nose. Tracked faces use oriented rectangles. The fixed sheet uses 2 × 6 incident samples and the heat store 2 × 2. Moving arms, rovers, loose debris and terrain beyond the horizon mask are omitted. This is a geometric estimate, with no scattering or spot-size calculation. The gold lines are a diagram of the paths in vacuum.

Incident receiver watts are 1361 × visible disc × 4 × cosine × 0.88 × clear fraction. Fractional tracking power gives the same fraction of on-target time. Assume 60% of incident watts displace electrical input after optical and coupling losses. Subtract up to 8 kW from the furnace's request. Only delivered electric power plus useful sunlight advances the original joule target, at most 8 kW combined. If the tracker is shed, recalculate the electrical request by bisection (36 iterations, below 0.2 µW). A scheduled stop holds the job. Light arriving when idle or in excess of the work rate is lost through the separate furnace thermal path. Neither that loss nor overheating is simulated as damage. The player can stop tracking.

### Sintered heat store

The builder delivers a 120 kg sintered block with integral feet and insulated sides. The player chooses an empty cell. Use the existing sintering heat capacity of 900 J/(kg K), giving 108 kJ/K. Assume it has cooled to 293 K before connection. The model omits the time needed to cool a new part and gives no credit for furnace waste heat. Through a 0.20 m square aperture the same regolith absorptance and emissivity as `heat` give

```text
dT/dt = [0.04 (0.88 I − 0.95 σ T⁴) − Σ Q] / 108000
Q = 0.95 σ × 0.04 × F × (T⁴ − Ts⁴) + G (T − Ts)
```

I is the projected, unshaded beam. There is no subsurface heat input. Model each non-store frame within 3 m as a thermal shield at the ground temperature Ts. F is zero when a centre ray from the side at rail height + 0.23 m is obstructed and otherwise min(1, 1/(π d²)), with d the mounting-point separation in metres. This represents a 1 m² receiver and a 0.04 m² side port per link. G = 0.08 W/K only to a coplanar neighbour one joint away. These dimensions, cutoff, insulation and conductance are assumptions. The outer shield can warm even if the store is below the indoor setpoint. Half the net heat reaching the shield offsets its heater loss, capped at that frame's demand. A colder store can increase demand. The other half is assumed lost outward. The block always debits the full signed transfer. The shield is a fixed-temperature approximation and does not feed back into global ground temperature. No active valve or automatic dispatch is assumed.

The midpoint predictor evaluates each block and saves its origin and K/s slope on the same intervals as the slab. Only connected stores participate. A fallen block has no working thermal link.

### Dispatch and outlook

The player sets high, normal or low priority and always, daylight, night or off on each powered circuit. Daylight means any visible part of the disc. Passive collectors and storage have no switchable load. The original defaults are normal priority, always on. Supply is generation plus the charge available this tick. Give each tier its full request before the next one. Within a partially supplied tier, use a common fraction. The HUD's grid fraction is total delivered power divided by total requested power. Dispatch affects process work, revenue, builders and rovers. Stopped drives brake and exclude rest time from the stall timer. Base services include the cooling pump. Their 1 kW rating includes 40 W of switchable work lighting. The three stages of each assembly line have individual settings and are paired in cell order. A disabled stage holds the line. Partial power limits useful production to the slowest stage and pump. Surplus input to faster stages is dissipated. Battery depletion, sunrise and sunset split the same saved 30 Hz timeline. The version 20 world preserves circuit choices, reserved kits and delivery progress.

The outlook runs the thermal and electrical solver on a private copy through the next disappearance of the upper solar limb, crossing dawn first at night. Use 1,800 s weather samples, 30 s during partial visibility and exact work, battery and horizon boundaries. Assume parked vehicles, present geometry and dust, and finish already committed furnace, sieve, extraction and assembly work with available feed. Ignore future installations, new loads and arrivals. Show total available generation, delivered consumption, unmet demand and capacity-limited final charge. Curtailment at a full battery explains why generation minus consumption can exceed the change in storage.

### Historical first-cycle comparison at the previous equatorial site

These measurements predate the polar relocation. The new site gives much less output from horizontal film, variable illumination with mast height, and lower daytime ground temperatures.

After one tick, deploy one roll on #0 and wait for the builder to return. Make two manual 200 kg hauls and wait for the sieve to empty. Build 0.50 m frames from #0 to +X and −Y in that order, then install a mirror on +X and a heat block on −Y. Wait for each return. The three installations are ready at 41,154.17 s. The inputs cost 2 × 22 + 12 + 120 = 176 kg of the 200 kg feed. The estimates below use instantaneous rates at default settings, with the collector parked.

The control uses the previous equations at the same frame count and temperature. Its supply is 10 kW. Idle load is 1.06 kW plus one `heater(Ts)` per frame. The active comparison adds 8 kW of sintering and 1.5 kW of sieving to the same geometry in each case. It probes demand at each instant without adding work to the elapsed simulation or claiming feed was available at touchdown. Unused surplus is curtailed. Storage was full at 20 kWh at these sample times.

| Elapsed seconds | Old idle kW | New idle kW | New generation kW | Old active net kW | New active net kW |
|---|---:|---:|---:|---:|---:|
| 1/30 | 1.0831 | 1.0831 | 10.0000 | −0.5831 | −0.5831 |
| 43,200 | 1.1087 | 1.1272 | 10.0641 | −0.6087 | −0.3650 |
| 552,806.67 (local noon) | 1.0600 | 1.0800 | 10.2055 | −0.5600 | +1.4694 |
| 1,220,000 (about ten hours after dusk) | 1.1980 | 1.1942 | 10.0000 | −0.6980 | −0.6942 |
| 1,828,528.17 (local midnight) | 1.2427 | 1.2394 | 10.0000 | −0.7427 | −0.7394 |

## Cargo doors and thermal budget

The lander brings the lined doors, manifolds, hinged plumbing, ribbed nose halves, powered slides and folding supports from Earth within the required 1,280 kg. Its controller deploys them using the service bus. Deployment precedes the playable clock and has no separate energy debit. Assume the circulating pump and controls fit within the existing 1 kW base load. Flexible connections at the pivots and a coolant path through each serviced joint are assumed. Pressure loss is omitted. The touchdown budget above includes both doors.

Opening only 90° would point the inner lips down. After the 5.57 m aft translation, two pairs of folding links carry each hinge out to |Y| = 2.65 m. A 0.21 m stub clears the guide. Each pair of 1.37 m links folds along the barrel and spans 2.384 m when deployed. At angle θ beyond 180°, the posts rise by 1.48(1 + cos θ) m for rim clearance. The mechanical stop at 225° puts the full semicircle's mouth 45° above the local deck. These are design dimensions. Once deployed the assembly follows the settled deck, including roll and pitch, with no Sun tracking.

### Diffuse view factors

`src/hatch.mjs` supplies both the drawing and the thermal calculation. Only the concave inner face of each door participates. The back is insulated. The liner radius r = 1.48 − 0.031 = 1.449 m. The four axial strips have (length L in m, angle a in radians, facet count N) of (1.19, π − 0.628, 23), (0.42, 1.91, 18), (1.41, π − 0.628, 23) and (1.17, π, 29). This preserves the cutouts. Including both doors the facet area is Σ 4LrN sin(a/2N) = **31.9005 m²**. The pipes and headers share that surface.

Equal-temperature facets exchange no net heat with each other. Approximate each strip as a long trough, neglect end leakage and replace its curved area for diffuse exchange by the chord across the opening. Both mouths together contribute A = 4Lr sin(a/2) per strip. In deck axes the opening normal on side s = ±1 is (0, −s sin(a/2 − θ), −cos(a/2 − θ)). Rotate it into world axes. For a diffuse plane above an infinite horizontal ground, integrating the cosine over the lower hemisphere gives F_ground = (1 − n_z)/2 and F_sky = (1 + n_z)/2. The lateral contributions of opposite doors cancel. Summing mouth areas times their factors gives A_ground = 1.7890 m² and A_sky = 21.3123 m² on a level base. The remaining liner area sees the trough itself.

### Direct beam and shared load

Transform the unit Sun vector into deck axes. For each facet substitute its midpoint angle for a/2 in the normal and weight its width by max(0, n·Sun). Integrate the visible length along X. The second ray intersection with the liner cylinder removes lengths hidden by either lip, respecting gaps in the barrel. A forward ray can also hit the corresponding split tangent ogive. With R = 1.48 m, length l = 2.76 m and ρ = (l² + R²)/(2R), the nose extends √(ρ² − (u + ρ − R)²) metres beyond X = 0.86 m at radius u in the closed half-shell's coordinates. Subtract the intercepted lengths once. Call the remaining projected area B. This uses a central ray for the visible fraction of the solar disc. It neglects shadows of the opposite door and small fittings, secondary reflections, heat from the shade and heat storage in the liner.

With ground temperature T from `heat`, horizontal irradiance I from `insolation` and disc visibility V, net rejection in watts is

```text
Q = 0.9 σ 330⁴ (A_sky + A_ground)
    − A_ground (0.9 × 0.95 σ T⁴ + 0.1 × 0.12 I)
    − 0.1 × 1361 V B
```

The usable capacity is max(0, Q)/1000 kW. Assume each kW drawn on this circuit becomes one kW of heat. Demand is 3.5 kW per active line, 4 kW for the imported rack and up to 4 kW for the extractor. The allowed fraction is min(1, capacity/demand), or 1 at zero demand. The bus can limit delivery further. Under the old 12° morning test beam the nose blocks 3.248 of 4.250 projected m², saving 442 W. With an overhead beam and at 12° in the west it blocks none.

| Level deck, first cycle | Ground | Door capacity | One line | Thermal allocation for one line, rack and extractor (11.5 kW nominal) |
|---|---:|---:|---:|---:|
| Upper culmination | 168.19 K | 13.08 kW | 100% | 100% |
| Lower culmination | 130.05 K | 13.96 kW | 100% | 100% |

## Picture

The Sun moves with mission time. Even in vacuum its finite angular size gives a penumbra. Fill light is sunlight bounced off ground of albedo 0.12, and at night earthshine at its true ratio to sunlight (about 1 : 8400 at full Earth) plus the lander's lamps. A centre-weighted histogram drives one exposure for the whole image. Eye mode also uses local adaptation. Photographic mode uses global exposure and a soft shoulder. Photoreal graphics replace both responses by one film curve (AgX, with luminance above 0.22 compressed by the power −0.3 and below 0.03 lifted by −0.15) and average the picture over 32 sub-pixel offsets. This is display only. With ray tracing, slopes that the mesh does not resolve are assumed to see 0.4% of a hemisphere of sunlit ground, so that far shade is not perfectly black. Loose stones of 3 to 14 cm stand on the ground at 35% (assumed) of the number that Surveyor 1 counted, N = 3 × 10⁵ y^−1.77 fragments of at least y mm on 100 m² (JPL TR 32-1023). They are drawn only: a wheel presses them into the soil, and larger ones, which would stop a wheel, are left out. See docs/film65.md.

Regolith uses the Lommel–Seeliger disk function described in §17 below. Albedo and relief textures carry no baked light. Metals reflect a bright ground and a black sky. The renderer uses the same 10 cm peak-pressure nodes as excavation and grading. Section 19 describes the quadratic reconstruction, 30% darkening at 10 kPa, 18 mm optical relief and contact history. The pressure mark adds no second physical depression.

### 依頼17　月面の測光

入射・出射方向と法線との余弦の正部分を i, e、光源とカメラの開き角を α とする。直射の表示輝度は光源照度 × 地色 / π × [2i / max(i+e,10⁻⁶)] × [1 + 0.70 / (1 + tan(α/2)/0.06)] / [1 + 0.28 sin(α/2)(2−i−e)]。第一項は法線方向で正規化した Lommel–Seeliger、第二項は Hapke (1986), *Bidirectional reflectance spectroscopy 4. The extinction coefficient and the opposition effect*, Icarus 67, 264–280 の影隠しの形。振幅0.70と幅0.06、最後の粗面の相互遮蔽は**仮定**。α=0 で投影の影と視線が重なり、照らされた円盤は中心も縁も1.70。半角の余弦の二乗には10⁻⁸の下限を置く。多重散乱、コヒーレント後方散乱、波長依存は省略した。アポロ写真と比較するのは傾向だけで、実測への当てはめはしていない。

地表、掘削と盛土、荷台、荷下ろし粒、岩に適用する。機体は付着被覆率で塗装の応答と混ぜ、鏡面成分を被覆率ぶん落とす。作業灯にも同じ方向依存性を仮定する。熱・発電用の反射率0.12、土量、物理の沈下量は変えない。

The sensor and display assumptions are specified in the section on sky observation below. Indicator lenses and HUD colours are illustrative.

### Dust history

`src/deposition.mjs` integrates optical depth τ during motion at 30 Hz. The visible grains are a separate illustration of the same sources with ballistic trajectories under lunar gravity. Changing frame rate, omitting the film or resuming a save leaves the integrated exposure unchanged. There is no wind or spontaneous cleaning.

* The original four descent engines eject soil below 3 m until cutoff at 3.85 s. Integrating the film's smooth emission ramp between 1.5 and 3 s gives about 1.600 equivalent full-rate seconds by cutoff. The hull, struts and shoes are sampled in their deployed positions. For each jet the upper trajectory is H = 0.05 + slope × d − gd²/(2v²), d measured beyond the launch ring. Above H there is no exposure. Below it the weight is clamp(1 − z/H, 0, 1)/(1 + d²), with distances expressed in metres. The main ring radius, upper horizontal speed and slope are 0.24 m, 12 m/s and 0.16. For a supply descent they are 0.60 m times the lander scale, 9 m/s and 0.25 with emission fading to zero at 4 m above the site. These bounds follow the particle animation. Peak optical depth per second is assumed to be 1.
* Wheel motors disturb approximately ρ × 6 × tread width × sinkage × |slip × rim speed| × Δt kilograms of soil. Split the dose across the two trailing contact patches according to travel direction, excluding the steel bay floor. Use √2 times rim speed as the ejecta speed bound. Direct wheel contact gets a factor of 3. The rover retains forward, rear and scoop totals. Lower and trailing vertices, tyre rims and the scoop receive larger shares according to their local coordinates.
* The bucket and blade use actual kilograms dug or displaced. The 1.5 m/s envelope rounds up the launch speed of the visible grains. Unloading splits the dose between the powered roller and the grate using the launch and arrival speeds for the mean 1.88 s flight. These mechanisms use the existing rover and plant drives. Dust is an optical proxy within the handled mass. The inventory is charged once.
* For these sources the greatest possible height at horizontal distance d for launch speed v is H = v²/(2g) − gd²/(2v²). For a receiver at relative height h, multiply the dose by clamp((H − h)/(v²/(2g)), 0, 1)/(1 + d² + h²). The 1 m reference distance is one lattice cell. Each base component uses eight corner samples around its low surfaces, including separate garage and hopper openings. Trilinear interpolation tapers to zero one sample spacing above the top layer. The history stays on a component as it slides, falls or is recovered.

The roll uses its own 0.8 × 3 m receiver box from cassette to end bar. The nominal coefficient 0.001 per kilogram gives τ = 0.2 for one 200 kg bin before distance and capture weights. These coefficients and the vertex profiles are uncalibrated. Overlapping patches give coverage 1 − exp(−τ). This mixes the final paint toward linear regolith RGB (0.14, 0.134, 0.126) and unit roughness, reducing metallic response and emission. There is no grain-by-grain occlusion, rebound, charging, erosion or thermal feedback.

### Visibility and optional surface images

`src/visibility.mjs` projects each reference assembly from 96 equal-solid-angle directions with golden-angle azimuth. For every triangle corner sample a point at barycentric weights (2/3, 1/6, 1/6) to avoid burying both ends of a whole shaft in its bearings. For each direction d use weight max(0, n·d). A depth gap along the normal of at most one image pixel counts as visible. Divide the visible weight by the possible weight separately over all directions and over d_z < 0. An empty denominator gives 1. Store two normalized bytes per vertex. Ambient and Earth light use the first channel. Ground bounce and reflected environment use the second. The Sun, its shadow map and local lamps retain their own lighting calculations.

`build.mjs` bakes the six reference assemblies at 1024² for the lander and 384² for the other models. The renderer blends closed and deployed visibility during opening. Other shapes, including nonstandard frame heights, use 24 directions at 192² on first construction and reuse the result. Light mode uses the same attributes. This approximates local obstruction in fixed poses and omits changes in nearby structures or moving joints between poses.

The [texture workflow](tools/texgen/README.md) exports five orthographic views per assembly with calibrated depth, shaded clay and unlit colour. The optional JPEGs use the same cameras. Each mesh carries the reference position and normal of each vertex through articulation. Depth rejection with a tolerance of 1.5 pixels along the face normal prevents a foreground part from painting the part behind it. Blend valid views with weights max(0, n·d)⁴. A closed-shell image takes priority where both lander references see the same surface. Unseen surfaces retain vertex colour. Apply dust and lighting afterward. The exporter, shape checks and game run locally.

At build time rasterize every available camera at 1024 × 1024. Round normalized reference depth to 0…65,534, using 65,535 for background. Adjacent samples are differenced modulo 65,536 and gzip-compressed. The quantisation error is at most 1/131,068 of the calibrated depth range. The browser decodes these streams and the original JPEGs concurrently before the first normal render. Cameras of the same layout share shader code. Only calibration uniforms differ. If image decoding or gzip decompression fails, the assembly keeps its vertex colours. These changes preserve the projection resolution and the depth test tolerance. The 30 depth layers occupy 60 MiB uncompressed.

### 依頼17　機体の外装と光学系

機体の寸法と表面仕上げは描画用の**仮定**。回収車の上面写真に合わせ、電子機器カバーに 3 mm の面取り、幅 3 mm の継ぎ目、半径 5 mm の座金と六角ボルトを左右5本ずつ設けた。マストには給電線と信号線（追加の線の半径 4 mm）をまとめる留め具を3か所、甲板上にはコネクタと支持具を設けた。双眼部は半径 26 mm、中央の膨らみ 5.5 mm の凸面。レンズは着色した不透明な誘電体（金属度0、粗さ0.09、Three.js 標準の屈折率1.5）として地面や光源の映り込みを近似し、内部の透過・屈折を追わない。これらの細部は既存の機体・組立キットの質量と工数に含め、カメラと照明には従来の給電を使う。見た目の凹凸は接触、熱、電力、積載に影響しない。

`src/finish.mjs` では関節を動かす前の部品座標を法線の絶対値が最大の軸から投影する。32 cm ごとに一周する角度を u, v とし、以下の2枚を一つの配列テクスチャとして生成する。辺は機体細部の段階に応じて無効・128・256・512画素。別途、色の投影画像はテクスチャ解像度25・50・100%に応じて最小ミップ段を 2, 1, 0 とし、見える細部を最大 256, 512, 1024 画素相当に制限する。高と最高の標準設定はともに100%。標準的な等方ミップ選択に従い、画面横または縦の1画素に対応する元画像の画素幅の大きい方を ρ として log₂(max(1,ρ)) と最小段の大きい方を使う。絵の位置を決める参照深度は常に原寸を使い、メモリー上には元の色画像も残す。

* 多層断熱材のしわは高さ h = 1.2 |sin(3u − 2v + 0.7 sin 4v)| + 0.6 |sin(5u + 7v + sin(2u − 3v))| + 0.2 sin(17u + 4v + 1.8 sin(4u + 2v)) mm。中央差分による負の勾配を x, y とし、r = h/mm − 1 とする。RGBA の8ビット値は (128 + 508x, 128 + 508y, 128 − 90r, 128 + 75r)。各成分を 0〜255 の整数に丸め、急な折れ目での傾きを約 ±0.25 に制限する。
* 研磨筋は g = 0.7 sin(47v + sin 11v) + 0.3 sin(37v + 3u + 2 sin 5u)。RGBA は (128, 128 + 16g, 128 + 96g, 128 − 80|g|)。Three.js r180 の異方性 GGX を使い、研磨筋の直交方向に強度 0.44 を与える。元の金属度が 0.8 以上の部品を研磨面とみなす。
* 各成分から 128 を引き 127 で割り、RG を 0.25 倍して接線方向の法線成分に、BA をそれぞれ 0.10、0.08 倍して粗さ、金属度に加算する。法線を正規化し、粗さを 0.06〜1、金属度を 0〜1 に制限する。金色の箔と研磨面で強度1、白い被覆材で 0.42。他の塗装では適用しない。異方性と凹凸は砂で覆われていない面積の割合に従い弱める。1画素あたりの投影幅（UV の fwidth の長さ）が一周期の 0.015〜0.065 になる間に smoothstep で消す。繰り返し模様と係数は近景での視認性から決めた。

## Traceability

`npm test` runs hand-calculated world checks and play tests including JSON round trips during travel, sliding, overturning, free fall, excavation and grading. `python tests/browser.py` plays the tutorial in a browser and checks height entry, warnings, grading orders and narrow viewports. Rebuild the two ground textures with `python terrain.py` (NumPy, SciPy, Pillow). The shipped game makes no network requests.

Related research on electrical connections in robotic lattice assembly is available from [NASA](https://ntrs.nasa.gov/citations/20250010156). It does not validate this game's hardware.

## 日本語

0.10 は「世界シミュレーション先行」で作り直しています。`src/physics.mjs` が地球からの飛行、太陽と地球の位置、地表温度、車輪とレゴリスの力学、基礎と継手の荷重、焼結のエネルギーを SI 単位で計算し、`src/sim.mjs` のゲームルールはその結果を使います。`src/view.mjs` は状態を描くだけです。

- タイトルの「打ち上げ」は標準の初便を使います。「打ち上げの詳細設定」とやり直しでは、現実度に応じた初期資金で等級と積み荷を選べます。残額は月面へ持ち越します。映像の長さは完全版で 90.25 秒、短縮版で 19.25 秒です。飛行計算の時刻と映像の対応は末尾の「依頼 34」に記載しました。離床から接地までは基準便で約 73 時間 44 分です。画面に経過時間、倍率、基準天体、高度、速度を表示します。上昇時の対地速度には地球の自転を織り込み、軌道上では基準天体に対する慣性速度を表示します。スキップと保存再開では着陸後の世界に直接入ります。
- 基本構成は船体と脚550 kg、タンクと推進系360 kg、扉と配管210 kg、通信・制御・冷却・日中の基本負荷を賄う1 kWのパネルなど160 kgの計1,280 kgで、一式180 Crです。核分裂電源を船内運用するときはこのパネルは収納します。船体は固定で貨物室7 m³、推進剤5,650 kgまで。小型の月遷移軌道投入能力は1,544.233 kgで、最小構成の打ち上げ時質量3,001.912 kgにも届きません。
- 現実度「標準」での標準構成の総額は1,294.54 Crで、小型の打ち上げ費を賄える55.46 Crが残ります。最小は269.29 Cr、太陽光重視は1,181.29 Crです。計画と飛行演出の間は収入が発生しません。上の「Planning the first flight」に単価・質量・収納容積、機体ごとの能力と計算方法をまとめています。
- 上昇は重力、推力、回転する空気に対する抗力を入れた平面運動です。満載の特大型の計算では、最大動圧は離床69.75秒後に33.77 kPaです。高度187.69 kmの円軌道から進行方向に再噴射し、月の作用圏で地球中心の楕円と月中心の双曲線をつなぎます。月周回投入と降下軌道への移行は尾部、減速降下と接地は腹部のエンジンが担います。
- 標準の接地質量は 4,191 kg です。鏡の反射膜と駆動部を1組追加すると、満載の 4,200 kg になります。この場合、月周回投入と降下には計5,613.8 kgの推進剤が別途必要です。打ち上げ時は姿勢制御などの36.2 kgも含め9,850 kgと仮定しました。収納時の外形は同一です。タンク内部の設計と強度は未検証です。上の LR–01 の節に各段の質量、比推力、速度増分と近似条件を記しています。
- 採掘・焼結・組立・越夜の見通しは出発を制限しません。回収車、ふるい、焼結炉、レール、初期セル、結合ロボット、予備品がそろうとチュートリアルを開始し、欠けていれば着陸時から自由建設と補給が使えます。回収車がなければ補給品は着陸した場所に残ります。後から届いた回収車でも回収できます。船の設備は1箱200 kg・0.25 m³以下に分けて運び、最後の箱を届けた回収車が電力を使って1組につき入門4秒、標準・現実80秒で取り付けます。
- 降下演出の後は時計を一本に統一し、1×では現実の1秒で世界のすべてが1秒進みます。1 mのフレームの焼結は45 MJ ÷ 8 kWで1時間33分45秒、回収車の組立は入門・標準で48 MJ ÷ 3.5 kW、約3時間48分34秒です。現実では車載電池の初回充電も必要なため約4時間11分26秒です。
- 「運営」から「補給便」を開き、等級と積み荷を選びます。打ち上げ費用と品代を発注時にまとめて引き落とします。飛行中は1便まで。全等級とも着陸まで3日1時間43分55.1秒で、着陸後は次の発注ができます。回収車は自走で降り、ほかの貨物は回収車が基地へ届けた分だけ在庫になります。空になった着陸機は現地に残り、条件の合う小型機には再使用を指示できます。
- 補給便の上段は既定で太陽周回へ捨てます。「月面へ衝突」を選ぶときは地図か東西・南北の座標（各 ±5 km）で指定します。発注前に必要な速度増分、推進剤、最大到達距離、質量の 90 % が落ちる半径と現在の機器の位置を照合できます。極軌道では小型でも基地付近を狙える推進剤が残ります。基地に近い標的も指定でき、砂の付着や損傷、地形の変化が生じます。
- 分光カメラ（20 kg・50 W）は先に基地に設置します。同じ便では衝突に間に合いません。見通し・日照・電力・距離の条件がそろえば、「運営」の「探査地図」に地下成分の推定と誤差が残ります。近くの採掘点を選ぶと回収車が向かいます。水相当量、Fe・Tiの質量比と、Tiから推定したイルメナイトの質量比を表示します。酸素の収率は実際に掘った地点と深さで変わります。
- 早送りは最大10,000×です。運動中は30 Hzを保ち、処理が追いつかないときは実効倍率を表示します。静止中は最大60秒の区間ごとに熱収支と電力を中点で評価し、蓄電切れや工程終了などの境界で区切ります。区間の開始値を保存するので、途中で倍率を変えたり再開したりしても同じ時刻の結果は一致します。保存版は16です。照明スイッチと観測中のカメラ、現実度、達成契約と収支、製造・給油の途中経過、初便の計画と設置状況、分割貨物を記録し、旧版は読み込みません。
- 着陸直後から右上の稲妻ボタンで電力計画を開けます。標準は薄膜3組、鏡0組です。薄膜は初期セルにも結合機で展開できます。別のセルには集光鏡（地球から運ぶ1組と焼結材12 kg）と蓄熱ブロック（焼結材120 kg）を設置できます。薄膜と鏡は使い切った後、自由建設で地球に発注できます。
- 電力の優先順位は高・標準・低、時間割は終日・昼のみ・夜のみ・停止です。既定は全回路が標準・終日です。日没予測は車両を待機させて今の設備と投入済みの工程を計算します。配置や作業を勝手に変えません。
- 南緯89.5°の尾根では約29.53日で太陽が地平線を1周します。着陸時の太陽高度は1.93°、初回の日没は約14.92日後、地形による最初の連続した夜は約4.31日です。追尾パネルは取り付け位置の地平線と船体による遮蔽に応じて発電します。
- 最初の上方通過で基地の地表は約168 K、最初の日の出の直前は約120 K。左右の貨物扉の内側31.90 m²を放熱に使います。水平な基地の放熱能力は上方通過で約13.08 kW、下方通過で約13.96 kWです。組立・酸素抽出・計算機の計11.5 kWを放熱できても、発電や地球への見通し次第で計算販売が止まります。
- 噴射、車輪の滑り、掘削、整地、荷下ろしによる付着量を機体や部品ごとに保存します。付着量は自然に減りません。遮蔽は周囲光と地球照、下半球の可視率は地面の照り返しに使い、太陽の影はその時刻に描きます。正投影画像の作成・検査・取り込みは [tools/texgen の手順](tools/texgen/README.md) にまとめています。
- 回収車は Bekker の沈下、スリップによる駆動力、転がり抵抗、勾配で運動します。積載時は約17 mm 沈み、約15°で登れなくなります。
- 入門の継手定格 3.6 kN·m、標準・現実の材料特性と施工条件、ふるい分けの歩留まり50 %、各種効率、価格は仮定です。依頼14の節に断面別の計算と限界を記しています。
- 焼結した足板の底はフレーム上面から指定高さだけ下にあります。地面に届かない足は支えません。建設パネルの隙間は沈下後の底面標高から直下の地表高を引いた値で、負の値は沈み込みです。高さは 0.30〜1.50 m を 1 cm 刻みで指定します。
- 地面への干渉、定格超過、転倒のおそれは警告です。台車は通れない段差で停止し、固定されていない機材は傾斜の正接が 0.30 を超えると滑ります。継手が壊れて切り離された部材は月の重力で落ち、結合機のアームが届けば回収できます。転倒は支持辺まわりの回転で、着地しても基地は停止したままです。
- 回収車は南側でスコップを北に押し、切った土と同じ体積を前方の低い所へ移します。採掘と整地は同じ 10 cm 格子を変更し、車輪の最大接地圧も保存します。再載荷剛性は下記の Senatore の式を参考にした近似です。
- 地下成分は場所と深さで変わり、同じ組成を探査と採掘に使います。仮定したイルメナイト10 %の土200 kgをふるうと、焼結材100 kgと残渣100 kgになります。残渣を4 kWで約41時間40分かけて溶融電解・液化すると酸素11 kgが得られます。貯蔵中は蒸発します。

高得点は設計の妥当性を示す証拠ではありません。実機の測定結果は独立した検証用フォルダーで扱います。

## Motion that is shown the way it happens

- The final nine seconds of the camera timeline keep the vehicle horizontal. Four downward-facing engines brake the descent. The axial vacuum bell stays cold. The struts swing away from the hull and the shoes deploy before touchdown at 3.85 s. Both the drawing and the solver put the forward shoes at x = −1.93 m to clear the hopper and bay. The simulation takes over when the player starts operations.
- Both halves of the ogive and cargo shell open on dorsal hinges and travel aft on a lifting rail. Folding supports separate the hinge axes and the doors rotate farther to expose the lined faces to space. The rover rides inside its bay on a lateral slide. The hopper moves out from under the furnace. Once clear, the bay lowers, the bridge and starter frame settle onto their guides and the two loaded carriages roll to their cradles. The furnace has two sliding side beams and an open top.
- A fixed-size part is revealed at the sintering plane. The next print waits on the bed while the other carriage returns. The flanged wheels follow the deck, traverser and frame rails. At a crossing the carriage stops, two screw jacks lower a second wheel set at right angles and the first set lifts clear. The body keeps its heading. The shoulder and wrist bearings move two rigid 1.2 m links. The spreader grips both frame rails or seats on a module. Pickup takes 4 s, placement 4 s and release 1.5 s.
- The first rover and newly built rovers leave through the same opening. Individual shutter slats turn onto a guide under the roof. Six grouser wheels rotate with rim travel. The chassis follows a plane fitted to the six contact patches. The rocker and bogie pivots have fixed relative angles. The wheel force model still samples one slope and omits the grousers.
- The scoop uses two rigid 0.4 m links. At the dock a powered roller throws material from the bin to the grate along lunar gravity arcs. This is a visual illustration of transfer. The game credits the deposit immediately.
- Supply vehicles unfold their legs and ramp during the final approach. They stay on site. A hoist transfers one load to a waiting collector. The game abstracts internal packing, assembly inside the bay and removal of installed parts. It does not solve collisions between arbitrary structures and the arms.

## Contact, load paths and failure

### What the operator decides

The existing furnace prints a structural member of height h from 0.30 to 1.50 m in 0.01 m steps. These are the specified range, furnace ceiling and input resolution. For the open frame the sintered mass is m = 14 + 16h kg. The other seven masses are listed under 依頼14. Energy is 1.5m MJ and time at full power is energy divided by 8 kW on the mission clock. The builder aligns top rails when joining sideways. A different height changes the bottom. **Suggest** can select a face or tutorial machine and preserves h.

The panel reports ground elevation and signed bottom clearance at four predicted contacts, with the carriage home. Negative clearance means compression. In Intro the peak moment forecast samples the loaded approach at the last parking cell, the installed part with the carriage still there and the unloaded structure. Standard and Realistic additionally sample the route and the extended arm, and report the governing section or joint. Motion between samples, new earthwork and subsequent failure can change the result. The tilt forecast is the intact pose before any break or overturn. There is no static final angle if the base tips.

Ground interference (`soil`), excess moment (`load`), loss of support (`tip`), sliding and rail limits are warnings. The player can still order the part. The game never changes the height by itself. It asks once more before an order with a `load` or `tip` forecast and offers the height at which the four feet clear the ground, which the player may take or leave. A missing anchor, hull interference, occupancy, headroom, work envelope, furnace dimensions, an absent route or builder, stock, precision cores and the tutorial lock still gate construction. The two-builder reservation and the rule against detaching a bridge remain. An overturned factory cannot accept work.

### Settlement

The fixed sole centres are at (±0.445, ±0.445, −h) m relative to each frame top. The 24 mm thick plates and 3 mm bevel are drawing assumptions within the frame mass. The 85 mm nominal bearing radius is unchanged. Pad centres are at X = −1.93 and −6.88 m, Y = ±1.69 m, with their unloaded bottoms at deck datum Z = 0. Both positions and radii follow the deployed hardware. The four soles, including those of the starter frame, have no independent actuators. Adjacent circular soles can overlap slightly in plan. The model samples at their centres and ignores pad-to-pad interference and overlapping soil stress fields.

For a bottom point at world (X,Y,Z), compression is δ = max(0, ground(X,Y) − Z). Upward reaction is kδ, where k is Bekker footing stiffness times the wheel reloading factor below. With deck normal n, a = nₓ/n_z and b = nᵧ/n_z, a point of local height H has Z = H/n_z − sink − aX − bY. Solve for sink, a and b by matching the weight and its two first moments. The solver rechecks unloaded as well as loaded points. When two diagonally opposed contacts temporarily remain, a small diagonal term (10⁻⁴ of summed stiffness in metre coordinates) conditions the numerical search direction only. The physical reaction always uses the actual compression. The numerical limits are 40 spring iterations and 15 updates to the horizontal positions of feet and centres of mass. No independent leveling or angular smoothing follows the solve.

The remaining hull and stowed cargo are concentrated at (−4.14, 0, 1.61) m using the existing longitudinal centre and hull axis. Start with the chosen touchdown mass and subtract all initial rovers on their own wheels, the separately supported starter frame if present, active or lost carriages and removed kits. Count newly arrived kits and unpacked crates in the hold. Frame mass is at mid-height. A seated module is represented 0.37 m above its base, half the nominal headroom. The extended roll uses its sheet centre at a height of 0.20 m. The active 60 kg carriage and its payload follow the current rail segment. For moments we concentrate them over the carriage at shoulder height and 0.62 m above the rail respectively. This omits the arm's lateral reach and the moving masses inside the lander. The printed and imported portions of a module travel as its installed mass. The existing inventory charges the print mass and specified cores.

### Rail crossing

Use the modeled wheel geometry from `hardware.carriage`. Tread radius r = 80 mm, flange radius 90 mm, radial engagement e = 10 mm and half wheelbase l = 220 mm. The following conservative limits assume rigid wheels, a sharp step, no run-up and sufficient braking for the return trip.

1. On a rail with vertical component s per metre of travel, remaining force divided by normal weight is μ' = min(0.30, 60 N / (mg n_z)) − |s|/n_z. A negative value stops the carriage. The friction coefficient and motor force are the existing limits. This checks adhesion at a seam in both directions.
2. At step height d, the load moment arm about the corner is √(2rd − d²) and the horizontal push arm is r − d. Requiring √(2rd − d²) ≤ μ'(r − d) gives d_max = min(e, r(1 − 1/√(1 + μ'²))). At μ' = 0.30 this is 3.37 mm.
3. At a symmetric change of direction in elevation through angle α, the assumed clearance condition is l tan(α/2) ≤ e. Thus α_max = 2 atan(e/l) = 0.09085 rad. Connected frame faces rotate together, so a uniform tilt produces no kink. At an offset seam the effective axle pitch change is atan(|ΔZ|/(2l)) while the axles straddle it. The step limit usually governs first. The exterior climbing face has its own clamped travel mode.

Flanged wheels cannot steer, so the carriage carries two sets of four at right angles, as grid-storage robots do ([US 11772892](https://patents.google.com/patent/US11772892B2/en)). Each set has its own drive and only one is on a rail. Screw jacks with a **20 mm** clear height (assumed, twice the 10 mm flange) trade the sets at a crossing. The body rises 20 mm while the crossing set carries it and never yaws. A full stroke takes 15.7 s in Standard and Realistic, 1.57 s in Intro. Lifting 60 kg with a 60 kg load needs 120 × 1.624 × 0.02 = 3.9 J, 0.25 W over the Standard stroke, so it is inside the 0.3 kW active load. The second set, jacks and drives are inside the assumed 60 kg (78 kg cast on the Moon). `src/carriage.mjs` holds the stroke. The clearance conditions above apply to either set.

The builder prefers a level route. If only a stepped route exists it brakes with its leading axle at the first impassable seam. An outbound job can return with its payload for reclamation. A blocked return requires the physical condition to change. The builders draw the existing 0.3 kW active load from the base bus.

### Loose equipment, joint failure and recovery

The lander mechanisms have structural mountings, frames have dovetail joints and the builder uses flanges, climbing clamps and an arm gripper. Furnace guides constrain a part before pickup. The module base has a seat and the gripper releases it. No tested attachment to the frame is specified, so every installed module uses Coulomb friction. We assume μ_s = μ_k = 0.30, borrowing the existing rail adhesion figure as an uncalibrated contact estimate. Gravity drives sliding when tan θ > μ_s. Per step, add the in-plane gravity impulse to velocity, then reduce speed by at most μ_k g cos θ Δt. At the edge of the 1 m cell the centre transfers to an empty coplanar neighbour or goes into free fall. Electrical service follows the occupied cell. A moving payload can change the next equilibrium.

In Intro, following a breadth-first tree from the deck, sum signed vertical forces and their first moments from the leaves. At each shared face, M = |Σ Fᵢ (Xᵢ − Xⱼ, Yᵢ − Yⱼ)|. Feet can relieve a joint or bend it upwards. When M exceeds the assumed 3600 N·m, remove the worst joint, reroute surviving paths and repeat. A detached branch, its equipment and any builder it carries fall separately. See 依頼14 below for Standard and Realistic.

Falling parts advance at 30 Hz with ΔZ = v_z Δt − g Δt²/2 and Δv_z = −g Δt. A sliding part keeps its tangential velocity. Released frames start at rest. Contact is inelastic at the first bottom corner or a landed frame beneath the centre. Parts retain their release attitude. There is no debris spin, bounce, fragmentation or general collision solver. A surviving builder can recover a landed item from an empty rail if the tool centre is within its two 1.2 m links. The original plant reclaims print mass and cores only on return. A recovered carriage returns to service. An inaccessible item stays where it fell.

### Overturning

When the gravity line leaves the convex hull of contacting centres, no static load distribution exists. This takes precedence over the static joint test. The most exceeded edge becomes a horizontal pivot at mean contact height. The outward distance of the centre of mass from this edge is d and its height above it is H. For point masses, I = Σ mᵢ(dᵢ² + Hᵢ²). Advance ω by [mg(d cos θ + H sin θ)/I] Δt and θ by the updated ω Δt. The mass distribution is frozen for this one-axis rotation. The deck, lattice and machinery share that rotation. The first outboard pad, sole or approximate hull contact arrests the motion, with a quarter turn as the model limit. The hull samples use the 1.48 m barrel radius and 1.61 m axis height. No new static solve, impact damage, righting or factory work follows. Loose parts can continue to slide and fall. Leg, joint, job, debris and motion state are all local to the saved world.

## Mutable ground and rover work

### One surface

`world.terrain` saves sparse changes in height and peak wheel contact pressures on a 0.10 m square grid. This numerical spacing gives six samples across the scoop. `ground(x,y,w)` adds the bilinearly interpolated changes to the original topography. Each node integrates to 0.01 m² times its height change, including the boundary of a cut. Wheels, feet and the route planner query this surface. The renderer triangulates the same heights. A height edit advances the terrain revision. Each new plan reads current elevations, and moving rovers check for edits once per 0.5 m of travel at maximum rim speed. The planner prefers a reachable patch with fewer layers already mined before choosing by distance. A deep enough crater can still cut off access.

### Digging and pushing

- **Mining.** The existing arm and bucket draw from the bus. Mechanical cutting power is blade force times feed speed, with the drive's assumed 80 % efficiency. The bin gains exactly the mass removed from the surface, at 1500 kg/m³. We distribute each scoop over the surveyed patch with weights proportional to `1 + cos(πr/R)` inside radius R, normalized on the grid. This represents the average of many scoop strokes without simulating each track of the arm. The continuous half-cosine of peak depth 0.15 m integrates to `0.15 R² (π/2 − 2/π)` m³. Matching 570 kg gives R ≈ 1.65 m.
- **Grading.** The player chooses a rectangle and an absolute target elevation. One command makes one northbound pass per strip, rounded to the terrain grid. The working envelope is X from −10 to 11 m and Y from −9.5 to −1.2 m, excluding X from −2.2 to 0.4 m north of Y = −3.4 m for bay clearance. This allows a run-up behind the work and uses the existing bucket lip about 0.88 m ahead and 0.11 m to starboard. Approach tolerances are 8 cm in position and 4 cm/s in speed. No progress by a grid spacing in the time for a half turn plus one scoop width at feed speed ends a stalled order.
- **Force limit.** The rover lowers the scoop, then pushes with its six driven wheels. With grade angle θ, normal load per wheel `W = mg cos θ / 6`, and maximum slip at the scoop feed speed `s = 1 − v_feed/v_rim,max`, available push is `6 (H(W,s) − Rc(W)) − mg sin θ`. The rim speed is limited by the existing 500 W drive and bus availability. Invert `blade(d) = A d² + B d` to get `d = 2F / (B + √(B² + 4AF))` for positive available force F and zero otherwise. Depth cannot exceed the 0.15 m scoop limit or the material above target. The model uses one straight edge per row at the height of its highest node minus this depth. The force estimate conservatively treats the entire blade as engaged at that depth and acts back on the wheels. A laden rover has higher normal load and can cut deeper. Grading uses no material from the bin.
- **Spoil.** As the cutting edge crosses each row, the displaced volume fills the lowest ground in the same strip up to one scoop width ahead, including beyond the end of the pass. This reach and the equal-height redistribution within it are assumptions. The last strip may be narrower than the blade. There is no soil flow solver or imported fill. A pass can leave ridges, shallow cuts and low spots below target.

### Wheel compaction

The repeated-load model follows the linear reloading stiffness in [C. Senatore, 2010, §3.6, equations 3.21–3.22](https://vtechworks.lib.vt.edu/bitstream/handle/10919/37781/Senatore_C_D_2010.pdf#page=54). For each wheel track retain the largest mean pressure `p = W/(b L)` since the soil last moved, where L is the Bekker contact length. The six tyre centres match the drawing at longitudinal offsets 0 and ±0.418 m and lateral offsets ±0.457 m. The corresponding virgin plate penetration is `zu = (p/(kc/b + kφ))^(1/n)`. We assume the reloading stiffness of a foot equals its virgin stiffness times `1 + zu/D`, using the wheel diameter D as the characteristic length. This coefficient is uncalibrated. On level terrain the empty and laden pressures are 5.83 and 9.59 kPa, increasing stiffness by about 2.2 and 3.6 %. Equal passes saturate. New fill and freshly cut surfaces lose this history. This approximation changes footing stiffness only and omits a separate permanent rut depth and full hysteresis.

## Supply upper-stage targeting

The default sends the stage into heliocentric disposal. That departure is assumed and its orbit is outside the simulation. For a lunar impact, use the supply flight's incoming hyperbola and assume the separated stage stays on the same approach until a single targeting burn 3,000 s before nominal lunar insertion. This assumed timing allows late navigation updates. Ignore the local separation impulse, finite burn duration, pointing error, terrain height and external perturbations. The lander continues on its original path.

Use the two-body constants, Kepler propagation and ideal rocket equation from *Trajectory and rendering limits* and *Vehicle and propellant* above (Curtis and Sutton & Biblarz). At the burn, let the radius and radial and southbound velocities be r, u and v. Keep u fixed. For a target x metres east and y north, normalize the Cartesian vector (R cos φ₀ − y sin φ₀, x, R sin φ₀ + y cos φ₀) in the frame of the descending node. Rotate about lunar north by Ω(t − t_handoff) at synchronous rate Ω = √[(μₑ + μₘ)/D³]. Let q be this predicted target direction and p the unit position at the burn. Then c = p·q and s = |p × q|. From the inverse-radius orbit equation choose the positive angular momentum per unit mass h satisfying

`(1/R − c/r) h² + u s h − μₘ (1 − c) = 0`.

The transverse burn changes the incoming southbound velocity v to the vector h/(r s) × (q − c p). Use the magnitude of this change for Δv. Set v∞² = u² + (h/r)² − 2μₘ/r, a = μₘ/v∞² and e² = 1 + h²/(μₘ a). Add the difference of the incoming hyperbolic times at r and R to the burn time. Iterate this arrival estimate eight times from nominal insertion to account for target rotation. The relative horizontal contact velocity is h/(R s) × (c q − p) − ΩR (north axis × q), and the downward component is √[v∞² + 2μₘ/R − (h/R)²]. The incidence angle is measured from the local horizontal.

Assume each class retains its nominal full-load upper reserve even for a lighter order. With k and T from *Classes and payload limits*, exhaust speed V = 450 g₀ and the reference reserve Δv of 488.121 m/s **before** lander separation, this leaves (7,000k + T) × [exp(488.121/V) − 1] kg. Assume cryogenic boil-off and venting of excess mixture together remove 0.35% of the reference 87,000 kg per day times k^(2/3) for tank area. This is an uncalibrated loss rate. Over 252,582.87 s from TLI cutoff to the burn it consumes a larger share of a small stage's reserve. Require (7,000k + available) × [1 − exp(−Δv/V)] kg. Only a feasible burn yields an impact mass, including residual propellant.

At local (0, 0), the polar approach yields Δv = 154.427 m/s, elapsed time 258,642.191 s, surface speed 2,547.276 m/s and incidence 30.825°. This comparison would put the base at the impact point. The smaller course change brings the target within the Small stage’s fuel budget.

| Class | After TLI kg | Vented kg | Available kg | Required kg | Impact mass kg |
|---|---:|---:|---:|---:|---:|
| Small | 308.966 | 258.818 | 50.148 | 39.463 | 1,108.109 |
| Medium | 662.070 | 430.187 | 231.883 | 88.843 | 2,494.664 |
| Large | 1,412.417 | 712.902 | 699.515 | 196.576 | 5,519.736 |

## Impact, ejecta and observation

The ±5,000 m limit on each axis bounds the local tangent-map approximation. Targeting, measurement and damage are separate. The clock ends the coast at the first 30 Hz tick on or after the solved contact time. The impact alert can return playback to 1×. A pending shot lives on the order. Contact transfers it to the permanent survey map, even if no spectrum is obtained. Save format 15 retains the seed, unreleased shot, impact history, damage and dust. No draw calls or wall-clock animation state are needed to resume.

### Scaling and the LCROSS check

The reference is K. R. Housen & K. A. Holsapple (2011), [Ejecta from impact craters](https://doi.org/10.1016/j.icarus.2010.09.017), *Icarus* 211, 856–875, gravity scaling and dry sand fits. Use μ = 0.41, ν = 0.4, H₁ = 0.59, C₁ = 0.55, k = 0.30, n₁ = 1.2, n₂ = 1.3 and p = 0.3. Apply these as a granular analog with the simulation's g = 1.624 m/s² and target density ρ = 1,500 kg/m³. A 10 m length gives ρgL ≈ 24 kPa compared with the nominal soil cohesion of 170 Pa. This motivates a gravity-regime approximation. Dynamic strength, porosity, oblique asymmetry and layering of strength are unresolved.

Assume an equivalent homogeneous sphere for a collapsed stage of mass m and effective bulk density δ = 150 kg/m³. This uncertain density represents void space and is especially consequential for the fastest tail. Assume the normal component U = speed × sin(angle above horizontal) controls coupling. Use the following SI relations in `src/impact.mjs`.

* Projectile radius a = (3m / 4πδ)^(1/3). Transient radius R = H₁ (m/ρ)^(1/3) (ρ/δ)^[(2+μ−6ν)/(3(2+μ))] (ga/U²)^[−μ/(2+μ)].
* Take b = n₁a and the outer ejection cutoff L = n₂R. Identifying L with the final rim radius is an added geometric assumption. For b ≤ x ≤ L, material launched interior to x has mass M(x) = kρ(x³−b³). Total mobilized mass M = M(L).
* Sample x = [b³ + f(L³−b³)]^(1/3) for a cumulative fast fraction f. Speed v = C₁U [(x/a)(ρ/δ)^ν]^(−1/μ) (1−x/L)^p. Assume simultaneous axisymmetric launch at 45° in vacuum. Range from centre is x + v²/g, with flight time √2 v/g. The map marks the fast 10% boundary and the maximum at b. The long tail is sensitive to the assumed inner cutoff. For the larger stage b/L increases slightly, reducing the extreme speed while most of the mass travels farther.

For comparison see P. H. Schultz et al. (2010), *The LCROSS Cratering Experiment*, *Science* 330, 468–472, and A. Colaprete et al. (2010), *Detection of Water in the LCROSS Ejecta Plume*, *Science* 330, 463–468. The task supplies the approximate 2009 LCROSS benchmark, 2,300 kg, 2,500 m/s and 20–30 m diameter. A vertical test gives **21.75 m**. It checks scale only. The polar target, Centaur structure and observing geometry differ. These are offline bibliographic references. The fits and historical numbers were not checked against online copies during this change.

Example target (16, −4) m. The common solution is Δv 154.427 m/s and contact at 258,642.200 s after ordering on the simulation clock. The supply pod lands about 1 h 53 min later.

| Class | Required / available kg | Impact kg | Speed m/s | Angle | Rim diameter m | Mobilized t | 90% radius m | Maximum m |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Small | 39.46 / 50.15 | 1,108.11 | 2,547.28 | 30.83° | 14.25 | 161.25 | 19.16 | 1,274.27 |
| Medium | 88.84 / 231.88 | 2,494.66 | 2,547.28 | 30.83° | 17.83 | 315.81 | 23.63 | 1,265.51 |
| Large | 196.58 / 699.52 | 5,519.74 | 2,547.28 | 30.83° | 22.21 | 609.60 | 28.95 | 1,256.60 |

### Soil balance and exposure

In the square |x|, |y| ≤ 1,100 m, contact changes the same 10 cm nodes seen by feet, routes, grading and mining. A compact sequence of impact profiles reconstructs the raster on reload. Approximate a transient cut of volume M/ρ by a paraboloid with nominal depth 2M/(πρL²). Where q is radial distance divided by L, relax 92% of the pre-existing natural and impact relief towards its weighted average, tapered with a smoothstep from q = 0.95 to 1.4. Sparse wheel-work edits remain additive. Deposit material with level range below L on a cosine rim of half-width 0.25L. Normalize both profiles by their sampled sums. This conserves volume through the smoothing and removes only the mass crossing the rim. Reset wheel pressure inside 1.4L. Depth for the observation is the actual change at the centre. Outside the square use nominal depth and retain only a map record for the ground. These shape, resolution and mixing choices are assumptions. The final bowl is applied at contact without simulating transient collapse.

For the medium example, about 89.6 t cross the rim. Dividing by the annular area out to maximum range gives **17.8 g/m²** on average, about 11.9 μm at bulk density. The local concentration is much higher near the rim. Most of the mass falls back into disturbed ground. The diffuse material has no separate stockpile, cargo, new patch or collection event. Ordinary excavation still needs reachable ground, traction, time and power. A survey can cost access to a site.

At each tick invert the monotonic flight time by bisection (38 iterations). Integrate the mass in the resulting annulus over its overlap with a 1 m wide strip at each receiver and divide by the strip area 2πd × 1 m. Use the mean of the endpoint values of v²/2 for specific energy. Inside the rim approximate fallback as uniformly mixed over πL². Sample the live horizontal footprints of the hull, garage, hopper, frames, machines, individual PV panels and collectors. Ignore height differences, intervening terrain, shielding, secondary impacts and fragment sizes for this deposition estimate. The preview checks current positions. The returning rings encounter the actual positions during flight.

Assume an optical depth increment 0.01 per kg/m² into the existing attached dust history. For local energy density J, surviving capacity is multiplied by exp(−J/J₀), with J₀ = 5,000 J/m² for the hull bus, 2,000 for a collector drive and 1,000 for a PV assembly. Affected panels also lose light to optical attenuation. These effective coefficients and the mixed near field are uncalibrated. The map shows the highest cumulative damage encountered per class during this event. There is no blast wave, safety certification or repair model. Rendered grains sample the same distribution with extra resolution in the fast tail. Flash brightness scales with kinetic energy relative to the LCROSS example and decays with an assumed 55 ms time constant.

### Spectral camera

The optional imported camera retains the existing 20 kg, 0.06 m³, 30 Cr, single mount and continuous 50 W circuit. Treat it as a steerable imaging spectrometer with assumed 4 km horizontal reach. Its entrance pupil is at (−1, −2.1, 2.155) m in garage deck coordinates from the deployed geometry. At 0.2 s after contact require full power, an upright operating base and at least half the solar disc visible at the ejecta column. Use the plume axis at the height reached by the fast 1% boundary, z = z₀ + vt/√2 − gt²/2. Trace both camera and sunlight rays against the deck boxes, frames and plates. Check terrain on the camera ray every 0.1 m for the first 60 m then every metre, with curvature correction l(d−l)/(2Rₘ). Apply the polar terrain horizon at the column's coordinates and height to the solar disc. The quote assumes the current installation and battery with the future Sun. Installing this flight's camera would be too late.

Assume an idealized spectral inversion can separate material above and below the composition interface within the sampled column. It uses pre-impact depth relative to the original surface. For distance d in metres, Sun elevation e, optics damage fraction a and total dose D in Gy, use F = (1 + d/4000) × exp(D/100) / √(visible fraction × max(0.001, sin e) × (1−a)), times 1.4 in the buried layer. The grazing-light floor models scattering by suspended grains above a dark surface. Full damage disables observation. Add independent bounded uniform errors of ±F times 4 ppm water equivalent, 0.5 mass percentage points Fe and 0.3 points Ti, clipping below zero. A local 32-bit generator with multiplier 1,664,525 and increment 1,013,904,223 uses world seed, contact tick and centimetre coordinates for repeatability. All sensor performance and inversion choices are gameplay assumptions.

Infer ilmenite mass % by doubling measured titanium mass %, so the absolute error bound doubles too. The archive shows estimates and bounds only. It lists existing dig sites by distance and can send the manual collector to a selected site. Distant columns need not represent local ore.

## Regolith composition and extraction

Two layers retain the old mare-basalt proxy as an assumption for mineral variation and the retention of solar wind gases by exposed grains. See Heiken, Vaniman & French (eds.), *Lunar Sourcebook* (1991), chapters 7–8. Pieters et al. (2009), *Science* 326, 568–572, describe spectral signatures of OH/H₂O on the Moon. Water here measures hydration equivalent. The separate polar ice field is the only harvestable ice source. The inherited mare analogue is an unverified approximation at this highland site. These are qualitative offline references. All grades, metre-scale correlations and depth contrasts below are game assumptions. No local core measurements were used.

The world stores an unsigned 32-bit seed (default 554). For east and north coordinates x and y in metres use φ = seed × (√5 − 1)π, B = sin(x/6 − y/8 + φ) and E = cos(x/8 + y/6 − 2φ). These smooth fields represent variations in basalt and exposure. Adjacent points share similar grades. The upper layer extends one nominal scoop depth, 0.15 m below the original local surface. We assume less implanted gas and a greater fraction of Fe- and Ti-bearing basalt beneath it.

| Constituent | Surface | At and below 0.15 m |
|---|---|---|
| Ilmenite FeTiO₃, mass % | 10 + 3B | 11 + 3B |
| OH/H₂O equivalent, ppm by mass | 50 + 20E | 50 % of surface value |
| Elemental Fe, mass % | 14 + 1.5B | 15 + 1.5B |
| Elemental Ti, mass % | 5 + 1.5B | 5.5 + 1.5B |

The scoop samples the centre of its patch before and after each cut, weighting any crossing of the interface by thickness at constant density. The signed height change includes earlier cuts and impacts. Fill above the original surface uses the local top grade. The model omits lateral transport of individual minerals in grading. Each collector bin, the raw hopper and the stock of sieve rejects track a mass-weighted mean ilmenite fraction. The incoming and outgoing material for each interval is measured from the saved state. An impact measurement, visiting probe or import cannot add local soil.

### 段階3　酸素製造と貯蔵

以下の物理量は全現実度で共通の**仮定**。金額は標準で示す。月の鉱物と製酸素法の背景は Heiken ほか編 *Lunar Sourcebook* 第7、8章と Taylor & Carrier, “Oxygen Production on the Moon: An Overview and Evaluation” (1993) を参考とする。数値はいずれも実機の達成値ではなく、今回の作業では外部照合を行っていない。

| 項目 | 仮定・計算 | 限界 |
|---|---|---|
| 地球製の一式 | 溶融電解槽、供給スクリュー、ガス回収・液化機で180 kg、0.48 m³、95 Cr。二槽式タンク90 kg、0.40 m³、45 Cr。各1組まで、補給時は各2箱。 | 初便では地球で取付済み。補給は回収車が最後の箱を運び、アームで組み込む。 |
| 分離 | ふるった質量の50 %が焼結材、残りが電解槽に送れる残渣。粒径と品位は独立とし、原土と同じ鉱物比で両方に配分。残渣はドックの地上在庫で、焼結に再利用できない。 | 初期値はイルメナイト10 %、未投入の在庫は0 kg。スラグの金属回収と廃棄場所の形状は未計算。 |
| 収率 | Tiの約63 %がイルメナイトにあると仮定。FeTiO₃のTi質量比は約48/152なのでイルメナイト質量%をTi質量%の2倍と近似。イルメナイト部分は20 %、ほかの酸化物を含む部分は10 %の酸素を回収できる仮定。イルメナイト c wt% の残渣 m kg から酸素 m(0.10+0.001c) kg、差がスラグ。 | 鉱物別の還元電位、粒度選別、反応速度、電極劣化、地質モデルの系統誤差を省略。カメラの±はセンサーの推定範囲のみ。 |
| エネルギー | 加熱に既存の比熱0.9 kJ/(kg K) × 約1,600 K ≈ 1.44 MJ/kg。融解、電解、液化、機械損失などを合わせてさらに4.56 MJ/kgと仮定し、計6 MJ/kg。最大4 kWで2.4 kg/h処理。品位10 %で0.264 kg O₂/h、1 kgに3時間47分16秒、15.15 kWh/kg O₂。 | 基地の電源と扉の放熱器を組立・計算と共用。化学エネルギーとして残る分も含め消費電力全量を放熱設計負荷とみなす。昇温の遅れや再始動コストは省略。 |
| 氷の受け口 | 回収車で搬入した氷 `w.ice` があり、`w.feedIce` で作業者が切り替えた場合、同じ4 kWの設備が氷1 kgに25 MJを使う。2 H₂O → 2 H₂ + O₂ の整数原子量近似でH₂ 1/9 kg、O₂ 8/9 kg。 | 融解・電解・両ガスの液化込みの仮定。初期在庫なし。氷から水を得る工程に5 MJ/kg、水から液体水素・液体酸素を得る工程に20 MJ/kg。分光で測る水相当量は供給源にならない。 |
| 液化ガスの損失 | 容量O₂ 250 kg、H₂ 5 kg。約1,140、70 kg/m³とした液密度なら液体計0.29 m³、残りが断熱・容器と仮定。外部熱による蒸発で地球日ごとに在庫の0.2 %、1 %をそれぞれ失う。 | 断熱材の温度依存性、冷凍保持、蒸発ガス回収なし。流体質量を船体荷重に加算し、おおむね1 kg変わるたびに支持状態を更新。 |

製造量は給電量と投入前在庫、空き容量で制限する。タンク入口弁は残り空間を60秒以上で満たすと仮定し、その分を超える処理電力を要求しない。満杯付近の微小な蒸発で毎秒何度もオン・オフするのを防ぐ連続流量の近似。各ガスの1日損失割合を f、区間秒数を t、x = t ln(1−f)/86,400 とすると、初期質量 M と一定流入の合計 m に対し残量は M exp(x) + m (exp(x)−1)/x。x = 0 なら M + m。蒸発分は別記録し、ポンプ移送はこの残量から引き落とす。`tests/physics.mjs` に濃度、混合、投入量、貯蔵、満量時の検算がある。

### 段階4　計算ラックと通信の採算

**仮定**として、地球から半導体・メモリー・冷却配管込み80 kg、0.20 m³、65 Crのラック1台を運ぶ。初便は地上で取り付け、補給便なら回収車のアームで1箱を据え付ける。定格4 kW、熱負荷4 kW。計算販売は太陽円盤が見える間だけの契約で、基地・ラック・通信の全量給電、放熱割当100 %、地球への見通しがすべて必要。電力または放熱の制限時は割り当てられた電力を消費しても成果を納品できないと仮定する。回収車01の自動運転を選ぶと1 kW分をローカル制御に使用し、夜はその制御だけ動く。

既設の無線装置の高利得回線は100 W、計10 Mbit/sと仮定。格納庫天板の給電点 (−0.43, −2.70, 1.75) m から既存の地球方向へ、船体・開いた扉・セル・展開済み機器の遮蔽を検査する。給電点の標高と秤動からその時刻の地形越しの見通しを求め、地点ごとの `w.earthDir` と `w.earthHorizon` で変更できる。管制指示の遅延と再送は依頼15の「通信障害」で扱う。販売用データは帯域と接続時間で精算し、個別パケットの誤りと再送時間を省く。期間内に正常な着陸場で接続した客に2 Mbit/sを予約。販売用の入出力合計を2.5 Mbit/s/kWと仮定し、納品は min(販売に使えるkW, 残り帯域/2.5) × 時間。客が回線を使う場合は最大3.2 kW分。

地上のクラウド貸し出しを模した**仮定**はアクセラレーター4基を各2米ドル/時、周辺機器込み4 kWの売上8米ドル/時、すなわち2米ドル/kWh。市場価格の外部照合は行っていない。標準と現実にそのまま適用し、1 kWhあたり2/700,000 Cr。比較条件を標準料金・船内炉（遠隔配置だけオフ）・ラック1台・客機なしとすると、着陸から最初の日没までの納品は旧地点1,315.61 kWhから711.73 kWhに減少し、0.0020335 Cr。最初の1朔望月は旧地点1,402.77 kWhから1,559.48 kWhになり、0.0044557 Cr。季節と秤動で変動し、毎月同額にはならない。年中無停止で4 kWを納品しても365.25日で0.1002 Cr。小型便の運賃49.29 Crにも少なくとも約492年かかる。実際の停止や電源・保守費を含めるとさらに長い。観光居住棟と旧射出設備には実在する旅客・配送先・代金を追跡する仕組みがなかったため廃止し、顧客へのサービスと納品済み計算に切り替えた。

## 客機用着陸場、給油と再使用（版13からの継続）

### 舗装と滞在

この節の寸法・性能・価格は、上記の既存機体・軌道・工程を流用する部分を除き、すべて**仮定**。新規に調達価格や実機の性能を外部照合していない。地点の変更には `src/services.mjs` の SERVICE.x, y と世界の port.x, y を使う。現在は地質観測用の探査機で、採氷実績や氷の存在を前提としない。

| 対象 | 仮定・計算 | 操作と制限 |
|---|---|---|
| 予定地 | 基地の東3.8 m、南13.5 m。半径1.6 mの8方位で中心からの勾配を検査し、20%を超えると敷設・受注不可。受注・離陸時の回収車との空きは2.4 m。セル中心との空き3.2 m、他船とは両船の半径と1.5 mの合計 | 舗装着手から補給機の候補外。先に別の便や構造物が占有すると使えない。地形上の小石は装飾であり、予定地は開始時から大きな岩のない調査区とする |
| 舗装 | 3.6 m四方を1.2 m角・20 kgの分割式敷板9組で覆う。総質量180 kg、約13.9 kg/m²。薄い防塵層で、支持は原地盤。傾斜追従のため敷板は小片に分割して運ぶ | 焼結炉を占有し180 × 1.5 MJ ÷ 8 kW = 33,750秒。輸入材から先に引く。搬出時に回収車01が180 kgを積み、蛇行しながら各組20 kgを降ろす。アームの手先移動は1操作あたり2.4 mを仮定。入門4秒、標準・現実80秒。実際の車輪・電源で動く。個々の薄片の積み方や足下への展開は簡略化 |
| 被害 | 衝突地形半径の1.4倍以内と舗装の外接円が交差すると損傷 | 損傷中の新規収入はゼロ。客が残れば、到達できる場合は無償で退避用酸素を補給できる。客の出発後、勾配と経路が許せば同じ原料・電力・作業で重ね舗装できる。埋まった180 kgは得点から外れ再利用できない。契約金は再支給しない。急峻化した場所や経路を世界が復旧する処理はない |
| 客機 | 小型機の飛行時間265,435.1秒と最終降下を使用。観測器15 kgと上昇用メタン60.809 kg、酸素162.832 kgを地球で積む。月面到着時の貨物238.641 kgは小型上限289.391 kg以内 | 受注後に飛来。航行・通信待機は客側の機上電源を仮定。到着後に酸素50 kgを補って上昇可能。接続・給油・切断・出発許可は個別操作。滞在契約終了後も機体は残り、出発まで次の客を受け入れられない |
| 接続 | 地球から25 kg、0.10 m³、15 Crでケーブル・通信線・断熱ホース・ポンプの一式を輸送。1組のみ。格納庫壁のリールから25 m、両端の余裕3 mを含む | 回収車01がドックでプラグを取り、走行経路に沿い約20 cmごとに標高差込みで繰り出し、北側ランプのソケットにアームで接続。足りなければ停止し、プレイヤーが回収を指示できる。切断後は車とともに巻き取る。ケーブルの弾性・交差・車輪による破損は省略 |
| 送液 | 酸素10 g/sで0.5 kW、送液仕事50 kJ/kgを仮定。出力比例で流量が減り、在庫と受け入れ余地の小さい方を上限とする。50 kgで5,000秒、0.6944 kWh | 客には酸素のみ、自便にはメタンも同時に送る。ポンプの損失熱は装置の専用放熱面、夜間保温の熱は客の機体へ。基地の酸素タンクには蒸発損失あり。受け入れ側の短期保管とメタン容器は断熱・機上の保冷で損失を無視。蒸発・補給は各積分区間で生産と蒸発を計上した後にポンプ流出を引く近似 |

受注時に報酬は発生しない。「標準」は正常な着陸1回で15 Cr、着陸から30地球日の間に観測に供給した電力量で0.03 Cr/kWh、納品したデータで0.025 Cr/GB、すべて提供できた時間に1 Cr/地球日。観測負荷1 kW、通信2 Mbit/s、夜は追加で0.5 kWの保温を要する。通信装置の電力は基地の回線と共用。保温・観測用の電力が不足すると通信と滞在加算は停止し、観測回路に実際に渡した電力量だけ支払う。短時間の停電に耐える蓄熱や機器故障は未計算。地球への見通しや通信電力がなくてもデータ料と滞在加算は止まる。保温の電力量は二重請求しない。最大の1日分は24 × 0.03 + (2 × 86,400 / 8,000) × 0.025 + 1 = **2.26 Cr**。30日間で着陸込み82.8 Crが理論上限で、実際は接続前などの時間だけ減る。給油は期間外も1 kgあたり0.10 Cr、1機50 kgまで追加5 Cr。これらは孤立地点への輸送や機器提供を含む仮想の契約額であり、地上電力・通信の市価ではない。

### 自分の小型補給機を使い回す場合

**仮定**として小型機の乾燥質量368.846585 kgにメタン・酸素運用と再始動、軌道上での結合に必要な装置を含める。中型・大型は従来どおり使い切り。片道Δv = 1,900 m/sは既存の降下1,842.65 m/sを参考に往復とも同額とした余裕込みの仮定。真空比推力360秒、酸素対メタン質量比3.5対1。出典となる理想ロケット式は上の *Vehicle and propellant* と同じ。

乾燥質量 D、貨物 C、g₀=9.80665 m/s²、b = exp[1,900/(360g₀)] − 1。空の状態で月面から周回軌道に上がるには Db = **262.948 kg**、内訳は酸素204.515 kg、メタン58.433 kg。後者は1缶70 kg（中身60 kg・容器10 kg）、0.20 m³、7 Crを地球から輸送。送液後も余りと容器は基地に残る。小型機の再使用を指定すると、出発した機体を地上の一覧から外し、同じ地点への帰還便として1回だけ予約する。帰りは (D+C)b kg の全推進剤と新しい貨物を月周回で受け取る。客機も同じ上昇式に観測器を加えて計算する。

地球から使い切り機で送るTLI質量は (D+C) × 1,544.232923 / 658.237422。再使用なら100 kgの輸送タグボート（仮定）が軌道で貨物と下降用推進剤を渡す。必要TLI質量は [100 + C + (D+C)b] × exp[927.8964/(342g₀)] / 0.996。既存の捕獲・軌道変更とトリムの比を使う。タグボートの処分、軌道での接続・移載、再使用の点検費用と推進剤の余裕は未計算。小型便の飛行時間に軌道での合流を含め、離陸の最初の7秒は既存の終端降下を逆にたどる近似。使用済みロケット上段の扱いは従来どおり。

| 貨物 kg | 下降用 kg | 通常TLI kg | 再使用TLI kg | 補給費の差 Cr |
|---:|---:|---:|---:|---:|
| 0（比較のみ） | 262.95 | 865.32 | 480.55 | 8.72 |
| 100 | 334.24 | 1,099.92 | 707.34 | 8.90 |
| 289 | 468.97 | 1,543.32 | 1,135.97 | 9.23 |

輸送会社が空いたTLI容量を相乗り販売し、料金の変動分だけを還元するという**仮定**。差額は35 Cr × TLI質量差 / 1,544.232923 kgで、固定費は残る。100 kg便ではメタン缶7 Crを差し引いた節約は **1.90 Cr** に過ぎない。メタンを運ぶための別便や酸素・発電設備への投資はこれに含まない。自便への給油は売上に入れない。

## 依頼13　南極の尾根と極軌道

### 位置、季節、地球

全現実度で月の南緯89.5°、西経約49.91°。シャクルトンの縁付近に相当する緯度で、**実測の地形ではない**。緯度と月の自転軸の傾き約1.5°は依頼主の例に基づく。経度は基準軌道の交点から求めた架空地点。昼夜長は地形から得る結果で、緯度ごとの日照率や固定の夜間時間を入力していない。

- 仮定として、着陸時を南半球の夏至、時角 −30° に置く。既存の朔望月 P = 2,551,443 秒、1年 Y = 365.25 地球日を使い、H = −30° + 360° t/P、δ = −1.5° cos(2πt/Y)。緯度 φ の東、北、上成分は (−sin H cos δ, cos φ sin δ − sin φ cos H cos δ, sin φ sin δ + cos φ cos H cos δ)。太陽中心高度は −2〜+2°。水平面上の直立物の影は影の先が照らされるまで伸び、高さ1 m、仰角2°、水平地では 1/tan(2°) ≈ 28.6 m。
- 秤動を単一正弦波で近似する**仮定**。地球の時角は λ − 7.9° sin(2πt/27.55日)、赤緯は −6.68° cos(2πt/27.212日)。半径/距離 = 1,737.4/384,400 を上成分から引いて再正規化し視差を入れる。太陽方向と地球方向の内積の負値から地球の位相角を求める。通信には給電点から地球中心まで地形と機体の双方を抜ける視線が必要。この見通し計算では地球の部分遮蔽、電波伝搬の遅延、真の暦、複数周期の合成、月の歳差は省略した。周期・振幅は概数を用いる仮定で、観測暦には合わせていない。

### 地形から求める日照と熱

- 地形寸法・係数はすべて**仮定**。原点付近は旧来の小クレーターと着陸脚の平坦地を残し、(−2, 0) からの距離 r が 14〜22 m で広域の尾根に滑らかにつなぐ。外側の高さ m は −0.012r − 6(1 − exp[−(x−0.28y)²/45000]) に、南の縁 8 exp[−(y+124)²/2900 − x²/5700] と起伏 0.42 sin(0.055x + 0.029y) sin(0.05y) + 0.16 cos(0.074x − 0.045y) を重ねたもの。下記クレーターと地形編集を加える。10 cm 格子のキーは i + 32768j。±1,100 m 以内での衝突と遠距離の轍を同じ格子に記録する。25 m 超で接地圧を 1 Pa 単位に丸める。原点から各軸 ±16 m の外での轍は着陸船の支持再計算の対象外。
- 仮定した地平線の数値分解能は方位0.5°、距離0.15 mから2 kmまで、20 m未満は0.2 m刻み、75 mまで0.6 m、240 mまで2 m、以遠10 m。視点の標高 z と方位上の地表高 h(d) を使い、地平角は atan(max[(h(d)−z)/d − d/(2R月)])。隣接方位の値を線形補間し、太陽中心が地平角 ±0.2666°の間は遮蔽率を直線近似する。変更された土の範囲と交差する視線を再評価する。2 kmより遠い山、岩、格子の間にある細い突起、半影内の実際の面積分は省略。予測で次の日出・日没を探す際は5分刻みで探索後に30 Hz の最初の該当時刻まで二分するため、極めて短い光の隙間を見落とし得る。
- 基地の時計・熱収支・運転時間割には荷室付近 (−2.7, 0, 0.30) m の基準点を使うという**仮定**。従来の地表層の熱容量で受熱と放熱を積分し、初期温度は平衡値。移動先の表面温度は地表高を東西・南北それぞれ ±0.2 m で差分し、斜面法線 n と太陽方向 s、可視率 V から [(0.88 × 1361 V max(0,n·s) + 2)/(0.95 σ)]^(1/4) K と見積もる。仮定した深部熱流だけで78.06 K。局所計算では蓄熱、周囲の地形からの赤外線、機器の影は省略。基地の地表層の温度とは異なる。
- 各受光器ではその中心と実際の設置高さで地平角を求める。受光中心の地形参照は1 cm単位。直立に近い追尾翼は船体と他の板を避けて入る6本の光線で照射割合を近似し、遮蔽判定に使う向きの成分のみ 10⁻⁵ 単位に丸めて正規化する。船上の中心は既存のブームの展開位置 (−1.93, 2.07, 2.46)、(−4.43, 2.77, 2.07)、(−7.55, 2.77, 2.07) m。架台上はレールから1.94 m。追尾の電力を発電機器の定格に含む仮定。薄膜は従来どおり水平に繰り出す。着陸時の無遮蔽・無損傷の出力は薄膜1枚で約6.9 W、6 m²追尾翼1枚で約2.45 kW。鏡は反射光路と電力が両方必要。各機器の受光は基準点の昼夜と一致しない場合がある。

| 期間 | 基準点で太陽の一部が見える時間率 | 基準点の平均可視率 | 同一地点で高さ3 m | 高さ8 m | 最長の連続遮蔽 |
|---|---:|---:|---:|---:|---:|
| 着陸後1朔望月 | 82.09% | 80.05% | 91.76% | 100.00% | 4.31日 |
| 着陸後365.25日 | 55.29% | 48.72% | 67.48% | 78.94% | 26.57日 |

`node tests/polar.mjs` で改変前の地形を300秒間隔で集計。3 mと8 mは地形だけの平均可視率を比べるための計算上の観測点で、架台に追加の部品を与えない。第一回の完全遮蔽は着陸後1,289,204.67〜1,661,721.03秒、第二回は2,086,051.73〜2,170,400.60秒。夏の結果を冬に流用できない。

「太陽光重視」の初期配置を固定した別集計で、300秒ごとに `earthVisible` が真になった時間率は初月58.32%、通年55.06%。基準点に日が当たり、かつ地球が見通せた時間率は初月55.01%、通年31.16%。日照と通信を独立に判定する。加入回線、中継衛星、送信の蓄積・再送は未計算。

### 永久影の氷

中心 (28, −42) m、半径18 m、深さ1.8 m、段丘標高 −0.65 mの小クレーターを仮定。中心距離を d m、q = d/18、S(q) = 3q² − 2q³（入力を0〜1に制限）とし、1.8 [0.09 exp(−28(q−1)²) − 1 + S(q)] m を q = 1.5 まで段丘に加える。段丘から周囲への補間は S((q−1)/1.15)。中心から5 m以内は改変前に太陽上端が地平線を越えない。西側の斜面は約15%の勾配を含む。

既存資料の Colaprete ほか (2010) による LCROSS 噴出物中の水の推定を規模の参考に、含氷率を [0.056 + 0.026 sin(x/3 + seed) cos(y/4 − seed)] × clamp(5−d, 0, 1) と**仮定**。既定の種554で中央は4.40質量%。サイトごとに変えた濃度のモデルであり、観測された氷の地図や保証埋蔵量ではない。地形改変で光が差した場合の昇華や再凝結は計算しない。今回、外部資料へのアクセスは行っていない。

### 回収車の走路・採氷・電解

- 遠方へ向かう走行帯は東西 ±620 m、南端 −620 m。近距離の格子の外では8近傍の疎な0.5 m格子を使う。距離 d の辺の勾配 g は標高差の絶対値を d で割り、20%超は通れない。経路の評価長は d (1 + 0.6g − 0.1f) m。f は10 cm格子に残る整地済みの割合。勾配10%で6%増、全幅の整地で10%減とする探索上の**仮定**。対角距離を含む残距離推定に1.2倍の重みを置き、調査する格子点は12万まで。障害物を避ける余裕は船体半径に0.75 m、原子炉中心から1.35 m、ほかの停止車から1.4 m。行き止まりや大きな迂回で探索が打ち切られる場合がある。最短経路の保証はない。
- 回収車がブレードを通した列は f = 1 とし、車体中心下の補間値を使う。掘削や盛土で動いた土に以前の係数を残さない。地盤の支持係数 kc、kφ を (1+f) 倍にする**仮定**。既存の n = 1 の車輪式で、同じ荷重の整地済み区間は沈下量が 2^(−2/3) ≈ 0.630 倍、転がり抵抗が 2^(−1/3) ≈ 0.794 倍。せん断接触長も変わる。速度の割増は行わず、車輪と押土に同じ支持力を使う。直進可能な長い平坦路を地形にあらかじめ作ってはいない。
- 「運営 → 採氷・運搬経路」で補給機からの回収を往復・1往復・新規出発停止に切り替える。既定は従来の往復。経由点は1点、往復両方に使い、現場の閉塞時は再指示が必要。見積りは投入口から経由点を通ったランプまでの折れ線距離を L、車輪周速を v として、1往復 2L/v に入門4秒、標準・現実160秒の荷役時間を足す。各積荷は200 kg・0.25 m³の両制約を使う。荷台に残る分の全往復の下限と、運転中の経路・積み下ろし・充電の残り目安は別に表示する。走行中の見積りは未整地・水平面に換算し、坂や渋滞による遅延は逐次反映される。
- 走行・荷役・掘削中の保温は 0.45 max(0,140 − T) W、初期の運転連動時は前照灯または作業灯が 15(1 − V) W。熱の漏れを0.45 W/K、始動部保温の代表温度を140 K、照明定格15 Wとする**仮定**。T はその場所の表面平衡温度、V は車体高さ0.5 mでの太陽可視率。0.5 m、60秒、地形の改変ごとに再標本化する。永久影で約42.9 Wを車両の既存負荷に加算。依頼37から全現実度で車載電源を使用。停止・休眠時の保温、保温電力への機体の熱慣性の影響、凍結による故障は省略する。摩耗の熱疲労には依頼15の筐体温度を使う。常時点灯・消灯とカメラの給電は後述の版16の規則を使う。描画時は中心の地表上5 mの太陽も参照して縁やマストを描く。影の範囲と解像度は後述の依頼17の設定に従う。露出と補助光は視認性のための表現上の仮定。描画用の露出や影の近似は発電・熱計算への入力に使わない。
- 氷を含む既知の調査区は (28, −42) m と東西2 mの3区画で各570 kgと**仮定**。指示時に調査座標を登録し、同じ地盤を各バケットの全質量だけ掘り下げる。自動回収は通常のレゴリスを対象とする。氷は荷の一部として質量と電池負荷に含める。投入口に戻って荷下ろしを完了した分だけ、乾燥分をふるい原料、含氷量を密閉原料中の氷として別々に記帳。採掘契約の原土量には乾燥分だけを加える。固体の保管場所は投入口脇の地面とし、氷が最初から精製水として使えることはない。
- 「酸素・計算」でプレイヤーが入力を切り替える。既存の地球製抽出装置に密閉加熱槽と水電解部を含む**仮定**で、4 kWと扉放熱板の余力を共用。25 MJ/kg の既存予算を密閉分離・融解5 MJ/kg、電解・冷却・液化20 MJ/kgに配分する**仮定**。定格1 kgで1,250秒と5,000秒。水は処理槽で保持し、満杯のガスタンクを超えて生産できない。水と液化ガスは船体荷重に加える。乾燥分の選別と熱処理は独立した流れに簡略化した。水素は液化貯蔵まで。既存のメタン・酸素機に水素を代用できない。
- 現実・追尾翼2枚、電池2台、回収車、ふるい、抽出装置、極低温タンク各1台で確認。中央まで約50.48 m、掘削開始307.33秒、積載完了4,307.33秒、帰投投入4,751.50秒。200 kgのうち氷8.80536 kg、乾燥分191.19464 kg。全量を処理して蒸発分を含め酸素7.82699 kg、水素0.97837 kg。初期の氷・水・ガス在庫はゼロ。

### 軌道面を合わせる方法

既存の二体問題の式とエンジンを用い、月の公転面と自転赤道面を一致させる**仮定**で降下を計算。地球からの遷移楕円、近月点100 km、基準到着エネルギーを保つ。月作用圏の接続点で地球から月へ X、月の進行方向に Y、月北極へ Z を取る。降交点の向きを m = (cos d, sin d, 0)、南極方向を k = (0,0,−1) とすると月中心動径 n = m cos φ + k sin φ、接線 h = k cos φ − m sin φ。相対位置 R n、相対速度 u n + v h に月の位置・速度を加え、地球中心の楕円の速度の大きさと動径速度が両方連続になる d と φ を解く。初期値 (2.43, 0) rad、差分刻み10⁻⁶ rad、Newton 法6回は数値計算上の仮定。基準便では d ≈ 2.43172、φ ≈ −0.01354 rad、打上げ軌道面に対する月公転面の傾斜は約24.27°。実在の都合のよい打上げ日時や天体暦との一致は前提にしていない。

月周回の待機角は降下軌道と制動を経て南緯89.5°に至るまでの残り角。15 kmからの制動時間は既存タンクの制動予算1,812.479156 m/sに合わせて320〜360秒で二分し、335.668秒となる。合計の主推進剤と搭載量は従来どおり。最終進行方向は南、腹部噴射の軸を保ちながら機首を東へ90°回す演出。極付近で直交する自転速度約0.04 m/sは終端補正の範囲として省略。満載の基準便で旧260,629.21秒から265,435.07秒へ、補給便の30 Hz 切上げ時刻で旧260,629.233…秒から265,435.1秒へ延びる。飛行中の月自転と地上の秤動は独立した近似で、地球の見かけ位置はシーンの境界で完全には連続しない。

### 補給着陸場と飛散砂（依頼13）

以下を旧「Landing and collection」「Dust history」の補給距離・噴射、分光誤差の変更点とする。距離の根拠は依頼文の NASA 検討範囲「未舗装・土手なしでは数百 m から 1 km 以上」。この範囲内で**500 m と置くゲーム上の仮定**で、特定機体の安全距離として検証していない。外部資料の取得・照合はしていない。以下の新しい寸法・経験係数・しきい値もすべて**仮定**。

* 最初の着陸船が基地になる。原点は初期セル。着陸中は観測器や発電翼、回収車が格納され、船底・脚・足には従来の4噴口の不可避な曝露が残る。後続の補給便は別地点を使う。標準・現実の第一候補は東 −2 m、北 −500 m。占有時の候補は東西 5 列、南へ 4 列を 10 m 刻み。入門の候補は従来の Y = −13.5 〜 −26 m の近距離帯で、長距離運搬を省く。旧 1% 粉塵境界は入門の候補選びだけに使う。
* 全現実度で X ±610 m、Y −610 〜 −6 m を手入力できる。走行範囲の端での作業余地 10 m、基地南側のランプと格納庫開口の寸法による制限。指定時には勝手に別の座標を探さない。機体半径 1.6λ、既存機体間の余裕 1.5 m、設置中の炉の占有半径 2.5 m、ランプ北端の進入経路、従来の 20% 勾配を調べる。λ は補給機の線寸法倍率。発注前に、現在の設置物・地形と予定到着時の太陽で予測する。運搬時間の表示下限はドック・ランプ間の直線往復を車輪周速で割って積み下ろしを加算。走路、掘削、日照、車両の位置が変われば結果も変わる。再使用便は同じ物理機体の出発地へ戻る。客機は引き続き別の舗装区を使う。客機・上昇時の高速砂は未計算。

#### 質量、弾道、受ける面

* 既存の 9 m/s の低速砂は機体接地前の光学的付着を表す。これに接地時の高速粒子群を別に加える。噴口の掃引円（半径 0.6λ m）を 48 方位で調べ、実際に敷いた健全な板で覆われた割合を C とすると、残る噴出率 f = 1 − 0.96 C。板上や目地にも遊離粒が 4% 残ると仮定。低速・高速ともこの比率を掛ける。高速分 M = 25λ² f kg を半径 1.2λ m の既存の採掘分布で地形から差し引く。拡散した戻り砂は採掘在庫に計上しない。機材への付着は捕集量に対応する光学量。二重に採掘しない。
* 高速分は水平速度 v = 80 m/s、仰角の正接 a は 0 〜 A = 0.34 で一様、方位は等方とする。発射高は地表 + 0.05 m。水平距離 d での発射点からの相対高は a d − g d²/(2v²)、到達時刻は d/v。発射高に戻る平地の最大半径は 2Av²/g = 2,679.8 m。500 m 先へは 6.25 秒で来る。30 Hz で前線が各受け面を横切ったときに損傷を適用する。走行領域の対角線を覆う 1,800 m まで動的受け面を検査。表示する粒は 25 kg 当たり 256 点で、140 m までを描く。飛行中の高速粒子群は保存対象。
* 発射点から距離 s の地面の相対高 h に対し、h/s + gs/(2v²) の最大値を越える a だけが通過できる。0.2 m から 12 m までは 0.1 m 刻み、50 m までは 0.5 m、その先は 2 m 刻み。低速砂には噴口円の縁から同じ検査を適用。土手も既存の斜面もこの計算で遮る。受け面の中心高と高さから必要な a の区間を逆算し、地面と分布上下端で切り取る。残る割合を F、残区間の中点を ā とおく。射程 1 m 未満は距離を 1 m で近似。
* 水平方向の単位ベクトルを (u, vᵧ)、受け面の単位法線を n、面積を S とする。到来時の傾き b = ā − gd/v²。鉛直断面に換算した投影面積は S |n・(u, vᵧ, b)|。捕集質量 m はこの面積に MF/(2π A d²) を掛ける。丸い開口と車は投影済み S を使う。運動エネルギーは m v²(1+b²)/2、面密度を J とすると残存性能に exp(−J/J₀) を掛ける。光学厚の増分は既存の 0.01 m/S。予測の「地形・土手」は、受ける全質量が地形なしに対して減った割合。遮蔽物による二次飛散、機器同士の遮蔽、噴射継続時間内の高速分のばらつき、個々の孔や破片を省略する。

| 受け面 | 面積・高さ | J₀ (J/m²) | 影響 |
|---|---|---:|---|
| 追尾パネル・基本パネル | 6 m²・2 m、基本は 2.45 m²・1.28 m。太陽方向を向く | 1,000 | 発電能力と透過率 |
| 薄膜 | 2.4 m²・厚さ方向 0.02 m。甲板法線 | 50 | 破れによる有効面積低下と透過率 |
| 鏡・分光器 | 鏡 4 m²・2 m は追尾法線、分光器の投影面 0.04 m²・0.2 m | 200 | 反射能力と分光誤差 |
| 扉の放熱面 | 片面 11 m²・高さ 2 m、中心 (−6.7, ±1.55, 3.9) m、法線 (0, ±0.6, 0.8) | 1,500 | 2 面から共通放熱系の残存能力を計算 |
| 回収車 | 投影面 0.8 m²・高さ 0.8 m | 2,000 | 駆動能力。当該便の格納中の回収車は船殻で遮蔽 |

分光撮影では噴煙柱の高さで地形による日照を検査する。太陽高度 e の低いとき、誤差倍率の照明分母を √(柱の日照率 × max(0.001, sin e) × 光学残存率) とする。水平面への入射がゼロ近傍でも浮遊粒には照射し得る近似。光学残存率ゼロでは撮影不能。さらに線量 D Gy に応じて exp(D/100) 倍の誤差とする。

#### 舗装と盛土

* 補給用の敷板は客機の工法を流用。焼結材 180 kg（持参分から先に消費）を 8 kW の焼結炉で 270 MJ、定格 33,750 秒。回収車 01 がドックから 9 組を一度に運び、1.2 m 角の敷板を往復順に 20 kg ずつ敷く。密度 1,500 kg/m³、厚さ約 9.3 mm として地形に追従して描画。路盤支持と脚の接触は原地盤で近似。施工途中も覆われた噴口の割合だけ効果がある。上段衝突による破損は再舗装が必要。初回の舗装契約は客機用と共通。現地由来の完成分だけを現地製割合に算入。
* 土手は基地原点へ向けて着陸中心から 7.2 m。回収車 01 が横 4.5 m の採土地 4 か所から 200 kg ずつ採掘・運搬・盛土する。採土地は土手前後に 2.6 m 間隔、掘削半径 1.2 m、盛土中心は横に 0.12 m 間隔、締め固めた山の半径 0.84 m。作業点から車体中心まで 0.90 / 0.95 m。既存の車輪牽引力・掘削速度・5 kg 単位の移送とアーム動力を使い、各荷下ろしに 4 / 80 秒。10 cm 格子を削った同じ質量だけを運び、再び同じ格子に加算。盛土の自重崩壊、時間による緩みや組成混合は未計算。高い弾道は越えるため、土手の有無だけで損傷をゼロにしない。
* `node tests/landing.mjs --shots` で入門の速度を使い 500 m に指定した例。敷設往復 1,190.47 秒、800 kg の土手往復 1,214.87 秒（検査用に停止した 30 秒を除外）。この地形・配置の小型便では舗装で高速分 25 → 1 kg、土手完成後は基地へのモデル上の捕集予測 0 kg。実機の安全を保証しない。別の例で同じ機体に薄膜を展開し X = −2 m、Y = −10 m に未舗装で降ろすと、追尾パネル約 20%、薄膜約 33%、放熱約 12%、分光器約 96%、車約 19% の性能低下を予測した。

#### 遠隔工事から搬入までの試走

実測ではなくシミュレーションの結果。特大型に回収車1台、追尾翼2枚、蓄電池3台、焼結炉1台、地球製の焼結材180 kgを搭載した。着陸直後に候補地 (−2, −500) m の焼結・敷設・盛土を順に指示した。作業途中に地形や残高の編集はない。

| 500 m の作業 | 標準 | 現実 |
|---|---:|---:|
| 9組の焼結 | 33,750.0秒 | 33,750.0秒 |
| 舗装の運搬・敷設・帰投 | 10,953.3秒 | 10,953.3秒 |
| 盛土前、手動で満充電を待機 | 0秒 | 2,915.5秒 |
| 土手4荷の採土・運搬・施工・帰投 | 26,554.9秒 | 26,554.9秒 |
| 合計 | 71,258.2秒 | 74,173.7秒 |

現実の敷設後の車載電池は0.836 kWh。満充電で出発した土手工事の帰投時には0.205 kWh。続けて小型便で精密コア1個を発注。着陸時の掘削量は1.00 kg。265,435.1秒の飛行後、回収車がランプで60 kgを積み込むまで3,248.6秒、基地へ届けるまで着陸から6,621.9秒。車載電池は1.017 kWh残った。残高は契約入金後466.46 Cr、発注後382.18 Cr。

### 南極の核分裂電源と送電

距離の根拠は依頼13で示された NASA の月面核分裂電源検討の範囲（数百 m〜1 km、または埋設・土盛り）。標準・現実の初期案は南西 X = −300 m、Y = −400 m、基地原点から **500 m** とした**仮定**。地形も線量も特定の実機・地点の予測ではない。外部資料の取得・照合はしていない。以下の新しい定数はいずれもゲームの**仮定**で、有人設備の安全判定には使えない。

* 「運営」または「電力計画」の原子炉画面で座標と送電電圧を選ぶ。入力中も基地での線量率、30日分の線量と性能低下、送電損失を計算する。500 m による立入制限はない。南の作業帯 Y ≤ −5 m、残り線長、脚位置での勾配20%以下、走行経路と設置面の空きを確認する。セルと3.2 m、他船と船体半径＋3 m、客用着陸場と5 m、回収車と1.5 mの作業空間を取る。作業中の回収車は北側1.5 mの接続位置に停車する。線量による自動停止・自動退避・自動遮蔽はない。
* 既存の地球製10 kW一式（1,500 kg、2 m³、標準200 Cr）の内訳を、炉・変換器・放熱板・据付具の計1,440 kgと専用高圧ケーブル600 m、60 kgとする。セット価格に含めて初便または補給便で輸入し、客機用25 mホースとは別に扱う。補給時は従来の8梱包をドックで解いてから再び運ぶ。標準・現実ではセルと一般交換部品から炉を製造できない。入門の船内炉のみ基本パネルを収納し、10 kWを直接供給する。この簡略設定では炉の運搬、放熱板の別展開、送電損失、放射線を省略し、従来の追加セル炉も残る。
* 回収車01がドックで180 kgずつ引き取り、設置点まで実際に8往復する。脚台、炉体、変換器、熱輸送部、左右の折畳み放熱板の順に据え付ける。両翼を1枚ずつ展開し、9往復目に高圧線を敷く。各積み込み・設置・展開・接続は既存の500 W工具と60 W基本負荷、標準・現実で各80秒。20操作で定格1,600秒。低温時の保温と照明を別に加える。現実では各往路の前にドックで車載電池の満充電を待つ。設置中は船の基本太陽電池と、積んだ場合は追加電池・追尾パネル等から給電。接続後にプレイヤーが起動・停止を指示し、基地制御系から有線で伝える。手順は車体の担当動作単位で、8箱内の分解や継手の個別動作、起動の熱過渡、燃料の消耗は省略する。
* 2芯のアルミ線とし、1芯の径 d ≈ 3.568 mm、断面積 A = πd²/4 = 10 mm²、抵抗率 2.82 × 10⁻⁸ Ω m、密度 2,700 kg/m³ と仮定。往復の導体54 g/mと絶縁被覆等46 g/mで100 g/m。長さ L は経路上の約0.2 m間隔の標高差込み折れ線に両端の余裕計4 mを加える。繰り出した質量だけ車両荷重を減らす。余長は現地リールに残し、導通区間だけを接続する。線が尽きれば停止し、回収を指示できる。ケーブルの交差、摩耗、温度による抵抗変化、展開中の弾性は未計算。表示では視認のため保護スリーブを直径42 mmに拡大する。
* 送端で定格10 kW、選択電圧 U = 500、1,000、2,000 V。送端の電力 P W、電流 I = P/U、往復抵抗 R = 2ρL/A とし、受端は P − I²R W。変換器損失は定格に含む。需要を上回る分は従来どおり蓄電上限を超えると利用できない。直線500 m、2 kVなら2.82 Ω、5 A、損失70.5 W、受電9.9295 kW。
* 表示のリールは芯半径0.05 m、満巻きの断面積から芯を除いた領域を π × 0.20² m² と仮定。巻径の半径は √(0.05² + 0.20² × (1 − L/600)) m。
* 炉専用の放熱板は2 m角が2枚、両面で16 m²。東西に展開し、南北を向く各面から温度450 K、放射率0.9で放熱。地面への形態係数0.5、太陽吸収率0.1、地面の放射率0.95。地形に応じた現地温度を T、地面から2.4 mの円盤可視率を V、太陽方向の北成分を y として、正味放熱能力は 16 × 0.9 σ (450⁴ − 0.5 × 0.95 T⁴) − 8 × 0.1 × 1361 V |y| W。発電効率25%とし、発電上限は放熱能力の1/3と10 kWの小さい方。扉放熱板の余力は使わない。地表からの散乱光、多重反射、炉体への自己遮蔽は省略。
* 遮蔽を指示すると回収車01がドックのふるい残渣を最大200 kg引き取り、現地の炉心の周りの保持枠へ運び、ブレードで盛って均す。ホッパーからの移送ごとに残渣を引き、設置した分だけ月産質量に加える。整地の追加時間は積載質量を密度 × 刃幅0.6 m × 切込0.15 m × 作業速度で割る。枠は内半径0.30 m、高さ0.80 m、最大800 kg。質量 M kgなら締め固め後の厚さ t = √(0.30² + M/(π × 0.80 × 1500)) − 0.30 m。枠内の盛り土なので走路の標高に加算しない。円筒上端を越える斜入射や中性子の散乱は扱わない。
* 定格の炉を1 mで10 Gy/h相当とする、電子部品に対する仮想の点線源。基地原点までの平面距離 D m に対し、線量率は 10 (P/10000) × 2^(−t/0.125) / max(1,D)² Gy/h。半価層0.125 mは仮定。500 mで40 µGy/h、200 kgの遮蔽で25.92 µGy/h、800 kgで10.01 µGy/h。基地の制御コアは常設とし、ラックとカメラは設置後だけ積算。線量 H Gy に対する性能維持率 exp(−H/100) を結合機、組立ライン、セル蓄電池の有効容量、計算納品とAI制御に適用。分光誤差は逆数の exp(H/100) 倍。機器ごとの実測耐性や同一機種内の個体差、離れた回収車への照射、作業者の人体線量は未計算。

標準積み荷で最初に500 m先への設置を指示した走行例。接続と同時に手動起動し、1号車が帰投する。標準で接続87,543.57秒、帰投94,527.03秒。現実で接続103,947.27秒、帰投110,930.73秒。初期20 kWh中、接続時の基地電池残量は標準16.379、現実15.988 kWh。現実の車載電池残量は1.119 kWh。実際の敷設長523.179 m、2 kVで損失73.77 W、受電9.926 kW。初便の料金は従来のまま。入門は時刻0から船内10 kW。

現実の同じ試走で、帰投後に採掘点1から200 kgを2回回収してふるいにかけ、残渣200 kgを用意した。遮蔽を指示して3,563.73秒で炉の保持枠に78.22 mmの盛土が完了。投入口の残渣は0 kg、基地線量率は40から25.92 µGy/hに低下。指示から帰投まで10,547.2秒、回収車の電池残量0.951 kWh。

## 依頼14　焼結部材、ほぞとくさび、タイロッド（保存版15）

標準・現実の建設画面で「部材」を開く。選んだ高さ・取付面・補強条件で各形状を試算し、炉から出す前に必要な材料と危険な部位を比べられる。見本画像は高さ1 mで共通。予測は、今の温度と地盤での運搬・手を伸ばした状態・施工直後・帰還後から最大負荷率を選ぶ。運搬は通過する各セル上で両方の使用可能な結合機の荷位置を試す。実行時には実際に割り当てた機体の移動、電力、地面の変化を使う。運搬中に限界を横切れば、設置前でも落ちる。ゲームの安全率は仮定した限界と荷重の比であり、実機用の許容値ではない。

| 項目 | 入門 | 標準 | 現実 |
|---|---|---|---|
| 形状と判定 | 中空セル、旧定格 3.6 kN·m | 8形状、材料・継手・地盤を判定 | 標準と同じ |
| 結合 | 従来の据付終了時に接続 | 接合面へ差し込み、面ごとにくさび2本、任意の鋼製タイロッド | 標準と同じ。組み付かない場合もある |
| 材料と公差 | 個体差なし | 基準強度、隙間2 mm | ワイブル強度、隙間 −1〜5 mm |
| 手先と電力 | 既存の短縮動作 | 手先0.03 m/s、結合機300 W、給電率で速度が変化 | 同左、補給品を運ぶ回収車には既存の車載電池制限も適用 |
| 事故と復旧 | 継手破断、転倒、落下部品回収。取り外しは結合機が出向く | 部材割れ、目地の開き、継手抜け・滑り、回収・撤去 | 同左、挿入停止時はプレイヤーが引き戻す |

「部材の応力」と「焼き上がりのばらつき」は初便の個別設定。後者は前者を有効にしたときだけ働く。強度超過・目地の開き・転倒・がた・挿入停止の予測は指示を禁止しない。実物の在庫切れ、経路がない、部品が既にある、通過に必要な空間がない場合は施工できない。旧セーブは旧キーに残り、新版では読み込まない。過去の接触面に、施工していないくさびや未知の初期温度を補って継承する処理は行わない。

### 材料値の根拠と幅

この作業で利用できた数値の根拠は、依頼文の「圧縮は数十 MPa 級、曲げは数 MPa 級」という目安と既存の熱・質量収支。作業ツリー内で参照可能な資料に焼結試験表は見当たらず、外部照会、ダウンロード、research/ の参照は行っていない。下表の幅は**仮定した感度検討の範囲**で、実験の最小・最大値と解釈できない。実際にばらつきを計算するのは4強度と継手公差のみ。強度分布の裾はこの範囲で切らない。

| 量 | モデルで想定する幅（仮定） | 幅の決め方 |
|---|---|---|
| 圧縮強度 | 21.7〜36.0 MPa | 基準30 MPaのワイブル5〜95百分位 |
| 曲げ強度 | 2.89〜4.80 MPa | 基準4 MPaに同じ倍率 |
| 直接引張強度 | 1.44〜2.40 MPa | 曲げの1/2という仮定 |
| せん断強度 | 2.17〜3.60 MPa | 曲げの3/4という仮定 |
| 密度 | 1,800〜2,600 kg/m³ | 既存の未固結土1,500 kg/m³より緻密な多孔体を想定 |
| ヤング率 | 5〜25 GPa | 空隙による変化を見込んだ感度幅 |
| 破壊靱性 | 0.4〜1.2 MPa√m | 脆性材料とした感度幅 |
| 線膨張率・熱衝撃 | 6〜10 ppm/K、完全拘束で約13〜22 Kの冷却差 | E=15 GPa、直接引張2 MPaで逆算。衝撃試験の臨界温度ではない |

文献照合先の候補は集光焼結の Meurisse ら *Solar 3D printing of lunar regolith*、レーザー積層の Goulas ら *Mechanical behaviour of additively manufactured lunar regolith simulant components*、マイクロ波焼結の Taylor と Meek *Microwave sintering of lunar soil: Properties, theory, and practice*。本文、試料、測定法、数値は未照合のため、上の定数をこれらの論文の測定値として引用していない。炉は既存の電熱と集光鏡から熱を得る。レーザー設備とマイクロ波設備を別々に追加する扱いは保留した。

### 物流と組立

新たな寸法・運動・料金は全て**仮定**。1 m角の床を基準に、高さ h=0.30〜1.50 m を1 cm刻みで焼く。焼結材量は上面、足板、ほぞ、打込み用の別体くさびを含む一式の部品表。未使用のくさびも一式に含む。焼結材は従来どおり地球から持参した分を先に引き、残りは回収車で運んでふるったもの。エネルギーは従来の1.5 MJ/kg。焼結面が上がり、炉の全作業が済むまで搬出できない。部品冷却待ち、歩留まりと破片再粉砕の費用は省略した。

| 部材 | 焼結材 kg | h=1 m の質量 kg | 定格8 kWでの秒数 |
|---|---:|---:|---:|
| 中空フレーム | 14+16h | 30 | 5,625 |
| 厚肉ブロック | 40+132h | 172 | 32,250 |
| 柱 | 20+44h | 64 | 12,000 |
| 短まぐさ | 32+20h | 52 | 9,750 |
| 迫石アーチ | 40+48h | 88 | 16,500 |
| 持ち送り | 24+54h | 78 | 14,625 |
| 舗装板 | 48+16h | 64 | 12,000 |
| 控え壁 | 28+88h | 116 | 21,750 |

1. 既存の地球製145 kgのレール・昇降機一式に、最大180セルの架設に必要な給電用帯と端子を含むと仮定。焼結した走行面の溝に結合機の治具で敷き込む工程を据付動作に含め、導体の個別質量移動、配線抵抗、再使用時の摩耗は省略する。走路と荷重経路は、初期セルにつながり、施工された面だけを通る。設備の占有、レール段差、傾斜、二つの集電子、地盤沈下は従来の計算を使う。舗装板は路盤を支えるセル部品。客機・補給着陸場の防塵敷板とは別の用途。
2. 各部品の上面に水平なレールと機器の座を設ける。左右の高さを変えても上面はそろう。水平施工の軸は選択方向、上下施工は X。接合元を最初に、同時にはめる周囲の面を各方向1面まで記録する。横は120 mm以上の掛かりを要し、上下は座面が一致する場合に限る。アームは地球製の把持具で保持し、迫石は仮枠で一組ずつ運ぶ。下段を後付けする場合は空いた隣の区画から降ろし、1.06 m の横送り治具で入れ、60 mm 持ち上げる。上段の透過を避けるため、空き側面がなければ取り付け・撤去できない。
3. 結合機は既存の300 W回路で握り、走行、位置合わせ、ほぞ差し、くさび圧入、任意の締付、把持解除、復路の順に動く。電力不足や回路停止で作業も遅延・停止する。アームの反力は既存レールを挟む治具が負担。施工中の荷の重心は台車から X に+0.62 m、Y に機体別で±0.58 m、レール上約0.62 mに底面を置く搬送姿勢と、取付位置の間を線形補間する。図の手先は障害物を避ける折れ線を通るので途中の軌道に差がある。
4. 力の上限800 N。重さと押込み抵抗の和を保守的に挿入力 mg+2,000,000 max(0,−隙間[m]) N とする。くさび1本の締付は750 N、勾配の正接0.1、摩擦0.30。必要押力は750(0.1+0.30)/(1−0.1×0.30) ≈309 N。摩擦が勾配を上回り、押込み後は工具を離せる。速度0.03 m/sで60 mmの差し込みに2秒、工具の行き戻り合計240 mmと半速で45 mmの圧入で1本11秒。2本ずつ施工するので面数 n なら2+22n秒。最大でも800 N×0.03 m/s=24 Wの機械出力。制御・姿勢保持・変換損失を含む300 Wとの差は機上放熱として、炉の熱源には還元しない。
5. 隙間は現実では 2+3(u−v) mm。一式に共通の寸法誤差とし、地質シードと焼成順から32 bitで再現する。初期値は seed+2,654,435,769×ロット、既存の線形合同法（乗数1,664,525、加数1,013,904,223）を2回進めて各値に0.5を足し2³²で割る。強度は別の整数混合関数で引く。予約でロットを進め、予測や読込で引き直さない。4.5 mmを超えるとくさびが締まらず、がたが残る。腕の上限を超える場合は差し込み途中で停止し、手動で引き戻すまで部材を保持する。打込み完了前の面は走行・支持に使えない。
6. 鋼製タイロッドは初便か補給便で地球から買う。1組2本、径10 mm、有効長約1 m、上下には伸縮スリーブ、座金・ナット込み3 kg、0.02 m³、標準価格4 Cr。降伏強度210 MPa、2本の総断面積157 mm²。補給では回収車の荷下ろし後に在庫になる。1組を予約し、炉で焼かず、運搬荷重と完成質量にだけ加える。焼結部にねじはない。アームが輸入金具のナットをソケットで各2回転させる。1本1,500 N、ねじリード2 mm、効率25%、腕長50 mmから手先力は 1,500×0.002/(2π×0.05×0.25) ≈38.2 N、所要時間は 4×2π×0.05/0.03 ≈41.89秒。4 mmは座の詰め代を含む。目標力でトルク制限する。ねじ緩みとクリープは未計算。材料自給の次候補は溶融紡糸と巻取りが必要な玄武岩繊維、または既存の電解残渣からの分離・精錬・圧延が必要な金属棒。設備、電力、歩留まりと品質を確定するまで生産しない。
7. 取り外す際はどの現実度でも結合機が出向き（入門の即時撤去は依頼58で廃止）、解除と帰路が必要。落下材は月重力で移動し、地面・残存セル・先に着地した部材で止まる。破片は割れた部材と同じ質量・回収単位とし、個々には弾道を持たない。腕の届く着地済み部品は、基地に戻ってから回収分を還付する。材料・金具は全量再使用可能と仮定し、地球由来量は保持する。再施工にはもう一度焼結が必要。工具同士の衝突、破片での通行止め、くさびごとの履歴は未解決。表面の粒と積層縞、破断線や小片は視認用の作図で、等価断面と独立。

### 部材の断面と破壊判定（標準・現実）

以下はゲームに採用した**仮定**。太陽集光、レーザー、マイクロ波の加熱法、模擬土、空隙率、焼成温度、積層方向の違いを一材料にまとめた。現地月土の保証値ではない。外部照合を行っていないため、公表実験の上下限は未確認。

| 材料定数 | 採用値 | 適用 |
|---|---:|---|
| かさ密度 ρ | 2,200 kg/m³ | 鉛直材の正味面積 |
| 一軸圧縮、直接引張、曲げ、せん断強度 | 30、2、4、3 MPa | 直接引張では断面全体、曲げ試験では主に縁が高応力になる差を仮定 |
| ヤング率 E、線膨張率 α | 15 GPa、8×10⁻⁶/K | 鉱物質の多孔体を想定 |
| 破壊靱性 KⅠc | 0.8 MPa√m | 形状係数1の開口き裂 KⅠ=σ√(πa) から、危険き裂半長 a=(KⅠc/σ)²/π を診断値にする。σ=4 MPa で約12.7 mm。欠陥の成長は解かない |
| ワイブル形状係数 | 8 | 現実では焼成ロットごとに一様乱数 u から [−ln(1−u)/ln 2]^(1/8) を4強度に掛ける。中央値1、5〜95百分位は約0.72〜1.20倍。標準は1。種とロット番号を32 bit整数で混合し、公差とは別の系列で固定する |

結合時の温度 T₀、従来の表層熱収支で積分する T、現在の日射と地中熱に対する水平面の放射平衡温度 Tₛ を使う。自由熱ひずみ αΔT のうち継手で拘束される割合を3%、外皮と内部との温度差の有効割合を6%とした**仮定**。軸方向熱応力は 0.03 Eα(T₀−T)、表裏の温度差による縁応力は ±0.06 Eα(T−Tₛ)。冷えた上面に引張が出る。例えば温度差100 Kなら軸応力0.36 MPa、縁応力0.72 MPa。完全拘束ならわずか16.7 Kで直接引張2 MPaに達する。熱衝撃をこの応力差で近似し、加熱速度別の衝撃試験値、部材ごとの熱拡散、蓄熱器との局所伝熱、繰返し疲労は未導入。

高さ h と断面寸法は m。A は正味面積、Z は断面係数。長方形幅 b、せい d なら A=bd、Z=bd²/6。上下の弦材で分担するときは合計面積 A と中心間隔 D から Z=AD/2。足・レール・ほぞを含めた焼結量から主要な荷重経路を等価断面に置き換える**仮定**で、描画メッシュの体積積分は使わない。鉛直材は1 m当たりの増分質量/ρを A とし、柱と厚肉ブロックは同面積の正方形、他は脚の中心間隔 D=0.89 とする。

| 部材 | 横向きの等価断面 | h=1 での Z (m³) |
|---|---|---:|
| 中空フレーム | A=0.0025、D=0.8h | 0.001000 |
| 厚肉ブロック | b=0.060、d=0.8h | 0.006400 |
| 柱 | b=0.020、d=0.8h | 0.002133 |
| 短まぐさ | b=0.050 を2本、d=0.10 | 0.000167 |
| 迫石アーチ | b=0.050 を2列、d=min(0.12,0.30h) | 0.000240 |
| 持ち送り | A=鉛直材の半分、D=0.8h | 0.004909 |
| 舗装板 | b=0.9、継ぎ目を差し引いた d=0.018 | 0.0000486 |
| 控え壁 | A=鉛直材の半分、D=0.8h | 0.008000 |

機材、台車、運搬中の荷、部材の月面重量と足の反力を符号付きで集計する。初期セルは地球製で破壊判定外。ほぞが固定された経路を初期セルから幅優先でたどり、末端から力と一次モーメントを伝える。各面で荷重ベクトルを面法線方向 N（圧縮正）と面内せん断 V に分解し、接合面中心まわりの水平2成分の合成モーメント M を求める。荷重点が外側に下がる向きを上縁引張とした。接地反力についても足の中心まわりで鉛直断面を調べる。支持が偏れば上向き曲げも生じる。各部材について材料と継手を通じ最も利用率が高い検査断面の応力を記録する。下記の両端支持以外のループの弾性荷重分担、ねじりの分離、座屈、走行の衝撃係数は省略。

両側の同高の接合面から対象スパンを経ずに初期セルへ戻れ、途中の部材に別の枝がぶら下がらず、途中の足が接地しない場合、短まぐさの直列または1セル分の迫石アーチを両端支持とする。両端反力は重量と一次モーメントの釣り合いから求め、左右の支点の部材へ戻す。1区間の長さ l、左端の正曲げ M₀、鉛直力 R、自重 W、位置 a の合成集中荷重 P に対し、M(x)=M₀+Rx−Wx²/(2l)−P max(0,x−a)。まぐさは区間中央、荷重点、継ぎ目で評価する。

アーチは3ヒンジ放物線の近似。上面のレール梁2本（各55×62 mm）が P のうち U=P max(0,0.5−|a/l−0.5|) を等分布で渡し、残りを一次モーメントが同じになる位置 (Pa−Ul/2)/(P−U) に載せる**仮定**。レール梁は伝達曲げ Ul/8 を別に検査。ライズ f=min(0.70h,h−0.102−d/2)、水平推力 H=max(0,M(l/2))/f を左右逆向きに加える。1/4、3/4点の残留曲げは M(x)−0.75fH。勾配 s=4f(1−2x/l)/l の接線と法線に沿って (H,V) を分解し、圧縮 (H+sV)/√(1+s²)、せん断 (V−sH)/√(1+s²) とする。等分布自重だけなら残留曲げは0。h=1、88 kgの迫石は自重で25.52 N、頂部にさらに280 N載せると100.52 Nを両側に押し出す。

迫石間は引張を伝えない。代表目地の圧縮 N、曲げ M、幅 b=0.10 m に対し偏心 e=|M|/N。e≤d/6 は全面接触で最大面圧 N(1+6e/d)/(bd)。それ以上では幅 3(d/2−e) の三角形分布に縮み、最大面圧は 2N/[3b(d/2−e)]。圧縮強度を超えると圧壊。N≤0 または e≥d/2 は目地が開いて支えを失い、安全率0として脱落する。保存時の有限な破断信号に利用率2を使い、画面は「目地が開く」と表示。支点を失った片持ちでは、両脚が地面を踏まず上下の受けもないときに根元にもこの条件を課す。全目地の追跡、目地での個別の摩擦すべり、地面に両脚を置いた時の脚の開きは未計算。

タイロッドの締付力 P₀=3,000 N を圧縮に足し、上方の偏心 e による反モーメント P₀e を M から引く。上下積みは対称で e=0。水平材のロッド中心は上面下71 mm、短まぐさは30 mm、舗装板は18 mm。断面中心は h/2、短まぐさは63 mm、舗装板は18 mm、アーチは46 mm+d/2。下面引張を増やす場合もある。上面引張の短まぐさなら e=33 mm。無補強の限界 4 MPa×Z=666.67 N·m に、99 N·m と軸圧縮分 3,000 Z/A=50 N·m が加わる。

軸応力 a=軸熱応力−N/A、曲げ縁応力 b=M/Z+上面熱応力、引張 t=max(0,a+|b|)、圧縮 c=max(0,|b|−a)、せん断 τ=1.5|V|/A。材料利用率は max(max(0,a)/直接引張強度+min(t,|b|)/曲げ強度, c/圧縮強度, τ/せん断強度)。これは直接引張と曲げ引張を線形に組み合わせる**仮定**。安全率は利用率の逆数。利用率が1を超えた部材は割れて全接合を失い、残る構造を再計算する。

継手は接合重なり高さの10%と90%の位置に受けを置き、間隔 D=0.8×重なり高さ。上下積みの D=0.89 m。面に垂直な合力 C=N+くさび締付+P₀、偶力の片側 Q=|M−P₀e|/D。受け側の圧縮 max(0,Q+C/2) を40×50 mmの面積×圧縮強度と比較する。開き側 max(0,Q−C/2) は25×40 mmのくさび1本のせん断耐力に、タイロッドがあれば降伏力から締付力を除いた余力を足して比較する。滑り耐力はくさび2本のせん断耐力+0.30 max(0,C)。がたがある時はくさび締付0、受け面積・せん断面積を半分とする**仮定**。接する二材のうち弱い方の強度を使う。これらのいずれかが超過したらその面だけを切り、別経路で残る部材を再計算する。くさびの曲げ、割裂、摩耗と反復荷重は未計算。

### 断面と継手の限界例

各欄は **自重だけでの連続張出長 m ／ 1セルだけを張り出して中央に追加できる質量 kg**。標準、無補強、温度差0、水平、地面から浮いた同じ高さの部材を同じ高さの剛な支持部に接合した理想化試験で整数切捨て。自重は1セル m kg、nセルなら根元で M=1.624mn²/2、V=1.624mn。1セル＋追加質量 p なら M=1.624(m+p)/2。無補強でがたがなければ、継手と部材合わせ M≤min(4×10⁶ Z,3,750×0.8h)、V≤min(2×10⁶ A,6,450)。この表は基地の転倒、地盤の変位、施工順、アーム・台車、輸送の可否を含まない。

| 部材 | h=0.30 m | h=1.00 m | h=1.50 m |
|---|---:|---:|---:|
| 中空フレーム | 7 / 1,089 | 11 / 3,048 | 12 / 3,040 |
| 厚肉ブロック | 3 / 1,028 | 4 / 3,522 | 4 / 3,733 |
| 柱 | 5 / 912 | 7 / 3,630 | 8 / 3,885 |
| 短まぐさ | 4 / 783 | 3 / 769 | 3 / 759 |
| 迫石アーチ（片持ち時、目地が開く） | 0 / 0 | 0 / 0 | 0 / 0 |
| 持ち送り | 5 / 1,068 | 6 / 3,616 | 7 / 3,866 |
| 舗装板 | 2 / 186 | 1 / 175 | 1 / 167 |
| 控え壁 | 4 / 1,053 | 5 / 3,578 | 5 / 3,811 |

同じ試験で両側を剛な支点にすると、1 mスパンに追加できる中央荷重は h=0.30 / 1.00 / 1.50 m の順に、短まぐさで1,623 / 1,616 / 1,611 kg、迫石アーチで2,777 / 445 / 292 kg。浅いアーチはレール曲げ、高いアーチは目地の偏心による局所圧壊が先に来る。支点側の破壊と転倒は別計算で、特にアーチは水平推力を受け止める構造が要る。h=1 mのまぐさは自重84.448 N、中央に1,000 kgなら M=84.448/8+1,624/4=416.556 N·m、下縁引張2.499 MPa。h=0.50 mのまぐさ4本の片持ちでは、自重のみ545.664 N·mが4本目の据付位置で台車60 kgを含むと789.264 N·m。根元をタイロッド付きにすると金物3 kgが2.436 N·m増やすが、上縁引張の限界も815.667 N·mへ上がる。

### 実際の施工と再現条件

まぐさを両端で支えると、片持ちのときと逆に下縁が引張を受ける。高さ0.50 m、42 kg/mのまぐさを連結し、剛な両端、温度差0、自重だけという条件なら中央で |M|=42×1.624×L²/8。8 mでは545.664 N·m、9 mでは690.606 N·mとなり、8 mまで曲げ強度内。組み立て途中にこの両端支持が得られるかは別に検討する。仮設支保工を自動で置く仕組みはない。

`node tests/masonry-scenes.mjs` で地球製の船上原子炉、焼結材600 kg、結合機2台、初期セル、焼結炉、レールを積んだ試験場を作る。標準ではタイロッド1組も積み、遠隔地への設置だけを解除する。初便の購入から先は通常の建設指示と時計送りで再現できる。保存した場面は `logs/astra14/` にあり、QA版と `tests/shot.py` に渡す各画角と操作は同じ場所の `shots.json` に収録した。

| 高さ0.50 mの短まぐさを4 mまで延ばす試走 | 4本目の設置を仮定した根元上面の引張 | 予測安全率 | 実際の経過 |
|---|---:|---:|---|
| 無補強 | 4.73 MPa | 0.84 | 運搬中に667.17 N·m、4.00041 MPaで根元が割れた。4本分168 kgが落ち、残った結合機で手前の42 kgを回収できた |
| 根元だけ締付 | 3.85 MPa | 1.04 | 4本目の施工と帰投を完了。追加の荷重や温度変化に対する余裕は小さい |

別の試走では高さ1.18 mの控え壁と0.69 mの柱の上面をそろえ、両側に独立した支持経路を残した。間の1 mに高さ0.70 mの迫石を架け、結合機の帰投後に両支点で約30.48 Nずつ外向きの推力が生じた。

定格での作業の増分は、1面なら24秒で7.2 kJ、補強も行えば65.89秒で19.77 kJ。焼結材と金具の加熱を区別し、金具の分は焼結熱に加えない。標準構成の初号回収車が完成するまでの3面では標準・現実とも72秒増えた。無補強の同じ中空フレームなら焼結量・購入額・報酬は据え置き。標準でタイロッドを1組初便に追加すると、同じ便に収まる場合は購入費が4 Cr増える。補給の場合はその便の費用もかかる。

数値計算上の**仮定**として、結合機が動く間は30 Hzで荷重を更新し、静止時も積分区間の終端で部材温度か外皮の平衡温度が前の構造計算から1 K以上変われば再計算を促す。落下と再施工の重なり検査では1 m角の部材に対し、水平2軸の中心間距離がともに0.98 m未満なら接触とする。外形の小さな面取りや傾斜による隣の区画への誤接触を避ける近似で、回転した角同士の接触までは解かない。

残存セルまたはその上の機器に着地した部品は、積み重なった分も下のセルに重量を返す。落下した機器・結合機は既存の設備占有高さ0.75 mと重心高さ0.37 mで代用する。着地した物の上に設備を重ねて設置することはできない。着地でほぞは固定されず、下を撤去・回収すると積んだ部品も落下する。複数の支持点のうち最も高い1点で受ける近似で、衝突時の衝撃荷重や跳ね返りは省略した。

## 依頼17　影・光学・端末設定

以下の係数・解像度・表示距離は、既存の天体と設備寸法を除き、すべて見え方と負荷についての**仮定**。描画の都合で照明回路の指令、粉塵の付着、被曝、操舵、得点、保存版16を変更しない。§16の露出を引き継ぎ、以下の項目を更新する。

### 太陽と接地

* 太陽の半径は物理層の0.2666°。平地で高さ H、太陽高度 α のとき影の長さは H / tan α。遮蔽物から光線に沿って d 離れた受光点で、光線に直交する面上の半影幅は 2d tan(0.2666°)。実際の受光面では傾きに応じて伸びる。空気の有無とは独立。低では太陽影を省略。ほかの段階は太陽から見た32×18 m と 2D×96 m の直交投影を重ねる。D は設定距離 40〜800 m、高は600 m。光線に沿う奥行きは両方とも注視点から前後 D+40 m。近い窓の端から幅の8%の範囲を滑らかにつなぐ。解像度 n は1024・2048・4096、遠い窓の幅は min(4096,2n)。
* 描画用の地形は注視点付近の半幅13 mを10 cm間隔とし、その外の格子番号 d=1〜62 を 13 + d/2 + d²/961 m に置く。外周は半幅50〜100 mを2 m、100〜600 mを4 m、600〜768 mを12 m刻みの正方形にして各辺を128分割し、内周と継ぎ目なく結ぶ。仮定した標本密度のため、遠くの狭い凹凸やわだちの形は省略される。接地を計算する高さ場には変更なし。
* 画素の中央と斜め4点（1画素または6.5 cm以上）で遮蔽物を探し、最大の奥行き差を d とする。半径 d tan(0.2666°) の円盤内を等面積、黄金角で6・12・24点標本化。最小半径0.72画素、深度差4 mmまでを同一面扱い。法線方向のずらしは近い窓で 0.004+14/n m、遠い窓で 0.012+70/n m。密着部の光漏れ、細線の欠落、半影の粒、浅い斜面の縞が残りうる。地表裏側への直接光は幾何法線の入射余弦0〜0.018で減衰する。
* 焼き込んだ2方向の可視率に加え、16 m 四方を512²で受ける接地遮蔽を使用。ポーズ後の脚・フレーム・車輪と地面の隙間 g、水平距離 ρ に対し、暗さは A clamp(1−g/r) clamp(1−(ρ/2r)²)² の最大値。基準は A=0.8 と既存の足半径、車輪は0.93と0.113 m、腹部は0.47と0.56 m、原子炉パッドは0.12 m。画面上の補助遮蔽は深度の対向標本6対（2〜12画素、60°刻み）を使う。手前への深度差を0.07〜0.28 mで切り、対の和を0.001〜0.028 mで滑らかに0〜1に変換。平均の最大48%を暗くし、14〜30 mで消す。画面外の遮蔽物、物質を透過する光は追跡しない。
* 地面の反射光は太陽照度を1とし、注視点の太陽可視率 × 0.12 × (max(0,太陽高度の正弦)+0.12) を機体下面へ。最初の0.12は土のアルベド、後の0.12は斜面の寄与。全天の拡散成分は太陽可視率と地球照のそれぞれ0.055倍。永久影の盆地には半径18 mの縁の8方位の太陽可視率平均 × 0.04 × 土のアルベド × 正の太陽高度の正弦を加え、中心から縁まで直線的に減らす。地球照の方向・位相と地形遮蔽は既存の天体モデル。実時間の代表点による近似のため視点に依存し、多重反射の収支を解いていない。

* 注視点だけが影に入ったときの黒つぶれを防ぐため、中心の太陽可視率 L に (1−L) × 0.16 × 周囲4点の太陽可視率の和を足して反射光と拡散成分を見積もる（**仮定**）。4点は東西南北各6 m、地上0.15 m。発電と熱には使わない。

* 永久影の盆地では斜光の投影誤差を抑えるため、注視点が中心から48 m以内のとき、実際の地形を中心から±50 m、0.5 m刻みの201×201点、半精度で標本化する。太陽光線に沿って1〜36 mを1 m間隔で調べ、受光点より高さ Δz の標本について、直射の通過率を smoothstep(−s, s, 太陽高度の正弦 + (0.025−Δz)/d) とする。d は光線上の距離、s は太陽の角半径の正接（半影オフ時は10⁻⁵）。地形と影マップの通過率の最小値を使い、中心から16〜20 mで追加遮蔽を消す。2.5 cmの浮動小数点・標本化誤差の補正と標本密度、遷移距離は描画上の**仮定**。低画質でも接地遮蔽は残す。

### 近景と写真

* 物理と同じ高さ場に、地表 XY に固定した色と法線の凹凸を重ねる。小クレーター・小石・粒の区画は1 mあたり2.1・13.7・59.1個。中心を区画幅の最大15.5%ずらし、半径は区画の11〜33%。粒子の色の揺れは2.5 mm単位。表示密度0・0.55・1・1.45、指定距離の55〜100%と画素の投影幅で減衰させる。掘削・盛土は高さ変化の絶対値6 cmを1とする m を使い、崩れを 4m(1−m) で縁に集める。これらの模様は質量も衝突体も増やさない。斜面の法線画像を基本0.42倍、細部0.24倍で重ね、9〜64 mで6%まで下げる。
* 小クレーターは密度の0.14倍、小石は(0.32+0.56 × 縁の値)倍の区画を選ぶ。小石の断面は八角形、長短軸比は最大1.4。法線の追加傾斜は0.34倍、粗さの変化は色の変動幅の0.24倍とする（**仮定**）。舗装済みタイルには追加しない。
* わだちは既存の最大圧力と18 mm換算の沈下法線を使う。隣の2点の圧力和が大きい軸を走行方向と推定。山の間隔は約52 mm（120 rad/m）、色の相対振幅0.27。保存したのは圧力であり、車輪の回転位相や重複する走行順までは復元できない。土の実際の高さ、走行抵抗、掘削量は共通。荷台や機体の近景材質は上の投影節を参照。
* 半精度 HDR と測光は全3D画質で共通。にじみは従来の設定値に0.76を乗じ、太陽が見えるときだけ中心の反対側0.64倍の位置に半径0.04〜0.077画面高の弱い像（線形 RGB 最大0.003, 0.006, 0.005）を足す。写真機で任意に、中央の奥行き f に対し半径 min(5,9|1/z−1/f|) 画素、0.45画素から12点のぼけと、振幅±5.25%の固定粒状感を選べる。距離単位は m。レンズ設計やフィルム感度の実測は用いていない。

### 端末の負荷

* 画面の CSS 寸法を100%とし50〜200%に変更可能。最大テクスチャ辺長で制限する。低・中・高・最高の順で解像度65・85・100・135%、描画上限30・60・60・無制限 fps、距離80・240・600・800 m、近景4・8・14・24 m、粒子25・50・75・100%、恒星1000・4000・9096・9096個。中の簡易 FXAA は斜め4画素の輝度差が最大値の15%を超えるとき輪郭方向±3画素以内で平滑化。高と最高は MSAA 4標本を要求しハードウェア上限を適用。設定変更時に投影色のミップ段を切り替える。元画像と深度は再読込不要のため保持。
* 初回の描画開始時と再計測時は高で22フレーム間隔を計り、最初の4を除く18点の小さい方から15番目を使用。12・18・28 msを境に最高・高・中・低。100 ms超では理由を表示。自動低下を有効にすると30描画の平均が目標間隔の115%超なら解像度を5ポイント下げ、50%で止める。無制限の目標は60 fps。動的低下量と全画面状態は一時的。画質の指定は端末の lrfs20.graphics に保持する。物理の入力処理は描画上限で間引かない。
* WebGL 2 または HDR が使えない端末では低の平面地図へ切替。地表の相対高度を128²で色分けし、回転後の平面座標で選択する。北向き画面では東が右、北が上。積み重ねた部材のずらし、飛行と星図は模式表示で、3Dの輝度・遮蔽を再現しない。回路と観察機器は同じ世界のものを使う。

## 依頼16　天の川と大小マゼラン雲の面輝度

`src/galaxy.mjs` は、星表で分離できない暗い星の集まりと星間物質を近似する。太陽の V 帯照度を 1 とし、面輝度 μ 等/平方秒角を B(μ) = 10^(−0.4(μ+26.74)) × (180×3600/π)² sr⁻¹ に換算する。1平方秒角は約 2.35044×10⁻¹¹ sr。μ が 21、22、23 なら順に 3.411、1.358、0.541 ×10⁻⁹ sr⁻¹。月面の大気光はゼロ。天球の固定方向に対して計算するので、視線を戻せば星間雲は同じ模様になる。描画専用で発電や熱収支には含めない。

銀河座標は IAU 銀河座標系の J2000 回転行列を小数第8位まで使用。行は銀経0°、銀経90°、北銀極の方向。銀河中心を向く成分 x、銀緯 b（度）、G(t) = exp(−t²/2) とする。測光地図がないため、以下の位置の概数、面輝度、幅、模様、配色はすべて**仮定**。主な帯の未分解成分を、1平方度当たり6等星約3.25個分の光と置いた。μ ≈ 6 + 2.5 log₁₀(3600² / 3.25) ≈ 22.5 となる。

- 光の広がりは B(23.5) G(b/11)、円盤は [B(22.5) + B(21.5)((1+x)/2)²] G(b/4)、中心の膨らみは B(21) exp(6(x−1)) G(b/7)。淡い裾を銀緯の絶対値22〜32°で滑らかにゼロにする。
- 暗黒帯の幅は標準偏差1.65°と0.85°、平均間隔4°。中心の光学的厚さは RGB 順に (1.25, 1.60, 1.92)、副帯は半分とし、重なる方向では足して指数減衰させる。密度のむらには既存の静止した三次元雑音を使う。主な倍率は単位球上で8、20、47（南北111）、326。中心を暖色、円盤を青白くする RGB 係数、帯の変位や濃淡の係数は形を見分けるための描画上の**仮定**。

| 雲 | J2000 赤経・赤緯 | 長軸の位置角（北から東へ） | 長短軸の標準偏差 a, b | 積分 V 等級の目安 | 基準楕円の中心 μ |
|---|---|---:|---:|---:|---:|
| 大マゼラン雲 | 80.894°、−69.756° | 120° | 1.95°、1.18° | 0.91 | 21.59 |
| 小マゼラン雲 | 13.187°、−72.829° | 45° | 1.00°、0.66° | 2.70 | 22.03 |

雲の中心の接平面に正射影し、位置角に合わせて回した座標を各軸の幅で割る。微小角近似で楕円ガウス分布を積分した面積は 2πab × 3600² 平方秒角。中心 μ は積分 V 等級にこの面積の常用対数の2.5倍を加えた値。基準楕円の光の52%を広がった成分に、28%を幅 (0.8a, 0.35b) の棒に、20%を幅 (0.5a, 0.8b) の腕に配る。腕の中心を大では (+0.45a, −b)、小では (+0.93a, +1.05b) にずらす。青い星域と赤みのある星雲、倍率103・247の密度むらを加えた後の積分値は近似。中心から約11.5°より遠い微弱な裾は省略する。

## 依頼16　星表、月の自転と恒星の色

星の位置・等級・色指数は同梱の Yale Bright Star Catalogue 第5改訂版（Hoffleit & Warren, 1991、パブリックドメイン）の値を使う。書式は `tools/stars/README.md` 参照。全9,110行から V が空欄の14行を除き、9,096星（−1.46〜7.96等）をビルド時に変換する。赤経は時刻の0.1秒、赤緯は1秒角、V と B−V は0.01等の単位を保つ。1星を32ビット語2個で表し、上位20ビットは順に赤経と赤緯（+324,000秒角）、下位12ビットは V と B−V（各+512、色の欠測は0）に割り当てる。バイナリ72,768バイト、Base64で97,024バイト。連星は星表の各行を別の点光源とし、光学的に分離できない場合は照度が加算される。

### 天球と月面の対応

J2000の黄道傾斜角を ε = 23.4393°（概数）、月の軸傾斜を既存の i = 1.5° とし、着陸を南半球の夏至に置く。黄道に対する月軸の向きは**仮定**で、北極を赤経270°、赤緯 +68.0607° とした。β = ε − i とすると北極は (0, −sin β, cos β)。着陸時の太陽を黄経270°に置くと (0, −cos ε, −sin ε) で、北極との内積は −sin i となる。星の固有運動、月軸の歳差、章動、年周光行差を省く。実際の観測日時には対応しない。

1. 赤経 α、赤緯 δ の星の J2000 方向 (X,Y,Z) = (cos δ cos α, cos δ sin α, sin δ) を月の赤道系へ回し、(X′,Y′,Z′) = (X, Y cos β + Z sin β, −Y sin β + Z cos β) とする。α′ = atan2(Y′,X′)、δ′ = asin Z′。
2. 朔望月 P と1年 Y年 から恒星月を S = 1 / (1/P + 1/Y年) = 2,360,588.587秒（27.32163日）と求める。月面での経過秒数 t を用い、観測地の子午線の赤経 θ = −90° + (−30°) + 360° t/S。−90° は着陸時の太陽の月赤道系赤経、−30° は経度を織り込んだ現地の初期太陽時角。星の時角 H = θ − α′ と δ′ を既存の `localDirection` に入れる。描画では三つの基底方向でこの変換を行い、行列の積で星を一括して東・北・上へ移す。逆変換は転置で得られる。
3. 太陽は1年で黄道を1周する。既存の太陽赤緯と時角の近似について、黄経45°刻みでこの天球と照合した方向差は最大約0.00982°。地球は従来の月面経度、秤動と視差の式を用いる。オープニングでは飛行計算の固定太陽方向と月北極に上記の2方向を合わせて同じ天球を回す。飛行中の地球は軌道計算から求めるため、月面に切り替わる際の秤動モデルとの差は従来どおり残る。

着陸時の手計算。シリウスでは α = 15° × (6 + 45/60 + 8.9/3600) = 101.287083°、δ = −(16 + 42/60 + 58/3600)° = −16.716111°。月赤道系で α′ = 103.79030°、δ′ = −38.14940°、H = −223.79030°。緯度 −89.5° で東 E = −0.544207、北 N = −0.573055、上 U = 0.612737。方位は北から東へ atan2(E,N)、高度は asin U、太陽・地球からの角距離はそれぞれの単位方向との内積の arccos。以下はすべて度。

| 星（HR番号） | α、δ | α′、δ′ | 方位 | 高度 | 太陽から | 地球から |
|---|---|---|---:|---:|---:|---:|
| シリウス（2491） | 101.28708、−16.71611 | 103.79030、−38.14940 | 223.52093 | 37.78765 | 138.35727 | 135.06482 |
| カノープス（2326） | 95.98792、−52.69583 | 103.57153、−74.37021 | 222.36813 | 74.00433 | 103.68590 | 99.11184 |
| 南十字座α¹（4730） | 186.64958、−63.09917 | 220.34965、−53.86528 | 340.11604 | 54.33582 | 66.24648 | 72.84608 |
| ケンタウルス座α¹（5459） | 219.89958、−60.83528 | 238.75449、−43.88337 | 358.74390 | 44.38325 | 50.64351 | 58.21562 |

恒星月の1/4後には H が90°増え、シリウスの方位134.07139°、高度37.80250°、太陽から139.82888°、地球から79.20389°となる。同じ変換で大マゼラン雲の着陸時高度は86.2952°、小マゼラン雲は65.8302°。天球の姿勢は保存済みの世界時刻から毎回求める。

### 星の照度と色

Pogson の等級定義で V 等の星の照度は0等の 10^(−0.4 V) 倍。−1.46等は3.83707倍、5等は0.01倍、6等は0.003981倍。描画では太陽を V = −26.74 とする**仮定**で、0等星の V 帯の放射照度を太陽の 2.01372×10⁻¹¹ 倍に置く。大気による減光・瞬きは加えない。星や銀河の光は熱源・発電源としての寄与を省く。

色温度は Ballesteros (2012) の近似 T = 4600 [1/(0.92(B−V)+1.7) + 1/(0.92(B−V)+0.62)] K。B−V = 0、0.65、1.8 で順に10,125、5,778、3,392 K。星間赤化の補正を省き、特に赤い星にもこの式を外挿する**仮定**。B−V が空欄の310星は無彩色とする。

色の再現は狭帯域3本で近似する**仮定**。波長 λ を赤640、緑545、青445 nm、白色点を6,500 Kと置く。Planck の放射則で各帯域の白色点との比は [exp(c₂/(6500 λ))−1] / [exp(c₂/(T λ))−1]、c₂ = hc/k ≈ 14,387,769 nm K。リニア sRGB の輝度係数 0.2126 R + 0.7152 G + 0.0722 B で各成分を割り、等級から求めた照度が色付けで変わらないようにする。

### 月面の照明、観測カメラと給電（保存版16）

この節の機器の内訳、光学特性、制御性能はすべて**仮定**。地球で船体に取り付けた照明・配線・駆動回路は初便のサービス機器160 kgに含める。回収車の灯具とステレオカメラは地球製。完成車を運ぶときは180 kgのうち、月で組み立てるときは輸入部品120 kgのうちに収める。現地に照明塔を追加せず、永久影へは回収車が作業灯を運ぶ。

| 灯具 | 定格入力 | 支持と配光の近似 |
|---|---:|---|
| 基地 | 40 W | 初期は点灯。基本負荷1 kWに含め、消灯時は960 W。船体南面の投光器に80%、レール上の補助灯に20%を配分。レールがないときは投光器に全量 |
| 回収車の前照灯 | 左右計15 W | 前面の左右2灯を合わせて1本の光束とし、車体前方を照らす |
| 回収車の作業灯 | 15 W | 観測マストからスコップや荷役位置の手元を照らす |

灯具への供給電力の30%を可視光に、70%を筐体の熱にする。廃熱は灯具の外面から放射し、扉の冷却回路や保温器には回収しない。基地と1台の両灯を常時点灯すると70 W、うち光21 W、廃熱49 W。灯具の蓄熱と照射による地盤温度の変化は省略する。給電率は各機器の回路から求める。部分給電はカメラ、灯具、駆動系が同期する通電時間の比率とし、表示光量と実際の仕事量にそれぞれ1度だけ掛ける。

放射強度は光束の放射電力を半頂角 α の立体角 2π(1−cos α) で割る。点光源は4π sr。基地投光器・前照灯・作業灯の半頂角は順に0.95、0.57、0.79 rad、表示範囲は26、15、8 m、縁の減衰幅は半頂角の55%、48%、48%。補助灯は15 m。距離の逆二乗で弱める。縁と遠端の減衰は描画用の近似で、光束を厳密に再積分していない。

回収車の各スイッチは初期状態が「運転連動」。走行時は前照灯、掘削・整地や現場の荷役時は作業灯に、その場所の日陰の割合 1−V に応じて通電する。投入口の荷下ろしと設備のはめ込みは固定治具で位置を決める。休眠時、充電待ち、固定治具での作業は連動点灯を要しない。明示した消灯・常時点灯は作業を開始しても変更しない。一括設定はその後に補給・組立で加わる車両にも引き継ぐ。

撮影に使う回収車の観測マストは既存の車載制御系60 Wに含め、停車中も選択中はこの系統を起こす。常時点灯は制御系が休眠していても独立して電力を消費する。連続給電モードでは既存の車両回路から供給。車載電池モードでは投入口の外で電池を使い、接続中は充電器とは別に基地から供給する。停車してカメラと前照灯・作業灯を1時間使うと90 Wh、両灯だけなら30 Wh。電源断では映像も照明も失う。これは噴煙を分析する基地の分光装置とは別のカメラである。

暗所ではステレオ測距の露光が長くなり、車輪・アームの指令更新が遅くなると仮定。太陽可視率 V と対象の灯具の点灯率 L から、通電中の指令速度を定格の 0.5 + 0.5 min(1,V+L) 倍とする。太陽も灯具もない場合も車輪エンコーダー等は使え、最大指令速度は半分。車輪の滑り・斜面の抵抗や積載限界は従来通り。永久影で5 kgの1回の掘削が100秒なら、作業灯を消すと200秒で残り時間も延びる。隣の車や基地灯の回り込みと地球照は測距に算入しない。観測者の表示露出で作業条件は変化しない。

保存版16は各灯具のスイッチ、一括設定と選択中の観測車を記録する。切替時はその時点から電力収支を再計算する。通常の保存・再開は進行中の積分区間も引き継ぐ。ブラウザーの旧版の保存領域は変更しない。

車載電池を使う車両が基地を離れて自動運転しているとき、制御ラックの停止で指令が途絶えると駆動・作業とその連動照明も止まる。作業位置と進捗は保持する。作業灯の常時点灯と観測を選んでいれば、その状態でも15 + 60 = 75 Wを消費する。

### 画角と星の点像

以下は表示のための**仮定**。尾根の観察点は東8 m、北−7 m、地上1.4 m。永久影の観察点は既存の含氷盆地の中心で地上0.65 m。これらは自由視点で、現地に物を置かない。機体を選んだ場合は回収車のステレオ対の中央 (0.243, 0.35, 1.125) m または分光装置のレンズ対の中央 (0, 0, 0.522) m を機体の各取付座標系で使う。旋回を視線方向の0.17 mの張り出しで近似する。地表からの最低高さは0.5 m。電源を失った機体カメラは映像を出さない。

垂直画角は観測中8〜85°。天頂ボタンでは大小の雲が同時に入るよう高度1.38 rad、画角49°で小雲の方位に向ける。ドラッグで高度90°まで向けられる。天の川は銀河中心の方位、高度0.49 rad、画角60°。永久影は南西側の銀河面に向け、方位−2.35 rad、高度0.68 rad、画角63°。地球は画角25°、構図の下限を高度0.06 radに置き、地平線に沈んでも天体の位置は変えない。各ボタンは押した時点の向きだけを決める。

縦 H 画素、垂直画角 φ の透視投影の焦点距離は f = H / (2 tan(φ/2)) 画素。光軸からの角度 θ では、投影面の1画素に対応する立体角は cos³θ/f² sr。端の数値発散を避けるため cos θ の下限を0.1とする。標本化の幅0.51画素と光学系の角度幅0.00031 radを独立なガウス分布とし、σ² = 0.51² + (0.00031 f)²。星の照度を F とすると、像の中心から ρ 画素離れた位置での輝度は F f² exp(−ρ²/(2σ²)) / (2πσ² cos³θ)。一辺を8σ以上の整数画素として描き、星が重なる場合は加算する。等級で点の径を変更しない。明るい星ほど検出できる裾がわずかに広がる。

### 画面の測光と順応

測光・階調の係数はすべてゲーム用の**仮定**。線形輝度 Y の単位は太陽照度を1とした毎ステラジアン。相対値としてV帯と白色照明の明るさを対応させる。半精度の暗部で桁落ちしないよう、描画中は一律3072倍して蓄え、測光・表示前に戻す。従来の昼の基準倍率6で作った素材や注記の換算係数は512。飛行と着陸後で同じセンサーを使う。

* 地表の反射は従来の土の反射率を用い、全天の間接光を太陽可視率の0.088倍と地球照の0.055倍、環境反射を太陽可視率 × (太陽高度の正弦の正の部分 + 0.12) × 反射率 / π と地球照の0.17倍の和で近似する。地球照は地形で遮られないとき最大1.19×10⁻⁴に地球の照明割合を掛ける。地球円盤の既存の色には係数0.3を掛ける。照明のない夜に一定の補助光を加えない。地面の遮光は注視点とその4.5 m上で代表させ、太陽像の遮光はカメラ位置で判定する。
* 約0.1秒間隔で描画した画面を64×36点で測る。各点の輝度を round(8 (log₂(max(Y, 2⁻³⁰)) + 30)) で0〜255に丸め、画面の両端を±1とした座標 (x,y) に対し重み 1/(1 + 3(x²+y²)) で集計する。階級 i の代表輝度は 2^(i/8−30)。以下の clamp は指定がなければ0〜1への制限。
* 各階級の明るさを √clamp((Y−10⁻⁷)/0.015) に変換し、その重み付き平均に (3/32)D を加えた値を B とする。微光による測光の揺れを抑え、広い明部ほど露出を下げる。D は画面上の太陽像の見える割合。等間隔の測光点の隙間に入るため、太陽中心と左右約0.0028 radの3点を深度判定後に測り、Y = 2〜7で滑らかに0〜1へ移した平均を使う。表示用太陽円盤の輝度上限を10とする。太陽が画面外か遮蔽されていれば D = 0。
* 明るさの目標は基準からの増感段数 E* = clamp(2.25 log₂(0.75/B), 0, 21)。B = 0 では21段。描画時間 Δt 秒ごとに E ← E* + (E−E*) exp(−Δt s/τ)。速度 s は既定1、設定範囲0.25〜3。明るい方へは τ = 0.16秒、暗い方へは2.6秒で、既定で変化量の95%に達するまで約0.48秒と7.8秒。実際の暗順応には数十分かかるが、ゲームで待てる長さに短縮した。初回は測った値から開始。世界の時間倍率と無関係に進み、順応の途中経過は世界に保存しない。

### 共通の階調と光学的なにじみ

星、天の川、地球、機体、地面を同じ画面に合成してから次の処理を一度行う。星であるかを表す情報は階調処理に渡さない。以下の定数と散乱分布は表示のための**仮定**。S(a,b,r) は t = clamp((r−a)/(b−a)) に対して t²(3−2t)。

1. 増感率 G = 6 × 2^E。上下左右4.5画素離れた4点の平均輝度を L とし、眼の順応では X = 6Y + (G−6)Y / (1 + (G−6)√(YL)/0.06)。周囲も明るい領域で追加の増感を抑える。写真機では X = GY。
2. 階調の肩は X/(0.78+X)。眼の順応では、光軸上の0等星のピーク輝度を P とし、K = P × 10^(−0.4m) × 2^(−E/3)、r = Y/K として、暗部に 0.012 r S(0.24,1.24,r) / ((1+r)(1+100X)) を加える。m は昼に残す等級の目安で既定1.5、設定範囲−1〜4。点像の画素内位置や画角、背景でも検出限界は変わる。写真機ではこの項を使わない。色は輝度を保つ比率で再現し、飽和に従い 0.8 S(0.45,4,X) の割合で白に寄せる。
3. にじみは増感後の RGB に max(0,GY−0.4) / ((GY+0.01)(GY+1)) を掛けた成分を、軸方向±1.4画素の4点から各0.004、斜め方向の各軸±2.3画素の4点から各0.001ずつ混ぜる。強度は0〜2倍、既定1倍。太陽のグレアは光学系での散乱として、像中心からの画面上の距離を焦点距離で割った値 a に対して D (0.42 exp(−28a) + 0.57 exp(−160a)) の割合で暖白色 (1, 0.95, 0.83) を重ねる。最後に sRGB に変換する。月面に大気散乱は加えない。

## 依頼15　故障を見越した運用と地球管制（保存版17）

初便計画の「詳細設定」で独立に切り替え、開始後は種と有効な設定、機器の個体差、積算量、作業待ち、送信中の指示、補給実績、出来事を世界に保存する。世界の種は既存の地質の種と共通で、初期値554、0〜4,294,967,295の整数。旧版のセーブにはさかのぼって消耗や故障を割り当てない。ゲームから再開できるのは保存版20のみ。

| 追加設定 | 入門 | 標準 | 現実 |
|---|---|---|---|
| 摩耗・熱疲労・機械故障と保守 | 無効 | 有効 | 有効 |
| 通信の遅延・途絶と中継 | 無効 | 無効 | 有効 |
| 地球から分かることだけを表示する（依頼18） | 無効 | 無効 | 有効 |
| 宇宙放射線と誤動作 | 無効 | 無効 | 有効 |
| 微小隕石 | 無効 | 無効 | 有効 |
| 帯電する砂 | 無効 | 無効 | 有効 |
| 電子部品の寿命 | 無効 | 無効 | 有効 |
| 補給の打ち上げ・着陸失敗 | 無効 | 無効 | 有効 |

標準では保守に絞った。消耗の予測を基に作業と予備品を計画する手順を、長い地球回線断や補給全損に遮られずに試せる。依頼13の炉線量、着陸時の砂や設備損傷、販売時の見通しの条件など、以前からの規則は各項目の元の設定に従う。放射線だけを切っても既存の原子炉の線量は消えない。

「運営」から「摩耗と保守」「通信と中継」「出来事の記録」を開く。上部の帯からも移動できる。故障・警告・放射線・衝突・帯電砂・補給喪失、回線変化と受信拒否、保守結果の3グループを既定で早送り中の1×復帰対象にした。設定で個別にオフにしても記録は残る。受信成功はログ画面の「指示の受信記録」で表示する。取消指示は予約番号を照合するので、届いた頃に別の予約が先頭でも取り消さない。

種からの抽選には `src/incidents.mjs` の32ビット整数演算を用いる。種と FNV-1a の初期値を XOR し、機器・事象・部品名で系列を分け、通番または月面時刻の整数分・日で値を混合する。出力を 2³² で割った [0,1) の値を使う。混合定数は FNV-1a、黄金比に基づく整数乗数、MurmurHash3 の最終混合を採用した実装上の選択。描画回数や保守画面を開いた回数は入力にしない。

### 依頼15　機器の摩耗、放射線、微小隕石、帯電ダスト

運転実績を使う。早送り倍率、描画回数、再読込回数は寿命や抽選に入らない。走行・作業は既存の力学と工程の境界で、宇宙環境と温度は月面着陸を起点に整数分で評価する。連続処理では寿命の警告・停止に達する最初の 30 Hz 目盛りでも区切る。未完の区間は電力計算と同じく始点の値から再計算する。以下の換算、定数と散らばりはすべて**ゲームの仮定**。文献名と桁は参考であり、外部資料の取得・再照合をしていない。

**砂と熱による消耗**　J. R. Gaier, NASA/TM-2005-213610, *The Effects of Lunar Dust on EVA Systems During the Apollo Missions* の摩耗・可動部の詰まり・シール劣化の報告、R. L. Kobrick らの模擬月砂による三体摩耗試験を参考にした。Apollo 17 の月面車の走行は約 35 km、船外活動は計約 22 時間の規模。ミッション終了は機械の寿命試験終了を意味しない。砂粒が砥粒として働くことだけをモデルに取り入れ、材料、表面処理、圧力、粒径の異なる本機への外挿は仮定とした。

| 機器 | 交換部位と清浄時の公称寿命（仮定） |
|---|---|
| 回収車 | 車輪 70 km、軸受 52 km、駆動 80 km、アーム関節 10,000 回、刃 18 t、シール 650 τ |
| 結合ロボット | 車輪 3 km、担当レール 5.5 km、関節 2,400 回、把持部 1,200 回、シール 20 τ |
| ふるい | 網 35 t、軸受 50 t、シール 60 τ |
| 焼結炉 | 内張り 500 回の通熱開始、シール 60 τ |
| 追尾式太陽電池 | 追尾機構 16,000 日照時間、シール 8 τ |
| コア、計算機ラック | 通電 20,000 h、100 Gy、100 K 往復 1,000 回の各消耗率を加算 |

* 部位の実寿命 L は公称の 70～130% の一様分布。世界の種、機器 ID、部位、交換通番から決め、一度装着した個体は再抽選しない。同じ仕事をしても故障時期が異なる。警告は消耗率 80%、停止は 100%。清掃では摩耗は戻らず、付着した光学厚さの 10% が残る。修理では消耗率が直前の 40% 残り、交換では新しい部品になる。電子基板の寿命には交換が必要。
* 走行距離は地図上の実移動、結合ロボットはレール座標の移動量。掘削と整地の正味切削量が刃を減らし、5 kg が一往復に相当する。荷役開始、把持・固定の完了も数える。保守中の腕の使用は給電された時間を 2.4 m の定格作業時間で割る。レールはロボットごとの走行系に集約し、共有区間別の摩耗は扱わない。ふるいは実際に処理した質量を数える。焼結炉は投入熱がゼロから正になった回数を数えるので、短い停電でも再加熱とみなす。追尾機構は従来のパネル自体と一体の駆動電源を仮定し、日照時の追尾時間を 1 分単位で積む。
* τ は既存の光学厚さ。回収車は前後と刃の和、ふるいはホッパー、光学面は 8 点の平均、結合機と炉は船体に付着する増分で近似。シールの消耗は付着増分 / L。ほかの機械は使用増分 / L に研磨係数 `1 + 0.5τ/(1+τ)` を掛ける（内張りを除く）。清浄時 1、厚く付着したとき最大 1.5 なので、熱を除いた実働限界の幅は公称の約 47～130%。
* 直達光と地中熱から見た平衡温度を外気の代わりに使う。回収車では現在の地形の傾斜と影を含む。筐体が瞬時に日陰の温度へ飛ばないよう、目標との差を毎分 `exp(−60/600)` 倍にする（応答時定数 600 s の仮定）。温度差の絶対値を合計し、200 K ごとに 100 K 往復 1 回相当とする。機械は 500 回相当で寿命を使い切る分を加算。温度差による損傷を直線近似し、材料ごとの熱応力や疲労亀裂の進展は解かない。
* 最大消耗率を u として `b = clamp(2u − 1, 0, 1)`。前半は制御器が遊びを吸収する。後半は換算のがた 2b mm、速度・有効処理率は定格の `1 − 0.3b`、回収車の転がり抵抗は `1 + 0.5b` 倍。駆動と処理に従来の電力を使いながら単位仕事あたりの時間と損失が増す。がたによる位置合わせのやり直しは有効速度で近似。追尾誤差は集光低下で近似する。停止後も命令・積載物・途中の仕事は保持する。

**放射線と電子部品**　Zhang ほか、*First measurements of the radiation dose on the lunar surface*, Science Advances (2020) の嫦娥4号 LND の観測値の桁から銀河宇宙線等の背景を 13 µGy/h と仮定。通信と同じ太陽粒子現象の間はさらに 0.03 Gy/h と仮定。原子炉の土盛りは炉からの直達分だけに作用する。コアとラックの上に各々敷く土嚢は 1 m² に均一に分布すると仮定し、厚さは積載 kg / 1,500。宇宙線背景は 0.5 m、太陽粒子は 0.125 m ごとに半減とする。どちらも広いエネルギー分布、入射角、二次粒子を無視した感度試算。光学系にはこの局所遮蔽がない。

線量はこれらと既存の炉の線量との合計。既存の性能残存率 `exp(−Gy/100)` と独立に、基板の寿命を通電時間 / L + Gy / 100 + 温度往復 / 1,000 とする。コアは基本負荷の通電割合、ラックは通電した時間を積算する。電子寿命を切り宇宙放射線だけを選択した場合は 100 Gy の限界だけを使う。通電中は 1 分の線量増分を d Gy として、誤動作の確率を `1 − exp(−8d)`、リセット時間を 120 s と仮定。発生と復帰を両方記録する。コアは基地の結合・組立系を代表し、回収車各基の局所線量とビット単位の誤り訂正は未分離。

**微小隕石**　Grün ほか、*Collisional balance of the meteoritic complex*, Icarus 62 (1985) の 1 AU での累積フラックス（約 10⁻⁶ g 以上、年に m² あたり 1 個程度）の桁から、1.5 個/(m²・年) を仮定。既存の露出面積（扉の放熱面 22 m²、常設 PV 2.45 m²、増設 PV 6 m²、薄膜 2.4 m²）ごとに `1 − exp(−1.5 × 面積 × 秒数 / 年の秒数)` で 1 分に最大 1 件を抽選する。貫通で残存面積の 0.1% が使えなくなるとし、衝突の 1% は大損傷で 10%、薄膜はそれぞれ倍と仮定。損傷の記録と発電・放熱の損失は同じ状態を使う。流星群、月による遮蔽、姿勢、微孔の面積から電気的断線・漏洩へ至る過程は省いた。

**帯電ダスト**　浮遊と再付着は不確実な仮説。太陽高度と地形の地平の差を g、太陽視半径を R として、光学厚さを地球日あたり `0.0006 × max(0, 1 − |g|/(2R))` 加える。地表の微粉を再配分する従来の光学的近似で、在庫の増加はない。基地の地平を全機に代表させた。常に中心が地平上の場合の 1 朔望月で、係数ゼロ、標準値、2 倍のとき PV 損失は 0%、約 1.76%、約 3.48%。初期の基地に置いた静止パネルで 1 朔望月を計算すると増分 τ は約 0.000768、損失は約 0.077%。塗布量と機械摩耗、発電量に反映し、目視できる高さに砂の雲は描かない。

### 保守、遮蔽、牽引回収（依頼15）

保守予約はプレイヤーが対象、部品、担当機、作業、開始時刻を指定する。予約した順番に時刻を守って処理し、同時刻は登録順、共用工具が使用中なら先行作業が終わるまで待つ。警報からの自動発注、自動点検、自動帰投はない。開始時に実機の状態と在庫、腕の届く範囲を再検査する。実行できない予約は理由とともに記録し、他機への変更、勝手な補給、再予約は行わない。実行中に給電がなくなれば中断する。使用可能な担当機がない状態では復旧できない。担当機と対象は別の機体に限る。検査対象が停止している間も線量、熱サイクル、粉塵、隕石への暴露は続く。

下の回数、交換質量、回収率、工法の有効性はすべて**仮定**。公表された個別装置のサービス時間や交換部品表は用いていない。既存の荷役速度を使い、標準と現実の工具1往復は 2.4 m ÷ 0.03 m/s = 80 s。個別設定で低速荷役を切ると4 s。入門の既定では保守不要。回収車の制御60 Wとアーム500 W、結合機の回路300 Wは既存の定格。回収車は投入口から1.12 m以内で停止中は基地給電、現実の場外作業は内蔵電池を使う。照明、保温、給電優先度、視界、稼働効率を反映し、駆動損失は機体から周囲へ散逸する。加熱には既存の炉と集光・電熱の計算を使う。予約の表示時間は定格での工具と焼結の合計。移動・旋回・電力制限・故障中の待機時間は実績に入る。

| 作業 | 工具の往復数、定格時間 | 在庫への影響、結果 |
|---|---|---|
| 点検 | 1回、80 s | カメラと触診具で摩耗率と付着量の記録を残す。点検なしでも予測は見える。 |
| 清掃 | 2回、160 s | アーム先端の交換式ブラシで光学厚の90%を払う。乾式ブラシは機体に含む。微粒子の再付着、ブラシの損耗、傷は未計算。 |
| 修理 | 積込1回、調整6回、560 s | 交換部品1 kgを使い、該当部位の摩耗を元の40%にする。電子基板には使えない。 |
| 交換 | 積込1回、着脱4回、400 s | 該当部位を新しいロットにする。基板交換には輸入コア1個（60 kg）を使う。 |
| 焼結して交換 | 交換400 s と焼結 | 刃2 kgまたは内張り8 kg分の焼結材を使い、1 kgにつき1.5 MJ。8 kWなら合計775 sまたは1,900 s。停止中の炉で自分の内張りは作れない。 |
| 遮蔽土 | 積込1回、配置3回、320 s | ふるい残渣50 kgを既設の袋形保持器へ詰め、制御コアとラックに各4回、200 kgまで。追加した荷重と月産質量を計上する。 |
| 牽引 | 連結2回、160 s と移動 | 他の回収車が故障車を投入口へ引く。衝突で走行不能の車も引ける。修理は別途必要。 |
| 車体の修理（依頼58） | 積込1回、調整6回、560 s | 衝突や噴流の損傷 d を0に戻す。交換部品 20 d kg（0.1 kg単位で切り上げ、最少1 kg）。摩耗を無効にした入門でも使える。 |
| 部品取り | 解体6回、格納1回、560 s | 故障車から再利用できる輸入機械部品20 kgを一度だけ取り外す。残った車体160 kgと積荷は地面に残り、運転と再修理はできない。 |

地球製の交換品は従来の初便の工場用予備品（230 kg）と補給の交換部品一式（120 kg）から必要な kg を引く。在庫は共用で、増車や設備設置に使える量も減る。交換単位は車輪8、軸受2、駆動6、関節4、刃2、シール1、レール6、把持部3、網4、炉内張り8、追尾部3、損傷面4 kg。局所カセットの質量で、全車輪や全パネルを丸ごと取り替える質量ではない。退役品は取り外し地点下の地面の廃材台帳に同質量を残す。再生、破片の形状・地盤への作用は省略。修理・交換済み部材は同質量のままとし、月で焼結した物のうち地球由来の焼結材を除いた分だけ月産とする。最初の現地製回収車の60 kgは構造部で、初期の刃は輸入キット側とした。部品取り済みの回収車は稼働機材の月産質量から除外する。回収品は工場への持ち帰り完了後に在庫に加算し、輸入額や輸入質量を重ねて計上しない。運搬中に取り消せば未使用の箱は回収車に残り、通常の帰投・荷下ろしで返却する。作業そのものに追加の通貨支出はない。打ち上げ時に支払い、停止時間には生産、電力供給、計算販売などを失う。

現場での腕の到達距離は既存の2本のリンクに合わせて結合機2.4 m、回収車0.8 m。回収車の肩は機体中心から前0.29 m、横−0.13 m、高さ0.635 m。車体側の工具接続位置を手前0.51 m、高さ0.66 mと仮定。結合機は駐機位置から作業し、南側の車庫に遮られる場合もある。レールがあれば既存の走行制御で x = −1.23 m から −1.83 m へ移動して手を伸ばせる。後軸が −2.05 m に来て、レール端 −2.15 m より内側に残る。低速設定で定格6.8 s、消費0.57 Wh。次にそこから発車する。回収車は既存の地形経路を使い、故障車中心から1.46 mを目標に進み、停止後に実際の腕の距離を検査する。サービス口と船体内の案内具を仮定し、投入口、制御コア、炉、ラック、放熱板、追尾駆動部にそれぞれ固定の着脱位置を置いた（座標は `src/maintenance.mjs` の `access`）。翼や放熱板の全表面を移動する機構、船内搬送、任意形状どうしの干渉、すべての遠方セルへの出張保守は未対応。到達できない位置で止まった結合機や設備は復旧不能なことがある。

牽引は連結時の実距離を索長 L とする。引く側の次の位置と故障車の距離 d が L を超えたときだけ、故障車を索に沿って d − L 動かす。別の機体、車庫、着陸機、原子炉への接触と20%を超える傾斜は通さない。故障車は受動輪を解放できると仮定し、積荷を含む質量を加速質量に加える。勾配角 θ、車輪荷重 W、既存の転がり抵抗 Rc とし、抵抗を max(0, 6 Rc + 6 W tan θ) N とする。水平面上の空車で約39.8 N。索の緩み中もこの抵抗と質量を見込む近似。牽引車自身の駆動力には上乗せしない。坂、曲がり角、電池切れで失敗する場合がある。牽引で掘削位置を離れた場合は途中のストロークと走行指示を破棄し、既に積んだ量は保持する。通常の現場修理は元の指示を保持する。

`node tests/maintenance.mjs` の試験配置では、車両2台、結合機2台、電池・低速走行・低速荷役・摩耗・基板・放射線あり。投入口中央の故障車を南側の結合機が刃交換すると400 s、焼結交換で775 s。回収車01が初期位置から (−3, −9) m の停止車に向かう独立試験では、刃交換529.73 s、牽引332.63 s、部品取りと持ち帰り707.33 s。地点と姿勢を変えると値も変わる。

### 依頼15　地球管制と月面の無線

「通信障害」は現実で既定オン。オフなら地球からの操作は従来どおり即時。計算販売と客機のデータ送信に必要だった地球の見通しと送信電力は、オフでも引き続き必要とする。

- **管制局。** 既設の格納庫天板のアンテナ (−0.43, −2.70, 1.75) m から、既存の地形・月の曲率・秤動・船体・扉・建造物による遮蔽を `earthVisible` で検査する。制御用送受信機と月面の低速無線は初便のサービス機器 160 kg と基地基本負荷 1 kW の内数。基地の基本負荷に全量給電できないと通信が途切れる仮定。基本負荷の停止を指示すると通信で復帰できなくなる。既存の電力予定で再開できる場合はその時刻を待つ。機器の廃熱は従来の基地の放熱に含む。
- **帯域と電力。** 従来の販売・客機用 100 W 送信機は別回路。直接 10 Mbit/s、中継 4 Mbit/s を想定し、既存の客機最大 2 Mbit/s、計算 2.5 Mbit/s/kW の順に配分する。中継だけで客機なしのとき最大 1.6 kW 相当、客機使用時には 0.8 kW 相当。回線断の間は販売額もデータ転送量も増えない。管制用の低速チャネルはこの有効帯域から除外済みと仮定した。
- **送信待ち。** SI の光速 299,792,458 m/s と既存の地月距離 384,400 km を使用。片道の秒数を 30 Hz で切り上げ、直接 39 tick（往復 2.6 秒）。中継では迂回・処理時間をまとめて 0.10 秒加える仮定で 42 tick。管制パケットは直接 1 tick、中継 2 tick ごとに 1 件送る仮定。送信待ち、伝搬中、基地での車両宛て転送待ちを区別し、入力した座標、数量、到達予定 tick を保存する。宛先ごとに順を守り、受信時に作業の可否と資金を再判定する。伝搬中に受信不能になった指示は地球から再送。操縦桿は未送信の値だけ最新値で置き換え、離した操作も同じ遅延を受ける。最後の操作が停止に置き換わるまではその操作が持続する。管制の表示時刻は既に受信した最新の観測時刻で、通信断直前に出た信号は片道の飛行時間をかけてなお届く。
- **任意の衛星契約。** 既に高度 1,000 km の円軌道を運用している地球の事業者から、15 Cr × 物価設定で 1 機分の利用権を買う仮定。代金は地球側で支払い補給支出に含める。地球側にある契約行為には月面への伝送は不要。衛星は事業者の太陽電池、蓄電池、放熱器を使い、基地には部材を追加しない。月半径 R、月の重力定数 μ、軌道半径 r = R + 1,000 km を用い、周期 T = 2π√(r³/μ) ≈ 12,851.84 秒。降着時に天頂を通り北へ進む軌道面を地表に対して固定する近似。位相 a = 2πt/T で基地からの方向は (0, r sin a, r cos a − R)。衛星が水平線より上でアンテナから見え、かつ衛星から地球への平行光線が月球と交差しない場合だけ中継可能。直接が見える間は直接波を使用する。通過予報は現在の構造物と地形を固定して 60 秒ごとに調べ、境界を 1 秒に絞る。短い窓の見落とし、月の自転による軌道面の変化、摂動、衛星自体の故障は扱わない。
- **月面。** 車載アンテナ高 0.6 m、地球から運ぶ受動式の伸縮マストは格納庫のアンテナ座から追加 4 m（12 kg、0.04 m³、基準価格 10 Cr、1 基、すべて仮定）。マストの伸長は初便の展開または補給後の回収車の据え付け作業に含む。回収車ごとに 0.5 m 格子で位置、基地は 1 cm 単位で取付点を求める。水平距離 L、始点から距離 x の電波の高さは、両端高さの線形補間から x(L−x)/(2R) を引く。地表までの余裕を 60 m 以内の経路は最大 0.25 m、長い経路は最大 1 m 間隔で調べる。見通しのない車両には、見通せる他の起動中の回収車も中継に参加する仮定。制御・中継は既設 60 W の内数、休眠時は受動起動を仮定。車体や小物による局所遮蔽、回折・反射と月面伝搬時間は省略。氷盆地中心 (28, −42) m は標準地形では基地から直接届かず、マスト経由なら届く。
- **自律範囲。** 車載制御器は受信済みの経路・掘削・荷役などの手順と、従来の 2 号機以降の反復採掘を実行できる。結合機はレールの給電・制御系で受注済みの作業を続ける。1 号機の委任運転は既存の 1 kW 分の計算ラックが機能しており、かつ月面リンクが通る間に限る。地球からの新規指示を補う保守計画や経路の安全判断は追加しない。
- **太陽活動。** 種と地球日番号ごとに確率 0.08 で 1 時間の障害を置き、日内の 01:00 から 21:59 の間の整数分を一様に選ぶ仮定。両方の地球回線を止める。粒子線量の加算と同じ抽選を使う。発生率、継続時間、粒子現象との時間的一致は感度を試すための仮定で、宇宙天気予報ではない。月面の短距離無線は影響を受けない。実進行の地球回線の開閉は既存の環境積分区間を必要に応じ 1 tick まで二分する。

回線断時は上部の原土、焼結材、電力、セル数を断の直前の値で保ち、再接続後に最初の下り信号が届くと更新する。伝搬中の短い区間は表示値を端点で近似する。実機の車載カメラと分光カメラには地球回線が必要で、車載カメラには月面経路も必要。「地球から分かることだけを表示する」が無効なら、3Dの外観、地図、保守・会計の台帳、速度変更通知は遮断中も現地の状態を表示する。有効時は依頼18の受信制限に従う。

### 補給の打ち上げと着陸

初便は基地を操作できるところまで必ず進める。補給便から失敗を抽選する。初便の成功は補給業者の実績に含めない。小型・中型・大型はこのゲームの輸送業者が提供する便であり、初便専用の特大型に補給試行はない。等級が高いほど試験・冗長化に余裕があるとした。以下は成熟した打ち上げと、航法・推進・地形の制約が大きい月着陸の差を表す**仮定**。実在のロケットの統計値ではない。

| 等級 | 打ち上げ失敗 a | 打ち上げ成功後の着陸失敗 b | 実績なしの全損確率 |
|---|---:|---:|---:|
| 小型 | 2% | 7% | 8.86% |
| 中型 | 1.5% | 5% | 6.425% |
| 大型 | 1% | 4% | 4.96% |

同じ等級で着陸に成功した回数 n に対し、係数 f = 10 / (10 + min(n, 10)) を両方に掛ける。全損率は af + (1 − af)bf。成功10便で各段階の失敗率が半分になる仮定。発注時点の実績で固定し、代金の引き落とし後、最初の tick で上昇の結果を決める。着陸失敗は従来の終端降下の残り7秒の境界で、区域外での進入失敗とする。上昇失敗では上段は月へ向かわない。進入失敗では既に分離した上段の挙動を巻き戻さない。どちらも便名、通番、支払額、積荷を記録して基地に何も引き渡さず、返金・代替便・区域内の架空の噴煙は作らない。失敗は機種の実績を増やさない。

保険は任意料率と免責額、予備機は別の機体を輸送して待機させる費用を比較できる段階まで保留した。現在は通常の回収車や交換部品を余分に積める範囲で備える。例えば現実の標準構成の中型便A発注直後は 4.18 Cr しか残らず、全損すると同じ便の再発注はできない。初便を軽くする、客機サービス以外の既存の契約を活用する、積荷を複数便に分けるか、資金を残して発注する判断が必要になる。

### 実測　最初の月面日を地球から操作する

再現は `node tests/month.mjs --snapshots`。地質と事象の種554、現実、標準の積荷、掛け率すべて1、開始から 2,551,443 s。旧欄は同じ現実の条件で今回の7項目をオフにした比較用運転。新欄は既定の現実を使う。どちらも在庫と時計を直接書き換えず、`command` から指示を出す。新欄では回線の遅れと送信待ちが効く。単独の種での一例で、平均故障率ではない。

1. 原子炉の位置を (−3, −12) m、送電を 2,000 V にする。近接配置の影響を調べるため、提案の500 mより手前に置いた。接続時に起動し、帰投を待つ。
2. 200 kg以上残る採掘点を選んで3往復し、毎回ふるいが終わるまで待つ。初回の後に1 mフレームを結合。3回目の後にふるい残渣200 kgを炉の遮蔽に使う。新欄では結合機Aが回収車01を点検・清掃する。
3. さらに1 m、0.5 mを結合し、遠方からベルト、巻線機、組立機を置く。毎回帰還を待つ。回収車02完成後に小型便でコア2個を (−20, −30) m へ発注。01を西へ退避し、搬入と充電が終わったら再び西へ。02は自動回収を続ける。
4. 再始動指示は4回まで。02が初めて止まったら01に現場で刃を交換させる。保守出動はこの1回とし、それ以降は交換を指示しない。中継契約、酸素販売、計算販売は行わない。

| 同じ手順の比較 | 旧 | 新 |
|---|---:|---:|
| 原子炉接続、秒 | 4,971.70 | 4,973.00 |
| 初回200 kg掘削だけ、秒 | 4,000.00 | 4,000.00 |
| 初回ふるい終了、秒 | 14,047.53 | 14,051.43 |
| 回収車02完成、秒 | 90,205.70 | 90,707.43 |
| 小型補給便着陸、秒 | 355,640.80 | 356,143.83 |
| コア2個の搬入、秒 | 356,227.00 | 356,730.03 |
| 原土搬入、kg | 25,480 | 20,150 |
| 残った焼結材、kg | 12,463 | 9,013.10 |
| 予備品の残り、kg | 3 | 1 |
| コア線量、Gy | 30.1741 | 30.4233 |
| 放熱板の損傷率 | 2.4966% | 2.6915% |
| 初便購入後、Cr | 45.4643 | 45.4643 |
| 月面日終了時、Cr | 211.1786 | 211.1786 |

機械の停止は3件。420,226.87 s に回収車02の刃（10,430 kg使用）、1,958,680.23 s にふるい網（18,580.19 kg処理）、2,017,813.67 s に交換後の刃（9,225 kg使用）。警告は4件。点検80 s、ブラシ清掃160 s、初回の現場交換596.8 s（移動・旋回・積込を含む）の計836.8 s、予備品2 kg、交換コア0個。月末は網と刃の2件が未復旧。2件とも交換するなら網4 kgと刃2 kgで計6 kg、定格作業800 sに移動時間が要る。手元1 kgで網を修理し、稼働中の炉で刃2 kg分を焼結する選択もある。到達可能な別機と給電が前提。

放熱板の小衝突2回、太陽フレアと粒子現象が各8回、帯電砂の付着開始5回、コア誤動作と復帰が各238回。1回120 sなので復帰待ちの延べ時間は28,560 s。休止工程と重なるため、全時間が生産遅れになるわけではない。電子基板の寿命到達、大衝突、打ち上げ・着陸失敗は0。近接炉の寄与が支配的で、炉を離すか、早めに遮蔽を運ぶ判断が効く。

直接回線断は3区間、計1,492,246.73 s、接続率41.51%。最長は456,161.30〜1,941,208.03 sで、フレア6件がこの期間に重なった。653,121.53 s の再始動指示は地球側で待った。他の2区間は各1時間。通信を切らずに済む保証はないが、衛星の通過時に指示を渡す、見通せるうちに保守予約を入れる、帰投経路と救援車を空けておくといった対策がある。旧条件も最後は地形で立ち往生するため、原土の差5,330 kgの全量を故障だけの影響とはみなせない。

収支は両方とも初期1,340 − 初便1,294.5357 − 小型補給119.2857 + 契約285 + 販売0 = 211.1786 Cr。契約内訳はふるい35、結合45、増車125、越夜80。最初の刃は買い置きのため追加支出はない。生産低下は未販売の在庫に現れた。この航程での収支と、客機と計算を含む「資金繰りの再現」の収支は区別する。

補給の喪失を含む画面例は別の試験。 `node tests/service-scenes.mjs` では地球製の炉を船内に置ける個別設定を使う。種64で小型便の焼結材40 kgを打ち上げ、67.2857 Crを失う。地球回線断の例は種554、月面経過1,310,917 s、直接通信不可で中継契約前に走行指示1件が待機。地球から15 Crで契約し、同じ通過中に4 Mbit/sで中継、3秒後に待機0件になる。

<a id="teleoperation"></a>

## 依頼18　遅延のある遠隔操作と予測表示（保存版18）

月面の状態を変えるのは通常のシミュレーションとそこに接続した操縦器だけ。地球の推定器は受信を終えた観測と送信した指令を再生する。予測が映っただけでは電力も材料も使わず、危険の表示は回避・減速指令にならない。操縦者が停止条件を有効にした場合だけ機上の制御器が介入する。入力を離す、解除、操縦終了もそれぞれ片道を要する。

### 時計、回線、記録

* 平均距離は既存の 384,400 km、光速は SI の 299,792,458 m/s。近・遠地点は依頼の片道範囲に対応する 363,300 km と 405,500 km の代表値とする**仮定**。月面時刻 t の観測を受け取る時刻は t + d、その時点で出した指令が届く時刻は t + 2d。d は距離 / 光速に地上処理と中継経由時だけの追加時間を足す。両方とも片道 0 秒を初期値、設定上限 60 秒、刻み 0.01 秒とする**仮定**。火星相当は依頼の 3〜22 分を 1 分刻みで選び、伝搬時間だけを置換する。重力・地形・可視条件は月のまま。
* 片道は近い順に 1.211838、1.282220、1.352602 秒、平均往復 2.564441 秒。30 Hz の物理でこの往復を一度に予測すると 77 歩。観測と指令を別々に届ける際はそれぞれの受信を最初の到着可能な tick に切り上げ、片道 37、39、41 tick。平均距離で 0.18 m/s の車輪は理想往復中に 0.462 m 回り、刃は 0.077 m 動く。g = 1.624 m/s² で静止からの落下距離 gΔt²/2 は片道約 1.335 m、往復約 5.34 m。動作の当たり外れには接触の有無と時刻が効く。
* 入門では伝搬遅延なし、現実では常にあり、標準では通信障害の設定を初期値として個別に選ぶ。通信障害を切った場合は給電中の基地に直接回線があると仮定。ここでの距離と処理時間は遠隔操縦と基地の報告用。従来の工場向け発注等は依頼15の時計を使う。操縦の送信枠は直接 1、中継 2 tick ごと。未送信の連続操作は最新値で置換し、経由地などの指令は順番を保つ。地球回線で受信に失敗した場合は再送にも片道を要し、基地に届いた後の局所断は転送を待つ。断の直前に出た下り観測は到着できる。
* 画面で予測する秒数は観測から現在までの経過時間 + d（最低 2d）。映像の標本間と途絶時も、今送る指令が適用される時刻を示す。遅延ゼロなら最新フレームと予測は完全一致し、フレーム間の真の運動やセンサー雑音は消えない。採点用には受信時点で 2d に最も近い次回以降の**撮像時刻**を選び、予測状態・方式・予測器を凍結する。直接 10 Hz の平均距離では 2.60 秒先。後日その時刻の観測が届いた時だけ比較する。途絶で撮像が 2 周期を超えて空いた場合は、最後の観測と再受信までの送信履歴から空白期間を再生し、復帰時のずれを別に示す。
* **記録容量と表示の仮定**。同一接続で直近 60 観測、未照合の予測 40 件、照合済み誤差 240 件。初期化で機体が変わっても照合済みの行は機種付きで残す。距離画像は最新の一枚と、前回から 0.35 m または 0.25 rad を越えて動くごとに残す過去 8 枚。過去の面は表示専用。最新受信から 2 周期 + 0.1 秒で未更新を表示し、復帰時の差を 15 秒間強調する。画面表示用の計算は地球の端末で行う。地球の電力は基地の収支に含めない。保存には両方向の未着パケット、機上の制御状態、反射条件、観測・指令履歴、未照合の予測、誤差と基地報告を含める。物理刻みを分割しても同じ指令列を再現できる。

### 機体カメラから地球へ

`remote-sensor.mjs` は現地側、`teleop.mjs` の受信処理から先は地球側。A は最後に届いた画像相当の距離標本をその姿勢で表示する。B は水色の予測機体を重ねるか、観測した環境を予測視点から描き直す。C は複数仮説の位置の幅と接触候補を加える。D は到着した距離指令を機体で完結し、受信を確認して次を指示する。映像は疑似色の距離画像と機体の既知形状による再構成で、実写 RGB の符号化、特徴認識、照明変化による測距失敗は解いていない。

* 回収車は既存カメラ中心を前 0.243 m、左 0.350 m、高さ 1.125 m とし、俯角 38°。結合機では前 −0.48 m、左 0.24 m、高さ 0.86 m、俯角 23°。両機とも縦画角 60°、640 × 360 画素、最大 10 Hz、最遠 12 m。既存取付位置以外は**仮定**。固定カメラの中心投影で 33 列 × 17 行の各領域の中心画素を測距する。地面は距離 s m の地点から 0.12 + 0.035s m ずつ進み、交差を挟んで 7 回二分する。途中の細かな突起を見落とすことがある。機器・運搬中の荷・部材の外形箱と地面の最前面だけを採用し、一つでも当たった箱の種類・位置・寸法・速度を推定できると仮定。船体箱は 7.3 × 2.96 × 1.55 m、底面は基準面上 0.18 m、車幅 1.15 m、着陸機の高さ 1.5 m、炉は 1.3 m 四方・高さ 1.6 m とする描画用近似。隠れた地形の標本は送らない。
* **量子化の仮定**。観測種別・世界の種・撮像 tick で決まる独立の一様雑音を各量に ±1 量子以内で足し、最寄りに丸める。位置と腕は 2 mm、姿勢と手首は 0.001 rad、車速と周速は 0.001 m/s、沈下は 1 mm、滑り率は 0.005、電流は 0.1 A、積載は 0.01 kg、接触力は 1 N。距離と検出物の各成分は 0.005 SI 単位、測定した姿勢と距離から復元した点は 1 mm。機上の操作値・工程・停止理由・接触開始 tick はデジタル信号。力と質量は負値を 0 に制限する。停止判定は機上で行い、表示用に雑音を加えた測定値とは差が出る。設定範囲は力 0〜10,000 N、傾斜 0〜90°で 0 は無効。
* **回線容量の仮定**。圧縮後の画像と付随テレメトリを画素あたり計 4 bit、1 フレーム 0.9216 Mbit とみなす。基地の通信設備を利用し、客向け予約を引いた残りを B Mbit/s とする。記録器の伝搬中の枠を 16 とし、間隔は max(3, ⌈30 × 0.9216 / B⌉, ⌈30d / 16⌉) tick、B ≤ 0 なら撮像を待つ。直接 10 Mbit/s で 10 Hz、中継 4 Mbit/s で 30/7 Hz。使用中の映像分を計算販売の帯域から差し引く。個別の圧縮処理、パケットごとのシリアル化遅延、基地の状態報告と指令の小さな帯域は省く。

### 外観・地図・台帳の観測制限

「地球から分かることだけを表示する」は現実で有効、入門と標準で無効を初期値とする。有効時は着陸引継ぎの積荷・測量点と、その後に届いた基地報告を使用する。基地側で設備、工事履歴、電力・会計、保守状態、姿勢、車両位置等を報告用に複製する。測量点の高さは 1 cm、車両位置は 2 mm、方位は 0.001 rad、速度は 0.001 m/s の量子化を仮定。局所断の車両は前の報告を保つ。地球回線の断では台帳と通知も更新を待つ。最初に再受信した 01 号車の測位と、直前の報告からの等速外挿との差を示す。基地報告はカメラと別に、物理・熱計算の区切りで前回から max(1 秒, d/3) 以上を基本間隔とし、操業の節目も送る**仮定**。静止時や高速再生では間隔が長くなる。

外観は専用シーンで、届いた設備配置と設計図、測位された車体、01 号車の等速予測と受信済みの地表標本を描く。地図や従来の計画用プレビューでは未受信の地形を水平基準面で扱い、実際の施工可否は指令が届いた時点で現地が判定する。初期の地形生成器や圧密履歴は地球で再生しない。初期測量や報告に含まれる在庫・機器状態の正確さ、計器ごとの故障や隠れた損傷の発見には限界がある。これらの報告や未着のキューを一人称の予測器に渡さない。

### 月面側の操縦と反射

`actuation.mjs` は 30 Hz の機体側制御器。最初の操縦指令が現地に着いた時点で回収車 01 の走行先・自動回収・通常の掘削を解除する。貨物積載中、保守中、給電線の敷設中、昇降中などは乗り換えを拒否する。操縦中の機体を自動搬入や保守に二重配車しない。操縦終了も通信指令で、到着までは直前の指令を保持する。終了後、進行中の結合作業は通常の工程制御に戻る。

* 初便または補給便の回収車・結合機に制御器、カメラ、角度計、電流計、力センサーを内蔵する**仮定**。現地組立分は輸入した 120 kg の予備品にこれらを含める。回収車の受像・処理は既存の 60 W、腕を操作・保持するときは既存の 100 W、旋回には入力絶対値 × 100 W を追加する**仮定**。走行電力・照明・低温時の補機と合わせ、回収車電池か投入口の給電回路から引く。簡略給電時は基地負荷。結合機では撮像中もレール側 0.3 kW を使用する。いずれも作動中の局所電圧を 48 V と仮定し、電流は実給電 W / 48。損失は従来と同様に機体付近で放熱するとし、モーターの過熱は解いていない。
* 回収車は全設定で車輪周速 ±0.18 m/s、旋回 ±0.30 rad/s の操縦用減速比を仮定。車輪、地盤の沈下、斜面、摩耗、電力、車体同士の接触は通常走行と共通。D は直前の進行方位に沿って 0.1～4.5 m（上限は依頼値、下限は仮定）ごとに、実移動量の累積で駆動指令を 0 にする。以後の惰行や斜面でのずり下がりは物理に従う。迂回指令は作らない。位置の積算誤差は省略した。
* 腕は下向き変位 s = 0～0.60 m、格納時 0.025 m、速度 0.03 m/s。手首は ±90°、角速度 0.03 / 0.3 = 0.10 rad/s。格納・押土姿勢と既存の工具断面から、車体座標での手首を (0.67 + 0.09 × clamp((s − 0.025) / 0.15), −0.11, 0.575 − s) m とし、刃先は手首の向きに 0.12 m 前、0.125 m 下とする**仮定**。既存の肩位置 (0.29, −0.13, 0.635) m から長さ 0.40 m のリンク 2 本が届く範囲に収めるため、手首の前方向座標は 0.29 + √(0.80² − 0.02² − (0.06 + s)²) m を上限にする。前後・左右の各 ±0.3 m の地面の高さの差から勾配を求め、沈下後の車体中心を通る接平面に対する刃先位置を使う。軟土への食込み深さ d は 0～0.15 m。接触力は幅 0.6 m の既存の受働土圧で求める。把持指令で接触していれば、通常の 5 kg サイクルの平均掘削速度 × d / 0.15 × 通電秒だけ、刃先中心・半径 0.30 m の地形から除去する**仮定**。産地の品位・氷・刃の摩耗・粉塵・200 kg の積載上限も反映する。持ち上げから荷箱への流れを平均化し、深さによる減量と刃先近傍の土の再配分を近似した。固体のすり抜けを抑えるため、通常の走行制約に加えてセル・落下物の 1 m 角外形、車体高 1.125 m、刃先の幅と高さ 0.25 m の包絡を使う。停止時の衝撃力は車体と積荷の質量 × 直前速さ / (1/30 s)、腕が硬い物に当たった時は車輪の最大保持力とする**仮定**。個々の腕リンクの干渉や弾塑性衝突までは解かない。
* 結合機は建設で発注し、実際に焼結・出庫した荷を用いる。E で把持、W で搬送、E でほぞ・くさび・タイロッド作業、S で帰還。作業中の腕表示は各工程の進捗を 0～0.60 m の操作量に換算する**仮定**。工程時間、軌道、給電シュー、積載力、ほぞの挿入力・くさび駆動力・締付力、継手の破損は既存の処理を通る。作業のないときは格納位置から前 0.40 m、後 0.60 m の範囲で保守と同じ駐機軌道を 0.09 m/s で動かす。前限界は軌道端 −0.498 m と車軸半間隔 0.22 m から余裕を取った**仮定**。端当たり力は既存のモーター上限 60 N。空荷の腕は手首角に沿って 0～0.60 m の位置を指令できる。レール未搭載なら台車は移動しない。
* 停止条件はすべて初期無効。力しきい値と通信断（基地給電不足、地球回線断、回収車との局所断）は搭載制御器で判定する。傾斜角 = acos(cos pitch × cos roll)。姿勢融合には結合機の有線コア、または回収車から局所通信できる基地の計算機ラックが必要とする**仮定**。ラックは地球から輸入・設置した機器で、既存の現地計算枠 1 kW を予約し計算販売分から除く。従来の扉放熱・回路優先度に従い、能力が足りないと傾斜反射は働かない。いずれかを選んで作動した場合、次の通信で通常の操作が来ても停止を保持する。明示的な解除指令でも原因が残れば再作動する。通信断への反応にパケット喪失判定時間は加えず、機体内の判定と制動を同じ物理刻みで完了するとした**仮定**で、実機の停止距離は保証しない。

刃先・車体と既設物が同じ高さを占める時間帯に限って、水平の掃引範囲を調べる。結合機では手動据付中に降下先の 1 m 角の空間を既設セル・落下物と照合する。部材下面を搬送高さ（レール上 0.62 m）から据付高さまで工程進捗で線形補間し、下向き増設は既存の 1.06 m 横の作業空間と持上げ先を使う**仮定**。硬い異物への押付力は既存の挿入限界 800 N と仮定。反射が無効でもこの干渉が続く間は動かず、停止の保持は選択した条件に限る。


### 予測器の差し替えと観測の境界

`src/predict.mjs` の `predict(observations, commands, horizonSeconds, model='twin')` は同期関数。時刻順の受信済み観測と操縦者の送信履歴を読み、最後の観測から指定秒後を求める。時刻は月面時計に揃えた秒、座標は東・北・上の m、姿勢は rad。未受信なら `state=null`。保存に必要なのは履歴のみ。外部の重み、乱数源、隠れた学習状態は使わない。新しい予測器は同じ入出力を使う。予測時には将来の実測を読めず、後から届いた実測で答え合わせする。

| 入出力 | フィールド |
|---|---|
| 観測 | `t, kind, x, y, z, a, pitch, roll, v, w, arm, wrist, load, current, force`。機種は rover または builder、a は東から反時計回り、pitch は機首上げが正。v は前進速度、w は車輪周速（m/s）。アーム変位 m、手首角 rad、積荷 kg、電流 A、接触力 N。ほかに適用中の操作、作業段階、残距離、停止理由、反射能力、直近の接触開始時刻。 |
| 観測画像 | `camera` の取付位置・傾き・縦画角（度）・幅高さと `fps`、観測済みの地表点 `points`（各点は [x,y,z]）、画面上の標本番号 `indices`、検出物 `objects` の種類、底面中心、寸法、観測できた速度など。古い観測は姿勢・力等だけでよい。 |
| 指令 | `t` は予想到着時刻、`drive, turn, tool` は −1〜1、`grip` は真偽値。任意で `armTarget, wristTarget, waypoint, reflex, resume`。観測前の指令は最後の反射設定だけを参照し、駆動は計測値から再開する。 |
| 予測 | `state` は中心仮説の終端状態、`samples` は仮説ごとの終端状態の配列。新しい接触があれば各仮説の `contactTime` と `contactPoint` に最初の時刻・位置を記録し、`contact` に最早と最遅の時刻を返す。なければ null。`gain` は推力倍率、`coarse` は長時間の簡略外挿を示す。 |

以下の数値設定は**仮定**。静止保持（hold）は最新の観測を保ち、等速（linear）は観測速度と直近2標本のアーム変位差から外挿する。物理（twin）は 30 Hz で指令を再生し、端数は最終歩で調整する。車輪・刃・レール・転倒には既存の wheel、blade、cruise、overturn を使う。重力と機体諸元は設計既知とする。車載電源の変動、曲がり角、地盤の掘り返し、隠れた段差や継手の公差は先読みしない。指令がまだない未来には最後の操作が続く。地表の高さは最新の測距点のうち半径 0.25 m 以内だけを使い、距離 r に対して 0.25² − r² の重みで平均する。両軸端の測距が揃わない場合は受信した傾きで位置を推算し、未知の地表は生成しない。検出した箱への接近では外周から 0.53 m を衝突の目安とする。10 秒を越えた区間では計算負荷を抑えるため指令の変化点間を最終速度または定格速度で推算する。長い途絶や火星の外挿にはこの誤差も含まれる。

土は事前の概数として n=1、kc=1500、kφ=800000、粘着力 160 Pa、内部摩擦角 34°、せん断変形係数 0.020 m、密度 1500 kg/m³ を独立に仮定した。世界側の土の表や整地履歴は渡さない。中心と両端の3仮説で kc と kφ を ±35%、せん断変形係数を ∓25%、摩擦角を ±4° 変える。位置 x,y にそれぞれ ±3,∓3 mm、方位 ±0.002 rad、アーム ±2 mm の初期ずれも重ねる。表示帯はこの標本の幅であり、95%の被覆を保証しない。

逐次推定（learn）では、車輪1個の理論推力 H、転がり抵抗 R、車輪数 n、積載込み質量 m、区間の長さ Δt、平均傾斜角 θ とする。説明変数 X = nHΔt/m、測定量 Y = Δv + g sinθ Δt + sign(v) nRΔt/m。推力倍率を (0.0001 + ΣXY)/(0.0001 + ΣX²) と求め、0.2〜1.8 に制限する。初期値1、事前重み 0.0001 (m/s)² の1係数の逐次最小二乗で、受信履歴から毎回再現する。区間長 0.5 秒以下、初速の絶対値 0.02 m/s 以上、走行方向が不変、接触力 1 N 以下、周速変化 0.01 m/s 以下の区間だけを使う。推力倍率に摩擦・沈下・計測誤差が混ざる。地盤の各物性は個別に同定できない。

### 予測誤差と作業比較の読み方

`node tests/predict.mjs` で全表を再計算できる。誤差は位置差の長さ（cm）、各角を ±π に折り返した差の二乗和の平方根（度）、対応した接触の時刻差の絶対値（秒）、同じ特徴点を再投影した座標差の長さ（画素）。走行時の画素差は受信した地表点から等間隔に最大24点を選んだ平均。ピンホール近似でカメラ高を H 画素、縦画角を θ とし、焦点距離 H/(2 tan(θ/2)) に視線方向の奥行きで割った右・下方向の変位を掛ける。接触が片方にしかない場合は不一致を数え、両方にない場合も含め時刻差からは除く。空欄は対応無し。平均と、小さい方から ⌈0.95 N⌉ 番目を報告する。

`src/telemetry-lab.mjs` の比較は既存の物理式を使った独立の試験台。セーブ中の資源や機体は変更しない。地球製の試験機と試験片を既設の試験架台に用意し、48 V の外部電源、駆動損失は局所で放熱、試験時間中は出力制限無しと**仮定**。現地の発電・熱収支や生産速度の検証には使えない。各場面で指定種から連続24種、同一の隠れた条件・指令列・雑音を4器に再生する。約2秒分の事前測定を 10 Hz で与え、動き出した部材では最初の1標本を与える。最新の標本から平均月距離の往復分を切り上げた 77 歩後を採点。測定値は1量子以内の一様な擾乱を加えて丸める。量子幅は位置と腕 2 mm、角度 0.001 rad、速度 0.001 m/s、荷重質量 0.001 kg、電流 0.1 A、力 1 N、地表点と追跡物は各成分 0.005 SI 単位と仮定した。試験台の地表点は前方 0.8〜5.6 m に 0.2 m 間隔、左右座標 −0.1, 0.35 m の2列で画角内だけ。実ゲームの距離画像より単純な標点列を使う。

* 平地・斜面・軟弱土では機体を測る。初期は前進、0.3 秒後に旋回 0.15 rad/s、1.7 秒後に旋回をやめ駆動を 65% とする。基準土の推力に 0.78±0.17 を掛け、斜面の勾配 0.105±0.025、軟弱土の剛性倍率 0.55±0.10、せん断変形係数の倍率 1.4±0.2 を仮定した。
* 掘削・ほぞでは手先を測る。0.2 秒後に下降と手首目標 0.14 rad を指示する。掘削は初期下降量 0.408±0.006 m から地面に当たるまで。ほぞは 30 kg 部材の 0.06 m の差し込みを手先の終端変位で表す。すきま ±1.5 mm から fitting で抵抗を求め、詰まり時は行程の半分で止まると仮定した。
* 転倒・落下では部材上端を測る。高さ 0.70 m の棒は初期角 0.14±0.08 rad、角速度 0.05 rad/s、下端回りの単位質量当たり慣性を一様棒の h²/3 から ±18% 変化させる。高さ 0.25 m の落下片は下面高 0.65±0.08 m、初速 −0.06 m/s。最初の衝突で静止させる。落下時刻差が 0.000 秒でも 1/30 秒未満の差は見分けられない。

別の走行比較では各条件4種で、同じ発進と停止の手順を使う。10 Mbit/s 回線で、A は受信位置、B は物理予測の中心、C は3仮説のうち最も前方の位置が 4.5 m に達したら停止を送る。最速到達より前の 23 秒から 0.2 秒ごとに判定する。D は同じ距離の経由地を一括送信し、現地で移動距離を積算する。停止指令の発行時刻は表示で変わる。位置誤差 0.10 m 超を失敗、4.75 m の試験壁に当たれば接触事故とする**仮定**。所要時間は失敗を含め、送信から停止後の最初の観測が届くまでの平均。試験上限は現地走行60秒。人の判断力やVRの効果は測っていない。

種554では遅延なしで平均 30.85 秒。月の A は 4 件すべてで壁に接触し、B・C・D は全件が許容差内だった。火星相当の片道 3 分と 22 分では、最初の走行結果が地球に届く前に停止操作が必要になる。両条件とも A・B・C は全件が許容差外、D は全件が許容差内で、停止の確認に平均 393.8 秒、2722.5 秒を要した。この短い試験走路では、走行中の地球からの修正に頼らず現地で完了できる単位の指示が有利だった。


### Quest 3 での遠隔操作と確認手順

1. 作業ルートで `node build.mjs`、次に `node serve-vr.mjs`。同じ PC の Edge または Chrome で `http://127.0.0.1:8080/` を開く。WebXR には安全なコンテキストが必要。サーバーはループバックだけで待ち受け、ビルド済みのゲーム 1 ファイルだけを配信する。ポートを変える例は `node serve-vr.mjs 8090`。終了は Ctrl+C。再ビルド後はサーバーも再起動する。
2. Quest Link または SteamVR で PCVR を接続し、使う OpenXR ランタイムを選択。着座し、正面を向いて基準位置を合わせる。ゲームの設定で画質を VR にする。標準で通信遅延を有効にするか、現実で開始。月面到着後に「遠隔」から機体を選び「操縦を開始」。機体カメラを受信したら「VR」でブラウザーの許可操作をする。実機がなくても「両眼」で左右の描画を比較できる。
3. 機体を停止したまま顔を左右に向け、横に少し身を乗り出す。画面内のパネルと工具に視差が出ること、見たことのない方向には斜線が残ることを確認する。右 A で A → B → C → D を順に切り替える。左スティックで走行と旋回、右のグリップを握った位置から手を上下してアーム目標、手の向きで手首目標を送る。右トリガーは掘削・把持、右 B は反射停止の解除。D は左 X で経由地までの距離指令を一度送り、停止の報告を待つ。反射停止を試す場合は先に停止条件を設定する。
4. 操作は 1 倍速で行い、スティックを離した後も停止まで遅延すること、予測像に続いて受信像とずれが更新されることを確認する。空間パネルの fps を見て両眼で 72 fps 以上を保てるか、頭部追従、左右眼の重なり、スティックとトリガーの対応が使うランタイムで正しいかを確認する。設定の「VR 視野を狭める」も比較する。終了前に操作を戻し停止の報告を確認し、ヘッドセットのメニューから VR を終了する。

**表示と入力の仮定**　Three.js r180 の `renderer.xr` と `setAnimationLoop` を使用する。VR はローカル座標系の原点を推定したカメラ位置に置き、水平基準を保ちながら向きと位置を毎フレーム両眼へ反映する。頭の運動は機体への指令にしない。通常の両眼プレビューは眼間 64 mm、注視距離 1.5 m、俯角 22°、縦画角 82°。実機はランタイムが返す左右の投影と追跡姿勢を使う。VR は推奨描画寸法の 80% を使い、指定可能なら 72 Hz 以上のうち最低の周波数を要求する。カメラが送るフレームの頻度とは独立で、実機の性能保証はない。地球側の端末で描画し、月面機体への追加の電源負荷はない。

奥行き画像は隣接 4 標本が全てそろった四角形だけを三角形に分ける。方眼は 25 cm と 1 m、等高線は 10 cm ごと。受信した形状に読みやすさのための陰影を付ける。青灰は過去の観測、斜線は未観測、機器の箱は観測から求めた外形。水色は予測、黄は仮説ごとの車体位置、赤い輪は推定接触域。輪には表示上 6 cm の余白を加える。C の拡大図は予測の中心を原点、機首を上とし、半径は仮説の最大水平偏差に応じて自動変更する。位置に差がない場合の最小縮尺は 1 mm。滑らかに寄せる設定では予測姿勢だけを時定数 0.16 s で一次遅れにする。誤差と受信像、頭部追従には適用しない。結合中の腕の図は工程のストロークを簡略化した表示で、継手近傍の干渉を判定する映像には使えない。

外観の船体は受信した積荷・設備・姿勢から既知の設計図を配置する。80 m 四方、1 m 刻みの方眼は座標の基準で、測量済みの地表を示さない。車体の位置帯は前方 94 cm の横線を基準とする幅 1.02 m、長さ 1.5 m の表示枠。結合機の作業時は前方 86 cm、レールからの高さ「74 cm − 腕のストローク」で工具を描く。これらは可視化のための仮定。

コントローラーの軸は中央 ±0.12 を除いた範囲を比例配分し、手の上下 1 cm にアーム目標 1 cm、手首の水平回転 1° に目標 1° を対応させる。目標は 0〜60 cm、±90°の範囲、位置は 1 mm、角度は 0.01 rad、スティックは 0.01 刻み。アナログ指令の変更は原則 50 ms 間隔とし、トリガーの変化と操作を離したときの中立指令を優先する。空間パネルは手前 1.5 m、毎秒約 10 回更新。視野制限は両眼それぞれの画面中心から半幅の 57〜98% の間で周囲を暗くする。検査は左右 2 画面と合成した入力列による。Quest 3 実機での確認は未了。

### 実験台の補足条件

* **機構の近似と仮定**。工具と干渉する炉を半径 0.7 m・高さ 1.6 m、客機を半径 1.6 m・高さ 1.5 m の円柱で囲う。外形箱の機器分は高さ約 0.75 m を加える。結合機の空荷工具の回転中心は台車中心から前後 −0.014 m、高さ 0.59 m。予測の回収車の手先はリンクが伸び切る制限を省いた近似で、実機側の刃先式と深いストロークで差が出る。
* **走行試験の仮定**。車輪周速が指令へ近づく変化率を加速側 2 m/s²、減速側 3 m/s² に制限。周速と車速の絶対値がともに 0.02 m/s 未満で駆動力が抵抗以下なら停止とみなす。推定側の直進レールは連続走行を 100 m 先の仮目標で表現し、実機の軌道端は先読みしない。転倒・落下試験の標的は機体基準で前 1.6 m、左 0.35 m の視野内に置く。物体の検出漏れや取り違えはこの試験台に含めない。
* **VR プリセットと試験**。低画質を基に解像度 80 %、描画頻度の上限なし、影・星・粒子を無効にして統計を表示する。描画用の数値は可読性と負荷を考えた仮定。実機の代替検査は `node build.mjs --qa` 後の `python tests/pcvr.py`。Edge で 1280 × 720 の左右像を実際に読み戻し、両方に階調があり、左右で画素が異なることを検査する。1/72 秒刻みの呼び出しで最初の 36 回を除く 216 回の CPU 側の処理・描画投入時間を記録する。GPU が描画を終えた時刻、実際のディスプレイの更新、頭を動かしてから発光するまでの時間を測った値ではない。

### どこまで検証できるか

種 554 からの平地走行 24 件で、位置誤差の平均 / 95 % 値は最終観測 33.43 / 34.85 cm、等速 6.26 / 6.70 cm、物理双子 1.13 / 2.97 cm、逐次推定 0.29 / 0.48 cm。これらは試験の事前観測と指令列に対する値である。接触の時刻が両方で得られた標本だけを集めると、接触を見逃す予測器の精度を過大に見せるため、表の不一致数を併せて読む。時刻の近い機体接触と落下物の着地は別の事象として扱う。実走の画素差は再投影時に画角外まで外れれば画面幅より大きくなり得る。

**実際の月で予測が当たることを示す試験ではない。** 正解側も土圧・車輪・剛体などを簡略化した数値モデルで、予測器と共有する式や既知の機体寸法がある。土の局所的な不均一、粒の崩落や流れ、車輪の横滑り、粉塵や強い明暗差、センサーの故障・ドリフト、時刻同期誤差、回線の揺らぎや映像の破損は実際と異なり得る。接触の仮説幅は保証範囲ではない。火星の成績には短い走路、既知目標、理想的な現地積算、映像の間引きと長時間予測の簡略化が影響する。現地で止まる D を他の作業でも最適と結論づけることはできない。

**先行研究との関係は依頼文と記憶による未確認の概要。外部照会は行っていない。**

* Bejczy らの phantom robot と同じく、届いた像の上に予測した機体を置く。ここでは距離画像からの視点再構成、全景表示、複数仮説も比較する。
* Mitra と Niemeyer のモデルを介した遠隔操作と同じく、手元のモデルを受信情報で更新する。この実験では視覚と数値を返し、双方向の力覚やその安定性を検証していない。
* ETS-VII の往復約 6〜7 秒での遠隔操作と、指令の結果をすぐ確認できない点を共有する。こちらは月面重力下での地盤と工具の接触を扱い、軌道上の機体や通信系を再現しない。
* VIPER の計画で説明された約 4.5 m ごとの停止を D の目安にした。運用遅延 6〜10 秒は処理時間を含む比較用の参考値。D は次の距離を人が指定し、現地で進行量を積算する。実際の走路選択・運用組織・通信網はモデル化していない。

## 依頼19　機体・建物と地表の近接描画（保存版18を継続）

### 世界と表示の境界

§17の画質設定を引き継ぎ、以下の範囲で当時の外装、投影、圧痕、夜間の表示を更新する。機体・キットを構成する部品の見える面を細分した。部品単体の発注・積載・製造・給電・摩耗・運動は加えず、従来の組立品の内数とする。移動、接触、姿勢、仕事の進捗、電力・熱、事故、指令、保存は従来のまま。表示を理由に運転を変更しない。断面寸法など、ことわりのない新規数値はすべて**描画上の仮定**。既存装備の外形・取付点と整合するように割り付けた設計案で、実機部品の採寸値ではない。

* 低・VRは従来の軽いメッシュと投影を使う。中・高・最高は詳細メッシュと、順に128・256・512画素角の法線・粗さ用の繰返しテクスチャを使う。手動設定時は「近景の細部」0〜3 に対応。テクスチャ設定 0〜2 は従来どおり投影画像の最小ミップ段 2・1・0 に対応する。両形状の間接光遮蔽を焼き分け、頂点列の入替え後も同じ関節と制御状態を使う。
* 詳細形状の10角以上の円筒帯と全周旋削面では、同一帯の隣り合う二面の単位法線を加え、長さ1に正規化する。帯の境界、端板、板金の曲げには跨がない。可動部分では姿勢更新後も同じ組で計算する。旧画像のカメラと遮蔽深度は維持し、展開前の部品座標で参照する。旧塗装、大きな布面、識別帯だけに従来の重みの76%まで投影する。新しい配線・金網・断熱材・セル・焼結断面には重ねない。
* 荷台の砂は旧18角の山の断面 (高さ, 半径) = (0,268), (76,260), (115,218), (159,154), (201,68), (216,0) mm を利用する。各区間を5分割し72方位、半径は元の0.984倍（cos 10°未満）とする。以下 x,y,z,r は m。うねり B=0.5+0.25 sin(31x+23y)+0.25 cos(47y−11x)、粒 G=0.5+0.5 sin(193x+97y+5 cos(87y))。下げ幅は min(z, max(0,r−0.0136), 0.011B+0.006G)。接地端と頂部の蓋を残す。砂山だけは同じ座標に集まる全三角形の単位法線の和を正規化して稜線をならす。吹き上げる砂の粒子は既存の軌道に、表示幅45 mm・不透明度上限0.75の減衰する円形の像を重ねる。この幅は個々の砂粒の径を表さない。

### 材料の反射

基準は同梱の Three.js の MeshPhysicalMaterial と lights_physical_fragment（GGX、媒質側の屈折率1.5）。外観の数値はすべて**仮定**であり分光測定値ではない。従来の色チャンネル c を C=(c/255)^2.17 として、下地の垂直入射鏡面反射率 F₀ = 0.04(1−m)+mC を RGB 順で示す。m は下地と被膜の実効金属度。透明層の寄与、傷、砂、旧写真の色補正を加える前の基準値。熱計算の吸収率・放射率とは別に扱う。

|材質と色コード|F₀ 線形 RGB|粗さ|m|異方性|クリアコート量|薄膜の重み|
|---|---|---:|---:|---:|---:|---:|
|陽極酸化アルミ bdc4c8|.435 / .470 / .491|.34|.82|.44|.12|0|
|チタン 989491|.325 / .307 / .294|.43|1|.44|0|0|
|ステンレス c3c5c1|.559 / .571 / .546|.255|1|.44|0|0|
|蒸着カプトン e8aa42|.644 / .332 / .050|.29|.78|0|.32|.12|
|銀色の蒸着膜 d9d7cf|.665 / .652 / .600|.31|.94|0|.08|0|
|白色塗膜 f2f0e6|.040 / .040 / .040|.53|0|0|.15|0|
|線の被覆 292622、絞り 07090a|.040 / .040 / .040|.64、.83|0|0|0|0|
|被覆セル 223b60|.035 / .040 / .054|.18|.18|0|.72|.14|
|光学窓 204968、対物部 112333、開口 050911|.040 / .040 / .040|.09、.074、.068|0|0|.85|.23|
|焼結面 b4a79a、d0c1aa、958676、766960、f3913c|.040 / .040 / .040|.55〜1|0|0|0|0|

* 塗装済み・酸化済みの旧部品は src/assemblies.mjs の SURF の色と粗さを維持し、legacy で研磨、布、塗膜等の種類を指定する。研磨方向は部品座標の接線から90°。上塗りの粗さはセル・ガラスで0.105、その他は0.29。薄膜の実効屈折率は1.48、厚みは 315 + 52b + 26g nm と仮定。b は§17の細部マップの青チャンネルを符号付きにした値、g は下記2方向の粒ノイズの和から1を引いた値。焦点面への透過と屈折像は省き、対物部の黒い絞りと吸収色を持つ曲面に地面と空を反射する。
* §17の32 cmパッチに周期的な凹凸を重ねる。乱数 q は 32 bit の線形合同法（乗数1664525、加数1013904223）を 2³² で割ったもの。1辺を9、23、43区画に分け、各区画の両座標 0.1+0.8q に核を置く。種は順に219、101、314、粒の種は137。周囲3×3の核の近い順の距離を a,b とし、折り目を clamp(1−5(b−a),0,1)² と置く。9区画分と23区画分の0.42倍を加えた高さの左右・上下差分に 0.61×画素数を掛け128を足し、8ビットの赤・緑にする。青は乱数上位8ビット、αは43区画の気孔。半径 r=0.075+0.31q³ として clamp(1−(a/r)²,0,1)² を記録する。距離と半径の単位は各区画。
* 2方向目は平面上で (2.76u+1.81v,−1.81u+2.76v)。折り目の勾配は両方の赤・緑を0.5中心として2倍と1.26倍で加算。法線摂動は既存勾配の0.25倍と、新しいしわを膜で0.34倍、布で0.048倍。粒の係数は研磨面0.033、塗装0.035、布0.023。粗さの変動は 0.10b、0.16g、膜の勾配長の0.075倍を用い、最終値を0.06〜1に制限する。金属度の変動は既存マップのαを符号付きにして0.06倍。粒の色変動は0.12g、膜の折れの暗化は勾配長の0.115倍。布の既存勾配の寄与は42%。細部は画素がパッチの0.015〜0.085を覆う間で滑らかに落とし、被覆率に応じて減衰する。
* 砂は既存の光学厚さと coverage を使い、完全被覆時は線形色 (0.14,0.134,0.126)、粗さ1、金属度0。結合機は既存の機体ごとの coating を使う。部品の used が正のときだけ wear の平方根を0〜1に制限して255倍し四捨五入する。回収車の車輪と切刃、結合機の台車と関節、篩の網に対応するメッシュに擦れ、炉の内張りの消耗を炉床・炉枠の熱変色に割り当てる。部品交換・清掃の結果をそのまま反映する。部位ごとの温度履歴や磨耗溝は追加しない。
* 擦れは (0.12u,2.2v) の粒に 0.17g+0.11b を足し、0.53〜0.79で smoothstep を掛けた濃さに使用度、細部係数、未被覆率を掛ける。最大で地金色 (0.51,0.49,0.46) に52%寄せ、粗さを0.17下げて金属度を0.13上げる。変色は内張りの使用度×未被覆率×(0.83+0.17×符号付きα)。色に最大 (0.84,0.57,0.42) を掛け、粗さを0.11、研磨面の薄膜重みを0.09まで加算する。

### 焼結面

焼結材は既存の造形方向 Z と部材のローカル座標を使う。寸法・熱履歴の実測がないため、次の係数はすべて**仮定**。個々の粒の形と焼きむらは製造時の不均一を表し、ひび、強度、再焼結、故障を追加しない。金物は除外する。

* 法線の Z 成分の絶対値が0.707より大きい面は XY、他は最も正面に近い縦平面に投影。法線各成分の絶対値と位置の内積に (0.42,−0.38) を掛けて加える。m単位の座標で周波数0.083、0.107（後者は0.19ずらす）の粒を中心化した W で揺らす。気孔の参照位置は 3.1(x,y)+0.012W と (7x+5y,−5x+7y)+0.02W。気孔深さ係数 P は1枚目のαと2枚目のαの0.72倍の和を1で制限。粒 G は青の1枚目と2枚目の0.55倍の和から0.775を引く。
* 焼きむらは倍率0.032と0.17の青 T,M から B=0.58T+0.42M。層間は ((1+sin(880z+0.68M+0.8T))/2)^6。周期は約7.14 mmであり、印刷機の実際の送りには使わない。水平に近い面では 1−|法線Z| を掛け、画素の投影幅2〜12 mmで減衰した縞を L とする。
* 地色には B に応じて (0.34,0.38,0.43)〜(0.81,0.85,0.90) と 1+0.41G−0.68P−0.17L+0.20(M−0.5) を掛ける。粗さは 0.95−0.24B+0.16P+0.11G。見掛け高さは 0.29G−1.12P−0.45L mm。画面微分で接平面の傾きに直し、勾配長を最大1/1.35とする。特異点回避の分母下限は10⁻¹²。これらの効果は砂で隠れた割合だけ減らす。

### 回収車と結合ロボットの近接模型

下表は `src/mobility.mjs` と `src/tread-profile.mjs` の描画上の**仮定**。寸法は既存模型と `ROVER`、`RAIL`、`FOOT` から受け継いだ外形・取付中心に対する割付で、実物の設計図や材料強度の測定値ではない。折返しやしわも外形の内側に向けた。台数、質量、動力、発熱、摺動抵抗、接触、回転角、搭載位置と運転指令は引き続き世界層が決める。

|対象|部品と用途|
|---|---|
|回収車の車輪|ハブの軸受と蓋、6本の留めボルトが駆動軸からのトルクを受ける。両側各9枚の湾曲したチタンばね板（幅10 mm、厚さ4 mm）でハブと折返しリムを結ぶ。逆巻き各36本のステンレス帯を半径146±0.7 mmで交差させた金網が土を支える。外周に山形のグローサー18本を掛けてせん断力を伝える。帯は幅約3 mmの両面表示で、編み目のつぶれやばね板のたわみは解かない。|
|懸架と車体|既存ロッカーと後二輪の揺動梁の支点を、軸受・押さえ・締結ボルトと、幅42 mmのウェブと両縁のフランジからなるリンクで結ぶ。駆動用と信号用の2本の線を各2点で止める。車体の金色断熱材を上下の重ね継ぎと縦の押さえ帯で留める。天板14枚・背面19枚の固定ルーバー（傾き0.64 rad）が放熱面を覆う。荷台には厚さ10 mmの側板、縁の摩耗帯、片側3本の縦リブと締結具を設ける。|
|光学・通信|前照灯の座と押さえ環が灯体に、前面の窓枠が左右の光学窓にかかる。消灯時は反射鏡と発光素子の基板が見える。マスト上の双眼部と甲板からの配線は従来位置。レンズ半径12〜20 mmに黒い絞りを置き、不透明な二つの凸面で周囲と開口のガラス反射を近似した。皿の裏面リブ6本が中央の支持台に荷重を渡す。給電ホーンを3本の支柱で焦点側に保持し、同軸線をうち1本とマストに沿わせる。姿勢制御・放射パターンは追加していない。|
|肩・肘・手首|減速機の段付き外筒、反力を受ける前後蓋と固定ボルト、軸端、接合部の帯を既存の関節軸に置く。リンクに動力線と信号線を沿わせ、両端の取付帯と3点の押さえに通す。結合機の450 mmのオフセット部は2本の弦材と4本の斜材で曲げ荷重を伝える。把持具は上下フランジ、配線、2個の締付部と爪がレール頭を挟む。回収車のバケットは内側に補剛リブ5本、切刃に交換歯9個と留め具を設ける。|
|結合機の台車|鋼製の踏面とフランジ、ボス、軸受蓋で走行・案内し、前後の集電靴と支持腕から給電する。折返し縁のある側板、前後の駆動制御器の点検蓋、金銀断熱材と押さえを備えた電子機器箱、グランドからの給電線、旋回台を締結するボルトを車体内に収める。|
|簡易構造のフレーム|円形の足から隅の座、柱、上下の縁梁、八本の斜材へ荷重を伝える。上下の補剛縁、レール頭の支持部と結合面も焼結断面の一部。構造計算ありの形状別部材は依頼14の支持・接合条件を引き継ぐ。|

初便と補給の機体には地球で組み付け、現地組立車の分は従来の組立材料・キット、部材の分はその焼結量に含めた。既存の回収車電源、レール給電、駆動部と照明回路で運転する。遮熱・放熱部は受動で、熱源は従来の機器損失と日射。配線は外から見える区間のみ。軸内部の取り回し、たわみ、断熱層ごとの熱収支は省いた。

* 成形刃の中心角は、幅方向の座標 z に対して asin(9/160) − 0.0125 − 0.0875 |z|/72 rad（z は mm）。中央が端より円周方向に14 mm先行し、半角0.0125 radの頂と半径145 mmの根元を折り返す。各刃の進出量を旧刃の角の √(160²−9²) mm で切り、半径160 mm、幅144 mmを超えないようにした。走行力は引き続き平均接地の剛体輪モデルによる。
* 多層断熱材の形状は回収車の側面を7×5、前面を16×5、台車の箱側面を7×4、前後を6×4、上面を6×4の小面で張る。凹みの上限は順に9、6、7、6、5 mm。分割数 n,m、格子番号 i,j、区画ごとの位相 p として v=sin(71i+31j+p)、w=sin(121i−7j+2p)。車体の側面は区画番号1〜5に左右で±2を足し、前面は0。台車側面は内外と左右の符号の和、前後は差、上面は左右の符号を p とする。内部点を幅と高さの各1区画につき0.24v、0.29wずらし、厚さ上限の (0.5+0.26v+0.24w) 倍だけ内側へ凹ませる。縁はずらさず最大の凹みで裏板に固定。微細法線は別に重ねる。

### 着陸船・発電設備の外装と支持部

以下は `src/hardware.mjs`、`src/plant-detail.mjs`、`src/reactor-view.mjs` の描画用の**仮定**。断面の折れ点、継ぎ目の幅、管径、板厚、頭部の輪郭、色、固定具の数・配置は既存の外形と取付軸に合わせた割付。数値はこれらのファイルに m で記載し、製造図・強度計算・実測に基づく値とはしていない。低では粗い外装を使う。既存の支持面、接触判定、積載、取付・展開順、給電、発熱・放熱量、飛行中の運動は共通。

|対象|部品・用途と供給元|
|---|---|
|初便の推進部と放熱扉|地球製の胴体に銀色・金色の多層断熱材を巻き、帯金で押さえる。船名の下に幅1.36 mの平滑な白い塗装帯を確保。加圧瓶にも断熱材を巻く。肩部の左右各11区画に固定ルーバーを各5枚、支持縁と締結ボルトを設ける。放熱扉の縁を8 mm折り下げ、分岐管の両端は六角継手でヘッダーへ。扉内側の有効面積は従来の LINER に一致させる。脚の二重スリーブ・押さえ環は着陸荷重を支え、接地皿の上面を8本のリブで補剛する。|
|格納庫・炉・通信|外板の折返し・支柱・斜材は側壁の剛性を保ち、給電と制御の3本の線束を6点で留める。屋根の固定羽根は日射を遮る。炉は外板3分割と補剛帯、側面の加熱回路の引出し線を持つ。任意の受動マストは4段の筒と固定環、外側の給電線、頭部の給電口と保護カバーからなる。格納庫の屋根レール上面1.633 mと元のソケット下端1.675 mの42 mmの隙間を取付座で埋めた。給電点1.75 mと頂部5.75 mは維持。初便サービス機器・炉および既存のマストキットに含む。|
|補給着陸機|地球で組み付けたタンクの鏡板は16角の既存包絡面内に64分割で張り、断熱部を3本の固定帯で拘束。注入口のフランジ、6本のボルト、充填・排気管、整備蓋を付ける。脚基部のタンクも鏡板と保温材に分け、脚柱・ジャッキの入れ子と座面を表現。荷台の薄板・補剛材、固縛座、左右の踏板と横桁・斜材は荷役・走行荷重を伝える。甲板後方の支柱とジブはトラス、荷役線は先端シーブで案内。電線は固定帯を通し、荷箱には縦帯と把持座を設ける。機体の乾燥質量と荷役回路、積荷の梱包質量に含む。来訪機は同じ甲板を使う。|
|太陽電池|追尾翼は1枚につき15列×9段から軸受部分のセルを抜き、巻出式は2列×20段とする。各セルに幅2.8 mmの集電線2本と隣接セルをつなぐ導体を置く。追尾翼は裏の対角材・縁桁・ブーム・軸受に支持し、巻出式は従来の端部ブームと牽引棒で張る。追尾と巻出しは既存の機構が駆動。初便装備、現地組立の既定の印刷物と輸入部品、または地球製のロール式キットの内数。個別セルの発電・配線損失は解かず、従来の総面積と変換効率を使う。|
|遠隔原子炉|地球製8モジュールと専用リールを回収車が搬入。筐体は四隅のジャッキ座、溝形材と補剛リブ、半径0.3 m内の断熱筒3段と各12本の通しボルト、変換器の蓋、熱交換器と対の往復管、表示灯の枠を持つ。左右の2 m角の放熱翼は4枚ずつに分割。蝶番のピンと軸受を交互に配置し、各葉の両面に8組×3枚の白い固定羽根を設ける。羽根先端の面外位置は最大11 mm。軸までの距離を d とし、最大折畳角1.38 radで羽根が隣の葉側に入らないよう、面外位置を d × cot(1.38) 未満に抑える。リールは8本スポークの側板、軸と端子、水平方向の外径が残量に追従する24筋の巻線で示す。筋は被覆の束を表し、実際の巻数を求めていない。|

追尾翼は軸周囲の上下319 mmで裏板・セルに切欠きを入れ、下辺まで支柱溝を通す。単独の翼では軸から横に99 mm、溝は58 mm。船上の2枚折りの翼では横幅を半分にした後に片側204 mm、溝は109 mmとし、外側のブームから駆動座へ補剛材をつなぐ。折り畳む翼の集電線の表面を蝶番の軸面から0.3 mm裏に下げ、左右の翼のセル面同士が折畳中に重ならないようにした。初便の小型翼ではこの寸法に既存の相似縮尺を掛ける。

原子炉の既設の運転表示灯は中心 (0,0.24,1.54) m、半径58 mm。消灯中の詳細模型は受け座、チタンの押さえ、遮光環、開口半径39 mmの曲面窓（光学窓 112333）をその球内に置く。奥行き断面は src/reactor-view.mjs の仮定。点灯の条件と色は従来どおりとし、周囲を照らす光源を追加しない。

いずれの固定羽根も受動部品。廃熱は従来の機器損失と発電設備、外部熱は日射・地面から受ける。ルーバーの開閉制御、余分な冷却、電力供給、別の搬送は加えていない。取付座と可動部の内部、継手より奥の配管・配線、膜の応力、締結部の弾性、各層の温度、微細部同士の接触は解かない。

円筒の断熱材は多角形の辺を2〜4分割する。断面の隣接頂点を A, B、辺番号 i、軸方向の列 j、分割番号 k、分割数 n、部位による開始位置 p とする。凹み率の表は順に 0.20, 0.71, 0.47, 1, 0.12, 0.64, 0.43, 0.91, 0.56, 0.06, 0.38, 0.22, 0.84, 0.33, 0.61, 0.19, 0.53（全て**仮定**）。0から数え、(7i + 3k + 11j + p + ij) を17で割った余りの値を f とする。端の環では t = k/n、凹み h = 0 とし、途中の環では t = (k + 0.42(f−0.5))/n（k = 0 なら t = 0）、h = f × 凹み上限とする。P = (1−t)A + tB、軸から P までの距離を r として、軸方向の位置を保ち、半径のみ max(0, r−h) にする。凹み上限は胴体18 mm、加圧瓶・原子炉9 mm、放熱管8 mm、補給機の中央覆い10 mm、小型タンク5 mm、大型タンク12 mm。小型タンクの両極は30角の鏡板とし、10角の元の輪郭に収める。光源に固定した明暗は焼き込まず、折れと微細法線に応じた反射を使う。

### わだちと踏み跡

以下は§17の地表描画を更新する。光学的な凹凸、表示強度、描画範囲と記録上限はすべて**仮定**。地形の高さ、足元の締固め、接触判定には従来の双一次補間を使う。車輪を回すのは従来の走行モーターであり、描画に由来する押土や電力消費は加えない。

* 小石と小穴の中心は、単位区画に対する従来の半径 r = 0.11 + 0.22h²（h は各区画の乱数）を保ち、縦横とも区画中心から最大 ±(0.5−r) まで散らす。小さな粒ほど位置に幅が出て、縁を切らずに規則性を抑えられる。
* 保存済みの10 cm格子の最大圧力を10 kPaで割り、0〜1に制限して8ビット化する。最寄りの節点からの距離を格子単位で t（−0.5〜0.5）とし、左・中央・右に対する二次Bスプラインの重みを (0.5−t)²/2、0.75−t²、(0.5+t)²/2 とする。縦横の積で9節点を平均した値を P とする。P の勾配は微分する側の重みを毎メートル (10t−5, −20t, 10t+5) に置き換えて求める。P と勾配は節点の境界でも連続。元の点値は完全には再現しない。地色に 1−0.30P を掛け、法線の水平成分に 0.018 ∇P を足す。
* 車輪と同じ18本の山形グローサーを使う。回転角が π/2 + asin(9/160) − 0.0125 + k×2π/18 rad を通過した時点で、前後の確定した機械tick間の角度差に比例して車体の位置と方位を補間する。各軸の前後位置 0, ±0.418 m と左右 ±0.457 m をこの方位で回転して接地点を求める。滑りで回転だけが速ければ間隔は狭くなる。車体が静止したままの空転、補給ランプ上、格納庫床、最寄り節点に圧力がない場所には刻まない。姿勢とモデル形状を変えない平面投影。
* 接地点の前方を x、左方を y（単位 mm）とし、d = abs(x + 14 abs(y)/72) とする。14 mm は半径160 mm × 両端への後退角0.0875 rad。土粒による縁の崩れと擦れを想定し、0〜1に制限する関数 C を用いて、面積率 A = C((72−|y|)/12) C((35−d)/11)、局所の濃さ H = 0.30 + 0.70 C((14−d)/10) とする。直前の値 M を M + A(H−M) に更新し8ビット化。新しい轍が古い轍を上書きする。光学的な深さは 5M mm、地色の細部係数に −0.34M を加算する。勾配は前後1画素の中央差分。圧力 P が0.025〜0.32で現れ、画素の地上幅が9〜31 mm、注視点からの距離が一辺の29〜40%で消えるように smoothstep を使う。§17の近景距離による減衰も適用する。
* 低とVRでは追加の溝を省く。中・高・最高は順に1024、1536、2048画素角、1 m当たり120、160、200画素。中心は注視点が片軸で0.75 mを超えて移動したときに1 m単位で更新する。保存版18に方位と回転履歴を追加しない。Worker の確定した応答または同期処理の結果だけを使う。直近の接地点は最大12,288件、超えると最新6,144件を残す。長い一括処理中は車体側の接地時点を4,096件を超えるごとに直近2,048件に間引く。掘削等で圧力節点が消えた刻印を捨てる。読込直後や記録外の古い区間は保存した最大圧力による踏み跡を描き、車輪の位相は創作しない。地球管制の未受信の走行情報は使わない。

### 消灯時の星明かり

地球照の拡散成分（従来どおり入射の5.5%）は、太陽由来の拡散光と分けて地球照と同じ青色にする。

地球照は従来の地形遮蔽・位相・照度比のまま。天球の拡散光は同梱の Yale Bright Star Catalogue と§16の等級換算に基づく。着陸時の地平より上の星について、各星の赤道座標系単位方向に太陽比の照度を掛けてベクトル和を求め、時刻ごとに天球と一緒に回転する。上向き成分 Z は着陸時で約 6.09×10⁻¹⁰。局所天頂と月の南極の差が0.5°であるため地平を横切る少数の星の入れ替え、星ごとの地形遮蔽は省く。星の描画数で地表照度は変えない。

未分解の拡散光を半球平均24等/平方秒角（**仮定**）とし、水平面の相対照度を max(0,Z) + π B(24) と置く。B は§16の面輝度で、π B(24) ≈ 6.76×10⁻¹⁰。半球光の軸はベクトル和の向き、地面側は黒、天頂側の色は sRGB #d9e6ff（**仮定**）。軸と天頂の角度を θ として光量に 2/(1+cos θ) を掛け、水平面での半球光の係数を補正する。眼の表示に限り、21段の増感限界と8ビット表示で黒く潰れる星明かりの寄与を16倍する（**仮定**）。写真機は等倍とし、いずれも既存の順応・測光を通す。大気光、作業灯の自動点灯、発電・熱収支・通信・操縦への加算はない。

## 依頼20　生産の見通しと電力の記録

「生産」では受け取った状態を読み、`power.mjs` の `rates` から求めた瞬時の有効電力を使う。定格、歩留まり、掘削速度、各作業のエネルギー、回路の配分と放熱制限は上記の世界モデルと共通。地球からの観測に限る場合は最新の基地報告からの推定であり、未受信の地形や作業結果は参照しない。通信待ちの指示は受理されるまで生産量に加えない。機体の位置報告が途絶えた場合は前回の報告であることを示し、その機体の現在の掘削速度を合算から外す。

- 定格に対する瞬時稼働率は有効出力を定格で割り、0〜100 %に制限して表示する。車両と結合機は作業中の有効な駆動率、計算ラックは販売可能な処理、発電は現在出力、分光カメラは観測に必要な全量給電の有無に対応する。受動蓄熱や保管のように定格を設定していない欄は「—」とする。
- 有効電力 P kW、単位作業 E J のとき、同じ状態が続くとした毎時の処理量は 3,600,000 P / E。ふるいでは歩留まり、酸素では原料ごとの収率を掛ける。掘削は掘削中のサイクル平均速度を毎時換算する。移動・搬入時間や保守停止を含む長期平均は推定しない。個別の機械の欄には同じラインの生産速度を表示し、組立計には同期したベルト・巻線機・組立機の組ごとに1回だけ算入する。焼結材は建設用の焼結と回収車組立の双方が消費する。蓄電池は合算された系統の蓄電量・容量・正味充放電速度を示す。
- 電力履歴は端末の当該セッション内の観測試料。保存版18には加えない。描画・進行確定時に発電、実消費（需要 × 給電率）、蓄電を同一の月面時刻で採取する。表示用の**仮定**として1秒未満で続く試料は最新値にまとめ、直近240点までを保持する。前回の報告と同時刻なら点数を増やさない。横軸は先頭から末尾までの経過秒数に比例する。縦軸は電力と蓄電で別々に0から記録中の最大値まで。線分は離れた観測時点をつなぐ目安で、早送りや通信断の間の変動・瞬間最大値は再現しない。

## 依頼20　操作、配車と通知

以下の数値と割り当ては表示と操作のための**仮定**。世界の物性、作業時間、資金、発注、通信の規則は変えない。設定値は端末内の UI 設定に置き、世界の保存版は 18 のまま。

- 視点移動は実時間 1 s につき視距離の 0.55 倍。画面の右・上入力 (x,y) を単位ベクトルに直してカメラ方位角で回転し、視距離 × 0.55 × 表示秒数を掛けた平面変位を加える。無入力では 0。早送り倍率を掛けない。運転では従来の 01 の入力、遠隔操作では依頼18の入力を使用する。
- 検索・通知・位置ボタンによる注視は俯角 0.55 rad、視距離 6 m（着陸機は 13 m）。船体上の注視点は `hardware.mjs` の炉床 (−2.7, 0, 1.338)、`view.mjs` の投入口 (−2.7, −1.84, 1.08)、`remote-view.mjs` の機器の取付位置を使う。縦長で横幅 700 CSS px 以下の現地画面では、建設時と物体選択時に投影中心を高さの 18% 上に移す。
- 文字は基準の 100%、115%、130% を選択できる。狭い画面の常設ボタンは幅に合わせて調整する。地表のホットバーは数字 1〜6 の 6 枠。初期値は中空フレーム、搬送ベルト、巻線機、組立機、薄膜、蓄熱ブロック。機器と部材は既存の接合面と取付位置に吸着する。回転は水平面の +X → +Y → −X → −Y、鉛直方向は +Z と −Z の切替。連続配置は選んだ種類・面・高さを保ち、接合後に新しいセルを接合元とする。作業は毎回個別に指示する。
- 機体ごとの配車は送信前の下書きを手で並べる。先頭にも自動送信はない。送信するまで機体・資材・経路を予約しない。送信後は従来の指示、現地の仕事、電力と通信の制約に従う。表示や検索で作業を始めたり、電力の優先順位を変更したりしない。
- 知らせは既存の事故・保守・通信記録と契約の検収時刻に、今回の起動中の工程通知を直近 240 件まで重ねる。早送りを戻さない設定でも受け取った出来事を残す。地球からは受信済みの報告に含まれる範囲で表示し、同じ報告内の工程は報告時点にまとめる。対象が移動した場合は現在分かる位置へ、対象が失われている場合は基地や対応する記録へ案内する。位置の選択で再現時刻に巻き戻さない。工程通知、未送信の配車、電力の試料は世界・自動保存・通信パケットに書き込まない。

## 依頼20　物体の選択と建設予告

選択と注視、建設予告は表示だけに作用する。建設を指示する前に表示する半透明の部材は資材を消費せず、荷重、接触、経路、日照、電力、熱収支には算入しない。選択情報は描画側に持ち、保存形式に加えない。以下の記号寸法、選択幅、余白、透明度は既存の模型と平面図を基にした表示用の**仮定**。寸法の単位は m。

- 現地の 3D では、地表より手前で視線に当たる機体、設備、ケーブル、部材、採掘点の杭などから最も近いものを選ぶ。非表示の親や材質、焼結面より先の未造形部分は除く。中空部の奥に物が見えていればそれを優先し、空なら建設と共通のセル選択箱を使う。舗装は敷設済みタイルの範囲、採掘点は従来の中心から半径 0.95。高さの指定がない注視点は地表から 0.75 上とする。
- 建設予告は甲板座標で置く。下表は `src/selection.mjs` の `envelope` に渡すセル上面 (x, y, z) を基準とした箱。地球からの外観では箱の底を中心高さから表示高の半分下に置く。現地の 3D は元のセル用の箱を流用するので枠の幅と奥行きにそれぞれ 0.975 を掛け、設置後と共通の模型を重ねる。集光鏡と追尾翼は既存の向きの計算に従い、薄膜は展開後の長さを示す。模型、箱、輪郭の不透明度は順に 0.59、0.035、0.45。受信外観の予告箱は 0.27。

|対象|幅 × 奥行き × 高さ|中心の座標|
|---|---|---|
|高さ h の構造部材|0.976 × 0.976 × h|(x, y, z − h/2)|
|薄膜太陽電池|0.86 × 3.08 × 0.07|(x, y + 巻出し位置 + 1.5, z + 0.20)。`solar.mjs` の巻出し位置は初期セルで 1.34、ほかは 0.54。長さ 3 の中点を採る|
|蓄熱ブロック|0.74 × 0.92 × 0.30|(x, y, z + 0.15)|
|太陽炉の集光鏡|2.05 × 2.05 × 0.05|(x, y, z + 1.94)|
|その他のセル上設備|0.976 × 0.976 × 0.75|(x, y, z + 0.389)。追尾翼の支柱を含む設備の取付部を示す|

### 地球からの外観と 2D 地図

地球からの観測に限るときは既着の基地報告と機体からの観測を使う。未受信の地形は参照せず、整地や注視には計画面 z = 0 を使う。受信外観の格子は 80 m 四方で 1 m 刻み、整地と舗装の表示厚は 0.03。採掘点は既存の測量環の内側も含めて半径 0.33、セルの選択箱は平面 0.975 角。整地時は現地の俯角 1.31 rad、余白 0.8、最小視距離 4.6 を流用する。遠隔操縦中と VR 中は外観の選択を無効にする。

- 結合機は既存の `sim.mjs` の走行位置を使い、駐機時は (−1.23 − 保守の退避量, ±0.79, 1.19)。A が負、B が正。受信外観の箱は 0.69 × 0.93 × 0.30。追加の回収車、着陸機、原子炉の記号は 1 m 角で高さは順に 1.125、1.5、1.6。落下部材は報告高さ h があれば下端 z − h、なければ下端 z、高さ 0.75 とする。
- 船側の機器は `view.mjs` の取付位置に合わせる。計算ラック、抽出器、タンク、メタン、輸送品の x は順に −3.87、−4.66、−5.45、−6.19、−6.66。共通で y = −1.43、中心 z = 1.295、受信記号は 0.58 × 0.38 × 0.46（輸送品の幅のみ 0.18）。マストは 0.10 × 0.10 × 4、分光カメラは 0.20 × 0.20 × 0.522、配線リールは 0.38 × 0.47 × 0.46。太陽電池は 1.7 × 0.83 × 0.16 で小型の幅は 1。
- 着陸場の配線は報告された経路に沿って高さ 0.037、半径 0.033 で描く。高圧送電線は報告に経路が含まれない。接続済みなら `reactor-view.mjs` の炉側リールの位置（炉から東 0.36、北 0.67）に下端 0.21、寸法 0.317 × 0.40 × 0.40 の記号を置く。
- 2D 地図では地図の向きと車体の向きに合わせて記号の中心からの変位を逆回転し、矩形内かを調べる。回収車 1.15 × 1.02、基地 8 × 3、焼結炉 1.25 × 1.65、ふるい 0.80 × 0.63、レール 1.648 × 2.476、セル 0.92 角、落下部材 0.80 角。補給着陸機には既存の機種別縮尺を掛け、半径 1.55 の船体と 0.80 × 2.30 のランプを含める。原子炉の半径は 0.55、放熱翼は左右 1.38 に 2 × 0.25。リールや観測機器の記号は半径 0.19。画面上の結合機の半径は 9 CSS px、配線の選択幅は 8 CSS px、未観測域の斜線は横方向に 14 CSS px 間隔。

## 依頼21　掘削中の回収車近景の処理時間

依頼19の旧記録は高画質でフレーム間隔の95パーセンタイルが36.4 → 55.5 ms。今回、同じ `tests/hardware-performance.py` を変更前後で実行した。Edge 159.0.4402.55、RTX 5060 Ti、1280 × 720、高画質、Worker 有効。依頼19の回収車の保存状態から採取を指示して390 tick 進め、視距離2.83 mで1倍速とし、最初の15描画を除く60点のうち小さい方から57点目を p95 とした。[変更前](logs/perf21/control-high.json)・[変更後](logs/perf21/adjusted-high.json) は各8場面の記録。

同じ8場面を保存版19で作り直し、金属設備まで統合した最終版でも再測定した。[集計](logs/perf21/release-high.md) と [60描画の個票](logs/perf21/release-high.json) に記録した。カメラと掘削指示は3回とも同じ。

| 回収車近景 | 今回の変更前 | 描画修正後 | 最終版 |
|---|---:|---:|---:|
| フレーム間隔中央値 | 16.70 ms | 16.70 ms | 16.65 ms |
| フレーム間隔 p95 | 41.3 ms | 16.8 ms | 16.8 ms |
| 描画呼出しの所要時間 p95（主スレッド） | 41.1 ms | 9.6 ms | 10.8 ms |
| Worker の物理計算時間 p95 | 0.9 ms | 0.9 ms | 1.2 ms |
| 同じ視点で静止したときの GPU 時間中央値 | 2.930 ms | 1.607 ms | 1.807 ms |
| 描画回数・三角形数の中央値 | 278 回・2,607,059 | 278 回・2,607,059 | 278 回・2,607,059 |

GPU 時間は別に測った描画上限なしの静止場面。フレーム間隔と直接差し引けない。計測時の負荷や掘削の終了時刻により変更前の値にはばらつきがあり、基地と回収車の2場面だけでの再測定では [50.5 ms](logs/perf21/before-high.json) → [16.8 ms](logs/perf21/after-high.json) だった。

Edge の CPU プロファイルでは地形の高さ補間に処理が集中した。注視点が永久影の中心から48 m以内に入り、近場の掘削でも地形の更新ごとに永久影の高さテクスチャ201 × 201点を再計算していた。0.5 m間隔の標本はすべて物理格子の0.1 m節点と一致する。そこで、読込時と衝突孔の追加時は全面を作り、通常は掘削・盛土の記録と重なる標本と記録から消えた標本だけを更新する。Worker が地形の複製を返しても保つ接地圧マップを同じ世界の識別に使う。全点を再計算した場合と半精度の値が一致することを検査する。

詳細模型では、バケットへの付着だけが変わっても車輪6本の計70,920頂点に付着量を書き直し、30 Hz の1姿勢を2回描く間にもアーム20,376頂点と法線を繰り返し生成していた。車輪は前後の付着量合計、バケットは自身の付着量、アーム形状は手首の局所座標と角度を比較して更新する。画質変更で形状を交換したら再生成する。世界の計算、表示の解像度、形状の細かさは変更しない。

## 依頼21　溶融レゴリス電解から切削仕上げまで

### 根拠と精度

背景は **記憶の範囲、未確認**。Heiken ら編 *Lunar Sourcebook* の酸化物組成、D. Sadoway らの溶融酸化物電解と不活性陽極の研究、NASA Kennedy の溶融レゴリス電解の試験、NASA Langley の K. Taminger、R. Hafley らによる電子ビーム自由形状造形（EBF³）を参考に工程を選んだ。外部の資料は照合していない。原子量の整数近似と既存の物理定数を除き、以下はすべて **仮定**。括弧内の幅は見積もりを見直す際の目安で、観測の信頼区間ではない。計算には固定した代表値を使う。月面での連続運転実績、合金の規格適合、耐圧性能を保証しない。

### 受入・移載・置き場

回収車が地球製の電解炉、押出機、電子ビーム造形機、小型切削機を荷下ろしして取り付ける。全工程で電解炉に付属する移載アーム1本を使う。基地の基本回路が有効な時に指示を渡し、専用回路の通電開始後は炉の制御器が指示済みの1工程を担当する。後続の指示はプレイヤーが出す。加工中の電力は移載・駆動・制御込み。回路の時間割、優先度、蓄電残量が実電力を決める。金属回路を切ると停止し、炉と造形台は引き続き冷える。炉だけの保温、一時停止、再開、電極交換、排滓は個別の指示。専用アームの内部の運動は、各工程の所要エネルギーに含めた。

受入時にドックから材料を引き当てる。炉の荷重はるつぼに残る鉄合金、排出前のスラグ、作業中の材料・型の合計。供給スクリューで処理した砂と再溶解した切りくずは、処理した分だけ仕掛品から引く。鋳造中の合金・砂型は取り出すまで仕掛品に含める。位置は炉の中心で近似し、予約、完了とおおむね1 kgの変化ごとに支持状態を更新する。完成品、アルミ・チタン、切りくず、使用済み鋳型・電極、排出したスラグはドックの地上置き場。各在庫を別に記録する。炉の滞留スラグは100 kgが上限で、次の1回分が収まらなければ投入できない。排出は0.5 kWで10 s/kgの送りねじを仮定。地上の山の高さ・占有面積、るつぼの充填上限、容器の個別の形状変化は未計算。

### 原料、収率と陽極

従来の4 kW酸素抽出装置は引き続き残渣と氷を処理する。新しい炉は残渣を1回60 kg使う。従来装置と同じ、ふるいを通した乾いた原土のうち焼結に回らなかった50%が供給源。先に投入済みの質量は両装置で共有しない。同時運転時は既存のタンク入口弁を通る量を先に取り、電解炉の陽極からの酸素は残りの空間に入る分を貯める。タンクなし・満槽時の余剰分は放出量に計上する。発生量、貯蔵量、蒸発量、放出量は別の値になる。

採掘深度をまたぐときの層厚比と、回収車、原土ホッパー、残渣の各段階の質量比で既存の Fe 品位とイルメナイト品位を混合する。後者の半分を元素 Ti の重量百分率 t とする。予約後の搬入はそのバッチの品位に影響しない。入力を m kg、Fe 品位を f 重量% とすると、

| 回収物 | 質量 kg と仮定の幅 |
|---|---|
| Fe | m × f/100 × 0.85。Fe の回収率 65〜95% |
| Si | m × 0.01。原土の 0.5〜2% が還元され合金に入ると仮定。Fe と Si の合計が「鉄・ケイ素合金」の在庫。鉄1 kgの契約には Fe だけを数える |
| Al | 高電圧のみ m × (0.08 − 0.005(t − 5)) × 0.8。Ti に富む玄武岩ほど少ないと仮定し、Al 品位 7〜8.75%、回収率 40〜90% |
| Ti | 高電圧のみ m × t/100 × 0.45。回収率 10〜60% |
| O₂ | 還元した FeO、SiO₂、Al₂O₃、TiO₂ から順に、各回収元素質量に 16/56、32/28、48/54、32/48 を掛けた和 |
| スラグ | m から上記の回収元素と酸素をすべて引いた残り。未還元の酸化物を含む |

通常条件で f = 14%、t = 5% なら60 kgから Fe 7.14 kg、Si 0.60 kg、O₂ 約2.726 kg、スラグ約49.534 kg。高電圧では Al 3.84 kg、Ti 1.35 kg が加わる。金属の分別回収は陰極を替える一連の操作として平均化した。電極電位、分離純度、蒸発・再酸化、溶湯中での相分離は解いていない。初期電極は炉に同梱する。陽極の寿命は処理量換算で通常7.2 t（3〜12 t）、高電圧3.6 t（1〜6 t）。バッチ進捗に比例して通常 1/120、高電圧 1/60 を減らす。残寿命が1回分に満たなければ、新たな投入には地球製の交換電極8 kgが要る。消耗を使用可能率として扱い、使用済みの全質量を保管する。隔離したカートリッジを専用アームが0.5 kW、600 sで交換する仮定。温度疲労による追加の寿命低下、他機器の個別寿命は未設定。

### 熱・電力の計算

放射の相手を300 K一定の等価環境と仮定する。実効面積 A は放射率込みで、放射電力は max(0, σ A (T⁴ − 300⁴)) W。輻射環境の方位差と砂の付着は、金属専用の放熱器では省略した。基地の扉を共用する旧酸素抽出装置とは排熱経路が別。炉の外装、専用放熱板、造形台の3経路で宇宙へ捨てる。

* 炉の目標は1,873 K（約1,600 ℃）。炉体は24 kJ/K（12〜48 kJ/K）。貯留合金とまだ注いでいない溶湯を 0.9 kJ/(kg K) で加える。潜熱を含めた等価値で、冷え切ると1 kgあたり1.416 MJを失う。断熱材を介した実効放射面積0.0012 m²なら目標温度で約0.837 kWを失う。電力上限は8 kW（6〜12 kW）。炉の温度変化は（炉体に入れた電力 − 外装放射）× 秒数 ÷ 熱容量。熱サイクルは温度変化の絶対値の積算を 2 × 1,573 K で割る。中断後は溶湯も含めて再加熱してから、同じ残作業を続ける。保温は温度を保つための電力を使い、供給不足なら下がる。
* 通常条件は原料1 kgにつき加熱・融解1.8 MJ、電解2.7 MJ、液化・電源損失等0.9 MJ、合計5.4 MJ（1.5 kWh、幅1〜3 kWh）。高電圧では順に1.8、5.4、1.8 MJ、合計9 MJ（2.5 kWh、幅2〜5 kWh）。初期昇温と保温は別払い。電解分を化学エネルギーに、加熱の一部を合金の保持熱に振り分ける。その他は給電と同時に放熱系に入ると近似した。
* 専用放熱板は2 m²、放射率0.9、上限450 Kとして最大約3.359 kW。投入1 Jのうち、放熱板に回る比率は 1 − 電解分率 − 炉内合金の保有熱増分率 − 造形台への入熱分率。放熱上限をこの比率で割った電力まで処理が進む。鋳造時は合金の保有熱増分が負で、注がれた鉄の熱を抜くために処理が遅くなる。例えば6.5 kgの鋳造では 6.5 × (0.35 + 1.4157) = 11.47705 MJを放熱し、定格でも約3,417 sを要する。
* 電子ビームは気体分子による散乱の少ない月面真空を利用する。地球製の電子銃、送線ローラー、シールドと専用台で使用する。定格3 kW（2〜6 kW）、投入ワイヤ1 kgにつき5.4 MJ（3〜10 MJ）、毎時2 kg（1〜4 kg）。半分を造形物と台に、半分を放熱板へ。台と造形物をまとめて6 kJ/K、実効放射面積0.024 m²、層間温度上限900 Kとする。対流・強制冷却はなく、上限時に逃がせる約882 Wを超えて積層できない。従って上限時の銃の電力は約1.764 kW、積層は約1.176 kg/hまで低下する。温度は（入熱 − 放射）× 秒数 ÷ 熱容量で更新する。造形物内部の温度分布、残留応力、帯電は未計算。
* 1区間の放射は開始時温度で評価する。目標温度・工程完了直前は最後の1 tickを分け、残りの仕事だけ通電する。投入電気量 = 加熱量（保温と台の入熱を含む）+ 電解量 + 損失。電気量から電解量と炉・合金・台の蓄熱増分を引いた熱は、外装、放熱板、造形台の各放射積算に一致する。単位は J。停止中の放射も含める。表示する定格時間は、昇温中の熱損失を高温時の値で一定、造形速度を低温時の値で一定とした概算。
* 最後の1 tickで必要な実電力を D、上位回路への給電後の残りを A、同順位の他の需要を B とする。A ≥ B + D なら D を要求。比例配分時は要求 x が A x / (B + x) = D を満たすよう、x = D B / (A − D) とし、通常の回路定格で頭打ちにする。A ≤ D で足りないときは定格を要求する。これで他の回路と同じ給電率を保ち、強い負荷制限中にも最後の短い昇温で保温分を繰り返し下回る数値上の停滞を防ぐ。定格要求でも実電力が放射損失に足りなければ冷却が進む。

### 冶金と製品

真空では脱ガスしやすい一方、月の低重力では浮力対流と気泡の上昇が弱い。ばね加圧で砂型を充填し、押湯で引け巣を抑えると仮定する。凝固欠陥を含む鋳造の正味歩留まりは6/6.5（80〜98%）。未検査の Fe–Si を延性のある棒や線にできるかは不確実で、脆性相・割れ・合金調整の詳細な冶金は扱わない。

| 工程 | 材料収支・動力の仮定 |
|---|---|
| 砂型・碍子 | 月産焼結材だけを使う。炉付属の2 kW（1〜3 kW）の小型焼結器。既存の1.5 MJ/kg、加熱分66%。砂型1個は2 kg、使用後は地上に保管 |
| 鋳塊 | 鉄合金6.5 kgと砂型1個から鋳塊6 kgと湯口0.5 kg。2 kW（1〜3 kW）、移載と加圧・加熱に0.35 MJ/kg、加熱分50% |
| 棒・線・板 | 地球製押出機に鋳塊6 kg、熱間成形で同質量を得る。3 kW（2〜5 kW）、1 MJ/kg、加熱分60%。ダイス内の残留を省略 |
| 電線 | 裸線往復各100 m、断面5 mm²、密度2,700 kg/m³でアルミ2.7 kg。同じ押出機と焼結材1 kgの碍子で1束3.7 kg |
| 電子ビーム造形 | 有効範囲0.60 × 0.60 × 0.40 m。切削仕上げを含む歩留まり80%（65〜95%）。地球製の加工機で削る前は完成品の1.25倍の質量。複数個の組は1個ごとに造形し、時間は全数分を積算 |
| 棒・板から切削 | 完成品の1.1倍を用意。歩留まり約91%（75〜98%）。造形品の仕上げも同じ1.5 kW（1〜3 kW）、仕掛品1 kgにつき0.45 MJ。全量を排熱へ |
| 再溶解 | 湯口と切りくずを全量回収し、1回最大6 kg。炉内の2 kW（1〜3 kW）加熱器、1.8 MJ/kg、加熱分80%。高温の鉄合金に戻す。回収しきれない粉や酸化物の混入は省略 |

製品の質量・代表寸法も **仮定**。寸法は各部品の外形または分割時の代表片で、中空部、刃先、歯形、板厚は含む外形内に収める。組の質量は交換する全数の合計。製造しただけでは設置済みの月産比率に加えない。

| 素材 | 完成品 kg、代表寸法 m |
|---|---|
| 造形用ワイヤ | 車輪一式8（0.32 × 0.32 × 0.144）、リンク4（0.42 × 0.10 × 0.055）、分割骨組み12（0.52 × 0.32 × 0.12）、歯車4（0.18 × 0.18 × 0.06） |
| 造形用ワイヤ | ボルト0.5（0.12 × 0.04 × 0.04）、くさび0.5（0.12 × 0.06 × 0.03）、工具1（0.22 × 0.06 × 0.045）、刃2（0.58 × 0.12 × 0.024） |
| 棒 | レール6（1 × 0.06 × 0.05）、梁10・柱10（1 × 0.12 × 0.12）、タイロッド2本組3（各1 × 0.01 × 0.01、端金具込み） |
| 板 | 放熱板4（1 × 1 × 0.01）、タンク殻8（0.6 × 0.6 × 0.8） |

手計算は `tests/metal-physics.mjs`、投入予約・冷却・再加熱・再溶解、同時製酸素、放出・蒸発込みの質量保存、電気・熱収支、全品の材料消費、保存再開と加速の比較は `tests/metallurgy.mjs` にある。

### 金属設備の見え方（依頼21）

- 炉の観察窓と注湯はその時点の炉温を使う。プランクの黒体式を 650, 550, 450 nm の3点で標本化し、各色を同じ波長の直達日射で割った放射輝度 `[exp(c₂/(λ·5772))−1] / ([exp(c₂/(λ·T))−1] · π sin²(SUN_RADIUS))` に既存の感度 SENSOR と実効透過率を掛ける。c₂ = 14,387,769 nm K は第2放射定数、5772 K は太陽の公称有効温度（物理定数と IAU の値の記憶、未確認）。色合わせ用の3波長と、放射率・遮光込みの係数（窓 0.04、注湯 0.14、溶融池 0.38）は仮定。造形点は 2150 K（仮定 1900〜2500 K）、半径 7.5 mm。周囲に返る光は小面源の近似で、窓の輝度に 0.016 m²（注湯中はさらに 0.037 m²）、造形点の輝度に 0.00015 m² × min(実電力/3 kW, 1) を掛けた点光源をそれぞれ 0.86 m、0.42 m で打ち切る。これらは撮像上の仮定で、蓄熱と排熱には加算しない。
- 工程比 p から毎回姿勢を復元する。鋳造は p = 0.10〜0.775 で半径 10→7 mm の注湯、0.11〜0.77 で型内の高さ 0→47 mm。中断では流れを止め、流し込んだ分は残す。寸法と時間配分は視認用の仮定で、流速や収率には使わない。造形は端の搬入出を除き f = clamp((p−0.018)/0.957, 0, 1)、N = ceil(高さ H / 2 mm)、積み上げ高さ H·ceil(Nf)/N。Nf の小数部でリム（半径 145 mm）・歯車（外半径−14 mm）を一周、枠は幅 24 mm の中央を一周、棒は全長の ±46% を余弦往復させる。くさびは刃先 5 mm を超えた部分の断面長に比例して短縮。層厚と走査順は代表軌道の仮定。複数個一組の品は1個、押出・切削は主軸に掛かった素材の一部と24回転を描く。内部搬送、支持材除去、完成品の受け渡しはカバー内に省略する。
- 取付台は既設の左舷ラック上段（床高 1.641 m、奥行 0.78 m、幅は炉・押出・造形・加工の順に 0.94, 0.72, 0.89, 0.63 m）。補給便からの設置では回収車がドックの治具を動かす。最終箱は取付進捗の 17〜37% で上昇、35〜43% で y = −2.95 m、43〜63% で取付台の x、63〜79% で y = −1.937 m へ進み、受け台で開梱。各区間は区間比 t に対し t²(3−2t) で発進停止。炉の専用板と増設放熱板は各10枚の折畳み、増設殻は径 0.6 m、高さ 0.8 m。裸線は敷設済みの軌跡から左右 59 mm、高さ 61 mm、約 1 m ごとに焼結碍子を立てる。各部の寸法・姿勢・支持間隔と材質の外観は依頼19と同じく描画上の仮定。実際の機器質量や配線延長はシミュレーション側で管理する。
- 放射輝度・積層位置・荷役の手計算は `tests/metal-view-physics.mjs`、中断時の鋳物・形状・配線などは `tests/metal-view.mjs`。撮影は `node tests/metal-scenes.mjs`、`node build.mjs --qa`、`python tests/metal-shots.py` の順。撮影用の大型初便では各機器を同梱し、採掘から造形・建設・車輪交換まで実行した状態を使う。標準構成の資金検証とは別のシナリオ。

### 地球調達と月産品の用途

以下の質量、容積、分割数、価格、寿命、機械特性、契約単価はすべて**仮定**。分割して既存の回収車と投入口で扱える試験規模とした。炉には初期陽極、電解電源、スクリュー、移載アーム、小型焼結器、砂型への注湯と専用の放熱板が含まれる。初便は装着済み、補給は1箱ずつ搬入し、最後の箱の据付完了後に使用可能。交換陽極もドックに届いてから使用できる。船上の取付位置または予備品棚は各1枠。

|地球製の一式|kg|m³|箱|標準価格 Cr|使用電力 kW|
|---|---:|---:|---:|---:|---:|
|溶融電解炉・鋳造機|260|0.80|4|78|最大8|
|押出・伸線機|140|0.40|2|44|3|
|小型切削加工機|90|0.24|1|33|1.5|
|ワイヤ式電子ビーム金属3Dプリンタ|180|0.60|4|96|最大3|
|交換用不活性陽極|8|0.02|1|7|交換時0.5|

月産比率は既存の分母を使い、製造後の在庫、仕掛品、撤去・破損した部材、売却済みの鋼板は設置済み月産質量から除く。輸入履歴は失われない。同じ部位を月産で繰り返し交換しても加点は1組分。機器の改造は現地の保守作業として指示し、交換品を引き当て、対象と別の回収車または結合機が移動・給電・到達条件を満たして作業する。既存の交換動作4回に部材の取扱い1回を加える。外した部品は保守くずとして記録する。増設用の放熱板とタンク殻は取り外す旧部品がない。

|月産にする箇所|残る地球製品と計算への反映|
|---|---|
|回収車・結合機の車輪、リンク、歯車、分割骨組み、ボルト、くさび|同質量の交換セット。モーター、軸受、潤滑・シール、配線、センサー、制御器を再使用。車輪とリンクは各々車輪・関節の摩耗部品を交換する。歯車、骨組み、ボルト、くさびには個別の摩耗計がなく、交換による性能向上は仮定しない。|
|回収車の刃、結合機の工具・レール|刃先、把持具の先端、走行面を交換し、対応する摩耗を更新する。駆動機構は再使用。保守用レールと初期の輸入レール機構は別。新品寿命は依頼15の該当部品と同じと仮定し、その個体差・砂塵補正を継承する。材質による相対寿命の見込みは0.5〜1.5倍、代表1倍で未確認。|
|梁・柱、タイロッド|1 mの部材を結合機がドックから運んで挿入し、継手を締結。月産ロッド2本組または地球製の組を選ぶ。地球製結合機・初期セルを継続使用。撤去回収時は現物で在庫に戻す。|
|放熱板、タンクの殻|熱輸送路・循環ポンプ・酸素弁・シール・断熱系は既設品。追加板で船の放熱面を1 m²増やし、輸入タンクに殻を付けると酸素容量が250から300 kgに増える。水素側は変わらない。+50 kgは支持・断熱・余裕容積を見込んだ仮定（20〜100 kg）。|
|裸アルミ線と焼結碍子|接続器、変換器、通信線、酸素ホース、高圧側の巻取機構は地球製。回収車01が経路に沿って敷設し、未展開の残りはリールに残る。|

#### 構造と送電の計算

- 一般の鋳鉄・鉄鋼の値の記憶を出発点とするが、実際の月産 Fe–Si 試験値は未確認。密度7,800 kg/m³、有効断面1,250 mm²（長さ1 mで9.75 kg、取付部0.25 kg）、断面係数37,500 mm³、ヤング率160 GPa（100〜210）、線膨張係数12×10⁻⁶/K、モードI破壊靱性15 MPa√m（5〜35）。圧縮・引張・曲げ限界120 MPa（60〜240）、せん断70 MPa（35〜140）、破断伸び2%（0.2〜8%）を仮定する。依頼14の部材応力、拘束熱応力、欠陥寸法の式に代入する。伸びと塑性変形は解かない。月産ロッドの強度も120 MPa、輸入品は従来の210 MPa。径10 mmの2本組を3 kNで締め、継手のキーと相手材の制約を残す。
- 増設板は運転温度330 K、放射率0.9、日射吸収率0.1、地表形態係数0.5と仮定。追加放熱は max(0, 0.9 σ (330⁴ − 0.5 ε地表 T地表⁴) − 0.1 S 太陽可視率) W。従来の船上ループの故障時は増設分も使えない。電解炉専用板とは別系統。
- アルミの抵抗率は既存の 2.82×10⁻⁸ Ω m、電圧 V、定格送電 P W で I=P/V、各区間の往復抵抗 R=2ρL/A、熱損失 I²R W。裸線は1 m当たり0.01128 Ω、碍子込み0.037 kg。遠隔炉の600 m、10 mm²の輸入線に、初回敷設時または敷設失敗後の巻取り・再敷設時に100 mを追加できる。設置済みで通電可能な線の経路変更は扱わない。接続した延長部分の実長に応じた質量を月産質量に加える。2 kV、10 kW、700 mのとき損失112.8 W。
- 客機用は1 kW、2 kV。既設の25 mホースの長さ、接続余長3 mを使い、敷設時には車載質量を減らす。余長を除く未使用分は客先の端子に確保して接続中は1束を計上。切断・回収でドック在庫に戻す。定格損失を加えた要求電力に給電率を掛け、給電量のうち客機側の受電分だけを課金する。部分給電は定格での通電時間比で近似する。放電、接触抵抗、碍子の表面汚染は未計算。
- チタンは分別・在庫まで。製品用の材質は鉄合金と裸線用アルミ。販売名「鋼材」はこのゲームでの鉄合金板を指し、炭素量の制御や鋼種の認定は行っていない。

### 実証契約・販売と標準初便での資金繰り

依頼12bの経済設定を引き継ぐ。最初の回収車完成までに得た資金で、電解炉・押出機・小型切削機を中型1便にまとめる案を検証した。初号車から直ちに月産部品へ進める規模の実証事業と仮定した。地球の発注者が輸送・開発を分担し、機材到着、元素回収、代替部品、駆動、送電を各1回検収する。契約順は推奨順で、他の品目を先に生産できる。無条件の時間給や製造個数への反復報酬はない。

|検収・取引の条件|入門 Cr|標準 Cr|現実 Cr|
|---|---:|---:|---:|
|炉が着陸（補給失敗は対象外）|66|55|55|
|回収した金属中の元素Feが累計1 kg|78|65|65|
|月産タイロッド2本組の完成|102|85|85|
|月産車輪を装着した回収車が車輪を回し移動|114|95|95|
|月産線で客機に給電、または遠隔炉の延長線で送電|96|80|80|
|鋼材1 kgあたり|0.60|0.50|0.40|
|酸素1 kgあたり|0.12|0.10|0.08|

鋼材単価はかさばる整形品の現地調達を評価し、標準で焼結用輸入材の0.45 Cr/kgをやや上回る0.50 Cr/kgと仮定。客機1回の需要は鋼板1枚分の6 kg。回収車01の搬入完了時に入金し、鋼板は客の地上設備に残す。酸素は既存のポンプで実移送量に応じて入金。損傷時の無償供給は既存の規則を使う。

#### 実走の再現

`node tests/metal-campaign.mjs` は各現実度で標準の積み荷、種554、倍率1、着陸時刻0から始める。依頼12bと共通の走行と建設を行う。設定に応じて500 m先に原子炉を据え、原土200 kgを3回搬入し、結合機がラインを組み、回収車を1台製造。中型便を発注し、01を退避。2号車が累計搬入1,540 kg以上で東側採掘中に、その回路をプレイヤー操作で停止する。着陸、荷下ろし、据付後、通常電解、砂型、鋳塊、棒、切削を各1回指示する。保温は切ったまま。タンクがなく、酸素は放出される。既存の酸素契約は発生量で検収するため支払いがある。初号車以降の製造経路に金属3Dプリンタの購入費は含まれない。

3機種は計490 kg、1.44 m³、7箱。入門は155 × 0.95 + 78.125 = 225.375 Cr、標準・現実は155 + 89.285714 = 244.285714 Cr。金属加工の入電上限は8 kW。下表の総電力量は着陸からの母線実消費の積算 Σ(要求 kW × 給電率 × 秒数 / 3,600)。車載電池への充電は母線側で数える。初期蓄電や未使用の発電量は加算しない。

|現実度と指示条件|完成時刻 秒|経過日・時・分・秒|母線計 kWh|うち金属 kWh|発注直後 Cr|完成時 Cr|
|---|---:|---|---:|---:|---:|---:|
|入門|391,881.9|4日12時間51分22秒|367.026|115.9817|258.631|576.631|
|標準|568,561.1|6日13時間56分01秒|432.256|115.9817|16.179|281.179|
|現実・月面即時指示|568,561.0|6日13時間56分01秒|432.256|115.9817|6.179|271.179|
|現実・地球から送信|1,999,264.4|23日03時間21分04秒|919.882|115.9823|6.179|351.179|

上3行は7箱の搬入・据付を個別に記録する版で再測定した。経済比較用に、受信済みの指示を工程の境界で直ちに実行する。4行目は個別記録の導入前の参考値。 `node tests/metal-campaign.mjs realistic --radio` では最初の原子炉の輸送から通信キューを使った。操作判断は月面の状態が条件を満たした瞬間に行い、プレイヤーの思考時間や地球への報告待ちは含めない。この種では据付時に通信できず、電解開始の指示が待機する。夜を越え、既存の越夜契約80 Crが追加で成立した。いずれも完了時の蓄電量は20.000 kWh。現実の通信待ちを含めると工程間で炉が少し余計に冷え、電力量も変わる。

|工程ごとの残高 Cr|入門|標準|現実・月面即時|現実・地球から送信|
|---|---:|---:|---:|---:|
|初便着陸|238.006|55.464|45.464|45.464|
|ふるい200 kg|280.006|90.464|80.464|80.464|
|最初の結合|334.006|135.464|125.464|125.464|
|初号車完成|484.006|260.464|250.464|250.464|
|中型便発注|258.631|16.179|6.179|6.179|
|炉到着・据付|324.631|71.179|61.179|61.179|
|元素Fe 1 kg|402.631|136.179|126.179|206.179|
|通常電解終了（酸素契約を含む）|474.631|196.179|186.179|266.179|
|月産タイロッド完成|576.631|281.179|271.179|351.179|

個々の工程の時刻と母線の記録は [入門](logs/metal21-intro-verified.log)、[標準](logs/metal21-standard-verified.log)、[現実・月面即時](logs/metal21-realistic-verified.log)、[現実・通信込み](logs/metal21-complete-radio.log)。試験では残高を初期予算・初便費・契約・取引・補給費から毎回再計算し、赤字や二重払いを検出する。即時指示の3行は表の完成時刻、母線消費、金属消費、残高とも照合する。

`tests/physics.mjs` とそこから読む手計算、`tests/run.mjs` から読む `tests/metallurgy.mjs`、`tests/metal-use.mjs`、`tests/metal-view.mjs` で収支、組立、回収、売上、敷設、加速、再開、描画を検査する。撮影用の大型初便では車輪と梁の後に切りくずを再溶解してタイロッドを作り、焼結炉・ケーブル・タンクを補給した。客機に鋼板6 kg、撮影時点で酸素1.2 kgを届け、月産線で0.0341 kWhを給電。金属関連5件の契約が成立した。

[炉](logs/metal21/furnace.png) · [鋳造](logs/metal21/cast.png) · [積層](logs/metal21/print.png) · [回収車](logs/metal21/wheel.png) · [梁](logs/metal21/beam.png) · [金属加工の画面](logs/metal21/metal-flow.png) · [解放の見取り図](logs/metal21/unlocks.png)

<a id="glass22"></a>

## 依頼22　ガラス・繊維・月産の太陽電池と鏡（保存版20）

既存の「建設」から製造設備と部材を選び、「生産」の材料加工で原料、入出力、工程の進捗と機器の状態を見る。「電力計画」で発電源の接続、反射先、時間割を指示する。プレイヤーが電解の条件、スラグの排出、加工、運搬先と据付、回収、修理、照射先、越冬の運用を決める。見取り図の順は推奨経路。製造条件は現物の機器・在庫・加工状態で決まり、前の契約を受け取っていることは要求しない。

保存版を19から20に変更。キーは `lrfs20.world`。既存の版19は別のキーに残り、移行・読込みは行わない。初便と補給の品目、予約した仕掛品と工程内の温度、スラグ中の Fe・Ti、合金中の Si、板ごとの透過率、消耗品、補強材、取り外した追尾設備の状態、母線の接続、照射先、光と電力の積算および新契約を保存する。30 Hz の区間途中で再開した場合も区間先頭の値から積分し直す。

### 搬入と設置

品目表の追加7品目は依頼21の機器の取り扱いから置いた**仮定**。質量・容積は分解運搬を想定した梱包込みの設定値で、技術実証機の仕様は未確認。ガラス炉と蒸着装置は各2箱、他は1単位1箱。導入時は初便の据付品を選べる。補給では小型以上の便が着陸し、回収車が200 kg、0.25 m³以内で箱を投入口へ運び、分割機器は最後の箱を届けてから据え付ける。工具の初期1個分は各装置の質量に含め、予備品と区別する。回収車の走行と荷役は依頼21の回路、電池と駆動時間を使う。取り付け用の部材は完成後にドックで保管し、指示時に引き当てて結合機が運ぶ。撤去して回収するまで在庫には戻らない。再利用では回収品を新しいものから順に取り出し、砂・損傷・線量・熱履歴・機構の摩耗を引き継ぐ。

* 依頼14のタイロッド2本組と同じ質量、断面積 2π × (5 mm)²、初期張力3 kNで、焼結座に編組材を掛け月産金具で固定する。引張の設計値は**仮定**180 MPa（80〜400 MPa）。地上の玄武岩繊維複合材の記憶を参考に定着とばらつきを見込んだ。出典・真空での強度は未確認。開きに対する余力は断面積 × 引張強度 − 初期張力。圧縮・せん断は既存の座とキーが受け、母材の曲げ・割れや継手の滑りも従来の判定を使う。
* 掃引範囲は設備の大きさから置いた干渉判定用の**仮定**。水平半径は発電翼1.50 m、鏡√2 m。2基の上下差が2.84 m未満なら水平半径の和以上の間隔が必要。軸高1.94 mを中心に下側は発電翼1.06 m、鏡√2 m、上側は1.42 mを見込む。幅1 mの隣接枠と機器（代表高さ0.76 m）、船体側（−11 < x < 1、|y| < 4 m）との干渉も調べる。個々のねじやリンクの掃引は解かない。接地・荷重・破断と結合機の往復は従来の計算に従う。
* 月産比率は稼働設備に組み込んだ月由来質量を、これと累積輸入質量の和で割る。補強タイ3 kg、断熱材1 kg、セル一式24.95 kg、鏡一式16 kgを月産側に加える。地球製の部品、加工前の原料、在庫、輸送中の品や瓦礫を重複加算しない。ガラスブロック、レンズ基板と与圧殻補強材は製造在庫まで。既存の蓄熱ブロックとは別品目。

### ガラスと繊維から薄膜セル・反射鏡を作る

背景は**記憶の範囲、出典未確認**。D. E. Day、C. S. Ray らの月レゴリス模擬物からのガラス製造、J. D. Blacic の乾燥・真空下でのガラス強度の議論、地上の玄武岩の溶融紡糸、A. Ignatiev らの月面での薄膜太陽電池製造構想を参考にした。以下の材料特性、装置の寸法・能力、工程の成立性と数値は既出の定数を除きすべて**仮定**。幅は不確かさの目安で、計算には中央に示す代表値だけを使う。

#### 組成と材料の出入り

回収車が搬入した原土をふるう。乾いたふるい残渣をガラス炉に直接入れるか、電解した後のスラグから透明板を作る。どちらもプレイヤーが選ぶ。酸素抽出装置の排滓、搬出したスラグ、持参した焼結材はこの経路では使えない。電解開始時の元素品位を予約し、還元しなかった Fe と Ti の質量だけをスラグ槽へ随時加算する。投入時は均質に混ざった槽から同じ比で引き、排出時は残った質量と元素量を一緒に槽から外す。

厚み d mm、元素 Fe と Ti の重量百分率 f、t に対し可視透過率を **0.92 exp[−d (0.15 f + 0.09 t)]** とする。両面の透過係数 0.92（0.85〜0.96）、着色係数は順に 0.15（0.05〜0.3）、0.09（0.03〜0.2）。酸化状態、微小気泡、波長依存を平均した近似。原土が Fe 14%、Ti 5% なら厚さ 1 mm で 7.18%。同じ原土 60 kg を高電圧電解するとスラグ約 40.031 kg に Fe 1.26 kg と Ti 1.65 kg が残る。ここから 20 kg を取り、鉄・チタンに富む結晶を析出・分離して両元素を各 95%（75〜99%）除くと仮定。取り出した 20 kg 中の元素質量を F、T kg とすると、排出する酸化物は 0.95 × (72 F / 56 + 80 T / 48) kg、完成した 15 kg の板の f、t はそれぞれ 100 × 0.05 × F / 15、100 × 0.05 × T / 15。例の板の透過率は 86.97%。酸化物が分離物 5 kg に収まり、透過率が 84%（80〜90%）以上になることを透明板の製造条件とする。分離精度は未確認で、この条件を満たすことが工程の大きな仮定。板の透過率は種類別に先入れ先出しで引き継ぐ。セルの公称効率はこの等級の板での値。

| 指示 | 1回の投入と完成量 | 正味歩留まりの仮定 |
|---|---|---|
| 透明板 | 電解スラグ 20 kg → 透明板 15 kg | 75%（60〜85%） |
| 暗色板・ブロック | ふるい残渣 16 kg → 暗色板 15 kg または厚み 30 mm のブロック 15 kg | 約94%（80〜98%） |
| レンズ基板・鏡基板 | 透明板または暗色板を 15 kg 再溶融 → 厚み 5 mm のレンズ基板一式または厚み 1 mm の鏡基板 4 m²、各 10 kg | 約67%（50〜85%） |
| 玄武岩繊維・ガラス繊維 | ふるい残渣 9 kg または暗色板 15 kg → 1 kg の束を 8 束または 14 束 | 約89%、93%（各70〜97%） |
| 織物・断熱材 | 1 束 → 100 g の織物 10 枚。織物 10 枚 → 断熱材 1 kg | 端材込み 100%（90〜100%） |
| 補強タイ | 繊維 1 束、月産焼結材 1 kg、月産棒 1 kg → 焼結座・端金具付き 2 本組 3 kg | 同上 |
| 電線 | 繊維 1 束とアルミ 2.7 kg → 往復各 100 m の線と編組被覆・碍子、計 3.7 kg。依頼21の電線と共通在庫。絶縁破壊・漏電は未計算 | 同上 |
| 与圧殻補強材 | 織物 10 枚と月産金属板 1 kg → 2 kg。材料の在庫まで | 同上 |

板はどちらも厚み 1 mm、密度 2,500 kg/m³（2,300〜3,000）を仮定し、6 m² 分を分割して鋳込む。原料と製品の差は工程残渣として地上に集める。水分が少ないと表面の亀裂が成長しにくく強くなるという説は**未確認**。乾燥による強度倍率は 1（1〜3）とし、擦り傷、織り曲げ、端部の把持による損傷が支配する可能性から、代表値では強度の上乗せを見込まない。

#### 動力、徐冷と摩耗

依頼21と同じ移載アームと 8 kW 回路を共用する。ガラス炉は金属浴と独立した電気炉。付属の鋳型・徐冷部と紡糸・巻取り・織機を含む。機器の初回据付は回収車が行い、交換用の部品は回収車が投入口に届けてから移載アームで交換する。工程中は予約した全質量を仕掛品として船体荷重に含め、最後の冷却や組立が終わってから地上在庫にする。

* 原料 m kg の熱容量 C = 1,300 m J/K。比熱は潜熱込みの実効値 1,300（1,000〜1,600）J/(kg K)。300 K から 1,673 K（1,550〜1,850）まで電熱 4 kW（3〜6）、効率 80%（60〜90%）で昇温。入力は C × 1,373 / 0.8 J に加えて、外装放射を補う保温電力 **0.002 σ (温度⁴ − 300⁴) W**。放射率込みの有効面積 0.002 m²（0.001〜0.005）。投入 20 kg の透明板で昇温に 44.6225 MJ と保温分を使う。
* 鋳込み後は 873 K（800〜950）まで冷却し、板厚 d mm に応じて **600 + 30 d² 秒** 徐冷炉に保持する。均熱・搬送 600 秒（300〜1,200）、熱拡散を見込んだ係数 30 s/mm²（10〜90）。制御・搬送 100 W（50〜200）と放射損失の補償 64.95 W を要する。1 mm、5 mm、30 mm でそれぞれ 630、1,350、27,600 秒。温度分布・残留応力は計算していない。
* 紡糸では 1,473 K（1,350〜1,600）まで冷まし、白金合金のノズルから引く。保温約 533 W に加え 1 kW（0.5〜2）で投入 1 kg 当たり 1 MJ（0.5〜2）を使う。織り、被覆、補強の巻き付けには繊維 1 kg 当たり 0.45 MJ（0.2〜1）、0.5 kW（0.25〜1）。焼結、押出、切削には依頼21の値を使う。補強材の固定や架台の組立には 0.5 kW（0.25〜1）で 0.9 MJ（0.45〜1.8）を要する。
* 成形前後の制御冷却と保持・紡糸後の 300 K までの冷却では、温度差 ΔT に対し C ΔT / 2,500 秒を見込む。循環・熱輸送に平均 0.3 kW（0.2〜0.8）、原料から 2.5 kW（1〜3）を抜いて計 2.8 kW を金属設備の専用放熱板に送る。低温側の冷凍、流量、放熱板温度の過渡は工程平均で扱う。電熱の損失、織機・搬送等の機械仕事も最終的に同じ板へ放熱。保温・再加熱の電熱は実効 100%（80〜100%）で炉材へ入り、外装から放射する。電力不足や中断では作業の進みを止めても放射が続く。復帰後は C × 不足温度差 J の再加熱を終えるまで進まない。再加熱で救済できない失透・割れは未計算。電気量から化学エネルギーと金属浴・造形台・ガラスの蓄熱増分を引いた差を、外装・放熱板・台・ガラス炉の放射の和と照合する。
* ノズルは紡糸 8 回（3〜30）、るつぼはセルと鏡を合わせ蒸着 12 回（4〜40）で寿命。地球製で各機器に最初の 1 個を含む。紡糸または蒸着の進捗に比例して残寿命を減らす。予備品への交換は各 0.5 kW、600 秒と仮定。使用済み部品は全質量をドックに保管し、摩耗粉の飛散は省略する。

#### シリコンと蒸着

整地して溶融した地表に直接成膜すれば板と架台の輸送が減る。一方で高度 1.9° の太陽に対して水平な面の投影は約 3.3%。地形の影、再整地と清掃、採掘・運搬との干渉もある。今回は**ガラス基板へ直接蒸着し、縦置きで追尾する方式**を選んだ。既存の結合機で運べ、交換や撤去も可能。成膜は月面の真空に開放した遮蔽板の間で行い、真空容器や排気ポンプを加えない。蒸気の回収板、成膜マスク、精製器、電源、移載機構は装置に含む。砂の混入、蒸気の再付着、結晶品質の低下は個別には解かない。

1. 依頼21で還元した Si は新規原土 60 kg ごとに 0.6 kg、既存の Fe–Si 質量に含まれる。溶湯中の既知の Si 量を別に記録し、鋳塊に取った分は混合比で差し引く。切りくずを戻しても精製用の Si 量は増えない。高温の浴から Si 0.45 kg を分離、偏析精製して 0.40 kg（歩留まり約89%、60〜95%）を得ると仮定。0.05 kg は残渣。3 kW（2〜5）、36 MJ（18〜180）、加熱 65%（45〜80%）に加え、依頼21の浴の昇温と保温を要する。太陽電池級の純度が得られるかは未確認。分離した分の保有熱も放熱板へ送る。
2. 地球製のドーパント一式 1 kg を 0.5 kW、120 秒で装填。1 組当たり 50 g は添加剤とその担体・接触材料を合わせた質量。添加剤そのものの濃度は未計算。透明板 15 kg、精製 Si 0.1 kg、アルミ配線 0.1 kg、装填材 0.05 kg、織物 0.1 kg、月産棒 6 kg、月産電線 3.7 kg、輸入制御器・駆動系 2 kg と精密配線 1 kg を使う。Si 0.05 kg が回収板に残り、完成した発電設備は 28 kg、うち地球製 3.05 kg。マスク通過・付着率は 50%（20〜80%）。蒸着には 3 kW（2〜5）、18 MJ（9〜90）、加熱分 70%（50〜85%）。成膜、接合形成、電極形成を一工程にまとめた。
3. 鏡には暗色ガラスの基板 10 kg、アルミ 0.02 kg、月産棒 5.99 kg、同じ輸入制御器・駆動系と精密配線 3 kg を使う。アルミ 0.01 kg を表面に蒸着し、残りを回収。完成品 19 kg。付着率、電力、加熱分はセルと同じ、蒸着 3.6 MJ（1.8〜18）。表面反射型のため光は暗い基板を通る必要がない。両機とも架台の取付加工に棒 1 kg 当たり 0.45 MJ と 1.5 kW を使い、仕上げ代は組付けに残すと仮定。

手計算は `tests/glass-physics.mjs`。混合・引当・消耗品・材料と熱の収支、停電中の温度低下、再加熱、早送りと保存・再開は `tests/glass-process.mjs` で検査する。

### 月産の発電、反射鏡と越冬計画

以下は全てゲーム用の**仮定**。月の真空と現地ガラスを使う発想は Ignatiev らの月面薄膜太陽電池構想、受光角は太陽熱発電のヘリオスタット、劣化の考え方は宇宙用太陽電池の照射試験・熱真空試験についての記憶による。原典、実証段階、数値は未確認。ここでの幅は感度を見るための仮定で、統計的な信頼区間ではない。

#### 発電と送電

* 透明な板を検収し、追尾翼に合計6 m²の薄膜セルを載せる。月産金属の架台の軸高はレールから1.94 m。船上の地球製追尾翼と同じく、機体の傾き込みで太陽に正対させるので、高度1.93°なら水平面から88.07°の縦置きになる。依頼13の太陽円盤の可視率、設置高の地平角、6点の面積標本による船・他の翼・格子の遮蔽を使用。被覆された状態での輸送中は発電しない。結合機は荷役に加えて、展開・接続または折り畳みに薄膜展開と同じ12作業単位を使う。入門で12秒、標準・現実で240秒、作業中0.3 kW。線の余長は架台の巻枠に残し、電気的には100 mの両端まで通電。架台ごとの端子はレールの母線につなぐ。
* セル面積 A、光の有効率 L とすると入射 P = 1361 A L / 1000 kW。初期効率4.5%（仮定2〜6%、地球製追尾翼30%）に、線量と温度による残存率、8点平均の exp(−τ)、有効面積率 1 − 損傷、追尾機構の稼働率を順に掛ける。電気出力と反射分0.12 P（仮定0.05〜0.25）を除いた分が翼の熱となり両面から放射する。指示で停止した時間は発電せず、熱評価と影には追尾時の代表姿勢を使う。追尾の整定過程は省略。
* 制御器と追尾モーターはセル端から最大8 W（仮定3〜20 W）を先取りする。日射不足時にはその出力までしか取れない。差を200 V（仮定100〜400 V）で送る。依頼21のアルミ対線は断面5 mm²、往復抵抗1.128 Ω。全照射・新品なら 367.47 W − 8 W − 1.128 Ω × (359.47 W / 200 V)² = **355.826 W**。最後に母線の既存損傷を適用。駆動・配線・母線の損失は各部から放熱し、保温や焼結には転用しない。配線が裸か繊維被覆かによる抵抗の差は設けない。無負荷時の余剰出力は従来の発電と同じく回収しない。
* 月産だけを接続する指示は地球製発電機群の遮断器を開く。蓄電池、個々の時間割、動いている原子炉の状態は維持。遠隔炉の電流・線損はゼロになるが、停止を別に指示するまでは線量が続く。発電の契約判定に蓄電池からの放電は含めない。快晴なら3基で約1.067 kW。保温や車両などを含めた基地全体の自立を保証しない。

#### 表面と寿命

* 線量 D Gy は依頼15の遮蔽のない機器と同じ積算。サイクル数 N は1分ごとの筐体温度差の絶対値を200 Kで割った累計。熱容量の代用として、翼の熱 H kW から平衡温度 [(1000 H / (2 A) + 2) / (0.95 σ)]^(1/4) K に時定数600秒で近づける。両面放射、暗時の熱流2 W/m²、放射率0.95は既存の表層・機器モデルを借用する仮定。発電低下の指標だけに使い、別の熱源にはしない。摩耗または電子寿命を有効にした場合に熱サイクルを積算する。宇宙線は放射線設定に従い、稼働中の遠隔原子炉による線量は引き続き別に加える。
* 薄膜の残存効率を exp(−D / 25 − N / 500) とする。1/e線量25 Gy（仮定5〜100 Gy）、1/e寿命500サイクル（仮定100〜2,000）。低純度の薄膜、接合部欠陥、表面保護不足の感度を見る代替値で、実測耐性ではない。軸とシールは依頼15と同じ公称16,000 h、8 τ、個体差0.7〜1.3倍。帯電ダスト、微小隕石、飛散砂、保守は同じ台帳に記録。鏡4 m²と翼6 m²の粒子損傷を評価し、交換や清掃で積算線量や熱履歴を消さない。

#### 炉と永久影への反射

* 依頼21のアルミを蒸着した月産鏡は既存の4 m²の反射機構を踏襲。正反射率0.82（仮定0.65〜0.90）、地球製0.88。露出面の砂と損傷分を有効反射率から引く。太陽方向と目標方向の単位ベクトルの和を正規化して法線にし、太陽方向との内積の正の部分を入射余弦にする。太陽円盤の可視率と、3 × 3 面のうち太陽を望める数 / 9 を掛けた入射 kW を反射と吸収に分ける。不透明で、吸収分は鏡面・裏面から散逸するという仮定。光路上の船・構造物や地形に遮られた**反射後**の光は外れ分に計上。入射 = 反射 + 吸収、反射 = 到達 + 外れとなる。
* 平面小鏡1枚の等面積円半径を使い、距離 d m の光斑半径を √(4 / (9π)) + d tan(太陽視半径 + 0.008) m と近似。追加広がり半角8 mrad（仮定3〜20 mrad）は表面精度と取付誤差。各小鏡が同じ目標中心を照らすと仮定し、到達率に min(1, 受光投影面積 / (π 光斑半径²)) を掛ける。均一な円で近似し、散乱分布や受光縁の形は省略。焼結炉の等価開口0.64 m²（仮定0.25〜1 m²）。永久影は既存の採氷地点 (28, −42) m を中心に2 m角（仮定1〜3 m角）、水平面4 m²に目標から見た鏡の仰角の正弦を掛ける。斜光では小さくなる。地表高は掘削後の値で、各小鏡から受光点への有限の線分を10 cm以下の間隔で検査。各小鏡の水平位置を10 cmに丸め、受光点からの水平経路割合 f に対し、必要な小鏡標高の最大値 max[受光点高 + (地表高 − 受光点高) / f] と実際の標高を比べる。
* 追尾駆動は既存の鏡と同じ母線20 W（仮定10〜50 W）。電力の給電率と駆動部の稼働率を目標に向く時間の割合とする。炉を向けた場合だけ既存の熱結合率60%（仮定40〜75%）で焼結の電熱を置き換え、全鏡を合わせて8 kWまで。採氷地点に向けた場合は到達光の12%を地表で散乱、残りを局所熱として地盤から散逸させる。照射域にいる回収車は到達 W / (4 m² × 1361 W/m²) をカメラの有効照度に加算。地表の昇温履歴、氷の昇華、炉や電池への回収は扱わない。照度を得ても採掘・移送・抽出は別に必要。

#### 予測の読み方

* 繊維断熱材は取付先1セルの保温熱漏れを40%（仮定20〜60%）減らす。蓄熱ブロックからの有効熱で賄えるのはその残りまで。越冬計画は今日の開始から365.25日を1時間刻みの中央時刻で調べ、基地の基準点で最長の連続した完全遮蔽を選ぶ。未改変地形では約638時間。高所での日射も原子炉も当てにしない試算。夜間の時間割に従い、基本負荷と保温だけを現在の蓄電・蓄熱状態で何 kWh 賄えるかを計算する。暗時の平衡表層温度78.06 Kで、蓄熱ブロックは30分ごとに既存の熱移動を積分。不足量は max(0, 必要電力量 − 現在の蓄電量)。現在の配置・容量を保つストレス試算であり、季節までの充電・放熱や機器の追加運転を予想するものではない。
* 回収日数の再現用に `node tests/solar22-yield.mjs logs/glass22/standard-power.json 821.37` のように、最後の引数に計上した製造電力量 kWh を与える。実走保存時点から1年間、配置と時間割を固定し、1時間の中点の日照と遮蔽から送電端の出力を積算。線量・熱サイクル・帯電砂のみ各設定で1時間ごとに更新し、既存の機械摩耗、破損、原子炉の状態、機体の傾き、地形は固定。新たな微小隕石、故障、補給や清掃は予測しない。出力を全て使える場合と、蓄電なしに常時1 kWまで直接使う場合の2通りで初めて製造電力量に届く時刻を時間内で線形補間する。達しないときは null。設備の費用、地球製部品の製造や打ち上げのエネルギー、資金の回収期間とは別の指標。

手計算は `tests/solar22-physics.mjs`、追尾・遮蔽・汚損・熱・時間割・保存と加速の検査は `tests/solar22.mjs`。

### 標準初便からの実走と資金繰り

`node tests/glass-campaign.mjs --record` は各現実度で標準初便、種554、倍率1、着陸を時刻0とする。依頼21の月産タイロッド完成まで同じ指示を使い、金属加工の在庫・浴・原料・資金を引き継ぐ。比較用の3走は月面で受信した時点の指示を直接実行する。現実でも通信環境と故障は計算するが、ここでは指示の伝搬・回線待ちは加えない。資金、在庫や時計の書換えはない。各記録で初期資金からの再計算と残高を照合する。

1. 小型便にガラス炉、Si 精製・蒸着装置、ドーパント1組、追尾制御器と精密配線を各5組。計266 kg、0.824 m³。標準・現実は170 + 49.285714 = 219.285714 Cr、入門は161.5 + 43.125 = 204.625 Cr。炉の初回ノズル、蒸着源の初回るつぼを使い、補給箱は回収車01が搬入する。
2. 通常電解のスラグを排出し、高電圧電解 → 透明板 → 玄武岩繊維 → 織物 → Si 精製 → ドーパント装填。電線、砂型、鋳塊、棒を作り、月産セルを蒸着・組立。2基目と3基目はそれぞれ高電圧電解、透明板から再開し、繊維被覆の電線を使う。スラグ槽が満杯になる前の排出も指示する。
3. 結合機で既存の初期セルから y = 1 m に出て x = 0〜8 m をつなぐ。脚高は順に1.18、1.18、0.98、0.69、0.66、0.78、0.99、1.10、1.11 m。(2,2)、(5,2)、(8,2) の架台用に1.03、0.94、1.10 m、(5,0)、(5,−1) の鏡用に0.74、0.79 m。14枠計408.32 kg。初期の試行では接地しない脚があり、片持ち部に結合機と運搬物の荷重が掛かって破断した。継手の条件は変えず、地形に合わせて建設指示の寸法を選び直した。
4. 3基の母線出力を確認し、地球製の発電源を手動で切り離す。記録後に再接続して電解、暗色板、鏡基板、砂型、鋳塊、棒、アルミ鏡を製造。結合機で設置し「電力計画」で反射先を採氷地点に変更する。

報酬は初期投資を支えつつ、最初の1 W から3基の設置と配線へ進む誘因を大きくした**ゲーム上の仮定**。金額は上の経済設定表の通り。新契約はいずれも物理区間の末尾で1回だけ入金する。板の徐冷を経た製品の完成、繊維束の完成、追尾・配線・母線損失後の月産出力が1 W以上と1 kW以上、月産鏡から採氷地点への到達光が正、の5件。瞬間の出力条件に継続時間の指定はない。地球製電源の発電と蓄電池の放電は達成量に含めない。他の発電源の遮断自体は検収条件にしない。

|段階の残高 Cr|入門|標準|現実|
|---|---:|---:|---:|
|初便着陸|238.006|55.464|45.464|
|初号車完成|484.006|260.464|250.464|
|金属設備の中型便発注|258.631|16.179|6.179|
|月産タイロッド|576.631|281.179|271.179|
|ガラス設備の小型便発注|372.006|61.893|51.893|
|板ガラス|420.006|101.893|91.893|
|繊維|474.006|146.893|136.893|
|最初の1 W|552.006|211.893|201.893|
|月産だけで1 kW|702.006|336.893|326.893|
|月産鏡による採氷照射|810.006|426.893|496.893|

現実は鏡の製造中に既存の越夜契約80 Crも成立した。初便からの最低残高は入門238.006、標準16.179、現実6.179 Cr。輸送失敗時に次便を買える余裕を保証する資金計画ではない。

|現実度・工程記録|最初の1 W 秒|1 kW 検収 秒|他電源切離し確認 秒|経過日|月産出力 kW|全需要 kW|母線累計 kWh|蓄電残量 kWh|残高 Cr|
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
|[入門](logs/glass22/intro.json)|893303.2|1250520.0|1250580|14.47|1.067478|2.107148|1571.948|19.983|702.006|
|[標準](logs/glass22/standard.json)|1086770.6|1335336.5|1335540|15.46|1.021147|2.123538|1581.681|19.994|336.893|
|[現実](logs/glass22/realistic.json)|1118266.1|1582560.0|1582620|18.32|1.000908|2.092056|1699.449|19.982|326.893|

経過日と電力以降の列は発電源を切り離して確認した時点。時刻の差には結合機の帰還と次の物理区間までの待ちがある。現実で3基目を据えて帰還したときは0.412254 kWで、さらに約60時間後に1 kWを超えた。地形と隣接設備の影があり、地上基準点で日が隠れても高い架台に光が届くことがある。月産比率は小型便搬入後5.30%、3基設置後13.32%、鏡設置後13.56%。入門と標準は1,540,200秒に約0.095 Wで照射が成立。現実は1,717,440秒に約467 W。撮影した入門の1,710,200秒時点では47.3 m先の地点に466.99 Wが届いた。入射5,430.78 W、反射4,453.24 W、吸収977.54 W、外れ3,986.25 W。到達分のうち410.95 Wが地面に吸収される。

#### 現実で通信待ちを含めた追加実走

`node tests/glass-campaign.mjs realistic --radio --record` は依頼21と同様、原子炉の運搬から指示を通信キューに入れる。月面で条件が成立した時点で送信するため、地球で報告を読んで考える時間は含まない。最初の電解開始と3基目の製造中に長い通信待ちがあった。最初の板は2,405,019.0秒、最初の繊維は2,425,466.0秒、1 Wは2,542,729.0秒。越夜報酬をすでに受け取っており、ガラス設備の小型便発注後131.893 Cr、板と繊維で216.893 Cr、1 Wで281.893 Crとなった。

|通信ありの検査点|着陸後 秒|経過日|月産出力 kW|全需要 kW|母線累計 kWh|蓄電 kWh|給電率|残高 Cr|
|---|---:|---:|---:|---:|---:|---:|---:|---:|
|[1 kW検収・他電源接続中](logs/glass22/realistic-radio-contract.json)|5077740|58.77|1.050552|2.076068|3389.666|20.000|100%|406.893|
|[他電源を遮断した分岐](logs/glass22/realistic-radio-power.json)|6753540|78.17|1.000078|2.108341|4320.757|0.000|47.43%|406.893|

1 kW検収時の保存データを複製し、片方で他の発電源を切り離す指示を送った。届いたのは6,646,685.5秒。月産の出力が再度1 kWに達した時点で電池が空になり、基本負荷が全量給電を失った。再接続の指示はさらに2,600,000秒待っても未受信のままだった。世界は遮断器を自動で戻さない。「電力計画」は現在の日照・時間割・優先順位のまま、蓄電0、月産セルだけにして電力の配分を再計算し、基本負荷への供給率が100%未満なら再接続の指示が届かないことを示す。地球側は最後に届いた観測だけで予測する。

`node tests/glass-payback.mjs --radio` では [通信ありの検収時からの回収](logs/glass22/payback-radio.json) も試算する。発電所の製造分834.53 kWh、年出力3,867.67 kWh、回収60.00日。受電上限1 kWでは60.51日。

他電源を接続したままの [実走記録](logs/glass22/realistic-radio.json) では、検収から続けて鏡を製造・据付。6,783,000秒で採氷地点に467.35 Wが届いた。母線累計4,588.006 kWh、残高496.893 Cr。遮断した分岐での待ち時間はこの実走には加算しない。

#### 月産セルのエネルギー回収期間

`node tests/glass-payback.mjs` が3基で他電源を切り離した各保存地点から [電力・越冬・回収の数表](logs/glass22/payback.json) を再計算し、上の資金・時刻・電力の3走と下の回収日数の表を照合する。着陸後すでに発電した分は控除せず、この時点からの地球日を数える。表示する3通りの計上範囲はいずれも3基合計。共同生産した金属・繊維の残りを売電相当に換算しない。

* **加工のみ**はガラス設備の搬入終了から遮断確認までの材料加工回路の実消費差。原料の高電圧電解、成形・徐冷、繊維、配線、精製・蒸着、架台加工と放熱動力を含む。記録の開始値は0.001 kWh単位。
* **発電所**は加工に支持構造14枠の焼結 408.32 × 1.5 / 3.6 = 170.13 kWh、ふるい処理済み1,540 kg全量の定格仕事（入門12.83、標準と現実15.40 kWh）を加算。鏡用の枝と先行工程が使った原土も含めて負担させる一方、走行・荷役・組付けの動力や設備待機は個別に配賦していない。
* **基地全体**は着陸以降の母線実消費全量を3基で回収するとした場合。先行する初号車や金属設備の仕事、回収車の再充電、照明、基本負荷、保温や待ち時間を含む。地球での部品製造、初期電池の充電、打ち上げと輸送のエネルギーはどの列にも含めない。

|現実度|加工 kWh|発電所 kWh|年間母線出力 kWh|加工のみ 日|発電所 日|発電所・受電上限1 kW 日|基地全体 日|
|---|---:|---:|---:|---:|---:|---:|---:|
|入門|635.45|818.42|4387.64|41.09|49.19|50.29|104.58|
|標準|635.84|821.37|3999.21|42.38|50.34|51.45|107.34|
|現実|635.87|821.40|3766.67|41.31|53.83|54.05|133.96|

上限指定以外は母線出力を全量使える条件。季節・日照の違う時点から積算するので、年平均出力で割った値とは異なる。実際の回収には負荷や蓄電先の確保、砂の清掃、故障時の復旧が要る。

**供給を続けられるか**も実走で確認した。上記の発電所は通常の保温と待機を含む全需要に対して約1.04〜1.10 kW不足する。保存地点から分岐し、プレイヤー指示で保温と01の回路を切ると、30分間の月産出力の最小値は入門1.0675、標準1.0069、現実1.0015 kW。基本負荷1 kWを満たし、蓄電は減らなかった。標準は45分で1 kWを割り、1時間内の最小は0.9895 kW。短時間の出力達成だけでは連続運転できない。3走とも計画画面の最長暗期は638時間で、保温を戻すと基本負荷込み1,354.26 kWh。蓄熱なし・満充電20 kWhでは1,334.26 kWh足りない。保温を止める判断、追設、蓄電・蓄熱、時間割と予備電源の選択をプレイヤーに残す。

`tests/physics.mjs` と `tests/run.mjs` から工程・光学・構造・描画の検査を読み込む。追加の輸送費、補強タイと機器の回収、掃引範囲、月産比率、契約境界と表示は `tests/glass-use.mjs` で照合した。`python tests/glass-ui-shots.py` で [生産](logs/glass22/production.png)・[電力計画](logs/glass22/outlook.png)・[解放の見取り図](logs/glass22/unlocks.png) を撮影し、反射先・遮断器の操作と建設一覧を確認する。

### ガラス・繊維と光学設備の描画

依頼19、21と同様に、部品の外形・色・内部の動作・時間配分・撮像係数はすべて**描画上の仮定**。撮像のために発電、照射、温度、在庫、仕事量を変更しない。工程を止めるとその位置に留まり、冷却で光だけが弱くなる。保存再開時も世界の工程と進捗から描き直す。

* 回収車の揚荷治具が、既存ラックの延長部にガラス炉と蒸着台を据える。依頼21と同じ床高 1.641 m、中心 y = −1.937 m、x は順に −7.215、−8.115 m、幅 0.90、0.84 m。窓と湯は依頼21の3波長の黒体輝度に実温度を入れ、実効透過率を 0.15、0.65 とした。湯面は中央を強く縁を暗くする。成形の進捗 p = 0.05〜0.54 でノズルから注湯、0.07〜0.54 の区間比 u で広がる半径 236√u mm の円を 272 × 406 mm の型の内壁で制限する。材質の色分けは透過率 55% を境にした。周囲の照り返しは有効面積 0.044 m²（湯面 0.021 m²）、距離 0.92 m、750 K を表示限度とした。
* 白金合金ノズルの11孔から巻取りまでを代表表示する。引き出し進捗 p で巻層の断面積が増えるため半径は √(50² + (105² − 50²)p) mm。42p 回転とし、案内は左右 65 sin(14πp) mm。圧密と糸切れは描かない。ガラス基板の蒸着ではるつぼを通電中 1910 K、透過率 0.27、近傍の照り返しは 0.012 m²、距離 0.74 m と仮定。代表パネルを傾けて支持し、成膜範囲を幅 448 mm のマスク移動で示す。真空中の光路そのものに発光はない。ガード内の受け渡しと各枚の移載は省略した。
* 薄膜セルは屈折率 n = 1.8、光学表面の膜厚 t = 183 ± 13 nm、視線と法線のなす角 θ とし、光路差 L = 2t√(n² − sin²θ) による干渉を RGB それぞれ (1 − cos(2πL/λ))/2 で近似した。λ は 650、550、450 nm。薄膜干渉の式は一般光学の記憶によるもので、膜構成、色、屈折率は実測未確認。光電変換用の Si 膜厚とは分ける。28 × 4 の格子を描き、微小な線は縮小時に消す。
* 結合機は支持台と板の束を運ぶ。太陽電池は 0.5 m 角 6 × 4、鏡は 2/3 m 角 3 × 3。積み重ね間隔 9 mm、昇降軸の偏心 155 mm。展開は依頼21までの薄膜ロールと同じ12作業単位で、0〜31% で中心を 0.435 m から 1.94 m まで上げ、31〜54% で回転、54〜90% でスライドし、最後に面を揃える。撤去時は逆順。各区間は区間比 v に対し v²(3−2v) で始動・停止する。各板の裏の伸縮材は簡略模型で、個々のリンクの隙間や変形は解かない。
* 鏡像は近景の細部が高・最高なら、それぞれ 256、512 画素角で、近景距離内で見える最も近い月産鏡の表面に描く。鏡座標で眼 (x,y,z) を (x,y,−z) に映し、開口の四隅を通る視錐台で、星空・地面・機体を撮像前の輝度で再描画する。多重反射なし。他の鏡と低・中は既存の空と地表の環境反射を使う。実時間で再計算する鏡像を一枚までに絞っている。
* 採氷地点の照明は鏡から実際の地形に投影する。着光 P kW、水平受光面積 A m²、距離 D、高さの差 H なら描画強度は SENSOR × 1,000 P D³ / (SOLAR A H)。地表側で距離の二乗と入射角の余弦を掛け直すと、平坦な中心では 1,000 P / A W/m² 相当になる。投影半角は物理側の像半径 r から atan(r/D)。縁の18%をぼかし、影が高以上なら 512 画素角の影を付ける。複数鏡の照明は受光量で重み付けした平均位置からの一灯にまとめ、個々の影と光斑の重なりを近似した。電力・光の検収には各鏡の物理計算を使う。

撮影は `node tests/glass-campaign.mjs intro --shots`、`node tests/glass-scenes.mjs`、`node build.mjs --qa`、`python tests/glass-shots.py` の順。最後のスクリプトから `python tests/shot.py logs/glass22` に撮影条件を渡す。検収直後の入射は弱いので、採氷地点はその後 170,000 秒進めてから回収車01に採氷を指示した。

[ガラス炉](logs/glass22/glass.png) · [繊維の引き出し](logs/glass22/fiber.png) · [蒸着](logs/glass22/coat.png) · [月産発電所](logs/glass22/power.png) · [月産鏡](logs/glass22/reflector.png) · [照射下の採氷](logs/glass22/ice.png)

### 回収車近景の再計測（依頼22）

依頼21と同じ `tests/hardware-worlds.mjs`、`tests/hardware-performance.py` を使用。Edge 159.0.4402.55、RTX 5060 Ti、1280 × 720、高画質、Worker 有効。採取指示後 390 tick、視距離 2.83 m、1倍速で最初の15描画を除く60点。p95 は小さい方から57点目。変更前後とも8場面を計測した。変更後は保存版20で状態を作り直し、同じ条件で2回実行した。

| 掘削中の回収車 | [依頼21](logs/perf21/release-high.json) | [今回の変更前](logs/perf22/control-high.json) | [変更後](logs/perf22/release/release-high.json) | [変更後再測](logs/perf22/release/repeat-high.json) |
|---|---:|---:|---:|---:|
| フレーム間隔中央値 ms | 16.65 | 16.70 | 16.70 | 16.70 |
| フレーム間隔 p95 ms | 16.8 | 16.8 | 16.8 | 16.8 |
| 主スレッド描画 p95 ms | 10.8 | 10.0 | 12.3 | 9.8 |
| Worker 物理 p95 ms | 1.2 | 0.9 | 1.0 | 0.9 |
| 静止時の GPU 中央値 ms | 1.807 | 1.627 | 1.615 | 1.623 |
| 描画回数・三角形数の中央値 | 278・2,607,059 | 278・2,607,059 | 278・2,607,059 | 278・2,607,059 |

フレーム間隔は変更前後で同じだった。主スレッドの所要時間にはばらつきがあり、変更後1回目は p95 が 2.3 ms 増えた。この試験には新規の設備や鏡がない。追加の取付台は該当品の搬入まで生成せず、鏡像用の描画も行わない。鏡が映る場面の性能はこの数値からは分からない。

## 依頼23　モーターと開放三極管で工場を複製する

**保存版21**。部品と補給の残数、仕掛品、製作時の設計と質量、試験の進捗、積算線量・寿命、設備の撤去在庫、電解の測定記録、達成契約を保存する。ブラウザーのキーは `lrfs21.world`。版20以前の保存は読み替えず、旧キーには書き込まない。

生産画面から「駆動」「三極管」「機械組立」「工場複製」の順で参照できる。まず依頼21の鉄・Al・Ti と依頼22の着色ガラス・繊維を作る。回収車による運搬・荷下ろしが済むまでは地球製部品を使えない。金属設備の移載腕が炉、工具、試験台、組立位置に材料を送る。進行中の仕事は一つで、同じ素材や試験用モーターを二重に割り当てない。製造設定は発注時に確定し、途中で切り替えても既に組み立てた機体には影響しない。設備のスイッチ、保温、増設、予備品の購入、修理、撤退はプレイヤーが決める。

### 磁石を使わない駆動系

次の設計値と幅はすべて**仮定**。出典は記憶の範囲で未確認。T. J. E. Miller の *Switched Reluctance Motors and Their Control*、回転機の磁気随伴エネルギー、薄板の古典渦電流損、J. F. Archard の摩耗則、宇宙機のトライボロジーに関する NASA の真空摩擦試験を参考にした。幅は別設計や感度の目安。代表値の機体を組み立てる。依頼21の鉄・ケイ素合金は不純物と Si が多く、曲げ・打抜き・磁気特性、とくに割れずに圧延できるかは未確認。

|候補|月面で作る部位と採否|
|---|---|
|かご形誘導機|積層鉄心と Al のかご形導体。回転子の端環を低抵抗で接合する工程と、すべりに伴う回転子発熱が加わる。|
|巻線界磁同期機|磁束を調整できる。回転子にも巻線・絶縁が要り、摺動給電部または励磁機が増える。|
|スイッチトリラクタンス機、固定子6極・回転子4極|**採用**。回転子は鉄心と軸、巻線を固定子側に集中できる。トルク脈動があり、位置センサーと電流を切り替える高速の駆動回路は地球製。三極管が担当できるのはその上の低速指令。|

鉄心4 kg（3〜6）、Al 1 kg（0.7〜1.5）、ガラス質の繊維0.5 kg・焼結絶縁材0.5 kg（各0.2〜1）、軸受0.5 kg（0.3〜1）の合計6.5 kg。線間とスロットを無機物で絶縁する。地球製の有機被覆を必要とするエナメル線はこの設計に含めない。2.5 kg、軸出力500 W、効率90%、寿命1万 h の地球製比較機も仮定（1.5〜4 kg、400〜700 W、85〜94%、5千〜2万 h）。

* 試験は一定回転数1,500 rpm（900〜1,800）。歯の通過周波数 f = 4 × 1,500/60 = 100 Hz。1相あたりのインダクタンス差 ΔL を6 mH（3〜8）、電流 I を24 A（18〜30）とし、3相の変換出力を 3 f ΔL I²/2 = 518.4 W と置く。磁気飽和と転流中の重なりを省略。軸受抵抗の消費は地球製の転がり18 W（10〜30）、月産 Ti すべり軸受と地球製固体潤滑材42 W（25〜70）。軸出力は差し引き500.4 W または476.4 W。定格の一部で回す場合は要求軸出力と軸受損の和から I² を逆算する。負荷0は空転。
* 巻線は合計60 m（40〜80）、密度2,700 kg/m³、運転時の抵抗率4 × 10⁻⁸ Ω m（3〜6 × 10⁻⁸）。3等分し1相ずつ通電。1相の抵抗は 4 × 10⁻⁸ × 60² × 2,700 / (3 × 1) = 0.1296 Ω、巻線損は I²R。鉄心は密度7,800 kg/m³、比抵抗 ρ = 5 × 10⁻⁷ Ω m（3〜9 × 10⁻⁷）、板厚 d = 1.2 mm（0.6〜1.8）、磁束密度 B = 1.1 × I/24 T（定格0.8〜1.4 T）。各層の絶縁が保たれたとき、正弦波相当の渦電流損は π²(Bdf)² × (4/7800)/(6ρ) = 29.40 W。板厚を半分にすると7.35 W。ヒステリシス損は100 Hz で6 W/kg（3〜12）に (I/24)² を掛ける。高調波損は省略。巻線損、渦電流損、ヒステリシス損、軸受損の合計が発熱。入力は軸出力＋発熱。
* 真空中の定常熱収支を解く。周囲と取付板は依頼21と共通の300 K、面積0.15 m²（0.1〜0.25）、放射率0.8（0.5〜0.9）、取付部の熱コンダクタンス1 W/K（0.5〜2）。発熱 = 0.8 × 0.15 σ(T⁴ − 300⁴) + 1 × (T − 300) W。前者は放射、後者は取付板経由で外装から放射する。300 K と伝導だけの場合の上限の間で二分法を42回。局所温度や停止時の冷却過渡は省略。試験台の制動負荷も最終的に熱になる。定常時の配分を電力使用量に加算しない。
* 絶縁寿命は熱劣化の10 K 半減則を借り、2,000 × 2^((370 − T)/10) h（基準温度350〜400 K、基準寿命500〜5,000 h、半減幅7〜15 K）。軸受寿命は転がり1,500 h（500〜3,000）、すべり150 h（30〜500）。独立故障を仮定し、両寿命の逆数の和の逆数をモーターの寿命とする。潤滑膜切れや砂粒一個による損傷は個別に解かない。

|軸受|電気入力 W|軸出力 W|効率|発熱 W|放射 W|伝導 W|温度 K|寿命 h|
|---|---:|---:|---:|---:|---:|---:|---:|---:|
|地球製・転がり|646.45|500.4|77.41%|146.05|74.52|71.52|371.52|818.1|
|月産・すべり|646.45|476.4|73.70%|170.05|88.73|81.31|381.31|128.8|

#### 真空中の歯車

鋳造後に切削した4 kg（3〜6）の二段減速機。伝達効率は1段につき 1 − 0.4μ とし二乗する。μ は摩擦係数、0.4（0.2〜0.6）は滑り仕事の幾何係数。無処理の同種金属では新生面どうしが冷間溶着し、引きはがすたびに摩耗する。凝着の強さを Archard 則の係数 k に含め、停止限界を摩耗体積で表す。異種材でも凝着は残る。酸化皮膜や固体潤滑には別の地球製材料が要る。

歯形誤差80 µm（40〜140）が許容200 µm（150〜300）の一部を使う。面積500 mm²（250〜1,000）なら許容摩耗体積 V = 60 mm³。硬さ H = 2 GPa（1〜4）、荷重 F = 220 N（100〜400）、滑り速度 v = 0.3 m/s（0.1〜0.5）。寿命は HV/(kFv × 3,600) h。下の μ は各値の0.7〜1.3倍、k は0.1〜10倍程度の幅を見込む仮定。瞬時の焼付き、歯元の破断、歯ごとのばらつきは解いていない。

|歯面|μ|k|効率|寿命 h|
|---|---:|---:|---:|---:|
|同種・無処理|0.55|10⁻³|60.84%|0.505|
|異種材|0.22|10⁻⁵|83.17%|50.5|
|表面処理|0.12|2 × 10⁻⁶|90.63%|252.5|
|固体潤滑|0.06|5 × 10⁻⁷|95.26%|1,010.1|

### 月の真空を使う三極管

出典は作業ツリー内の [標準案](research/lunar-triode/README.md) と [省電力案](research/lunar-triode-lowpower/README.md)。熱電子放出、薄線格子の遮蔽、空間電荷の近似は両設計の記憶による出典に従った。外部資料と実験による照合は未了。以下は設計計算と**仮定**で、月面での製造実績はない。とくに酸化物の仕事関数、表面汚染、寄生容量による誤動作に不確かさがある。

月面の外気に開く。研究の接地した鉄の遮塵カバーは排気口を持ち、気密の外囲器はない。標準案は Ti 支持板上の月産 CaO 放出層（4 mm 角、0.2 mm 厚）、Ti ヒーターと碍子、径0.30 mm・ピッチ2 mm の Fe 格子、Fe 陽極、ガラス接合・焼結台。放出面から格子中心まで0.9 mm、そこから陽極まで2.5 mm。寸法公差の感度は±0.025〜0.1 mm。[質量表](research/lunar-triode/parts.csv) の開放型合計4.530 g。B・C は2 × 1.2 mm の放出面、格子まで0.55 mm、酸化チタン系ヒーターと鉄の遮熱板2枚。双管は両面の電極でヒーターを共用する。

ゲームでは上記の外形・質量と熱設計を引き継ぎ、遮塵カバーは薄い鉄の接地網を付けた焼結板、架の放熱板は金属で被覆した焼結材に置き換える**仮定**。Al 厚板の全量を要する研究案と材料別の比率が異なる。CaO とアルミナの小量分は月産焼結原料の選別でまかなう。純度・熱伝導・熱膨張差の保証はない。

* 放出上限は 0.85 S × 10⁴ T² exp[−φ/(8.617333262 × 10⁻⁵ T)] A。S は片面の m²、0.85 は格子開口率、φ は eV。CaO を2.10、C の CaO と BaO の混合を1.60と仮定。±0.10 eV、係数0.1〜10倍で大きく変わる。標準1,260 K、B 1,120 K、C 875 K でそれぞれ860.3、9.09、9.51 µA。B・C は4.70 µA が必要で、φ が0.10 eV 増すと不足する。
* 単管の試験は接触電位補正後の電圧を使う。長さを mm として ℓ = 2 ln[2/(π × 0.30)]/(2π)、μ = 2.5/ℓ、h = 1 + 4ℓ/(3 × 0.9) + ℓ/2.5。x = max(0, Vg + Va/μ)、K = 0.85 × 2.333952 × 10⁻⁶ × 16/(0.9² h^1.5)。陽極電流 Ia は K x^1.5 と放出上限の小さい方。相互コンダクタンス gm は未飽和で 1.5 K √x、飽和時0。負荷 R = 100 kΩ（50〜200 kΩ）の電圧利得の絶対値は gm R / (1 + gm R/μ)。Va = 50 V、Vg = 0 V なら Ia = 235.13 µA、μ = 10.44、負荷時4.32倍。加熱5.77545 W、陽極・負荷を含む入力 (5.77545 + Va Ia + R Ia²)/0.9 = 6.436 W。

#### 架の規模、電力と故障

標準・B・C 共通で4ビット、記憶14ビット、6語の配線プログラム。反転器93段と2入力 NOR 191段で284ゲート、475素子。発振器を含む。入力、左シフト、出力の3命令で位置の誤差を2倍した指令を出す。符号付き4ビットなので入力−4〜3を想定し、+4 は−8に桁あふれする。B・C は単管1本と双管237本。起動後に70素子分の加熱を切る設計で、走行中の加熱は単管1本と双管202本。低速の位置決め、順序制御に用途を限る。センサーの符号化、電力変換・高速転流、カメラ、基地の計算機ラックは別に必要。

|設計|製作→合格→加熱中の管数|加熱 W|入力 W|予熱ピーク W・秒|寸法 m|質量 kg|命令/秒|更新/秒|交換間隔 h|
|---|---|---:|---:|---|---|---:|---:|---:|---:|
|標準|1,218 → 475 → 475|2,743.34|3,055.74|4,572・20|2 × 1.8 × 0.08|26.4353|74.03|24.68|12.29|
|B・月産 CaO|972 → 238 → 203|189.65|213.42|371・46.72|0.85 × 0.70 × 0.10|8.3698|15.97|5.32|13.71|
|C・輸入 BaO 添加|972 → 238 → 203|83.29|95.24|163・68.84|0.85 × 0.70 × 0.10|8.3698|15.97|5.32|13.04|
|地球の半導体基板・比較仮定|—|0|0.5|—|0.1 × 0.05 × 0.01|0.05|100万|同じ3命令換算で約33万|公称2万|

* [標準](research/lunar-triode/system.csv)・[省電力](research/lunar-triode-lowpower/system.csv) の値を使用。寸法、質量に外部電源・整備空間を含めず、放熱板と枠を含める。質量幅の目安は±30%。半導体の電力・質量・寸法・命令数は0.2〜5倍、寿命は依頼15の条件。命令の能力は異なる。クロック容量の感度は標準±20%で約61〜92命令/秒、省電力±5%で約15.2〜16.8命令/秒。
* 直流合格率は寸法±0.1 mm で標準39.01%、省電力の単管49.10%、双管24.48%。各型で必要本数を合格率で割り切り上げた仕込み。±0.05 mm なら各74.19%、91.82%、84.33%。不合格品は標準743本で3.366 kg、B・C は単管2本と双管732本で3.395 kg（各4.433735 g と4.626214 g）。C は多孔層1面1.2 mg 中の25%を輸入 BaO と仮定（10〜100%）。試作1,941面で0.5823 g、搭載475面で0.1425 g。
* 陰極の支持温度390 K で比較する。各加熱量は [標準](research/lunar-triode/heater.csv) と [省電力](research/lunar-triode-lowpower/heat.csv) の放射・伝導・給電損失の計算値。B 単管0.71487 W・双管0.93534 W、C 単管0.33079 W・双管0.41068 W。入力は (加熱合計 + 284 × (0.0165 v²/r + 0.0005) + 2)/0.90 W。電圧・抵抗比 (v,r) は標準 (1,1)、B・C (0.6,6)。予熱ピークは全管の加熱合計の1.5倍を効率0.90で割る。予熱電力量は B 4.438 Wh、C 2.916 Wh、研究で未算定の標準は仮定20秒（10〜60）ピーク継続で25.401 Wh。
* 試験台の予熱指示は必要 J を定格予熱秒数で割った平均 W。B・C では先に温まる双管があり、平均はピークを下回る。加工回路の配電・放熱制限はその後に適用する。標準の約91,445 J は架自身の放熱板も使い、全量を給電できる場合に20秒かかる。
* 入力は最終的に熱になる。吸収100 W/m²（50〜200）、片面放射率0.90（0.75〜0.95）、前面積 A として 0.90 σT⁴ = 入力/A + 100。板温は標準369 K、B 308 K、C 267 K。これは定格入力一定の放熱見積り。支持部まで板と等温として加熱量を計算し直す研究では B 310 K・221 W、C 272 K・106 W。夜の100 Kへ直接熱を逃がす端点で標準3,262 W、B 237 W、C 118 W。局所温度を逐次連成していない。
* 工場近傍の圧力10⁻⁶ Pa、蒸発換算圧10⁻⁷ Pa の仮定。被毒11,777.71 h、熱い面の消耗15,047.20 √(T/1260) h、ヒーター断線50,000 h。標準単管の寿命は逆数和の逆数で5,836 h。架では 1/交換間隔 = 475/被毒時間 + 加熱面数/消耗時間 + 加熱管数/断線時間。B・C の加熱面数は405。圧力10⁻¹⁰〜10⁻⁴ Pa、蒸発換算圧10⁻⁹〜10⁻⁵ Pa に対し B の試算例は約0.25〜230 h。砂、汚染、繰返し起動の相関は未検証。
* 依頼15の基板100 Gy に対し、真空中の電極は半導体の酸化膜・接合部を持たない利点を見込み、架単体の線量限界を10,000 Gy（1,000〜100,000）と**仮定**。絶縁体の帯電や外部駆動器の故障は残る。線量だけの寿命は限界 Gy / 線量率 (Gy/h)。背景13 µGy/h では半導体769万 h、架7.69億 h。通常は放射線の利点より先に陰極交換が必要になる。

#### 組み込んだ制御器と機械の消耗

* 回収車は走行・荷役・掘削などの指令を実行する間だけ制御器を使う。充電だけの時間は駆動指令に数えない。結合機と設備は担当回路に需要がある区間で評価する。供給率 f は回収車では電池を含む実供給率、ほかは回路の給電率を使い、コンベヤと巻線機は放熱制限の稼働率も掛ける。電力配分は従来と同じく、全負荷が動ける時間の割合で近似する。
* 機載時の制御電源は架の定常入力 W で制限し、起動に使った電気量に f × W × 区間秒数を積算。B は15,975 J で74.85秒、C は10,497 J で110.22秒かかる。試験台での急速予熱とは供給上限が異なる。予熱が終わるまでは機械を動かせない。電気量は起動完了の判定に使い、余熱は回収しない。f = 0 の後は冷間再始動とする**仮定**で、実機の短い電力断では熱が残り得る。制御器の加熱を禁止する措置、回路の切替えや再発注は行わない。
* 予熱後の有効運転時間は f × 区間秒数 / 3,600 h。摩耗が有効ならこの時間をモーターと減速機の短い方の寿命で割って駆動部の消耗に加える。制御器の消耗には、電子寿命が有効なら予熱を含む通電時間 / 交換間隔を加える。三極管は摩耗有効時にも陰極消耗を見込む。独立な故障の平均値を比較可能な固定の交換限界に読み替える**仮定**。休止中の被毒を別途加えず、連続運転で求めた交換間隔を使う。依頼15の回収車部品や結合機関節なども従来どおり別に消耗する。
* 設置中は通電にかかわらず基地コアの線量増分を各機の代表値にし、その機の線量限度で割って制御器の消耗に加える。取り付け前の線量とコア交換前後の負の差は含めない。機体ごとの遮蔽、線量分布、素子ごとのばらつきは省略。機械全体の消耗は駆動部と制御器の大きい方で、80%で警告、100%で停止。判定は依頼15と同じく閾値に達する最初の30 Hzの目盛り。作業時間の積算に通信待ちや早送り倍率を直接加算しない。

手計算は `tests/drives-physics.mjs`、予熱中の遮断・復帰、電池からの始動、摩耗・線量の警告と故障、保存再開と早送りの照合は `tests/machine-duty.mjs` に収録した。

### 材料、運搬、通電の帳簿

以下の工程原単位・品目質量・機械性能・価格は**仮定**。出典は依頼21・22と共通の記憶上の鋳造・圧延・粉末焼結、真空中の機構設計や月面資源利用の検討例で、文献・実機で未確認。特に焼結体で鋼製の骨組を置換できる量、Fe–Si の加工性、Ti 滑り軸受の表面状態には大きな不確かさがある。幅は感度を示すもので、プレイごとに乱数で変える値にはしていない。

* 電気量と工具は依頼21・22を継承。金型と絶縁材・筐体は 2 kW、焼結 1.5 MJ/kg、うち加熱66%。鋳造 2 kW、0.35 MJ/kg、加熱50%。線の押出し 3 kW、1 MJ/kg、加熱60%。切削・打抜き 1.5 kW、0.45 MJ/kg、組立 1 kW、0.8 MJ/kg。工程電力量は各0.5〜2倍、電力は0.5〜1.5倍が目安。手順ごとの時間は必要 J を供給 W で割り、30 Hz の端数は最後の要求電力で調整。製品・くずの冷却後の基準温度は300 K、切削・試験の仕事も最終的に熱に戻す。
* 4.4 kg の板から4 kgを鉄心にし、0.4 kg は切りくず。Al 1 kg を引き、ガラス繊維と焼結原料それぞれ0.5 kgを使う。巻線機の軸で 1 kW、1.6 MJ（0.8〜3.2）。通電する巻線機を複数選んだ場合は枠の順に最初の1台で巻き、その間同じ軸で増車用キットは作れない。巻線機の回路と優先度、扉の冷却能力を適用。腕による配線と組立を経て60秒（30〜180）制動試験を行う。月産軸受は Ti 0.4 kg と輸入潤滑材 0.1 kg。転がり軸受は輸入一式。
* 歯車は焼結用原料2 kgで砂型を焼いて金属を注ぎ、冷却後に歯を切り、仕上げる。1組4.4 kg の素材・表面材から製品4 kg、戻り材0.4 kg、型は使用済み2 kg。異種材のときは Ti 0.5 kg、処理剤・固体潤滑のときは輸入品0.1 kgで鉄の一部を置き換える。仕上げの工具仕事は組立1 kg相当。リンク、ねじ、ばねは棒2.2 kgから一式2 kgと切りくず0.2 kg。くず率は5〜20%程度の仮定。
* 着色板15 kgを加工して碍子素材15 kg。単管試料は板1 g、Ti 0.5 g、碍子1 gと残りの焼結原料。薄肉のため切削10 g、組立50 gに相当する工具仕事（各0.3〜3倍）を課す。60秒間加熱して負荷利得が1を超えれば合格。標準架は試料も組み込む。架1台の板・Al・Ti・碍子は順に標準 5・2・1・6 kg、B/C 2・1・0.5・3 kg（各概ね±30%）。試作分を含む総質量からこの配合・既製の試料・輸入被覆を引き、残量を焼結原料でまかなう。規格外と未使用の被覆材は残渣に残す。架を予熱し、在庫の試験済みモーターを拘束して120秒（60〜300）制御。更新ごとに1/8回転単位の偏差 +2 に対して指令 +4。更新数は通電換算秒数 × 更新周波数の整数部、回転数は更新数 × 4 / (8 × 更新周波数)。実際に回転して試験を完了した時点で達成する。架の放熱板は予熱または運転時の架自身の電力分を受け持ち、制動側は依頼21のパネルを使う。
* 制御架は電力が途切れると再予熱。標準は据置試験用、B と C は搭載可能。機体上では受信済みの動作を続ける既存制御に接続し、起動・給電・指令の速度と寿命を反映する。配線プログラムの演算を追うのは試験台。走路探索や通信、障害物の判断を4ビットだけで実行できるとの想定は置かない。計算売上には算入できない。
* 組立後、回収車は出庫地点が空くまで待つ。車載電池を使う設定では、母線から0.5 kW・効率90%で1.2 kWhを充電し、投入4.8 MJのうち4.32 MJを蓄え、残る0.48 MJを放熱。依頼37で全現実度に適用。結合機はレールへの据付指示込みで製作し、空きがない場合は表示した既設機を取り外し、取り外した機体・部品・消耗記録をドックに保管する。庫内の移載は組立仕事に含め、保管した旧機の再出庫は扱わない。
* 設備は完成時にはドックに置く。結合機が積載し、建設した枠に設置して初めて動く。撤去・回収した同じ個体を再設置しても摩耗は戻らない。回収車・結合機の駆動部は部品表から同じ仕様で交換する。消耗率最大の部位を示し、二系統の回収車は左右一式を同時交換。部品を運ぶ別の機体、在庫、電力、工具の到達範囲を依頼15の保守と同様に検査する。交換品と等しい質量の旧部品を現地に残し、他の部位の消耗率は保持する。遠方・高所では保守できない場合がある。建設枠の設備の交換は撤去と別機の据付による。
* 補助電解炉、鋳造機、プリンタ、旋盤、ガラス炉は、それぞれ電解・鋳込み・造形・切削・ガラスの溶融段階に限り、同一の発注分を分担する。通電中の補助機の実効仕事率は作業電力 × 給電率 × 速度比、制御器の電力は別に必要。残る入力は熱に戻す。共通の浴やガラスが温まるまで進まず、追加の電子銃も同じ造形台の900 K制限に従う。鋳造機は流入した高温金属の顕熱も含めて各機の3.359 kWパネルに放熱。ほかの補助機は筐体に入力電力相当の放熱器を持つ仮定（必要能力の1〜1.5倍）。補助炉は共通浴の追加の電解区画であり、独自の休止時保温や別ロットの並列予約は扱わない。電極消耗は生産量に対する依頼21の合計で計上する。

### 機種ごとの部品表と補給

標準の設計選択は転がり軸受・固体潤滑・半導体。全機に減速機とモーター、転流器と位置センサー、機構部品一式、制御器、シール。回収車は駆動2組。表の焼結量は搭載品を引いた構造材・外装の質量で、大きい制御器を選ぶとその取付部の焼結材を減らす。地球製の比較質量は電解・鋳造合わせて260 kgの移載腕つき設備を190 kgと70 kgに配分した。設備質量・内訳の幅は概ね±25%、機器別の電力と基準寿命は表の0.5〜2倍を想定。地球製の寿命欄は比較基準で、実際の故障判定は依頼15に従う。

|機種|地球製 kg / h|月産仕様 kg|焼結 kg|月の材料 kg|輸入 kg|月産比率|補給効率 倍|作業 kW|専用部品|
|---|---:|---:|---:|---:|---:|---:|---:|---:|---|
|回収車|180 / 3,000|210|166.45|196.25|13.75|93.45%|13.09|0.5|月産車輪、カメラ、電池|
|結合機|60 / 2,500|78|62.45|74.35|3.65|95.32%|16.44|0.3|カメラ|
|コンベヤ|46 / 6,000|56|41.45|53.35|2.65|95.27%|17.36|0.5|共通品|
|巻線機|86 / 5,000|100|85.45|97.35|2.65|97.35%|32.45|1|共通品|
|旋盤|90 / 5,000|110|94.45|107.35|2.65|97.59%|33.96|1.5|月産工具|
|電解炉|190 / 3,000|215|186.45|198.35|16.65|92.26%|11.41|8|耐火材、電極|
|鋳造機|70 / 4,000|90|69.45|81.35|8.65|90.39%|8.09|2|耐火材|
|金属プリンタ|180 / 4,000|195|172.45|184.35|10.65|94.54%|16.90|3|電極|
|ガラス炉|150 / 3,000|174|152.45|164.35|9.65|94.45%|15.54|4|耐火材、ノズル|

* 速度比は 0.8 × モーター効率 × 減速機効率 × 指令係数。0.8（0.6〜0.9）は質量増と加工精度の余裕、指令係数は半導体1、B/C は0.92（0.7〜1）とする**仮定**。標準設計で地球製の0.58990倍、B/C で0.54270倍。機体・設備の寿命は駆動部と制御器の短い方を示し、標準では約818 h。回収車では実質量を車輪荷重に、駆動効率を牽引電力に反映。入門でも部品や電力の消費、予熱、質量は同じ。
* 月産比率は搭載した月の材料 kg / 完成質量 kg。補給効率は地球製の比較質量 / 機体に入った地球製部品の質量。試作残渣・予備品・電源・補給船や設備の初期搬入は含まない。13.09倍は回収車本体だけを比べた台数換算。個々の機体内で記録のない地球製部分は一式と表示する。
* 補給のビタミンは下表の箱単位で各24個まで。品目質量と容積は0.5〜2倍、価格と契約額は0.5〜2倍程度の想定。小物の保管・取扱い余裕を容積に含む。価格は標準の Cr で、入門の値引き・打上費・難度ごとの倍率は冒頭の表と共通。24個は一度に管理する在庫枠の仮定。

|品目|kg|m³|Cr|品目|kg|m³|Cr|
|---|---:|---:|---:|---|---:|---:|---:|
|軸受|0.5|0.002|2|半導体制御器|0.05|0.002|6|
|位置センサー|0.5|0.002|3|カメラ|1|0.004|4|
|陰極材|0.01|0.002|2|固体潤滑材|0.1|0.002|1|
|シール|0.5|0.002|2|耐火材|6|0.012|6|
|電極|8|0.020|7|表面処理剤|0.1|0.002|1|
|走行用電池|8|0.020|7|電力変換・転流器|1|0.004|4|

### 閉鎖率・倍加時間・契約

閉鎖率の境界は、同じ月面拠点に増設する**生産機械9機種を各1台**と定めた。輸送船・基地・発電・蓄電・配電・架台、共用のふるい・焼結炉・移載腕・押出機・組立台などを別に必要とする。基地を一からもう一つ建てる場合にはこの率を使えない。得点側の月産比率は、輸入累計と現に据え付けた月産材から計算する別の値である。

* 同型を何台作っても分母は 1,228 kg。機種ごとに最後に完成させた設計の月産質量を1台分だけ合算し、未製作品は0 kg。実走では 1,157.10 / 1,228 = 94.226%。残る70.90 kgは搭載する輸入品。例えばコンベヤにBを載せると半導体0.05 kgを省けるが、駆動器・位置検出・予熱・交換は必要。倉庫にあっても製作実績には数え、稼働能力には数えない。
* 倍加時間の指標は、9機種の原料供給に共通する**鉄電解の質量処理速度**。全工程を通した完成機の出荷速度は、採掘量・加工順・電力・補給待ちでも変わる。単炉の定格は 1,873 K の 8 kW から 0.836870 kW の炉壁損を引き、5.4 MJ/kg で割った 4.775420 kg/h。能力倍率は主炉1に摩耗限界前の設置済み月産炉の速度比を加える。増設後の予測日数は、初めて電解を指示してからの地球日数 / (能力倍率 − 1)。今までの増設ペースが継続する場合の直線外挿であり、蓄電枯渇や今後の補給は予測に含まない。増設前は未確定。
* 実測では同じ鉄電解が単炉定格の2倍以上を60秒連続して維持した最初の時刻を記録する。ごく短い端数通電を除くための仮定（試験窓30〜300秒）。さらに全量評価では60 kgを最初の高温処理開始から完了までの時間で割る。途中の冷却・再加熱・停止は分母に入る。初回の昇温は除く。全量で初めて2倍に達した日数も別に表示する。日数の起点はいずれも最初の電解指示。
* 6契約は実行結果で各1回支払う。入門では資金の谷を浅くするため標準の1.2倍。標準と現実は同じ額で、現実では当初予算・電力・故障や作業条件が異なる。部品がそろえば順序を変えることもでき、未達成の報酬は前借りできない。

|条件|入門 Cr|標準 Cr|現実 Cr|
|---|---:|---:|---:|
|初の月産モーターの負荷試験を完了|60|50|50|
|単管の増幅試験を完了|48|40|40|
|三極管の位置指令で試験軸を回す|90|75|75|
|月産質量が50%を超える回収車が実走|144|120|120|
|月面製の2基目の電解炉を据付|192|160|160|
|閉鎖率90%に到達|288|240|240|

### 標準構成からの実走

`node tests/machine-campaign.mjs intro --closure` の現実度を `standard`、`realistic` に替えて各1回。着陸時は標準の搭載品と既定の料金。依頼21・22の比較と同じく指示は現地で受信した段階から実行する。地球からの送信待ちや操作に人が要する時間は含めず、運搬・走行・充電・荷下ろし・補給便の飛行・建設はすべて世界時計で進める。材料・残高・時間の書換えや補助金の追加は行わない。

1. 通常の増車まで進め、中型便で電解・鋳造、押出機、旋盤を搬入。鉄を作りタイロッドまで加工する。小型便でガラス炉と駆動系の部品を運び、高電圧電解、ガラス、碍子、繊維、モーター、試験用の単管・Bを作る。
2. 金属プリンタは3便目。二組目の駆動と車輪を作って月産回収車を出庫し、実際に採掘物を搬入。増設した枠に月産電解炉を順に2基設置する。回収車は半導体、転がり軸受、固体潤滑仕様。標準・現実では追加の着陸位置を指定し、走路の干渉を避けた。
3. 主経路では60秒試験後に採掘を続け、4便目で残る品目を補給。Bを搭載するコンベヤ、結合機、巻線機、旋盤、鋳造機、プリンタ、ガラス炉を製造。標準・現実では走路が塞がれた際に別の回収車にも採掘を指示した。各工程で「初期予算 − 初期費用 ＋ 契約収入 ＋ サービス・計算売上 − 補給支出」を照合した。

工程ログは [入門](logs/machine23/intro.json)、[標準](logs/machine23/standard.json)、[現実](logs/machine23/realistic.json)。[負荷試験の結果](logs/machine23/endurance.json) は各経路の3基運転時から分岐した。以下では地球日を86,400秒とする。

#### 資金の推移

|段階|入門 Cr|標準 Cr|現実 Cr|
|---|---:|---:|---:|
|初回打上げ後|238.006|55.464|45.464|
|通常の増車|484.006|260.464|250.464|
|中型の金属設備便を発注|258.631|16.179|6.179|
|タイロッド完成|576.631|281.179|271.179|
|ガラス炉とビタミンを発注|376.756|66.893|56.893|
|初回モーター試験|538.756|201.893|191.893|
|初の増幅|586.756|241.893|231.893|
|Bによる駆動試験|676.756|316.893|306.893|
|プリンタを発注|542.431|171.607|161.607|
|月産回収車が走行|686.431|371.607|361.607|
|2基目の電解炉据付|974.431|531.607|521.607|
|3基で60秒試験|974.431|531.607|521.607|
|残りのビタミンを発注|787.856|331.321|321.321|
|ガラス炉完成・閉鎖率達成|1075.856|571.321|561.321|

#### 時間・電力・生産能力

経過は着陸基準。電力は記録時の母線需要 / 発電、電力量は着陸からの母線実消費と、そのうち金属・ガラス・機械工程に通電した累計。各段階の着手前からの合計で、最後の瞬間の電力と累計時間の積は電力量にならない。

|現実度|段階|経過 日|需要 / 発電 kW|母線 kWh|工程 kWh|残高 Cr|閉鎖率|電解能力|倍加 日|
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|
|入門|走行|17.42|1.36 / 10.00|1615.5|961.4|686.43|15.98%|1.000倍|未確定|
|入門|2基目|22.61|1.72 / 10.00|2176.3|1314.3|974.43|32.13%|1.590倍|31.81 予測|
|入門|3基試験|27.05|23.74 / 10.00|2601.3|1592.9|974.43|32.13%|2.180倍|23.21 実測|
|入門|9機種|52.27|2.49 / 10.00|5669.1|3878.7|1075.86|94.23%|2.180倍|23.21 実測|
|標準|走行|19.56|1.36 / 10.92|1684.0|961.5|371.61|15.98%|1.000倍|未確定|
|標準|2基目|24.92|1.72 / 10.92|2251.4|1314.5|531.61|32.13%|1.590倍|32.64 予測|
|標準|3基試験|29.32|23.73 / 10.92|2675.1|1592.2|531.61|32.13%|2.180倍|23.65 実測|
|標準|9機種|54.83|2.49 / 10.92|5760.2|3868.8|571.32|94.23%|2.180倍|23.65 実測|
|現実|走行|20.02|1.24 / 10.92|1675.3|962.9|361.61|15.98%|1.000倍|未確定|
|現実|2基目|25.42|1.66 / 10.92|2235.7|1315.9|521.61|32.13%|1.590倍|32.97 予測|
|現実|3基試験|29.82|23.67 / 10.92|2652.9|1593.4|521.61|32.13%|2.180倍|23.85 実測|
|現実|9機種|55.54|2.37 / 10.92|5682.6|3869.6|561.32|94.23%|2.180倍|23.85 実測|

単炉で実測 4.775420 kg/h。3基の60秒試験は 10.409413 kg/h、約2.18倍。供給不足分は蓄電池から出た。9機種製造時の得点側の月産比率は3現実度とも16.53%。

#### 蓄電量を変えた60 kg全量試験

`node tests/machine-endurance.mjs`。3基試験から分岐し、そのまま全量を処理。続いて車両を移し、中型便で電池3基、補修部品120 kg、焼結原料7 kgの合計427 kgを調達。結合機が追加の枠と32 kWhの電池を据え付ける。初期搭載分のコア1個を使い、母線から満充電まで待って再試験した。主経路の4便目以降と同時には実行していない。

|現実度|20 kWh時 kg/h・倍率|増設費 Cr|増設後残高 Cr|着陸から満充電 日|実容量 kWh|完了時残量 kWh|増設後 kg/h・倍率|全量の倍加 日|
|---|---:|---:|---:|---:|---:|---:|---:|---:|
|入門|4.801・1.005|235.018|739.414|31.22|112.000|32.53|10.409・2.180|27.67|
|標準|5.307・1.111|254.436|277.171|33.40|111.990|37.81|10.409・2.180|28.02|
|現実|5.325・1.115|254.436|267.171|33.89|111.900|38.06|10.409・2.180|28.21|

全量の倍加日数は初回電解指示からの実測。増設後はいずれも昇温後5.764時間、電解設備の投入電力量は128.695 kWh。全量を処理できても蓄電量を使い切れば同じ速度を維持できず、次の運転には再充電か電源増設が要る。

### 試験台と月産機の外観

配置と見え方は**仮定**。依頼19の材質、依頼21の移載腕・発光・車輪、依頼22の建設枠を使う。試験台は地球製電解設備に付属し、質量はその内数。着陸展開の7.66〜9秒、補給で導入した場合は据付の18〜98%で船尾の地上に伸びる。4本の支柱に各2個の調整脚を設け、地形面に8 mm食い込ませる。地上1 m付近のモーターと高さ約3 mまでの架を支える。伸縮と開閉の表示は既存の滑らかな補間で近似する。

* 試験台に残る代表1組を描く。外径約21 cmの固定子6極、回転子4極、露出した絶縁巻線、軸端と制動負荷。積層の線は約6.5〜6.7 mmおきの束、巻線は1極4束または10束にまとめた。損失の計算には実際の板厚と線長を使う。隣の32歯・16歯は一段分の見本で、検査ピンに載せたまま。単体試験では進捗 p に対して1,500p 回転、制御試験では指令で実際に進んだ回転数を表示する。高速のため表示間隔によって静止・逆転して見える。
* 架の外周40 mmを配線・取付用に空け、残りを標準25列×19段、省電力17列×14段に等分し各区画の中心に1本ずつ置く。組立中は全本数×進捗の整数部まで実装する。真空に開いた碍子・陽極・格子・遮塵板と陰極を、架ごとにまとめて描画する。予熱は全管、制御試験中は標準475本、B・Cは203本だけ光る。停止・給電断では消灯する。色は予熱進捗で300 Kから設計温度まで直線補間し、依頼21の650・550・450 nmの放射輝度を使う。余熱の残り方は省略。赤熱部はヒーターを含めて約11×8 mmに強調し、実効透過率は直視0.75（0.5〜1）、遮塵板への反射0.046（0.01〜0.1）と仮定した。熱電子放出面積や電力の計算には使わない。
* 電解炉など7種の設備は約0.92 m角の台枠に載せ、上端0.735 mの共通の吊り金具を結合機がつかむ。投入を確定した部品は最初の焼結工程の10%までに試験台から回収する。設備の覆いは組立の18%までに閉まり、結合機の把持工程の20%までに開く。庫内の移動、他の在庫、機体内部の制御器は省略。月産回収車は折板の荷箱、斜材、板リム、月産結合機は段付き台車で区別する。接地点、カメラ、腕と把持位置は既存機と共有する。

手計算と描画検査は `tests/machine-view-physics.mjs` と `tests/machine-view.mjs`。入門の実走保存から `node tests/machine-scenes.mjs` で撮影用に分岐し、QA版で `python tests/machine-shots.py` から `tests/shot.py` を呼ぶ。Bの昼・夜はともに制御開始21秒後の同じ視点。夜は組立を中断し、試験台上空5.1 mでも日照がゼロになる時期に再開した。標準架はその後の同じ夜に別途組み立てた。車両2台も実際に並ぶ位置まで移動させた。撮影のための待機・移動は実走表に含めない。

[モーターと歯車](logs/machine23/motor.png) · [省電力架・昼](logs/machine23/rack-day.png) · [同じ架・夜](logs/machine23/rack-night.png) · [標準架・夜](logs/machine23/rack-full.png) · [地球製と月産の回収車](logs/machine23/pair.png) · [2基目の炉](logs/machine23/furnace.png)

[回収車の部品表](logs/machine23/bill.png) · [電解炉の部品表](logs/machine23/factory-bill.png) · [設計選択](logs/machine23/machine-planning.png) · [駆動系の工程](logs/machine23/drive-flow.png) · [三極管の工程](logs/machine23/triode-flow.png) · [倍加の予測](logs/machine23/unlocks-estimate.png) · [解放の見取り図](logs/machine23/unlocks-closure.png)

### 依頼23の検査と回収車の近景

* `tests/physics.mjs` から駆動・電子・複製指標と描画幾何の手計算を読み込む。`tests/run.mjs` から在庫と入出力質量、空き枠、達成条件、給電・放熱・起動・摩耗・交換、保存復帰・早送り・30 Hz、積載物の据付と回収、日英画面と描画を検査した。9機種 × 軸受2種 × 歯面4種 × 制御器3種の216通りで部品表を照合。主経路の熱収支は、累積電気入力から電池への蓄積・電解化学エネルギー・放射積分・炉と造形台の蓄熱増分を引き、試験時と全機種完成時の残差が0.1 J未満であることを検査した。
* `npm test`（PowerShell では `npm.cmd test`）、`node build.mjs`、`node build.mjs --qa`、環境変数 `PW_CHANNEL=msedge` で `python tests/browser.py` を実行。`python tests/machine-ui-shots.py` は同じく `tests/shot.py` を使い、文字倍率130%で幅320、390、844、1280 pxの操作・表示を検査。撮影した画像を目視確認した。
* 依頼22と同じ `tests/hardware-worlds.mjs` と `tests/hardware-performance.py`。Edge 159.0.4402.55、RTX 5060 Ti、高画質、1280 × 720、Worker有効。初期車の採取指示から390 tick、距離2.83 m、等速、冒頭15フレームを除く60点。変更後は版21で試験状態を作り直した。記録は[変更前](logs/perf23/control/before-high.md)、[変更後](logs/perf23/release/after-high.md)、[再測定](logs/perf23/release/repeat-high.md)。

|測定項目|変更前|変更後|再測定|
|---|---:|---:|---:|
|フレーム間隔 中央値 ms|16.70|16.70|16.70|
|フレーム間隔 p95 ms|16.80|16.80|16.80|
|主スレッド描画 p95 ms|9.3|11.8|9.6|
|Worker 物理 p95 ms|0.9|1.6|1.0|
|静止時 GPU 中央値 ms|1.610|1.619|1.618|
|描画回数 / 三角形数|278 / 2,607,059|278 / 2,607,059|278 / 2,607,059|

この条件でフレーム間隔の悪化は観測されなかった。変更後の1回目は総合検査と実走も動いており、主スレッド描画とWorker処理のp95が増えた。再測定でも処理時間には小差が残る。対象は依頼19以来の地球製回収車の近景で、三極管架や月産機が多数並ぶ場面の値は含まない。

## 依頼24　越冬設備の物理と調達

### 再生型燃料電池、溶融蓄熱槽と遠隔発電塔

以下は実在する製品の仕様ではなく、ゲーム内の設計仮定。調達価格、搭載上限、容積と質量は上の Optional item 表に示す。地球で組立済みの初便機器は船体ソケットに固定し、補給分は既存の回収車で運び、ドックで車載アームが据え付ける。容器の中身は初期値ゼロで、質量は水・ガスと槽内の砂を含めて船体荷重に加える。地上に貯めた原料と重複しない。貯蔵の運転は初期状態で停止。プレイヤーが「充填」「放出」「両方」を選んだ場合だけ、指定した回路の時間割の範囲で動く。蓄電池より手前の母線で余剰または不足を測る。充填時はガス系、蓄熱系の順、放出時は保温の熱、燃料電池の発電の順。同時に充放電しない。予備電池に優先して電力を残すには充填を止める。残量が尽きる直前まで定格を保ち、最後の1刻みで部分供給する。

#### 水と電気

- 地球製の一式80 kgは可逆スタック32 kg（膜・触媒・電極）、乾燥と圧縮20 kg、氷処理部・配管・熱交換器・電力変換と制御器28 kgと仮定。電解側4 kW、発電側2 kW。設備内の移送は専用給送器が行い、駆動電力は所要エネルギーに含める。既存の氷の回収箱を共用する。酸素抽出装置が採氷側に切り替わっている間は抽出装置が箱を占有する。販売用や酸化物由来の酸素と水素を閉回路に導入したり、二重に売上・製造量に数えたりしない。供給用の極低温タンク・液化工程とは独立。
- 水1 kgにつき、初回は依頼13と同じ氷の加熱・融解・精製5 MJ、以後は循環水を使用。電解と圧縮に20 MJ/kg（仮定、既存の氷電解と同じ総量）を与えてH₂ 1/9 kgとO₂ 8/9 kgに変える。両者は常に化学量論比なので合計の kg を状態として保持する。電解・圧縮と融解は4 kWを分け合う。水・原料は計算区間の初めに存在した分だけ使える。
- 液水に戻るときの反応熱は高位発熱量を丸めて16 MJ/kg水換算と仮定。電解で20 − 16 = 4 MJ/kgを放熱。放電時のパージでガス質量の0.5%を同じ比率で逃がし、残り99.5%を液水に戻す。停止保管中の漏れはゼロと仮定。総合の正味往復効率ηは0.48（感度0.40〜0.55）。放電で20η MJ/kgを母線に戻し、16 × 0.995 − 20η MJ/kgを熱として失う。パージ分0.08 MJ/kgは未反応のまま系外へ出る。初回の融解費は往復効率に含まない。例として18 kgの氷から25 kWhで水を得て100 kWhで電解し、発電48 kWhと水17.91 kgが戻る。電解・放電で捨てる熱は計51.6 kWh、パージは0.09 kg、化学エネルギー0.4 kWh相当。
- プレイヤーが排熱回収弁を開いた場合、発電時の熱の60%までを保温に使えると仮定。電気負荷の不足D、残った保温需要H、発電1 kWあたり利用可能な熱a kWとすると、P + min(H, aP) = D を満たす P = max(D − H, D/(1 + a)) を要求する。貯蔵量と定格で制限し、実際に発生した熱だけを保温に充てる。電解・発電ともに、扉の放熱板で生産設備が使わない能力に総排熱が収まる範囲が上限（回収弁を閉じても排熱できる定格を仮定）。低温停止時の始動過渡・凍結・膜寿命は個別には模擬しない。

#### 30 MPaの貯蔵と永久影の比較

1組65 kg、梱包0.20 m³の専用高圧容器と循環水袋を想定。300 Kで水素2 kgに95 L、酸素16 kgに46 L、水18 kgに18 L、残り41 Lは支持・耐圧・弁に使う仮定。薄肉球で殻質量を 1.5 p V ρ / σ とし、複合材の実効密度1,600 kg/m³、許容応力240 MPaと仮定すると水素殻28.5 kg、酸素殻13.8 kg、ライナー・弁・水袋・支持部は合計22.7 kg。安全設計用の値ではない。船内を300 Kで一定とした圧力計算で、電力停止時の気体の熱過渡は省略。

永久影の低温を使った別設計の目安も計算できる。水素の圧縮係数を一定と仮定すると、固定容積では p = 30 T / 300 MPa、固定圧なら V = 95 T / 300 L。既存の暗時平衡温度78.06 Kでは水素だけで7.81 MPaまたは24.72 L、理想化した殻は7.42 kgとなり、約21.1 kgの軽量化の余地がある。酸素の相変化を同式で外挿しない。冷却装置、採氷地点までの配管、地表との熱抵抗、再加温時の昇圧を無視した比較であり、基地内の貯蔵にこの軽量化を与えない。

#### 砂の顕熱と潜熱

地球製75 kgの槽（仮定、耐火材・断熱材・抵抗ヒーター・給砂機・熱交換器）にふるい残渣120 kgを入れる。酸素抽出装置が乾式原料を使う間は投入できない。0.5 kWの給砂・予熱に0.25 MJ/kg（約80 Kから300 Kまでの加熱約0.20 MJ/kgと搬送・損失）を使い、満量から4 kWで蓄熱。比熱は焼結材と同じ900 J/(kg K)、融点1,500 K、融解熱360 kJ/kgの単純化した相変化を仮定。300 Kを基準に顕熱36 kWh、融解中は温度一定で潜熱12 kWh、合計48 kWh。失熱は1時間あたり蓄熱量の0.5%相当で各区間の初期値から計算。保温回路へ最大1 kWの熱だけを送り、電気に戻す機能はない。感度倍率0.5〜1.5は槽の失熱と焼結ブロックの開口部からの放射に掛ける。既存のブロックから隣接セルへの熱移動はそのまま。

#### 月産の発電塔

回収車01が、依頼22の月産追尾翼1基（100 mの月産アルミ対線込み）、月産金属梁4本の張り出し脚、1 m単位の金属柱1〜10本、追加の月産対線0〜6巻を積む。最大190.2 kgで既存の積載上限200 kgに収まる。柱と梁は1本10 kg。支柱の差し込みを補助するジャッキと端子は架台に含め、駆動は回収車のアームから取る仮定。設置可能な遠隔域は東西±610 m、南へ32〜610 m（基地内のレール建設域、近距離の配車域と境界での干渉を避ける作業空間の仮定）。各脚先1 m位置と中心の標高差が0.2 mまでの調整式脚を仮定し、地面は削らない。部材応力・座屈・着陸噴流での倒壊は遠隔塔では未評価。

車両の速度、アームの速度、電力、電池と停車は既存の規則。南を向いて塔の北2 mから荷下ろしする。積込み1往復、脚の設置4往復、柱1本につき1往復、追尾翼展開・接続3往復を仮定。1往復の基準は既存の荷役4作業単位で、標準・現実は80秒、入門は4秒。給電のある間だけ進む。配線は走行軌跡に沿って約0.2 m間隔で地表の高低差込みの距離を積算し、最後の車両から塔までの線、両端余裕4 mと上りの柱長＋1.94 mも必要。線が尽きた場合はその場で停止し、プレイヤーによる巻き戻し・帰還指示が必要。抵抗は余長を含む全巻数で計算。翼の中心高は地面＋柱長＋従来の1.94 m。年日照の目安はこの高さの地形遮蔽を1時間ごとに評価し、運転時は船体・周辺設備・他の翼による遮蔽も含める。追尾翼の被ばく、熱サイクル、摩耗および損傷は依頼22と同じ計算で、遠隔高所での整備は未実装。効率感度は初期セル効率3〜6%、劣化感度は線量と熱サイクルによる指数の倍率0.5〜1.5と仮定する。

遠隔原子炉が運転中の塔の直接線量は、炉中心（仮定、既存の炉高の半分、地上0.4 m）と翼中心の標高差を含む直線距離を従来の逆二乗則に代入する。遮蔽土は全方位で従来の等価厚と仮定し、高所へ向かう線の遮蔽漏れ、地形散乱は未評価。宇宙線は基地の無遮蔽受光面と同じ。故障中の回収車には敷設を新規に指示できない。

手計算は `tests/plant24-physics.mjs`、荷役・電力・熱と質量の収支・保存再開は `tests/plant24.mjs`。実際の初便と採掘から塔の製造・敷設までの実走は `node tests/tower24-flight.mjs`。撮影用の `--fixture` に限ってドックの在庫を補う。

## 依頼24　南極の実地形と冬の日照

既定地を南緯 89.295774°、西経 113.924350°、標高 +1,670.5 m の尾根 A に移した。従来の架空の尾根（南緯 89.5°、西経約 49.91°）での数値は旧版の試験記録。新しい [敷地調査報告](tools/terrain/REPORT.md) に候補の比較、方位と距離の標本間隔、地図の精度、旧値との比較、採氷の実走値をまとめた。

**出典**は NASA LRO / LOLA、PDS LRO-L-LOLA-4-GDR-V1.0、`LDEM_875S_20M` と同梱ラベル。球半径 1,737,400 m、20 m 格子、標高刻み 0.5 m。極平射図法の投影面で極から (−19,520, −8,660) m が A。東経 λ = atan2(X,Y)、緯度 φ = −π/2 + 2 atan(hypot(X,Y)/(2R))。極に接する南東の画素は +1,288.5 m、4 画素の角で双線形補間した極は +1,290.125 m。極から 12 km 以内の最低点は −2,872.5 m。高低差約 4.16 km は記憶上のシャクルトンの深さ約 4 km と同程度。低い受光点の年平均可視率は 3 候補中最高 69.46% で、一部の尾根で約 8 割という記憶には届かない。いずれも外部未確認。

|候補|南緯 / 西経|年平均可視率|最長連続日陰|地球見通し率|氷への経路 / 最大勾配|
|---|---|---:|---:|---:|---:|
|A 尾根（実走）|89.295774° / 113.924350°|58.57%|364.75 h|52.75%|313.59 m / 14.38%|
|B 高い尾根|89.460516° / 137.080765°|69.46%|274.25 h|58.21%|521.72 m / 19.997%|
|C 西の支尾根|89.266209° / 113.016013°|50.73%|438.58 h|62.47%|227.28 m / 16.41%|

表は微地形を重ねる前の標高格子（DEM）。基準点は荷室の高さ 0.30 m、地球通信は高さ 1.75 m。半径 9 m の着陸面を元の隣接 4 画素が同高の場所から選び、標高を平らに加工しない。選定範囲を南緯 89.23〜89.75°、標高 700 m 以上、地球見通し率 50% 以上、補給・原子炉の両方に向かう勾配 20% 以下と仮定。B の走路は通行限界に迫り、C は A より冬の日陰が約 74 時間長いため、勾配に最も余裕がある A を採用した。飛行では着陸時に選定した経度が軌道の子午線に来る初期回転位相を仮定。飛行中の慣性座標と地上の簡易秤動暦は厳密には連続しない。

**格子・地平線の近似**。近景は元の 20 m 格子 300 × 300 画素、遠景は 200 m 格子 126 × 126 画素。局所の東北成分を投影面へ回転し双線形補間する。外縁 200 m で粗格子につなぐ。影は視点との標高差 h、距離 d に対して atan(max[h/d − d/(2R)])。2 km までは従来の 0.5° 刻みで地形改変を反映する。遠方は前処理で 1.8 km 以遠の元格子を調べ、±1.2 km の 150 m 間隔の観測格子、方位 1° ごとに相対高 −60 m と +40 m での最高視線を保持する。実際の高さで 2 本を評価し、高い方を方位・観測位置で補間する。傾きの刻み 1/32,768、逆距離の刻み 1/(255 × 1,800) m⁻¹ と仮定。細い峰と中間の高さでだけ効く峰を見落とし得る。南緯 87.5° より遠い山の影は入らない。境界までの 54.47〜97.18 km で曲率による沈み込み d²/(2R) は 854〜2,718 m（0.90〜1.60°）。直近の境界で基地より 2 km 高い山なら高度 1.21° まで隠し得る。

**日照**。赤緯振幅を依頼値 1.54° とし、年と朔望月は既存の暦。仰角から地平角を引き視半径 0.2666° で割った f を ±1 に制限する。等輝度の円盤と直線状の遮蔽を仮定し、見える面積率を (acos(−f) + f√(1−f²))/π とする。比較地図は地表 0 m、±640 m を 10 m 間隔で補間、120 方位、年 8,766 回の毎時中央で計算。永久影は北から東回りの各方位 α で、地平角が夏至の太陽上端を超える場所。a = cosφ cosα、b = −sinφ として上端の最高仰角は atan2(a,b) + asin(sin(1.54°)/hypot(a,b)) + 0.2666°。長期の極軸変化は省略した。

**20 m 未満の起伏、小クレーター、岩は作り物**。旧来の基地近傍の微地形を残す。遠方の永久影 (168, −244) m では DEM の勾配をそのまま使う。近場は鏡からの視線が通る (24, −11) m に半径 9.9 m、深さ 1.32525 m の穴を仮定。中心距離 1.3〜2.3 m で切り込みの傾きを 0 から 0.171 に増やし、9.2〜9.9 m で 0 に戻す。積分した深さは 0.171 × (0.5 + 6.9 + 0.35) m。両地点とも氷は仮定。従来の含氷率式を半径 5 m と 3 m で使い、境界の最後の 1 m でゼロにする。遠方までの直線距離は旧 50.48 m から 296.24 m、車庫からの初期経路は約 310.40 m。近い穴は直線 26.40 m。現実の初期車で両地点への往復と氷の搬入を確認した。

微地形を重ねた実走基準点の平均可視率は年 48.10%（旧 48.72%）。着陸時の太陽高度は 2.15°、最初の連続日陰は 181.62 h（旧 103.48 h）。年間最長は 300 秒標本で 514.75 h。従来の毎時の越冬計算は 638 h から 515 h となり、標準装備で発電ゼロ・満充電 20 kWh を仮定した不足は 527.12 kWh。「太陽光重視」の初期配置での年の地球直接見通し率は 55.06% から 52.79% へ変わった。高さや局所的な遮蔽が異なるため、地図の地表、候補表、実走の受光器は異なる値を示す。

前処理は [再生成の手順](tools/terrain/README.md) に従い、`python tools/terrain/prepare.py --check` で生成データ 1,204,383 バイトの一致を確認した。式と走路の検査は `tests/terrain24-physics.mjs`、`tests/terrain24.mjs`、`tests/polar.mjs` を参照。

## 依頼24　公開課題「原子炉なしで冬を越す」

飛行計画の「着陸後の見通し」から地図、越冬の試算、比較、感度、記録の読込を利用できる。着陸後は「電力」または「目標と解放」から公開課題へ進む。入門・標準・現実のいずれでも挑戦できる。遊び方に特定の解は組み込まない。実走例と失敗は [越冬試験報告](tools/terrain/WINTER.md) に分けて掲載した。

### 記録と判定

以下はゲームで測るための**仮定**。プレイヤーが計測を指示した時点から 365.25 地球日（8,766 h、30 Hz で 946,728,000 tick）。着陸時を T+0 とし、どの季節に始めても 1 周する。開始以前に作った設備と備蓄を使える。成績は実走が終わってから判定し、停止直後も最後まで記録する。

1. 生存。原子炉の運転時間ゼロ、転倒なし、基地の受信回路に常時全量給電、セルがある場合は保温回路を有効にし必要量を供給する。初便の炉を省くか、入門の船内炉を停止、遠隔炉は未起動または停止しておく。出力線の遮断だけでは稼働中の炉を除外できない。既存の熱モデルに設備ごとの凍結破壊温度や耐久時間の裏付けがないため、**必要な保温の途絶をその時点で未達**とする保守的な代理判定。これだけで機器を削除したり、保護運転に切り替えたりしない。
2. 通信は受信回路に全量給電され、実効回線速度が正の時間が 1 年の各 12 等分区間にあること。地球の出没やフレアを許す。通信障害を無効にした設定では基地受電中を通信可能と数える。実際に送ったビット数の評価はしない。
3. 生産は生存に加え、全区間でふるい、焼結、組立、抽出、金属・ガラス加工の有効仕事が合計 1 kWh 以上。電解蓄電や待機電力は含めない。拡大はさらに、各区間の末にセル枠、完成発電塔、回収車の個数の合計が直前の区間末（最初は開始時点）より多いこと。どちらも区間内の休止を許す。

通常の一時停止や倍率変更は従来どおり。計測中に「通知で止めずに年末まで早送り」を選ぶと、その操作に限り目標 1,000,000 倍で通知停止を省き、記録の終端で通常速に戻す。実効倍率は計算能力と機械動作に依存する。進むのは実走の時計で、消費や摩耗、通信待ちを省かない。地球管制は回線が復旧し最終報告が届いてから結果を表示する。次の記録を始めると直前の計測を置き換える。

### 試算の条件と単位

- 年間試算は世界を複製し、追加注文をせず実走と同じ `advanceTicks` を進める。開始時点で予約済みの仕事、故障、地形改変、蓄熱、配電優先順位、乱数系列を保持する。地球管制だけで見積もる場合は最終受信状態と着陸前の地形から復元する。受け取っていない地形改変や予約、測位誤差のため、月面の状態を直接使った試算とは差がある。入門など地上の完全な状態から始める場合と記録の再現ではこの制限はない。
- 実走・年間試算は 30 Hz の運動と、既存の区間積分を使う。気象の区間は最長 60 秒。太陽円盤の一部が見える時に区間両端で可視率の差が 0.02 を超える場合は区間幅の 1/60 に細分し、日照有無が変わる境界は 1 tick まで二分探索する。微小な変化を毎秒追う費用を抑える数値近似。記録計は同一区間内で経過した部分を区間開始時点から計算し直し、途中保存や表示フレームで二重計上しない。
- 区間時間 h = tick 差 / 108,000。発電、消費、未供給はそれぞれ発電 kW × h、要求 kW × 給電率 × h、要求 kW × (1 − 給電率) × h。発電は燃料電池を含むバスへの出力で、消費は蓄電用電解なども含む。余剰の切捨てがあるため年合計の差だけでは冬を判定できない。停止中の負荷は要求に算入しない。最初の不足は優先度の低い回路も含む。最初の失敗は別に保持する。日平均電力は当日と前日の積算量の差を経過時間で割る。各日・各区間は境界を越えた最初の物理積分の終了時に採る（最後は年末で切る）。温度曲線は基地地表、蓄えは電池、ガスの発電換算、砂の蓄熱量。
- 比較表は開始時の契約台帳と同じ定義。質量は地球から搬入した貨物累計＋設備等に組み込んだ月産質量。遊離した砂、氷、循環水やガスは在庫として別計上し、構造物の月産率には含めない。費用は初便と追加支出の累計、余裕は最低電池残量、不足が出た場合は未供給電力量の負値。試算だけでは成績を得られない。
- 感度は月産セル効率 3、3.75、4.5、5.25、6%、往復効率 40、44、48、51.5、55%、劣化と蓄熱損失はそれぞれ 0.5、0.75、1、1.25、1.5 倍を仮定。2 軸を動かし残りを固定する。25 点の図では配置を固定し、車両の移動、建設、新規搬入、新規故障を省き、気象区間を最大 30 分とする。月産セルは線量・熱サイクルによる出力変化を含める。色は必須回路の中断の有無、赤みの強さは図中の最大不足に対する不足比の平方根、数値は全回路の未供給 kWh。各点を選ぶと通常の年間試算で詳細を確認できる。鋭い境界や故障のある案は結果が変わり得る。設定値は実走に送らない。

### 保存と再現

保存形式を **v21 から v22** に上げた。地形と座標系、冬季設備、炉停止、計測開始状態と操作列の追加による。保存キーは `lrfs22.`、旧データは残し、異なる地形への自動移行はしない。ゲームは 0.10.0-beta.1 の依頼 24 版。単一の Markdown に部品、質量、電力、温度、12 区間の実績と、再計算用 JSON（形式 `LRFS-winter-1`）を収録する。敷地、版、現実度の全設定、種、仮定、開始時の世界、記録中の指示と操縦の変化を tick 付きで保存する。地球の画面描画用の受信待ちデータと前回の計測を除く。別の Worker で再計算して比較欄に追加し、進行中の基地は変更しない。時刻、入力の版、成績の自己整合性を検査する。同一環境では完全一致を検査し、実行系による超越関数の末尾差に備えて時刻以外の数値の絶対差が 10⁻⁸ 以下の一致を別表示する。記録は署名付きの競技証明ではない。巨大な世界や長時間の手動操作はブラウザーの保存容量を超え得る。

### 描画上の仮定

接地は物理の地面に従う。広角・遠景は r = max(|x|, |y|) とし、半幅 768 m から外周 6,400 m まで曲率沈下 d²/(2R) × (1 − (768/r)²) を表示上の近似とする。広角表示距離 60 m 超では光沢・拡散用の地表法線を ±10 m で平均し、近くの微地形と改変済み地表を保つ。岩の表示は半径 11〜19 m で縮小する。塔は 4 方向に 1 m の支持脚、0.12 m 角の柱、伸長行程の 74% で柱を伸ばし残りで翼を展開する表示。船体機器は燃料電池・タンク 0.80 × 0.50 × 0.50 m、蓄熱槽 0.80 × 0.60 × 0.50 m の艤装表示、圧力計の針は各組の均等充填を仮定した充填率。実在機の設計図や耐圧評価ではない。

<a id="controls25"></a>

## 依頼25　鉄心を決めるのは電解条件と材料試験

**実績あり**　地上の電磁鋼板は通常 Si 約 3.2 質量% 以下。6.5% 級では脆性が問題になり、通常の冷間圧延をそのまま適用できない。背景は [作業ツリー内の先行調査](research/next-computing-elements/prior-work.html)。磁気回路の式は [検討メモ](research/next-computing-elements/astra-opinion.md) と [磁気記憶の計算](research/lunar-triode-lowpower/magnet.md) に基づく。月の電解物に対する歩留まり、保磁力、反転時間の実績値はない。以下の工程と物性の数値はすべて **仮定**。幅は設計の検討範囲で、信頼区間ではない。

### 別取り、混合と非圧延の工程

依頼21の 60 kg 電解を使う。通常の Fe 品位 14% では Fe 7.14 kg と Si 0.60 kg が溶湯になり、Si は 7.752%。これを通常の薄板圧延には送れない。厚い板、棒、線を作る熱間成形そのものの成否は依頼21の仮定を引き継ぐ。今回は鉄心の工程だけを変更した。

* **低 Si 電解**では還元を早く打ち切り、Fe 回収率 70%（55〜80%）、Si は投入土の 0.15%（0.05〜0.30%）と仮定。原料の Fe 品位を f 質量% とすると Fe は 60 × f/100 × 0.70 kg、Si は 0.09 kg。酸素は Fe × 16/56 + Si × 32/28 kg、残りをスラグにする。標準品位で Fe 5.88、Si 0.09、酸素 1.78286、スラグ 52.24714 kg。地球製電解炉の別の陰極で回収し、炉内に残る通常の溶湯とは混ぜず冷却・凝固させてドックへ運ぶ。電力 6 MJ/kg（4〜9）、加熱 30%、電解 45%、残りは電源等の損失。初期昇温と保温は別払い。合金の持出し熱も炉の放熱板へ渡す。陽極消耗は通常電解と同じ 1/120。
* **混合**は低 Si 鋳塊と通常の溶湯を 4 対 1 の質量比で調合。標準品位で 2.756% Si。鋳塊の再融解 1.8 MJ/kg、鋳造 0.35 MJ/kg、砂型 1 個、温間圧延 1 MJ/kg。高 Si 原料の比率を上げれば割れが増える。**急冷鋳造**は通常の溶湯を薄い分割型に注ぎ、切削前に焼結器を使い応力を緩和する加熱 0.9 MJ/kg（0.5〜1.5）を行う。冷却は炉の放熱限界に従う。局所の急冷速度や型の耐久性は未計算。**粉末焼結**では板を粉砕 0.45 MJ/kg、圧粉・焼結 1.5 MJ/kg。各工程の設備・切削・放熱・電力は依頼21と同じ。電解炉付属の移載腕が材料を搬入し、炉の制御器が指示された 1 工程を実行する。

鉄心の Si 質量% を s、加工時の割れによる不良質量率を c とし、c = 基礎割れ率 + 傾き × max(0, s − 3.2) を 0〜1 に制限。必要合金は 4.4/(1−c) kg、0.95 以上は加工不能。4 kg の鉄心素材を取り、割れと切削分を切りくずへ戻す。圧延等に必要な電力量は素材投入量に比例。実効板厚 d = d₀(1+c) mm。割れが多いほど薄肉部を取りにくいと仮定し、粉末では粒界を越えて渦電流が回る等価厚を使う。u は残留ひずみや粒界の影響をまとめた無次元の指標。d₀ は表の 0.7〜1.5 倍、u と基礎割れ率と傾きは 0.5〜2 倍の検討幅を仮定。

|工法|d₀ mm|u|基礎割れ率|傾き / Si 1ポイント|Fe 14% での投入 kg|割れ率|
|---|---:|---:|---:|---:|---:|---:|
|低 Si 鋳塊の圧延|0.30|0.14|0.025|0.27|4.513|2.50%|
|混合・温間圧延|0.58|0.28|0.040|0.18|4.583|4.00%|
|急冷鋳造・加熱|1.00|0.20|0.045|0.011|4.862|9.51%|
|粉末焼結|0.70|0.92|0.035|0.006|4.692|6.23%|

Si は投入前に確定する。溶湯中から Si を精製すればその分減り、鋳塊、板、棒、線、低 Si 鋳塊、切りくずはそれぞれの在庫で質量加重平均を取る。切りくずの再溶解では Si も溶湯に戻す。鉄心素材と完成モーターは先入れ先出しで個体の由来を保持。保守で交換すれば交換品の性能に変わる。測定前に別の品位の原料が来ても、製造済みの個体は変わらない。

### 鉄損、材料試験、記憶への適否

x = |s − 3.2| とする。以下は組成依存を試すための仮定。比抵抗 ρ = (2.4 + 0.55s + 1.3u) × 10⁻⁷ Ω m、保磁力 Hc = 29 + 5x + 17u + 30c A/m、角形比 q = 0.90 − 0.20u − 0.02x − 0.4c（0〜1）、インダクタンス変化の倍率 K = 0.8 + 0.25q − 0.35c（0.6〜1）。上の 4 工程で採掘層の Fe 12.5〜16.5% を使うと、概ね ρ は 3〜9 × 10⁻⁷、Hc は 35〜74、q は 0.58〜0.84。係数ごとの感度は各 ±30% 程度を想定。実装は同じ初期状態と加工条件に同じ結果を返す。結果の当たり外れを抽選しない。

モーターの ΔL は従来の 6 mH に K を掛け、渦電流損には d と ρ、ヒステリシス損には従来値に Hc/40 を掛けて使う。100 Hz、1.1 T の単位質量あたり損失は π²(110d × 10⁻³)²/(6ρ × 7800) + 6 Hc/40 W/kg。巻線・軸受・定常放熱と絶縁劣化は依頼23を踏襲。2 基の回収車では軸出力の和を入力の和で割り、短い方の寿命で交換する。表は Fe 14%、1,500 rpm、24 A、軸受は左が転がり、右がすべり。

|鉄心|入力 W|軸出力 W|効率 %|渦電流損 W|履歴損 W|温度 K|モーター寿命 h|
|---|---:|---:|---:|---:|---:|---:|---:|
|依頼23の基準|646.45|500.4 / 476.4|77.41 / 73.70|29.40|24.00|371.5 / 381.3|818.1 / 128.8|
|低 Si 圧延|619.35|499.5 / 475.5|80.65 / 76.78|2.83|24.36|360.3 / 370.6|1084.9 / 139.1|
|混合・温間圧延|619.26|495.6 / 471.6|80.04 / 76.16|8.68|22.31|362.0 / 372.2|1049.3 / 138.0|
|急冷鋳造|619.34|474.2 / 450.2|76.57 / 72.69|17.68|34.81|371.1 / 380.9|827.9 / 129.3|
|粉末焼結|604.57|463.2 / 439.2|76.61 / 72.64|7.18|41.56|369.6 / 379.4|868.0 / 131.1|

**材料試験**　地球製 8 kg の磁気試験設備を回収車で搬入。1 組 4 kg の素材から切削機で環状試料 3 個を切り出す。加工は 1.5 kW、0.45 MJ/kg、計測は専用の励磁・検出巻線と計測器込みで 120 W × 180 s（仮定 60〜240 W、1〜6 分）。試験終了時に初めて Hc、q、鉄損、反転波形と判定が確定表示される。合格なら 24 g を同じ組の制御架 1 台に使い、残りは切りくずになる。不合格なら全量が切りくず。取り違えを避けるため試験済みの組を載せる治具は 1 組分と仮定。

平均径 24 mm、駆動 100 巻、44 mA なら H ≈ 58.36 A/m。H ≤ Hc、q < 0.60、反転時間 > 50 ms、検出積分 < 0.30 V·ms のいずれかで不適合。残りは 80 mV 以上ならパルスで、未満なら積分で読み取る。標準品位で低 Si 圧延は 197 mV、混合は 76.5 mV、急冷と粉末は不適合。Fe 12.5% では同じ混合工程でもパルスが使え、Fe 16.5% では急冷品を積分で読める試算。いずれも未実証の月産材に対する仮定で、地上のフェライトの保証値を転用していない。手計算は `tests/steel-physics.mjs`、実在庫・停電・測定・再溶解・保存再開の検査は `tests/steel.mjs`。

### 依頼25　標準初便からの制御機器の実走

`node tests/control-campaign.mjs intro` の末尾を `standard`、`realistic` に替えて再現できる。3 件とも標準の初便から開始し、在庫や所持金の書き換えをしていない。依頼21・23の実走と同様、表の時刻は月面で受理した操作列による。現実でも電波の往復や地球側の判断待ち時間を加えていない。ゲーム内での最速記録ではない。

1. 最初の回収車を複製し、中型便の電解炉・押出機・切削機でタイロッドまで製作。小型便にガラス炉、材料試験設備、軸受、転流器、地球製チップ 3 個、フェライト 1 組、インバータ、カメラ、固体潤滑、シール、電池を積む。遠隔配置のときはこの小型便の着陸先を (−8, −16) m に指定。既定の遠隔地点を使った試行では 1 号車が 2 回目の集荷に向かう途中で停止した。
2. 高電圧電解、ガラス、繊維を経て差動変圧器とレゾルバを 2 組製造。鉄接点の保持型継電器を基地の焼結炉に配線し、投入後に非常停止を有効化。高さ 1.18 m のセルの製作を指示すると 8 kW で遮断した。非常停止を解除した後も開路を保持したまま、独立した金属回路で低 Si 圧延モーター、三極管架 B、フェライト 3 ビット架を試験した。
3. 次の小型便は電子ビーム造形機。遠隔配置では (18, −40) m に着陸する。地球製インバータを使う磁気増幅器を製作・装着し、制御電流 80 mA で焼結炉へ再投入。定格 8 kW に対し 5.12 kW。3 件ともこのセルの焼結に要した変換器入力は 57.031 MJ、炉へ 49.320 MJ、変換・制御で 7.712 MJ（表示丸めあり）。
4. 低 Si 圧延モーターの 2 基目、固体潤滑の減速機、車輪などを製作。造形機を運び終えた初号車を西に退避させると、格納庫から新造車が走行できた。制御と検出の消費は計 2.003 W、ヒーターは 0 W。機体 210 kg 中、月産 197.135 kg、精密部品 12.165 kg、精密部品 1 kg 当たり月産 16.21 kg。

**同じ工場での材料比較**　入門の三極管架 B 完成時点から 3 つに分岐し、各分岐内の原料と電力だけで試験した。分岐で作ったものや入金は下記の本走に持ち帰れない。試料は `logs/controls25/intro-{rollCore,blendCore,chillCore}.json`、合格した 2 件はフェライトを使わない制御架を組み、同じ位置合わせにも成功した。

|工程|Si 質量%|Hc A/m|角形比|損失 W/kg|反転 ms|検出 mV|判定|
|---|---:|---:|---:|---:|---:|---:|---|
|低 Si 圧延|1.489|40.69|0.828|6.81|2.17|195.3|パルス|
|混合・温間圧延|2.724|37.34|0.818|7.78|5.54|75.6|積分|
|急冷鋳造|7.662|57.53|0.733|13.07|258.71|1.45|不可、反転時間超過|

**新契約の実績**　各欄は着陸からの経過秒 / 今回の契約金 Cr / 入金後の残高 Cr。金額はゲーム内の仮定。残高には既存の契約、初便と全補給費を含む。位置合わせ後に電子ビーム造形機を発注。最終行では同時に月産比率 50% 超の回収車の契約金も入る。現実では充電のため組立に 9,600 s を追加し、完成前に夜を越えて 80 Cr も受領した。

|契約|入門|標準|現実|
|---|---:|---:|---:|
|差動変圧器で測定|782193.6 / 36 / 560.356|938962.0 / 30 / 229.893|962410.7 / 36 / 225.893|
|継電器だけで非常停止|783108.0 / 42 / 602.356|939876.4 / 35 / 264.893|963325.1 / 45 / 270.893|
|磁気コアで位置合わせ|925594.1 / 78 / 878.356|1082362.5 / 65 / 494.893|1105811.2 / 85 / 520.893|
|磁気増幅器で加熱調節|1023031.1 / 66 / 810.031|1179799.6 / 55 / 404.607|1203248.3 / 70 / 445.607|
|ヒーター 0 W で走行|1539714.2 / 132 / 1086.031|1696787.6 / 110 / 634.607|1729837.0 / 145 / 790.607|

|現実度|初期予算 Cr|初便 Cr|補給 3 便 Cr|全契約の収入 Cr|うち新 5 件 Cr|最終残高 Cr|金属工程 kWh|
|---|---:|---:|---:|---:|---:|---:|---:|
|入門|1450|1211.994|513.975|1362|354|1086.031|1201.78|
|標準|1350|1294.536|555.857|1135|295|634.607|1201.82|
|現実|1340|1294.536|555.857|1301|381|790.607|1203.16|

入門の非常停止直後から別に分岐し、過電力接点を外し 30 回/秒の連続切替を指示した。初期 2 回から 10 万回目までの 3,333.27 秒で鉄接点が閉じたまま寿命に達し、累積入力は 195.268 J。この個体の固着予定は 112,537 回目だった。分岐は `logs/controls25/intro-contact-life.json` に記録した。

実走した 210 kg の回収車は月産分 197.135 kg、地球製 12.865 kg。そのうち精密部品 12.165 kg で、分業の指標は 16.205 kg/kg。制御架と 2 軸の検出部は 0.503 + 2 × 0.75 = 2.003 W で、このうち陰極加熱は 0 W。走行用の電力は別に必要になる。

各段階の記録は `logs/controls25/` 内の `*-history.json`、判定時刻と支払いは `*-payments.json`。現実の最終工程は今回の標準初便から得た精密部品搬入済みのセーブで再開した。再計測は同じコマンド末尾に `--resume` を加えると搬入済みの状態から開始する。

### 依頼25　制御部品の根拠と製造

方式の実績は[先行調査](research/next-computing-elements/prior-work.html)の区分に従う。[設計メモ](research/next-computing-elements/astra-opinion.md)、[磁気素子の計算](research/lunar-triode-lowpower/magnet.md)、[三極管の命令列](research/lunar-triode/cpu.md)が計算の出発点。以下の月産品の寸法、質量、回路規模、電気特性、寿命、費用はすべて**ゲームの仮定**。地上の実用例があっても、月産の鉄心、無機絶縁、巻線、接合、真空接点で同じ性能が出るかは未実証。

|実績あり（地上で実用された方式）|自分で確かめられる（低電圧）|仮説（未実証）|
|---|---|---|
|差動変圧器・レゾルバ|往復による零点、傾き、直線性|月産鉄と Al 巻線の感度、温度誤差|
|双安定継電器|無通電の保持、動作・復帰電圧、遅れ|真空での凝着頻度と寿命|
|フェライト磁気コア記憶|反転のしきい値、誘起電圧の積分|Fe–Si の角形性、低速積分読み、三極管駆動|
|可飽和リアクトルの電力制御|小信号での出力曲線|月産材の kW 級損失、回転変流機の発電特性|

依頼21の移載腕が原料を運ぶ。切削は鉄と Ti に 1.5 kW、0.45 MJ/kg、焼結は 2 kW、1.5 MJ/kg、Al 押出は 3 kW、1 MJ/kg。巻線機 1 kW で Al 1 kg あたり 1.6 MJ、架の組立は 1 kW、0.8 MJ/kg。電力不足時は同じ仕事量に長い時間を要する。部材は投入時に予約し、完成時に出庫する。試験台で消費する電力は制動負荷も含めて熱として排出する。依頼23から引き継ぐ高速の転流器は各モーターに残す。

|製品|月産材料 kg（架に残る量）|購入品・組込品|合計 kg|
|---|---|---|---:|
|変位＋回転、地球基板|棒 0.20、Al 0.08、繊維 0.04、焼結材 0.08|基板 0.05|0.450|
|同、三極管|棒 0.20、Al 0.18、繊維 0.04、板 0.60、Ti 0.08、碍子 1、焼結材 0.80|なし|2.900|
|同、磁気増幅|棒 0.40、Al 0.12、繊維 0.08、焼結材 0.15|励磁・位相判別の基板 0.05|0.800|
|保持型継電器|棒 0.06、Al 0.02、繊維 0.01、焼結材 0.02|耐凝着接点を選ぶと棒 0.01 を地球製 0.01 に交換|0.110|
|磁気記憶、地球駆動|板 0.15、Al 0.08、繊維 0.04、焼結材 0.18|基板 0.05 とコア 1 組|0.515 または 0.524|
|磁気記憶、三極管駆動|板 4、Ti 0.8、Al 2、碍子 5、繊維 0.15、焼結材 10.05|コア 1 組|22.015 または 22.024|
|磁気増幅器|棒 5、Al 2、繊維 0.5、焼結材 0.5|インバータ 2 または月産モーター 2 台 13 と転流器 2|10 または 23|

コア 1 組は選別済み地球製フェライト 3 個 15 g または材料試験を通過した月産 3 個 24 g。輸送単位は地球製コア 0.2 L・2 cr、接点 0.1 L・1 cr、インバータ 6 L・6 cr と仮定。三極管式は先に単管で利得を確認する。合格 n 本には依頼23の標準管を ceil(n/0.3901) 本製作し、不合格 1 本あたり 4.52997 g の Ti 10%、板 25%、碍子 25%、焼結材 40% を余分に調達して残渣に回す。1 本の加熱 5.77545 W、陽極・負荷込み入力 6.43637 W、予熱は加熱の 1.5 倍を 90% で供給して 20 秒。単管寿命 5,835.54 h を本数で割り、線量限度 10,000 Gy。地球基板は 0.5 W、20,000 h、100 Gy。複数の検出器は並列に働き、いずれかの故障で交換する近似で同種の寿命を個数で割る。制御器と検出部の短い方を使う。専用架のない直接制御では検出部の数値だけを使う。

#### 誤差信号と角度

試験台で 60 秒通電し、変位 4 mm と軸角 45° を読む。基準は正弦波 400 Hz、5 V 実効値、一次 400 巻、逆直列二次各 200 巻。励磁損 0.25 W を見込み、地球基板版は計 0.75 W、三極管版は発振・位相検波・増幅計 16 管に励磁損を加算、磁気増幅版は基板版に小信号の磁気段 1.5 W を加える。励磁磁束一定、巻数比 Ns/Np、周波数 f で無負荷誘起電圧 V₀ = 5 × (f/400) × Ns/Np。結合差の勾配を毎 mm 0.02 と置くと感度 S = 0.02 V₀ = 0.05 V/mm。線形範囲を ±5 mm と仮定し、外では端値を返し範囲外と表示する。

鉄心・組付けのばらつきは世界の種と製造番号から再現する −1〜1 の係数。取付済みの較正係数を引いた残差を z、ΔT = T − T₀ とする。T₀ は未較正なら 300 K、較正後は測定時の温度。倍率 G = 1 + 0.04z − 0.0005ΔT、零点 b = 0.10z + 0.001ΔT mm、符号付きの差電圧は S(Gx + b)。位相反転が負の向きを表す。角度 θ は直交した二次の V₀ G sin(θ + 0.15b) と V₀ cos(θ + 0.15b) を atan2 に通し、誤差を ±π に折り返す。直接制御なら差電圧を 0.05 V/mm 換算の 2 倍で増幅し、整数化を省く。実験ノートの置換時も読取側の目盛は固定する。製造・据付・交換の順で個体の記録を引き渡す。

#### 保持型継電器

先の磁気素子計算の空隙 0.30 mm、Al 120 巻、R = 1.698 Ω、L = 0.223 mH、I = 0.267 A、パルス 16 ms、応答 5.704 ms を採用。非回収の磁気・機械仕事を含む 1 回の入力は I²(Rt + L) = 1.953 mJ。両コイルとも保持中は無通電。30 Hz の世界ではパルス 1 回を 1 刻みの平均負荷に直す。電力不足でも供給分は消費し、通電の切れたパルスをつなぎ合わせない。卓上の測定では別の抵抗と動作・復帰電圧を使い、矩形パルス V²t/R の抵抗損を比べる（既定 5 V、200 Ω、16 ms）。

月産鉄同士は 10 万回、固着確率 p = 2 × 10⁻⁵/回、地球製接点は 100 万回、10⁻⁷/回と仮定。幅は寿命・確率とも 0.1〜10 倍。個体番号から再現する一様値 0 < U < 1 で最初の固着回数を 1 + floor[ln(1 − U)/ln(1 − p)] とする。寿命か固着に達したパルスで切り替わらず、直前の状態に残る。30 回/秒なら固着がなくても約 56 分または 9.26 時間で尽きる。

#### 記憶と位置合わせ試験

試料は平均磁路長 ℓ = π × 0.024 m、断面 A = 12.8 mm²。100 巻、44 mA、Al 径 0.20 mm、長さ 5 m、比抵抗 4 × 10⁻⁸ Ω m から R = 6.366 Ω。月産材は飽和 1 T、ΔB = 2q T、検出 Ns = 20 巻。H = NI/ℓ、β = d²/(12ρ)、H > Hc なら反転時間 t = βΔB/(H − Hc)。d は m。しきい値に届かなければ反転しない。ΔΦ = AΔB、平均検出電圧の大きさは NsΔΦ/t、時間積分は NsΔΦ。エネルギー E = I²Rt + NIΔΦ。Hc = 40 A/m、q = 0.8、厚さ 1.2 mm、ρ = 5 × 10⁻⁷ Ω m の比較例なら 20.92 ms、19.58 mV、0.4096 V·ms、0.348 mJ。この代表値は設計比較用で、未試験の材料を合格品にはできない。

輸入品は Hc 相当 25 A/m、ΔB = 0.6 T、検出 60 巻、反転 1 ms の選別品を仮定する。0.4608 V·ms で規格を満たす。実験値では入力したしきい電流と積分値を直接置き換え、駆動電流と時間を固定する。巻数・寸法が違う実物への保証はない。

誤差 −4〜+3 を確認し、下 3 ビットを磁化で保持。読出し時に配線を左に 1 本ずらして最下位を 0 に結び、4 ビット符号付き出力を保持する。範囲外、反転不良では前の出力を残す。パルス読出しは 10 Hz、積分読出しは 5 Hz と仮定。並列 3 ビットの書込・破壊読出しで毎更新 6 反転分を確保。基板は 6fE/0.9 W を加算する。三極管は 1 本の放出限度 0.860 mA を考え、1 極性あたり 56 本を並列にし、両極性・3 ビットの計 336 本に発振・範囲判別・読出し・出力保持の 48 本を足す。単管の基本負荷に過渡分 2 W と駆動時の 6f × 100 V × 44 mA × t / 0.9 を加算。100 V は既存の三極管計算内の電圧。電流分担・整定・干渉は未検証で、巻線の省電力が架全体の省電力を保証しない。

**同一試験の計算値**　依頼23の制動試験台で 120 秒、入力 +2、指令 +4。更新数は floor(120f)、回転数は更新数 × 4/(8f)。表は架だけを比べ、予熱、センサー、高速転流器、制動モーターを除く。工場の製作試験では在庫モーター 1 台を占有し、実際の鉄心に応じた電力を別に加える。月産コアは上記 Fe 14% の 2 経路。交換間隔は線量なし、月産率は架単体の質量比。試験台の指令回転数から実車の追従精度は推定できない。

|方式|入力 W|kg|周期 ms|交換 h|月産 %|更新数|回転|
|---|---:|---:|---:|---:|---:|---:|---:|
|標準三極管 475 素子|3055.740|26.435|40.522|12.29|100|2961|59.9931|
|B 475 素子|213.419|8.370|187.911|13.71|100|638|59.9436|
|C 475 素子|95.236|8.370|187.911|13.04|99.998|638|59.9436|
|フェライト＋地球基板|0.503|0.515|100|20000|87.379|1200|60|
|フェライト＋三極管|2473.860|22.015|100|15.20|99.932|1200|60|
|低 Si 圧延＋地球基板|0.508|0.524|100|20000|90.458|1200|60|
|低 Si 圧延＋三極管|2474.198|22.024|100|15.20|100|1200|60|
|混合・温間圧延＋地球基板|0.505|0.524|200|20000|90.458|600|60|
|混合・温間圧延＋三極管|2474.370|22.024|200|15.20|100|600|60|

#### 磁気増幅器と電力収支

前記磁気素子の 21 ゲート、15 Hz の試算で 9.07/21 ≈ 0.43 W/ゲートが電源上限。論理回路には使わず、可飽和リアクトルの電力調節に使う。直流母線から交流を作り、負荷に必要な整流・巻線損を含めた磁気段の効率を 0.94、制御巻線を 20 Ω と仮定。電流 I は 0〜0.1 A、負荷への出力は min(定格, 要求電力) × (I/0.1)²。卓上の実験では比率だけを測定曲線で置き換える。入力 = (出力/0.94 + 20I²)/変換効率、入出力差はすべて熱。電流と出力の二乗則は飽和までの近似で、磁気履歴・無負荷回転損・起動過渡を個別には解かない。

地球製インバータは効率 0.92、負荷出力上限 8 kW。回転変流機は同軸の月産機 2 台で 1 台を発電機として使い、逆方向の効率を同じと仮定。製造時の個体の効率積（参考 0.60）を使い、2 台の小さい方の定格軸出力 × 発電機効率から最大制御損 0.2 W を引き 0.94 倍した値と 350 W の低い方までしか供給できない。炉の全出力をまかなうには不足する。手計算と組立・保守・保存の検査は `tests/elements-physics.mjs` と `tests/elements.mjs`。

#### 検出部と主制御器の交換

機体の寿命表示には最初の交換までの時間を使う。消耗は検出回路と主制御器に分けて保存する。各回路の消耗の増分は通電時間 h ÷ 当該回路の寿命 h ＋ 追加線量 Gy ÷ 当該回路の限度 Gy。2 軸では検出回路の寿命を半分とする仮定だが、被ばく線量は各回路の取付場所の値を 1 回ずつ加える。例として 1 h、0.1 Gy の 2 軸機では検出用共通基板の消耗は 2/20000 + 0.1/100 = 0.0011、主制御器の基板は 1/20000 + 0.1/100 = 0.00105。直接制御に別の主制御基板はない。現実度の「電子部品の寿命」が有効なら通電で消耗し、「摩耗」だけの場合は加熱陰極のある回路に限り通電消耗を計算する。放射線による消耗は電源が開いていても進む。

交換は消耗の大きい回路から行う。地球基板で励磁する検出器は共通基板を軸数分交換し、鉄心の個体差を保持する。三極管で励磁する場合は巻線・鉄心を含む検出器を軸数分取り替え、交換した現物の個体差を引き継ぐ。主制御器の基板は 1 枚。交換後は該当する回路だけの消耗と線量を零に戻し、較正値を消去する。モーターと歯車は別に消耗を記録する。

#### 据付と給電

以下の数値は運用を比較するための**仮定**。地上実験の配線や保護設定には使えない。

- ドックの電解設備に付属する作業腕が、製造済みの保持型継電器または変換器 1 台を 0.5 kW × 60 s = 30 kJ で接続する。入力品は作業開始時に倉庫から仕掛に移る。接続後はドックの取付質量に含め、取り外した旧品はドックのスクラップに残す。接続の変更には正常接点の開放、変換器のバイパスが必要。画面の試験台は内部構造を読めるよう巻線と端子を拡大した模式表現。
- 継電器は開路で取り付ける。各機の起動順はプレイヤーが部品表で指定し、その機体の次の作業通電時に切り替える。投入、切離し、連続切替の終了で状態が保持される。回収車では 60 W の車載電子系と補機を駆動接点の外に置く。機械的な固着は指示の再送で解消しない。
- 焼結炉の過電力接点は個別に有効にする。電気加熱が 4 kW（定格の半分）を超えた刻みで復帰指示をラッチし、独立したコイル回路に給電できた次の刻みで開路する。鏡からの入熱は検出量に含めない。通信や基地計算機が停止しても配線は働くが、電源不足や接点固着で開かないことがある。応答とコイル通電は 1/30 秒未満の現象を平均化している。検査では計算機回路を切り、8 kW から 0 kW への遮断、切替電力、未接続時の継続運転を確認する。
- 磁気増幅器は接続時にバイパス、制御電流の初期目盛を 80 mA とする。選べる負荷は焼結炉、充電可能な接続車のうち車両番号が最小の 1 台、製造中のモーターの回転試験台。付け替えと目盛の変更はプレイヤーが行う。駆動中の車両まで交流線を引いていない。電力配分後の入力、出力と差分の損失熱を J で別々に積算する。変換器の熱は筐体から捨て、炉への供給に戻さない。
- 充電器の入力端を 48 V 一定と仮定し、平均電流を P/48 A と表示する。P は実給電 W。従来の蓄電効率をさらに掛ける。試験台は定格励磁パルスを間引き、相電流の実効値を 24√(P/P要求) A、試験の進みを通電量に比例とする。例えばインバータで 50 mA、全供給なら 500 W 充電器が 125 W、2.60 A。モーターは 12 A。電池電圧の時間変化、瞬時トルクと失速はこの表示からは判断できない。

#### 較正と分業

検出器の温度は工場温度を代用。共通基板を持つ機械を停止し、作業範囲内の別の回収車または結合ロボットが、既存の腕の所要時間と電力で 3 動作（零点、4 mm のストッパ、書込み）を行う。計器は腕に内蔵と仮定。軸ごとに 0.1 mV 刻みに丸めた二つの電圧から G測 = (V₄ − V₀)/0.2、補正係数 = (G測 − 1 + 0.0005(T − 300))/0.04 を −1〜1 に制限して保存する。センサー交換や温度変化で再び誤差が生じる。

4 mm 行程の行き過ぎと不足を戻す時間を見積もり、作業速度に 4/(4 + e) を掛ける。e は各軸の行程偏差絶対値の最大値（mm）。通常は 4 mm での検出誤差、直接制御では 2 mm での符号付き差電圧を使うため偏差は 2V(2)/0.05 − 4 mm。回収車の自動操舵には 45° 基準の角度誤差も入る。個別の歯の動きは解かない。

部品表の精密部品 kg は地球製内訳からシール、炉内張り、固体潤滑、表面処理剤、陰極用消耗品を除いた質量と定義する。軸受、センサー、カメラ、電池、転流器、基板、フェライト、接点などを含む。月産機械 kg は機体質量から全輸入分を引いた値。分業の指標は月産機械 kg を精密部品 kg で割る。得点のそばには稼働可能な生産系に据え付けた詳細設計 9 機種を対象に、各質量を合計してから割った値を示す。停止中も据え付けてあれば含む。喪失・解体済み、輸送中、倉庫の部品、内訳不明の従来品を除く。分母がない場合は数値を出さない。閉鎖率と得点式は別に保つ。手計算は `tests/switchboard-physics.mjs`、切替・給電・保守と再開の検査は `tests/switchboard.mjs`。

#### 実験ノートと保存

「生産の流れ」の各方式から「地上で確かめる」を開く。[印刷用の手順書](docs/experiments.html)とゲームに同じ SVG 配線図を使用。[実験値の世界の試験条件](docs/experiment-model.md)に部品選定、予想範囲、単位、換算式と仮定を記載した。4 件とも 5 V 以下の電流制限付き卓上試験で、手順の実機検証はしていない。ノートは 1 ページ分ずつ別の 120 秒の位置合わせ試験に適用する。単位付き文字列や範囲外の値を拒否する。別の単位で書いた数値がたまたま許容範囲に入る場合は自動判別できない。

ミッションは**保存形式第 23 版**。鋼の組成とロット、試験結果、据付機器、接点の通電履歴、変換器の積算、検出器の個体差と較正、部品別消耗、契約を含む。`lrfs23.world` を使い、第 22 版以前の保存は元の場所に残す。異なる版の世界や越冬記録は読み込めない。実験ノートはブラウザー内の `lrfs.experiments.v1` に独立して保存し、JSON または Markdown へ書き出せる。実験値は通常世界、得点、契約、越冬記録には入らない。

#### 依頼25 の画面と描画時間

[試験台、部品表、実験ノートと A4 手順書の画像](logs/controls25/index.html)。入門実走での保存後に `node build.mjs --qa` と `python tests/control-shots.py` で再撮影できる。撮影には `tests/shot.py` を使用する。実験ノートの入力例は画面検査用の仮の値。

回収車近景を Edge 159.0.4402.55、RTX 5060 Ti、1280 × 720、高画質、同じ初期条件で 60 フレームずつ測った。`tests/hardware-worlds.mjs` と `tests/hardware-performance.py` の rover 視点。ドックの試験架は設備の搬入後に作り、巻線などの細部は製作・据付に合わせて表示する。

|測定|中央値 ms|95 パーセンタイル ms|描画回数|三角形数|GPU 中央値 ms|上限なし fps|
|---|---:|---:|---:|---:|---:|---:|
|[変更前](logs/perf25/control/before-high.md)|16.70|16.80|278|2,607,059|1.628|598.2|
|[変更後、全体検査と並行](logs/perf25/release/after-high.md)|16.70|17.20|278|2,607,059|1.640|579.7|
|[変更後、検査終了後の単独測定](logs/perf25/release/repeat-high.md)|16.70|16.80|278|2,607,059|1.622|588.8|

単独測定の表示フレーム時間は同じ。上限なしの描画速度は約 1.6% 低かった。この試験は工場が小さいときの回収車近景で、大規模化した工場や試験台の接写での速度は示していない。
 
<a id="logistics26"></a>

## 依頼26　物流の自動化

保存を **24** に上げた。通常保存は `lrfs24.world`、冬の記録は `0.10.0-beta.1 / 26`。23 のキーを上書きしない。旧世界の工事や運行履歴は推定して移さない。線、路面の通過履歴、予約材、車上の結合機、荷、積替え場、切替・故障、温度、管内の移動、積算電力量、直近の搬入履歴と、計算途中の区間の初期値を保存する。再接続の記録には受信予定時刻を使い、画面を更新した時刻に依存させない。

「建設」の物流・電力で種類を選び、地面・座標・既知の施設を順に指定する。最後が終点。「機体」に配車、分岐接続、運転指示と地図、「生産の流れ」に各線の実績、「電力」に各回路と時間割がある。地球側の概算は受信した折れ線と既知の在庫を使い、未観測の地形を平面とする。月で指令を受けた時点で材料・地形・機体の空きを再検査する。5 契約は各設備の完成や実際の搬入・受電を判定する。製造・調達で部品が揃えば先の契約が未達でも着工できる。

以下の設計値はすべて**仮定**。材料力学の線膨張と薄肉材、鉄道工学の粘着限界、静力学の懸垂線と鉱山の索道・閉塞運転の記憶を参考にした。出典の原文、真空での挙動、月産品の強度と運転実績は未確認。幅は感度を見るための目安で、乱数を振る範囲ではない。地形・太陽の基礎資料は依頼24、機体・電池・鉄心の根拠は既出節に従う。

### 測量と敷設

* 操作上は南の走行区域 |x| ≤ 620 m、−620 ≤ y ≤ −2 m 内、2〜32 点、各辺の水平長 0.5 m 以上、全長 2〜3,000 m。水平 1 m 以下（想定 0.5〜2 m）に分け、既存の地面の高さを照会する。長さは各片の斜距離の和、勾配は片ごとの絶対高低差 / 水平距離の最大。偏角 θ の前後の短い方の辺長を b として、各辺を半分ずつ使える円弧半径 b / (2 tan(θ/2)) を検査。路面の限界勾配は車両探索と同じ 20 %、半径は道 1.2 m（1〜2）、線路 4 m（3〜8）。線形そのものは折れ線で、緩和曲線・横加速度は未計算。地上設備は着陸船中心から 1.6 m、途中の塔から 1.25 m、炉から 1.2 m を除外（占有半径の目安 1〜2 m）。施工車は既存の障害物・坂道・電池制限に従う。見積が通っても現場まで通行できる保証はない。
* レール・索道・管はドック起点（取合い許容 0.15 m）。支線の起点は既設の搬送線の終点から 0.1 m 以内。採氷点の契約は 296 m 地点の中心から 5 m 以内、または近い氷の中心から 3 m 以内の終点を判定する。これは積替え場と回収車の短距離運転を見込んだ範囲（2〜6 m）。実際の氷の量は掘った場所の品位による。
* 依頼21〜25 の既存在庫を予約。輸入した充填材を除いた月産原料を幅 1.6 m の舗装に 8 kg/m（4〜16）、鉄軌道のまくらに 3 kg/組（2〜6）、索道の支柱・端末一式に支点当たり 12 kg（8〜24）使う。ブレード整地は従来の別指令で、舗装指示で地形は削らない。薄い表層材とまくら・支柱を基地の同じ焼結炉で先に焼く。必要熱量は 1.5 MJ/kg、定格 8 kW、鏡の有効熱、電力割当、炉効率を反映。他の焼結と二重に使えない。
* 昇降機のある基地で回収車 01 が結合機 1 台（標準 60 kg、月産機は実質量）と資材を積む。200 kg に収まるまで何往復もする。ドック残量 + 車上の材料 + 施工済み質量 = 予約総質量。各部品のまとまりは施工長に比例する等価質量として扱い、個々のボルトの積み順までは解かない。原料・金属・電子部品は在庫から減り、月産分は竣工時に計上。使用するモーターや変圧器の鉄心、磁気コア制御器は製造ロットを引き継ぐ。
* 結合機は走行中は荷台に固定。設置時は車載給電（回収車の 60 W と腕・治具 400 W、想定 200〜500 W）を使い、車と結合機の時間割、機体の稼働可否を反映。現実では車載電池、連続給電の設定では母線から賄う。積降各 4 動作、1 m の締結に 1 動作（0.5〜2）、埋設は溝と埋戻しを含め 3 倍（2〜5）。1 動作は入門 1 秒、通常の腕は 20 秒。締結は取付位置から 2.05 m 以内（腕の全長 2.4 m）で行う。塔・炉の中心には入らず約 1.95 m 離れる。施工の進みは地上 1 m ずつ、索道は支点間ごと、いずれも運んだ量まで。新しい支持物の下を掘った場合、線路・索道支点・管で高さの差 8 cm 超（4〜15 cm）を地盤破損とする。
* 工期の目安は熱量 / 8 kW に、[延長 × (往復数 + 1) + ドックから起点までの水平距離 × 2 × 往復数] / 公称速度と、積降・設置時間を足す。速度は走行設定に応じ 1.5 または 0.18 m/s。経路の迂回、加減速、充電、供給不足、交替待ちは実走時に決まる。

### 月産レールと索道

* 1 m を切り上げた区間ごとに鉄レール 2 本（各 6 kg）とまくら 1 組。台車は 1〜2 台、1 台につき車輪一式 8 kg、月産モーター 6.5 kg、地球製駆動器 1 kg。電池式は 8 kg のパックも載せる。軸・箱は車輪一式に含む近似。線路長は 1 台で 4 m 以上、2 台で 6 m 以上、両端 1.35 m（1.2〜2 m）を荷役用に残す。主な質量比は既存の部品に由来する。
* 鉄と鉄の粘着係数 μ は 0.18（0.05〜0.30）。真空中の凝着と砂の介在が不確か。転がり係数 f = 0.008（0.003〜0.02）。勾配 i = tan θ、法線力 N = mg / √(1+i²) で、粘着力 μN、必要力 (f+i)N。上り限界は μ−f、標準で 17.2 %。警告後も敷設でき、走行時に前方 0.5 m の上りで滑ると進めない。下りの制動は十分とする。
* 鉄の線膨張係数を 12×10⁻⁶/K（10〜14×10⁻⁶）とする。管と同じ日照標本で線路の最高温度を求め、100 K 基準で ΔL = αLΔT。熱慣性を無視し、1 m・250 K で 3 mm。冷間のすき間は初期設定 4 mm（設計入力 0〜10）。伸びが超えると座屈し復帰しない。拘束力・横座屈モードの計算は省略。
* 索は月産繊維 0.05 kg/m（0.03〜0.1）、支柱高さ 4 m（3〜6）、最大間隔 40 m（20〜60）。搬器は 12 kg（8〜20、両端の焼結材から各 6 kg を充当）、駆動機は支点側。中央に積荷と搬器と余裕を含む 120 kg（110〜140）の集中荷重を置く。水平張力 H は標準 1,200 N（100〜10,000 N）、許容 2,200 N（1,500〜4,000）。線密度 λ、水平径間 d、中央質量 M として a=H/(λg)、u=asinh(Mg/(2H))、v=u+d/(2a)。両半分の懸垂線から中央の垂れ a(cosh v−cosh u)、端張力 H cosh v、索長 2a(sinh v−sinh u) を得る。月では自重と吊り荷重がともに小さく、同じ水平張力で地球より垂れが小さい。
* 高低差 h は水平解に対する近似で、張力に H|h|/d を加え、索長と h の二乗和の平方根を使用。支持点間の位置比 t で高さを直線から垂れの 4t(1−t) 倍下げ、搬器底は索の 1.128 m 下。地表から索まで 1.4 m 未満（1.2〜2）で接地、許容超過で破断。警告を無視すれば竣工時に故障する。走行中の振動と荷重位置による形状変化は解かない。

### 給電、閉塞、荷の受け渡し

* 焼結が済んだ工事は「機体」の撤収指示で中断できる。施工済みの分を残し、残材と結合機を工事担当の回収車でドックへ戻す。残材を積み降ろすまで他の仕事には使えない。再開時には同じ質量の結合機と工事担当の回収車を空け、予約材を積み直す。走行不能なら撤収にも経路と電力が必要。予約したキットを未加工の原料に戻す処理はない。
* 搬送・ポンプの各区間に 100 m ごと切り上げで依頼21の電線一巻。搬送では巻線・付属品の一部を給電端子・制御配線、裸線式の一方の導体を第三軌条相当とする。支線は親線の端子から分け、基地母線の既存の電力順位・時間割で各負荷に配分する。これらの負荷側の抵抗はモーター入力に含めた近似。塔と炉から母線までの送電線の損失は別途計算する。第三軌条は依頼15に合わせ、帯電が有効で太陽高度と地平線の差が 0.01 rad 以内（0.005〜0.02）のとき、差 0 で最大 0.0006/日、端で 0 の三角分布で砂の付着を積算。光学深さ 0.004（0.002〜0.008）で短絡停止。電池式は端の充電端子だけを使う。初期容量 0、両端で 0.5 kW、効率 90 %、満充電 1.2 kWh。途中で使い切ると自走できない。
* 磁気コア制御器は依頼25 の消費電力、継電器のみはタイマー込み 1 W（0.2〜3）。運転には月産鉄接点保持継電器 1 個、閉塞つきでは更に 1 個を据え付ける。発車・積込・荷降ろしごとに接点の操作を数え、摩耗有効時は依頼25 の寿命または固着回数で故障する。モーターは個々の鉄心で決まる定格電力と寿命を使用。車輪・モーターの寄生損失、ブレーキ、制御回路の熱は各機体・端末から放散する扱い。積算熱量 = 回路消費 − 車載蓄電増分 − Σ (自重 + 荷) × g × 高度差 / 3,600,000、単位 kWh。下りの位置エネルギーは回生しない。定速近似のため加速・制動の運動エネルギーを蓄えない。
* 台車は 1.2 m/s（0.5〜2）、索道は 0.65 m/s（0.3〜1）が上限。定格軸出力を [質量 × g × (上り勾配の正の部分 + 0.008)] で割った速度との小さい方を採り、供給率を掛ける。索道でも経路の地上長を進行距離に使い、索の上下動は位置エネルギーに含める。速度を評価する区間は最大 0.25 秒、列車同士や回収車に近づく場合は既存の 30 Hz 刻み。台車どうしが同線上 10 m（5〜20）、異なる線の交差で 2 m（1.5〜4）より接近しようとすると、閉塞を設けて有効にした側だけが待つ。単線で対向させると双方が待ち続ける場合がある。閉塞を解除でき、1 m 未満（0.8〜1.2）で衝突。回収車は計画時の台車の位置を迂回するが列車の接近に応じた自動防護はなく、中心距離 1.02 m（0.9〜1.2）未満へ進むと双方が損傷する。
* 積替え場は 400 kg（200〜600）、台車と索道は 100 kg（50〜150）。台車の積込、荷降ろし、発車ごとに腕の 1 動作分、回収車からの積替えは 4 動作分（それぞれ 1〜4、2〜6）を使う。終点への入庫は 0.55 m 以内。原土・氷と乾燥分の酸素鉱・鉄品位を質量加重で移す。支線は親の積替え場で分岐の接続を切り替える方式。親線の故障中、切離中、受け入れ余地がないときは荷を持ったまま待つ。直通運転や構内の入換は扱わない。支線の荷下ろしは契約量に算入せず、基地ドック着の乾燥原土だけを直近 86,400 秒で合計する。
* 採掘箇所は終点の周囲 16 方向、原土は半径 3.5〜8 m、氷は 1.9〜3.5 m で探索。既存の穴や線の測点から 1.75 m 以上離れ、傾斜 12 % 以下（氷は 20 %）、経路のある場所を調べる。これは短距離で積み替えられる範囲の仮定。各点は既存の 570 kg の地盤で、掘削で高さが変わり、採り切ったら次の調査指示を待つ。回収車の低残量帰投は 0.45 kWh 未満（0.2〜0.6）での固定動作。配車でこの往復手順を指定した車だけが行い、帰れる残量かどうかの自動判定はない。
* 竣工時は運転停止。定時は竣工を起点に 60〜3,600 秒（初期 300 秒）ごとに発車機会を 1 回与える継電器タイマー。積荷がなければ現地で待つ。満載発車は磁気コア制御器で 100 kg の信号まで待つ。計算機による最適化は地球製ラックと通信を使い、5 m（2〜10）以内の配車済み回収車が積荷を持ち、満載前なら到着まで待ち、他の場合は荷があれば直ちに発車させる。全車の経路を一括最適化する機能はない。給電または通信が断たれるとこのモードの搬器は進まない。定時と満載の現地動作は通信に依存しない。

手計算と動作検査は `tests/logistics-physics.mjs`、`tests/logistics.mjs`。曲率、工期、粘着、膨張、懸垂線、温度、位置エネルギーの手計算を `tests/physics.mjs` から実行する。車両の双方向からの衝突、閉塞解除、支線の積替え、電源遮断、撤収と再開、1 tick ずつの進行と早送り・保存の一致を `tests/run.mjs` から調べる。

### 走り重ねた道

追加値は全て**仮定**。路面再載荷の考え方は上記 Wheel compaction と同じ。車輪・締固めの資料や走行試験の記憶に基づく簡略化で、月面での定数は未確認。10 cm 格子に保存するピーク圧力、足の沈下と整地の土量収支は従来どおり。走行抵抗のため、別に 0.5 m の経路格子で車体中心の通過を数える。1 区画から出たとき 1 回。停車、画面更新、同じ区画にいる tick 数で増えない。1 回ごとに支持係数を初期値の 0.005 倍ずつ加算し、8 回で頭打ち（想定幅 0.002〜0.02、5〜20 回）。掘削・盛土で動いた節点を含む区画は消去。衝突地形は従来の半径の 1.4 倍と区画半対角約 0.35 m の和まで履歴を消す。通過数は小さい車両も満載車も同じとする。

* 未舗装の補正 f は通過分とブレード整地済みの割合の大きい方。整地済みで f = 1。線形設備のうち幅 1.6 m（1.4〜2.0 m）を焼結した道では、車体中心が施工済みの終端までの帯にあれば f = 7（3〜12）。既存の車輪式で支持係数を (1 + f) 倍。硬い層上でのせん断距離定数 K は 9 mm（6〜18 mm）と仮定。沈下は平坦未整地の 1/4、接地長と転がり抵抗は 1/2 になる。これは薄い層を含めた等価地盤で、舗装材の割れや凹凸ごとの衝撃は扱わない。速度上乗せはなく、同じ車載動力、実際の高さと勾配で加減速する。
* 焼結した帯では新しい車輪の圧痕を地盤に刻まない。既存のすべり・沈下量による光学的な巻き上げ量に 0.10（0.05〜0.30）、車輪走行距離による摩耗率に 0.35（0.2〜0.7）を掛ける。距離計、軸受・駆動系の摩耗、地表以外の降下砂、保温、温度サイクルは共通。実際の接地幅の一部だけが硬い場合も車体中心で代表する。
* 近傍・遠方の経路の評価長は d (1 + a|勾配| − b)。a は近傍 4、遠方 0.6 の従来値。舗装済みなら b = 0.25（0.1〜0.4）、整地済みなら 0.1 f、f が 0.04 以下では 0 とする。通過だけで大回りさせないための探索上の仮定。既存の通行不能な斜面・障害物を無視できない。実際の効率は車輪で解く。検査は `tests/road26-physics.mjs` と `tests/road26.mjs`。

### 月産の連系線と開閉器

依頼13、21、23〜25 の導体、巻線、鉄損、電源と継電器を使う。新規値は全て**仮定**。記憶上の電気機器の等価回路、平行二線式給電、放物線による架線近似を参考とし、原典・月面実測とも未確認。地球や月面での耐圧・安全設計には使えない。

* 基地の共通母線から発電塔または遠隔原子炉 1 基ごとに放射状の 1 区間を引く。ドックから 5 m、発電側から 3 m 以内（端末取合い長の想定 1〜5 m）で接続。余る取合い距離は導線長に含める。標準の専用線を残し、敷設指示に基づく結線が完了してから切り替える。専用線、全開放、月産線の三位置を手動選択。無故障の線への自動転送も二重発電もない。既設電源の切替駆動は追尾架台・炉の電源装置に含む。開放時の太陽電池は駆動部以外の入射分が熱に戻り、原子炉は指示がなければ停止せず被ばくが継続する。送電端子以降の未使用の炉出力は現地で放熱する近似で、過渡冷却を省く。
* 依頼21 の 100 m 往復線を巻単位で取り置く。往復で Al 2.7 kg、碍子等 1 kg。導体は 1 本 5 mm²、密度 2700 kg/m³、抵抗率 2.82 × 10⁻⁸ Ω m。既存の繊維被覆品も共通在庫のため、同じ耐塵・電気特性と近似。余長は切り離した現地の予備。地表置きは経路沿いの碍子高 0.15 m（0.1〜0.3 m）、線間 0.45 m（0.3〜0.6 m）。架空線は曲がりごと、直線で最長 40 m（20〜50 m）ごとに月産 1 m 柱 3 本を継ぐ。荷重は 1 本当たり 0.0135 × 1.624 N/m、水平張力は 15 N（10〜25 N）。水平径間 d の垂れは h = 0.0135 × 1.624 d² / (8 × 15)、折れ線からの下げ幅は径間割合 u に対し 4hu(1−u)。地表標本から 0.5 m（0.3〜1 m）を割る径間は追加の柱を積算。端の上下 6 m、径間の斜距離と放物線の余長 8h²/(3d) を加える。横振れ、熱伸びと柱の曲げは省略。
* 直流は塔 200 V、炉はその設置時に選んだ電圧。交流は 100 Hz（50〜200 Hz）、1 kV または 2 kV、力率 1。両端で各 1 台の変圧器を結合機が組む。1 台分は月産鉄心 4 kg 一組、既存のアルミ巻線 4 組、組立済み変換器 1 台。巻線機 4 回分の加工に 4 kg の Al、繊維と焼結絶縁を各 2 kg 使い、二つの巻線で折半する。変換器に地球製の電力段 2 kg を含む。磁気調整段はバイパスし、送端の逆変換と受端の整流をそれぞれ効率 0.92（0.85〜0.97）、送端入力 8 kW 以下で近似。
* 低圧側 200 V、205 巻（180〜240 巻）、平均 1 巻 0.24 m（0.18〜0.30 m）。高圧側は巻数を電圧比倍、線径は同じ質量になるよう選ぶ。電流は巻数比の逆数倍。低圧側に換算した二巻線の合計抵抗は 2 × 4 × 10⁻⁸ × 2700 × (205 × 0.24)² / 2 = 0.26142912 Ω。入力 P W に対して巻線の発熱は (P/200)² × 0.26142912 W。鉄損は 1.1 T、100 Hz、依頼25 の同じ鉄心ロットの渦電流損とヒステリシス損の和。資材見積の基準値は 6 W/kg（4〜15 W/kg）、実機は先入れ順の組成・厚さ・割れ率を引き継ぐ。弱い光では鉄損、巻線損の順に残り入力を上限とする。入力なしの励磁や逆流は扱わない。
* 線への入力 P W、片道長 L、電圧 V、線路抵抗 R = 2ρL/A とすると I = min(P/V, √(P/R))、線損 I²R。受電は線損と受端変換損を差し引き、既存の母線損を一度適用する。短絡は損傷位置までの線長に制限し残りを短絡部の熱へ。導線、変圧器、端子、変換器の熱は各位置から放散する集中定数近似で、工場の暖房には戻らない。線ごとの電力量は送電 = 受電 + 発熱。地表直流 500 m の塔で 359.47 W → 341.25 W、同じ長さで 1 kV 交流・基準鉄心の受電は 258.39 W。線損は 18.22 W から 0.53 W に下がるが、両端に計 100.55 W の損失がある。高電圧化だけで有利とは限らない。
* 微小隕石が有効なときは直径 D の裸線の投影 2DL の 5 %（1〜10 %）を断線有効面積 S とする。既存の年 1.5 件/m² のポアソン過程から U を線の識別番号と種で固定し、−ln(1−U)/(1.5 S) 年で断線。帯電砂が有効なときは既存の明暗境界の付着量を積分。架空線では 0.15 倍（0.05〜0.4）の付着とし、碍子の限界光学深さを 0.002〜0.008 の一様分布と仮定。導通を招く短絡の代用値であり、砂の実測導電率は不明。故障場所は一様乱数を敷設距離に掛けて固定。断線と短絡は現場に残り、スイッチ操作では直らない。
* 断路器の熱損傷指標は短絡時に送端入力、過電流時に (I²−12.5²)R W の超過分を積算。12.5 A（8〜20 A）、焼損 2 kJ（1〜10 kJ）は仮定。焼損時は両線に共通の送端が壊れる。現段階では交換は扱わない。保護を指定した区間だけ月産鉄接点の保持継電器 1 台を閉路・有効で取り付ける。短絡・過電流を 1 tick 検知し次の通電 tick で復帰巻線を駆動する。必要エネルギー、固着、寿命は依頼25。回線断でも動くが、母線の不足・接点故障で不動にもなる。連系線の時間割で切離し、優先順位で巻線の電力を配分する。各受電負荷、燃料電池、焼結炉は従来の同じ時間割・蓄電・遮断則に従う。検査は `tests/line-grid-physics.mjs` と `tests/line-grid.mjs`。

### 依頼26　標準着陸から原土の無人輸送まで

`node tests/logistics-campaign.mjs realistic` の末尾を `intro`、`standard`、`realistic` に替えて実走した。各回とも標準積荷 4,191 kg で開始。依頼21の手順で回収車を組み立て、中型便 490 kg で製錬・成形・切削設備を運ぶ。続く小型便 273.13 kg でガラス・成膜設備と添加材、制御器・配線束各 1、軸受・チップ・フェライト・駆動器・電池パック各 2 を搬入。工事に先立って原土 1,540 kg を届け、尾鉱 660 kg を処理し、切りくずも再溶解した。月産セル 1 枚、柱 1 本、梁 4 本の発電塔（78 kg、高さ 1 m）を (18, −54) に建てた。加工、輸送、電池の充電、工事、日照待ちを含む。依頼21〜25の手順と同様に操作は現地受信時に投入し、地球との指令往復待ちは計時外。資金・在庫・経過時間の書き換えはない。

回収車 0 と結合機でドックから次の 4 線を順に施工した。3 現実度の使用資材は共通。索道と管の終点は近傍の仮定の採氷点の縁 (22, −13) で、296 m 先の永久影への敷設はこの実走に含まない。水管契約は加熱器つきの空管の竣工までで、送水量は 0 kg。入門では連系線の完成後も受電を約 27.75 時間待った。

|区間|実長 m|設置した部材|総質量 kg|うち月産 kg|
|---|---:|---|---:|---:|
|焼結舗装|3.000|焼結用原料 24.001 kg|24.001|24.001|
|索道|28.633|焼結用原料 36 kg、繊維 1.433 kg、モーター、駆動器、鉄接点継電器、電線、磁気コア制御器各 1|49.258|47.693|
|水管 0.50 MPa、肉厚 0.25 mm|29.580|鉄板 1.857 kg、モーター、駆動器、電線各 1|13.057|11.557|
|地表直流 200 V、保護あり|54.571|電線 1、鉄接点継電器 1。塔端の接続 2 m を別に含む|3.810|3.810|
|合計|115.783|道路と支柱の焼結に計 25.0005 kWh|90.127|87.062|

終点で原土の採掘箇所を 2 か所指定し、満載発車を選んで回収車 0 を配車した。次の指令を送らず、100 kg の搬器が 10 回ドックに荷下ろしした瞬間まで進めた。各回とも 570 kg × 2 からドック着 1,000 kg と積替え場残 140 kg を確認。この 1 回の 24 時間窓で達成し、翌日分の鉱源や長期の連続能力は保証しない。母線積算は着陸以降の実消費で、製造・配車後の各列は内数。索道は配車後の駆動・制御用。所要日は地球日。

|現実度|着陸から日|配車から秒|4 線 kg|母線積算 kWh|うち金属等の製造 kWh|配車後の母線 kWh|索道 kWh|到達時の発電 / 需要 kW|残高 Cr|
|---|---:|---:|---:|---:|---:|---:|---:|---|---:|
|入門|18.38286|919.13|90.127|2,275.169|1,565.236|0.850|0.157|10.003 / 3.467|1,492.706|
|標準|19.41946|25,489.03|90.127|2,318.002|1,565.253|18.956|0.259|10.863 / 3.468|992.893|
|現実|19.83746|34,380.37|90.127|2,306.738|1,565.256|21.867|0.260|11.254 / 3.365|1,172.893|

5 契約の金額はゲーム上の**仮定**。標準の 1.20 倍を入門、1.25 倍を現実とし、各現実度で入金額と収支を実走で照合した。各契約欄は金額 Cr と、着陸から入金までの秒（最寄り秒）の組。全契約収入には既存の達成契約を含む。最少残高は入門で着陸直後、標準・現実で最初の中型便発注後となった。

|現実度|初期予算 Cr|初便 Cr|追加 2 便 Cr|最少残高 Cr|舗装 Cr / s|採氷点 Cr / s|水管 Cr / s|連系 Cr / s|無人 1 t Cr / s|5 件 Cr|全契約収入 Cr|
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
|入門|1,450|1,211.994|443.300|238.006|90 / 1480011|174 / 1486864|120 / 1487088|192 / 1587360|240 / 1588279|816|1,698|
|標準|1,350|1,294.536|477.571|16.179|75 / 1639007|145 / 1646946|100 / 1648710|160 / 1651519|200 / 1677841|680|1,415|
|現実|1,340|1,294.536|477.571|6.179|93.75 / 1662637|181.25 / 1670587|125 / 1673283|200 / 1677051|250 / 1713956|850|1,605|

各段階の収支と資材は `logs/logistics26/<現実度>-history.json`、集計は [入門](logs/logistics26/intro-result.json)・[標準](logs/logistics26/standard-result.json)・[現実](logs/logistics26/realistic-result.json)。同じ回の途中保存から例えば `--resume=tower` で工事をやり直せる。

3 現実度で `--verify` を実行した。連系契約後の保存を再開し、1 日分の一括早送りを 29,919 tick ごと（積分区間と揃わない検査用の分割）に変えて同じ指示を投入。1 t 到達時の保存可能な世界全体、履歴、集計が丸めなしで一致した。初回に現実で地球画面の回線復帰表示時刻だけがずれたため、通信パケットの到着予定時刻を記録するよう修正して再確認した。


### 依頼26　標準積荷の工場で採氷から通水まで

3 現実度の `gridLink` 保存から、原土の無人搬入を始める前に分岐した。無人 1 t の時間・電力量には含めていない。資材を補充せず、満充電を待ち、(23.9, −13) の氷を含む土を 200 kg 掘って積替え場に降ろした。そこで配車を解除し、停止した索道の積替え場から 29.580 m の加熱器つき水管へ「末端→基地」を指示した。時間は指令受信基準。実行は `node tests/logistics-water.mjs`。

|現実度と記録|配管の最低初温 K|保存から初回受水まで s|送水指示から s|加熱線 kWh|融氷・ポンプ・加熱線の合計 kWh|同じ試走の母線全体 kWh|
|---|---:|---:|---:|---:|---:|---:|
|[入門](logs/logistics26/intro-water.json)|100.00|7,434.57|7,381.10|1.092|3.762|6.459|
|[標準](logs/logistics26/standard-water.json)|191.70|10,975.00|6,475.20|0.958|3.472|7.631|
|[現実](logs/logistics26/realistic-water.json)|175.54|13,088.43|6,871.90|1.016|3.599|8.361|

採掘した氷 10.456410 kg のうち初回受水時までに 1.008467 kg を融かした。3 回とも 1 kg の送り出しに対し、受水 0.997004 kg、6 継手からの漏れ 0.002996 kg、蒸発 0 kg。残りの水 0.008467 kg は末端槽にあり、積替え場の氷と乾燥原土も含めて検算した。最冷部は初回受水時に約 273.59 K。凍結中も通電したため、初温が低い回ほど加熱線の消費が多くなった。

### 依頼26　水・酸素・水素を送る管

`src/line-physics.mjs` と `src/line-pipe.mjs`、手計算は `tests/pipe26-physics.mjs`、運転と収支は `tests/pipe26.mjs`。薄肉円筒の膜力、理想気体、集中熱容量と Clausius–Clapeyron の式は材料力学・熱工学の教科書と水蒸気表の記憶による。数値は原典未確認。線径や許容荷重、能力、交換熱、保管量の設計値はすべて**仮定**。括弧内は検討幅で、確率分布ではない。

- 内径 D = 10 mm（6〜20）、鉄の密度 7,800 kg/m³（7,500〜7,900）。鉄板の使用量は長さ 1 m 当たり πt(D+t) × 0.0078 kg、肉厚 t は mm。周方向の膜力 pD/2 に対し、耐えられる力は 80t + 200f N/mm。圧力 p = 0.01〜30 MPa、t = 0.1〜4 mm、繊維巻きの有効厚 f は 0 または 0.25 mm（0.1〜0.5）。許容応力は月産鉄 80 MPa（40〜150）、巻き材 200 MPa（100〜500）。巻き端・重なり込みの繊維は 25 g/m（15〜60）、保温材は 20 m ごとに 1 組（10〜30 m）。厚肉域の応力分布、水撃、接合部の疲労は省略。耐圧を超えても建設でき、最初に加圧した一回分が全量漏れて破裂する。
- 接続 5 m ごと（2〜10 m）に 1 継手と数え、端数を切り上げる。通過質量の 0.05%（0.001〜0.5%）を各継手で失い、n 個を通過後の受渡量は投入量 × 0.9995ⁿ。管内の滞留分は未精算で、到達して引き渡す量だけ漏れを計上。真空への逸散分は回収しない。
- 回収車と結合機が設置した月産モーターと地球製駆動器で往復ポンプを回す。駆動電力・寿命は組み込んだ鉄心の依頼23の特性に従う。運転中は空運転、凍結、満槽でも電力を使い、摩耗を有効にした場合は通電時間が寿命に達すると故障する。母線からの給電率に比例して行程が進む。加熱線と融氷器は同じ回路。断電時は外部との受動熱交換と既存の基地タンクの自然減のみが続く。
- 送液の有効出力は 100 W（50〜200）、速度上限 1 m/s（0.3〜2）。断面積 A = π × 0.005² m²、密度 ρ に対して定格流量 ρ × min(A × 1 m/s, 100 W / 圧力 Pa) kg/s。水は 1,000 kg/m³、酸素は 12.8p、水素は 0.8p kg/m³（約300 K、理想気体、250〜350 K 程度を想定）。圧縮性、配管の摩擦損失と高低差、極低温槽との相変化・冷却は別計算しないので高圧や長距離の流量は楽観側。
- 出発弁で管内容積以下かつ 1 kg（0.2〜2）以下を計量室に取り分け、在庫から差し引く。押し出し時間と最後の一滴が全長を移動する時間をともに使う。受け側が満杯なら残りは管内で待機し、運転を止めても途中の液は消えず、逆転はできない。末端の弁室の保管上限は管圧で 20 L 相当（5〜40 L）、基地側の水は受け入れ上限 20 kg。これらは端部の有効容積の仮定で、単独のタンクの質量・耐圧は解いていない。基地の既存の酸素・水素槽の空き容量と自然減を反映。燃料電池に送れるのは水だけで、専用槽の水・ガス合計に対する空き容量を使う。
- 末端から 2 m（1〜3 m）以内の積替え場の氷は、基地・燃料電池へ水を送る指令中に、回路の融氷器 1 kW（0.5〜2）が依頼13と同じ 5 MJ/kg で水にする。積替え場から取った氷だけが末端の水になり、計量分が溜まるか氷が尽きるまで待つ。操作で途中停止した区間の未精算の熱は `buffer` に J で保存。電力積算 `energy` は、駆動・絞りなどで局所的な排熱となった `heat`、加熱線への `traceKwh`、融氷済みの処理エネルギー、未精算の熱の合計。
- 地形に沿い約 10 m ごと（5〜20 m）と両端で、毎分、高さ 0.1 m の地形遮蔽込み太陽可視率 V を求める。露出した管の等価外気温は 100 + 250V K（影 70〜130、日なた 320〜390）。埋設は日射変動を消して 210 K（150〜250）に固定。竣工時の管は 290 K（270〜310）。区間ごとの有効熱容量 C = 400 J/(m K)（100〜800、管・付属物・滞留流体込み）、熱通過率 U = 0.08 W/(m K)（0.04〜0.2）、保温時 0.012（0.005〜0.03）、埋設時はさらに 1/4（1/2〜1/10）。電熱線装備かつ使用を指令した場合だけ、最冷点が 283 K 未満で全長に 18 W/m（8〜30）を要求し、293 K 到達で切る。定熱源 q W/m に対し平衡温度は外部等価温度 + q/U、平衡温度との差は時間 Δt に exp(−UΔt/C) 倍になる。温度のしきい値を越える時刻はこの逆算で求める。管全体への一斉通電は日なたの区間を過熱しうる。
- 最冷点が 273.15 K 未満の水管は凍結閉塞。凍結・融解の潜熱は管の有効熱容量に含めた近似で、氷栓の体積変化は解かない。液の後端が各測点を通過すると、その点が隣接点との中間まで代表する長さで、沸点を超えた管の顕熱を 2.257 MJ/kg の気化潜熱に振り向け、蒸気は弁から失われる。液が尽きれば余熱は管に残る。沸点の逆数は 1/373.15 − (461.5/2257000) ln(p/0.101325) K⁻¹。0.01 MPa で 317.12 K、0.05 MPa で 354.07 K。臨界点近くでは 647.1 K を上限、22.064 MPa 以上ではこの蒸発判定を使わない。水の三重点未満への減圧と凍結後の昇華は省略。加熱線からの熱と環境からの正味熱流入 `exchange` の合計は、管の蓄熱変化と蒸気に持ち去られた潜熱の合計に一致する。

### 依頼26　線路・送電設備と遠景の表示

[施工・設備・配車・地図・遠景の比較写真](logs/lines26/index.html)。地表カメラ・地図・地球側の表示は同じ経路番号と施工済み長さを読む。始点・経由点・終点の予告は画面上の記号で、実体や影を持たない。施工中は結合ロボット本体を回収車に載せ、据付けた区間までを描く。次の柱が立つまでは繰り出した線を地表に置く。ワーカーとは不変の経路・支間配列を再利用し、方向や積荷の変わった台車を補間しない。地球側の模式図には受信時点の平面折れ線と進捗を送り、地形の高さ列・故障の実機しきい値は送らない。

外観の数値はすべて**仮定**。小型鉱山用の軌道・索道と柱上機器の形状を記憶から参考にした。原典未確認で、以下の表示寸法から重量、耐圧、電気抵抗は逆算しない。

- 舗装は幅 1.6 m。目地を 0.5 × 0.4 m ごとに見せ、地形とのちらつき防止に 6 mm 浮き彫りにする。レールは軌間 0.8 m（想定 0.6〜1 m）、まくら 1 m 間隔、頭頂 122 mm、車輪半径 90 mm、前後軸間 566 mm。前後の接地点を使い車体を傾け、車輪を走行距離で回す。継ぎ目は指定した隙間を両側に半分ずつ割り付ける。近接表示で頭頂と腹の砂の付着を描き分ける。
- 索道は高さ 4 m、支柱を線の横 0.63 m に立て、索から 1.128 m 下に搬器を吊る。送電線は高さ 3 m または地表碍子上 0.15 m、線間 0.45 m。両者とも支点の高さを結ぶ直線から、モデルの中央垂れ量を使った放物線で下げる。破断時は支点から垂れ、余りは地面に沿う静止形で示す。断線直後の振り子運動は省略。細線の視認用に裸線を径 12 mm、索を 24 mm、無保温管を 20〜30 mm、保温管を 80 mm で表現。継手を 5 m ごとに描き、埋設時は端末と 10 m ごとの点検部を地上に残す。
- 描画は 32 m 単位で更新。カメラから約 40〜45 m 以内でボルト等を描き、それ以遠では最長 256 m にまとめる。広角の地形では距離 55〜210 m で徐々に人工の細部を加える。23・71・186 m 格子に散らした小クレーターと、133・419 m 周期の傾きの模様は**創作**。実測の格子より細かい陰影を補うだけで、地盤の高さ・地平線・斜面の遮光・走行や採掘の計算には一切加えない。

`node tests/line-scenes.mjs` で撮影用の部材をドックに用意し、長さ 36.36 m の各線を個別に指示して実際に施工・運転する。QA ビルド後の `python tests/line-shots.py` が `tests/shot.py` を呼ぶ。変更前の遠景は変更前ビルドを `QA_HTML` に指定し `before` を付ける。施工端、接地、描画の読み取り専用性、ワーカー間の経路復元は `tests/line-view.mjs` で検査する。

#### 描画時間

比較機は RTX 5060 Ti、Edge 159.0.4402.55、1280 × 720、高画質、等速。1 場面につき描画を 15 回慣らし、300 フレームの実間隔を測った。GPU 時間は別に同じ場面を静止させ、上限なしでタイマー照会した中央値。回収車は同じ初期状態で回収指示後 390 刻みの近景。沿線と俯瞰は同じ視点で変更前の未敷設状態と、今回のレール 1 km・架空線 2 km・発電塔を配置した状態を比較。こちらの長距離配置は描画負荷用で、工期・物資の実走には含めない。

|場面|変更前 中央 / 95% 点 ms|変更後 中央 / 95% 点 ms|GPU 前 → 後 ms|
|---|---:|---:|---:|
|回収車 2.83 m|16.70 / 16.90|16.70 / 16.80|1.679 → 1.739|
|沿線 11 m|16.70 / 16.80|16.70 / 16.80|1.453 → 1.669|
|俯瞰 840 m|16.70 / 16.80|16.70 / 16.80|1.171 → 1.579|

今回の 60 Hz の表示間隔では悪化を観測しなかった。GPU 時間は増加しており、特に俯瞰で +0.408 ms。別のブラウザ検査や長時間実走と同時に行った試作時の 60 フレーム測定では、回収車の 95% 点が最大 26.5 ms まで振れた。長い測定でも全端末や重負荷時の性能は保証しない。

[変更前](logs/lines26/baseline-high.md)と[変更後](logs/lines26/routes-high.md)の同名 JSON に生データ。`HW_WORLDS=logs/lines26`、`HW_FRAMES=300`、`HW_CASES=perf-after.json` で `python tests/hardware-performance.py routes high` を実行する。対照は依頼 26 の変更前 QA ビルドを `QA_HTML` に指定し、`HW_CASES=perf-before.json`、出力名を `baseline` にする。

### 依頼26　敷地 A の採氷点への索道施工単体試験

`node tests/line-polar.mjs` の[実走記録](logs/logistics26/polar-supplied.json)。**入門、工事部材を最初に支給**。調達・製造の費用や日数は対象外で、標準積荷からの契約試走と分けた。ドックから実地形上の採氷候補 (168, −244) へ直線を引いた。氷の存在と品位はシナリオの仮定。実長 296.552 m、最大勾配 15.86%、8 径間。既定の水平張力 1,200 N では満載時の最小離隔が見積で 1.297 m となり、必要な 1.4 m を下回った。1,800 N で最小離隔 1.785 m、最大張力 2,007 N、最大垂れ 1.011 m になり、この設定で施工した。

支給した原料 108 kg、繊維 14.839 kg、電線 3 巻、モーター・駆動器・鉄接点継電器・磁気コア制御器各 1 は計 142.064 kg。回収車 0 と結合機で施工長を 1 往復 200 m までとして 2 往復。開始後 21,305.17 秒で竣工、21,770.70 秒で帰還。母線消費 51.970 kWh のうち焼結 45 kWh。続けて終点近く (169.9, −244) で採氷を指定し、回収車 0 を配車して満載発車を指示。915.53 秒後、氷 7.344 kg と乾いた原土 92.656 kg が初めて基地に着いた。配車後の消費は母線 0.462 kWh、うち索道 0.165 kWh。掘り出した 570 kg の残りは積替え場に 300 kg、回収車に 170 kg。

### 依頼26　公開課題「原子炉なしで冬を越す」の同条件比較

現実・敷地 A・種 554。上記の実走で連系契約を受けた後、無人 1 t の配車を始める前から分岐した。大型便（957 kg、749.286 Cr）で電池 3、太陽電池 2、再生型燃料電池 1、ガス槽 7、マスト 1 を (0, −30) に降ろし、通信中継を 15 Cr で購入。基地・保温の優先順位を 2、照明を消灯、蓄電と発電の循環・廃熱回収を指定した。近傍の氷を含む原土 1,710 kg を回収車で 9 回に分けて運び、うち氷 85.801 kg を処理した。直帰を試すと (12.4, −5.8) 付近で 170 kg 積みの車が動けなくなったため、南側に経由点を指示した。

**着陸から準備完了までは標準積荷の遠隔原子炉を運転した。** T+2,502,120 秒で炉を停止。停止後の 365.25 地球日が課題の対象で、着陸から炉を使わない運用は未検証。4 回ともこの時点の同一保存から開始した。地球から 5,911.130 kg、組込済み月産 439.012 kg、総支出 2,536.393 Cr、残高 238.607 Cr。電池 80 kWh、ガス 85.801 kg、砂蓄熱なし。月産セル効率 4.5%、燃料電池往復効率 48%、劣化と熱損失は標準のまま。4 線とも建設費・摩耗等を引き継ぎ、水管は停止のまま。発電塔を専用線か継電器保護付きの月産地表線に接続し、回収車での直送か定時索道での積替えを選んだ。これらの初期の切替は計時前に受信済みとした。

年の 12 等分ごとに 1 回、太陽の可視率が 0.5 超、回線速度が正、回収車が 1.19 kWh 以上で原土を取りに行く。待機期限は各期末の 1 日前。これは実験者の運用条件で、世界の保護機能ではない。両方式とも 570 kg の採掘箇所を使い切ってから次を指定した。直送では 1 回掘って帰還。索道では最初の積替え後に配車解除を送り、帰還時の車載分もドックに降ろした。計時中の指令はすべて無線待ち行列を通した。実験者は現地状態を見て送信しており、地球で画面が更新されるまで待つ遅れは含まない。

|送電と運び方（年記録）|ドック着 kg|車 0 の走行 m|生産 kWh|1 kWh 以上の期|塔の受電 kWh|発電合計 kWh|実消費 kWh|最低電池 kWh|不足 kWh|判定|
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---|
|[専用線・直送](logs/logistics26/winter-rover.md)|2,280|560.28|22.80|12 / 12|1,649.755|26,860.499|15,071.841|5.262|0|生産|
|[専用線・索道](logs/logistics26/winter-rope.md)|2,790|778.05|27.90|11 / 12|1,649.755|26,861.642|15,085.666|5.026|0|生存|
|[月産地表線・直送](logs/logistics26/winter-grid.md)|2,280|560.28|22.80|12 / 12|276.589|25,521.213|15,111.481|0|21.056|未達|
|[月産地表線・索道](logs/logistics26/winter-both.md)|2,790|778.05|27.90|11 / 12|276.589|25,522.755|15,125.510|0|21.527|未達|

* **専用線・直送で「生産」を達成。** 200、200、170 kg の順で 4 組、各期のふるいに 1.70〜2.00 kWh、全期に通信可能時間があった。これは区間ごとに少量の有効仕事を続ける課題の判定で、連続操業も「拡大」も達成していない。
* 索道併用の各期は 200、200、170、520、50、260、200、110、200、200、170、510 kg。年計は 510 kg 増えたが、配車解除が現地に届くまで回収が続いた。第 4 期には解除送信から次の指令まで約 7,924 秒を要し、次期に残った 50 kg 分のふるいは 0.50 kWh だった。年計の内訳は索道 2,500 kg、車両直送 290 kg。専用線の回では索道が 5.109 kWh を消費し、基地全体の実消費は直送より 13.825 kWh 増加。この近距離で毎期車を帰還させる運用では、走行距離も増えた。
* 第 2 期に月産地表線の帯電砂による短絡が記録された。使用中なら継電器が開き、以後は専用線への切替を指示しなかった。第 5 期に基地回路が失電した最初の時刻は直送 T+15,119,305.83 秒、索道 T+15,118,629.93 秒。専用線を使った 2 回では未使用の月産線の短絡は給電に影響しなかった。復旧・架空化・配車手順の変更による改善量は未測定。

`node tests/logistics-campaign.mjs realistic`、`node tests/logistics-winter.mjs setup` の順で共通の初期状態を作る。次に `node tests/logistics-winter.mjs rover` の末尾を表の順に `rover`、`rope`、`grid`、`both` として各回を計測する。各 Markdown は版 24 の初期状態と操作列を持ち、同名の JSON に区間ごとの到着量・電力量・故障がある。

4 記録とも `readArchive` で読込と入力列の一致を確認。生産達成回ではさらに `node tests/logistics-winter.mjs rover --verify` で、記録から復元した初期状態と 40 件の入力だけを使って 946,728,000 tick を再計算した。判定は生産で、既存の `matches` による年計・区間別・日別・前後の資産記録の比較が許容誤差 0 で一致した。

## 依頼27　建築、与圧区画、地球製の備蓄

保存版は **25**。通常保存は `lrfs25.world`、冬の記録は `0.10.0-beta.1 / 27`。版24のキーは残す。旧世界に建材・備蓄の産地や気体量を推定して書き足す移行処理はない。施工途中の梱包・積載・組立、部材の損傷、クレーンの摩耗、青写真、ハッチ駆動、環境維持の区間初期値、保守予約と個別の積算線量を保存する。地球管制の画面には受信した台帳を使い、指令の受信時点で工事を再判定する。

### 操作の順序と共用機材

1. 初号車完成後、建設一覧の「建築」で手本か規格部材を選ぶ。地面または座標で中心を決め、回転・材料・階層・東西と南北の反復数を指定する。回転時には反復方向も回る。見積もりの資材は必要数 / 手持ち。連続を選ぶと受注後に次の範囲へ移動する。施工指示は1件ずつ。登録後に1〜6で呼び出せる。青写真の保存範囲は現在の向きにかかわらず指定点から東・北へ取る。
2. 運営の「チップ・精密部品の備蓄」で格納庫と個数を選び、搬入または取出しを指示する。故障品は基地に部品を戻して保守で交換する。
3. 「居住」から補給・区画設置・管理へ進む。気体・水・放熱と電力を確保し、展開と気密試験を指示する。覆いは対象の区画で別途施工する。ハッチは接続先の番号で操作する。点検表は現在値から再判定され、契約入金後も悪化しうる。

以下の追加値、施工方式、経済設定はすべてゲーム用の**仮定**。輸入品10種の総質量・収納容積・標準単価は冒頭の Optional item 表を参照。各種64個までを基地の搭載枠とし、既存の初便と補給便の質量・容積・価格制限を同時に課す。着陸後は荷箱に入る梱包単位で回収車が運び、基地で開梱する。圧力殻を月産する工程はない。

- 線状設備と同じ作業枠を使い、レール・昇降機、回収車01、空いている結合機1台を予約する。焼結には月産分だけを使い、既存の炉・太陽炉の出力と原料を消費する。出庫した資材、運搬中、現地に降ろした資材、据付済みを区別。地球製の予約材は車上へ渡すまで船体荷重に含む。月産品は基地脇の地上保管とする。
- 車載限度200 kgから外部に固定した結合機の実質量（初期60 kg）を引く。月産の一般部材は分割した組立材を質量単位で運び、長尺材は外部に固定すると仮定。与圧キットは別に荷箱250 Lも調べる。基地で膨張室を布・気密層100 kg、160 Lと伸展支持具50 kg、80 Lに分ける。その他の地球製の枠や殻は分割しない。小物の月産品は梱包換算1,500 kg/m³。組み合わせて載る最初の便に積む。エアロックと枠だけで260 Lとなり、重量が許しても2便を要する。
- 各区画の中心から四方2 mの位置に車を寄せ、施工到達距離は2.12 m。保管品の出し入れには開口側を使う。手持ちや寸法の不整合は受注できない。受注後の経路閉塞、故障、電力不足による停止は起こりうる。架空の迂回運搬や自動補給はしない。
- 名目工期は焼結材1 kgあたり1.5 MJを8 kWで処理する時間、組立動作と1往復あたり積込4・荷下ろし4・帰着時4動作、ドックから各作業地点までの直線往復時間の和。走行は既存の速度1.5または0.18 m/s。充電、迂回、斜面、夜間、摩耗、熱や電力の制約による遅れを含まない。実際の施工は車の走行と腕の進み、炉の受熱、搭載電池と母線に従う。

### 地球製の計算チップと精密部品

既存の機械製造用の素子やコアと別の、交換用の封入品を用意した。計算チップ25 g、8 Cr、精密部品40 g、5 Cr。各2 Lは保護容器込みの輸送枠。外部保管先を一度に1区画選び、変更時は先に取り出す。1回の運搬は各64個、合計125個以下で、現地での荷扱いは4動作。計算チップを1個以上、屋根の砂が8 cm以上の完成した格納庫に入れると備蓄契約を満たす。

基地ドックまたは倉庫の位置で毎分、依頼15の原子炉直達線と、有効時の宇宙線・太陽粒子の合計線量率（Gy/h）を60で割って個別に加算する。保管場所を移しても累積値を引き継ぐ。輸送・交換作業中の短時間の線量は省略。計算チップ10 Gy、精密部品20 Gyで使用不能と仮定。積算は受入後からとし、打上げ前と飛行中の照射は扱わない。運営画面の年消費は着陸からの交換完了数を経過地球年（365.25日）で割り、残り年数は基地と倉庫の在庫合計を年消費で割る。交換前は「—」。将来の放射線損失を年消費に混ぜず、劣化数と保管場所ごとの線量率を併記する。

保守作業の「備蓄品で交換・較正」は5動作。基板には計算チップ、駆動・関節・グリップ・追尾には精密部品を1個使う。交換部の定格質量から封入品を引いた量の交換部品も必要。旧部品は廃材にし、較正可能な機械は再較正し、基板は交換品の積算線量を引き継ぐ。キャンセル時は予約品を戻す。既存の一式交換も残す。

初期装着品は備蓄を始める前から動く。ある品目で交換または線量限界による損失が生じ、その品目の予備を使い切ると、経路最適化・AI自動回収、画像の処理・転送、顧客向け通信と計算販売の有効出力が止まる。通電したままの待機負荷は残る。運用者が回復できるよう点指定の通常走行、基本指令と低速テレメトリー、月産の位置合わせ・継電器の非常停止・保温は独立。再入荷すると処理能力が戻る。これは故障の連鎖を簡略化した**仮定**。個々のアルゴリズムの計算量は解かない。

### 依頼27　非与圧の建築と屋内環境

依頼14の1 m角レール用セル8形状は、母機に接続する設備の走路・据付け規格として「建築」から選ぶ。独立した建築は幅2 m、階高3 m、格子1 m、4方向90°刻み、0〜3層目。南辺を選ぶのが0°。柱はその辺の左端（南西隅）に立つ。中心の異なる区画を半分ずらして重ねることはできない。最大1,000部材を1回に指示できる。東・北への個数で実物から青写真を保存し、相対位置と向き、材料、開口、砂厚を再利用する。新しい場所の地形、部材番号、強度、作業、在庫をその都度計算する。以下の追加寸法・材料量・施工時間・振動・遮蔽率・損傷条件はすべてゲーム用の**仮定**。測定による強度保証はない。

|部材|焼結材 kg|鉄を選んだときの月産品|据付動作数|
|---|---:|---|---:|
|基礎・敷板|32|板24 kg|10|
|杭基礎|24|柱4本|14|
|床|20|板32 kg|6|
|壁|132|板24 kg|5（焼結板はさらに 24 × 4）|
|柱|30|柱3本|6|
|梁|10|梁2本|5|
|筋交い|8|タイ4組|5|
|屋根|88|板48 kg|6（焼結板はさらに 16 × 4）|
|階段・斜路|32・28|それぞれ板32 kg|6|
|開口枠と進入板|12|柱6本、梁2本|5|

鉄製部材は依頼21の製品単位を使う。繊維補強は上表の焼結材に依頼22の複合タイを1組追加、床と屋根は2組。ガラスを選べるのは壁、開口、床、屋根で、焼結枠に6 m²の板ガラス1枚を使う。切り残しも部材に保持する。階段と斜路のための上階の開口は、切出し分を踊り場・補強縁に回す。階段・斜路は点検用の急勾配で回収車は通れない。開口の通過幅1.6 m、高さ2.4 m、外向きの長さ1 mを進入板とする。軌道上の機械を覆う場合は床のない杭基礎を用い、1 mセルと干渉しない四隅に柱を立てる。回収車の当たり判定半径0.55 m、経路探索時0.64 m。入口前の地形次第では既存の勾配限界20%を超えて走路を引けない。地面から最も高いところまでの差が0.4 mを超える区画は、既存の回収車の整地作業で事前に高低差を減らす必要がある。

「格納庫」は敷板・床・柱4本・梁2本・屋根・三壁・開口で焼結材688 kg。「遮蔽つき倉庫」はこれに初期設定8 cmの砂480 kgを加える。床と三壁以上、開口、健全な屋根があれば自作でも格納庫と判定し、8 cm以上で備蓄契約の保管場所になる。「展望塔」は階段2本、上段のガラス壁4枚を含む3層31部材。居住区の外側の覆いは別置きの支柱4本と屋根、焼結材208 kgに、初期設定12.5 cmで砂750 kg。砂はふるい残渣から量り取る。厚さを d m とすると荷重は面積4 m²に対して 4 × 1,500 × d × 1.624 N。入力上限3 m。厚くすると普通の屋根は破壊しうる。

動作時間は依頼26の荷役と同じ1動作20秒（入門1秒）。高さのために層数×2動作、砂を揚げるには20 kgごとに1動作（端数切上げ）を追加する。上階には作業半径4 m、揚程12 mのクレーンを立てておく。クレーンは地面から伸ばす自立式で、29工程 × 24動作。鉄柱12本、鉄梁4本、試験荷30 kgを含む焼結材110 kg、月産モーター1台、無処理鉄減速機1台、ねじ等1組、地球製転流器1台で計283.5 kg。軸受0.5 kgと転流器1 kgは地球製。依頼23のモーターと減速機の効率・寿命を用い、鉄心の実ロットを保持する。回収車60 W、結合機300 W、補助100 Wのうち補助回路をホイストへ接続。上階部材は各層の上端まで吊る保守的見積りとし、重力仕事 mgH を両効率の積で割った入力エネルギーを100 Wで供給する間は組付け動作が終わらない。定格パルス駆動とし、入力エネルギーをモーターの定格入力で割った通電時間に応じて、摩耗有効時はモーター・歯車の短い方の寿命を消費。熱損失は機械上で捨てる。荷役時間をまたぐリードの取り回し、ブーム旋回中の干渉、荷振れ、アウトリガーの個別反力は省略した。

#### 荷重経路と破壊

* 5×5点、0.5 m間隔の地形の最高点から0.10 m上に初期床面を置き、高さ調整した四隅の脚で地盤に接触させる。隅の有効接地半径0.18 m、再負荷剛性は幅0.18 m、径0.36 mで依頼14と同じベッカーばねを使用。施工時と現在の地面の差を隙間とし、圧縮のみの既存の釣合い計算で各反力と回転を解く。沈下は反力÷ばね定数、最大60 mm、傾斜3°で支持限界。沈下の中央変位を床高に反映。傾斜は破壊判定に使い、表示は水平を保つ。車両の重心が基礎内にあるときは積荷込みの車重と位置を加える。床上では既存の舗装相当の剛性を用い、地表のわだち・砂の巻き上げを発生させない。
* 独立した区画単位で上から下へ自重と載荷を伝える。屋根と各床は外周枠の四隅で等分、端部荷重は対応する隅へ、同じ隅の柱・壁・開口支柱には均等に配分する。梁の局所曲げは両端の集計荷重の平均を負担すると近似。反力を基礎へ二重に追加しない。屋根・上階には四隅、梁・筋交いには両端の支持が必要。筋交いだけで鉛直材を代用できない。隣接区画からの支持、弾性変形による分担の再配分は解かない。
* 断面は質量を材料密度と有効長（柱、壁、開口は3 m、それ以外は2 m）で割った等価面積 A。梁の断面係数は0.08 A、それ以外は0.03 A m³。ガラスと砂は死荷重として加える。水平材は等分布荷重 W の曲げ WL/8 とせん断 W/2。地震時は水平力に部材長相当の腕を掛け、壁・筋交い1枚ごとに曲げを分担する。継手は依頼14のくさび、支点間隔0.12 m。繊維補強は複合タイ1組ごとに180 MPa × 157 mm²の引張耐力を曲げ側に加える。温度応力は依頼14の据付温度・現在の表層温度・日射平衡温度を使い、長さ変化 αLΔT に対する拘束3%、表裏温度差の有効割合6%。現実の焼結材は種と設置番号による強度ばらつきも使う。
* 柱のオイラー座屈荷重は π² EI/(KL)²。焼結材は正方形等価断面 I=A²/12、鉄は回転半径30 mm。長さ3 m、筋交いか壁のある端では K=1、それ以外は片持ち相当の K=2。加熱時の拘束圧縮を加えた軸力で判定。月震は世界の分番号ごとに1/43,200の確率で0.025 m/s²。補給便・客機の着陸は距離 r m に応じ 0.12/(1+(r/10)²) m/s²。正のX方向へ水平加速度を1回作用させる静的等価計算。材料、継手、座屈、支持の負荷比が1を超える予測でも施工できる。施工直後・毎分・着陸時に再計算し、壊れた部材を荷重経路から除き再判定。支持喪失は負荷比2の印。破壊は短時間の崩落として一括処理し、部材と砂の質量をその場の瓦礫として残す。破片ごとの飛跡、積み重なり、撤去再利用は省略。

#### 屋内と屋外の差

屋根直下で地上階の閉じた壁の数 n を数える。依頼15の毎分の帯電砂の付着は屋外の 0.60−0.12n 倍、熱交換の有効時間と走行・作業時の保温損失は 0.75−0.13n 倍。微小隕石に対する露出面積は 0.20 × 2^(−d/0.04) 倍と仮定。回収車の露出面積は1 m²とし、既存の微小隕石事象による損傷率を駆動効率へ掛ける。外装は既存の保守で修復・交換できる。放射線は依頼15の空間線量モデルへ 1,500d kg/m²を渡す。屋根、床、壁、柱、梁、クレーン、展開した殻は発電・通信の光路計算にも反映。主要面を直方体で近似し、ガラス壁の吸収、細い枠、反射、半影の詳細は省略した。

検査は `tests/architecture-physics.mjs` と `tests/architecture.mjs`。入門で施工資材を準備した試験では、(8, −12) に南向き格納庫を建て、2往復後の帰還まで約29,407秒。完成後は基地から入口を通って庫内へ回収車を進め、同じ開口からドックへ帰還するところまで実走する。資材の調達から始める各現実度の実走と区別する。

### 依頼27　地球製の与圧区画と通路

**ゲーム内の仮定**。物性、寸法、運賃以外の価格、能力、作業時間、試験基準、指数は実在の居住設備を設計・認証する数値ではない。薄肉円筒の力の釣り合い、理想気体、集中熱容量と放射熱交換の教科書式を使った。外部資料の取得・照合は行っていない。コードは `src/habitat-physics.mjs`、`src/habitat.mjs`、手計算と運転試験は `tests/habitat-physics.mjs`、`tests/habitat.mjs`。まだ人を発生させず、代謝・実火災や傷病は扱わない。

#### 調達、施工、展開

標準価格は下表のとおり。入門の品代と全便の打上げ料金は既存の経済設定による。折り畳む物は布・引張帯・気密層・折畳み支持具を地球で一体化して出荷する。金属加工のタンク殻や繊維の補強だけでは与圧設備を作れない。

|補給の単位|kg|収納 m³|標準 Cr|展開後の有効容積 m³|
|---|---:|---:|---:|---:|
|膨張式モジュール|150|0.24|60|7|
|膨張式通路|55|0.12|20|5|
|剛体エアロック|90|0.20|35|4|
|剛体ドッキング枠・ハッチ・環境維持器|28|0.06|12|各区画に1つ|
|耐圧窓|6|0.012|5|選択式|
|補修材|1|0.004|2|1回分|
|窒素20 kgと容器10 kg|30|0.06|7|基地の減圧弁へ|
|水10 kgと容器2 kg|12|0.02|4|基地の加湿水タンクへ|

1 m 刻みで中心を選ぶ2 m角、軒高3 mの区画。四隅に敷板を据え、高低差0.40 mまでを足の調整で吸収して最高角より0.10 m上に固定する。中央の地面が床を越える場所には置けない。勾配を削る必要があれば既存のブレードで事前に整地する。隣り合う中心の距離が2 mで面が合い、高さの差が0.20 m以内なら伸縮接続枠を施工する。室は4面、通路は軸方向の2面。エアロックは片端を外扉として残す。

区画ごとに回収車01と結合機が、地球製の殻と連結枠のほか、基礎と床・内装用の月産焼結材12 kg、放熱用の月産板1 kgを搬入する。連結枠には加圧弁、ファン、除湿・脱炭酸器、小型の圧着器とドックから直線32 m分の配管・給電線を含む。延長仕様では月産板を配管用に1 kg、放熱板1枚と100 m電線1巻を追加して95 mまでとし、余長は接続部に残す。配管内の一時滞留と低圧側の線路損失は定格に含ませた近似。枝管と線の個別経路・温度は追跡しない。遮蔽砂とその屋根・支柱は別途建築する。施工済みの月産材だけを月産比率の分子に加える。焼結と運搬を除いた結合機の作業量は標準の腕動作48回分、接続1面ごとに8、窓に8、延長仕様に12を加算する。

施工完了時には殻は畳んだまま、弁は閉、気体ゼロ。外板はその場所の地表温度から開始する。管理画面で起動を指示すると通電して充填を開始する。折り畳み部は全容積換算の内圧5 kPaまで気体量に応じて膨らみ、展開した支持具は最大展開位置を保持する。圧力計の換算最小容積は全容積の0.1%。エアロックの剛体部は初めから全容積。膨張式だけが初回展開完了時に一度、初期種と区画番号から独立の抽選を行う。展開中の裂けの仮定は焼き上がりのばらつき有効時3%、部材応力のみ有効時1%、どちらも無効時0%。破れた場合も補充弁を自動では閉じない。

#### 殻・気体・隔離

室は半径0.96 m、有効厚1.2 mmの縦の円筒、通路とエアロックは半径0.925 m、有効厚それぞれ1 mm、2 mmの横筒。内圧 p kPa、半径 r m、有効厚 t mmなら周方向膜力は pr kN/m、軸方向はその半分、引張応力は pr/t MPa。仮定した継目限界150 MPaを超えると破れる。端部の応力集中を省く。初期の乾燥気体は293 Kでの設定圧に対し、モル数 n = pV/(8.314 T) kmol、質量は酸素32、窒素28、水蒸気18、二酸化炭素44 kg/kmolを使う。実際の内圧は各成分の分圧の合計で、加湿や温度によって設定値からずれる。

|乾燥設定|酸素モル分率|7 m³の室で酸素 / 窒素 kg|周方向膜力 kN/m|張力による応力 MPa|
|---|---:|---:|---:|---:|
|101.325 kPa|0.21|1.96 / 6.44|97.27|81.06|
|70 kPa|0.30|1.93 / 3.94|67.20|56.00|
|34.45 kPa|1.00|3.17 / 0|33.07|27.56|

火災指数は (酸素モル分率/0.21)² × p/101.325、減圧症指数は窒素分圧/34.45、出入りの手間は8分＋窒素分圧1 kPaあたり2分。比較用の仮定であり、発生確率や実際の与圧服の手順は推定しない。運用中の圧力設定は据付時のまま保持する。

空気は成分ごとに区間の初期質量 m に対し m(1−exp(−kΔt)) kgが失われる。k は通常0.002/86400 s⁻¹、貫通時は0.003 s⁻¹、外扉開放時は0.25 s⁻¹をそれぞれ加算する。電源と補充弁が有効なら依頼24・26の基地酸素タンクと地球製窒素容器から、設置順に酸素・窒素を各目標量まで補う。定格は合計1 g/s、乾燥気体の質量不足が0.1 g以内なら微量弁1 mg/s。空の容器は基地に残る。基地での製造・蒸発・給油・送液後の残量が上限。微小隕石は依頼15の1.5件/(m² 年)、1%が貫通する仮定で、室5.4 m²、通路・エアロック3.7 m²の投影面積に建築の防護係数を掛け、毎分の乱数で試す。補修材は施工時に搭載するか、別便で取り寄せて回収車と結合機で追加搬入できる。運用者の指示で150 Wの電動圧着器を定格600秒動かすと1回の貫通を補修する。再試験が必要。

ハッチは両側の展開後、プレイヤーが開閉する。内扉・外扉とも1操作に環境維持回路の60 Wで2秒を要し、無通電では現在の位置を維持する。開いたハッチの連結成分内では分圧を瞬時に等しくすると仮定し、各気体の質量を V/T 比で配分する。各区画の壁温を保ち、気体の移流による顕熱移送は省略。外扉を開けたまま内扉を開ければ接続先に減圧が及ぶ。試験・漏出判定の区間を外扉開放中1秒、貫通中10秒、通常60秒以下に分割する。施工後の掘削・衝突でいずれかの足元が据付時から0.10 mを超えて上下すると、固定部破損と貫通、給電断を生じると仮定。床は変形後の地面に着座し、現段階では基礎の再建はできない。

#### 水、熱、受け入れ

管理画面で加湿水の供給源を地球便、基地の融解水槽、再生型燃料電池の水槽から選ぶ。人がいないので二酸化炭素の発生源は初回充填時に連結枠の校正用封入試料から出す2 gだけ。定格1 mg/sで吸着して保持する。相対湿度は45%を目標に定格20 mg/sで加除湿し、凝縮水を次の加湿に優先して使う。飽和水蒸気密度を Clausius–Clapeyron の近似で 0.0173 × (293/T) × exp[5300(1/293−1/T)] kg/m³と仮定。氷への凝固・霜と無通電時の自然凝縮は扱わない。

給電は「居住区・環境維持」回路の時間割、優先度、燃料電池を含む母線の供給量に従う。ファン・分離器・計器の基本負荷70 W、292 K未満で電熱器400 W、294 Kを超えると放熱循環ポンプ30 W。充填の気化器450 W、酸素1 kgに420 kJ、余った気化器の電力は外部の弁体から放熱する。水の気化潜熱は2.5 MJ/kg。外板・機器の有効熱容量 C = 90 kJ/K、地表との熱コンダクタンス U = 1.2 W/K。機器熱と日射から放熱板の放射、気化・加湿分を引いた熱流を Q Wとし、T は平衡値 (地表温度＋Q/U) との差が区間 Δt ごとに exp(−UΔt/C) 倍になる。地形から毎分求める床上1.5 mの日照率に太陽定数と投影面積の2%（窓ありならさらに0.07 m²）を掛け、屋内の熱影響係数を適用する。放熱板は0.9 m²、延長仕様は1.35 m²。放射率0.9、地表形態係数0.5で 0.9σA(T⁴−0.5 T地表⁴) Wの正の部分を循環ポンプ作動中だけ排出する。熱と分離、弁、圧着は供給電力比で動く。

起動後にハッチと外扉が閉じ、温度280〜304 K、圧力と酸素分圧が目標の±5%に入ると気密試験に移る。補充を止めて900秒間、乾燥気体の減少量が1日あたり1%相当以下なら合格する。閉じた区画で再度給気し、試験結果と現状を別々に記録する。点検表は全区画がつながり、室3つ・通路1つ以上、試験合格と現在の保圧、環境維持運転・適温・湿度25〜75%・二酸化炭素1 g未満、全屋根の砂厚、備蓄日数、閉じた退避室とエアロック、地球通信を照合する。通信障害有効時は基地給電と中継を含む実効回線、無効時は基地通電で判定する。遮蔽基準は依頼15の太陽粒子に対する半減厚0.125 m（187.5 kg/m²）で、銀河宇宙線に対する半減厚は0.5 m。屋根は横からの原子炉直達線を減衰させない。線量表示はSi換算で、放射線効果無効時も比較値を表示する。仮に1人1日あたり酸素0.8 kg、水3 kgとして現在の漏れを足し、窒素は漏れ分を数え、使える在庫が各3日以上を点検する。備蓄予測で将来の製造・蒸発・他設備の消費は見込まない。

### 依頼27　建物の表示、内部見学と描画時間

- 規格部材は月面座標で描く。12 m 四方単位でまとめ、先頭部材と視点の距離が 25 m 以内になると細部を追加し、29 m 以上で省く。与圧区画は個別に 25 m と 30 m を使う。1 m の配置ガイドは選択地点の前後左右各 5 m を 0.25 m ごとに測って地表から 18 mm 上に重ねる。地球管制の外観は既存の基準平面と受信済みの建物だけを使う。明るさ・色・陰影、布の折り畳み、金具・床・杭などの造形寸法、砂留め、表示の分割と距離はすべて**描画上の仮定**。備蓄箱は在庫を最大 6 段のまとめ箱で示し、個数は台帳で読む。
- 搬入済み資材を現地の梱包として示し、組立時間に応じて規格部材を順に表示する。梱包の線寸法倍率は残量を 340 kg で割った値の立方根を 0.08〜1 に制限する**表示上の仮定**。クレーンの旋回と巻上げは工程の進みを示す模式動作。形状毎の把持・吊荷の揺れは解かず、強度と遮蔽は区画の組立完了時から評価する。膨張は格納姿勢から展開に移ると外形高さを全高の 26.7% から膨張率に比例して伸ばし、基礎の高さは変えない。
- 床のある区画または膨張済みの室で「内部見学」。WASD・矢印で移動、ドラッグで視線を回し、Esc で退出する。VR は依頼18の WebXR セッションを共用し、左スティックで移動する。地球管制でも見学できるよう、計画模型に仮想照明を置いた独立表示。見学用のカメラ、照明、観察者を世界に発生させない。住民・身体接触・機器操作の模擬は未実装。XR は着座方式で頭の向きを反映し、位置はスティックで動かす。実ヘッドセットでの検証は未実施。
- 歩行速度 1.14 m/s、視点高は床から 1.55 m、室内では基礎上 1.477 m、時間刻みの上限 0.22 秒、移動判定は 43 mm 以内に分割。非与圧側は半径 16 cm と段差 26 cm、階段は折返し式で左右 40 cm の位置に幅 74 cm、16 段、水平長 1.24 m の急な昇降路として扱う。与圧側では機器の内側の中央範囲と、開いたハッチの中心から横 21.6 cm 以内を移動可能とする。すべて**見学用の仮定**で、歩行用設備の安全性を評価していない。
- 画像の再現は `node tests/town-scenes.mjs`、`node build.mjs --qa`、`python tests/town-shots.py`。内部では通常の「内部見学」を呼ぶ。撮影時のみ部品・酸素・水などを用意し、通常の搬入・施工・膨張とハッチ指令を使った。実走記録は別に示す。[格納庫](logs/town27/hangar.png)・[遮蔽つき倉庫](logs/town27/store.png)・[展望塔とクレーン](logs/town27/tower.png)・[折り畳み](logs/town27/folded.png)・[展開後](logs/town27/inflated.png)・[3室と通路・エアロック](logs/town27/linked.png)・[内部見学](logs/town27/inside.png)。
- 描画試験だけは完成した格納庫 142 棟 × 7 部材と基礎 6 枚を配置した。空の初期状態と同一の俯瞰視点・高画質・等速、1280×720、Edge 159、RTX 5060 Ti、各 60 フレーム。両場面ともフレーム間隔の中央値 16.70 ms、第95百分位 16.80 ms で、表示上限 60 fps に達した。静止場面での GPU 時間は別計測。[生データ](logs/town27/town-high.json)と[測定概要](logs/town27/town-high.md)を参照。PowerShell では上記の撮影準備後に `$env:HW_WORLDS='logs/town27'` と `$env:HW_CASES='town-perf.json'` を設定し、`python tests/hardware-performance.py town high` を実行する。

|追加部材|フレーム中央値|第95百分位|描画呼出|三角形|GPU 中央値|
|---|---:|---:|---:|---:|---:|
|0|16.70 ms|16.80 ms|246|2,886,785|1.715 ms|
|1,000|16.70 ms|16.80 ms|293|3,039,857|2.505 ms|

### 依頼27　標準構成から受け入れまでの実走

`node tests/town-campaign.mjs intro`、`node tests/town-campaign.mjs standard`、`node tests/town-campaign.mjs realistic` でそれぞれ標準初便の着陸から実行する。初便の貨物・所持金・種・現実度別の単価と倍率は既定値。依頼21の実走と同じく、指令は月面で受信した時点から入力する。操作者が画面を読む時間と指令待ち時間は含めない。資金や材料の追加、天候や故障の書き換えは行わない。表の合格時刻は最後の契約の入金時、終了はその工事から回収車が帰還した後の再確認時。全条件を再検査した。

|現実度と計測記録|合格までの秒|終了までの地球日|初便以外の補給|補給品 kg|初便支出 Cr|補給支出 Cr|終了残高 Cr|月産比率|
|---|---:|---:|---:|---:|---:|---:|---:|---:|
|[入門](logs/town27/intro-table.json)|1,817,891.2|21.041|4便|1,518.09|1,211.99|841.00|1,005.01|48.33%|
|[標準](logs/town27/standard-table.json)|2,243,101.5|25.966|4便|1,518.09|1,294.54|907.14|488.32|48.33%|
|[現実](logs/town27/realistic-table.json)|2,119,341.8|24.533|4便|1,518.09|1,294.54|907.14|673.32|48.33%|

|現実度|格納庫 Cr|備蓄 Cr|気密 Cr|連結 Cr|受入 Cr|新規契約合計 Cr|既存契約 Cr|気密合格後の残高 Cr|
|---|---:|---:|---:|---:|---:|---:|---:|---:|
|入門|114|150|192|222|270|948|660|706.98|
|標準|95|125|160|185|225|790|550|310.61|
|現実|120|155|200|230|280|985|550|395.61|

既存のふるい・セル・増車、電解炉・鉄・タイロッド、酸素1 kgと越夜の収入を使った。新規契約は順に一度ずつ支払う。操作や調達を契約順に限定しない。初便着陸質量4,191 kgと補給品を合わせた地球分5,709.09 kg、稼働中の月産分5,339 kg。月産比率は後者を両者の合計で割る。倉庫と居住区に載せた砂4,230 kgを含む基地全体の質量比で、圧力殻は全数輸入。全実走で訪問者売上・酸素販売・計算収入は0 Cr。

|補給順|機種|荷物|kg|m³|入門 Cr|標準・現実 Cr|
|---|---|---|---:|---:|---:|---:|
|1|中型|溶融電解炉、押出機、切削機|490|1.440|225.375|244.286|
|2|小型|タンク、酸素抽出装置、計算チップ2個、精密部品1個、水1容器、補修材2枚|284.09|0.914|203.675|218.286|
|3|小型|室1、枠1、窓1、補修材3枚|187|0.324|121.975|132.286|
|4|中型|室2、枠4、通路1、エアロック1|557|1.040|289.975|312.286|

標準では3・4便だけで444.57 Cr。最初の気密合格時は最終便に1.68 Cr足りず、越夜契約80 Crが入る1,719,881.4秒まで待った。現実は新しい契約の単価が高く、そのまま発注できたため終了が標準より早い。比較として標準の客機1機の着陸15 Cr、1日分の給電24 kWhと通信21.6 GBおよび全サービス加算が2.26 Cr、酸素50 kgの販売が5 Cr。満額なら合計22.26 Crで差額は補える。ただし着陸場・給電線の準備、客機の到着、夜の保温と回線の維持を要し、売った酸素を充填用に使うことはできない。

|現実度|区画の消費電力積算 kWh|充填・補充の酸素 kg|残り酸素 kg|空気の日数|水の日数|点検|
|---|---:|---:|---:|---:|---:|---:|
|入門|109.00|13.677|7.12|8.61|3.26|8/8|
|標準|67.91|13.684|7.02|8.49|3.25|8/8|
|現実|76.16|14.988|5.82|7.03|3.25|8/8|

格納庫は (7, −13)、倉庫は (11, −13)。倉庫の砂8 cm、チップ2個、精密部品1個。酸素を21 kgまで貯め、Y = −21 m、X = −10 mから東へ2 m刻みで室・通路・室・室・エアロックを施工した。全区画を窒素不要の34.45 kPaに設定し、窓は最初の室だけ。各区画で展開直後に気密試験を行い、現実では通路の展開時に生じた破れを搬入済みの補修材で修理した。5つの区画をそれぞれ12.5 cmの遮蔽砂で覆った。実走の選択は一例で、酸素濃度による火災指数はこの設定で最大になる。

構造・気体・保守の検査は `tests/run.mjs`、手計算は `tests/physics.mjs` から呼び出す。途中保存、同じ入力での30 Hz進行と一括進行、電源断、隔離・貫通、在庫の引当取消、部品の線量と在庫切れを含む。操作の撮影には上の実走の保存データを使い、QAビルド後に `python tests/town-ui-shots.py` を実行する。撮影スクリプトは `tests/shot.py` を起動し、一覧・回転・ホットバー・施工指令・ハッチ・備蓄の取出しも検査する。

[範囲指定と施工見積もり](logs/town27/build.png)・[与圧キットの内訳](logs/town27/pressure.png)・[内圧3種](logs/town27/pressures.png)・[実走の点検表](logs/town27/checklist.png)・[断面と線量](logs/town27/section.png)・[現実の地球管制での線量](logs/town27/section-real.png)・[現実の備蓄台帳](logs/town27/chips-real.png)

3種類の実走後に `node tests/town-results.mjs` で積載量・収入・本表を照合できる。各実走の4枚目の覆いが完成した保存から始め、回収車の充電を待って最後の覆いを発注する。12,345刻み後にもう一度保存して再開し、初便から続けた場合の終了時刻、残金、契約、部材、区画・気体・熱、車両と備蓄が一致することを検査する。

<a id="crew28"></a>

## 依頼28　住民、安全管理、宇宙服

**保存形式は版26**。版26の記録がないときは同じブラウザーの版25の世界を一度読み込み、旧記録を残す。月面と地球側の受信済み・伝送中の状態に、空の住民台帳と未払いの5件の契約を加える。過去に購入した機器、価格、残金、入金履歴は維持する。予約、帰還機、勤務、各人の線量、消耗品、室内の故障、事故に至るまでの経過時間、勧告、補償、作業中の工具と服、歩行の帰路も保存する。画面の向きとVRセッションは再開時に引き継がない。

運営の「人」で有人便の発注と勤務を扱い、「安全」で警報と対処を扱う。詳細設定の「ロボット専用」またはゲーム中の設定で住民と人的事故を切れる。予約済みの便や在住者がある間は帰還を済ませてから切り替える。無人でも依頼27の漏れや損傷は起きる。過去の報告、補償、信頼、既に発生した操業停止は消さない。

この節の価格、契約条件、工期、作業性能、人体と安全の数値は、先行する計算を引き継いだものを除いてすべて設計上の**仮定**。特定の人や実在の事故を題材とせず、医学的予測や現実の運用基準に使わない。

### 有人便と交代勤務

実装は `src/crew.mjs`。以下の運賃、装備、搭乗人数、日数、時間、能力、動力、寸法は既存の軌道・エンジン・地形・価格設定を参照している箇所以外は**ゲーム上の仮定**。実機の有人認証や医学的な許容値を表すものではない。名前はゲーム用に用意した姓と名の組み合わせで、実在の人物との関係はない。

#### 地球からの往復

- 初期提案は短期 2 人・7 日・1 日 8 時間勤務。発注で 2〜4 人、1〜120 地球日、1〜24 時間、入域するエアロック、予備セットと排水再生器の有無を指定する。1 便分の運賃を予約時に払う。地球の運航者が経過時刻 0 から 7 地球日ごとの窓に 1 機まで打ち上げる。待ち時間と飛行時間は別。補給便と同じ基準軌道で 265,431.067 秒、終端は既存の 30 Hz。着陸質量の上限 4,200 kg と打上げ代には初便の特大型を使う。軽いときの軌道の微小な違い、有人便の飛行中の事故、上段の落下は省略し、無人貨物便の全損の抽選を適用しない。
- 地球製の機体乾燥質量 1,140 kg に与圧移送車と収納部、通信、移送中の生命維持、帰還用の弁・電源の整備カートリッジ 2 個を含む。乗員と個人装具 85 kg/人。月周回軌道へ上がって地球側の帰還船へ乗り継ぐ。4 席すべての帰路を確保するため、依頼 12 の往復計算の上昇側を使って、(1,140 + 4 × 85) × [exp(1,900 / (360 × 9.80665)) − 1] = 1,055.08 kg の帰還推進剤を積む。酸化剤 820.62 kg、メタン 234.46 kg。基地の酸素や販売在庫と混ぜない。離陸 7 秒後から先の飛行は運航者の担当とし、月面側には乗務記録を残す。
- 乗員数を N、予備込みの日数を D とする。食料 0.8ND kg、呼吸用と通常漏れの見込みで酸素 (0.84N + 0.05)D kg。水は通常 3ND kg、90% 回収器つきで 0.3ND + 3N kg。後者の末項は運転開始の水。3 品の 10% を容器・包装に見込み、毎便 105.3 kg の宇宙服・工具一式を追加する。選択式の予備セットは D を 3 日分増やし、2 kg の脱炭酸カセット 8 個と 1 kg の継ぎ目補修材 8 個、計 24 kg を追加する。回収器を運ぶ便は 40 kg を加える。交換後の機器と空容器は基地に残る。補給品合計 M kg を移送車から基地に引き渡した時点で地球由来質量に加算し、乗員と帰還機は含めない。
- 便代は特大型の打上げ代に、地球の購入費倍率 × (機体・帰還契約 95 + 0.04M + 乗員支援 8N + 再生器選択時 25 + 予備選択時 18) Cr を加える。連続駐在中に補給と人員交代を行う便も同じ。地上に再生器が残っていれば追加の再生器を発注しなくても通電中は使える。その場合、新便の水は回収なしの量で積む。既存の探査機と客機枠を共有し、有人便には探査機の着陸料や酸素代を二重に払わない。

#### 受け入れと帰還手段

- 有人便の搭乗口には接続している展開済みのエアロックと居室が要る。内圧・気密試験・空調・遮蔽・備蓄などに不備があっても発注はできる。推奨人数は居室容積から退避先の 1 室を除いた分を 3.5 m³/人、退避先は 1.75 m³/人として換算。予定人数の空気・水の継続日数を予定日数で割った比に人数を掛け、食料は利用可能量を予定 1 人分で割る。電力は今の余剰発電を、各人が別室で給気する場合の気化器 450 W と有人機器 30 W、再生器にさらに 30 W の和で割る。これらと 4 席の最小値の整数部分を示す。窓待ち中の旧乗員の消費、夜や給電制限、製造、将来の損傷や交換は予測に入れない。滞在予定が過ぎても帰還や補給を自動で発令しない。
- 最初は既存の客機枠 (3.8, −13.5) m。地球製の着陸脚をコンパクトに開く仕様で接地半径 1.6 m、周囲の構造物と中心から 1.8 m、回収車と 2.4 m、セル中心と 3.2 m、炉・塔と 4.1 m を空ける。他船とは相手の接地半径 + 3.1 m。勾配 20% 以内。未舗装でも降りる仕様で、この場所の噴流は従来の客機同様に省略。客機枠を使用中の交代便は補給便と枠を共有し、補給着陸位置の指定値、未指定なら (−2, −32) m を使う。こちらでは大型の脚開度・敷地・着地時の砂を適用する。脚の開度は描画と地上占有の区分で、両方とも特大型の打上げ費・質量上限を使う。二つの場所を交互に使うので、交代要員が着くまで前の帰還機が残る。
- 乗組員が地球から運んだ与圧移送車で、ランプと指定エアロックの外側 2 m 地点を往復する。回収車用 0.5 m 格子で障害物と 20% 勾配を検査し、水平経路長 L m に対して 60 秒の搭乗・切離し、L / 0.25 秒の走行、60 秒の接続・引渡し。移送は 0.5 秒以内の刻みで走行し、建物・着陸機への余裕 0.45 m、回収車との距離 1.05 m を検査する。障害物があると進行せず、運用者が除いてから再試行する。車載電池 3 kWh から作動中 0.5 kW を引く。動力、空調、接続機構を含み、損失は車外に逃がす。路面の勾配による消費変動やサスペンションは省く。乗降時に閉じた外扉へ気密カラーを合わせ、密閉したまま人と貨物を受け渡す。車体はエアロック脇で折り畳んで待機する想定。移送中の乗員は船の専用生命維持系を使い、個別の船内代謝・待機時間の上限は計算しない。
- 交代便の到着時に船外活動中なら、交代要員は着陸機で待つ。交代時は旧班がエアロックまで歩き、新班へ引き継ぐ。旧班は専用車で旧機へ戻る。緊急帰還ではプレイヤーの指令で現班を帰還機へ運ぶ。帰還機の弁の作動用カートリッジは着地または交換から 120 日で作動圧を失う寿命モデル。期限を超えた場合、機体を失った場合、客機枠で衝突により地盤を失った場合に帰還不可となる。勤務中の要員に操作させる内蔵整備機は封入済みカートリッジと専用電源を 1 組消費し 900 秒で交換する。地盤破壊は直せない。長期滞在の運用では交代終了まで旧機の寿命も必要。

- 接岸点が工場前の走行域外（y > −2 m）にある場合、または幅の余裕 0.64 m で既設の建物・区画と干渉する場合は、そのエアロックでは発注できない。着陸時に改めて地形・障害物を含む移送経路を探索する。発注後の工事などで発進できず、乗員がまだ着陸機内にいる場合に限り、再試行または新着便の帰還を選べる。新着便を帰す場合は搭載済みの上昇用推進剤を使い、未引渡しの貨物は降下段に残すと仮定する。位置と質量を帰還記録に残し、貨物の回収と残置物による障害は省略する。基地在庫、滞在人数、引渡し済みの輸入量は増えず、返金はない。

#### 人の配置と勤務

- 運用主任・整備技師・環境技師・研究員を乗員数分だけ割り当てる。寝台は施工順で、複数室あれば最後の室を空け、残りの室の順に割り当てる。入居・退避・退避解除・帰還時の移動は実際の接続をたどる。乗員が手回しで内扉を 3 秒で開け、同じ方向の班が 1 人 2 秒で渡り、元が閉じていた扉を 3 秒で閉める。開いた扉を通って気体も移動する。開放状態だった扉は開いたまま。退避室と退避の時刻はプレイヤーが決める。
- 1 日の勤務開始時刻は 24 時間を人数で等分した各区間の開始時刻。勤務や船外活動で 1 時間ごとに疲労が 1/24 増え、休息で 1/16 減る。疲労を 0〜1 に制限し、事故の猶予と研究能率に反映。現地管制や整備などの役割は交替可能とする。研究は給電中の基地・居住区の機器で、健康な勤務者が行う。研究収入は 5.4 × 既存の訪問 1 日あたり単価 × (1 − 区間末の疲労) × 実働秒数 / 86,400。移動・退避・船外活動中の当人と調査停止中は加算しない。通信断では記録を蓄積し、給電と通信が戻った時点の信頼係数を掛けて入金する。小容量の実験記録を既存回線に載せるとし、伝送容量の競合は省略した。

- 船外で作業中の人がいても、基地内の班に退避・解除の指令を送れる。出入りの最中はエアロックを使う手順が重なるため、船内班への移動指令を受け付けない。船外の人には別途帰室を指示し、再加圧と船内班の扉の操作が終わってから、継続中の退避指令があれば退避室へ、解除済みなら居室へ歩かせる。全員の退避を確認するまではフレア退避の契約には算入しない。

手計算は `tests/crew-physics.mjs`、有人便の予約・着地・受け渡し、通路の閉塞、保守、緊急帰還、途中保存と一括進行の比較は `tests/crew.mjs` に収録した。

#### 4 人で 1 年の連続運転と契約金

再現は `node tests/crew-year.mjs intro`、`node tests/crew-year.mjs standard`、`node tests/crew-year.mjs realistic`。種 554 の運用試験。事前開発を省き、居住設備、炉の設置、最初の酸素 60 kg を試験の初期条件として与えた。標準初便から資材を調達する開発費・工期の試験とは分けて読むこと。初便は特大型で、核分裂電源・蓄電池・回収車・交換部品・タンク各 1、水 2 容器。入門は船内電源、標準・現実は炉を (−300, −400) m に配置済みとし、送電線 530 m、2 kV、遮蔽 800 kg。居住区は依頼 27 の実走と同じ (−10, −21) m から東へ室・通路・室・退避室・エアロック、すべて 34.45 kPa、窓なし、放熱板 1.35 m²、鉄の覆いに砂 50 cm、退避室は 75 cm。各区画は空から充填し、気密試験を行う。

指令は受信時点で投入する。地球との通信待ちを入力時刻に加えない。現実では回線が切れていた時刻の注文もこの条件で投入し、研究費の入金には実際の回線の有無を反映した。担当者による運用を試験スクリプトで再現し、ゲーム内で自発的に点検・避難・交代する仕組みは置いていない。

- 毎便 4 人・98 日・8 時間勤務、予備と回収器を選択。打ち上げ窓を見て着陸後 83 日を過ぎたら次便を発注し、91 日間隔で交代。5 便の着地質量は各 3,585.27 kg、うち補給品 1,050.19 kg。5 便目は 1 年達成の約 1 日前に到着する。
- 予告を受けて 26 回退避し、フレア通過後に各居室へ戻した。吸着器 80% で切替 18 回、継ぎ目の疲労 50% で 5 区画を整備。船外活動 1 回で回収車 01 のブレードを交換した。着地・開扉・作業・故障・契約・支払いを `advanceTicks` で進め、3 条件とも 31,536,000 秒の連続常駐を達成、事故報告 0 件、全員健康、信頼 100%。
- 到着契約は 870,402.17 秒、30 日契約は 3,462,402.17 秒。既に退避を実施していたため、その契約も同時入金。部品交換 3,463,079.13 秒、常駐 1 年 32,406,402.17 秒。この 1 年間の居住区の呼吸用酸素は 1,226.38 kg、食料 1,167.98 kg、水回収量 3,941.93 kg、回収できなかった排水 437.99 kg。船外では服の独立タンクを使用した。

|現実度・実走記録|初回有人便 Cr|無事故 30 日 Cr|フレア退避 Cr|部品交換 Cr|4 人 1 年 Cr|5 契約計 Cr|個人最大累積 mSv|
|---|---:|---:|---:|---:|---:|---:|---:|
|[入門](logs/crew28/intro-year.json)|288|432|312|384|1,440|2,856|18.39|
|[標準](logs/crew28/standard-year.json)|240|360|260|320|1,200|2,380|42.40|
|[現実](logs/crew28/realistic-year.json)|300|450|325|400|1,500|2,975|42.40|

|現実度|予約前 Cr|有人 1 便 Cr|5 便の支出 Cr|研究収入 Cr|既存の越夜契約 Cr|終了残高 Cr|
|---|---:|---:|---:|---:|---:|---:|
|入門|648.41|419.85|2,099.26|2,616.51|96|4,117.65|
|標準|487.46|449.54|2,247.72|2,180.42|80|2,880.17|
|現実|477.46|449.54|2,247.72|1,744.34|80|3,029.08|

### 代謝、被ばくと事故調査

ここでの数値、判定時間、運用基準はすべて**ゲームの仮定**。公表された宇宙ステーションの生活物資の桁を記憶に基づいて参考にした。実在の人物・事故をモデルにしていない。医療上の許容値や実在の宇宙服の手順には使えない。実装は `src/habitat.mjs`、`src/safety-physics.mjs`、`src/safety.mjs`、報告の語句は `src/safety-text.mjs`。手計算と運転検査は `tests/safety-physics.mjs`、`tests/safety.mjs`。

#### 1人1地球日（86,400秒）の仮定

|項目|採用値|想定する幅|
|---|---:|---:|
|消費酸素|0.84 kg|0.6〜1.2 kg|
|発生 CO₂|1.0 kg|0.7〜1.4 kg|
|地球製の食料|0.8 kg|0.6〜1.2 kg|
|飲用・調理水|3.0 kg|2〜5 kg|
|排水回収率|未装備 0、装備時の定格 90%|75〜95%|
|代謝熱|95 W|75〜140 W|

呼吸は実際にいる区画の酸素を使い、酸素が不足すると CO₂ 発生も同じ比率で減る。理想気体の分圧は `m R T / (M V)`。水以外の代謝の質量差は残渣と体内貯蔵量の差引として記録する。着用中は服の回路で計算し、室内と二重に計上しない。人が運び込んだ備蓄のうち酸素は既存の補充弁から供給し、不足分は基地酸素槽から取る。飲用水は有人便の備蓄、次に依頼27で選んだ給水元を使い、加湿器は逆順とする。回収水は同じ区間内に循環させ、正味の取水量と回収できない排水量は等しい。停電時の回収率は0、部分給電時は供給率に比例。回収した水、回収できなかった水、食料と呼吸酸素は別々に積算する。

居住中は1人につき分離・循環に30 W、回収器があればさらに30 Wを依頼27の回路から取る。供給電力と代謝熱を区画の熱収支に足す。宇宙服の充電は100 Wのうち80 Wを電池に回す。環境維持の連結枠の脱炭酸器には有人運転段があり、居住開始で従来の校正用1 mg/sから定格60 mg/sになる。累積除去量90 kgで吸着・再生器の摩耗限界、80%で予告する。除去済みの質量は各区画の台帳に残す。故障前は整備で清掃・較正でき、摩耗限界後は有人便の予備カセットが必要。カセットは移送車から受け入れたときに循環系の共用予備ラックへ取り付けたものとする。プレイヤーの指令で区画ごとの通気経路を切り替え、1個を消費する仮定。切替弁は予備器に組み込んだばねを使い、切替時間を省略する。停電中は切り替えても脱炭酸は再開しない。備蓄の切替、区画の隔離、退避、帰還はプレイヤーが指示する。

無人の設備単体検査には依頼27の1人3日分を残した。有人便の計画では人数と日数、積載予定の消耗品、回収設備、現在の漏れを用いる。到着後の現地の点検表は予定帰還までの残り日数を1日単位で切り上げ、最低1日とする。ほかの未到着の補給や今後の生産、蒸発、他用途の消費は予測に含めない。短期の遮蔽点検は12.5 cm。30日を超える滞在ではさらに各居室の年線量予測が250 mSv以下かを検査する。これらの目安を下回る場合にも派遣を選べる。

#### 個人の線量計

依頼15の粒子事象と同じ種、同じ地球日と時刻を使う。発生確率は地球日ごとに8%、1回1時間。前兆を現地で30分前に検出する仮定。到達時刻までに退避を完了し、全員が12.5 cm以上で覆った指定の退避室に1時間とどまると退避契約の条件を満たす。機材の放射線設定を切っても、住民を有効にした場合は個人線量計を全現実度で動かす。

居場所の上の砂厚を d m とし、背景を `0.013 × 2^(−d/0.5)` mSv/h、太陽粒子の追加分を `30 × 2^(−d/0.125)` mSv/h とする。さらに依頼15の原子炉直達分をその距離・熱出力相当の発電量・炉の遮蔽で計算して加える。Si 線量1 Gyを便宜的に1 Svに換算する極めて粗い仮定。宇宙服・移送船の殻の遮蔽は省略。年の見積もりは365日、基礎分8,760時間と期待値29.2回の太陽粒子増分を合計する。

|砂厚|平常 mSv/h|フレア中 mSv/h|年間期待値 mSv（炉なし）|
|---:|---:|---:|---:|
|0 cm|0.013|30.013|989.88|
|12.5 cm|0.01093|15.01093|533.76|
|50 cm|0.0065|1.8815|111.69|
|100 cm|0.00325|0.12044|31.89|

実績は世界の積分区間ごとの線量率×時間。年は世界時0から365日ごとに区切り、年250 mSvまたは生涯600 mSvに達すると帰還要と表示する。フレア1回の積算が20 mSvに達した場合は事故調査の対象。職業上の管理限度と短期事象の閾値は別に判定する。

#### 減圧、摩耗と火災

依頼27の通常漏れ `0.002/86400` s⁻¹、エアロック外扉の加算 `0.25` s⁻¹を継続する。貫通は等価穴面積 A mm²、容積 V m³に対し `k = 0.021 × (A/100)/V` s⁻¹を加える。標準穴100 mm²、7 m³では従来の0.003 s⁻¹。消火用の手動排気弁は開放時に `0.12/V` s⁻¹を加える。開放ハッチでつながった気体の漏れ係数は V/T の重みで平均し、呼吸による分圧低下を r kPa/s とすれば、補給停止・等温で現状 P から酸素分圧12 kPaに達するまで `ln((kP+r)/(12k+r))/k` 秒。実際には気温と補充が変わる。貫通中は10秒以下、外扉開放・消火排気・火災中は1秒以下の間隔で解く。

有人運用開始後、封止材と同じ接合部を通る端子の消耗度は、区間秒数を180日分の秒数で割り、内圧を70 kPaで割った比の2乗を掛けて積算する。70%で警告し、70〜100%の範囲で通常漏れを1〜25倍に線形増加。100%で継ぎ目に貫通が生じる。従来の殻の応力限界、地盤沈下、展開損傷と微小隕石も各々の原因として記録する。

連結枠の端子消耗80%以上、環境維持運転中、酸素分圧10 kPa以上、可燃被覆残量あり、かつ区画消費 kW × 火災指数が1.5以上なら発火。指数は現在の実測値から `(酸素モル分率/0.21)² × 全圧/101.325`。地球製の端子被覆0.1 kgを炭素で近似し、毎秒50 mg × 指数の速さで燃焼、炭素12 gにつき酸素32 gを消費しCO₂ 44 gと384 kJを区画に渡す。酸素分圧10 kPa未満か燃料切れで消える。連結枠の使い切り消火剤は端子を900秒間覆う。手動排気では酸素の供給が続くことがあり、つながった区画も減圧する。

予防整備を指示すると、開放ハッチ内にいる健康な乗員が有人便の整備材1 kgをセットする。代替はその区画に搭載済みの未使用の地球製補修材で、貫通していない場合に連結枠の圧着器が使う。50 W、定格600秒で端子・継ぎ目を再施工し、故障前なら脱炭酸器を清掃する。故障後の代替手順として、その区画を空にし、補充を止め、1 kPa未満まで排気してから搭載補修材を使うと、圧着器で分離膜の再施工もできる。貫通の補修は既存の150 W、600秒の作業で行い、再度の気密試験を要する。

#### 兆候と調査対象

同じ危険状態が継続した時間を調べ、危険が収まればその継続時間をリセットする。勤務による疲労度 f が0〜1なら判定の余裕時間を `1/(1+f)` 倍にする。疲労50%、酸素・水・食料が1日未満、帰還機の整備期限まで3日以下、帰還不能、環境維持の停止、気密未試験、遮蔽不足なども通知する。各閾値はゲームの操作時間を構成するための仮定である。

|原因|警告と危険条件|疲労0の継続時間|
|---|---|---:|
|減圧・低酸素|開口検出または酸素分圧17 kPa未満で警告、12 kPa未満で危険|90秒|
|CO₂|0.5 kPa以上で警告、2 kPa以上で危険|600秒|
|熱|280〜304 Kを外れると警告、268〜320 Kを外れると危険|1,800秒|
|火災|開放ハッチ内の燃焼|60秒|
|水・食料|実際の不足|2日・7日|
|宇宙服|酸素・電池・冷却水の枯渇|60秒・120秒・300秒|
|転倒|自力で起き上がらない状態、機械接触による転倒|600秒・60秒|

入門は危険が継続した場合の説明と警告記録に限定する。標準は救命系統と応急保護の性能を高く置き、負傷と緊急帰還要までとする。現実では転倒、機械接触、食料不足、単一フレアの線量超過は負傷までとし、他の危険が継続すれば死亡し得る。事故の判定に抽選を加えない。微小隕石は依頼15・27の種からだけ決まる。例として屋根なし7 m³の室は1年間の貫通確率が `1−exp(−1.5×5.4×0.01)` ≈7.78%、12.5 cmの屋根で指数部に `0.20×2^(−0.125/0.04)` を乗じると約0.19%。いずれも貫通から減圧を解き、乗員の被害を直接決めない。防ぎようのない大隕石による即時の人的被害はモデル外で、発生確率はゲーム内で0とした。

操業再開の審査は報告ごとに行う。室内事故では気密試験、環境維持器の給電、温度・分圧、継ぎ目、開放ハッチ先の漏れ・火災を確認する。火災は事後の点検、脱炭酸は予備へ切替または再整備、水は補給、食料は補給または全員帰還後の予備あり計画、減圧・低酸素・室温は補充弁と酸素備蓄を追加で調べる。基礎が壊れた室は全員帰還後に隔離し、別の試験済みの室を確保する。フレアでは事象終了と試験済みの退避室に12.5 cm以上の遮蔽、船外事故では活動終了と帰還または次回に使用できる装備が必要。地球管制の通知は受信済みの台帳を用い、通信途絶中に発生した報告も復旧後に通知する。現地管制と宇宙服の視点では現地の通知を使う。

### 船外活動と宇宙服

船外で見える宇宙服の外形、関節の位置、姿勢と背負式生命維持装置の寸法は、[表示用の仮定](docs/suit62.md)である。肩や背負式装置は移動判定の半径を超える。外形から質量、圧力、消耗量、衝突や転倒を計算しない。一人称で見えるバイザーの曇りとヘルメットの中の息の音も[表示用の仮定](docs/breath64.md)で、資源の収支に影響しない。

以下はすべて**ゲーム用の仮定**。幅は設計比較を意図した仮定の範囲。実機の性能、医学的な安全余裕、現実の作業手順を示すものではない。実装は `src/eva.mjs`、`eva-physics.mjs`、`eva-walk.mjs`、`eva-work.mjs`。数値検査は `tests/eva-physics.mjs`、通し試験は `tests/eva.mjs`。

#### 担当者、装備、出入り

有人便で地球から毎回1着をエアロックまで運ぶ。充電済み電池、低圧酸素の調圧器、二酸化炭素の吸着器、無線、冷却器、手工具、採取具を含む乾燥質量100 kg（80〜140 kg）。充填済み酸素1.2 kg、冷却水4 kg、1回分の応急シール0.1 kgを加え105.3 kg。使った服は同じロックに保管。補充前の残量、損傷、使用済みシールを持ち越し、新品への切替を指示した場合は次の着替え時に旧品を退役台帳へ移す。使い残した交換品や採取試料もロックに残す。

「着替え・予備呼吸」で、つながった居室にいる勤務可能な住民を名簿順に1人選ぶ。移動中は元の区画で呼吸し、開いた内扉を1枚4秒（2〜8秒）で通る。元が閉じた扉だけ開けて通過後に閉める。依頼27の電動扉を使い、2秒ずつの動作中は60 Wを要求し、無通電では動かない。開いている間は両区画の気体が混ざる。ロックに着いてから与圧服の酸素に切替。低圧純酸素29.6 kPa（25〜35 kPa）を残量がある間保つものとし、予備呼吸は出発した居室の設定窒素分圧を使い依頼27の8分＋2分/kPa。101.325 kPaの空気では168.0935分、70 kPaの混合気では106分、34.45 kPaの純酸素では8分。着替え・確認時間をこの中に含む。一段階の調圧、吸着だけを近似し、体内窒素量の個人差や服内ガス交換の過渡変化を省いた。

予備呼吸を終えた人は指示を待つ。外へ出る指示には、外扉を開き6秒（4〜12秒）で出入口を通り、外扉を閉じる動作を含む。足場はロック中心から外向きに1.4 m、依頼27の開口面より40 cm外。安全確認はプレイヤーが行う。元から開いた内扉は開いたままで、外扉を開けばつながる居室も減圧する。帰還指示は往路を逆にたどり外扉で同じ操作をし、再加圧して設定圧の95%で脱衣、居室へ戻る。ロックの加圧には実在庫と既存の弁・電力が要る。再加圧を待たず脱衣して内扉を開ける指示も可能で、低圧区画の影響を受ける。ドアを人がくぐる間の姿勢や手足の運動は秒数で表し、開口の両側の位置で管理する。

内扉4秒、外扉6秒は扉に近寄る時間を含む操作指標。開き終える最後の物理区間（最大1秒）を最初の接近動作と重ねて数える仮定で、開き切るまで人は元の側にいる。区間は世界の動作と通電で分割し、画面更新や保存時の区切りでは変えない。

#### 呼吸、熱、工具電力

|状態|代謝 W|酸素 kg/h|循環・無線・工具を合わせた電力 W|日射がない場合の冷却水 kg/h|
|---|---:|---:|---:|---:|
|予備呼吸、待機|100|0.035|120|0.3168|
|歩行|300|0.105|180|0.6912|
|工具、採取、起き上がり|400|0.140|220|0.8928|

安静時は1日0.84 kg、動作中は代謝に比例。代謝は各中心値の0.75〜1.5倍、電力は0.8〜1.5倍を想定。酸素分は二酸化炭素として消費質量の44/32倍を吸着し、差分は体内の炭素から供給する近似。吸着材の飽和と短時間の食事、排水、補水は船外で解かない。電池は1.2 kWh（0.8〜2 kWh）。代謝、電気負荷、船外での吸収日射60 W × 基地の日照率を足し、蒸発潜熱2.5 MJ/kgで割って冷却水の流量を求める。日射は服の姿勢、局所的な影の違いを省く。損傷度0〜1に比例して最大5.4 kg/h（2〜10 kg/h）の酸素が別に流出する。残量は負にせず、ゼロになれば共通の警告・事故判定に渡す。電池切れでは工具を停止する。手動での起立は可能。

表示する活動可能時間は現在の損傷と日照で歩き続けた場合の酸素、冷却水、電池による限界の最小値。満充填、日射ゼロ、無傷の歩行なら冷却水で約5時間47分。帰路は実際に通った三次元距離を現在の歩速で割る。再加圧、扉操作、将来の疲労、通行止めを含めず、歩行時間に対し余裕が10分以内で警告。帰還命令は発しない。補充は指示でロックの環境維持回路に100 Wを要求し、80 Wを電池、20 Wを室内放熱にする。有人便の水、酸素を各1 g/sで戻す。いずれも給電率を掛ける。電池が先に満ちた場合の充電器の余剰は外部へ逃がす。満充填または該当在庫切れで充電終了。

#### 歩行、転倒、作業

* 体の歩みは描画の仮定。足の追跡がないので、歩調と実移動から半歩先の着地点を予測する。足首の間隔は前進時 256 mm。接地中は靴底を月面に固定し、脚が届くよう腰を下げる。速い歩みは接地 0.3 歩、残りは浮く。0.4 m/s 未満では両足が同時に浮かない。視点の揺れ軽減は体や影には掛けない。実際の着地点は表示中だけ記録し、保存した帰路は従来の等間隔の靴跡で描く。

* [VR での歩行](docs/walk86.md)の目標点と速度の命令には、速さと消費の関係を**仮定**した。1/30 秒ごとに実際に進めた水平距離（はしごでは斜距離）を測る。速さを、その時の疲労と荷物で決まる通常歩速で割り、0 から 2 に収めた値を r とする。代謝は 100 ＋ 200 r W、電力は 0.12 ＋ 0.06 r kW、服内の疲労の増加は毎時 r/8。例えば半速では 200 W と 0.15 kW、倍速では 500 W と 0.24 kW。通常歩速とスティック・キー・帰還時の歩行は上表の 300 W と 180 W。残り時間の計器は通常歩速を基準にする。
* 速度の命令は、疲労と荷物がない時の 0〜1.8 m/s に通常歩速と 0.9 m/s の比を掛ける。目標点へは上限 2.5 m/s で追い、進行中は目標の 6 cm 後方を目安にする。立ち止まるたびに追い直すのを防ぐため。壁に斜めに当たったら東西・南北の成分を別々に試す。帰路は 32 点ごとに元の足跡から 3 cm 以内の線分にまとめる。逆向きに 3 cm 以下ずつ足場と勾配を調べ、高さが線分から 2 cm を超えて離れる所やはしごは省略しない。帰路予測には間引く前の距離を使う。
* 腕振りの跳ね歩きは表示用の**仮定**。1 歩の時間 T のうち着地を 0.3 T、飛行を 0.7 T とする。飛び出しの速さは月の重力加速度 g に飛行時間の半分を掛けた値 u。放物線の頂点は u²/(2g)、着地中の沈み込みは振幅 0.3 Tu/π の正弦半波とし、境目で高さと鉛直速度をつなぐ。揺れ軽減では 0.3 倍。実際に歩く時は本人の頭の動きだけを使う。

* [足を動かす](docs/walk86.md#足を動かす)時の体重移動は操作用の**仮定**。左右の割合の和は 1 で、浮いた足は 0。割合の変わる速さは毎秒 6 まで、着地した足は 0.7、片手を 6 cm 押し下げるとその側が 0.85 を目標にする。ヘッドセットからも同じ量を推定する（首の付け根＝眼から下 7.5 cm・後ろ 8 cm の水平移動 + 0.25 m × sin 首の横傾き。左右 3→8 cm、前後 4→12 cm × 足の前後差/20 cm を smoothstep で 0→1、基準は時定数 2 秒、3 cm 以上の傾きでは 20 秒で追従）。首の位置と閾値は**仮定**で、足圧の測定ではない。体重の乗った側と、割合が 0.55 を超える足は動かせない。もう一方の足は、割合が 0.02 を下回ってから離れる。体の前後の目標は、割合で重みを付けた両足の位置を時定数 0.08 秒でならしたもの。振り出した足が支える足を越えると、支える足から前 0.25 m、後ろ 0.10 m までの範囲で、開きの半分まで先に出る（段差が 0.12 m 以上なら出ない）。同じ向きに歩く間、目標は最大 0.12 m まで補って後ろへ戻さない。体は角振動数 3.5 rad/s の臨界減衰で追い、目標の速さの 0.8 倍を先に加える（歩き始めは時定数 0.06 秒、歩き続けると 0.6 秒でならす）。速さ 0.8 m/s、加速度 3 m/s²、加速度の変化 30 m/s³ を上限とする。操作が止められた時は 10 rad/s、6 m/s²、90 m/s³ で止まる。足は支える足から前 0.45 m、後ろ 0.38 m まで届き、靴の速さは最大 1.6 m/s。続けて歩く間は、足の進みの半分だけ支える足の前に着くよう、ずれの半分（進みの 30 % まで）を一歩ごとに直す。手を 0.46 m ずつ 1 往復 2 秒で振ると、足は 0.598 m、体は 1 歩で 0.299 m 進む。宇宙服の腰は、乗った足の側へ最大 4.5 cm 寄り、約 3 度傾く。着地では膝が最大 1.5 cm 沈む。腰と膝の動きは絵だけで、視点には加えない。
* [一人称の影](src/wearer-shadow.mjs)は直射日光の見え方を近似する。影が入で光線追跡が切のとき、着用者を周囲の影の地図から外し、兜と背負い箱を含む全身を太陽の方向から正射影する。両眼で共有する窓は標準で 1.6 × 2.4 m、512 × 768 画素（1 画素 3.125 mm）。手を伸ばしたときは指先まで収まるように広げる。なめらか優先では周囲から宇宙服に落ちる影も近傍 4 × 4 画素で補間する。地面に届く影の半影幅は太陽の視直径を 0.53° として、光線に沿う距離 d に対し光線に垂直な面で 2d tan(0.265°)。2 m で 1.85 cm、30 m で 27.75 cm に相当する。接地付近では画素の大きさがぼけの下限になる。周囲と自分の影が重なる所には、直射光の見える割合の小さい方を使う。
* 本人80 kg（65〜95 kg）と服100 kgに手荷物・試料を足し、質量 M kg、疲労 f を0〜1とする。1歩の水平初速 v = 162(1−0.4 f)/M m/s。脚の力積162 N·s（110〜200 N·s）、荷物なし平地で0.54〜0.90 m/s。月の重力 g = 1.624 m/s²、上向き初速 u = 0.7v とし、1歩の時間2u/g、歩幅2uv/g、上昇量 u²/(2g)、足元の高さに歩幅内の距離割合 q による 4q(1−q) 倍の上昇量を重ねる。視点の揺れ軽減は表示だけに作用。水平進行を歩行間隔に平均化し、蹴り出しの瞬間の荷重、滑り、着地時の砂の変形は扱わない。
* スケジュールに基づく疲労に加え、服内の作業で4時間、歩行で8時間あたり疲労1、休止で20時間あたり1を回復し服内の加算分を0〜1とする。握力は200(1−0.4 f) Nから、加圧された手袋の有効面積25 cm²（20〜35 cm²）と内圧から来る反力74 Nを引く。通常126 N、最大疲労で46 N。工具の作業秒数は着手時の握力に反比例する。
* 歩行は最大0.1秒ずつ。依頼27の地形、建物、階段、斜路、扉、圧力殻、機体・機器を照合する。身体半径21 cm、段差上限26 cm、昇降時は幅約74 cmの手すりの間、中心から左右32 cmで水平1.24 m・高さ3 mの傾斜はしごに沿う。建物、船体、セル、機材、車体は既存の幅と高さを角柱・円柱で近似し、外装と体の細部は省く。高さ1.9 mを頭上の判定に使い、回収車との中心距離1.02 m、台車とは0.85 mを接触境界にした。動く車体・稼働中のクレーン荷下ろし位置の半幅0.78 mへ入ると転倒、損傷度を0.75加算。さらに1.5 m手前から近接を警告。停車中の車体は障害物。軌道を試すときは運動する台車と歩行者の接触でも台車を故障にする。
* 帯電砂は依頼15の光学厚増分の1万倍を砂の蓄積率 d に加え、0.8で警告、1で損傷度を最低0.25にする。自然の斜面で勾配の絶対値が 0.62−0.24 f−0.12 d を超えると転倒し、損傷度に0.25加算。降りた位置と工具の仮定による比較用の閾値。事故が確定するまでの秒数は共通規則を使う。起き上がりと応急シールでの補修は別指示。
* 受領・返却12秒、点検24秒、交換120秒、較正80秒、服の応急補修45秒、区画の外側からの補修180秒、起立12秒、採取30秒（各0.7〜2倍の幅を想定）。部品は依頼15と同じ交換質量と共用予備品台帳を使う。投入口に車が停まるときは隣接するコアの整備口から共用ラックを引く。受領と機器の整備は取付位置から水平98 cm以内。車体の着脱面は中心から約0.51 mのため中心から1.39 m、区画の殻は中心から1.75 m以内とする。機械は交換中停止。取付位置とロットを調べ、交換品を工具で固定し、締め付けて旧品を解放する3工程に等分。交換前に中断すれば旧品は機械に、新品は着用者の手元に残る。交換時に旧品を現場の廃材に計上。摩耗無効でも回収車の交換式の刃はある。較正には月産回収車の差動変圧器と実装済みの較正機能が要る。区画の穴は現地に搬入済みの補修材が必要。採取は半径17 cmで実地形から0.25 kgずつ、所持上限1 kg。
* 任せた歩行は50 cm格子を最大12,000点、移動距離に残距離の1.25倍を足して探索順を決める。地表の勾配上限0.35を仮定し、最後の50 cmでは工具が届く最終歩も格子間で検査。歩行中も障害物と斜面を再検査し、行き止まりで停止する。上階への梯子は手動で登る。帰還は実際の足跡に沿う。障害物や駐車位置によっては作業前に車を移したり、手動で別の経路を選んだりする必要がある。
* 手動操作と、台車が2 m以内にいる場合の接触判定は30 Hz。足下の地盤や支持構造が変わると、立ち止まっていても床を再確認する。26 cmを超えて支えを失ったときは初速ゼロから重力で落下し、着地時に転倒と同じ扱いにする。落下中は操作で位置を変えられない。歩行の質量計算では服の消耗品約5 kgの増減を省略した。

### 管制、調査と信頼

- 現地管制は「人」で切り替える。給電中の室内にいる健康な勤務者が担当でき、同時に船外作業はできない。担当者がいない時間は地球回線に戻る。地球からの発注と有人便の計画送信は引き続き地球経由。現地の操縦は伝搬遅延ゼロで、機械の動作、電源、撮像間隔や近距離回線の遮断は残る。服を着た後の作業指示は基地内の無線として扱う。
- 危険の発端は装置と人の状態から決まる。設備の確率的な故障や太陽活動は既存の世界の種から決まり、住民の死傷のための抽選は行わない。兆候と調査報告の受信時に既定で早送りを1倍にする。「お知らせ」の停止項目で変更できる。事故の瞬間の映像・音の演出は置かない。簡易表示にしても元の調査記録は残る。実施確認は現在の機器、気密、分圧、電源、備蓄と作業履歴を調べる。
- 補償、停止と信頼は `src/residency.mjs` の**仮定**。入門は警告のみで補償や処分を生じない。新しい調査は未解決の調査がないときに開始し、解決までの複数の報告は同じ調査にまとめる。同じ調査で1人あたり負傷45 Cr、死亡180 Crに購入価格倍率を掛ける。既に支払った同一人の補償を差し引き、負傷後に死亡した場合は差額だけ払う。予算を超えても補償は発生する。
- 最後の負傷から12時間、死亡から72時間のうち最も遅い期限まで生産回路を停止する。ふるい、焼結炉、金属加工、組立・工作機械、計算ラックと研究が対象。発電、保温、環境維持、救援・移動まで一律に遮断しない。期限が来ると元の電源設定で生産を再開できる。新規有人便は期限後も全勧告の実施を照合して再開を指示するまで休止する。調査3件または死亡を伴う調査2件で資金提供者が撤退し、以後有人便は発注できない。既存の帰還機とロボットの運用は続く。
- 信頼は100%から始まり、調査開始ごとに25ポイント、その調査中の初の死亡でさらに20ポイント下がる。下限25%。勧告照合による再開で10ポイント、有人便の停止中を除き無事故滞在が連続30日に達するごとに5ポイント回復し、上限は100%。信頼を新規の達成契約、訪問者の着陸料とサービス、研究入金に掛ける。酸素・鋼材の売価、履行済みの契約は変えない。
- 有人の5契約は順番に一度ずつ清算する。先に経験した退避の成功や完了した船外交換は記録しておく。無事故滞在は報告発生または無人化で、4人常駐は生存する人数が4人を下回ると途切れる。4人の交代では旧班から新班への引継ぎを連続として扱う。入門の仮想結果も無事故日数の計算では報告に含める。

### 一人称と両眼表示

「船外活動」から着替え、外扉の操作を経て、委任または一人称を選ぶ。視点を出入りしても状態は同じで、残量が減っても自動で帰路につかない。作業の途中は現場と作業対象、所持品、作業工程、残り時間で表す。点検・較正・交換用の右手の工具は着陸時から服に含み、動力を服の電池から取る。指ごとの物理接触や工具の自由な持ち替えはモデル外。

表示寸法と操作感は**仮定**。標準の眼高は足元から1.57 m、起立前0.65 m。画面の初期縦視野角70度。画面では左前腕の計器（目の前約0.56 m）に、VRではヘルメットのHUDに、酸素・電池・冷却水の量、現在の内圧、握力、日よけ、地球と基地の遅れ、歩行可能時間と帰路の予測を表示する。視野の縁、日よけ、明暗への順応は同じ月面の描画に適用する。揺れ軽減は眼高から歩行による上下動を除く。段階表示は移動中の視点を約0.65 mごとに更新し、停止時に足元へ合わせる。いずれも座標、衝突、歩数、時間、消耗量の計算は変えない。

VR の視点合わせの**仮定**。描画用の local 空間から、ゲームの両足の中心の真上に両眼の中点を置く。原点の高さは「足元の Z + 眼高 − 頭の Y」。乗車時は動いている座席の目の位置を使う。左スティックは連続 1 秒で合わせ直し、短押しで歩き方を切り替える。入場と非表示からの復帰時には、有効な姿勢の位置が 3 cm、回転が 5 度の範囲内に 0.5 秒とどまるまで待ち、連続 3 秒で打ち切って合わせる。非表示は装着の代用で、脱着を確定できない。頭の向きの水平成分が 0.00001 未満なら前の方位を使う。向きの四元数の長さの二乗が 0.5 未満なら欠測とする。歩行の差分と同じ 0.25 秒を超える欠測では押下を破棄する。頭の下の面が現在の足元の高さから 0.26 m を超えて離れたら足元を基準にする。目の下限は支持面の上 0.31 m。操作案内は 5 秒、適用の知らせは 2 秒で、字幕の下に並べる。世界の地面、足元、時刻は視点合わせで変えない。

VR 準備中の表示の**仮定**。両眼に待機画面を表示できているとき、見学車の組み立てなどの区切りで次の描画に処理を譲る。描画通知が来ない場合に備え、1 表示周期に相当するタイマーでも準備を再開する。周期の算出にはセッションの周波数を使い、取得できない場合は既存の要求下限の 72 Hz とする。接続設定後、表示中に両眼の描画が 5 秒間途絶えたら PC 側に復帰操作を表示する。接続要求の応答待ち、非表示、一時メニューの時間は含めない。

PCではWASDで歩き、ドラッグで視線、Vで日よけ、Rで帰路を指示する。両眼プレビューは左右で別々に地形・空・計器を描画する。着座用WebXRでは左右の実際の投影行列と視差を使い、基準点からの頭の平行移動で壁を抜けないようにする。左スティックで移動、右スティックを横へ倒して30度ずつ向きを変える。誤連続入力を避けるため倒し込み0.75以上、復帰0.45以下を目安にする。右トリガーで点検、右グリップで受領・交換、右Aで日よけ、右Bで帰還。左トリガーで較正、左グリップで補修、左Xで起立、左Yで採取する。ブラウザーで左右の画像を確認した。ヘッドセット上の追従、視認性とフレームレートは実機で未確認。

### 実走比較と事故調査報告書の例

`node tests/resident-campaign.mjs` は依頼27の受け入れ準備完了時の保存を版26に移し、資金や物資を増やさず、同じ種554、乗員2人で比較する。地球側の指令は月面受信時点に投入した。既存の通信状態を研究費の送金には反映する。設備故障や事故の発生をスクリプトから指定していない。

**管理した運転**は30日分に予備3日、排水再生あり、8時間勤務。給気弁を開け、入居した2室を点検した。点検表は全項目を満たした。部品を1回交換し、予告に応じて4回退避を指示した。最初の4契約が成立し、入居完了から31日まで事故なし。**管理を省いた運転**は3日分、予備と再生器なし、24時間勤務。最初の居室の補充弁を閉じたまま受け入れ、整備と警告への対応を省いた。計画時に補給弁が未達でも発注できる。ほかの居室には給気を続けた。

|現実度|管理時の便代 Cr|管理時の報告数 / 最大線量 mSv|管理省略時の便代 Cr|最初の調査結果|補償 Cr|停止時間|事故後の信頼|
|---|---:|---:|---:|---|---:|---:|---:|
|入門|[374.59](logs/crew28/intro-care.json)|0 / 68.13|[324.29](logs/crew28/intro-neglect.json)|警告のみ|0|0|100%|
|標準|[404.28](logs/crew28/standard-care.json)|0 / 100.80|[353.98](logs/crew28/standard-neglect.json)|負傷・帰還要|45|12時間|75%|
|現実|[404.28](logs/crew28/realistic-care.json)|0 / 100.80|[353.98](logs/crew28/realistic-neglect.json)|死亡|180|72時間|55%|

さらに、管理を省いた運転の警報時点を保存し、再開後に補充弁だけ開けた。各行で判定時刻は共通であり、便代・予備・勤務はいずれも同じ。以下の残高に含まれる差額は補償による。長期の運転に必要な食料・休息は別途手配する必要がある。

|現実度|放置した室の酸素分圧 kPa|弁を開いた室の酸素分圧 kPa|放置した残高 Cr|弁を開いた残高 Cr|弁を開いた場合の報告数|
|---|---:|---:|---:|---:|---:|
|入門|11.994|35.290|975.19|975.19|0|
|標準|11.990|35.287|334.73|379.73|0|
|現実|11.990|35.288|443.66|623.66|0|

**事故調査報告書 001　現実設定、居室39**

> 有峰 凪　運用主任　死亡。経過32日23時53分、酸素分圧16.99 kPaで警報。33日12時36分、危険域の12 kPaを下回った。同12時36分45秒の記録は酸素分圧11.990 kPa、全圧13.61 kPa、温度300.2 K、累積線量18.227 mSv。補充弁が閉じており、呼吸と通常漏れによる酸素の減少を補えなかった。予備品、整備記録はなく、24時間勤務により疲労は上限に達していた。警報から危険域までの12時間43分に他室へ退避するか、給気を復旧できた。受け入れ前と勤務交代時に弁の作動と酸素備蓄を確認するよう勧告する。補償180 Cr。生産停止期限は36日12時36分45秒。

### 検査と画像

`node tests/resident-campaign.mjs realistic seeds` の第1引数を `intro`、`standard`、`realistic` として、同じ完成済み基地の受け入れ前に今後の事象の種を1〜20に替えた。管理した運転と同じ備蓄、点検、勤務、退避指示で各3日間を調べた。船外交換を省いた短期試験で、地形の再生成はしていない。各現実度で20通り中20通りに報告なし。種4、6、10、14、20で各1回の太陽フレアを退避して通過した。[入門](logs/crew28/intro-seeds.json)・[標準](logs/crew28/standard-seeds.json)・[現実](logs/crew28/realistic-seeds.json)。この試験と別に、上記の種554での31日と4人365日の運転を実施した。すべての種や長期間の安全を保証するものではない。

`tests/physics.mjs` から有人便、代謝・事故、宇宙服、補償と信頼の手計算を読み込む。`tests/run.mjs` から保存・再開、30 Hzと早送り、装備と物資の出入り、停止と再開、無線の途絶、撤退条件などを検査する。通常のQAビルドで `python tests/resident-shots.py` が保存した状態を `tests/shot.py` に渡す。地球表示では兆候と報告が届くまで時計を進めた。`node tests/resident-results.mjs` で3種の運用記録、警報後に弁を開いた場合の結果、60件の短期試行、1年の契約入金と表の数値を照合する。`python tests/resident-browser.py` は一時的なブラウザー環境で旧版の基地の移行、有人便の発注と再読み込み、実際のキー操作、幅360 pxでの安全画面と調査報告の表示を検査する。`tests/helmet.mjs` は模擬WebXRの非対称投影と左右の視差、ボタン入力と描画先の復元も検査する。

[有人便の到着](logs/crew28/arrival.png)・[住民と当直](logs/crew28/people.png)・[退避室内部](logs/crew28/inside.png)・[安全画面](logs/crew28/safety.png)・[低酸素の兆候](logs/crew28/warning.png)・[調査報告書](logs/crew28/inquiry.png)・[簡易報告](logs/crew28/brief.png)

[船外作業の指示](logs/crew28/suit.png)・[手首計器、影と地球](logs/crew28/eva.png)・[一人称の操作](logs/crew28/eva-controls.png)・[交換後の回収車を点検](logs/crew28/tool.png)・[両眼プレビュー](logs/crew28/stereo.png)



## 依頼 29　宇宙港とマスドライバー

[実走と試算の比較表](logs/port29/results.html) では、宇宙港を先に建てた場合と試験線を先に建てた場合を切り替えられる。[画像一覧](logs/port29/index.html) には全 10 場面を収録した。

保存形式を **27** に更新した。版 26 の基地は既存の在庫、契約、価格や進行中の便を維持し、新規の品目を在庫 0、契約を未達で補う。版 25 は居住機能の移行を経て同様に読み込む。新しいキーは `lrfs27.world`。建設途中の資材、通電中の区間の起点、積荷、発着予定、燃料と蒸発量、射出の通番・飛行中の荷、到着予定と捕集契約・過去 365 日の出荷記録を保存する。

貨物・人員の到着は地球からの従来のロケット便を使う。マスドライバーは月側だけに置く。旅客は着陸機で運ぶ。新しい画面も従来の建設一覧、線状設備の編集、運営・達成契約、公開課題から開く。

### 宇宙港

以下で依頼 12・13・24・26～28 の値を再利用するほか、部品質量・容積・単価・性能・寸法・工数・運航・市況はすべてゲーム上の**仮定**。実在の機材の見積もりや実証結果ではない。

### 機材、工事、飛散

| 地球から運ぶ機材 | kg | 梱包 m³ | 基準 Cr |
|---|---:|---:|---:|
| 氷の融解・電解・液化機、展開式断熱貯槽と放熱器 | 98 | 0.24 | 74 |
| 永久影の予冷器、往復配管一組、展開長 60 m | 86 | 0.22 | 31 |
| 小型機用の液水素・液酸改装一式（エンジン、タンク内張り、出荷容器） | 42 | 0.14 | 19 |
| 閃光灯・電波標識・制御器 | 3 | 0.01 | 5 |
| 無機充填材と集塵ヘッド | 6 | 0.02 | 3 |
| 最大 5 m の伸縮与圧通路、支持脚・気密シール・作動ガス | 92 | 0.20 | 39 |

- 回収車 01 を空車で手動にして工事を指示する。荷役中 560 W。既存のアーム所要時間を 1 単位として積込 4、取付 12、予冷器 24、通路 28、エンジン改装 36 単位。資材を予約後にドックへ行き、実荷重で走って設置点に 0.5 m 以内まで接近する。配管・給電線は 0.2 m 刻みで高低差を含めた走行経路を繰り出す。長さが尽きれば停止。未設置の資材は取消後にドックまで戻す。
- パッドは 1.2 m 角を 3×3 枚、焼結材または月産鋼板を各 20 kg、総量 180 kg。鋼板は重ね継ぎ、焼結材は別売の封止材で清掃・充填する。依頼 13 の噴射輪 48 点で地面の砂 100%、未封止の舗装 4%、封止済み 0% を平均し、低速砂と高速飛散量の両方に乗ずる。小型機なら高速砂 25 → 1 → 0 kg。部分舗装、中心のずれ、衝突損傷で未保護の点があれば残る。実際に噴射源の質量が 0 で接地したときだけ無飛散と判定する。
- 貨物用パッドには依頼 13 の盛土 200 kg × 4 回に加え月産の梁 2、鋼板 12 kg、ボルト 4 で土留めを設置できる。パッドから原点方向 7.2 m の位置で幅 2 m、高さ 0.6 m の鋼製天端を横切る飛跡だけに、地形と同じ遮蔽条件 Δz/d + gd/(2v²) を課す。
- 各パッドの +X 方向 2.4 m に月産鋼板 2 kg、アルミ電線（100 m 巻き、直線長に引き回し分 10 m を加えて切上げ）、輸入標識を据え付ける。灯とビーコンは合わせて母線 60 W、損失と発熱を含む末端負荷。手動点灯で満電力が届いた場合、補給便の最終進入判定時に基本着陸失敗率を半減。
- 既設クレーンがランプと終端台車の両方から 4 m 以内なら、1 台編成・基地直通のレールに接続できる。定時運転を選ぶ。100 kg までの既存貨物単位を高さ 3 m 吊り、依頼 27 のモーター・巻上機の仕事量と摩耗を加算。作業中はレール側に 100 W を追加し、巻上時間とアーム 4 単位の長い方を使う。車両や分割できない重量物は通常の回収手順。基地側でドック 0.75 m 内の空の回収車が受け、通常の荷下ろし・据え付け後に利用可能となる。
- 有人パッドのランプからエアロック外側（内側の部屋をロック中心で反転）まで 0.5～5 m、地形との高低差 0.65 m 以内、20 分割で障害物を調べる。伸縮通路に依頼 28 の輸入ドッキング枠 1 個（28 kg）を併用。展開・格納各 20 秒、移動 0.5 m/s、船内電池から 0.5 kW。封入ガスを閉回路で回収する仮定。電源、健全な 30 kPa 以上のロックと外扉閉鎖が必要。人が乗り移る間は車両と相互に支障する。展開を選ばなければ従来の与圧移送車を使う。

### 氷、液化、補給、再使用

- 地形の氷品位が正の地点を既存・採掘済みの点等から 1.75 m 以上離して区画指定できる。実際に掘りドックへ持ち帰った氷だけを既存の燃料電池や酸素工業と取り合う。融解と電解に既存値 25 MJ/kg、H₂ と O₂ を 1 対 8 の質量比で得る。液化はそれぞれ 12、0.40 kWh/kg。近くの永久影 (24, −10) m に予冷ループを敷設し、地表温度 95 K 未満で集光加熱していない間は 8、0.12 kWh/kg と仮定。永久影で予冷しても 20 K 級の液水素には能動冷凍が必要。配管・熱交換損込み。放熱は機器付属の独立した放熱器から。計上排熱は消費電力量から化学エネルギー 16 MJ/kg を引く近似で、配管や地面との非定常熱交換、放熱器温度は解かない。
- 母線最大 6 kW。残り 60 秒分でタンクまたは氷が尽きると流量を絞る。基地側の槽は H₂ 40 kg、O₂ 320 kg。1 地球日当たり蒸発率 f はそれぞれ 1%、0.2%。区間内の生産を一様流とし、x = t ln(1−f)/86400 に対し残量 = 初期量 exp(x) + 生産量 (exp(x)−1)/x。停止中も蒸発し、失ったガスは回収しない。機内の短期保持は旧補給と同様に無損失の仮定。空の小型機を改装し、従来の 25 m 送液系を敷設、0.5 kW で酸素 10 g/s と水素 1.25 g/s を同時移送する。ホースを回収し、再使用を指定して次の小型便を予約する。
- ロケット式 m推進剤 = (m乾燥 + m積荷) [exp(Δv/(g₀ Isp))−1]。片道 Δv 1,900 m/s、Isp 420 s、混合比 8 と仮定。改装した 42 kg は乾燥質量に残り、次便の貨物枠もその分減る。乾燥 410.847 kg、空荷上昇 240.812 kg（H₂ 26.757、O₂ 214.055）、100 kg 積載時 299.425 kg。空荷分を損失なしで作るのに通常 2,079.01 kWh、永久影併用 1,912.04 kWh。上昇だけが現地燃料。下降分は地球の曳船が貨物と一緒に運ぶ。
- 依頼 12 と同じ曳船 100 kg、月周回投入 927.8964 m/s、342 s、微修正後の残率 0.996、同じ打上単価で比較。地球発貨物 100 kg の標準では新品の月遷移投入質量 1,099.920 kg、再使用 661.248 kg。旧方式の節約は 8.898 − メタン缶 7 = **1.898 Cr**。現地水素では **9.942 Cr**。差額 8.045 Cr で改装・液化・予冷の機器代 124 Cr を回収するだけでも 16 便。共通のホース、機器の打上費、採氷、発電設備、蒸発、仕事の競合、故障・失敗を含めるとさらに長い。実走は次便を 1 kg にしており標準の節約は 9.391 Cr。

### 発着・出荷

- 既存の地球発ロケットと失敗判定を使い、直前の補給計画と現在の有人計画を 7・14・28 日ごとに 1～12 回、開始遅れ 0～40,320 分で予約できる。有人便は週ごとの発枠に合わせる。地球・月片道 265,431.067 秒（3.072 日）、往復 6.144 日＋滞在。予約時の予定を保持し、使用中や資金不足で飛べない回は欠航。補給便には同時飛行の第 2 枠を設け、パッドの物理的重複は認めない。500 m 未満で発着差 120 秒未満、500 m 以上で 15 秒未満なら警告し、飛行失敗が有効な補給便では誘導補正後に 15 パーセントポイントを加算（上限 100%）。手動の発着も記録、直近 1 日と先の予約から最大 24 枠を表示する。
- 出荷は給油前に 1～100 kg 単位で回収車が運ぶ。原料は基地の酸素、水、鋼板、液水素・液酸の組（1 対 8）。質量を上昇時のロケット式に含める。月周回は 3,600 秒後、地球低軌道は曳船中継で地球・月の片道時間後、到着時に決済する。需要はマスドライバーと共有し、開始時刻から 30 地球日ごとにリセット、超過分は無償。売価には収入倍率と信用、曳航料には価格倍率を掛ける。

| 商品 | 月周回 Cr/kg | 需要 kg | 地球低軌道 Cr/kg | 需要 kg |
|---|---:|---:|---:|---:|
| 酸素 | 0.012 | 20,000 | 0.0008 | 100,000 |
| 水 | 0.018 | 12,000 | 0.0010 | 80,000 |
| 鋼板 | 0.008 | 4,000 | 0.0006 | 50,000 |
| 推進剤 | 0.027 | 30,000 | 0.0014 | 150,000 |

標準の地球低軌道向けは全量に 0.003 Cr/kg の曳航料がかかるため、最高値の推進剤でも 100 kg 当たり **0.16 Cr の赤字**。月周回は 100 kg 当たり最大 2.70 Cr で、専用の往復便は打上費を賄えない。予定のある補給便の上り荷にしても燃料だけで追加 58.613 kg、永久影併用で約 465 kWh を要する。

### 標準構成からの実走

`node tests/port29-campaign.mjs standard --shots` の standard を intro、realistic に替えて再現できる。既存の工場立上げ手順と同じく指示時刻は月側の受信時刻。追加の資金・資材付与や地形編集なし。小型便に液化機、予冷器、改装、封止材、既存ホースを各 1 個、合計 257 kg 積み (−8, −16) m で荷下ろし。焼結材 180 kg を敷設・封止し探査機を受け入れる。近場 7 区画と遠方 3 区画で氷含有土 5,700 kg を回収して氷 303.385 kg。予冷器は帰路に (5.5, −11) m を経由し敷設長約 30.1～30.2 m。液水素が必要量の 103% を超えてから停止、給油し同じ機体で原料 1 kg を受け取る。数値は開始からの累計電力量・経過時間、報酬を含む直後の残高。契約額は予算調整用の仮定。

| 現実度 | 無飛散着陸 日 | kWh | 契約 / 残高 Cr | 再使用着陸 日 | kWh | 契約 / 残高 Cr |
|---|---:|---:|---:|---:|---:|---:|
| 入門 | 7.310 | 460.64 | 108 / 509.98 | 25.343 | 3,143.91 | 216 / 858.65 |
| 標準 | 8.599 | 515.14 | 90 / 239.18 | 26.640 | 3,199.18 | 180 / 518.83 |
| 現実 | 8.807 | 515.63 | 115 / 251.18 | 26.848 | 3,173.73 | 225 / 575.83 |

標準の実測では氷 266.835 kg を処理し、液化のみ 265.65 kWh、電解込み 2,118.67 kWh、排熱 932.74 kWh。製造停止までに水素 2.088 kg、酸素 3.459 kg が蒸発した。契約収入には一回限りの他の達成報酬が含まれ、この残高を繰返し運航の利益には使えない。

### 電磁マスドライバーの線形と電力

実装は `src/driver-physics.mjs`、`src/driver-work.mjs`、`src/driver.mjs`、手計算との照合は `tests/driver-physics.mjs`。出典は依頼文の速度と加速度の例、既存モデルの月定数・地形・材料・加工・送電、等加速度運動と二体運動の式。以下、新規の寸法、許容値、効率、耐久性、精度、作業時間、運転値はすべて**ゲーム用の仮定**。実在する発射機の実証値ではない。

#### 測量・資材・敷設

* 敷地 A 東西・南北座標のまま、北から時計回りに方位を取る。地形は依頼 24 の `ground`。20 m 標本から 200 m 標本へ切り替わる既存の補間を使い、広域 DEM の極平射座標の両軸 ±12,500 m の外へ延長しない。方位候補は 15° 刻みで、同じ仰角を保ち、施工可能な 100 m 単位の長さを示す。地図の候補は地形による上限。建設時には既存の機体・建物を別途調べる。近傍地形の改変を含まない地球側の推定平面は、実測の根拠に使わない。
* 起点はドックから 30 m 以内、南 5 m 以遠の整数座標、仰角 β は −5〜45°。基準地盤の 1 m 上から、直線上の長さ s に対する水平距離を d = s cos β とする。地形標高と比べる軸高は起点の標高＋1＋s sin β＋d²/(2R)。R は 1,737,400 m。月の曲率だけで 10 km 先では 28.78 m 沈む。最初の 200 m は 1 m ごと、3 km まで 5 m ごと、その先は 10 m ごとに調べ、地表からの軸高と 1 m の差を両端で平均する。負なら幅 2 m の掘割、0〜1 m なら同幅の盛土、それ以上は 10 m あたり 1 本相当の高架。掘割の深さ 12 m、高架の高さ 800 m までを想定。施工断面は専用の層に保持し、同じ土を備蓄に加えない。斜面の崩落、土留め、既存の地形格子全体の再生成は省略。
* 100 m 区間ごとに 3,000 kg の基礎と橋脚延べ 1 m あたり 100 kg を焼結。切土・盛土は 1,500 kg/m³。切土を同じ区間の基礎や盛土にまわし、不足は脇の採土帯から掘り、余りは残土とする。掘削と盛土の各 1 kg に 2.5 kJ、焼結材 1 kg に 1.5 MJ、搬入機材 1 kg の取付けに 0.02 kWh を見込む。電動敷設機に掘削・成形・焼成・据付けの機構を含めた。高架は全高に比例させた簡略な見積もり。杭の支持力、風化、ばね変形、座屈、発射の反力に耐えるかを構造解析していない。
* 機材をドックから既存の建築と同じ回収車・結合機で起点へ運ぶ。最初に地球製の敷設機、バケット、積み込み用の巻上機一式 130 kg と、起点までの地下搬送機。以降、地球製コイルと案内軌道の 10 m 箱を 10 箱、または月の板 600 kg、アルミ往復線 90 巻、ガラス 3 枚、繊維 12 kg で 100 m、どちらも 990 kg。敷設機がバケットの走路を使って 100 kg ずつ現場に送り、最後の端数を各便に均等配分する。敷設済みの端まで 0.5 m/s、0.6 kW、発着準備各 60 秒。6 kW で施工し、その便の資材に比例した長さを延ばして新しい端から戻る。走行と施工を同時には行わない。
* 100 m ごとに蓄電と開閉器を 1〜20 組。1 組は地球製のコンデンサ 4 箱または地球製のフライホイール 1 台で 2 kWh。効率は充放電込みで 90 % / 80 %。質量は 400 / 100 kg。一時放電の電流・回転応力・部品寿命は未検証。開閉は地球製半導体 25 kg または月の磁気増幅器・回転変流機 1 台と鉄接点継電器 10 台、計 24.1 kg。後者にも地球製の軸受と駆動器が計 3 kg 入る。継電器は励磁区間を予選択し、飽和磁心と回転機で同期する仮定。機械接点だけで最終パルスを高速に切る方式は、例えば 1 m を 2,380 m/s で通過する 0.42 ms に整定・消弧できる見通しがなく採用していない。地球製 / 月産でコイル込みの効率を 80 % / 55 %、1 組の瞬時入力限界を 1,000 / 150 MW と置く。区間は順に励磁し、連続 100 m で最も負担が大きい末尾の加速仕事と低速帰還の電力をその組で賄えるか調べる。遠い未使用区間にある蓄電だけで上限が増えることはない。
* 直流 5 kV の給電は依頼 26 の断面積 5 mm² のアルミ往復線。ドックから起点と工事または運転の末端までの距離を合算し、電流の二乗に抵抗を掛けた分だけ電力を失う。初期 1 系統は設備に含み、2〜64 系統は追加ごとに全区間の往復線 1 巻ずつと起点に変換器 1 台を要する。並列化は充電時だけ。母線要求は 1 系統あたり 8 kW、月産方式ではさらに変流機 1 台あたり 350 W 以下。線損または割当不足の分だけ進みが遅くなる。装荷は 0.5 kW、積降 80 秒とドックから 0.25 m/s の片道に相当する仕事。充電、発射、回収を経て次を装荷する。試射は焼結用原料だけを載せて回収する。

#### 速度・熱・帰還

* 加速度は地球標準重力 g₀ = 9.80665 m/s² の 1〜300 倍。機材・ロボットは 30 g₀、金属・原料・液体は 300 g₀ を想定。貨物は梱包込み最大 300 kg、バケットは 10 kg。目的速度 v と加速度 a から加速長 L = v²/(2a)、時間 v/a。空台は 1,000 g₀ で減速し、制動長 v²/(2,000 g₀) が別に必要。試射は荷を離さず指令加速度と同じ大きさで減速する。120 m/s、30 g₀ の試射なら加減速合わせて 48.95 m。脱出設定 2,380 m/s の加速部だけで 30 g₀ なら 9.63 km、3 g₀ なら 96.27 km。この設備は無人貨物専用とし、人は着陸機を使用する。
* 1 kg を 2,380 m/s にする運動エネルギーは 2,832,200 J、0.7867 kWh。総移動質量 M、加速中の高さ増分 H、月重力 g = 1.624 m/s² として蓄電入力は M(v²/2＋gH) を蓄電・コイルの効率の積 η で割る。終端のピークは Mv{a＋g(sin β＋L cos² β/R)}/η。加速と制動は一定加速度、同じ台が静止から 1 m/s² で加速、上限 5 m/s、同じ減速度で起点に戻る。帰路距離 D のとき最高速 u = min(5,√D)、所要秒は D/u＋u。帰還に 20 W の制御器と効率 70 % の駆動を使う。正味駆動仕事は帰還質量に u²/2＋g(0.008D−終点の高さ増分) を掛け、負ならゼロとする。0.008 は依頼 26 の鉄輪転がり係数。回生しない。
* 平均電力は帰還を含む総入力を計画間隔で割る。入力から飛び去る貨物の運動・位置エネルギーを引いた分は制動や電気損として設備の熱になる。射出の速度誤差はこの熱との振替。試射は全量が熱に戻る。設備の残熱は 1 m あたり 10 W ずつ捨て、発射前に 0.1 kWh/m を超えていれば不調。放熱面の温度分布と熱輸送の遅れは省略。依頼 26 と同様、鉄の伸びは 12×10⁻⁶ LΔT。100 K 基準、日照率に比例して最大 250 K 上昇とし、10 km で最大 30 m。1 m ごとの伸びが選んだ 1〜5 mm の継ぎ目を超えると発射に失敗する。線全体に基地の太陽可視率を用いる近似。

#### 弾道・受け取り

* 月の重力定数 μ = 4.9028×10¹² m³/s²。射出点の月心距離 r は R＋A の標高 1,670.5 m＋ゲーム内の軸高、局地仰角は β＋d/R。射出速度を水平 vₜ、鉛直 vᵣ に分け、c = rvₜ²/μ−1、b = rvₜvᵣ/μ、離心率 e = √(c²＋b²)。射出から中心角 θ の位置は r′ = r(1＋c)/(1＋c cos θ−b sin θ)。近月点半径は r(1＋c)/(1＋e)、2/r−v²/μ がゼロ以下で脱出。飛行時間はラグランジュの係数 r′ sin θ/vₜ に、楕円なら a^(3/2)(ΔE−sin ΔE)/√μ、双曲線なら |a|^(3/2)(sinh ΔH−ΔH)/√μ を加える。a は軌道長半径。放物線付近は q = r(1−cos θ)/(1＋c cos θ−b sin θ)、x = q/a として後項を (2q)^(3/2)(1＋0.15x＋9x²/224)/(6√μ) に展開する。地図は射出後の弧長 Rθ を方位に沿って平面に投影する。
* 月面向けには目標位置の地表標高から極方程式を速度について逆算し、変化する射出位置と整合するまで最大 20 回反復。計算した速度のまま途中の尾根にぶつかる場合もある。射出後 100 m まで 0.5 m、2 km まで 5 m、以遠 20 m ごとに直下を調べ、最初の接地を 26 回の二分で求める。線幅の内側で軸から 45 cm 下がれば走路に接触。DEM 外の墜落は最後に読めた地盤高を球面で延長した概算で、受け取りはできない。地表の制動網は目標半径 40 m、繰出し 10 m を仮定し、到着速度から耐加速度で止まるまでの距離を計算する。192.75 m/s なら 300 g₀ で約 6.31 m、30 g₀ では約 63.1 m。
* 月周回設定は 1,680 m/s。水平射出なら近月点は射出高度かそれ以下。上向きでも一周する前に再び射出高度を通る。速度だけで安定した周回軌道にはならない。球面モデルで 90° 先まで上がるとき、地球から来た捕集船に引き渡す。地球・月 L1 方面は 2,345 m/s で月心距離 58,000 km、脱出は 2,380 m/s、小惑星への移行は 2,600 m/s で月心距離 60,000 km を引き渡しの目安とする。これらはエネルギー水準と捕集の契約を表す。月の自転、地球・太陽による摂動、DEM 外の山、地球や小惑星との位相合わせ・軌道修正や捕集側の燃料は解かない。小惑星世界は作らない。
* 周回・L1 方面で捕集に失敗すると、月に束縛された積荷は飛び続ける。降下中の軌道が平均半径 R を横切る場合、p = r(1＋c)、初期真近点角 ν = atan2(b,c) として θ = 2π−arccos((p/R−1)/e)−ν の位置までの飛行時間と距離を計算する。平均球を横切らない場合も、射出半径に戻る θ = 2π−2 max(0,ν) を再落下の近似点とする。射出からの時間には捕集予定時刻までの往路も含む。例えば東 −5 m・北 −18 m、方位 247°、仰角 0°、30 g₀ での月周回設定なら、捕集時刻は約 1,633 秒、取り逃がすと約 4,480 秒後に約 7,490 km の弧長で平均球を横切る。DEM 外の地点は球面上の概算。脱出した積荷は戻らない。
* 半導体方式の速度誤差は ±0.01 %、方位 ±0.01°、仰角 ±0.005°、月産の開閉器ではそれぞれ 4 倍と仮定。各軸を正負にずらして再飛行し、大きい方のずれ 3 成分を二乗和平方根で合成する。月面は地図座標と高さ、軌道側は同じ受け取り条件に達したときの月心座標の空間距離で比較する。独立した感度の目安で、命中確率ではない。故障例は速度半分、運動エネルギー 1/4。落下域の広がりは速度・方位・仰角の誤差を同時に正負に振った 8 通りから計算する。

### 運用、受け取りと事故の扱い

既存の建設一覧に「宇宙港」を追加した。マスドライバーは既存の線状設備の操作で、起点、次に方位を指示する。初期案は座標 (−5, −18) m、方位 128°、仰角 0°、1 系統、1 組、継ぎ目 4 mm、半導体とフライホイールである。最初の発注で軸線、給電、開閉方式、蓄電方式が決まる。以後は同じ軸線を 100 m ずつ伸ばす。案内軌道とコイルを地球で調達するか月で作るかは各区間ごとに選べる。方位 128° は 10 km の弾道輸送には使えるが、同じ軸で全長 10 km を建てるには地形の制約がある。測量図の水色の線と断面を先に確かめる意味がある。

地球製の貨物を初便または補給便で発注する。以下は基準価格・梱包寸法を含めて**仮定**。識別は既存の地球側の品目表と月産の在庫表で分けている。月産開閉器は製造時の回転機の組ごとの出力上限を引き継ぐ。公称 350 W は試算での上限。

|地球からの品目|kg|m³|基準 Cr|
|---|---:|---:|---:|
|射出用密閉缶|1|0.01|0.5|
|敷設機、バケット、積み込み用の巻上機|130|0.24|25|
|地下搬送機 5 m|42|0.1|3|
|コイルと案内軌道 10 m|99|0.12|2|
|半導体開閉器|25|0.04|8|
|フライホイール 2 kWh|100|0.18|10|
|コンデンサ 0.5 kWh|100|0.16|6|

運用条件も**仮定**。搭載品は基地在庫から装填開始時に引き落とす。積荷の初期値は焼結材 10 kg、30 g、指令間隔 3,600 秒。液体は 1 発につき密閉缶 1 個を消費し、缶を含めて加速する。推進剤は 1 対 8 の両液を同時に引き渡す。モーターは 6.5 kg 単位。月産機は製造前に保留を指示し、完成した個体の実質量で送る。設置済みの回収車を複製しない。試射だけは積荷が台に載って戻る。定期射出を選ぶと、指定間隔を過ぎて台が戻った時点で次の装荷を試み、在庫不足等で中断する。最短周期は定格での荷役と充電の各所要秒数に台の回収までの時間を加える。線損を含め、他系統との電力競合、日陰、故障の影響は実行時に生じる。

* 月面の目標は 100 m～20 km、既設線の外で測量範囲内。射出前に地球から 250 kg の受け取り設備（網、支柱、小型ロボット、巻き取り機）を発注できる。小型便の費用に機器代 18 Cr × 価格倍率、到着まで小型便の飛行時間。失敗ありなら小型便の初回の打上げ・着陸失敗率で抽選。途中で山に当たるなど、予測の初回接地が指定から 1 m 超離れていればその地点への受取設備の発注は成立しない。着陸後の展開と荷物の回収は、同じ便で届いたロボットが行う（[依頼61](#ground61)）。衝撃は網の繰出しで受ける。複数の受取所に品目ごとの在庫が残る。遠隔地点のその後の採掘や基地内での消費までは扱わない。
* 月周回に 90 Cr、L1・脱出・小惑星への移行には各 160 Cr に価格倍率を掛け、地球製の捕集船を目的別に契約する。配備時間は小型便の飛行時間。予定点から 200 km 未満、到着速度差 10 m/s 未満なら船が追って受け取れると仮定。月周回の売却は実際の受け取り時点の残需要で清算。捕集できない場合にも射出はでき、束縛軌道なら後の再落下までを追う。小惑星については発送・引渡しだけを記録する。
* 半導体 0.5%、月産開閉器 2% の不調率を失敗ありで適用する。継ぎ目閉塞と過熱による失敗は設定にかかわらず起こる。抽選は種、射出通番と誤差の種類で独立に決まる。射線の警戒半幅は 4 m ＋軸方向距離×方位誤差（rad）、落下の警戒半径は 40 m ＋位置誤差。施設の近接判定は半径 3 m、地表から 4 m までの簡易包絡。設備本体・工事中の占有と、先の射線の警告を区別する。射線上への設置や警告を承知した射出はできる。居住区への命中は依頼 28 の穿孔・漏気へ、パッド等の命中は損傷と事故記録へ接続する。飛行中の荷は母線が停止しても進む。
* 公開課題は直近 365 地球日のうち、脱出エネルギーを持ち、衝突せず引渡し半径まで達する軌道へ分離した積荷の正味質量を数える。通過見込みを射出時刻で集計し、缶・台・月周回・L1・失敗分を除く。売上や捕集契約の有無とは独立。最高記録を残すが報奨金はない。

### 標準初便から弾道輸送までの実走

`node tests/driver-campaign.mjs intro`、`standard`、`realistic` の 3 回。各回、初便 4,191 kg で着陸し、従来の工場立上げを経て最初の月産回収車を作る。宇宙港の再使用の実走とは独立した経路。月側の命令受信時刻で操作し、資金、現物在庫、天候、地形、時刻を補正していない。日と電力量は着陸からの全基地の累計、残高は各達成の直後。機材と現地資材は各現実度で共通。

|現実度|工程|経過日|全基地 kWh|追加搬入 kg|現地の施工用土砂 kg|累計支出 Cr（初便除く）|残高 Cr|
|---|---|---:|---:|---:|---:|---:|---:|
|入門|100 m 試射|13.2075|1,873.103|1,245|5,783.81|212.350|439.656|
|入門|10 km 受領|16.2826|1,973.612|1,495|5,783.81|273.475|690.531|
|標準|100 m 試射|14.6090|1,915.324|1,245|5,783.81|237.286|163.179|
|標準|10 km 受領|17.6841|2,016.016|1,495|5,783.81|304.571|355.893|
|現実|100 m 試射|14.8323|1,885.660|1,245|5,783.81|237.286|188.179|
|現実|10 km 受領|17.9074|1,977.518|1,495|5,783.81|304.571|445.893|

1. 大型便で (6, −16) m に敷設機一式、コイル 10 箱、半導体開閉器 1 台、フライホイール 1 台を降ろす。現実では支払後の残高 13.179 Cr。回収車と結合機の搬入 13 往復、敷設機 12 往復。切土 59.956 m³、盛土 1.856 m³。切土から 3,000 kg を焼結し、盛土は 2,783.81 kg、残土 84,150.66 kg。土工 64.388 kWh、焼結 1,250 kWh、取付 24.9 kWh。
2. 120 m/s の試射の定格入力 0.06269 kWh、ピーク 1.103 MW。工事完了後 187.03 秒で台が戻り、基地の焼結材は 23 kg のまま。運搬台の回収を含む施工・試射系統累計は 1,340.431 kWh。
3. 試射の受取金を使い、起点から 10,010 m に制動網を送る。到着を待って 10 kg を 167.123 m/s で射出。射出入力 0.12134 kWh、ピーク 1.536 MW、計画排熱 0.08256 kWh。射出点より大幅に低い場所へ 59.63 秒で到達し、起点から 10,014.54 m で捕集。到着速度 192.87 m/s。基地 13 kg、受取所 10 kg。施工からの系統累計 1,340.572 kWh、うち線損 0.420 kWh。標準で試射から受領まで約 3.075 日の大半は制動網の輸送待ち。

### 宇宙港から同じ基地で続けた実走

さらに `node tests/port29-campaign.mjs standard --shots` の再使用機が帰還した時点を読み込み、`node tests/driver-campaign.mjs standard --via-port` で続けた。両方の standard を intro、realistic に替えて同様に実行した。すでに来訪機がいるため大型便を (10, −16) m に降ろした。区間、部品、制動網、装荷は上記と共通。下の値は無飛散着陸と再使用を済ませた後の実績で、すべて初便からの累計。同じ基地で順に 4 契約が成立し、いずれも 10 kg が 10,014.54 m 先の受取所に残った。

|現実度|試射 日|全基地 kWh|残高 Cr|10 km 受領 日|全基地 kWh|残高 Cr|
|---|---:|---:|---:|---:|---:|---:|
|入門|37.7807|4,869.247|814.296|40.8558|4,964.546|1,065.171|
|標準|39.2698|4,931.041|421.548|42.3450|5,026.563|614.262|
|現実|39.5383|4,889.547|513.548|42.6134|4,980.694|771.262|

`tests/physics.mjs` は `port29-physics.mjs` と `driver-physics.mjs` を、`tests/run.mjs` は `port29.mjs`、`driver.mjs`、`driver-view.mjs` を読み込む。施工・充電・飛行途中での停止、JSON 保存、再開、早送りと 30 Hz の一致も検査した。`python tests/port29-browser.py` は入門の途中保存から、版 26 の読込、建設一覧からの発注、幅 360 px での射出と受領・契約入金、宇宙港の表示を Edge で検査する。

### 達成契約の実際の入金額

金額はゲーム上の予算配分の**仮定**。各契約は初回のみ。信用 1 の実走で記録した。契約を順に並べて誘導する。経路の選択はプレイヤーに残す。

|契約|入門 Cr|標準 Cr|現実 Cr|検査条件|
|---|---:|---:|---:|---|
|舗装パッドに無飛散で着陸|108|90|115|標準初便からの宇宙港経路|
|月産の水素・酸素で再使用|216|180|225|同じ機体が再着陸|
|100 m の試射と回収|168|140|175|標準初便からの射出経路|
|10 km 以上の弾道輸送|312|260|325|同じ線の受取所に現物が到着|
|周回速度での射出|1,080|900|1,125|5 km 施工済みの運転試験|

周回速度だけは `tests/driver.mjs` の運転試験で方位 45°、5 km の施工済み設備、太陽電池 2、蓄電池 1 を与えた。全 3 現実度で指令から 5,765.93 秒後、1,680.023 m/s の分離で入金。捕集成功を報酬条件にはしていない。施工費を標準構成から調達できたことを示す試験ではない。別の検査で捕集船を契約した場合の鋼板の売上、契約しない場合の再落下、熱による失敗と居住区への命中、月産機の発送を検査する。

### 公開課題への二度の挑戦

`node tests/driver-challenge.mjs` で標準の初便から最初の月産回収車の完成まで進め、その時点を分岐した。[実走記録](logs/port29/challenge.json) は命令を受けた世界の残高、発注失敗、部品不足の記録。2 案とも 100 kg 単位で年 1 万発を目標にした。次の注文が支払えなくなった段階でこの調達順での試行を終了した。

|方針|経過日|使用 kWh|残高 Cr|次の購入に不足 Cr|月外へ出た量|
|---|---:|---:|---:|---:|---:|
|A　30 g・輸入中心|5.158|268.87|15.179|40.107|0 t|
|B　300 g・月産中心|9.430|522.39|1.893|99.393|0 t|

A は最初の区間の敷設機、コイル、半導体とコンデンサ 3 箱を大型便で買った。4 箱目が足りず小型便の追加費用が払えなかった。B は電解と月産タイロッドの製造まで進めてその報酬も使い、敷設機とフライホイール 8 台を輸入した。ガラス工場を買えず、最初の区間だけでも残りのフライホイール 4 台と月産部材・開閉装置が足りなかった。どちらも試射前に資金繰りが止まった。別の契約を先に進める余地はあり、課題が不可能だという証明にはならない。以下は完成設備を想定した別計算である。

#### 宇宙港の収入を使った A の再試行

標準で再使用着陸後の同じ保存を分岐し、`node tests/driver-expansion.mjs` で方位 247°、30 g、コンデンサの案を再試行した。大型便の到着地点を (10, −16) m、小型便を (−3, −10) m とした。最初の区間には 1,545 kg を要し、大型 1 便だけでは足りない。小型便で 4 箱目を補って 100 m を完成し、43.395 日目に試射契約 140 Cr を得た。続く大型便を (18, −16) m に降ろし、1,415 kg をさらに搬入した。結果は [58.254 日目、延長 200 m](logs/port29/expansion.json)。全基地で 7,273.933 kWh、うち敷設と射出系統が 3,087.913 kWh。3 区間目の 226.286 Cr に対して残高 131.976 Cr、94.309 Cr 不足して発注が成立しなかった。実際の脱出量は引き続き 0 t。受取報酬が一度だけのため、同じ 100 m の工事を繰り返すための資金源を別に確保する必要がある。

### 脱出線の総量と公開課題の試算

`node tests/driver-estimate.mjs` で、敷地 A の同じ起点（東 −5 m、北 −18 m）、方位 247°、仰角 0°、すき間 4 mm、電力 1 系統を比較した。**完成設備を仮定した工学試算**。標準初便からの実走と区別する。A は 30 g、地球製のコイル・半導体・コンデンサ 1 組、B は 300 g、月の板・ケーブル・ガラス・繊維・回転変流機、地球製のフライホイール 12 組で、組数は 100 m ごと。どちらも毎回、月産の焼結用原料 100 kg を 2,380 m/s で射出する。B はロボットには使えない加速度。方位は二案とも実測地形上で延長できる候補の一つで、10 km 弾道輸送の実走線とは異なる。

|工事の量|A　30 g|B　300 g|
|---|---:|---:|
|加速線＋空台の制動線 m|9,626.80＋288.80|962.68＋288.80|
|施工長 m / 区間数|10,000 / 100|1,300 / 13|
|切土 / 盛土 m³|693.80 / 3.01|693.80 / 3.01|
|高架の最高高さ / 橋脚の延べ高さ m|414.34 / 184,441|143.44 / 6,926|
|現場焼結 t|18,744.11|731.55|
|据付総量 t|18,890.25|768.42|
|うち月産 / 地球由来 t|18,748.62 / 141.63|752.23 / 16.20|
|敷設機の資材往復|1,500|325|
|土工 / 焼結 / 取付 MWh|13.73 / 7,810.04 / 2.83|1.22 / 304.81 / 0.65|
|列車動力・線損込みの施工 MWh|7,921.13|307.66|
|施工電力 6 kW、走行 0.6 kW での最低年数|151.57|5.88|

各区間の材料を起点で受け取ってから、施工中の区間末端までの線損を含めた所要時間を、往路・敷設・復路の順で積算した。現場を離れた原料生産や地球からの調達、ドックから起点までの回収車の運搬、日陰、他設備との競合、摩耗、修理、故障、打ち損じを含めていない。数百 m の高架をこの部材量で建てられるかは未検証。焼結材の強度、継ぎ目の剛性、温度差による曲がりを考慮すれば見積もりがさらに増える可能性がある。

A の輸入は敷設機一式、コイル 1,000 箱、半導体開閉器 100 台、コンデンサ 400 箱。B は板 7,800 kg、アルミ往復線 1,170 巻、ガラス 39 枚、繊維 156 kg、回転変流機 156 台、鉄接点継電器 1,560 台を月で加工する。敷設機一式、フライホイール 156 台と、回転変流機のモーター軸受と駆動器は地球から届く。

B の完成部品に含む Fe–Si を 9,921.6 kg、Al を 3,814.2 kg と見積もる。変流機 1 台に鉄心 2×4 kg、棒 5 kg、巻線の Al 2×1 kg と他の Al 2 kg、継電器 1 台に棒 60 g、Al 20 g を含めた。回収できない加工くず等を無視し、残渣の組成を Fe 14 %、Ti 5 % と仮定。60 kg の高電圧電解で Fe–Si 7.74 kg、Al 3.84 kg、通常電解で Fe–Si 7.74 kg を得る。最低でも高電圧 994 回、通常 288 回。炉壁損を含む電解だけで 195.47 MWh、8 kW 炉 1 基で 2.79 年。能力を倍加しても、別途その電力と採掘・配車が要る。施工機の焼結速度は工場の電解炉を増やしても変わらない。

|運転の量|A　30 g|B　300 g|
|---|---:|---:|
|1 発の端末電力消費 / 放熱 kWh|120.207 / 41.534|196.682 / 118.010|
|ピーク MW / 開閉上限 MW|106.98 / 1,000|1,750.49 / 1,800|
|最大 100 m 分 / 組合せ容量 kWh|1.260 / 2|20.432 / 24|
|荷役 / 充電 / 発射から台の帰着まで 秒|143 / 56,122 / 1,996|143 / 88,929 / 256|
|1 系統の上限 t/年|54.1|35.3|
|年間 1,000 t に要する母線電力量 MWh|1,247.36|1,976.41|
|同じく平均入力 / 平均放熱 kW|142.39 / 47.41|225.62 / 134.71|
|充電中に必要な受電端電力 kW|426.91|257.10|
|放熱能力 kW|100|13|

365 日で 10,000 発、平均間隔 3,153.6 秒。年あたりの必要な電力量は 1 系統の線損率で荷役込みの母線電力量を 10,000 倍した値。充電に使えるのは間隔から荷役と台の往復を引いた残り時間で、その間の電力は年平均を上回る。**1 系統では両案とも未達**。1,000 t の原料を 50 % のふるい歩留まりで用意するだけでも、原土 2,000 t と、200 kg 満載の回収車で少なくとも 10,000 往復を要する。

同じ 2 案で並列給電だけを変えた感度も計算した。A を 56 系統にすればケーブル 5,500 巻と変換器 55 台で 20.90 t 増える。充電中 448 kW を途切れなく出せる仮定で、最短間隔は 3,142.1 秒、上限は年 1,003.6 t。故障・補給待ち・原料切れで 0.4 % 弱の余裕はなくなる。標準電源での成功を示す値ではない。B は 7 系統で回転変流機の合計上限 54.6 kW に達し、充電からみた上限は年 234.8 t。さらに連続運転の放熱からは年 96.5 t しか見込めず、無理に続けると温度上昇で失敗する。

### 依頼29　宇宙港とマスドライバーの表示と検査

[撮影した10場面](logs/port29/index.html)では施工済みの設備と在庫を用意し、回収車による誘導線の敷設、ホース接続と補給、乗降、充電と射出をゲーム内の命令と時計で進めた。落下域の図だけは警告を確かめるために予測点の近くにパッドを追加しており、射出は指示していない。標準構成からの実走記録とは別の描画検査である。

- 宇宙港の作図寸法は仮定。パッド中心から東西・南北それぞれ ±1.95 m に高さ約 0.26 m の灯、東 2.4 m に高さ約 1.6 m の電波標識を置く。点灯色は実際の通電状態に従う。誘導線と予冷器の配管は回収車の敷設経路に沿って半径 8 mm、26 mm で描く。土手の補強板は幅 2 m。与圧通路は軸高約 1.1 m、蛇腹外半径約 0.71 m、支持脚の間隔は最大 2.5 m。乗降の最初と最後の各 20 秒で伸縮し、接続中は別の乗降車を出さない。荷役は作業時間の前半で船のジブがランプに降ろし、後半で既設のクレーンが 3 m 吊り上げて停車中の台車へ移す。
- 射出設備では運搬台の長さ約 0.93 m、代表容器の長さ 0.62 m・半径約 0.18 m、上面を開けたコイルの間隔 1 m を作図上の仮定とした。容器は積荷の記号で、内容量・内部の固定具は表示しない。ドックから地下を通る荷は積込作業の最後の 12 秒分だけ昇降口から見える。線路は施工済みの距離まで描き、施工車が戻っても縮めない。試射時は積荷を保持し、通常射出時は分離後の積荷と減速する運搬台を別々に追う。
- 幅 2 m の路盤は地形表示とその影の切り欠き、擁壁、盛土、高架の別レイヤーで示す。土工量は施工時に計上し、表示で土砂を再度動かさない。10 m ごとの高架脚は測点地盤に下ろす。距離 24 m、85 m を境にコイルなどを段階的に簡略化し、近くの 10 m 単位と遠くの 100 m 単位で形状を再利用する。遠景は既存の 768 ～ 6,400 m の地形リングに合わせ、区画中心で曲率を補正する。これらの表示用近似は射出計算に使わない。
- 敷地 A の地図は北が上。LOLA の測量範囲を残し、150 m ごとの等高線と地図用の陰影を重ねる。陰影は実際の日照とは独立。方位は 15° ごとに 12.5 km を上限として施工可能長を計算する。黄色の射線と計画点、投入エネルギー ¼ の落下点、速度・方位・仰角の上下限を組み合わせた 8 通りのずれと警戒域を区別する。地球側では未受信の現地地形を表示せず、最後の報告の予測と設備位置だけを使う。制動網は地図上で四角の記号とし、輸送中は破線で区別する。

#### 10 km のフレーム時間

[計測値](logs/port29/driver-high.md)と[生データ](logs/port29/driver-high.json)。Edge 159.0.4402.55、GeForce RTX 5060 Ti、Direct3D 11、高画質 1280 × 720。初期状態と方位 45° の 100 区間を施工済みにした状態を比較した。各 15 フレーム慣らし後の 60 フレーム。通常表示は 1 倍速、GPU 時間と上限解除時の換算 fps は世界を静止して描画。初回の形状生成や早送り中の性能は含まない。

|視点|中央値 ms|95 パーセンタイル ms|GPU 中央値 ms|描画呼出し|三角形数|上限解除 fps|
|---|---:|---:|---:|---:|---:|---:|
|起点・施工前|16.70|16.80|1.178|235|2,496,407|763.4|
|同じ起点・10 km|16.70|16.80|1.756|289|2,863,671|519.5|
|中点を俯瞰・10 km|16.70|16.80|1.154|121|2,065,611|796.8|

再現には `node tests/port29-scenes.mjs` と `node tests/driver-scenes.mjs` で撮影状態を作り、`node build.mjs --qa` の後に `PW_CHANNEL=msedge` で `python tests/port29-shots.py` を実行する。各撮影は `tests/shot.py` を使用。計測は同じ環境で `HW_WORLDS=logs/port29`、`HW_CASES=perf.json`、`HW_FRAMES=60`、`PYTHONUTF8=1` として `python tests/hardware-performance.py driver high` を使う。

実走表の照合と HTML 出力には `node tests/port29-results.mjs` を使う。先に各現実度で `tests/port29-campaign.mjs` に `--shots` を付けて実行し、同じ現実度で `tests/driver-campaign.mjs` の通常版と `--via-port` 版を実行する。公開課題は `node tests/driver-challenge.mjs`、`node tests/driver-expansion.mjs`。全長試算は `node tests/driver-estimate.mjs` の標準出力を UTF-8 の `logs/port29/estimate.json` に保存する。撮影状態は `tests/port29-scenes.mjs` と `tests/driver-scenes.mjs` で用意する。

<a id="deep30"></a>

## 依頼 30　月産の金属殻、地下の町、地球との分業

[実走表と画像一覧](logs/deep30/index.html)はローカルで開ける。`node tests/deep30-results.mjs` で保存値を照合して再生成する。保存先は `lrfs28.world`。過去の記録は元の領域に残す。`python tests/deep30-browser.py` では施工の指示、試験、ポンプの切替、障害中の操作、狭い画面での表示、地上口からの見学を確認する。

保存は **版28**。版25〜27は読み込み時に移行し、掘削機在庫を0、新しい契約と価格を現実度の既定値から足す。元の入金履歴は保持する。施工途中の工具・ずり・摩耗と使用電力、溶接の品質、閉じた室ごとの試験と温度、試掘、勤務、通信残量、装着済みチップと故障、年間消費履歴を保存する。地球表示で未着の報告を先読みしない。地上の実績、現地での検査と未実証の推定値には依頼25と同じ区別を使う。以下の新しい数値は特記した既存モデルの値を除き、すべてゲームのための**仮定**。実物の設計、安全率、医学的な限度には使用できない。

### 圧力殻を作る

「建設」の居住区から居室、通路またはエアロックを選び、殻と工法を指定する。鉄のときは電解・鋳造・押出で作った月産板、地球から搬入した封止材、稼働できる電子ビーム造形機が要る。見積もりは在庫を動かさない。施工を指示すると部材を引き当て、炉で焼結し、回収車01と空き結合機が現場へ分けて運ぶ。現場工具専用回路と機体・腕の負荷は別に給電し、部分給電で進みが遅くなる。完工後に「居住区」で予熱、給気、試験を指示する。

* 寸法と充填は依頼27。円筒近似の半径 r は居室0.96 m、ほか0.925 m。薄肉殻の周方向張力は p[kPa] × r[m] で kN/m、応力はこの値を板厚[mm]で割った MPa。外圧は0。拘束端や開口の応力集中、繰返し疲労、埋設時の局部座屈を解いていない。地盤荷重は別系統の支保枠に受ける。1室7 m³の有効容積は板厚によらず同じ。
* 板厚1、1.5、2 mm、両端込みの有効板面積は居室20 m²、通路・エアロック15 m²。依頼21の密度7,800 kg/m³を使い、居室は156、234、312 kg。基礎の焼結材12 kgと取付板1 kgを別に使う。地球からドッキング枠・ハッチ28 kg、真空シール2枚計1 kg、窓を選べば6 kg、エアロックならさらに90 kgの機構を運ぶ。補修材1 kgと95 m配管延長は依頼27の選択品。断熱は月産断熱材2組。既存造形機から電子銃12 kg（梱包0.04 m³）を別便で往復し、同時造形しない。組立には既存の48作業単位に加えて剛体固定36、接続ごとに8、窓8、配管延長12。溶接長は24 m（居室）または18 m。3 kWで180 kJ/(m・mm)、定格なら1 mmの居室に1,440秒、1.2 kWh。接合時の熱は無人・未充填の殻と治具へ入り、周囲の地面や真空へ放熱すると仮定。組立温度の履歴は追わず、初期室温は引渡し地点の地表または地山温度。
* 母材強度 S は依頼21の引張限界120 MPa。ばらつき有効時は同じ60〜240 MPaの範囲を対数一様（60 × 4ᵘ）とした。断面欠損率 d は通常0.08、ばらつき時0.30 v²。u、vは世界の種と引渡し時の区画番号で固定する独立の一様乱数。Si は依頼25の板在庫の質量平均、履歴のない場合7.5%。延性・脆性遷移の下端を K₀ = 200 + 4 × (Si質量% − 7.5) K、残存係数を 0.25 + 0.75 × clamp((室温 − K₀)/60, 0, 1) とする。溶接部の限界は 0.8 S (1 − d) × 残存係数。月産 Fe–Si の低温試験値は未確認。壁温を室温で代表し、同じ圧力で温度だけが下がる場合の危険と、室温低下で圧力も下がる実際の経過を区別する。限界超過で開孔し、室温293 Kなら耐えた場合は脆性破壊と記録する。
* 気体の自然漏れは依頼27と同じ指数減衰。日当たりの係数は膨張式0.002、鉄0.0005、ガラス0.001。欠損の寄与は 0.12 × max(0, d − 0.18)。合計が0.01を超えて5 kPaを超すと溶接部が開孔する。600秒の補修で漏れ経路を塞いでも母材強度と欠損は変わらず、破損時は試験が失効する。
* 気密試験は閉鎖、温度280〜304 K、圧力・酸素分圧が各目標の±5%以内で補充を止め、900秒の減少量を日率1%相当と比較。鉄の加圧試験はこれに合格後、閉扉して別に開始する。既存在庫から乾燥気体の目標量を1.25倍まで補給し、計測器50 Wを使用。試験圧の99%以上を実効600秒保持し、無給電・開扉・圧力不足で保持時間を戻す。5秒以下の計算刻み。試験終了・停止時に増圧分を最大2 g/sで放出する。有人での試験や予熱せずに加圧する指示はプレイヤーの判断。試験合格は将来の低温や衝撃への保証ではない。

[比較画面](logs/deep30/comparison.png)は入門、(−1, −9) m、窓なし、補修材なし、34.45 kPa、鉄は1 mm。便数は質量の大きい梱包から小型便（289.391 kg、1.5 m³）の積載済み荷物と合わせて入る最初の便へ割当てた試算。地球製の布は150 kgの一梱包で着陸後に分ける。製造設備、空気、水は比較から両方式とも除く。工期は定格の焼結、直行での資材往復、取付と溶接まで。給電待ち、地形による迂回、試験、故障は別。

|7 m³の地上居室|据付 kg|m³/t|うち地球製 kg|8室分の小型便|工期 h|293 Kの漏れ g/日|応力 / 想定限界 MPa|
|---|---:|---:|---:|---:|---:|---:|---:|
|膨張式|191|36.6|178|8|0.65|6.33|27.6 / 150|
|月産鉄|198|35.4|29|1|1.06|1.58|33.1 / 86.4|

比較用の鉄は未検査の欠損を10%と仮定。100 Kで目標圧を維持すると限界21.6 MPa、余裕−11.5 MPa。布の展開失敗率は入門0%、構造有効時1%、ばらつき有効時3%。異なる損傷原因を一つの確率にまとめていない。[加圧試験中の計器](logs/deep30/proof-test.png)では乾燥目標と試験圧の両方を表示する。

### 掘削と地山

深さ z は殻の天端から地表までの土被り。通路を含め1区画は2 m角、高さ2.8 mの掘削空間とし、床標高をつなぐ。地下は既設地表区画と平面で重ねず、昇降口・放熱板・施工帯を確保する。地山自体の気密性は期待せず、月産鉄か焼結ガラス質の内張りが必須。確認された溶岩洞は置いていない。ガラスは厚さ60 mm、焼結母材の見掛け密度2,200 kg/m³、内張りの有効引張限界2 MPa。居室なら2,640 kgの母材に遮光ガラス3枚計45 kgを加え、地球製シールで継ぐ。成形には既存炉の焼結原単位1.5 MJ/kgを使用。

* **開削・埋め戻し**　z は0.25〜2.5 m。4z m³の被り土を脇へ仮置きし、4 × 2.8 m³のずりを搬出、殻を組み立ててから1 kWで0.25秒/kgかけて戻す。依頼27の土のかさ密度1,500 kg/m³。2 mなら総掘削28.8 t、戻す土12 t、場外へ16.8 t。支える枠に焼結材120 kgを必ず使う。仮置き土の地形や側壁の滑りは解かない。
* **横穴**　斜面にエアロックを置き、低い方に地上口を開く。軸方向前後2 mで高低差12 cm以上。最初は高い側へ、以降は既存の床標高で向かい合う隣室へ延ばす。z は0.25〜6 m。直上の土を全面開削しない。地上からのアクセスは入口の立坑で表現し、エアロック以外は前室を1 kPa以下に減圧して施工する。ずりは (11.2 + Az) × 1500 kg、立坑は A = 1 m²、ほかは設備用の孔0.09 m²。昇降時間は床と地表の高低差を0.15 m/sで割り、移送車の乗降と船外活動の出入りに加える。昇降は乗員の梯子移動とし、移送の待機電力を使う。支保なしの枠は焼結材24 kg、支保ありは120 kg。
* **地山の予測と危険**　依頼9の深部組成の Fe 質量%を F とし、4 m角ごとに種で固定する亀裂係数 u を0〜1と置く。実効耐力は max(0.2, 1.2(F − 12) + 10(1 − u)) kPa、支保があれば16 kPaを加える。天盤荷重は偏り係数1.5 × 1500 × 1.624 × z / 1000 kPa。Fe と亀裂から強さを求める関係は未実証の**仮説**。未調査時は F = 13.5〜16.5、亀裂全範囲。6 m未満に依頼9の深部（15 cm以深）を観測した衝突があれば、分光の Fe 推定値に観測誤差と場所の差±3ポイントを含める。亀裂を分光からは決めない。試掘時は回収車と結合機がヘッドを運び、6作業単位の準備と500 W・900秒の試験後、同じ平面座標の深層の耐力と掘りにくさを記録し持ち帰る。試掘は少量の原位置試験とし、採取物は在庫にならない。
* 予測下限を超えても着工できる。引渡し後に毎秒 max(0, 荷重/耐力 − 1) / 3600 だけ損傷が進む。1で崩落、殻の破損、圧力低下。変状を計測し、居住時は依頼28の警報・事故判定へ渡す。施工中の裸の切羽は掘削機が保持すると仮定し、崩落進行は引渡しから。衝突などで地表が変われば被りと荷重を更新する。地下空洞は区画と土量の台帳で保持し、単一の地表標高場には地下空洞を書き込まない。開削中は描画と通行判定で溝を確保する。
* **工具と動力**　掘削ヘッド・ずり箱・立坑巻上機は地球製一組92 kg、0.22 m³、標準41 Cr。試掘後は返却、本工事では1区画ごとに支保や巻上機と一緒に据え置く。硬さ係数 H = 1.5 − 0.6u。掘削原単位は開削4,000 H、横穴12,000 H に平均深さの揚程 1.624(z + 1.4)/0.5 を加算した J/kg。定格4 kW、摩耗率は掘削済み kg × H / 50,000、速度は無摩耗の (1 − 0.4 × 摩耗率) 倍。未試掘の見積もりは H = 1、定格・無摩耗。摩耗による余分な仕事は摩擦熱となり切羽とずりへ逃げると仮定。工具の排熱を入居後の室内熱源に加えない。
* **搬出**　回収車01が結合機込みで200 kg以内、1回140 kg以下を積み、基地に着いてから原土在庫へ加える。積み下ろしは各4作業単位。代わりに4 m以内の依頼26の原土線終端を指定すると、据付巻上機の短い受渡しシュートから400 kgホッパーへ同じ質量を渡す。台車なし、満杯、路線故障で送出できない。近距離の受渡しは上記揚程に含む。新たな採掘点や原土を基地に直接生成しない。鉱石品位は同じ地山の深さ z から z + 2.8 mの依頼9の平均組成。戻す被り土は採掘収入にも月産部材にも算入しない。

### 地下の居住と排熱

* 温度の振幅比は exp(−z/0.06)。地山温度は平均に、地表温度と平均の差のうちこの割合を加える。100 K振れる地表なら深さ6 cmで36.79 K、30 cmで0.674 K、60 cmで0.00454 K。地表は依頼24の局所日射・地形を使う。平均145 K、既存の仮定氷源の中心域（近傍半径3 m、遠方半径5 m）は85 K。日周期の熱拡散を一つの減衰長で近似し、位相遅れや地下水、掘削直後の地温履歴は省略。
* 高エネルギー粒子は依頼27の面密度1,500z kg/m²で減衰する。通常13 µGy/hは0.5 mごとに半減し、フレア上乗せ30,000 µGy/hは0.125 mごとに半減。2 mで通常0.8125 µGy/h、フレア上乗せ0.458 µGy/h。原子炉直達分は距離と炉側遮蔽の既存式で別に加算。年予測は通常24時間とフレア期待増分0.08時間を365日分、依頼28の線量換算・年250 mSvの職業目安で表示。入門でも設計用予測を出し、実際の積算は現実度の放射線設定に従う。隕石の有効面積には既存の砂遮蔽係数を使う。チップは実際の収納位置と土被りで線量を受ける。
* 熱容量は既存90 kJ/Kに鉄板質量 × 450 J/(kg K)を加える。ガラス質は地山側とみなし短時間に効く内側だけを90 kJ/Kに含める。壁の熱通過は地上1.2 W/K、地上の断熱付き0.6 W/K、地下0.55 W/K。外界温度 Tₐ、一定の正味入力 P、熱容量 C、熱通過 U に対して、T(t) = Tₐ + P/U + (T(0) − Tₐ − P/U) exp(−Ut/C)。日射は地下で0。人の代謝熱、機器、気化潜熱、扉や空気処理は依頼27・28の収支を使う。
* 地下は放熱板1枚を追加し地表に置く。送熱ポンプ45 W、室温 K が294 Kを超えると放熱し、能力は 0.9 σ A (K⁴ − 0.5 T地表⁴) と 20(K − 245)/(1 + z/5) W の小さい方を下限0で使う。面積1.8 m²、配管延長時2.7 m²。給電率に比例し、ポンプを切れば放熱板は働かない。ポンプは配管に接続した状態で引き渡し、環境維持は停止状態。運転開始や停止はプレイヤーが指示する。[地下の断面と計器](logs/deep30/section.png)で温度、放熱、熱収支、年線量と工具の積算を読む。
* 倉庫では地表の物資ハッチに回収車が着いてから、既存の受渡しに4作業単位を足して封缶を搬入する。別の倉庫から移すときも実物をまず取り出す。密閉缶は真空中にも保管できる。居室・退避室はエアロックと通路でつなぐ。加工室は月産工具1組、板4 kg、封止材2枚を追加し、環境維持回路で350 W・900秒の圧着により同じ室用の補修材1 kgを1個作る。追加の封止材は回収車01が運ぶ。専用の加工対象はこの補修材に限る。

### 達成契約と実走

ゲームでは施工順や着工を契約で制限しない。各入金は一度で、直前の契約の達成を確認してから記録する。最後の通信障害克服は第3契約以後の記録が要る。依頼28の信頼係数を入金時に適用する。次の実測は係数1、単位Cr。

|成果|入門|標準|現実|確認した状態|
|---|---:|---:|---:|---|
|月産鉄殻の加圧試験|216|180|225|漏れ試験後、1.25倍の試験圧に到達して保持|
|埋め戻し倉庫の備蓄|300|250|312.5|埋め戻し済みの倉庫に計算チップを搬入|
|横穴の4人常駐|1,680|1,400|1,750|気密試験済みの横穴に寝台を持つ生存者4人、連続365日|
|計算の分業|420|350|437.5|受信した計画で通信断中の仕事が進み、復旧|

#### 標準構成から埋め戻し倉庫まで

種554。依頼27で初便の標準構成から進めた [入門](logs/town27/intro-ready.json)・[標準](logs/town27/standard-ready.json)・[現実](logs/town27/realistic-ready.json) の受入準備時点の保存を移行した。初便着陸質量4,191 kg、補給4便1,518.09 kg。ここから資金、在庫、時刻、地形の補正なしで再開した。実走の指示は月側の受信時刻に投入。採掘でクレーターの縁に進路を阻まれることがあり、既存の測量で別の採掘点を選択した。入門が必ず低消費になるとは限らず、現実度ごとに走行経路・所要時間・既存負荷が異なる。

1. 回収車01で尾鉱が1,750 kg以上になるまで採掘し、中型1便を追加。電子ビーム造形機1、ガラス炉1、ドッキング枠2、シール4、給水容器2、補修材2、掘削機1で506 kg、1.436 m³。計5便2,024.09 kg。酸素を生産し、遮光ガラス3枚、鉄板、放熱板2枚を製造した。
2. (−1, −9) mに1 mmの地上鉄殻を建設。板157 kg・焼結材12 kg・輸入品30 kgで計199 kg。純酸素34.45 kPaを選び、閉弁予熱後284 K以上で充填、気密試験、加圧試験。旧倉庫 (11, −13) m から計算チップ2枚・精密カートリッジ1個を回収した。
3. (−3, −7) mに土被り2 mの焼結ガラス質の地下備蓄庫を開削。焼結材2,772 kg、板1 kg、遮光ガラス45 kg、放熱板4 kg、輸入品122 kgの計2,944 kg。資材22往復、ずり搬出120往復。掘削と埋め戻しの現場回路は50.616 kWh、刃の摩耗75.19%。充填・気密試験を終えて備蓄を移し、回収車がドックに戻るまで時計を進めた。

時刻と電力量は着陸からの基地合計。「追加」は依頼27の準備済み保存以降の電力量。補給費は5便の累計。組込済みの月産資材は既設5,339 kgと今回2,991 kgで8,330 kg。地球からの合計6,215.09 kgを加えた分母14,545.09 kgで計算した。戻した土12 tや未使用の在庫は月産分に加えていない。

|現実度と最終保存|加圧合格 日|備蓄完了 秒|日|累積 kWh|追加 kWh|初便 Cr|補給費 Cr|残高 Cr|月産比率|
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
|[入門](logs/deep30/intro-buried.json)|41.731|4,251,999.70|49.213|7,354.156|5,553.761|1,211.99|1,140.48|1,269.53|57.27%|
|[標準](logs/deep30/standard-buried.json)|47.084|4,731,223.70|54.760|7,460.783|5,513.983|1,294.54|1,229.43|636.04|57.27%|
|[現実](logs/deep30/realistic-buried.json)|46.180|4,687,067.87|54.248|7,422.715|5,549.167|1,294.54|1,229.43|928.54|57.27%|

#### 横穴の建設と常駐の独立試験

* `node tests/adit30.mjs` は材料と機械を用意した入門の施工試験。試掘、ヘッド回収、2 mmの鉄製エアロック、ガラス質の居室を実際に施工し、ずり搬出中の保存と再開も比較した。天端の被り2.000 mと2.072 m、搬出19,800 kgと17,079.679 kg、142往復と122往復。現場回路99.361 kWhと82.727 kWh。試掘開始から738,883.9秒、基地合計1,821.043 kWh。資金の比較には使わない。
* `node tests/deep-year.mjs intro`、`standard`、`realistic` は種554での運用試験。初日から酸素60 kgと依頼28同様の稼働電源、施工済みの空の横穴と備蓄庫を用意した。エアロック (−2, −19) m から西へ通路、鉄の居室、ガラス質の居室、退避室を2 m刻みで接続。土被りの起点2 m、全室支保、純酸素、延長配管。実際に各室の予熱、充填、気密試験、鉄殻の加圧試験、チップ1枚の埋め戻し倉庫への輸送を行った。プレイヤー手順で5便を運用し、勤務8時間、交代便の発注、フレア予告での退避と復帰、吸着器の切替、点検を行った。定員4人を交代で維持する。個人ごとに1年滞在した結果ではない。
* 第4契約は後述する分業の独立試験。これらの費用と時間は建設実走に合算できない。4契約を標準構成から一続きに達成できるかは未確認。

|実走記録|4人入居 秒|検収 秒|連続滞在 日|最大個人線量 mSv|検収後残高 Cr|
|---|---:|---:|---:|---:|---:|
|[入門](logs/deep30/intro-year.json)|870,426.17|32,406,426.17|365|1.59|4,387.21|
|[標準](logs/deep30/standard-year.json)|870,426.17|32,406,426.17|365|25.32|3,082.29|
|[現実](logs/deep30/realistic-year.json)|870,426.17|32,406,426.17|365|25.32|3,308.68|

再現は `node tests/deep-campaign.mjs intro`、`standard`、`realistic`。第2引数に `parts` を指定すれば製造後の保存から施工を再試行できる。`node tests/deep30-results.mjs` は最終保存、収支と契約記録を照合する。物理の手計算は `tests/physics.mjs`、溶接・低温破壊・施工・地山・熱・物流・契約などの検査は `tests/run.mjs` から読み込む。`python tests/deep-shots.py` はQAビルドと3D場面作成後、`tests/shot.py` で比較・試験・断面と[調査報告書](logs/deep30/inquiry.png)を撮影する。報告書には原因を判読できるよう依頼28の別の事故例を使用した。

### 受け入れ点検と居住区の使い分け

依頼27・28の基準を次のように更新した。いずれも**ゲーム上の仮定**で、実際の防護基準や医学的判定ではない。発注、工事、退避、補給、再開を自動では行わない。

* 有人便の計画では選んだエアロックにつながる棟を点検する。指定しなければ先頭のエアロック、入居後は実際の入域口を使う。別棟の倉庫は寝台や退避場所に数えず、別棟が使う共通の補充ガスや加湿水の漏出分は備蓄日数に反映する。最初のエアロック設置前は依頼27の連結条件を維持する。
* 住民を迎える計画をまだ保存していない無人基地は従来の1人3日分の設備試験を残す。保存後は「居住区」の点検表にも人数・日数を反映する。現地の在庫と、有人便を受け入れたときの見込みは分ける。有人便に積む回収器は引き渡しまで現地の回収率に加えない。入居後は滞在終了予定までの日数を切り上げて最低1日分の空気・水・食料を見積もる。供給が途絶えた場合の再計算はプレイヤーが行う。
* 寝台は1人3.5 m³、退避室は1人1.75 m³の従来値を使う。指定した退避室は空け、指定がなければ従来どおり施工順で最後の居室を空ける。居室1室しかない場合には退避先を別に確保できない。倉庫・工場は寝台と退避室から除外する。
* 全区画に砂換算12.5 cmを最低目安とし、計画が30日以内なら滞在中の1人分の線量見込みを年限度250 mSvと照合する。見込みは居室・退避室のうち最大の年間予測値 × 滞在日数 / 365。既往の被ばくや外出は含まず、実際の値は個人線量計に記録する。30日を超える計画は、**各居室・退避室で砂2 m以上または地下**に加え、最大年間予測値が250 mSv以下を目安にする。長期判定には残り日数にかかわらず当初の滞在日数を使う。地下でも土被り不足や原子炉直達分で予測線量が超過することがある。依頼27の2 m角の鉄製覆いに2 m盛る試験では継手が破断した。壊れた屋根の砂は遮蔽とみなさない。
* 金属殻は加圧試験の合格、地下は放熱経路の給電、横穴は地山と支保の予測下限に対する荷重も確認する。予測には試掘・観測と既定の不確かさを使い、未調査の実際の強さを点検結果から読み取ることはできない。

### 事故調査の読み方

`src/safety.mjs` は、本人のいる区画と、扉を介して減圧・火災が伝わった元の区画を区別する。危険域に入った時刻、最初の警報、判定時点の分圧・温度・電力の有無・作業条件等と、先行して継続中だった関連警報を記録する。横穴では内張りの変状から、崩落判定値に対する現在の損傷の割合を把握できると**仮定**し、住民のいる区画または開いた扉の先で損傷が進むと警報を出す。崩落して気体流出の警報に切り替わっても変状の記録を引き継ぐ。

`src/investigation.mjs` はこの保存記録から、経過、直接の原因、関連する背景、兆候、当時可能だった対応、勧告を文章にする。例えば酸素分圧の低下では、予備吸着器がないことだけで酸素不足の原因とは扱わない。警報が危険域と同時であれば、その事実を記す。現在の設備状態は勧告照合にのみ使い、復旧後も当時の経過を変えない。旧版の記録にない破損区画番号や予告は推測しない。

### 管理した365日間の反復運転

`node tests/crew30-years.mjs` は依頼28の `tests/crew-year.mjs` を各現実度で初期種1〜20について実行する。各試行で地形・機器・事象の種を最初から指定し、現実度を個別調整しない。完成済みの地上5区画、酸素60 kg、運転可能な電源などを置く運用試験で、工場の建設費は含めない。既存の覆いは居室50 cm、退避室75 cm。今回の長期2 m推奨を満たさない従来設備をそのまま使い、新しい地下居住の実績とは区別した。最初の居住開始から4人同時に365日間、交代を含む5便・延べ20人。個人ごとの滞在は最長約91日。98日分に予備3日分と回収器を積み、8時間勤務、吸着器80%で予備に切替、継ぎ目の消耗50%で点検整備、フレア予告時に全員退避、船外で回収車の刃を1回交換する。月面受信時点でプレイヤーの指令を与える。通信途絶中の地球からの指令到達や、すべての故障の組み合わせを保証する試験ではない。

記録は `logs/crew30/<現実度>-<種>.json` に保存する。`node tests/crew30-years.mjs --audit` で60試行の連続滞在秒数、各班の健康状態と事故報告、運転件数を再集計できる。中断後の未実施分は `--resume` で走らせる。

|現実度|4人365日を完走|調査報告 / 負傷 / 死亡|個人の滞在中最大線量 mSv|退避回数|高温警報の時点数|予備への切替 / 点検数|
|---|---:|---:|---:|---:|---:|---:|
|入門|20 / 20|0 / 0 / 0|20.25|556|156|360 / 100|
|標準|20 / 20|0 / 0 / 0|44.26|556|156|360 / 100|
|現実|20 / 20|0 / 0 / 0|44.26|556|155|360 / 100|

全60試行とも交代で帰還した人を含め健康状態は良好だった。入門の仮想報告も0。入門は警告、標準は負傷までの設定なので、死亡が起こり得る条件での実走は現実の20試行である。特定の設備・運転・乱数の範囲で人的被害を防げた結果であり、他の条件で回避不能な事故が生じないという保証ではない。

吸着器は呼吸で生じたCO₂を取り除くにつれて消耗する。各試行で18回予備へ切り替え、5区画を各1回点検整備した。環境維持の停止には至らなかった。現実の種15では入居前の初回展開中、600秒時点に区画4が破れた。展開の抽選は制御できない。あらかじめ搭載した補修材を使い、気密を再試験してから受け入れた。

現実で入居後にあった被弾は小778回、大8回（基地の放熱板7回、回収車1回）。居室への貫通はなかった。放射線による基地コアの一時的な誤動作は178回。入居前にも小被弾27回、誤動作5回があった。曝露の低減や交換は選べるが、個々の被弾や誤動作は予告されない。基板は既存の120秒のリセットで復帰し、住民の死傷につながらなかった。

#### 退避室が高温になった条件

高温警報は同時刻の4人分を1回と数えた。退避は各試行で19〜36回。入門・標準では各155回の高温警報がフレアの予告から通過までに、各1回が種15の通過終了3秒後、退避解除の移動中に発生した。現実では155回すべてが予告から通過までに発生した。警報の初回記録は304.00〜304.13 K。全員を75 cmの覆いの下の1室に集めると、4人分の代謝熱380 Wと再生器込みの有人負荷240 Wが同じ室に集中する。警報の304 Kと被害の判定を始める320 Kは異なる。予告からフレア通過までの分岐比較では、移動を遅らせると4人が同時に滞在する時間が短くなった。

`node tests/crew-year.mjs realistic 1 --compare` は現実の種1の各予告時点で同じ状態を複製し、指令だけを変えて通過時点まで実走する。枝ごとの先の時刻を元の運転に戻さない。[26回の分岐記録](logs/crew30/realistic-1-thermal.json)。線量は予告から通過終了まで90分の個人増分の最大。温度は指定した退避室の最高値で、残留時の退避室は無人。

|指令|退避完了の到達前余裕|高温警報が出た回数|最高温度 K|最大増分 mSv|
|---|---:|---:|---:|---:|
|予告直後に退避|1,766秒|4|307.16|0.492|
|25分待って退避|266秒|1|304.17|0.493|
|覆い50 cmの各居室に残る|退避なし|0|294.05|1.901|

遅らせた場合も26回とも到達前に移動を終えた。高温警報4回中3回を回避できたが、1回は防げなかった。残留はこの試験では高温警報を避けた一方、線量が大きくなった。いずれもこの設備条件と指令の到達時刻に限った比較である。

#### 偶発事象の扱い

依頼15・27・28の発生率を維持した。以下はすべて**仮定**。フレアは1地球日あたり8%であり、発生そのものは防げない。30分前の予告で退避できる。微小隕石による設備損傷は現実で有効。面積 A m²、時間 t 秒の被弾確率は `1 − exp(−1.5 A t / (365.25 × 86400))`。設備の被弾時に1%が大きな損傷で、放熱板・車両の残存面積の10%を失う。これは人の死亡を抽選する処理ではない。事前の遮蔽・配置と事後の修理で影響が変わる。基地全体を破壊する規模の隕石はモデル外で、現行ゲーム内での独立した発生確率は0。実世界での発生確率を意味しない。

居室の貫通は別の抽選で、露出時の有効面積は5.4 × 0.01 m²。覆いがあれば厚さ d m に対し `0.2 × 2^(−d/0.04)` 倍。365日の貫通確率は露出時に約7.78%、覆い12.5 cmで約0.185%、50 cmで約0.000279%、75 cmで約0.00000367%。いずれも1室、一定の遮蔽、連続露出とした式上の値。50 cmと75 cmの1分あたりの確率は既存の32 bit乱数の最小刻みより小さく、どちらも乱数が0のときだけ貫通する。種が一様なら365日分の判定を合計した上限は1室あたり `525600 / 2^32`、約0.0122%。この小さな確率の差を60試行で検証することはできない。貫通時は減圧警報が発生し、実際の分圧と経過時間から判定する。被弾を制御することはできず、退避時間や退路が十分とは限らない。

### 依頼30　地球での計算と月面での分業

「運営」→「計算の分業」から、月面の実測や設計図を送る。地球側サービスはゲーム内の計算機で模擬し、実際の外部通信は行わない。月側で指示を受け取った時点の資料を固定し、計算と返信が完了して初めて結果を表示する。経路と時刻表を適用するかはプレイヤーが決める。電力の時間割・優先順位は「地球通信」「現場制御チップ」「保温用継電器」等で変更できる。

#### 通信と料金

月面の基地基本負荷とは別に、依頼12のデータ用増幅器100 Wを使用する。計算を依頼中か分業を選択中で連絡できる間だけ、客機・計算販売と共有する。放熱は増幅器筐体からとする**仮定**。地球側の電源・冷却・事業者の負担は料金に含める。以下のパケット量、処理時間、単価は、画像の送信量を除いて全てゲーム上の**仮定**。地図などは圧縮済みの定額パケットとして扱う。実測した通信量ではない。

|依頼|月→地球 Mbit|地球→月 Mbit|地球処理 s|直通時の最短往復 s|価格倍率1の料金 Cr|
|---|---:|---:|---:|---:|---:|
|経路計画|24|1|3|8.100|0.107500|
|画像理解|0.9216|0.08|2|4.733|0.032504|
|最適時刻表|6|0.2|4|7.233|0.075500|
|設計検証|40|2|8|14.800|0.225000|

- 窓口は同時に1件。通信料は送受信合計 Mbit × 0.0025 Cr、処理料は地球処理秒 × 0.015 Cr。合計に価格倍率を掛け、月側の依頼受理時に前払いし、中止時も返金しない。重複、資料不足、残高不足では引き落とさない。計算販売の収入と依頼費用は別勘定。
- データ回線では入門・標準でも地球への見通しとフレアを調べる。依頼15の直接10 Mbit/s、契約した中継4 Mbit/sから、客機・依頼18の遠隔映像を優先して残った帯域 B を使う。その方向を占有している間は計算販売に同じ帯域を割り当てない。各方向で ceil(30 × Mbit / B) tick に加え、伝搬時間は ceil(30 × (384400000 / 299792458 + 中継なら0.1)) tick。直接は片道39 tick、往復2.6秒。中継は片道42 tick。実際の発注操作には別途、現実度の設定に従い管制指示・観測報告の遅れが生じる。
- 空き帯域がないときは新規依頼を受け付けず、課金しない。受理後に給電不足・遮蔽・フレアが発生した場合は作業進捗を保持して待つ。転送済みの部分を失わず、通信が戻るまで地球側処理・返信も保留するという**仮定**。時刻の基準は物理30 Hz。各段階の残量と区間の起点を保存し、描画フレームごとの加算をしない。地球観測だけの設定では受信前の答えと作業用の地図を局報に載せない。

#### 受け取る情報と適用範囲

- 経路は選択した回収車から割当のない原土の採掘点へ向かい、投入口へ戻る。既存の地形、走路、車両、線路、建築、勾配制約を使い、到達可能な候補のうち往復距離を搬入見込み kg（上限200 kg）で割った値の最小を選ぶ。運行開始時に出発点が既存の計画格子1個分（0.5 m）より離れた計画は失効。現場で現在の経路を照合し、新たな掘削には既存の障害物回避処理を使う。事故や立ち往生を防ぐ保証はない。
- 画像は通電した回収車01の依頼18のステレオ観測1枚。遮蔽と雑音を含む33×17の距離画素から、縦に隣接する有効対の高度差が水平距離の20%を超える数を求め、視野内の物体数・最寄り中心までの平面距離を添える。飛び飛びの画素をつながない。物体の種類の学習・推論は扱わない。
- 時刻表は原土の受入記録があるレール・索道1本について、開通後の平均流入量 q kg/s が続く**仮定**で、台車1回の積載量を最大化し、同量なら最短を選ぶ。定時運行の時隔は ceil(100 / q) 秒を既存の60〜3600秒に制限。所要時間・複数台の待ち合わせ・将来の供給停止は最適化に含めず、実際の運行は依頼26に従う。
- 設計検証は選択中の月産回収車を依頼23・25の部品表で再計算。検出器と主制御の適合、材料の不足品目数、月産比率、定格電力と最短寿命を返す。検証だけで部材の製造・交換や安全性の実証は行わない。

#### 反射、現場判断、計画

1. **反射**　製造時の機体に搭載した依頼23・25の制御架、位置検出器、接点が位置合わせと結線済みの非常停止を引き受ける。制御器の予熱、消耗、断線で当該機の駆動が止まる。地球製の機体では元の制御器を使う。保温には「生産」→「検出・継電器」で月産鉄接点1組（0.11 kg）を既設の温度制御と直列に結線できる。既存のドックアームで0.5 kW・30 kJ。初期は開で、プレイヤーの投入操作が必要。コイル通電、保持、固着と交換は依頼25と同じ。チップや通信を失っても、最後に保持した接点とヒーター給電の範囲で動く。
2. **現場判断**　プレイヤーが選んだ結合機または回収車が基地の備蓄から25 gの計算チップを取り、制御コアの空きソケットに装着する。依頼27の交換と同じ取出し1行程、取付5行程。倉庫の在庫は事前に運び戻す。交換済みの旧品は廃材。判断用と計画保持用が各1枚。必要な各チップは20 W、扉の放熱板へ同量を捨てる。消耗率は電子寿命が有効な通電時間 h / 20000 + 保管時からの線量 Gy / 10。前者は既設基板の時間、後者は備蓄品の線量限界を流用した**仮定**。1で停止し、交換は自動化しない。故障したコア、電力・放熱不足でも判断が止まり、対象車の自動手順・増車の組立ライン・結合機の設置が中断する。月面の無線が途切れた場合は対象車だけが中断する。保守・直接操縦と保温は別の回路である。
3. **計画**　受信した経路で1往復する指示を出すと分業を開始する。判断用だけなら地球が次の手順を知らせる。通信断では待機し、接続してから少なくとも片道の遅れが経過しないと再開しない。短い手順信号は既存の管制枠に含め、追加費用・追加帯域は省略する**仮定**。2枚で計画保持を選んだときは断の間も現場が手順を続ける。他の地点の採掘を新規には指示しない。運搬後も分業設定は残り、「既設制御に戻す」で手順の委託を解除できる。導入以前の組み込み制御や既存の計算ラックを取り外したことにはならない。

公開課題は、直近365地球日で不可逆に払い出した、または保管中に失った地球製電子部品のうち、計算チップ25 gと機器用半導体制御器50 gの合計。窓の左端は除く。最初の消費から計時し、旧セーブには過去の使用時刻を推定で補わない。製造への投入・保守完了で1回だけ数え、単なる運搬や作業取消、質量の内訳がない完成品の内蔵分は除く。輸入分は元の貨物として月産比率の分母に残り、現場への取付では二重加算しない。ゲームに正解は置かない。

#### 第4契約の独立実走

`node tests/compute30.mjs`。第3契約の前提を満たした状態として、検査では入金ゼロの前提記録だけを設定した。**初便から4契約を連続達成した成績ではない**。特大型に初期セル、レール、回収車、結合機、電池、電解炉、ふるい各1と計算チップ3枚。製造済みの月産鉄接点1個を置いた試験で、実際の結線、投入、結合機Aによる2枚の装着、画像理解・設計検証・経路の依頼（計0.365004 Cr）、出発と運搬はゲームの命令と時計で実行した。信頼係数1、経済調整なし。

種24812で着陸後3595秒に出発を指示。3600〜7200秒に発生するフレアの前から月産制御器または月産接点での保温と現場2枚が働き、実際の通信断中に受信済みの運搬で移動または積載が進み、復旧まで各層の必要条件を保つことを確認。契約検収時刻は3条件とも7200秒と1 tick。入門は原土200 kgを搬入済み、標準・現実は180 kgを積載中。1枚で同じフレアに入ると運搬は止まり、復旧後に再開した。

|現実度|検収直前 Cr|入金 Cr|検収直後 Cr|基地累積 kWh|使用チップ g|
|---|---:|---:|---:|---:|---:|
|入門|743.491246|420|1163.491246|3.778479|50|
|標準|573.099282|350|923.099282|2.459337|50|
|現実|563.099282|437.5|1000.599282|2.239788|50|

同じ検査で通信途中とフレアをまたぐ単一 tick、まとめ実行、保存・再開の状態を照合する。[標準の運営画面](logs/deep30/division.png)は同じ設備の復旧後。画像用の記録には前提契約を追加していない。

#### 横穴での1年を終えてから分業に移る例

1. 「横穴の地下居住区に4人が1年」の入金を確認。年次試験の装備なら地下の1枚を予備に残し、「運営」→「チップ・精密部品の備蓄」→「補給便」で計算チップ2枚と、不足するふるい・電解炉・小型切削加工機・押出機・ガラス炉を手配する。
2. 月産の棒60 g・アルミ20 g・繊維10 g・焼結材20 gを用意。「計算の分業」→「月産接点を製造・結線」で「保持型継電器・月産鉄接点」を作り、「保温に接続・月産接点」を施工。「計算の分業」に戻り「保温・投入」を押し、保温の消費電力を確認する。
3. 取付担当に結合機Aを選び、「判断用」の装着が終わってから「保持用」を装着。空荷で待機中の回収車01を選び、地球に「経路計画」を依頼する。受信まで車を動かさない。
4. フレアに合わせる場合は住民の退避を済ませ、指示の遅れを見込んで回線断の直前に「2 枚・通信断でも続行」で出発。回線断中に走行か積載が進み、保温・現場判断・月面通信を保って復旧すると検収される。[1枚での停止例](logs/deep30/division-outage.png)も参照。

### 依頼30　圧力殻と地下区画の近景・内部見学

外装の色、造形、取り付け方、点検視点には次の**描画上の仮定**を置く。耐圧、断面積、遮蔽、電力の計算には模型の三角形を使わない。

* 膨張室は畳んだ布の折り返しを6層とし、輸送帯2本で固定。展開後は周方向約27 cm間隔の帯、帯間の膨らみとひだ、頂部の16分割の布と拘束帯を描く。窓と出入口の開口を内張り・外皮の両方に確保する。展開率と高さの対応は依頼27を継続。
* 剛体殻は敷板から上へ組み立て、鉄板ではビードと溶接熱の変色を分けた。電子銃は持ち出し中に基地の電子ビーム機から外れる。溶接工程の進みを、室は頂部の回転治具、通路は周方向の台車、立坑は側壁の案内に沿う移動で示す。個々の全溶接線をなぞる工具経路や治具の着脱動作は省略する。真空中のビーム軌跡は描かず、通電中の溶融部だけ依頼21と同じ2,150 K、透過係数0.38、3 kWで定格の表示輝度とした。加圧試験は橙の札、合格は青緑の札。圧力計は0～160 kPaの範囲で10 kPa刻みの概略指示。正確な値は居住区の計器で読む。
* 現場の開削中は2 m角の溝の底を掘削済み質量に合わせて下げる。平らな床と垂直な側壁で近似し、地表と太陽影の描画から同じ位置を切り抜く。搬出中も掘った深さを保持する。埋め戻しでは頂部から地表まで、工程に合わせて充填面を上げる。横穴の室の直上は開削しない。掘削ヘッドと巻上機は開削工程の代表位置。配管、放熱板、倉庫の物資ハッチは区画の上に付き、備蓄品は渡された数に従い最大6段の箱で示す。支保・立坑や放熱面は表示用に簡略化した。
* 地下エアロックの内部見学では外扉側に進むと中央の梯子を登り、逆方向で下りる。地上口からも開始できる。上側の歩廊は地表から約7 cm、段の間隔は約26 cm。カメラは依頼27の速度・視点高で移動し、閉じた扉の通り抜けや、立坑途中からの横移動はできない。見学用カメラによる昇降は住民移送や船外活動とは別で、見学は世界を進める指令を出さない。地球からは受信済みの区画とハッチ状態のみを使う。実ヘッドセットでの検証は未実施。

`node tests/view30.mjs` は折畳みと展開時の高さ、殻の形状差、4方向の上り下り、扉を閉じたときの光線・歩行の遮断、掘削と搬出、備蓄箱、見学前後の世界の不変性を検査する。画像は `node tests/view30-scenes.mjs` と `node build.mjs --qa` の後に `python tests/view30-shots.py` で再現する。撮影用の部品・気体を用意し、地上金属殻と埋め戻し倉庫はドックから実際に運搬・施工した。布の室と横穴は据付状態から始め、展開・ハッチの操作を実行した。初便からの資金・時間の比較には使わない。

[畳んだ布](logs/deep30/cloth-packed.png)・[展開後](logs/deep30/cloth-open.png)・[溶接](logs/deep30/iron-weld.png)・[加圧試験](logs/deep30/iron-proof.png)・[圧力計](logs/deep30/iron-dial.png)・[溝の掘削](logs/deep30/cut-dig.png)・[開削部の溶接](logs/deep30/cut-weld.png)・[埋め戻し中](logs/deep30/cut-fill.png)・[横穴の地上口](logs/deep30/adit-portal.png)・[立坑を下りる](logs/deep30/adit-shaft.png)・[横穴の内部](logs/deep30/adit-inside.png)

描画計測は Edge 159.0.4402.55、GeForce RTX 5060 Ti、1280×720、高画質、等速の60描画。静止時のGPU時間は別の上限なし計測。表示上限60 fpsでの値であり、実機VRでの性能は推定しない。[概要](logs/deep30/view30-high.md)と[測定データ](logs/deep30/view30-high.json)は PowerShell で `$env:HW_WORLDS='logs/deep30'`、`$env:HW_CASES='view30-perf.json'` を設定し `python tests/hardware-performance.py view30 high` で記録した。

|場面|フレーム中央値 ms|95パーセンタイル ms|描画呼出|三角形|GPU 中央値 ms|
|---|---:|---:|---:|---:|---:|
|展開後の膨張室|16.70|16.80|245|2,637,671|2.712|
|加圧中の鉄製殻|16.70|16.80|277|3,044,927|2.564|
|横穴の地上口|16.70|16.80|173|2,589,311|1.859|
|横穴の内部見学|16.70|16.80|8|57,340|0.148|

## 依頼 31　通しの確認と手直し

[初便からの全契約表](docs/through31.md) に経過日、入金後の残高、月産比率を並べた。[実走と画面の画像](docs/scenes31.md) は日付から実走の節目をたどれる。表の「—」はその旅程で未達。試験用に建てた設備や別の旅程の入金を加算しない。

客機用の用地を残す配置で、入門・標準・現実とも1回の旅程で53件すべての入金を確認した。最初の26件の後、着陸場の舗装、給電、分光観測、車輪と制御器の実証を先に済ませ、格納庫と居住区を建てた。各旅程で依頼30の4件を順に達成してから700 mへ延伸。焼結材5 kgを260 gで打ち出し、実速1,680.120 m/sで捕集した。制動時の基礎反力は水平方向に約98 kNで、継手の限界超過と支持喪失を予測した。

#### 全53件を達成した別配置での到達日

|項目|入門|標準|現実|
|---|---:|---:|---:|
|金属殻の加圧試験|211.17|212.72|241.71|
|埋め戻した地下倉庫への搬入|217.80|222.51|249.38|
|横穴で4人が1年|634.07|641.08|669.07|
|3層の分業|649.08|649.08|691.81|
|53件目の周回速度|861.02|862.79|905.85|
|捕集完了|861.04|862.81|905.87|
|捕集後の残高 Cr|7,986.04|4,783.06|5,852.88|
|捕集後の月産比率|89.77%|89.73%|89.59%|

捕集時点では3現実度とも住民は全員帰還済み。居住中の事故報告は0件。停止中の水管29の基礎損傷は全列に残り、標準と現実は発電セル16〜18と発電塔の追尾装置も故障していた。現実では切離中の連系線30に短絡も残った。契約受領後に基地が全設備稼働へ戻ることはない。

契約にある10 kmは弾道で荷物を届けた距離。周回速度の契約は速度で判定され、5 kmの設備を建てることは条件に含まれない。依頼29の5 kmを初便から建てる目標は未達のまま。今回の線形では敷設だけで定格126.26年。全53件の達成・捕集後に残り4.3 kmを建てるなら、さらに定格45,886.24日を要する。初便からの下限は入門128.07年、標準128.08年、現実128.20年。補給・整備・停電による延長は含まず、強度不足も残る。

#### 本走での到達日

格納庫を先に置く本走では各現実度とも46件を達成した。来客への給電、分光観測、車輪と制御器の実証を加えた経路は上の別配置を参照。

|項目|入門|標準|現実|
|---|---:|---:|---:|
|100 mの保持試射|162.54|164.53|172.40|
|10 km先の制動網への搬入|165.62|167.61|175.48|
|金属殻の加圧試験|182.95|184.26|199.57|
|埋め戻した地下倉庫への搬入|189.59|193.23|207.23|
|横穴で4人が1年|606.08|613.08|627.07|
|3層の分業|649.08|649.08|641.39|
|分業の入金後の残高 Cr|7,752.33|4,976.66|5,881.68|
|分業の入金時の月産比率|81.00%|80.90%|80.89%|
|700 mで周回速度|861.08|864.20|857.43|
|捕集完了|861.10|864.22|857.45|
|捕集後の残高 Cr|7,610.73|4,512.95|5,642.96|
|捕集後の月産比率|89.77%|89.72%|89.72%|

依頼30の4件は各列の同じ保存に連続して記録された。横穴での1年と地上を含む4人常駐の1年は同時に成立した。分業には通信断が必要で、作業の完了時点から次のフレアまでの待ち時間が現実度で異なる。表の経過日は最短記録を意味しない。弾道輸送の時点から別に延伸を優先すると、700 mからの周回速度契約は入門377.53日、標準381.38日、現実389.91日だった。

### 実走方法

標準初便・初期種554、経済設定を変更せず開始。初便の見積りを精算した月面の開始時刻を0とする。離陸演出の待ち時間は含めない。従来の金属・ガラス実走と同様に、地上の操作は月面での受信時点を指定する。通信待ちや交信可能な時刻に合わせた全指令の送信、画面を見て判断する人間の反応時間までは再現しない。電力、加熱、通信設備、契約判定、飛行、運搬、乗員の移動と交代は実際に計算する。実走用の手順は検査側のプレイヤーで、ゲーム内で自動実行されない。

* `node tests/through31.mjs intro`、`standard`、`realistic` の3通り。出力先は `logs/pass31/<現実度>/`。保存はその走行の世界と入金記録の組。中断後に同じ走行の節目名を第2引数に付けると、そこから続けられる。経路・指令を決める途中で手詰まりになった場合は直前の自分の保存から試行をやり直した。資金・在庫・時刻・損傷値を書き換えたり、設営済みの検査データを差し込んだりしていない。
* `PASS31_DIR` で別の出力先を指定できる。別配置は `PASS31_DIR=logs/pass31/all` と `PASS31_ALL=1`。標準・現実の別配置は各実走の `mined` から分岐し、`PASS31_STOP=coldDrive` で磁気コア車の最初の走行まで記録した後、停止指定を外して続けた。入門の別配置は標準初便から再走。無人搬入までの26契約の入金、時刻、月産比率と原料・電力量の記録は各現実度で本走と一致した。
* `tests/settle31.mjs` が地下と分業、`tests/other31.mjs` が客機、分光、車輪と制御器の実証、`tests/short31.mjs` が周回速度に向けた延伸を担当する。本走の分業後に延伸する場合は3現実度とも `PASS31_ORBIT=1`。別配置は `PASS31_ALL=1` で延伸を含む。
* 現実は横穴の部品が届いた `aditParts` 以降、両配置とも `PASS31_NEAR=1` で入口を近くに置いた。本走は遠い入口での試行も記録するため、同じ `aditParts.json` と `aditParts-rows.json` を `logs/pass31/near/realistic/` に複製し、`PASS31_DIR=logs/pass31/near` で再開。別配置は `logs/pass31/all/realistic/` のまま。環境変数は試験の経路・記録先・停止位置のみを選ぶ。
* `node tests/replay31.mjs intro/logistics intro/arrival intro/ballistic intro/under intro/caught all/intro/caught standard/ready standard/under realistic/logistics realistic/proof` で各保存から3,600刻みの逐次実行と一括実行を比較。さらに同じ1日を一括で進めた場合と、5回の保存・復元を挟んだ場合の世界を全項目で照合した。いずれも一致。3現実度の早期延伸後、標準の分業後、現実で搬出中の遠近2配置についても同じ比較を行い一致した。実走の経路を決めた後の角の通過修正などで、同じ目的地までの操舵時間は変わり得る。表は各契約を受領した時の実測である。

本走・別配置・早期延伸の各3件（計9件）は、`node tests/replay31.mjs` に各経路の `caught` を指定して追加検査した。700 m完成直後から捕集船を再び手配し、到着後に射出。周回速度の契約が成立した時点と捕集後の両方で、元の保存の全項目と一致した。捕集後の1日も逐次実行・一括早送り・保存再開を上記の方法で比較した。

#### 配布版の検査

|検査|結果|
|---|---|
|`npm test`（PowerShellで `npm.cmd test`）|物理・運用・保存移行を含む検査に合格。末尾の通し番号は164|
|`node build.mjs` と `node build.mjs --qa`|両方成功。ワーカー用地形の復元結果を照合|
|`PW_CHANNEL=msedge python tests/browser.py`|通常版で発注からケーブル敷設まで操作、狭幅も合格|
|`python tests/save31.py` と `python tests/quota31.py`|版19〜28の各1件と容量を超えた現実の後半4件をEdgeで確認|

### 所持金と詰まりの切り分け

|現実度|初便後 Cr|初号車後 Cr|最初の金属設備便 Cr|発注直後 Cr|タイロッド後 Cr|
|---|---:|---:|---:|---:|---:|
|入門|238.01|484.01|225.38|258.63|576.63|
|標準|55.46|260.46|244.29|16.18|281.18|
|現実|45.46|250.46|244.29|6.18|271.18|

|箇所|分類と観測|手順・変更点|
|---|---|---|
|最初の金属設備|資金と積載。現実では先に中継へ15 Cr支払うと表の便が買えない|初号車を完成し、中型便に電解炉・押出機・切削加工機の490 kgを同梱。中継の契約は必要な時期まで保留できる。手引きにも同梱例を表示|
|ガラスと発電|電力・時間。最初の1 Wから1 kWまで6日以上。材料だけそろえても夜間は発電できない|高電圧電解のスラグから透明板を作り、蒸着・設置後に追尾と日射を確認。鏡による採氷地点の照明は3現実度で20.80〜20.85日。原子炉は標準・現実で搬出して起動|
|機械の自給|資材。モーター・歯車の繰返しで鉄、残渣と陽極が不足する|掘削を再開し、炉材・電極・軸受・制御器部品を同梱。月産機械の実証と全基地の月産比率を区別|
|物流と建築|手順。ドック脇の待機車と掘削跡で荷下ろし・充電に戻れない。3現実度で追加採掘中に水管の支持部が損傷|待機車を退避し、迂回点を指定。水管は通水前の敷設契約を達成済みで、その後の居住用水は有人便などで運搬。採掘近傍の基礎について手引きに追記|
|現実の居住準備|飛行失敗・通信。中型便喪失で約312 Crの再購入、準備後も交信が成立しない時間帯あり|同じ会計から再発注。中継契約に15 Crを支出し、最初の有人便は101.07日目に到着|
|客機用地|配置。格納庫を客機の定位置に近づけると客機用パッドが施工不能|本走の宇宙港は別の貨物用地を舗装。別配置では客機用地を先に確保し格納庫を移設。客機への給電と塔の連系の条件を区別して表示|
|現実の別配置での最初の滞在|手順。30日間フレア予報が来ず、退避実証を待ち続けると食料が尽きた|本人の滞在中の保存から30日で帰還させ、新たに2人を招いた。次の便で実際の予報に合わせて退避。追加の有人便も同じ収支から支払った|
|別配置の追加採掘|部品。車輪・制御器などの実証でふるいの網が本走より摩耗。標準の遮蔽施工中に約79%|氷を採る前に、舗装パッドへの便で届けた予備品から4 kgを使って網を交換|
|射出設備の建設|操作の不足。敷設機130 kgと月産結合機78 kgは回収車の200 kgを超え、予備の結合機を指定できなかった|結合機の指定を建設と見積りに反映。初便の60 kgの機体を選ぶと190 kg。積載限度、敷設機の質量、動作電力は不変|
|地下の荷下ろし|不具合。北側の待機車を移動しても再試行が東側の通行不能地点（−7, −6）を使い続けた|プレイヤーの再試行時に同じ区画の進入側を再確認。入門別配置の記録で166.7 kgを維持して（−9, −4）から搬入し、帰路の積載は結合機の78 kg。実走の続きでは着工前に待機車を退避|
|掘削中の閉塞|不具合。荷下ろし後に切羽の4方向を他車が占有していると、再試行だけでドックにいる車に土を積めた|荷扱いの前にドックと切羽への到着をそれぞれ検査。通れるようになるまで土は動かず、プレイヤーが待機車を移動して再試行すると現場まで戻って積む。保存・再開後も照合|
|現実の切羽|電力。索道へ土を渡す間も回収車01の制御器、保温、作業灯が車載電池を使う。最初の試行では倉庫の組立時に1.2 kWhを使い切り帰還不能|自分の耐圧試験後の保存から、埋め戻し式は回収車の138往復に変更。横穴はドック近くに配置し60 kgの結合機を使い、5区画で630往復。帰投ごとにドックで充電|
|分業用ヒーター|資材。入門の別配置では非常停止の実証で使った鉄接点の継電器が残っていない|棒材0.06 kg、アルミ0.02 kg、繊維0.01 kg、焼結材0.02 kgで新たに1台を製造し、保温回路に取り付け|
|5 kmの延伸|資材・時間・強度。下記の線形で焼結材約1.57万t、定格連続でも約126年。追加の契約金だけでは解消しない|実走距離、700 mからの周回速度、5 kmの工期と資金試算を別々に記録。強度不足の予測は解消していない|

|対象|変更前|変更後|理由|
|---|---|---|---|
|全53契約の金額、初便・補給価格、サービス単価|各現実度の既定表|同額|現実でも順序と積み合わせで最初の金属設備便を手配でき、初便以降に回収の機会がある。長期の制約は主に運搬・建設・運用時間|
|既存の物理定数|依頼30の値|同じ値|今回追加した予測と損失の仮定は各節に記す。難度調整に物理値を使っていない|

### 道筋と画面

「目標」と「手引き」の「次にできること」は開閉できる。未達の契約、設備の搭載・飛行・荷下ろし、通行待ち、給電不足、乗員の状態から最大3件。地下工事では01の待機中の消費と往復時の充電条件も表示する。全件達成後は残りの契約を探す案内を終了する。候補の選択は確認画面を開く操作で、発注や退避を決定しない。運営は管制、地表と物流、人と安全、備蓄、契約、生産の順に整理。建設一覧・公開課題と用語をそろえた。390×844ではスクロール中も閉じる操作を残す。目標・手引き・運営・建設一覧・公開課題の5画面で、1280×720、1920×1080、390×844の横幅と表示領域を検査し、15通りとも横方向の超過0 px。全文章・全フォント倍率を網羅した試験ではない。

### 単一HTMLの容量

|ファイル|変更前 B|変更後 B|減少 B|
|---|---:|---:|---:|
|通常版|13,745,185|12,448,688|1,296,497|
|QA版|13,746,287|12,449,790|1,296,497|

|通常版の内訳|バイト|割合|
|---|---:|---:|
|表面写真・粗さ画像|3,839,302|30.84%|
|写真の奥行き|1,793,168|14.40%|
|可視性データ|2,232,736|17.94%|
|恒星|97,024|0.78%|
|極域地形・地平線|1,203,408|9.67%|
|レゴリス・起伏画像|729,744|5.86%|
|物理・予測ワーカーの文字列|502,098|4.03%|
|スタイル|91,914|0.74%|
|ライセンス|2,426|0.02%|
|そのほかのコード・HTML・埋め込み構文|1,956,868|15.72%|

`node build.mjs` の末尾に実バイト数を出力する。地形は本体とワーカーで同じデータを使っていたので1組だけ収録し、起動時にワーカー側へ戻す。ビルド時に復元後のソースと元のワーカー全文の一致を確認する。文字列をUTF-8で格納。写真の再圧縮、縮小、地形の間引き、描画品質の変更は行わない。通常版は9.43%小さくなった。

### 依頼31　配管と開閉器の手直し

依頼26で省いた高低差、管内の氷の昇華、焼損した送端の開閉器交換を次のように扱う。送電網は従来の放射状のまま。環状接続は今回も見送った。価格、消費電力の定格、既存の物理定数は変えていない。

|項目|依頼26|依頼31|理由|
|---|---|---|---|
|管圧|全長で設定圧|送り出す側を基準に各点の高さで増減|往復で変わる最高点の水頭と低所での耐圧を調べるため|
|凍った水|管内に全量残留|真空に通じる継手から昇華し、潜熱を管から引く|停止時にも質量と熱の収支を追うため|
|焼損した開閉器|復旧不能|月産鉄接点の継電器1台を加工済み部品として交換可能|専用線と連系線に共通の送端を現地で直せるようにするため|

**水頭とポンプ。** 静水圧と位置エネルギーの教科書式を使い、密度は送出側の密度で一定と**仮定**する。設定圧 p₀ は送出弁での絶対圧。高さ z の管圧は p(z) = p₀ − ρ × 1.624 × (z − z₀) Pa。竣工時の約1 m刻みの地形断面を使い、送出側 z₀ は流向に従う。表示する圧力損失は p₀ − p(受入端)。負なら圧力が増す。最高点・最低点を含む全長の最小圧と最大圧を往復それぞれで表示する。たとえば水を10 m上げると16.24 kPa低下する。

最高点で水が三重点圧以下、気体が絶対圧ゼロ以下なら連続流が成立せず送出できないと**仮定**。指令を続けると空転の電力と摩耗が掛かる。圧力が足りるときは従来の容積式ポンプの流量で、最大圧が許容圧を超えると最初の加圧分を失って破裂する。各測点の沸点にはその点の圧力を使う。移送分は従来の一括受渡しに合わせて液の後端に集中させ、各移動の ΔU = m × 1.624 × Δz J を位置エネルギー積算 `lift` に加え、ポンプ排熱から引く。下降時は逆に排熱が増す。摩擦損失、気体の圧縮性、低圧域での二相流、真空中の噴霧の行方は解かない。

**凍結後の昇華。** 水の三重点圧611 Pa（610〜612）、昇華潜熱 L = 2.834 MJ/kg（2.8〜2.9）は水蒸気表の記憶を基にした**仮定**で原典未照合。既存の凝固点273.15 Kと気体定数 R = 461.5 J/(kg K) を使う。滞留水に最も近い測点の温度 T が凝固点を下回ると、氷の飽和蒸気圧を pᵢ = 611 exp[(L/R)(1/273.15 − 1/T)] Pa で近似する。真空への分子流を Hertz–Knudsen の式で A pᵢ / √(2πRT) kg/s とする。露出は代表継手1か所分、流出係数を含む有効開口 A は既存の継手漏れ率を借用して内断面の0.05%（0.001〜0.5%）と**仮定**。漏れ率から実測開口を求めた値ではない。

区間開始時の温度で計算し、失う量は管内の水と継手の測点で利用できる顕熱を上限とする。たとえば250 Kで毎秒約3.51 µg。管壁の熱交換と電熱線による加熱を計上してから、昇華した質量 × L だけ局所の熱を減らす。環境からの正味の熱 `exchange` と電熱線の和が、管の蓄熱変化、沸騰、昇華の熱の和に等しい。昇華量 `sublimed` は継手の送液漏れ `leaked` や蒸発 `vented` と別に積算する。空管、酸素、水素、遠い測点だけが冷たい場合に水は減らない。停止中とポンプ故障後にも管内に残った氷は昇華する。地中や弁室への再凝結は追わない。

**交換手順。** 連系線の「切離」を選び「開閉器を交換」を指示する。交換用鉄接点は依頼25の月産継電器1台分、0.11 kg。地球製の元の接点は発電装置の一式に含まれ、同質量で置き換えられると**仮定**する。短絡保護用の継電器とは別。空いている工事担当の回収車と結合機1台を敷設と同じ枠で予約する。ドックで積み、送端へ走り、2.05 m以内で脱着し、ドックに戻る。腕の作業は既存の荷役460 W、積込と荷下ろしが各4動作で、取り外し4、取り付け4の計8動作（4〜16）を**仮定**。作業中の切替はできない。途中撤収では実際に帰還して荷下ろししてから在庫へ戻す。焼損品は現地の廃材に残す。初回交換で月産の稼働部材に0.11 kgを計上し、再交換でも二重計上しない。完了しても切離のままで、線の断線・短絡、保護継電器の固着は残る（依頼58で別の作業として修理できる）。接続先はプレイヤーが選ぶ。

検査は `tests/lines31-physics.mjs`、`tests/lines31.mjs`。高低差のある管での従来の沸点と熱収支の検算にも送出端からの実際の高低差を入れた。正逆の配線での運搬、交換中の保存、撤収、専用線への手動切替、短絡を残したまま再投入して再び焼損する場合も確認した。

### 依頼31　保存版29への移行

版29では配管の最小・最大圧と位置エネルギー、昇華量、開閉器交換中の作業と交換履歴を保持する。旧版からは保存時計・実在庫を起点に積分区間を切り直す。未導入の在庫は0、住民と施設は空、料金表は旧値を維持し欠けた項目だけ補う。地球側の受信済み報告と伝送待ちの報告にも同じ補完をする。元の保存欄を消さず、新しい欄を優先する。

`node tests/save31.mjs` で保存欄の優先順位、リセット、壊れた記録の拒否を検査し、手元の次の10記録を読み出した。版22〜28は各1件で、移行直後の日時・残高・在庫・地盤・車両・発注を照合。1,811 tick一括と、31 tickで版29に保存して再読込後1,780 tick進めた結果が、保存可能な世界のJSON全体で一致した。過去の全工事中・全故障中を網羅する試験ではない。

|保存版|確認した実在の記録（logs 下の JSON）|結果|
|---|---|---|
|19|metal21/beam|非対応を通知|
|20|glass22/coat|非対応を通知|
|21|machine23/double|非対応を通知|
|22|winter24/fuel-end|移行・再開一致|
|23|controls25/intro-align|移行・再開一致|
|24|lines26/grid|移行・再開一致|
|25|town27/empty|移行・再開一致|
|26|crew28/landing|移行・再開一致|
|27|port29/control|移行・再開一致|
|28|deep30/adit-town|移行・再開一致|

版19〜21の地形は版22導入の極域地形と高さが対応しない。脚・地盤・掘削位置を別の高さに移さず、初便の画面に保存版と移行できない旨を示す。版21での日本語・英語の警告と旧保存欄の保持を `tests/browser.py` の検査に加えた。

通常版HTMLをEdgeで開き、上記の10件を別々の一時プロファイルで確認した（`python tests/save31.py`）。版19〜21は390×844で日本語の警告が横幅に収まり、新しい保存を作らない。版22〜28は版29の保存を作成し、画面を再読み込みしても時計が戻らない。いずれも旧版の保存文字列はそのまま残った。

#### 現実の後半で保存先の容量を超えた場合

実走のファイルが読み戻せてもブラウザーの保存欄に書けないことがあった。現実の別配置・分業後は5,468,080文字、本走・700 m用の搬入後は5,951,090文字。どちらもEdge上で通常のJSONの書き込みが `QuotaExceededError` となった。後者は修正前の通常版でも「保存先にアクセスできません」となり、保存できなかった。

版29のブラウザー用保存欄は通常はそのままJSONを書き、容量超過の時だけ同じ欄に短縮して再試行する。先頭の `~` が目印。ASCII 2文字をUTF-16の1単位（256〜16,639）に入れる。1文字残ったASCIIはそのまま、非ASCIIの各単位には128を前置する。変換用バッファ8,192単位は一度に渡す引数の数を抑える実装上の選択。元のJSONに戻してから通常の読み込みを行う。地形・履歴や伝送待ちの報告は削らず、小数の丸めも行わない。検査のファイルと外部出力のJSONはそのまま。短縮後も容量不足なら保存失敗を表示し、ほかの保存を消して空きを作ることはしない。

`python tests/quota31.py` で実走の2件を通常版HTMLの初回の読出しにだけ渡し、以降は実際のEdgeの保存欄を使用した。設定画面からの保存、再読み込み、再保存で日付と残高を確認し、4回とも容量超過後の書き込みに成功。初回保存は順に約276万、300万文字。実時間で世界も進むのでファイルの時刻とは少しずれる。`node tests/quota31.mjs` は同一時刻の世界を短縮した場合と通常のJSONでの復元結果を全項目照合する。これらの確認に使う途中保存は初便からの達成日の計測には差し込まない。

さらに `python tests/quota31.py all/realistic/caught near/realistic/caught` で捕集後の現実2件を確認。元の保存は別配置6,233,893文字、本走5,463,237文字。Edge上でそれぞれ約314万、276万文字に収まり、再読み込みと再保存にも成功した。

### 建物角の通過

南東の氷田に向かう経路で、回収車が格納庫（7, −13）の角（5, −14.5）を手前で通過扱いにし、壁際（5.45, −14.54）で止まった。進路上の点を中心に、車体の衝突判定半径に通常の到達半径を足した範囲に建物が掛かるときは、建物の床上と同じく車輪半径まで近づいてから次の点に進む。通行を妨げる建物の大きさや走行速度は変えない。`tests/architecture.mjs` で通常の経路指示から、衝突範囲に入らず一度で角を通過することを確認した。

### 標準・現実で試した運搬、整備、電力

`tests/through31.mjs` は標準初便からの当該実走の保存だけを再開し、指示は月面受信の時点で処理した。通信待ちを含む地上操作の所要時間は測っていない。以下は標準、現実の順。数値は今回の経路の記録で、別の初期条件でも同じ結果になるという予測ではない。

- 回収車03を（−8, −5）に退避させ、補給便の回収路を空けた。送電線開通から索道による1 t搬入まで7.18時間、10.32時間。現実では充電に戻る回収車01が採掘跡の縁で止まり、集荷をいったん解除して（5, −8）を経由させた。24時間の計測は継続した。
- 回収車02が4.36 tを掘ったところで、01に焼結材2 kgを使う刃の製作・交換を指示した。次の6.84 tに2.01日、2.71日を要した。この採掘で未使用の水管の基礎が傷み、居住用水は補給便で運んだ。
- 現実では88.38日に居住区用の中型便を着陸で失い、312.29 Crを再度支払った。遮蔽後は地球が地平線下にあり、中継を15 Crで契約した。初の住民到着は94.07日、101.07日。
- 宇宙港の部品を（−14, −16）に降ろし、急坂を避けて（−11, −12.5）から回収。舗装した（−2, −15）への便に交換部品120 kgを同載した。運賃と全積荷で135.29 Cr。結合機に回収車01の車輪と軸受を交換させ、近傍7か所で氷202.42 kg、（2, −30）経由で遠方2か所へ5往復し合計280.14 kgを得た。改造終了からの採氷に1.73日、2.45日を要した。現実では各往復の前に1.2 kWhまで充電した。
- 居住準備達成時、炉の10 kWから送電損失を引いた受電は9.93 kW、（18, −54）の発電塔から約0.30 kW、他の太陽電池を含む総発電は11.96 kW、11.71 kW。水素再使用に向けた電解・冷却は6 kWで約2,323 kWhを使い、両方とも16.13日かかった。再使用は151.93日、159.71日。
- （−5, −27）で100 mを建設し、164.53日、172.40日に試射。10,010 m先への弾道輸送は167.61日と175.48日、残高2,382.35 Crと2,877.13 Cr、月産比率はいずれも84.66%。両方で `receiver.json` から発射後9,848刻みの一括実行と、前半を1刻みずつ進めて保存・再読込後に後半を一括実行した結果の全世界JSONが一致し、元の達成時刻と残高も一致した。

### 依頼31　高架の構造予測と射出の反力

依頼29の「構造解析していない」は当時の状態。建設時は次の100 mの自重、運用時は完成区間の自重・加速・制動を別々に調べ、最大負荷の区間と原因、安全率、橋脚最大応力、座屈負荷率、基礎の沈下・傾き、各区間が受ける反力を示す。現地の地形が見えない地球画面では現地照会を使う。**静的な予測のみ**で、限界超過による施工・射出の禁止、補強、自動停止、倒壊は追加していない。高架が建設できるという保証ではない。

次は実績のない**仮定**。材料量・工程・射出定数を変えず、依頼27の部材・地盤モデルで、100 mの一つの励磁区間ごとに調べる。

* 1区間の水平・鉛直荷重を剛な走路で10か所に等分すると仮定。積荷と台の合計質量を m、加速時 a = v²/(2L)、制動時 a = −v²/(2B) とする。L は加速長、B は制動長。保持試射以外は制動時に台だけになる。射出方向を正、鉛直下向きを正として基礎に渡る水平力は −ma cos β、追加鉛直力は m(1.624 + a sin β)。表示値は区間全体の N を kN に換算。加速・制動を同時に加算せず、各段にかかる場合を調べる。直線軸の仰角 β を共通とし、局所鉛直の回転、衝撃波、部材間の時間遅れ、走路桁の曲げ、低速での帰還は省略。
* 1か所につき地盤上の焼結基礎300 kg、上部は敷設機一式130 kgを除いた区間の機材の1/10。高架は区間内で最も高い橋脚 h m に対し、100 kg/m の柱の自重も載せる。水平力の腕は軸まで h+1 m。断面積 A = 100/2,200 m²、等価断面係数 0.03A、二次モーメント A²/12、座屈長2h と仮定。依頼27の焼結材の圧縮・曲げ・せん断、腕0.12 mのくさび継手、オイラー座屈、温度応力と強度ばらつきを共用する。据付時は区間完成時の母機周囲温度、旧版で記録がなければ予測時温度。製造ロットは起点からの区間番号とする。
* 接地部は依頼27と同じ半径0.18 mの圧縮ばね4本で、未踏圧の地盤を仮定。高架は描画の1.5 m角の基礎、地上区間は長さ10 m・幅1.5 mの敷板の隅から半径分だけ内側に置く。傾き3°、沈下60 mmを限度に、地盤の粘着力と内部摩擦角から滑り耐力 N tan φ + 4πr²c を試算する。N は基礎自重込みの鉛直力。鉛直力が上向きか圧縮だけで釣り合わないときは依頼27同様に負荷比2を支持喪失の印とする。施工時の土留め、杭の引抜きや切土の受働土圧は見込まない。

検査は `tests/driver31-physics.mjs` と `tests/driver31.mjs`。工期は `node tests/driver31-estimate.mjs` で再計算できる。初期設定の方位128°・仰角0°は3.9 kmで地形限界に達する。実走の起点 (−5, −27)・方位176°・仰角2.5°なら、100 mで保持試射と10,010 m先の制動網への弾道輸送を計画できる。さらに同じ線形を700 mまで延ばして5 kg・260 g、または5,000 mまで延ばして10 kg・30 gで1,680 m/sに達する運動学的な長さになる。両者とも捕集船がなければ月面に再落下する。

**5 kmの試算**は大型便50回で55,880 kgを搬入し、現地焼結15,724,651 kg、敷設機の往復と線損込み6,627,222 kWh、定格連続で46,085.68日（365日年で126.26年）以上。100 mなら9.26日、700 mでも199.45日。運搬の待ち、停電、修理と射出を除き、構造限界の超過も解決していない。

同じ実走の敷設機搬入後の地形・設備を使い、方位90〜270°を1°ごと、仰角−5〜6°を0.1°ごとに調べた（`node tests/compare31.mjs`）。最初の100 mの施工見積り、5 kmまでの地形、100 mから10,010 mの公称弾道、5 kmからの公称周回軌道を満たした組が163件。最短は方位176°・仰角2.4°の124.53年で、実走の仰角2.5°からの短縮は約1.73年。163件中最小の最大負荷比でも1を超えた。全起点の探索、施設や将来の補給便と全延伸部との干渉の検証、実射の成功を意味しない。比較用の見積りで、プレイヤーの配置選択やゲームの予測を上書きしない。

#### 初便から700 mで月周回速度に到達した分岐

入門の標準初便から10 km弾道輸送を終えた[同じ基地の保存](logs/pass31/intro/ballistic.json)を再開した。再実行は `node tests/short31.mjs`。索道を止め、各100 mにつき大型補給便で「コイル・案内軌道 10 m」10組、半導体パルス開閉器1台、フライホイール1台を運んだ。1便188.60 Cr。6便目は東 (23, −10) に降ろすと、回収車が (6.14, −6.76) 付近で空転した。600 m完工時に戻り、西 (−35, −25) に降ろすと搬入できた。残高や在庫の補填はない。

|実走の節目|初便からの日数|残高 Cr|月産比率|
|---|---:|---:|---:|
|100 m・弾道輸送|165.620|3,845.22|84.84%|
|200 m|178.137|3,656.62|88.20%|
|300 m|192.596|3,468.02|91.49%|
|400 m|217.262|3,279.42|91.19%|
|500 m|245.614|3,090.82|91.00%|
|600 m|304.822|2,902.22|91.44%|
|700 m|374.411|2,713.62|91.94%|
|周回速度契約|377.533|3,703.62|91.94%|
|軌道上で捕集完了|377.553|3,703.62|91.94%|

捕集船90 Crを手配し、焼結材5 kgを260 gで射出。実測1,680.120 m/sで1,080 Crを受領し、捕集できた。600–700 mの制動時に水平反力+97.97 kN、橋脚継手の限界超過と支持喪失を予測したうえで実行した。安全に繰り返せる設計との判定はしていない。[推移](logs/pass31/intro/short/caught-rows.json)・[捕集後の基地](logs/pass31/intro/short/orbital.png)・[高架側からの全景](logs/pass31/intro/short/viaduct.png)。

#### 標準・現実での延伸

両方とも標準初便から10 km弾道輸送を終えた各基地を再開した。`node tests/short31.mjs standard` または `node tests/short31.mjs realistic` で実走、末尾に `--estimate` を加えると最後に完成した区間までの記録から残工期を試算する。残り区間の資金には周回速度契約の報酬を使わない。

|現実度|完成区間の実測|初便からの日数|残高 Cr|月産比率|ここからの定格施工と便待ちを含む周回速度到達日の下限|
|---|---:|---:|---:|---:|---:|
|標準|100 m|167.611|2,382.35|84.66%|379.300日|
|標準|200 m|180.369|2,170.06|88.07%|379.567日|
|標準|300 m|195.075|1,957.78|91.40%|379.839日|
|標準|400 m|220.027|1,745.49|91.10%|380.152日|
|標準|500 m|248.715|1,533.21|90.92%|380.520日|
|標準|600 m|308.298|1,320.92|91.37%|380.927日|
|標準|700 m|378.259|1,108.64|91.88%|381.331日|
|現実|100 m|175.475|2,877.13|84.66%|387.164日|
|現実|200 m|188.308|2,664.85|88.07%|387.506日|
|現実|300 m|203.107|2,452.56|91.40%|387.871日|
|現実|400 m|228.160|2,240.28|91.10%|388.284日|
|現実|500 m|257.003|2,027.99|90.92%|388.808日|
|現実|600 m|316.822|1,815.70|91.37%|389.451日|
|現実|700 m|386.783|1,603.42|91.88%|389.856日|

100→700 mは地球から6,690 kg、現地焼結64,410.84 kg、定格の送電端で27,200.73 kWh。順に施工する手順では定格190.184日、大型機材便6回と捕集船の待ちが計21.505日。さらに機材の積み下ろし、回収車と結合機の移動、電力不足、充電、保守、便の損失、射出準備に時間がかかる。機材便6回と捕集船90 Crで計1,363.71 Cr。追加支出がなければ契約前にも標準1,018.64 Cr、現実1,513.42 Crが残る。[標準の試算](logs/pass31/standard/short/estimate.json)・[現実の試算](logs/pass31/realistic/short/estimate.json)。

標準では500 m用の補給便を東 (32, −23) に降ろしたとき、回収車が空車で (0.69, −5.57) 付近から進めず、再試行を含め5回停止した。223.104日で残高1,533.21 Cr。原因は着陸場所からの搬入経路で、補給便自体は到着していた。[400 m完工時の保存](logs/pass31/standard/short/built400.json)から西 (−35, −15) を選び直すと、同額の便で[500 mまで延伸](logs/pass31/standard/short/built500-rows.json)できた。

標準の600 m用機材は、12往復のうち11往復目の帰路で[停止](logs/pass31/standard/short/return600.json)。再試行で1回ごとの運搬には成功していたので、試験側で区間全体に設けていた再試行回数を往復ごとに数え直し、同じ基地を再開した。700 mは378.259日で完成した。5 kg・260 gで実速1,680.120 m/s、[381.381日に周回速度契約、381.401日に捕集](logs/pass31/standard/short/caught-rows.json)。残高1,918.64 Cr、月産91.88%。制動時に支持喪失と継手の限界超過を予測。700 m完成時から再開して周回速度と捕集を繰り返したところ、両時点の保存JSONがバイト単位で一致した。

現実でも500 m用の東の便は231.237日に (0.57, −5.45) 付近で空転し、400 mの保存から西へ切り替えた。次の600 m用の搬入では、260.530日に結合機込み159 kgを積んだ回収車が (0.04, −18.71) 付近で[停止](logs/pass31/realistic/short/haul600.json)。駆動部の摩耗は約75%だった。各往復の往路と帰路を分けて再発進を指示し、全便を搬入した。316.822日で[600 m完成](logs/pass31/realistic/short/built600-rows.json)。この時点で残り100 mには機材1,115 kg、焼結22,710.28 kg、供給9,524.81 kWhと定格66.485日が必要だった。

最後の機材を受け取った際、結合機01に回収車01の駆動部・シール・関節を[予備品3 kgで修理](logs/pass31/realistic/short/unloaded700.json)させた。現実は386.783日で700 mが完成。5 kg・260 gで実速1,680.120 m/s、[389.906日に周回速度契約、389.926日に捕集](logs/pass31/realistic/short/caught-rows.json)。残高2,638.42 Cr、月産91.88%。制動時に支持喪失と継手の限界超過を予測。3現実度で初便から700 mまで延伸し、いずれも700 m完成時から再実行した結果、契約と捕集の両方で保存JSONが1回目とバイト単位で一致した。

標準の本走も[分業達成時の基地](logs/pass31/standard/division.json)（649.090日、4,976.66 Cr）から延伸した。地下工事後の配置では最初の便を (−25, −27) に降ろすと回収車が (0.73, −10.58) 付近で停止した。分業時点から再開し、6便を (−22, −8) から西へ7 m間隔で降ろし、回収車に (−10, −2) の経由を指示した。運搬中の空転には再発進を指示し、結合機01が回収車01を7回修理した。予備品は105 kgから98 kgに減った。

標準本走は[861.082日に700 m完成](logs/pass31/standard/built700.json)。5 kg・260 gで実速1,680.120 m/s、[864.205日に周回速度契約、864.225日に捕集](logs/pass31/standard/caught-rows.json)。46件達成、4,512.95 Cr、月産89.72%。600 m地点での制動時に支持喪失と継手限界超過が予測された。700 m完成時から再開したところ、周回速度達成時と捕集時の両方で保存JSONがバイト単位で一致した。

標準の[別配置](logs/pass31/all/standard/caught-rows.json)では859.665日で700 m完成、862.787日に周回速度契約、862.807日に捕集し、全53件を達成。4,783.06 Cr、月産89.73%。700 mからの再実行で契約時、捕集時の両方の保存JSONが一致した。

現実の本走では[分業時点](logs/pass31/near/realistic/division.json)（641.386日、5,881.68 Cr）で回収車01が充電場所から離れており、回収車04が搬入路を塞いだ。駐車場所を入れ替え、西 (−22, −8) に補給便を降ろし、(−11, −12.5) 経由で搬入。[654.487日に200 m完成](logs/pass31/near/realistic/built200.json)。次の便を西に降ろすと回収車が空車で (−0.14, −6.33) 付近、別の経由地でも (−5.40, −9.64) 付近で空転した。200 m完成時から再開し、東 (25, −14) に降ろして (2, −10) 経由にすると搬入できた。400 m用の機材便でも空車が [672.782日に (−0.10, −6.37) 付近で停止](logs/pass31/near/realistic/stalled400.json)。往路だけ (1, −6) を経由させ、[672.819日に搬入完了](logs/pass31/near/realistic/unloaded400.json)。

現実の500 m着工時には、全12往復の最後に結合機と部材計85 kgを載せた回収車01が[698.707日に空転](logs/pass31/near/realistic/stalled500.json)し、15回再発進させても抜けられなかった。刃の摩耗は52%。機材を受け取った時点から、結合機01に駆動部・軸受に加えてシール・関節・刃も修理させ、計5 kgの予備品を使った。整備の目安を摩耗45%超としたのは、運搬中に抵抗が増え始める50%を超えないためのプレイヤーの判断。400 m完成時から機材の搬入と整備を再実行し、[整備後の保存](logs/pass31/near/realistic/unloaded500.json)がバイト単位で一致した。同じ搬送路で[723.988日に500 m完成](logs/pass31/near/realistic/built500.json)。

現実本走は783.937日に600 m完成。最後の機材を (53, −14) から搬入し、車輪の修理に予備品1 kgを追加で使った。[854.305日に700 m完成](logs/pass31/near/realistic/built700.json)。5 kg・260 gで実速1,680.120 m/s、[857.427日に周回速度契約、857.447日に捕集](logs/pass31/near/realistic/caught-rows.json)。分業から216.061日、46契約、5,642.96 Cr、月産89.72%。600 m地点で制動時に支持喪失と継手限界超過の予測あり。700 m完成時から再開し、周回速度達成時と捕集時の両方で保存JSONがバイト単位で一致した。

現実の別配置では[分業時点](logs/pass31/all/realistic/division.json)で駆動部が58%、刃が64%摩耗していた。ドックで回収車05と01を入れ替え、結合機01で回収車01の6か所を修理し、予備品6 kgを使用。西には分光観測の機材便があるため、最初の大型便を東 (25, −12)、以降は (32, −14) から東に7 mずつずらした。200、300、400、500、600 mの完成日は704.701、719.475、744.486、773.181、832.746日。最後の搬入後に軸受を修理して予備品を1 kg追加使用、残り99 kg。[902.727日に700 m完成](logs/pass31/all/realistic/built700.json)。実速1,680.120 m/sで[905.849日に53件目の周回速度契約、905.869日に捕集](logs/pass31/all/realistic/caught-rows.json)。残高5,852.88 Cr、月産89.59%。この配置でも600〜700 mで制動時に支持喪失と橋脚継手の限界超過を予測した。

#### 5 kmまでの資金の見通し

ここからは試算。100 mで当初の試射と弾道輸送を達成済みとし、残り49区間の機材・輸送費と捕集船90 Crを見込む。700 mで先に周回速度を達成した場合は残り43区間分。入門の実走では来客用パッドの舗装が用地干渉でできず、来客料金を見込まなかった。

各実走残高の保存で `crewQuote` により4人の予約可、定員4を確認した。各便で予備・再生装置付きの110日分を輸送し、1日8時間勤務で信頼1、疲労や移乗・避難による減収込みで無疲労時の80%を受け取ると**仮定**。1便の研究収入は既存の `researchFee` で4人 × 110日 × 8/24 × 5.4 × 各料金係数 × 0.8。乗員交代と飛行待ちを含む18週間（126日）ごとに1便と**仮定**する。船の寿命120日以内に帰す。比較用3行は延伸への繰入0 Crで、居住設備と初回乗員便の運転資金は別途確保済みとした。

|試算の起点|延伸費＋捕集船 Cr|手持ち差引後の不足 Cr|研究収入 / 乗員便費用 Cr|1便の差額 Cr|必要な便数|資金を貯める年数|
|---|---:|---:|---:|---:|---:|---:|
|入門100 m・実走残高|9,331.40|5,486.18|760.32 / 423.98|336.34|17|5.87|
|入門700 m・実走残高|8,109.80|4,406.18|760.32 / 423.98|336.34|14|4.83|
|入門700 m・地下常駐と分業後の実走残高|8,109.80|499.07|760.32 / 423.98|336.34|2|0.69|
|入門700 m・全53件後の実走残高|8,109.80|123.76|760.32 / 423.98|336.34|1|0.35|
|標準100 m・実走残高|10,492.00|8,109.65|633.60 / 453.67|179.93|46|15.88|
|標準700 m・実走残高|9,128.29|7,209.65|633.60 / 453.67|179.93|41|14.15|
|標準700 m・地下常駐と分業後の実走残高|9,128.29|4,615.34|633.60 / 453.67|179.93|26|8.98|
|標準700 m・全53件後の実走残高|9,128.29|4,345.23|633.60 / 453.67|179.93|25|8.63|
|現実100 m・実走残高|10,492.00|7,614.87|506.88 / 453.67|53.21|144|49.71|
|現実700 m・実走残高|9,128.29|6,489.87|506.88 / 453.67|53.21|122|42.12|
|現実700 m・地下常駐と分業後の実走残高|9,128.29|3,485.32|506.88 / 453.67|53.21|66|22.78|
|現実700 m・全53件後の実走残高|9,128.29|3,275.40|506.88 / 453.67|53.21|62|21.40|
|入門100 m・比較用|9,331.40|9,331.40|760.32 / 423.98|336.34|28|9.67|
|標準100 m・比較用|10,492.00|10,492.00|633.60 / 453.67|179.93|59|20.37|
|現実100 m・比較用|10,492.00|10,492.00|506.88 / 453.67|53.21|198|68.35|

[全53件を達成した別配置](logs/pass31/all/intro/caught.json)は861.037日、月産89.77%、手持ち7,986.04 Crだった。5 kmまでの差額123.76 Crはこの仮定なら研究1便で賄える。手元資金から先に乗員便代を払えば、地球からの機材便43回分を残せる見込み。700 mから先の定格敷設にはなお125.72年を要し、制動時の強度超過にも対処が必要。

入門の本走では地下の1年と分業の達成後に延伸した。861.08日目に周回速度、861.10日目に捕集成功、残高7,610.73 Crで、最初の分岐より約3,907 Cr多い。[本走の記録](logs/pass31/intro/caught-rows.json)。このとき乗員は帰還済みで全区画を止めている。再入居には加熱と再与圧などの復旧が必要。700 m以降だけで施工に最低125.72年、初便からの実走日数を含めて最短でも約128.07年になる。

研究期間中は居住区の電力・熱・通信と乗員交代をプレイヤーが維持する。事故、保守部品、原子炉の更新、追加の緊急便、建設中の電力競合と全50便分の着陸用地は未算入。現実では1便あたり53.21 Cr余分に費用が出るとほぼ収支が釣り合い、延伸資金が貯まらない。資金調達年数と敷設機の稼働年数は別々の見積もりで、初便から5 kmを完成させた実績はない。

表示検査は依頼29の撮影専用の完成5 km線（方位45°・仰角0°）で行った。[1280×720](logs/port29/structure31-laptop.png)、[1920×1080](logs/port29/structure31.png)、[390×844](logs/port29/structure31-phone.png)。加速時は積荷と台で20 kg、制動時は空台10 kgなので水平反力は −5.88 kN と +98.07 kN。制動区間で支持喪失と橋脚継手の限界超過が予測される。

### 居住区の標示と個人線量

居室・通路・エアロックの内外で共用していた円板と横棒を、角形の台に白と黄の目盛り5本と斜めの黄土色の取っ手を付けた意匠に変更した。これは固定の印で、圧力の実測値は計器で読む。扉が開くと印も扉とともに開口部から消える。取っ手の先は隣室との接続面から1 mm内側に収めた。寸法と色は美術上の仮定で、開閉時間、気体の流れ、通路幅、給電は変わらない。打ち上げ機の機番と三角形の図柄、着陸機、客機、炉、塔の機器名・番号、機体の塗装、居住区と建築の描画、運営画面のアイコン、地図の記号もソース上で点検した。他に同じ輪と横棒の印や明らかな実在の標章は見つからなかった。外部の登録商標との照合は行っていない。

旧「職業上の目安」の出どころは依頼28の `src/safety-physics.mjs` の `limits.annual` と、`src/safety.mjs` にある個人線量計の帰還判定。依頼30が区画の予測値の比較に流用した。プロジェクト内に250 mSvを実在の職業上の限度とする一次資料はない。外部への送信をせず、既存のゲーム内の設定と期間を確認した。以下はすべて**記憶に基づくゲーム内の仮定**。実際の職業被ばく、宇宙飛行、緊急時の安全基準としては使えない。括弧内の幅は不確かさを示すため中心値の半分から2倍までと仮定した比較範囲で、実測範囲や確率分布を意味しない。判定は中心値で行う。

|用途|変更前|変更後|理由|
|---|---|---|---|
|年間の帰還判定|250 mSv|250 mSv（125〜500）|世界時0から365日ごとの個人積算。地下の計器にも期間を明記|
|生涯の帰還判定|600 mSv|600 mSv（300〜1,200）|同じ個人の累積。年が替わってもリセットしない|
|フレアの調査判定|20 mSv|20 mSv|1回の粒子事象中の積算。帰還判定とは別の処理|

区画の年間予測はその区画に居続けた1人分で、住民個人の年内・生涯積算と区別した。地球到着前などゲーム外の被ばく歴は持たず、交代要員も別人として扱う。帰還要の警告は同室の各人に対して年内と生涯の双方を表示する。帰還はプレイヤーが指示する。機器の積算は従来どおりSi換算のmGyで表示する。

### 居住区の運用試験

`node tests/crew31-years.mjs` は地上の月産鉄製金属殻、埋め戻し式の焼結ガラス内張り、支保付き横穴の焼結ガラス内張りについて、入門・標準・現実の各初期種1〜20を独立に実行する。`--resume` で未完了分を実行し、`--audit` で `logs/crew31/<iron|cut|adit>/<現実度>-<種>.json` の全件を再集計する。依頼30の `tests/crew-year.mjs` と同じ交代、退避、予備への切替、点検、船外での刃の交換を行う。設営済みの設備と酸素60 kgを置く運用試験で、初便からの契約達成日数には算入しない。

各方式とも東からエアロック、連絡通路、居室2室、退避室の5区画を Y = −19 m、X = −2〜−10 m に並べ、酸素雰囲気、配管延長、補修材装備とした。地上は厚さ2 mmの月産鉄、退避室75 cm・他50 cmの砂を載せた鉄製覆い。地下の設計土被りは各区画の実際の高さが施工範囲に収まるよう、入口で1.95 mとした試験条件で、接続する室は現地標高に従う。予熱後に給気、貫通箇所は搭載した補修材で直し気密試験をやり直す。長期の推奨条件や金属殻の加圧試験は発注の強制条件ではない。この試験では気密試験後に有人便を発注した。交代を含め4人が同時に365日間常駐し、5便、延べ20人。横穴の契約の連続入室時間と異なり、船外作業中の在籍者も常駐に含む。

標準・現実の年試験では従来の試験と同じく、発電炉を（−300, −400）mに置き、炉の周囲に土800 kgを施工済みとした。初便からの実走では同じ位置の発電炉に土を載せていない。炉から直接届く線量は炉側の遮蔽、宇宙線は居室側の土被りを使うため、両試験の線量にはこの差も含まれる。

### 居住中の計算負荷と再開

通常の積分では変更される住民・船・計画と記録配列を複製し、追記専用の帰還記録や確定した調査記録の内容、移送前の搭乗者名簿は再利用する。移送・交代・船外活動中は従来の全複製を使う。現役4人、帰還済み4班の例で、区間の起点と再評価用の2回の複製を4,000組ずつ5回測った中央値は従来の98.52 µsから0.75 µsになった。これは複製だけの比較で、基地全体の物理計算時間は別に測る。全区画で同じ1分の太陽位置を共用し、地下室内では使用しない直射光の地平線探索を省いた。地表の放熱板には従来どおり現地温度を適用する。`tests/crew31.mjs` で扉両面の開口部、線量計の期間と表示、同室の複数人の警告、積分途中の保存再開と異なる刻み方での一致を検査する。

### 初便からの地下施工で確認した手順

`tests/settle31.mjs` は `tests/through31.mjs` の続き。上の設営済みの年試験とは独立し、初便の実走から補給、製造、予熱、試験、掘削、運搬、入居を続ける。着陸点の指定にはプレイヤーと同じ `chooseLanding` を使う。以下の座標、整備時期、温度・残圧は今回のプレイヤーの選択で、シミュレーションの物理定数や自動制御は変更していない。

|つまずき|切り分け|実走で選んだ対処|
|---|---|---|
|地上の鉄製居室が試験後に割れる|手順。温かい状態で耐圧試験に通っても、給電を切ると冷間脆性が出る|人のいない状態で補給弁を閉じ、電力を使って排気。1 kPa未満で排気弁を閉じて停止|
|埋め戻し式の倉庫に部品を移せない|手順。旧倉庫の保管品は自動で移らない|地上の保管庫から演算器2個と精密部品1個を引き取り、土を戻してから地下へ搬入|
|現実で埋め戻し式の組立が始まらない|電力。索道へ直接排出すると掘削中は回収車も切羽に留まる。掘削機に給電しても回収車の車載電池1.2 kWhは充電されず、待機・保温・照明で使い切った|現実では耐圧試験後の記録から再開し、索道を作らず、ずりを毎回回収車で搬出。投入口に戻る度に充電する|
|横穴の施工時間が長い|物資・輸送。入門では掘り出した原土の運搬が埋め戻し式138回、横穴5室で726回|横穴は入口（−15, −6）mから東に連結。土被り1.90〜2.21 m、支保付き。5室をつないでから予熱・給気・試験|
|交代便の予定地が高架と干渉|手順。軌道建設後は既定の第2着陸点（−2, −32）mを使えない|補給の着陸点を（−24, −26）mに指定。軌道西側で移送車がエアロックに往復できることを経路探索で確認|
|通信障害を乗り切っても「3層の分業」が未達|表示不足。噴射の飛散物で損傷した車は走れても条件を満たさない|対象の一覧に「損傷あり」、計算の分業画面に無損傷条件を追加。既存の3台に損傷があったため、交代便の後に回収車1台を発注|
|掘削中の索道が故障すると、結合機も回収車も現場に拘束される|不具合。標準の横穴3区画目で、索道の累計受入量41,686.27 kgの時点に継電器が固着|輸送線の故障時に施工画面から残りのずりを回収車01に切替可能とした。実走では自力で到達した2区画目から分岐して3本目の索道を製造し、運搬を分担|

標準の横穴では、初回入居時の長期の線量判定は要注意だった。最も高い区画に同じ人が365日間いる場合の予測は372.23 mSv、98日分は99.94 mSv。年限度の仮定250 mSvを超える予測を確認したうえで、同じ4人を1年間滞在させず、1班98日分の物資と交代便を用意した。交代後の人には別の個人線量計を割り当てる。判定が要注意でも自動的な搭乗禁止や退避は行わない。

現実では横穴の材料をそろえた217.88014日目の同じ実走から二つの配置を比較した。従来配置の入口は（−15, −6）m、現場には月産結合機78 kgを積んだ回収車を送り、毎回122 kgまで残土を積んだ。近い配置は（−4, −5）mを入口に西へ延ばし、最終室だけ北へ向ける。こちらは月産結合機に工場点検を発注した直後に建設を指示し、空いている地球製結合機60 kgと一緒に140 kgまで運んだ。切羽は車の横、投入口で荷下ろしと充電を行う。どちらも入口だけで19,800 kgを運搬した。

|配置|入口完成日|入口の残土の運搬回数|入口の掘削電力消費 kWh|連絡通路の完成日|通路までの全基地累積 kWh|残る交換部品 kg|
|---|---:|---:|---:|---:|---:|---:|
|従来|225.75187|163|73.190|233.11187|32,687.52|105|
|近い配置|224.48316|142|96.577|230.63402|32,533.47|102|

近い配置は入口側の岩が硬く、掘削機だけの電力消費は増えた。回収車の駆動部・シール・関節が摩耗率50%を超えた時点で、区画間に整備を挟んだ。運搬距離、作業者、整備時期が異なる実走どうしの比較で、連絡通路が完成した時点の残高はどちらも2,857.35 Crだった。

横穴に初めて4人が入居して移送が終わった時点を比較した。現実は近い配置で、土被り2.00〜2.05 m。現場の電力消費は掘削機のみを数えた。標準は輸送線に排出したので、残土のための回収車の往復は0回。年予測は同じ場所に365日とどまる場合で、滞在中の実測と区別する。

|現実度|入居日|残高 Cr|月産比率|掘削 kg|現場 kWh|残土往復|年予測 mSv|98日予測 mSv|
|---|---:|---:|---:|---:|---:|---:|---:|---:|
|入門|241.07548|3,425.01|85.955%|88,132.15|343.36|726|8.18|2.20|
|標準|248.07548|1,805.52|85.832%|88,132.15|343.36|0|372.23|99.94|
|現実|262.07469|2,407.80|85.827%|88,103.31|363.26|630|371.47|99.74|

横穴の年契約と常駐4人の年契約は3現実度とも同時に成立し、その後に3層の分業が成立した。達成時点までの5班20人の最大個人積算は入門1.446 mSv、標準92.807 mSv、現実92.613 mSv。全員の健康状態は良好で、連続常駐・無事故・横穴居住はいずれも31,536,000秒だった。初便4,191 kg、調整なし、各契約の時刻と支払額が最終保存と一致することも確認した。4契約の記録は `logs/crew31/pass-audit.json` を参照。現実の従来配置は比較用として4室目の50往復時点で止めた。

近い配置を初便から再現するには PowerShell で `$env:PASS31_NEAR='1'` と `$env:PASS31_DIR='logs/pass31/near'` を設定し、`node tests/through31.mjs realistic` を実行する。配置を変えるのは横穴着工時から。保存した一連の記録では同じ実走の `aditParts` と `aditParts-rows` を近い配置の出力先にも複写し、`node tests/through31.mjs realistic aditParts` で続行した。掘削中は25往復ごとに時刻と未搬出量、車載電池残量を記録し、`haul118-25` などの名前で中断と再開が可能。

`node tests/crew31-replay.mjs` は近い配置の横穴の最初の居室で、100往復目の荷下ろし後の保存 `haul122-100` を再開する。残る22往復から組立、作業機の帰着までの795,196刻みを1、30、3,600、18、18,000、90、8、11刻みの繰り返しで293回に分け、24回目にも保存と再開を行った。原土17,077.194 kgの搬出と組立を完了した238.33106日目に、連続で進めたときの保存 `adit2` と全項目が一致した。集計は `logs/crew31/near-replay.json` に記録した。

### 掘削中に搬出先が故障した場合

故障後もプレイヤーが指示するまで搬出先を変えない。施工画面の「残りのずりを回収車01で搬出」は、対象の掘削と輸送線の番号をともに照合する。指示時に回収車01が現場で指定の結合機を積んでいることが必要。輸送線の故障とホッパー・搬器に移した荷は残る。切羽に取り置いた埋め戻し分を除き、すでに掘ってあるずりから搬出する。結合機と合わせて200 kg、ずりは最大140 kgの既存の積載制限を適用し、残る分は次回以降に運ぶ。最初の積込みから既存の腕の時間と電力を使い、通常のドック・経路・充電条件で走る。掘削量・消費電力の積算・刃の摩耗を引き継ぐ。新しい装置、定数、保存項目はない。

`tests/crew31-outlet.mjs` では既存の輸送線と掘削を実際に発注し、旧荷50 kgを積んだ搬器と80 kgが残るホッパーを使った故障を再現。施工前、正常時、別の施工番号、重複指示を拒否することを確認した。埋め戻し分を確保中の故障、電力を切った回収車、別の車がドックを占有した状態も確認した。切替前と運搬中の保存を再開し、3回の積み下ろし後に1刻みずつ進めた場合と早送りした場合の時刻・電力量・原土量・機体・施工・輸送線を照合する。

標準で止まった実走の保存でも切替を検証した。継電器は固着したまま、2往復で切羽に残った197.389 kgが923.17秒後までに全量原土へ移り、1,121.33秒後には新たに4.165 kgの掘削と0.0173 kWhの現場消費を確認した。この分岐は故障復帰の検証用で、達成日の計測は3本目の索道を併用する経路で行った。

### 365日の安全試験結果

|構法|現実度|無事故完走|フレア退避|吸収剤切替|点検した区画|温度警告の発生時刻数|1人の最大積算線量（mSv）|
|---|---|---:|---:|---:|---:|---:|---:|
|金属殻|入門|20/20|556|360|100|0|20.253|
|金属殻|標準|20/20|556|360|100|0|43.984|
|金属殻|現実|20/20|556|360|100|0|43.984|
|埋め戻し式|入門|20/20|556|360|100|0|1.702|
|埋め戻し式|標準|20/20|556|360|100|0|25.433|
|埋め戻し式|現実|20/20|556|360|100|0|25.433|
|横穴|入門|20/20|556|360|100|0|1.702|
|横穴|標準|20/20|556|360|100|0|25.433|
|横穴|現実|20/20|556|360|100|0|25.433|

計180件、有人便900便、延べ3600人。全件で4人の常駐を365日維持し、事故報告0件。船外での刃の交換は計180回。各行は20通りの合計で、点検は1回に5区画。温度警告は同じ世界の同じ時刻を1件とし、複数人の同時警告を重ねて数えなかった。最大積算線量は各行400人のうち最大の個人値。交代制なので個人が365日間受けた量ではない。

### 依頼31　後半基地での負荷測定

入門の測定専用基地。初便からの達成記録には使わない。居住区の覆い25部材、格納庫139棟、敷板2枚で合計1,000部材。連結した軌道5本は各2,000 m、合計10 km。住民4人が滞在し、回収車9台、結合機2台、軌道台車9台で機体20台。台車は待機、回収車は採掘・走行を含む。保存は [測定用データ](logs/perf31/base.json)。`node tests/perf31.mjs after` と `python tests/perf31.py after` で再測定できる。測定用データも作り直すときだけ前者に `--rebuild` を付ける。

|計測項目|変更前|再測量の改善後|最終版|
|---|---:|---:|---:|
|1描画の中央値 / 95パーセンタイル ms|15.3 / 20.5|15.6 / 19.7|16.3 / 19.9|
|物理1刻みの中央値 / 95パーセンタイル ms|0.068 / 55.886|0.045 / 6.852|0.049 / 7.465|
|物理1刻みの平均 / 最大 ms|8.559 / 2,154.64|1.052 / 80.13|1.102 / 76.40|
|120秒一括早送りの所要時間 秒|30.10|3.28|3.69|
|JSONの長さ UTF-8 バイト|1,172,350|1,172,350|1,172,350|
|JSON文字列化の中央値 ms|9.86|9.41|9.79|
|JSON解析と状態復元の中央値 ms|5.74|5.57|6.57|

最終版を同じ基地で再測定した。[Edgeの結果](logs/perf31/final-edge.json) と [Nodeの結果](logs/perf31/final-node.json) を保存している。物理の平均所要時間は変更前の約13%まで短縮した。フレーム時間と読み込み時間の中央値はそれぞれ1.0 msと0.83 ms長かった。描画と物理は別々の測定で、最大76.40 msの物理処理は30 Hzの1刻みに割り当てられる時間を超える。常時一定のフレームレートを保証しない。

[描画前](logs/perf31/before-edge.json)・[描画後](logs/perf31/after-edge.json) は Edge 159.0.4402.55、GeForce RTX 5060 Ti、1280×720、高画質。静止全景を8回予熱し、フレーム上限を外し、毎回1画素読み戻してGPU完了を含め40回測定。710回の描画呼出し、5,862,043三角形は前後同一。建材ごとに長い比較用文字列を生成する処理を省いたが、描画時間の明確な改善は見られなかった。

[物理前](logs/perf31/before-node.json)・[物理後](logs/perf31/after-node.json) は Node 24.24.0。物理は30 Hzの1刻みを3,600回進めた個別の所要時間。保存復元後の同じ3,600刻みを一括で進めた結果と、保存内容が一致することも検査する。保存・復元は各25回。ファイル入出力と再描画は含まない。ほかの検査も動作する環境での一測定であり、特に最大値には変動がある。

地形更新後の全線の再測量、地平線探索での遠方の格子参照に時間がかかっていた。直近16件の改変を覆う範囲に限って再測量し、更新履歴が欠けた場合は全点を調べる。改変域の外での掘削格子の空振りを省き、地平線の保持件数を32から128へ拡大した。これらの件数は性能上の**仮定**で、地形の標本間隔、更新頻度、沈下・故障の判定値は変えない。検査は `tests/terrain31-physics.mjs` と `tests/terrain31.mjs`。

#### 実走中の移動と長期滞在

上記の改修後、実走から保存した4地点で追加計測した。標準と現実の遠隔氷への道は片道約312.20 m。最高速度0.18 m/sで片道約1,734秒かかる。移動中は毎秒30回の電力計算に追尾パネルごとの遮蔽計算が含まれ、滞在中は分ごとに建物の各基礎で同じ地形と地盤剛性を読み直していた。

電力を計算する1回の呼び出し内で、追尾パネルに共通の太陽方向と遮蔽物の照合結果を再利用する。地形の見え方とパネルごとの6本の光線は従来どおり。建物は基礎の位置・地形・踏圧のいずれも変わらない間、四隅の標高とばね定数を保持する。隙間、載荷、振動、温度、沈下と部材強度は毎回計算する。

|標準初便の保存地点と計測区間|更新区間数|うち1/30秒の移動区間|追加変更前 ms|追加変更後 ms|
|---|---:|---:|---:|---:|
|標準 home・遠隔氷へ向けて100秒走行|3,000|3,000|1,197.8|1,155.5|
|現実 room4・遠隔氷へ向けて100秒走行|3,000|3,000|1,307.2|1,205.3|
|標準 arrival・住民2人で1日|1,449|8|1,281.3|1,092.7|
|入門 under・地下の住民4人で1日|1,441|0|1,442.0|1,199.6|

Nodeで各3回の実時間の中央値。走行は出発70秒後、滞在は5時間後から計測した。[追加前](logs/perf31/late-before.json) と [追加後](logs/perf31/late-after.json) の全区間で開始と終了の保存JSONのダイジェストが一致。処理時間は同時実行の影響を受ける。特に標準の滞在ではプロセスCPU時間が1,421 msから1,438 msとほぼ横ばいだった。実走の保存が揃った環境で `node tests/perf31-late.mjs` を実行すると同じ区間を検査できる。照度・地盤の再計算との比較は `tests/cache31.mjs`。

#### 容量を超えた実走の保存

実走の「現実」では、長期にわたる採掘・踏圧と地球への伝送待ちの記録が測定用基地より大きくなった。表は `node tests/quota31.mjs` による同じ世界時刻での[計測結果](logs/pass31/quotaNode.txt)。1回予熱して5回の中央値を測った。文字数は保存欄のUTF-16単位数。保存時間にはJSON化と容量超過時の短縮、読み込み時間には展開、JSON解析、世界の復元を含む。実際のストレージの入出力と描画は含まない。両方とも通常のJSONで復元した全項目と一致した。

|現実の保存地点|通常の文字数|短縮後の文字数|保存 ms|読込 ms|
|---|---:|---:|---:|---:|
|別配置の分業後|5,468,080|2,734,903|77.17|74.46|
|本走の700 m用機材を搬入後|5,951,090|2,976,344|87.37|88.57|

小さな世界にはこの変換を行わない。大きな世界では同期保存時の待ち時間が残る。

### 依頼33　基地の配電と越夜の見通し

- 「電力」の発電は各電源から基地母線に届く kW。薄膜と追尾器ごとの受光、付着物、損傷、追尾電力、変換損、線損、開閉状態には各方式の既存の計算を使う。発電塔と遠隔炉で連系線が専用線を置換した後の値を記録する。接続した電源は共通の母線を通して各負荷を支える。消費は回路別の需要 × 給電率の和。余りは発電 − 需要。不足時に蓄電をゼロとした配分を再計算し、制限対象中の最低優先度の回路とその給電率を示す。同じ優先度では比例配分する。計器を開いても指示、時間割、優先度、工事は変更しない。
- 瞬時の発電と需要が続くと**仮定**し、余り P > 0 kW なら満充電まで (容量 − 残量) / P h、P < 0 なら放電終了まで 残量 / (−P) h。満充電、空、均衡、未搭載は別表示。車載電池が有効な時は、走行・作業・照明・保温等による電池の正味増減に同じ式を適用する。従来のドック充電では、全量給電時の基地入力 0.5 kW のうち 0.45 kW が蓄電に回る。調整器を入れた場合は変換前後の実際の値を使う。連続給電設定では回収車の負荷を基地側に計上する。
- 建設の予告は今の日照と温度を固定する**仮定**。着手時の焼結、担当機の運搬、設置後の配置を個別に `rates` で試算し、現在との差を示す。切替予告も現在の投入物と接点状態で試算する。停止中や原料待ちで差がゼロになる場合がある。回路の定格と実消費を区別する。日照の変化、次の材料の到着、工事中の事故はこの差分に含めない。
- 将来の時系列は既存の `outlook` の複製上の積分を延長する。日没の集計に加えて、現在から地球時間で 24 h 先までの発電・実消費・蓄電、日没から次の夜明けまで（現在が夜なら残りの夜）の未給電量 Σ(需要 − 実消費) Δt / 3600 kWh と夜明けの蓄電量を求める。日没と夜明けは基地で太陽円盤の可視率が 0 をまたぐ時刻。地形と建設配置を固定し、車両の駆動を待機相当とし、投入済みの工程を進める。指令、補給、設置、将来の故障を追加しない。気象の積分区間は既存の最大 30 分、工程完了・蓄電切れ・明暗の切替などで分割する。越夜判定はこの負荷と時間割での試算であり、保温回路などを自分で切った場合の安全を保証しない。
- 過去 24 h は表示側が今回のセッションで受け取った点だけを保持する。地球から観測中は受信済みの報告だけを使う。表示上の**仮定**として、5 分ごとの最初の観測を残し、同一時刻の報告は上書きする。10 分を超えて離れた観測間は線で結ばない。高速・通信断時の短いピークは捉えきれない。予測と記録は世界の保存に含めない。丸めは kW・kWh・h で小数第 3 位、0.0005 kW 未満の表示差を省略し、越夜の丸め誤差は 10⁻⁹ kWh 以下をゼロとみなす。

照合は `tests/energy33.mjs`。下表は入門の機材で温度を 293 K とし、保温負荷がゼロの時の計算。最後の行は車載電池を有効にし、他の生産を停止した。

| 条件 | 発電 kW | 需要 kW | 実消費 kW | 結果 |
|---|---:|---:|---:|---|
| 船内炉、基地と回収車の待機 | 10 | 1.06 | 1.06 | 余り 8.94 kW |
| 焼結 8 kW とふるい 1.5 kW を加える | 10 | 10.56 | 10.56 | 残り 2.8 kWh なら 5 h で空になる |
| 同じ負荷、蓄電切れ、炉を高、ふるいを低に設定 | 10 | 10.56 | 10 | ふるい 0.94 kW、ほかは全量 |
| ドックで残量 0.3 kWh の回収車を充電 | 10 | 1.5 | 1.5 | 電池に 0.45 kW、満充電まで 2 h |

### 依頼33　回収車の手動作業と保存 30

実機の運用仕様は未確認。今回の「管制で目標点を指示して停止、再確認」「掘削と排出の向きを使い分ける」という説明は依頼文の記憶に基づく仮説として扱った。ゲーム内の機体は初便の既存の 180 kg の回収車で、既存の前方すくい具と、後端から下に排出する可動荷台を使う。逆転ドラムは搭載しない。荷台、駆動部、伸縮ジャッキは初便と追加製造の機体質量・部品に含む設計上の**仮定**。実物の質量内訳、走行性能や月面での実証を表す数値ではない。外部から資料やモデルを取得していない。

- 地面の目標点は 1 件ずつ渡す。マーカーを通過しただけでは掘削しない。作業点での停止条件は既存の整地と同じ残距離 0.08 m 未満、速さ 0.04 m/s 未満。目標、具の上下、姿勢合わせ、排出の各指令は別。電波障害ありの場合は既存の無線経路を使い、標準・現実で障害を無効にした場合も地球からの車両操作は既存の `ceil(30 D/c)` tick 後に届く。D は月距離、c は光速。直通の片道は 39 tick 約 1.3 s。入門の障害なしと現地からの指令は即時。完全な遅延観測や不確実性を扱う時は既存の地球観測・遠隔操縦を使う。
- 刃先は前 0.88 m、右 0.11 m の整地用座標。腕を上げた手首 0.55 m と接地時の高さ 0.125 m の差、0.425 m を既定の手首速度 0.03 m/s、入門 0.6 m/s で動かす**仮定**。姿勢合わせは車体をその場で南向きにする。前後左右の位置は変えない。駆動速度・旋回速度・効率・接地圧・砂のせん断・転がり抵抗・斜度・電圧・摩耗は既存の走行モデルの値。姿勢合わせと手首駆動には制御器 60 W に既定の工具 100 W を加える。熱計算は既存の機器・電源側の近似で、個々のジャッキの局所温度は解かない。
- 掘削中の送りは工程平均の**仮定**。車輪周速指令を u、既定の整地速度を v とし、試行スリップ `clamp((u−v)/max(0.15,u))` で車輪ごとの駆動力 H と転がり抵抗 Rc を求める。6 輪の余力 `6(H−Rc × 摩耗係数)−斜面方向の重力` が負なら刃は食い込まず、正なら既存の受働土圧の逆関数で切込み深さ d を求め、0.15 m を上限とする。土圧は走行式の抵抗にも入れる。積載の増分は幅 0.6 m × d × **実際に前進した距離** × 1,500 kg/m³、定格処理量 × 給電率 × 経過秒、荷台の空きの最小値。定格は既存の 5 kg / 100 s 相当、入門で 20.25 kg/s。送り速度もこの処理量を断面積と密度で割った値に制限する。停止、空転だけ、後退、舗装上の掘削では増えない。採取位置を中心に刃幅を半径とした既存の地盤編集で同量を引き、層の組成と氷濃度、粉じん、摩耗を既存の計算に渡す。車輪の沈下と姿勢は表示にも反映するが、車体を横転させる剛体運動は解いていない。
- 排出動作には制御器 60 W と既存の荷役定格 500 W を使う。電池有効時はドックで基地、ドック外で車載電池から給電。標準 80 s、入門 4 s の既存の荷役周期の最初と最後の 32 % で上下し、中間 36 % で排出する**仮定**。車体原点に対する荷台後端は (−0.53,0,0.60) m、持ち上げ量 1.03 m。上昇の最後の 25 % で 0.77 rad 傾け、最後の 20 % で 0.31 m 後方に伸ばす。姿勢は描画と同じ 6 輪の地盤高の平面近似。定格 200 kg の砂を 1.03 m 持ち上げる位置エネルギーは約 335 J。入門の上昇区間でも 500 W × 1.28 s × 0.8 = 512 J を取り出せる。荷台の運動と散逸の詳細は省略。
- 砂を 9 列 × 16 回の等質量の粒群に離散化する**仮定**。列番号を −1 から 1 の等間隔 f とし、後端の中央から横 0.23 f m、初速は車体の前方 −0.04 (1−f²) m/s、横 0.056 f m/s、鉛直 0。空気抵抗なしで横は等速、落下距離は `1.624 t²/2` m。分離時点で荷台から引き、空中の粒群も保存する。電源を切っても空中の砂は落ち続ける。投入口の格子中心は船体座標 (−2.7,−1.54,1.245) m、開口 0.881 × 0.509 m は `src/hardware.mjs` の形状。放出時の開口面と放物線の交点が内側なら到着時に原土・氷へ加算。予測も同じ交点を使う。外れた分は地表に達した tick 内を 10 回二分し、同じ地盤編集で地面へ返す。表土に混ざった後の鉱物組成は地形モデルの層で近似する。跳ね返りや粒同士の衝突、機枠への引っ掛かりは未解決。接触時の既存の光学的な付着評価に実際の衝突速度を使う。
- 保存 30 は機体ごとの具の状態、荷台の位相、空中の砂と累計のこぼれ、遅延入力、教示と運転状態を保存する。29 からは時刻と在庫、積載と既に進行していた個別作業を維持し、新たな自動回収の発行を止める。旧版が進行中だった荷役と従来の通し検査に使う内部指令は従来の一括荷役近似を保つ。新しい手動操作と教示の再生は同じ放物線を使う。

- 走行掘削時は刃先の右端から伸縮式の筒内の送りねじを通じて荷台前端のローラーまで運ぶ設計の**仮定**。筒内の砂も車両積載量に含め、内部の滞留時間や目詰まりは分解しない。工具 100 W で送りねじと刃先を駆動する。画面の筒は半径 45～52 mm、車両座標 (0.474,−0.338,0.656) m の軸受で支える。機体の質量・外形内に収めるための設計上の仮定で、寸法や配色の詳細は `src/view.mjs`。
- 基地転倒後は受入口が失われたと見なし、空中の粒群は全て地面にこぼれる**仮定**。荷台の未放出分は動力が途絶えた位置に残る。画面では 1 粒群の重心を挟んで対称に 8 組 16 粒を描く。基準半径 7 mm、ばらつき ±36 %、左右と前後に各最大 32 mm、上下に最大 53 mm、上下の幅が開く時間 0.14 s、開口で収まる時間 0.08 s は視認性のための描画上の**仮定**。1 kg 未満では粒群質量の立方根に比例して縮小する。粒の並びを決める擬似乱数の係数は `src/view.mjs` の表示用で、質量と判定に影響しない。

`tests/collector33.mjs` では初便の同じ 144 kg を x = −2.70、−2.40、−4.00 m の位置で落とすと、開口を通る質量は 144、96、0 kg、地面に残る量は 0、48、144 kg。移動、遮断中の自由落下、地形との質量収支、途中保存、直接操作、摩耗、標準の遅延も検査する。手計算は `tests/physics.mjs`。

### 依頼33　遠景と接地面

実測標高は既存の LRO / LOLA 20 m 格子。周辺の数 km は既存の 200 m への縮約を含む。既定地の既存の局所起伏、クレーターと近場の永久影は地形の**仮定**で、実測値ではない。車輪・掘削・接地と画面の地面は共通の `ground` を読み、作業範囲の編集は 10 cm 格子を使う。可視の稜線と影を担う地面は外側の 6.4 km のリングまで従来の標高と月の曲率に従う。遠景の三角形間の補間は近似。

岩肌と小さな窪みは地表に固定した光学表現で、衝突対象や採取物を追加しない。原点付近だけに置かれた 1,900 個の装飾岩を外した。次の値は全て描画の**仮定**で、月の岩径・個数の観測分布ではない。

- 岩肌は一辺 0.6、1.8、4.8 m の格子にそれぞれ 35、23、12 % の出現率、陰影の重み 0.68、0.86、0.94。位置と大きさは地表座標から決め、半径は辺長 × (0.11 + 0.22 h²)、h は 0～1 の疑似乱数。回転した格子を重ね、押し固めた地面・掘削跡では弱める。窪みは既存の 2.6、7.4、23、71、186 m 尺度の光学分布を同じ方法で地平線まで重ねる。
- 1 画素が覆う幅と岩の半径の比 0.24～1 で小さな破片を連続的に平均化する。微粒部は基準画質の 14 に対して画素幅 0.04～0.14 m、窪みは従来の比 0.13～0.68 を用いる。角ばった陰影には近傍半径を 0.5 刻みに丸めた面と、滑らかな面を混合する。濃淡・法線の係数は `src/gravel.mjs` の表示上の仮定。描画距離やカメラの切替で地面上の分布は変化しない。

作業メッシュと外側の地形は 768 m の境界で高さと陰影用の法線を同じ頂点順で合わせる。境界を一周する 128 × 4 点の検査は `tests/view24.mjs`。比較画像の再撮影は QA ビルド後に `python tests/collector-shots33.py`。内部で `tests/shot.py` を Chrome で呼び出す。[以前の画面](logs/33/terrain-before.png) と [新しい画面](logs/33/terrain-after.png) は同じ視点。[近景](logs/33/terrain-ridge.png)、[1,480 m の俯瞰](logs/33/terrain-wide.png)、[4,100 m の俯瞰](logs/33/terrain-orbit.png)。手動走行の検査では [切削](logs/33/cut-close.png)、[運搬](logs/33/carry-close.png)、[荷台からの落下](logs/33/drop-close.png) を撮影した。目標を (−3.12,−2.38) m にずらした場合は [投入口のずれ約 0.40 m、受入予測 56 %](logs/33/spill-forecast.png)。200 kg のうち [落下中](logs/33/spill-air.png) の砂が全て着地した後、[111.11 kg が開口を通り、88.89 kg が地面に残った](logs/33/spill-ground.png)。

### 依頼33　初期契約、担当車と教示

[契約の前後・必要な往復・操作順](docs/haul33.md)。最初の契約は月の原土を 200 kg から 60 kg に変更した。高さ 1 m のセルは 14 + 16 × 1 = 30 kg、歩留まりは 0.5 なので 60 kg。契約量はゲーム設計の**仮定**。契約は実際の搬入累計から未処理分を引いて一度だけ検収する。入金額、車両容量、部材量、ふるい、焼結の仕事は変えていない。既存の入金を取り消したり、二度支払ったりしない。

- 実プレイの新規開始は `fieldLaunch` で初便のふるいを切り、増車後も指示がなければ待機させる。組立機を載せただけでは車体の製造を始めない。補給貨物は配車保留が初期値。1 往復または連続運搬を指定すると、従来の荷役機、空車、受入設備、電池、走路を使う。検査や旧資料との比較には従来の内部指令も残す。旧版から移す時は進行中の組立、運搬、積荷と各機体の状態を保持し、未教示の次の採掘を予約しない。
- 教示は停止位置、道筋、具を下ろす・上げる、位置合わせ、排出の指令を月側で記録する。固定経路の中間点は移動距離 0.5 m ごと、停車を区切る許容距離は 0.08 m。前者は既存の近場の経路格子、後者は目標点停止の許容値から流用した**仮定**。動作を切り替えた地点も区切りにする。地球には工程と停止位置だけを報告し、車載の中間点列を送らない。保存版 30 には記録途中の軌跡・確定手順・実行位置・完了数を含める。版 29 に教示記録は存在しない。
- 1 台の車載制御器が 1 本の往復を実行し、各動作の終了後に次の目標を出す。月産の制御器は記録順に移動を指令し、新しい回避経路を探索しない。地球製チップを用いた再探索は「迂回して繰り返す」を明示した場合だけ。初便搭載車と地球の予備品から組んだ 180 kg 車には制御基板が含まれるという**仮定**。月産車では実際の制御回路設計と消耗を参照し、予備チップ枯渇時は依頼 30 の制限を適用する。経路記憶と実行は車載補機 60 W と既設制御器の消費・発熱に含める**仮定**で、メモリ容量と探索演算時間は個別に解かない。
- 「物流 4」の再生入口を最初の月産セル結合とするのは、初号車までの 3 往復に教示を使えるようにする進行上の**仮定**。記録は着陸時から可能。再生は砂の質量、車体位置、仕事の所要時間を記録から代入せず、車輪・地形・荷台・ふるいをその時点の状態から解く。障害物に当たったときに通過した扱いにはしない。荷こぼれを補填せず、採掘路を勝手に隣へずらさない。

### 依頼33　画面端の余白と用語

画面表示の**仮定**。Chrome の全画面案内帯について、検査では上中央 440 × 72 CSS px を保護領域と置く。実際の帯の寸法はブラウザ、言語、OS によって異なる。全画面では上に 74 CSS px 以上を確保する。初出の用語説明は 1 語ずつ実時間 5 秒で切り替える。用語や既存の計器との間隔は 6 CSS px、画面端からの余白はおおむね 8 CSS px とし、重ならない候補のうち元の語に近い位置を優先する。説明表示では月面の時刻・電力・作業を変更しない。


### 依頼33　操作の目安と演出

- おすすめ構成は従来の標準搭載表と入門設定を使う。題名画面の 38 万 km は既存の地球・月間距離の概数。出発画面の機体は展示用の描画であり、着陸した世界やセーブの時計を進めない。分光器だけの便など、前提機材がない自由建設では通常の目標欄を使う。
- 教える順番と目印は設計上の**仮定**。01 の初期位置 (−1, −3.6) m 前方の A (−1, −5) m で停め、B (−1, −7) m までの 2 m を最初の掘削区間とする。H は既存の投入口の停車位置。A・B は 0.35 m 未満、H は 0.30 m 未満、走行指令なしで速さ 0.04 m/s 未満を案内上の到着とする。具は行程の 99 % 超と 1 % 未満、全量受入の予測は 99.9 % 超で判定。原土の案内には 1 g、焼結材には 0.000001 kg の丸め余裕がある。これらは文を切り替える目安で、掘削、荷下ろし、資材の引当てを許可する条件はシミュレーション側にある。
- 高さ 1 m のフレームに要る 30 kg と乾いた原土の歩留まり 50 % から、最初の積載目標を 60 kg とした。入門のふるいの定格では毎秒 0.05 kg の原土から毎秒 0.025 kg が炉に入れられる粒になる。1 kg に 40 秒、30 kg に 1,200 秒、100 kg に 4,000 秒。電力や稼働率が違えば延びる。「焼結材」はふるい後の原料で、完成した焼結部材とは別勘定。時間倍率は描画と実行予算の制約を受ける。
- 月面探査車への短い目標点の指示と、掘削機の反転ドラムは依頼文で示された運用・機構の仮説。ここでの機械は切削具、密閉送りねじ、傾斜荷台の組み合わせとした。特定ミッションの機体・認定手順を再現したものではない。
- [音の表](docs/audio-list.md) の長さ、音量初期値（BGM 45 %、効果音 65 %、声 80 %）、監視音を切り替える速度の絶対値 0.01 m/s は**演出上の仮定**。検知は監視画面の機体と炉の状態に従い、外部音源がなければ無音。機械の消費電力や世界の時間に影響しない。

## 依頼 34　初便と地球管制

### 物理の時計と表示の時計

* 飛行軌道、分離、接地は従来の計算に従う。月面の初期状態を用意し、初便の映像と「あなたの目的」を表示する間は工場の時計を 0 に保つ。スキップと「操作を始める」は同じ着陸直後へ進む。映像中に明示的に保存すると着陸直後から再開する。映像の視聴位置は保存しない。メニューとその子窓を開いている間は、指令前に確定した時刻で世界を止め、閉じたときに経過分を追いかけない。
* 保存形式は第 30 版を継続する。再視聴の長さと視聴済みの印は端末設定。進行の確認では世界の保存内容と手ほどきの段を照合する。容量不足のときは既存の可逆圧縮を使い、保存できなければ終了・移動しない。終了は保存後、タイトル表示、全画面解除、タブを閉じる要求の順。閉じられない環境では案内を残す。
* 表示時間は以下の**演出上の仮定**。秒は初便の映像が準備できてからの実時間。飛行中は 1 更新の増分を最大 0.25 秒に抑え、描画停止後に場面を飛び越えるのを避ける。元のカメラ時刻 0～3.5 秒を 0～7.5 秒に、3.5～80 秒を 7.5～84 秒に、80～85 秒を 84～90.25 秒にそれぞれ線形に対応させる。最終降下開始から接地までの 3.85 秒は変えない。映像が終わると目的を 1 画面で示し、操作開始を待つ。
* Ogg Vorbis の末尾のサンプル位置をサンプル周波数で割った長さをビルド時に読む。支給の opening-01～06 は順に 6.80、2.96、7.10、11.60、8.50、5.60 秒。欠けた場合は同じ長さを字幕に使う。発射前は最初の声に 0.70 秒、格納庫開放は最後の声に 0.65 秒を足す。開始位置は順に 0.30、8.00、42.70、59.10、71.20、84.00 秒。短縮版は初便視聴またはスキップ後、設定で選んだ場合に限り、7.5～12.5、55～59、80～90.25 秒をつなぐ。声は 02、06 の 2 本、計 19.25 秒の映像になる。

### 無線と機内音

* 声は地球の管制官が地球側の操作者に送る無線。付属の [日本語台本](src/audio/voice-script.json) と支給された無線加工済みの 29 本を使う。英語表示では字幕のみ翻訳する。**標準・現実でも声の演出には地球と月の伝搬遅延を追加しない**。地球からの操作では受信済みの情報を読む。指令や観測そのものの遅延、通信断・回線の消費は既存モデルに従う。案内が機体を操作したり、電力の割当てや安全策を選んだりすることはない。
* 地上の管制室の音響設備は既設、電力と排熱は地上で扱う。機内音は作動中の機器や分離機構の振動を操作者が聞く演出。外の真空を伝わる音は加えない。飛行中の音楽は flight。音声再生中は BGM 設定の 0.48 倍、エンジン振動は効果音設定の 0.58 倍。いずれも音量の**仮定**。飛行の音は、燃焼の振動、排気の轟音、段の切り離し、フェアリングの分離、探査機の分離、姿勢制御、着陸脚、接地のそれぞれに専用の録音を使う。録音が無い合図は無音とし、ほかの機械の音で代用しない。長さと用途は [音の表](docs/audio-list.md) に記載した。
* 排気の轟音は空気を伝わる音なので、機体の周りに空気がある間だけ鳴らす。大きさは飛行計算と同じ大気の式 ρ(h) = 1.225 exp(−h / 8,500 m) の海面比に比例させる（**仮定**）。射点で 1、高度 8.3 km で 0.38、18.6 km で 0.11、36 km で 0.014、68 km で 0.0003。0.002 以下と月では鳴らさない。燃焼の振動は機体を伝わるので、宇宙でも月でも燃焼中は聞こえる。機体が音速を超えると排気の音が機体に届かなくなる事と、空気の流れが機体の表面で立てる音は扱っていない。接地の音は終端降下が終わって脚が月面に着いた時刻に鳴らし、受信の通知音はその次の場面で鳴らす。音は表示のための演出で、推力、推進剤、飛行の計算を変えない。
* くり返して鳴らす効果音（燃焼、轟音、走行、掘削、炉、管制室）は、復号した波形をサンプル単位でつないでくり返す。始まりは時定数 0.02 秒、終わりは時定数 0.05 秒で音量を変え、0.35 秒後に止める。音声と音楽、1 回だけ鳴る効果音は従来どおりの再生。いずれも表示のための**仮定**。
* 各段の開始ごとに 1 回読み、次の段と聞き直しは前の読み上げを止める。声が 0 または欠けた場合も字幕と知らせは残す。手ほどきのヒントは入力のない 60 秒で表示し、窓を開いていた時間と非表示時間を引く。手ほどき枠のスクロールはヒントを読む操作として扱い、表示を続ける。14 段で初期選択の面をそのまま確定しても担当の選択へ進み、結合機の指定まで発注しない。各段の操作、理由、ヒントと補助印の範囲は [操作記録](docs/surface34.md) に記載。結合の検収で教示・再生が解放され、完了と解放を順番に知らせる。
* 告知のしきい値は**仮定**。電力不足の警報または供給率が 1 から 1 未満になったとき、日照率が 0.98 を下回り始めたとき（早送りで日没をまたぐ場合を含む）、1 回の荷下ろしで 10 kg 以上こぼしたとき、補給船の着陸を新たに受信したときに知らせる。同じ種類は実時間で 60 秒空け、重複して待ち行列に入れない。告知の字幕は音源の長さ、欠落時は 8 秒を目安に表示する。この記録は受信画面だけに持ち、再開時は既に起きた出来事を再通知しない。

### 初便の空と撮影

射点は赤道上、東経 60° のインド洋に置いた架空の施設です。発射場は夜で、初便の軌道計算から求めた太陽高度は約 −69° です。海面には射場の灯と夜空が映ります。周回中に地平線の向こうから日が差し、月へ出発したあとには地球の夜側が見えます。

#### 映像に使う仮定

以下は表示のための**仮定**です。機体と天体の位置、太陽方向、密度、燃焼・分離の時刻には既存の飛行計算を使います。映像が電力、熱、飛行、推進剤や保存データを変えることはありません。

* 発射前は機体の軌道標本と同じく地球の自転角を離昇時刻 0 秒の値に固定し、射台と海面の経度をそろえます。離昇後は経過時刻に従って地球を回転させます。
* 発射台の投光器、塔の作業灯・航空障害灯、道路の埋込灯は地球で製造・据付済みの射場設備です。打ち上げ担当者が射場の系統電力で点灯し、排熱は周囲へ逃がします。射場の設備費・電力収支を月面の会計には含めません。投光器は発射台を原点に (−31, −29, 11) m と (37, −20, 6) m、描画強度 3,200 と 2,100、照射距離 115 m、半角 0.81 rad。光度や夜光は測光値に合わせていません。
* 断熱材、金属帯、白い塗装に別の反射と粗さを与えます。折り目には既存の箔の傾斜を 128²、2.14 m 周期で再利用しました。密度比を ρ とし、排気の見かけの広がりをノズル半径の 9.70 − 8.57√ρ 倍とします。大気が薄くなるにつれて衝撃波の縞を弱め、広がったガスの発光も早く減衰させます。各段の分離モーターは既設の 4 基。段間距離が増え始めた直後、既存の後退速度 2 m/s と 1.2 m/s でそれぞれ 1.6 m と 0.96 m に達するまでの 0.8 秒間だけ噴射を表示します。
* 通常画質での地球は `src/globes.mjs` の手描き経緯度列から大陸と島を 1,024 × 512 の正距円筒図に近似します。東経 λ、北緯 φ を度で表し、画像の左上から (1/2 + λ/360, 1/2 − φ/180) に写します。9 × 9 点で大陸棚の色を補間し、起伏の雑音で細かい海岸線を揺らします。都市の中心は概略位置で、経度 4.5°・緯度 3.3° を半径とする集積と海岸に夜間の光を描きます。気候、海面の反射、雲、人口分布と夜景は手続き生成です。海岸線の実測データや衛星写真は使っていません。
* 通常画質では既存の高さ 4 km の雲と別に高さ 9.6 km の薄雲を置きます。地上から太陽方向へ光線を伸ばし 4 km の雲と交わる位置で雲の濃さを調べ、直下の色を最大 57% 減衰させます。地球半径を 1、太陽高度の正弦を μ、雲層半径を R とすると交点までの距離は √(μ² + R² − 1) − μ です。昼夜境界の暖色、海の反射、青い縁の強さは演出で、周縁光の高度尺度を 14.2 km としました。
* 通常画質での月の全球も近似です。雨の海、晴れの海、静かの海、危難の海などを概略位置の楕円で表し、高地より暗くしました。クレーターは 256² の周期面に大きいものから 440 個の窪み、縁、中央丘を重ね、倍率 1.27、9.2、46.9、291 で球に投影します。低い太陽では大きい 2 層の高さを太陽側へ 1、2、4、8、16 画素先まで調べ、光線を遮る縁から影を伸ばします。全球の起伏は飛行上の障害物にはなりません。接地付近は従来の南極の LOLA と近距離の地形モデルです。

#### 星空

恒星は同梱の Yale Bright Star Catalogue の 9,096 星だけです。依頼 16 と同じ天球の回転、色、等級、銀河面の拡散光を使います。月への巡航では太陽を背にして銀経 207° から 218° を縦画角 49° で見ます。制動噴射の初めにも暗い方向を向け、続いて月面と地球が見える側にカメラを切り替えます。

暗い空で星を写すため、飛行映像だけ短い露出の機体・天体と長い露出の恒星・天の川を重ねる**仮定**です。実際の肉眼の見え方とは異なります。投影位置は同じで、地球・月・機体で隠れる星は見えません。大気を通る光は減衰させます。長時間露出に眼視用の微光増感を二重にかけると大気の縁に不自然な帯が出るため、飛行カメラではその増感を省きます。撮影後の明暗順応、太陽の眩しさ、光のにじみは既存の処理を使います。

* C は 0 から 1 への切り詰めです。縦半画角 h、天体の角半径 r、画面の中心からの角距離 a、位相角 θ に対し、視野内の明るい部分を C(r/h)² × C((r+h−a)/(2h)) × (1+cos θ)/2 と近似します。地球と月について足した値を L とします。
* 太陽の角距離 s と対角の半画角 d から遮光の目安を C((s−d)/(0.2d)) とし、星空側に加える露出を (15 − 8A) × C((s−d)/(0.2d)) / (1+5L) 段としました。A は地球付近で exp(−高度 / 18 km)、月付近で 0 です。太陽が画角に入ると追加の露出は 0 段です。
* 星の数と天の川の有無はユーザーの画質設定に従います。高・最高で 9,096 星、中で 4,000 星、低では明るい 1,000 星だけです。低では雲の影・薄雲、月の細かな 2 層と影探索、ロケットの箔の凹凸も省略します。

#### 描画の準備

タイトルを 1.25 秒表示した時点で、並列コンパイルに対応した WebGL では初便用のシェーダーを先に GPU ドライバーに渡します。1.25 秒は最初の操作と処理の重なりを避けるための仮定です。先に打ち上げを選ぶと通常の初回描画で準備します。先読みと本番では同じ機体、材質、照明、描画先を使い、先読みで物理、時計、明暗順応や音は進めません。

初便の途中で光源数が変わると機体の材質ごとに再コンパイルが起きます。射場から離れたあとの投光器と燃焼が終わったあとの第 1 段の排気光は、カメラ側で描画強度を 0 にし、光源数を保ちます。射場設備の運転を変える処理ではありません。

### 荷下ろしの描画

既存の 9 列 × 16 回の粒群を、各群の質量・時刻・放物線・到着判定をそのまま使って表示する。以降はすべて描画上の**仮定**。砂の粒度分布や投入口の実測値ではない。

- 粒子の画質割合を 0～1 の `s` とし、1 群に `16 + round(48 s)` 対の微粒子を描く。0、25、50、75、100 % でそれぞれ 32、56、80、104、128 粒。最低設定でも運搬中の荷は表示する。基準半径 2.4 mm、半径のばらつき ±36 %、色の明暗 ±37 %。粒が落とす影は 50 % 以上の設定で描く。1 kg 未満の群は従来どおり質量の立方根に比例して縮小する。
- 一対の中点は既存の `parcelAt` で求める。放出から t 秒での水平方向のばらつきは各軸最大 27 mm と毎秒 24 mm の和。鉛直方向は毎秒 130 mm に広げ、すでに落下した距離と開口までの残りの鉛直距離を上限にする。開口を外れる群には開口側の上限を設けず、地形の奥は深度判定で隠す。擬似乱数の位相は `src/discharge-view.mjs` と `src/view.mjs` の固定係数を使う。同じ粒群を保存して読み直すと、同じ時刻に同じ粒の並びが得られる。
- 受入口では既存の荷台の砂山形状を格子底面中心 (−2.7, −1.54, 1.2305) m に固定する。底面は `src/hardware.mjs` の格子下の板の上面。未処理の乾燥原土のうち 01 の荷台 1 杯（200 kg）で格子の上に見える部分が最大になり、残りは内部にあると仮定。見える山の半径は最大 0.39 × 0.21 m、高さは最大 0.10 m。寸法に `cbrt(min(1, max(0, w.raw / 200)))` を掛け、原土がふるいに入ると縮む。鉱物の堆積角、実際の庫内体積や衝突を解く形状ではない。受入量、こぼれ、氷と地形に追加の質量を与えない。



## 依頼35　操縦と探索

ゲーム中の初期条件は `fieldLaunch` で与える。初便で届けた採掘ローバーと制御器、建設用レール、材料、電源の有無はその便の明細で決まる。開始時は運搬指示なし、ふるいは切、増車の組立予約なし。案内の既読状態、契約の受取順、ローバーの台数、過去の往復数を運転・建設・補給の許可に使わない。旧来の試験用の初期化 `init` と旧記録には従来の自動運搬の条件を残す。操作画面に渡すときは新しい初期条件を使う。再開時は保存されている指示、供給設定、移動中の機体と地形を引き継ぐ。

### 位置と制御

- 手動操縦は画面の左右と上下の入力をカメラの水平角で東・北へ回す。既存と同じ 30 Hz の操舵・車輪モデルを使う。地面から指示する目標には、画面で得た実際の座標を保持する。案内の場所を調べるだけでは走行命令を作らない。
- 予測は最後の位置 (x, y)、速さ v、機首の方位 a、片道遅延 τ から (x + vτ cos a, y + vτ sin a)。速度一定・旋回なしとする**仮定**。基地局を通る指令は既存の伝搬時間を 30 Hz の整数 tick で扱う。標準の通信障害なし設定でも月までの操縦指令は片道 39 tick、入門の既定と現地管制は即時。通信障害ありでは既存の通信キューに任せる。地球だけで観測する設定では実際の目標と経由点を機体の位置報告に載せ、受信確認前は地球から送った位置だけを予告する。未観測の地形・障害物を地球側の経路として描かない。
- 距離は報告された現在位置、残りの経由点、目的地を順に結んだ平面上の距離の和。到着予想は既存の平地での加減速・旋回・滑りの近似。点指定は従来の精密走行と同じ停止半径 0.08 m、車輪指令は近くで上限 55 %、各軸いずれかが基地から 26 m を超え、目標まで 3 m を超える区間では通常上限。予測値は経路、日照、電源、地盤抵抗や荷重の変化で外れる。
- 刃の上下、向き合わせ、荷台の傾斜は既存の手動用の機構と同じ状態を進める。掘削の切り替えは、降下完了時に前進指令を出し、満載またはもう一度押したときに引き上げる。荷降ろし指令は、既存のホッパー前の座標 (−2.7, −2.38) m に経路を求め、停車後に旋回してから荷台に給電する。傾けた後は粒が飛行する。受け口の中心 (−2.7, −1.54, 1.245) m と半幅 0.4405、0.2545 m は現在の機構寸法で、着陸船の傾きと沈下を投影に含める。高さ 1.20 m 以上で格子側を選ぶのは操作用の**仮定**。発電機・蓄電池など船内の目印の座標は装備位置を図示する**仮定**。追加の機器質量は発生しない。
- 既存の停止判定 |v| < 0.02 m/s で指令と車輪周速がともにゼロのとき、車輪を固定する**仮定**。勾配方向の重力の大きさが転がり抵抗の和 R と各輪のせん断上限 n Hmax の合計以内なら停止できる。Hmax は従来の砂の粘着力と内部摩擦角による。超えると運動方程式に戻す。モーター音は駆動指令と回転があり、周速が 0.01 m/s を超えるときだけ鳴らす**仮定**。観測値だけを使う画面の 0.001 m/s 以下は既存の速度測定の量子化幅なので、これだけで惰性走行とは判定しない。
- 記録とくり返しは既存の機上制御器を使う。移動記録の間隔 0.5 m と停車判定 0.08 m は従来と同じ。動作列のほかに荷物や時刻をコピーしない。経路の再計画には既存の地球製チップが必要。負荷は機体の制御器に含め、記録媒体や処理の追加電力は分けない**仮定**。
- 受け口は受動機構。船内発電機・船内用太陽電池・基地の蓄電池は負荷優先度の対象外。電路の切り離しは瞬時の理想開閉器という**仮定**で、蓄電池を切った場合は給電可能電力に蓄電を加えず、充放電もしない。装置の定格は既存の負荷モデルを参照し、結合ロボットの基本駆動は 300 W。ふるいの焼結材量は区間開始の焼結材と未処理の砂に歩留まりを掛けた量を足し、区間末の未処理の砂に歩留まりを掛けた量を引く。砂が尽きた時点で整数 kg との差が既存の空判定 10⁻⁹ kg 未満なら丸め誤差として扱う。例として歩留まり 0.5、初期焼結材 0 kg、砂 200 kg が 170、80、0 kg になれば焼結材は 15、60、100 kg。
- 保存形式は 31。従来の地形番地の移行に加え、操縦の送信列・受信記録、選択した実演機、作業中の制御状態、機器の開閉を保存する。地図の拡大率や予測図は物理状態には含めない。物理検査は [tests/physics.mjs](tests/physics.mjs)、規則と保存の検査は [tests/run.mjs](tests/run.mjs) から読み込む。

### 依頼35　刃先が通る範囲、溝と横こぼれ

既存の採掘ローバーの駆動輪、アーム、バケット、送りねじ、可動荷台を使用する。初便または補給便で届いた機体と現地で組んだ機体が同じ計算を使う。操縦、行き先指示、記録した往復の走行掘削に共通。手動でバケットを下げたまま走れば満載の後も土を押しのける。自動掘削では満載を検出すると上げ始める。1 tick の最後の余りも地表へ戻す。過去の採掘地点を使う静止したアームの往復と、遠隔の手首操作は従来の各作業モデルを使う。

- 寸法は `assemblies.scoopAt`、`hardware.arm`、`hardware.bucket` と整地モデルに従う。肩から手首までの水平成分は前 0.47 m、横 0.02 m。長さ 0.40 m のリンク 2 本が伸びきったとき、刃先の車体座標の高さは 0.635 − √(0.8² − 0.47² − 0.02²) − 0.125 ≈ −0.13707 m。6 輪の接地点に合わせた傾斜と沈下を加えて刃の下限を得る。横滑り、刃のたわみ、車体傾斜による水平投影の短縮は省略。前 0.88 m、右 0.11 m を刃の中心とする。
- **仮定**として幅 0.60 m の刃を、既存の地形格子と同じ幅 0.10 m の 6 区間に分ける。各区間の中央の地表高から刃の横傾斜を引き、最高点から切込量を引いた高さと腕の下限のうち高い方を取る。各区間でその高さを超える部分だけを切る。切り込みは最大 0.15 m。刃が届かない空隙、舗装・建物の床、測量範囲外の区間は 0 m。姿勢は 30 Hz の準静的近似で、切り込み中の手首サーボの応答遅れは別に解かない。
- 砂のかさ密度 1,500 kg/m³、受働土圧、車輪のせん断力、転がり抵抗、摩耗、電圧は既存の `physics.mjs` と依頼33に従う。既存の成分境界 `MIX_DEPTH`（0.15 m）より下で地盤が硬くなると**仮定**。各切削面で、掘る前の地山からの深さを h m とすると抵抗倍率は max(1, h / 0.15)。これは岩盤の実測値ではない。試行スリップの送り速度は整地速度 × 走行指令の比率 × 給電率。駆動余力を接触範囲の最大倍率で割って受働土圧式を逆算し、切込量を得る。実際の走行には 6 区間それぞれの切込深さに応じた受働土圧とその区間の倍率を使う。浅い切込みでも空転や急坂で進めなければ掘れない。
- 各区間で体積は「0.10 m × 切込深さ × 実際に前進した距離」。上限は送りねじの既存の質量流量を満たすよう前進速度にかける。各区間の掃引中央点から地形の双線形補間と同じ重みで 4 格子点を下げる。格子点 1 個で 0.01 m² × 高さの体積なので 4 点の体積減少の合計が掃引体積に等しい。高さを変えた箇所は整地と同じく踏み固めの記録を消す。層ごとの鉄、イルメナイト、氷を採取位置と深さで重み付けする。運搬量の上限は 200 kg。あふれた質量は左右半分ずつ、刃幅の 3/4 だけ中心から横へずらして、刃幅の半分の半径に既存の余弦分布で戻す**仮定**。横こぼれと荷台からの落下によるこぼれは別々に保存する。
- 刃が 0.10 m 進むごとに、刃の中心から 0.30 m 後方、前後左右各 0.60 m 以内の格子を一巡する。乱れた土と隣接点の高低差が 0.10 × tan(35°) ≈ 0.07002 m を超えた分の半分を高い方から低い方に移す。舗装は除外。既存の内部摩擦角を崩れの目安とする**仮定**で、全域の安息角への収束、粘着による急な壁、粒子の運動や移動後の組成は解かない。荷を降ろすときは既存の 144 粒群で放物線とホッパー開口の交差を判定し、外れた質量を実際の落下地点で地盤に戻す。入った砂はホッパーの在庫と表示に反映する。
- 走行用モーターは最大 500 W、制御器は 60 W、刃と送りねじは 100 W。入門と標準は既存の基地電源近似、車載電池を有効にした場合は基地で充電した電力を使う。損失の局所温度は未計算。掘削中は自分で作った溝を避けるために自分の経路を書き換え続けない。障害物との接触と車輪の力学は毎 tick 判定する。
- 保存 31 では地形の行幅を 32,768 から 524,288 に増やした。±12.5 km 四方の測量格子を東北座標へ回転した四隅（最大で約 17.68 km）も 10 cm ごとに区別できる。版 30 以前からの読込時には標高差、接地圧、整地、通行回数と各車の直前の通行格子を新しい番地に変換する。格子間隔、質量、標高は変えない。刃先の実効深さ、手首の高さ、前回の土の崩れ計算からの距離と累計の横こぼれも機体と一緒に残る。


### 測量範囲と地図の標本化


- 地形の出典は既存の LRO / LOLA LDEM_875S_20M。着陸点 A の既存の経度を λ、局所の東・北を x, y とし、元の測量格子の座標は u = x cos λ + y sin λ、v = x sin λ − y cos λ。|u|, |v| がともに 12,500 m 以内です。これは従来の射出設備の測量判定と同じです。地図の北と測量範囲の辺には角度があります。入力欄の ±17,678 m は 12,500√2 の切り上げで、走行の許否は測量座標で判定します。測量外へ指示したとき、最寄りの縁へ目的地を動かすことはありません。
- 走行では緯度や進捗に関係なく、従来の車輪・速度・熱・電力・通信の設定を使います。旧版で南側だけにあった走行枠を外し、着陸船の周囲を走れます。格納庫は既存の南側の壁と扉を使います。着陸船の平面とローバー幅をまとめて X = −8.8 ～ +0.75 m、Y = −2.04 ～ +2.04 m の中心進入不可範囲に近似する**仮定**です。壁に当たったときは空いている軸の移動分だけを残します。格納庫の壁を越えて座標を押し出しません。北側でも岩の小片は従来の光学模様であり、物体を新設して進行を妨げてはいません。
- 経路探索の解像度は**仮定**です。基地付近の短距離は従来の 0.5 m 格子。900 m を超える経路では、基地と目標のどちらからも各軸の最大距離で 24 m 超なら 8 m、160 m 以上なら 32 m の格子へ合流します。長い辺でも東西・南北の一歩がそれぞれ 0.5 m 以下になるよう再分割し、全ての小区間で 20% 以下の勾配と障害物を検査します。探索上限は長距離 42,000 点、通常 120,000 点。最短経路や、到達できる全地点への一度の指示での経路発見は保証しません。細い迂回路がある場合、途中の地点を別途指示できます。手動走行の力学は格子探索から独立しています。
- 従来の走行枠だけを根拠に断っていた整地、現地の建物、居住設備、線状設備、故障車のそばへの移動、船外活動を同じ測量範囲に広げました。建設は現地の支持・部品・作業者・搬送が必要です。補給船の着陸候補、衝突実験、送電ケーブル長、設備ごとの作業条件は別の判定です。旧検査で北側 Y = 0 を拒否していた 6 区画の設計図は、測量内でも急な地面で脚が届かず設置できません。測量範囲外の拒否も引き続き検査します。
- 遠方では既存の 150 m 間隔、東西南北各 ±1.2 km の地平線表の最端局からでは観測位置がずれます。その外では、既存の 2 km 以内の可変地形の光線に、2 km 以遠から測量端までの DEM 断面をつなぎます。標高差を h、距離を d、既存の月半径を R とした最大傾き h/d − d/(2R) は旧式と同じです。サンプル間隔は 20 m 格子で 10 m、200 m 格子で 100 m の**仮定**です。最大 36 km は測量域の対角線の切り上げ。範囲外の山の遮光は未計算です。
- 地図表現上の**仮定**として、地形の起伏は北西からの陰影、現在の日照は別の青みで重ねます。小地図 192²、広域 550² の高さを採り、日照は地表上 2 cm で 11²、17² 点の太陽可視率を補間します。可視率は 120 秒ごと、または地形編集・画面移動時に更新します。表示直後は 56² または 108² の高さと基地の明るさで描き、地形と照射の計算が済むと置き換えます。等高線の間隔は縮尺に合わせて 0.25 ～ 250 m。勾配色は 15.5 ～ 28% を連続的に変化させます。地図の色は車輪計算に入力しません。永久影は既存の 10 m 格子内の判定、日照の長い尾根はその中の年間日照率最大の点です。全域の永久影や氷の観測分布を補ってはいません。


### 航路図と音声の発声判定

* 映像で射台との間隔を識別するため、高度 20 m を確認のしきい値とした。これは音声のための**仮定**。機体の離昇時刻、燃焼時間、燃料、速度や工場の時計には影響しない。ほかの場面の境界は既存の初便の計算とカメラに従う。
* [航路図](logs/35/flight/cruise.png)は選んだ打ち上げ機と積荷の軌道を、カメラ時刻の 1/8 秒ごとと接地時に標本化する。間隔は表示上の**仮定**。現在位置は毎回、その時点の映像と同じ解を直接使う。黄の丸が機体、青の実線が飛んできた経路、白の破線がこれからの経路。経過時間は打ち上げを原点にした飛行の計算時刻。
* 機体から地球・月の中心へのベクトルをそれぞれ e、m とする。両中心間の距離 D は 384,400 km、月軌道の単位法線を n とする。横軸 u = (m − e)/D、縦軸 v = n × u とし、機体を (−e・u/D, −e・v/D) に描く。地球と月をそれぞれ (0, 0)、(1, 0) に保つ回転座標。軌道面からのずれは図の奥行きに隠れる。天体の記号は読みやすく拡大した。数値欄の距離は三次元で測り、|e| − 地球半径 と |m| − 月半径 を使う。半径と両中心間距離の出典は [従来の軌道モデル](#trajectory-and-rendering-limits)。
* [降下図](logs/35/flight/braking.png)は計算した高度と、着陸点に至る子午線に沿った地表距離 R(θ着陸 − θ) を別々の縮尺で示す。R は月半径。横の灰色線が基準月面、右端の水色線が着陸点。降下軌道への投入、減速噴射、[近距離のカメラ](logs/35/flight/down.png)、[鉛直降下](logs/35/flight/land.png)で表示範囲を切り替える。最終区間では地表距離 0 m。高度が引き渡し時の 8.6 m から h に変われば、e、m ともに (8.6 − h) × 現地の上向き単位ベクトルを足す。画面の低い横長端末では降下時に詳細図と距離を優先する。
* [手計算](tests/flight35-physics.mjs)で投影、天体表面からの距離、子午線の弧長、接地直前のベクトルを確認。月面工場のセーブデータには航路図や発声状態を加えない。

## 依頼36　周辺の調査とローバーの電源

- [月面の案内](src/region.mjs)は従来の地図上の地点に加え、東・北の順で (−1, 650) m、(0, 200) m、(200, 360) m を表示する。最初の点は依頼35で走った北の地点。後の二点は、着陸時に日が当たり基地を見通せる比較的暖かな地面と、自動走行できる傾斜地の例を [LOLA の既存地形](tools/terrain/README.md) から選んだ。表示範囲は尾根と同じ 200 m。選点と縮尺は比較用の**仮定**。特産物、到達による効果、走行制限は追加しない。案内を開くと、現在の [地表の計算](src/atlas-route.mjs) を用いる。地球の報告に含まれない現地の数値と見通しは表示しない。
- **旧仕様（依頼37で終了）** [依頼12の採用表](logs/astra12.report.md)どおり、入門と標準で車載電池を省略すると、距離によらず機体の負荷を基地の電力に計上する。ケーブルや無線送電の物理を含まない**仮定**。現実または個別設定で車載電池が有効な場合の容量 1.2 kWh、充電器入力 0.5 kW、効率 90% も既存の**仮定**。充電、補機、組立所要量、保存版 31 に変更なし。[比較と実走](docs/range36.md)は初便の設定だけで両者を比較した。検査は [地点と観測範囲](tests/region36.mjs)、[30 分の手計算](tests/physics.mjs)、[往復・建設](tests/range36.mjs)、[機体間の中継](tests/relay36.mjs)。

## 依頼36　刃から荷台へ移る砂と、残る地形

地面の標高、砂の量、傾斜の判定、電力供給と保存版31は依頼35と同じ。[格子](src/ground-grid.mjs)は注視点付近で東西・南北ともに中心から13 mまで、物理と同じ10 cm間隔。描画頂点の標高は元の地形に同じ符号付き高低差を足す。格子間は地表の計算が双線形補間、画面が三角形の線形補間。遠景まで10 cm分解能で測れるわけではない。

- [地面の色](src/view.mjs)は、地表変化を日陰でも区別するための**仮定**。高さの変化0～4 cmで元の小石の模様を弱める。低下量0.1、1.8、4.6 cmで縁の反射の強さを0、1、0へ、2～7.8 cmで底の暗さを増す。盛り土は上昇量0～3.5 cmで明るい砂の色へ移す。赤・緑・青の相対反射の倍率は縁 (1.62, 1.43, 1.22)、底 (0.27, 0.34, 0.42)、盛り土 (1.84, 1.56, 1.29)。わだちは従来の最大接地圧の補間値で反射を最大66%弱める。輪跡だけで地盤の標高を下げない。発光や架空の影は加えない。実測の分光反射率や経時変化は扱っていない。
- [刃先の盛り上がり](src/scoop-view.mjs)は、掘って車に取り込んだ砂が刃を通る瞬間を示す**仮定**。依頼33の刃と送りねじ、荷台手前のローラーを同じ100 Wの工具で回す。初便、補給便、月産の機体で機構は共通。工具の放熱は従来どおり分離しない。切込深さ d、現在の積載量 m kg、積載限度200 kgに対し、送りの途中として見せる量の上限 A は切削時に min(m, 200 − m)、切削していないときは0。開始時・満載間際の流れを細くするための表示上の近似。幅0.56 m、前後0.08 mの三角柱を手首から下10.5 cmの刃に載せる。既存のかさ密度1,500 kg/m³で高さ1 m当たり33.6 kg。平均高さ h = min(1.6 d, A / 33.6) m、刃の質量は33.6 h kg、筒・ローラーには A の残りから最大5 kgを表示し、それ以外を荷台の山に回す。採掘量と車体質量に二重に加えない。
- 山の表面とねじの動きも表示上の**仮定**。積載量5 kgごとに1周期として、その途中の角度を φ、幅を24分割した i 番目の位置を θ = 2π i / 24 とする。稜線の高さは h × (1 − 0.18 cos θ + 0.10 sin(3θ + φ) + 0.04 sin(7θ + φ))。各波が幅内で整数周期になり体積を保つ。伸縮部は既存の半径45～52 mmの中に3巻き、曲管は半径48 mmで2巻き。荷台入口の既存の半径35 mmのローラーは幅120 mmの帯に厚さ3 mmの砂を表示。筒の中を透かして見せる部分の配色、ねじと補強材の見た目は [描画コード](src/scoop-view.mjs) の仮定で、個々の砂粒の滞留時間や実機の回転数を表さない。
- [地図](src/atlas.mjs)は同じ10 cm格子の増減を示す。地面を掘った跡は暗褐色、盛り土は橙。最小記号幅1.5 px、塗りの重なり0.5 px、輪郭の余白1 px、拡大時の短辺10 mは視認性のための**仮定**。色は増減の区別に使い、変化量はカーソル地点での実際の補間値を0.1 cm単位で示す。観測されていない地球側の地表には表示しない。拡大しても移動命令やカメラ操作は出ない。
- [手計算](tests/physics.mjs)と[格子・体積・保存の検査](tests/surface36.mjs)、[同じ視点の比較](docs/surface36.md)を参照。

### 依頼36　建設位置と所要時間の表示

- [平面図](src/map-view.mjs)では従来の描き方に合わせてフレーム上面の高さで位置を決める。その高さにおける基地の原点の画面位置を引いたマウス座標を (u, v)、基地で東と北に 1 m 進むときの画面の変化を (a, c)、(b, d) とする。傾きも含めた逆変換は x = (d u − b v) / (a d − b c)、y = (a v − c u) / (a d − b c)。分母が 0 の場合は候補にしない。基地の移動、部材の大きさや向きには影響しない。

- [見本の位置](src/construction.mjs)は画面操作用の**仮定**。カメラの視線を現在の基地の傾いた座標系へ逆変換する。始点 o、方向 d に対し、フレーム上面または新しい部材の高さの半分だけ下げた面 z までの係数 t = (z − o.z) / d.z。平行または t が負なら候補にしない。交点 (o.x + t d.x, o.y + t d.y) からの水平距離が最も短い中心を選ぶ。対象は既存フレームの東西南北にある従来の 1 m 間隔の接続先。設備は既存フレーム上。上下方向は詳細で選ぶ。同距離では選んでいたフレームを優先する。0.76 m は 1 m 正方形の中心から角までの約 0.71 m に少し余裕を取った入力の**仮定**。接合の許容誤差ではない。離れた赤い見本は部材を作らず設置命令も送らない。
- 表示する時間は [従来の見積もり](src/timing.mjs)の定格焼結秒数と搬送・取り付け秒数の和。帰り、前の仕事の終了待ち、通信や今後の電源状態の変化は含まない。入荷した設備をそのまま取り付ける場合は焼結時間 0。表示する焼結炉と結合ロボットの電力は各段階の負荷。[各段階の電源予測](src/energy-ui.mjs)で現在の発電・蓄電・配電と比較する。給電停止や構造上の危険は警告に留め、勝手に電源・運転・形状を変更しない。
- 位置と担当を決めた後は既存の [見積もりと施工](src/sim.mjs) に従う。担当を「自動」にすると従来の推薦を使い、推薦先が動けずもう一方が使えるときだけ交替する。資材の予約、実際の焼結、消費電力、発熱、レール上の運搬、強度、接合は従来と同じ。手計算は [physics.mjs](tests/physics.mjs)、規則は [construction36.mjs](tests/construction36.mjs)。保存する世界は版 31 のまま。説明の再生待ちは画面側の設定に保存し、物理時計には影響しない。

## 依頼37　採掘ローバーの構成と車載電力（保存版32）

ここからは全現実度に適用。依頼12・36の距離制限のない給電と、車載電池を省く選択を廃止した。[構成の探索、経路別実測、移行](docs/rover37.md)と[車体、荷台、給電線の寸法と描画の仮定](docs/rover37-view.md)を参照。

### 比較対象と部品表

依頼主から提供された NASA の公表値を転記した。VIPER は月の南極向けで、側面3枚、1枚あたり320 W、後ろの角から2枚に当たると最大約450 W、寿命初期・0 ℃で電池5,420 Wh、走行時約450 kg、打ち上げ時490 kg、暗所で最小電力なら約50時間。[NASA IAC 2024](https://ntrs.nasa.gov/api/citations/20240010794/downloads/20240818%20VIPER%20Manuscript%20IAC%202024.pdf)、[NASA LSIC 2024](https://ntrs.nasa.gov/api/citations/20240013903/downloads/LSIC_2024-Tech%20Infusion_Panel-VIPER_Mob-HW.pdf)、[NASA VIPER in depth](https://science.nasa.gov/mission/viper/in-depth)。この世界の機種は貨物用に独自に設計したもので、VIPER の重量・耐寒試験を外挿していない。

以下の設計値、質量・価格の配分、調達区分、制御しきい値はすべて**仮定**。中央の寸法・定格と工場の単価は従来の180 kg機が基準。[機種の計算](src/rover.mjs)で派生値を作り、注文と保存には選択項目だけを持つ。

| 車体 | 寸法倍率 | 荷台上限 kg | 焼結材 kg | 走行系の基本部品 kg | 梱包 m³ |
|---|---:|---:|---:|---:|---:|
| 小 | 0.875 | 150 | 45 | 39 | 0.9 |
| 中 | 1 | 200 | 60 | 50 | 1.2 |
| 大 | 1.125 | 300 | 85 | 65 | 1.6 |

- 車輪数は既存の6。直径0.32 m、幅0.144 m、入門の周速1.5 m/sと旋回速度1.8 rad/s、低速の周速0.18 m/sに寸法倍率を掛ける。低速の旋回は周速÷0.6 m。長手方向の接地点と左右輪の間隔は既設の昇降機とレーンに合わせて固定。荷台は100〜300 kgを50 kg刻み。バケットは幅0、0.4、0.6、0.8 m、深さ上限0.15 m。幅0は掘削・整地不可。腕は荷役、据え付け、救援用で、刃と荷台の傾動は専用機構。駆動定格300、500、800 Wから選ぶ。
- 基本部品に、荷台容量÷20 kg、刃幅1 mあたり20 kg、電池200 Wh/kg、太陽電池5 kg/m²、追尾機構4 kg、定格50 Wあたり1 kg、中継3 kg、カメラ2 kg、照明1 kg、保温2 kg、腕18 kgを加え、0.1 kg刻みに丸める。電池は0.6、1.2、2.4、5.42 kWh。既定は焼結材60 kgと部品120 kg。地球で完成させた場合の価格は各料金表の180 kg機価格×機体質量÷180。輸送費と上限はその質量・体積で別途計算。
- 月の組立機では開始時に焼結材と交換部品を実際に引き当てる。部品は地球からの予備品を質量で管理し、セル、センサー、電装品まで必要な組合せで梱包されたと仮定。品目別在庫はこの組立機では区別しない。従来の48 MJを焼結材の加工24 MJと部品取付24 MJに二等分し、各量に比例させる。総仕事 MJ は焼結材 kg×0.4＋部品 kg×0.2＋容量 kWh×3.6÷0.90。既定52.8 MJ、遠出88.3 MJ、運搬71.6 MJ。既存の組立ラインの実効電力で積算。完成後も出口が空くまで待つ。
- 別系統の金属工場の月産機は210 kgの固定設計を維持。部品表の輸入パック8 kgに蓄電セル6 kgと薄い発電セル2 kg、現地加工する構体に支持板4 kgを含め、合計6 kgの太陽電池を取り付ける仮定。電池式レール台車に同じパックを使う場合、発電セルは収納状態のまま。結合ロボットは電路付きレールの接点から給電。補給場の土手は各地点200 kgを4か所に運び、荷台が小さければ同じ地点を分割往復する。連絡通路と枠120 kgは一括搬送。

### 走行、光、電力

- 質量は車体・搭載品・荷の合計。走行は既存の車輪と砂、斜面の重力、転がり抵抗、すべり、摩耗、土の移動を30 Hzで解く。予測は各輪荷重 W = mg cosθ / 6、要求推力 F = Rc + W tanθ とし、車輪の剪断力 H(s) = F のすべり s を18回の二分法で求める。周速 u は定格周速と ηP / max(60 N,6F) の小さい方にカメラによる速度率を掛ける。通常の効率ηは0.8。速度 u − s max(u,0.15 m/s)、駆動入力 6 max(0,F) u / η。下りで回生はしない。接地圧 W/(bL)。表示する限界勾配は満載・未整地で H(1) = F の勾配を0〜1から18回の二分法で求める。既存の経路探索は勾配20%を上限とする。運転中の加減速、切削と車体の接触は実走でのみ扱う。
- 太陽電池は1枚0.2、0.4、0.6 m²。側面1枚は後面、2枚は左右、3枚は後面と左右。上向きと追尾マストは各1枚。受光中心は順に地表上0.85、1.4、1.9 m。太陽の単位方向を車体の方位と6点の接地面の傾きで変換する。発電 W = 1361 W/m² × 0.30 × 1枚の面積 × Σ max(0,面法線・太陽方向) × 太陽の見える割合 × exp(−τ)。日射定数は既存値、効率は基地の追尾パネルと同じ**仮定**。追尾は正対、作動に発電のうち最大8 Wを使う。マストと上向きパネルは格納時0。地形の地平線と太陽の円盤を既存の日照計算で調べ、座標は0.5 m刻み、永久影と屋内は0。太陽方向は走行中30 Hz、停止時は通常60秒以下の区間の中点。隣の機体による遮蔽とパネル相互の影は省略。
- τは既存の車体前後の付着光学深さの平均とする**仮定**。予測でも滑走距離 |su|Δt と沈み込みから既存の車輪の砂量を求め、後端の付着係数3と前後平均1/2を適用する。舗装上の係数0.1。予測経路は往路の折れ線を逆に戻り、往路は現荷重、復路は満載。各辺を4 m以下に等分、長い辺は最大64区間で近似し、区間ごとに勾配、路面、進行方向、見込時刻の影と発電、照明、保温、駆動を積算する。表示は各行程の出発時からの最大累積不足量。日なたの余剰は空き容量まで、途中で不足すればその後の発電で打ち消さない。掘削、発進、方向転換、荷役、待ち時間は含まない。
- 制御器の既定60 Wから、中継なしで3 W、カメラなしで5 Wを引く。基本アンテナで自車の通信は可能。カメラを外すと撮像不可、走行等は既存の暗所相当の速度率0.5。前照灯・作業灯は各15 W。走行・作業中の保温は既存の0.45 max(0,140−T) Wと建物の断熱係数を使用。取り外した場合は加熱しない。電池の低温容量曲線、凍結故障、劣化、休眠時漏電は省略。構成画面は日陰80 K、満充電、走行は満載で前照灯を連動設定とし、日陰で照明がなければ車輪の周速を半分にする。暗所待機は荷待ちで制御と保温を継続し照明を消した条件。機器を切って休眠した車両の消費は0 W。
- 車外の基地電源を使えるのはホッパー前 (−2.7, −2.38) mの半径1.12 m以内で接続条件を満たした停車中のみ。作業と充電を切り替え、入力最大0.5 kWを回路の配分に従って使う。電池の充電効率90%、放電効率95%は**仮定**。車載発電から追尾と現地の負荷を引き、余剰電力×0.90、または不足電力÷0.95を積算する。満充電では余剰を捨てる。損失は機体・端子付近に放熱する。電池切れ時は停止。現地充電は腕と接続線のある支援車が接近して作業し、支援車側に0.5 kWと制御等の消費、受け手に最大0.45 kWを計上。接続時に残量25%までの不足量から通電時間を決める。受け手自身の発電・消費によって終了時残量は変わる。
- 20%で機体番号つきの警告を1回出し、25%を超えると再び有効。自動退避は1台ずつ切替。繰り返し・自動採掘・貨物の運搬では20%を目安とし、残量80%未満で新しい経路を走り始める際も往復の不足を調べる。空いていて届くドックを優先。届かず現在地の発電が60 W未満なら、半径2、5、10 mの順で8方位を調べ、通行可能で60 Wを超える地点がある最初の円から最大出力の地点を選ぶ。候補がなければその場で停止して待つ。休眠時も明示的な照明・カメラの電力は使う。原則80%で中断した行程を再開。荷降ろし待ちでドックが空いたら残量がある限り先に荷を届ける。経路が塞がれた場合や永久影で救援が必要な場合はプレイヤーが指示する。手動走行は予測にかかわらず指示できる。
- 版31の移行では既存車を既定構成にし、残量が記録されていれば引き継ぎ、記録がなければ満充電とする。計算途中の区間を保存時刻から再計算し、地形、在庫、仕事、支払いを引き継ぐ。既存の機体の代金や部材を再請求しない。受注済みの旧便にも既定構成を適用。検査は [手計算](tests/physics.mjs)、[実走と移行](tests/rover37.mjs)、[組立](tests/rover37-config.mjs)、[荷物の上限](tests/rover37-limits.mjs)、[操作と警報](tests/hud37.mjs) で行う。

### 版32の保存容量

[保存処理](src/save.mjs)では、これまで通りまず通常のJSONを書き、ブラウザーが容量不足を返した場合だけ短縮する。版31の実際の53件達成時の保存は3,686,078文字あり、元の保存を残すと従来の2文字ずつの短縮ではこの環境の保存欄に収まらなかった。このため版32では、数値や区切りなど頻出する32種の文字が3つ続く場合に限り、各文字の5ビットの番号を順に並べ、UTF-16の空き範囲16,640〜49,407に1単位で保存する。それ以外は従来通りで、旧版の2文字ずつの短縮、非ASCII、混在する文字を読み戻せる。文字の番号と範囲は符号化のための実装上の選択。世界の数値と時刻は丸めない。[旧版と新版の往復検査](tests/save31.mjs)と[Chromeでの移行](tests/rover37-migration.py)を参照。

## 依頼38　休眠中の電力と低温故障、1 台ずつの設計（保存版33）

全現実度の採掘ローバーに適用する。依頼37の「休眠 0 W」「凍結故障は省略」「暗所で起動したまま荷待ち」の記述をここで更新する。結合ロボットと基地設備の熱設計は変更しない。[手計算](tests/physics.mjs)、[実走](tests/rover38.mjs)、[操作と比較の結果](docs/rover38.md)も参照。

### 熱と電力の収支

- **仮定**　起こす指令を受ける受信機と時計で 8 W。機体の電池から駆動回路を通さずに取る。駆動を切っても、また基地が倒れてもこの回路は残る。標準の制御器 60 W の一部が常時動く想定で、走行・作業・カメラ使用時は既存の制御電力に含める。比較用に上記 [NASA IAC 2024](https://ntrs.nasa.gov/api/citations/20240010794/downloads/20240818%20VIPER%20Manuscript%20IAC%202024.pdf) 等の VIPER の数字から 5,420 Wh ÷ 約 50 h ≈ 108 W。これは約 450 kg 機の暗所での総平均に相当し、受信機の測定値は分からない。
- **仮定**　中型の機体内部を囲う断熱箱を 1.00 m × 0.60 m × 0.25 m とみなす。車輪内側の車体と荷台の寸法に合わせた等価寸法。太陽電池、荷、車輪には断熱材を巻かない。六面で 2(0.60 + 0.25 + 0.15) = 2 m²。外形倍率の二乗に比例し、小型 1.53125、中型 2、大型 2.53125 m²。機体、電池、制御器、搭載機器を同温の 1 個の熱容量 C とする。荷を除いた製造時質量（別系統の金属工場製はその実機質量）× 既存の BLOCK.cp = 900 J/(kg K)。既定 162,000 J/K。部品や荷との熱交換は区別しない。
- **仮定**　内部の設定・初期温度は既存の [heater](src/physics.mjs) と同じ 293 K。地球製は出荷元で温調し、月面組立は焼結と取り付けの熱が残る状態で引き渡す初期条件。輸送中の熱履歴と組立中の熱の取り分は追跡しない。電池の初期充電は依頼37のまま。地表温度 S は既存の groundTemperature による。場所は 0.5 m、時刻は 60 秒刻みで日照、永久影、屋内を調べる。光を電池に入れる太陽電池の受光位置と地面の温度を決める位置は異なる。
- 内部温度 T、面積 A、既存の建物の熱損失倍率 b（屋外 1）に対し、外向きの熱流 Q = b × (heater(S,A,T) − heater(T,A,S)) = b × 0.03 σ A (T⁴ − S⁴) W。σ は既存値 5.670374 × 10⁻⁸ W/(m² K⁴)。**仮定**　放射の相手を地表とみなし、地面の方が高温なら符号を逆にして受熱する。筐体が直射を吸収する項や走行・電子機器の廃熱回収は加えない。太陽電池の余剰を無条件に熱へ回すこともない。
- **仮定**　保温ありの休眠中、T ≤ 293 K で要求する電力は max(0, Q + min(heater(0,A,293), C(293 − T) / 60 s)) W。平衡では損失の補充分。温め直すときの追加出力は、設計温度で放射先が 0 K のときの損失相当（中型約 25.075 W）を上限とし、温度の次の標本までに必要な熱を超えない。T > 293 K または保温なしなら 0 W。走行・作業は従来どおり b × 0.45 max(0,140 − S) W のみ。電力を受けた分だけ熱になり、照明は別負荷。実際の加熱電力 H、整備中の外部入熱 U に対し ΔT = (H + U − Q) Δt / C。区間の開始値から毎回計算し、放電終了と各下限で区間を分割する。設定温度への復帰では地表が 293 K 以下のときに上振れを抑える。
- [配電](src/power.mjs)と[電池](src/realism.mjs)は依頼37の効率を使用。太陽電池から追尾電力と消費を引き、余剰を 90% で充電、不足を 95% で放電する。電池が空で光が弱いときは受けられる電力の割合だけ稼働する。0 W なら停止して自然に冷える。ドックは給電可能な割合の待機・保温を基地から取り、満充電未満なら充電器も使う。満充電でも待機・保温は配電負荷。ドックの給電不足や駆動回路の遮断中には車載発電と電池が待機・保温を負担する。
- 停車の目安は照明・カメラを切り、現在の地表温度、日照、方位、砂、遮蔽が続くとして、D = 8 W + 293 K の保温 + 追尾電力 − 発電、時間 = 残量 kWh × 1,000 × 0.95 / D。D ≤ 0 またはドックの給電が十分なら「減りません」。構成は新品満充電で見積もり、暗所の比較は 78 K。行き先は往路の末端の残量、時刻、方向と付着量を使う。充電可能な時間帯の変化、再加温、故障、退避、帰りの分は滞在時間に含めない。休眠中も 20% の警告と 25% 超の再通知条件を使う。自動退避が入なら既存のドック・日なた探索を行う。手動の運転や回路の遮断を勝手に取り消さない。

### 故障と整備

- **仮定**　233 K 未満になった電池は等容量 2 系統のうち 1 系統を切り離し、使える容量が半分になる。残量は新しい上限までに制限し、超過分は故障した側から取り出せない。193 K 未満で制御基板が故障して走れなくなる。基板は電池より低温まで耐える設定とした。いずれも機種の実測値や安全限界を示すものではない。低温にいる間は同じ故障を重ねない。日なたで温まっても故障は残る。低温に応じた一時的な容量曲線は未採用。
- **仮定**　[交換作業](src/maintenance.mjs)は、保守用の腕と接触加熱工具を使用する。倉庫から持つのは依頼37の 200 Wh/kg で換算した故障系統のセルと、基板も壊れたときは既存の基板 2 kg。例として 1.2 kWh 機は 3 kg、基板込み 5 kg。地球から着いた既存の交換部品在庫を使う。腕のある車両が取りに行って現地へ運ぶか、基地の結合ロボットが届く場所で作業する。従来の部品交換と同じ 4 動作に取出し 1 動作を加える。外した分は作業場所の廃材。回収できる電気は増えない。
- **仮定**　取り付け前に 234 K（電池の下限より 1 K 高く、次の冷却でただちに再故障しにくい値）まで温める。支援車は機体の駆動定格 300、500、800 W、結合ロボットは通常作業時の 300 W を工具に振り向け、稼働率を掛ける（上限 1）。接触による伝熱効率を 100% と置いた上限見積もり。給電が途絶えると加温も止まる。現地充電や牽引は別の指令。

### 便の内訳と移行

[初便と補給便](docs/rover38-config.md)には積んだ順に構成を記録し、質量・容積・代金を個別に合計する。追加時は既定、同じ構成の追加はその機体の複製、減らすときは末尾から。着陸後に降ろした機体と船内に残る機体の構成を区別する。月面の組立設定は別。既定は 180 kg のまま。近場は 177 kg、遠出・氷取りは 198.1 kg、運搬は 210 kg に更新した。[比較条件と全件の結果](docs/rover38-search.md)を参照。

版33では機内温度、低温故障、計算途中の熱収支と便内の個別設計を保存する。版32は旧便の共通構成を各機に適用し、機体の残量・設計・自動退避設定はそのまま、過去の熱履歴はないため 293 K で再開する**仮定**。未受信の観測も含めて初期化し、進行中だった計算区間だけを保存時刻から計算し直す。休眠していた過去の時間にさかのぼって課金・放電しない。

## 依頼39　リュウグウへの遠征（依頼32の再開、保存版34）

**過去の仕様**　この章は版34での比較記録。形状、密度、自転、試料成分、温度などの札と現地の計算は、後述の依頼40で更新した。往復の軌道や月面の積み出しなど、変更していない条件は引き継ぐ。

「地球」または「運営」から「リュウグウ」へ入る。往路・復路の出発窓は別々に比較できる。各行は探索した候補で、飛べるという保証はない。日付の単位は月面開始からの経過日。プレイヤーが発注・出発時刻と機材を決め、接地、固定、採掘、加熱、帰還を個別に指示する。1 回に運用できるのは 1 組。活動場所はリュウグウの赤道帯だけで、現地で機体を増やしたり基地を造ったりはできない。

「実績あり」は依頼主から提示された探査結果と軌道の概数を指す。以下に記す機材、費用、収率、運用手順と暦の選定はすべて**仮説・仮定**。本節以外の既存定数は依頼 12、15〜18、22〜23、29〜30 と共通。実測の地形ではない。数値の照合はこのモデルに対するもので、実在の便の成立を示さない。

### 太陽を回る往復の軌道と通信

**実績あり**　依頼主が確認したリュウグウの概数を使う。近日点 0.963 au、遠日点 1.416 au、軌道傾斜角 5.9°。両端の平均 a = 1.1895 au と、差を和で割った離心率 e = 0.19042 はそれぞれ約 1.19 au、約 0.19 に対応する。1 au = 149,597,870,700 m は天文単位の定義値。既存の 365.25 日を地球の 1 年 Y とし、1 日は 86,400 秒。ケプラーの第 3 法則で公転は P = Y a^(3/2) = 473.84565 日と約 474 日に合う。平均経度の会合周期は 1/(1/Y − 1/P) = 1,593.72985 日、約 4.36 年。最接近の日や打上げの適期がこの間隔で正確に繰り返すとは限らない。

**仮説・仮定**　暦元は月面開始時。地球は半径 1 au の円を +X から順行し、+Z を黄道北にとる。太陽の重力定数 μ = (2π/Y)² au³ ≈ 1.32717×10²⁰ m³/s² はこの近似から求めた。月は黄道面内の半径 384,400 km の円で、初期経度は月面の太陽と地球の時角差、角速度は 2π/Y と既存の朔望角速度の和。リュウグウの昇交点経度 186°、近日点引数 184°、初期平均近点角 0° は、開始後にも出発候補を比較できるよう選んだ**仮定**。実際の天体暦や西暦の日付とは対応しない。平均近点角 M = 2πt/P、E − e sin E = M を初期値 M から Newton 法 6 回で解く。軌道面での位置 a(cos E − e, √(1−e²) sin E) とその時間微分を近日点・軌道面の向きで 3 次元に回転する。

#### ランベルト解と照合

月心と小惑星中心の指定時刻の太陽中心位置を結ぶ二体問題。順行、追加周回なし。両端の動径長 R, D、弦長 c、半周長 s = (R+D+c)/2 として λ = ±√(1−c/s) は中心角が π を超えるとき負。Lancaster–Blanchard の無次元変数 x を使う。z = 1−x²、y = √(1−λ²z)、所要秒数 Δt に対し

`Δt √(2μ/s³) = [ψ / √|z| − x + λy] / z`

を二分法で解く。楕円では ψ = acos(xy + λz)、双曲線では ψ = asinh((y−λx)√(−z))。放物線の近く |x−1| < 0.05 で η = y−λx、右辺を `(2/3)η³ ₂F₁(3,1,5/2,(1−λ−xη)/2) + 2λη` とする。数値上の**仮定**は級数の定数項に続く 16 項、探索下端 −1、上端を 1 から倍加し 10⁶ を越えても解を挟まなければ除外、二分 48 回。γ = √(μs/2)、ρ = (R−D)/c、u = γ(λy−x)、w = ργ(λy+x)。両端の動径速度は (u−w)/R, (−u−w)/D、順行接線速度は γ√(1−ρ²)(y+λx) を各動径長で割る。太陽半径は既存の見かけの半径から au × sin(0.2666°)。軌道がこの球面に届き、飛行区間で真近点角が 0 を通る解を除く。

飛行中の位置は出発状態から独立に伝播する。R と √(R³/μ) で距離と時間を無次元化し、初速 v、動径初速 b、α = 2−|v|²、z = αχ² とする。楕円なら C = (1−cos√z)/α、S = χ(1−sin√z/√z)/α。双曲線は cosh, sinh と √|z| に替える。|z| < 10⁻⁴ は C/χ² と S/χ³ を z の 3 次まで展開。無次元経過時間 τ = bC + (1−α)S + χ を二分 52 回で解き、位置 (1−C)r₀ + (τ−S)v を得る。表示用に距離や日数を直線補間しない。

飛行中の最低日射の見積もりには、その区間で最も遠い日心距離を使う。ここでは SI 単位に戻し、出発位置 r、速度 v に対し A = 2/|r| − |v|²/μ とする。A が正のとき C = 1−|r|A = e cos E、S = (r·v)√(A/μ) = e sin E。初期の平均近点角を M = atan2(S,C) − S とすれば、M + Δt√(μA³) ≥ π のときは区間内に遠日点があり、最大距離は (1+√(C²+S²))/A。遠日点を通らない区間や双曲線では両端の大きい方になる。

手計算は地球円軌道の速さ V = 29,785.254 m/s、目標も同一平面の円軌道としたホーマン遷移。半径比 r に対し所要日数は 182.625 ((1+r)/2)^(3/2)、両端の速さは U = V√(2r/(1+r)) と U/r。増速を正として U−V と V/√r−U/r をランベルト解と比較した。表は両者が一致した桁までの値で、実際の傾斜軌道・月面発着の所要量は下記の別計算になる。

|r|日数|出発 m/s|到着 m/s|
|---:|---:|---:|---:|
|0.963|177.581|−282.042|−284.713|
|1.190|209.258|1,265.184|1,211.293|
|1.416|242.471|2,462.500|2,256.672|

`tests/ryugu-orbit.mjs` はさらに円・放物線・双曲線各 3 例、往復 32 候補の両端からの伝播（相手の計算位置まで 0.1 m 未満）を検査する。これは数値解どうしの整合精度で、宇宙空間での誘導精度を示さない。

#### 地球・月の接続と出発窓

地球の重力圏は**仮定**として、ランベルト解の月側速度から地球の太陽周回速度を引いた差を地球に対する無限遠速度ベクトルとみなす。復路は無限遠速度と月の公転速度をともに逆にして時間反転で解く。無限遠速度の大きさ V を月位置で地球から外向きの成分 c と直交成分の大きさ s に分け、k = μ地球 / 月軌道半径とする。離心率ベクトルを無限遠と月位置で等置すると、地球双曲線の月位置での横速度は v = (s+√(s²+4k(1−c/V)))/2、動径速度は u = c+ks/(Vv)。横速度は無限遠速度の直交成分と同方向。s = 0 の特異例と、u < 0 かつ近地点が地球半径以下のものを除く。

この速度ベクトルからその時点の月公転速度を引いた大きさを月に対する無限遠速度 W とする。月半径 R、月の重力定数 μ月 とし、月面での瞬発相当は √(W²+2μ月/R)。高度 100 km の月円軌道では K = μ月/(R+100,000 m) として投入・捕獲とも √(W²+2K)−√K。帰りは既存の降下仮定 1,900 m/s を別に加える。小惑星側は太陽周回速度との差ベクトルの大きさで会合・離脱を計算し、局地の脱出速度は軌道補正の範囲とする。地球圏内の飛行時間・位置のずれをこの接続点へまとめ、月近傍の漸近方向への面合わせ、重力圏の重なり、他天体の摂動、有限燃焼時間を省く。実際に必要な噴射量を過小評価し得る。

予測表は指定時刻以降の整数日の 1 会合周期を 16 分割し、各区間で出発 8 日刻み、所要 90〜480 日を 16 日刻みと末端で試す。往路は月面瞬発相当と会合、復路は離脱、捕獲、降下の和を比較する。各区間で小さい候補の周囲を出発刻み 4, 2, 1 日、所要刻み 8, 4, 2, 1 日に狭め、最後の 1 日探索は最大 4 回。刻み・範囲は計算時間のための**仮定**。候補は局所探索で、必要な燃料や上段の制約は実際の構成により変わる。表の候補以外も入力から直接解き直す。例えば 19 日発・386 日間で月円軌道から 2,625.55 m/s、会合に 1,362.54 m/s。1,032 日発・440 日間の復路は離脱 861.46 m/s、捕獲 3,157.72 m/s、降下込みで 5,919.18 m/s。いずれも別枠の補正推進分を除く。

#### 光行時間

各天体と観測点の太陽中心位置の差を正規化して見かけの方向を求める。光行差と信号が届くまでの相対運動は省く。通信の片道は月までの距離 / 299,792,458 m/s。既存無線と同じ光速を使い、距離 d au で min(64,000, 2,048/d²) bit/s と**仮定**。送信の間欠動作を織り込んだ平均ビットレートで、実機のアンテナや符号化方式を根拠にした値ではない。現地から 405 日で 803.68 秒、1,032 日で 1,042.48 秒、4,034 日で 1,205.66 秒。これに送信に必要な時間を加える。

#### 遅れた操作と電源

地球から送るときは依頼 17・18 の地球 → 月の回線を先に通る。月面局は既存の基地基本負荷 1 kW のうちの通信分で遠征回線を兼用する**仮定**。基本負荷に満額の電力がなければ新しい作業計画を送れず、受信中継器に最新 1 件を保留する。復電までは画面・契約に届かない。回線は月からの計画 4,096 bit と機体からの状態 8,192 bit とし、それぞれ光行時間に bit 数 / bit 毎秒を加え、既存の 1/30 秒単位で切り上げる。実際の 3D 画像を伝送する費用は含まない。送受信中のアンテナの遮蔽、太陽との合による雑音、符号誤りや再送までは解いていない。

依頼 30 の三層のうち、遠征先で接触・駆動・反力に反応するのは現地の制御器とチップ。保持、計画の受付可否、工程終了や故障時の停止判定も現地で行う。作業計画を選ぶのは地球または月の操作者。機体は同時に 1 計画の応答を待ち、未固定で切る、高速で接触する、日没をまたいで加熱するといった選択もできる。遠隔の車輪・腕操作はできない。現地の状態変化時と概ね 60 秒ごと、原料がなく固定して待機中は 1,800 秒ごとに報告を送る。次便の坑跡は世界に残し、地球画面に未受信の現地記録や乱数の種を送らない。

予定時刻までの早送りは依頼 3 の刻みを保ち、1,000,000 倍を上限に実行できた時間だけ進める。通常の通知では止まらず、遠征の新しい工程の報告、指令失敗または目標時刻で通常速へ戻る。月面の電力、荷役、劣化、故障、契約はその間も進む。カメラの変更、早送りや保存はランベルト解や日数を変更しない。

入力は開始から 0〜1,000,000 日、片道 60〜730 日の整数日。初期値は次の整数日から 4 日後に遷移、360 日後に離脱、片道各 300 日、帰還燃料 35 kg、射出時は 90 g の操作例で、成立判定とは独立。初期の作業帯は遠征ごとに赤道の 10 区画ずつずらす。これらの範囲や例は**仮定**で、出発窓の自動選択は行わない。

### 機材の出所と輸送

**仮定**　地球からは下表の完成機材を通常の初便・補給便の重量、容積、費用の枠で運ぶ。数値は標準の単価。使用済みチップや庫内に隔離しているチップを装填には使えない。地球製の本体組み込み部品を新たな交換チップとして数えない。

|地球製品|kg|梱包 m³|Cr|役割|
|---|---:|---:|---:|---|
|専用キット|24|0.15|55|脚、姿勢噴射、航法と無線、電池、炉、回収袋、保冷配管と放熱器|
|把持爪|6|0.03|9|岩をつかむ。ばねによる跳躍もこの脚で行う|
|帰還カプセル|8|0.06|32|推進系、冷凍機、巡航電源、誘導、着地脚、密閉槽。輸送時は空|
|補強架台|12|0.04|11|射出時の許容を 30 g から 120 g に上げる。機体に残る|
|計算チップ|0.025|0.002|8|既存の備蓄を 1 個払い出し、消費履歴と線量を引き継ぐ|

月で作る結合ロボット 78 kg は依頼 23 の部品と工程で製造する。「月で次に作る結合ロボットを取り置く」を選んでから完成させると月面設備に据え付ける前に確保できる。射出用に保留済みの同型機も使える。月産太陽電池 28 kg を 1 枚、太陽炉を使う場合は月産反射鏡 19 kg を 1 枚、未設置の新品在庫から引き当てる。装備の有無で質量と現地の挙動が変わる。既存の酸素・水素液化設備で氷から製造した推進剤を酸素 8、水素 1 の質量比で積む。帰還用は 0〜100 kg、姿勢制御用は別に 2 kg。袋、断熱槽、展開式の配管、保冷・計算能力と軽量な帰還系がこの質量で成立するという仮定は楽観的。搭載時の重心、収納容積と耐衝撃性の詳細設計は省く。

#### 月面からの二つの経路

- **着陸機と上段**　空の既存小型機を水素仕様に改装し、空荷分を給油、ホースを回収し、再使用予約を解除しておく。積み込みは実在庫の採掘ローバー 01 が既存の地形経路と腕で乾燥機材、姿勢制御・帰還燃料、上昇増量分の 3 往復。腕付きの機体で、3 回の積み荷がそれぞれ実際の荷台容量に収まることを確認する。各回の荷役は依頼 29 の腕作業単位で積み込み 4、取付 12、腕作動 560 W。車両が停止すれば作業も止まる。比推力 420 秒、月面上昇 1,900 m/s、追加燃料は積載時と空荷時のロケット式の差。月面離陸から高度 100 km の上段まで 3,600 秒と仮定し、着陸機は離陸時に月面の台帳から除く。月面付近の上昇軌跡と軌道上に残る機体の再利用は解かない。
- **マスドライバーと上段**　依頼 29 の 2,600 m/s 設定、加速長 v²/(2g₀ × 指定 g)、制動、蓄電段、搬送・装填、給電と発熱を使う。月面からの脱出と 60,000 km 月心距離までの時間・速さを、建設した線形、地形、故障、実際の散らばりで判定する。支持構造の限界は既存の予測表示。地球から詳細地形を直接読めない場合は、案内路の取付位置と勾配で合流点までの見積もりを出し、現地では実地形で判定する。衝突予測があるときも、見積もりは障害物を除いた軌道。予測された障害物を除去する機能はない。

装填・給電が遅れても別の窓には移らない。射出前の荷と既に済んだ充電を保持し、プレイヤーは新しい日時で上段を再発注できる。充電後の待機中の自己放電は未計算。既存の発射台が装填、射出、台車の制動と回収を行う。地球製上段は月に向かう別便。月での合流準備には依頼 29 の小型便と同じ約 265,431 秒を要し、地球発の失敗、月からの離陸失敗、月への降下失敗には既存の貨物便の確率を使う。受け渡しの許容差は位置 200 km、時間 180 秒、速度 50 m/s。これは航法修正に入れる範囲の**仮定**で、接合部の許容誤差ではない。

#### 推進と電力の収支

乾燥質量と次段以降の燃料を合わせて M、速度増分を V、比推力を I とし、必要な燃料は M × (exp(V/(Ig₀)) − 1)。地球製の上段は既存の曳船と同じ乾燥 100 kg、地球製の貯蔵性化学推進剤、比推力 342 秒、搭載上限 1,800 kg とする。上段が負担するのは投入、修正 50 m/s、会合の和。着陸機経路の投入は月円軌道からの噴射。射出経路では月無限遠速度 W に対する √(W²＋2μ月/60,000,000) と合流点での射出物の速さとの差の絶対値。両ベクトルが平行という有利な**仮定**。方向転換を省くため、射出方位が違う実機にそのまま適用できない。

上段自身を配置する燃料も別に要る。着陸機経路は既存の 927.8964 m/s、射出経路は地球からの月双曲線の同半径での速さと射出物の速さの和を使う。前者の 100 kg ＋ 遷移用燃料を配置噴射後の質量として逆算し、地球出発時の月遷移投入質量は (100 ＋ 遷移用 ＋ 配置用) / 0.996。これを運べる最小の既存打上げ枠の料金に、上段製作 65 Cr と推進剤 0.018 Cr/kg を価格倍率付きで加える。重力圏内の理想化、待機・結合・上段廃棄の詳細を省く影響は残る。

準備中は月の配電盤に遠征用の冷凍機 25 W を追加。月面を離れた後はカプセルの巡航用太陽電池 0.4 m²、効率 20 %、機体姿勢で太陽に正対して P = 1,361 × 0.4 × 0.2 / 距離² W。距離は au。日ごとに中央の時刻を使い、飛行区間外は端点とする。保冷 25 W と航法・通信 8 W に使い、電力の不足割合を時間積分し、準備から航行中までの累積で全停止 48 時間分を超えると保冷喪失。作業用電池は地球で満充電にして輸送し、会合まで切り離す。輸送中の自己放電と機内温度の履歴は省略し、作業用チップは現地まで休止し、往路中の被ばくは受ける。日食、長期の極低温推進剤移送と冷凍機の性能曲線は未検証。この断熱・保冷は専用機器の仮定で、既存の月面貯槽の蒸発率は変更しない。

帰還用の推進剤は月から運んだ量が上限。持ち帰る質量を Q kg として、(8＋Q) × (exp((離脱＋50＋月捕獲＋1,900)/(420g₀))−1) kg。最大積載量はこの式を Q について逆に解き、さらに容器の上限 5 kg を適用。0 g 指定は全量、部分指定では各成分を同じ割合で分ける。過大な指定を自動減量しない。指定時刻に固定できていない場合も離脱できない。充填分だけカプセルに移し、使わない燃料と残りの試料、機体と袋は現地に残す。帰還便に対する現地作業はここまで。月での捕獲と降下は到着時に連続する二つの瞬発にまとめ、燃料を順に引く。現地に残った装置のその後の運転・移動・回収は対象外。

月面の目標はプレイヤーが入力する。初期表示 (−24, −38) m は操作例。既存の着陸範囲と小型機用の傾斜・占有検査に加え、着地点から車両 1.5 m、別便 3 m の間隔を仮定。さらに降下時には容器半径 0.35 m に、船外作業者の 0.25 m または地上の線設備の 0.6 m を加えた占有範囲を使う。道路と埋設管は通れる。帰還出発の報告到着後に宇宙港の発着記録に載り、重複と誘導灯には既存の降下リスクを適用。着地点が塞がっても自動で移さない。帰還した密閉容器は直径・高さ各 0.7 m の占有物。地上の通行、腕、整地、建設と補給機が干渉を調べる。公開課題の炭素には到着した密閉物中の元素量だけを数え、未精製の窒素や炭素を月の生活用在庫には加えない。

### リュウグウの表面と作業

**実績あり**　依頼32で依頼主が確認した試料分析と探査成果による。CI コンドライトに最も近く、基質は蛇紋石とサポナイト。磁鉄鉱、炭酸塩、磁硫鉄鉱を含む。層間水はほぼ失われ、微小空隙率は約 46 %。天体はがれきの集まり（ラブルパイル）である。微小空隙率を天体全体の空隙率や水の回収率に置き換えない。軌道の仮定は [軌道と通信](docs/ryugu-orbit.md)、実走の条件は [依頼39の検証記録](docs/ryugu39.md) を参照。

**仮説・仮定**　次の表の代表値は依頼主の記憶に基づき、範囲は不確かさを見るために仮定した。実測の誤差棒や採掘地点ごとの分布を意味しない。以下の新しい機器、性能、物性、運用値はすべてゲーム上の仮定。実測の地形ではない。

|量|代表値と仮定した幅|
|---|---|
|形状・直径|そろばん玉形、赤道の尾根、直径 900 m（850〜1,000 m）|
|かさ密度|1.19 g/cm³（1.1〜1.3）|
|自転|7.63 h（7.5〜7.8 h）、黄道面に垂直な軸のまわりに逆行|
|表面重力・脱出速度|0.11〜0.15 mm/s² と 0.3〜0.4 m/s を照合用とし、挙動には下の計算値を使う|
|アルベド・表面温度|0.045（0.035〜0.055）、250〜370 K|
|表層|露出した岩塊が多い。作業帯の細粒分は 0〜10 質量 % と想定。人工クレーターの結果から粘着力を 0.5 Pa（0〜1 Pa）と仮定|
|構造水・炭素・窒素・硫黄|原料の 4（2〜7）、3（2〜5）、0.15（0.1〜0.2）、4（2〜6）質量 %。硫黄は独自の仮定|

#### 自転・接触・跳躍

重力場は一様球。G は万有引力定数の常用値 6.67430×10⁻¹¹ m³/(kg s²)。半径 R = 450 m、密度 ρ = 1,190 kg/m³ から μ = 4πGρR³/3 = 30.3165 m³/s²。自転角速度の大きさ ω = 2π/27,468 rad/s。球面で g = μ/R² = 0.14971 mm/s²、赤道の実効値 g − Rω² = 0.12616 mm/s²、慣性系での脱出速度 √(2μ/R) = 0.36707 m/s。赤道自体が 0.10294 m/s で動く。黄道北を北とし、初期区画 i から東向き弧長 x の地点の位相は 2πi/560 ＋ x/R − ωt。作業帯の近傍を平坦とし、起伏による重力異常や軸の歳差は省いた。

会合後は上段と分離し、赤道の同じ場所の上空 20 m を保持する。初期の相対速度を消す噴射は会合分に含む。r を中心距離、m を燃料・回収物込みの質量、u を太陽の天頂方向成分、P を光圧による力とすると、鉛直推力は m(μ/r² − rω²) + Pu。水平は光圧の東・北成分と降下中のコリオリ項を相殺する。推力の大きさ × 秒数 / m を Δv とし、比推力 420 秒、g₀ は既存値、消費は m(1−exp(−Δv/(420g₀)))。月産の酸素・水素 2 kg は姿勢制御専用。尽きると保持力を失い慣性飛行する。

プレイヤーが指定した 0.02 または 1 m/s への加速にも推進剤が要る。鉛直 0.025 m/s までの衝撃はパッドで吸収、それ以上は反発係数 0.5、接線速度を法線速度変化の 0.5 倍まで摩擦で失う。衝突直後に自転込みの速さで脱出を判定する。高速側では鉛直に 0.5 m/s で跳ね返り離脱する。

爪付きの脚はばねを電動で巻く。効率 20 %、蹴り出し速度は東 0.016 m/s、上 0.05 m/s。運動エネルギーをばねの効率 0.20 と放電効率 0.95 で割って電池から引く。慣性系の接線速度 v に対し鉛直加速度は v²/r − μ/r² − Pu/m、単位質量あたりの角運動量 rv の変化率は −rP × 太陽の東成分 / m。東向き弧長速度は R(v/r + ω)。着地・再跳躍まで積分する。例えば開始後 405 日の質量 400 kg の検査機では接地直後の跳躍で 14.571 m の移動に反発込みで 1,373 秒（22 分 53 秒）を要した。南北へのずれ、飛散粒の再衝突、個別の転石との衝突は解かない。

#### 固定・掘削・質量

南側の岩塊の並びを把持する。爪・腕の作動は 120 秒、機械式の掛け金で保持し、解除は電磁石を 10 J で駆動する。電池からは 10 / 0.95 = 10.526 J を取り出す。岩塊の地中部分込みで有効質量 12 t、底面 0.3 m²。追加支持力は押し付け 40 N × 摩擦係数 0.5 と、岩塊の実効重量＋粘着力 × 底面積の小さい方。掘削中、機体の実効重量と光圧を加えて各刻みに比較する。刃の反力は石をこじる 1 N ＋ 粘着力 × 0.06 m² ＋ 質量流量 × 0.5 m/s。例えば 400 kg では自重が約 0.05 N、把持すると支持力約 1.71 N、必要な反力 1.04 N。爪を使わずに切ると支えきれず、余った力が刃の行程 2 cm で行う仕事が機体の離床エネルギーとなり、袋に入る前に離れる。月面の車輪走行やレール移動は使えない。

赤道を 560 区画（約 5 m ずつ）に分け、各区画の腕が届く範囲に 40 kg の回収可能ながれきがあるとする。1 回 20 kg を 1,000 秒で掘り、袋に 90 % を捕まえる。残りは離脱速度を超えて散逸。未回収量も切羽から引く。未処理の袋は 18 kg、処理かすは専用の密閉袋（最大 80 kg）に入れて機体に残す。収量を足すたびに機体質量も変わる。地形画像の個々の小石の移動や、粒ごとの空隙率の違いは省いた。

#### 電力・熱・寿命

**仮定**　地球製の専用装備 24 kg に、地球で満充電にした 1.2 kWh の電池（200 Wh/kg で 6 kg）を含む。巡航中は作業電池を切り離し、自己放電、輸送中の機内温度変化、充電維持に要する微小な電力は省く。航行の電源は帰還カプセルの太陽電池（0.4 m²、20 %）。機体の姿勢で太陽へ正対する仮定。現地では月の基地から給電を受けず、月産翼と装備内の電池で運転する。

**仮定**　航法・通信・待機は採掘ローバーと同じ 8 W を常時消費し、その内数で送信機 50 W を時間率 5 % で使う。作業時は月産結合ロボット固有の制御・センサー負荷と、爪と採掘の軸出力 100 W を実機の効率で割った駆動電力を加える。予熱が要る機種は先に予熱する。帰還用酸素・水素の断熱槽を冷やす専用冷凍機には別に 25 W が必要で、現地で給電が途絶えると運転不能になる。巡航時の不足は既存の累積 48 時間相当の保冷限度を使う。冷凍性能と軽量な放熱器の実現性は未確認。

充放電と保温は [採掘ローバーの共通式](src/rover.mjs) を使う。送電損失を差し引いた発電が負荷を上回れば、上限 500 W までの余剰を効率 90 % で蓄える。足りないときは不足分を 95 % で割って電池から取り出す。電池残量と負荷への供給量、充放電の損失を含む余剰の和は、会合時の残量と現地の正味発電の和に一致する。機器の廃熱は放熱器へ捨てる。炉へ戻す熱は 0 とする。

**機内熱の仮定**　中型ローバー相当の断熱面積 2 m²。月産結合機 78 kg と地球製専用装備 24 kg を合わせた 102 kg を熱容量の等価質量とし、帰還カプセル、機外の追加品、推進剤、試料の量には連動させない。比熱 900 J/(kg K) で C = 91,800 J/K。会合時は T = 293 K。放射先を既存の炉と同じ 250 K に固定する。250〜370 K の幅は照合用で、地温の日変化は解いていない。

外向きの熱流 Q = heater(250, 2, T) − heater(T, 2, 250)。接地か固定で待機している間は依頼38と同様、熱損失に最大 25.075 W を加えて 293 K まで温め直す。設定温度に戻す間だけ電力と機内温度の刻みを 60 秒以下にする。滞空・降下・把持・採掘・加熱・跳躍では作動中の保温式を使い、環境温度が 140 K を超えるため 0 W。保温への実際の通電を H とし、機内温度変化は (H − Q) Δt / C。炉やパネルの温度は別々に解く。

背景 250 K のもとでは電池と基板が 233 K、193 K を下回らない。現地の電欠で運転不能になる原因は冷凍機などへの給電停止。極低温による電池半減や基板破損の判定、復旧手順を新たに導入していない。昼夜と地形に応じた放射環境、長期保冷中の機体内部の温度、予備電源の切り替えや電欠後の復旧は今後の検討候補とする。

日射は 1 au で 1,361 W/m²、太陽距離の二乗に反比例。日の出・日没は高度を含めた球面による太陽中心の遮蔽を調べる。岩の局地影と受光器どうしの影は省く。光圧は日射 / 光速 × 実効面積。断面 1 m² の本体、太陽を追う月産翼 6 m² × 1.12、鏡の投影面積 × 1.82 として反射による力を反太陽方向にまとめる近似。追尾しない鏡は北向きに直立する。発電は依頼 22 の初期効率 4.5 % と線量・熱サイクルの劣化、追尾 8 W、100 m、200 V、5 mm² の対線を使う。

月産の鏡 4 m²、反射率 0.82、炉への有効率 0.6。鏡の中心から炉へのベクトル (0.76, 1.31, −1.26) m と太陽方向の二等分線で入射余弦を求める。地球製の二次集光器の入口は炉から 0.4 m 手前、半径 0.425 m、こぼれは依頼 22 の 9 面式のスポットで計算した。加熱時の日照中は追尾に 20 W。鏡の有無によらず加熱中は余剰発電を充電に回さず、電熱に効率 90 % で投入する。電池を使って夜も加熱は続けられない。長い処理では電池を使い切る可能性がある。

原料 250 K、処理温度 900 K（800〜1,050 K）、比熱 900 J/(kg K)、放出熱 170 kJ/kg 原料（回収水 0.032 kg/kg × 2.5 MJ/kg と反応など 90 kJ/kg の仮定）。炉の正味損失は σ × 0.001 m² × (T⁴ − 250⁴)。面積は断熱・放射率を含む有効値。炉壁の熱容量は省略。18 kg なら顕熱 10.53 MJ ＋ 放出 3.06 MJ に加えて放射損失も必要。日陰でも顕熱を失い、再び昇温するまで脱ガスの進行は止まる。放出反応の進捗は保持し、完了まで成分は密閉炉内に留まる。処理済みライナーを隔離し、かすとガスが持ち出した熱は次の仕込みに使わない。

水・C・N・S の回収率は順に 80・30・50・10 %（それぞれ 50〜90、10〜50、20〜70、5〜20 % の仮定）。18 kg から H₂O 0.576 kg、元素換算 C 0.162 kg、N 0.0135 kg、S 0.072 kg。CO₂、NH₃、H₂S の代表化合物に換算する係数は分子量比 44/12、17/14、34/32。水を含む回収物は 1.26289 kg、かす 16.73711 kg。化合物の酸素・水素は原料に含まれ、未回収の構造水だけでも追加で必要な水素を賄える。分離・冷却・圧縮は上記の放出熱・保冷負荷に含む仮定で、反応平衡やガスの分離性能は未検証。帰還容器 5 kg を超えた分は組成比を保って外へ散逸する。

電子部品の寿命を有効にすると現地チップは通電 20,000 h で停止。放射線を有効にすると備蓄・航行時からの 10 Gy でも停止する。月産機の駆動部と制御器は依頼 23 の製造時の仕様と摩耗を引き継ぐ。太陽粒子の時刻、宇宙線・微小隕石の頻度と衝突損傷は依頼 15 の無遮蔽値を流用し、光学面別・試料時刻別に判定する。距離・方位による粒子環境の違いは省く。

月産翼は地球製装備の夜間断熱覆い付きと仮定した。昼は両面放射、吸収率 0.835、平衡温度 U = (0.835 × 日射 / (2σ))^(1/4)。夜は U = 250 K、覆いの実効放射率 0.001 とする。昼の実効放射率を 1 とし、各区間初期温度 T、放射率 ε、片面面積 A に対して熱伝達率 K = 2Aεσ(T+U)(T²+U²)。28 kg、比熱 900 J/(kg K) で、温度差を exp(−KΔt/(28×900)) 倍にする。熱サイクルは温度変動の絶対量 200 K ごとに 1。摩耗有効時の追尾寿命は通電 16,000 h または 500 サイクルの消費率の和で、半分を超えると定格から最大 30 % 低下し、使い切ると停止する。夜間断熱と長期保冷の成立は特に不確実である。

積分刻みは保持中 60 秒、接触・跳躍・把持・掘削中 1 秒、加熱中 10 秒、地上待機中 300 秒。指示が届いた時や帰還出発時には端数も積分する。画面更新や保存によって積分区間を変えない。[表面の手計算](tests/ryugu-surface-physics.mjs)、[飛行の手計算](tests/ryugu-flight-physics.mjs)、[故障・着地・収支・再開検査](tests/ryugu-surface.mjs)で確認する。

### 遠征の視点、地形、測光

「機体」は届いた報告と計画軌道から外観を再構成する。往復の巡航中は二体軌道を表示時刻まで伝播した予測像。現地活動は受信済みの時刻の姿勢と作業量で止まり、画面の回転や拡大から機体へ指令は送れない。操作の合間に月面へ戻れる。三つの視点は外観、全景と天体で、いずれも現地の追加カメラを建てたことにはならない。

**依頼39当時の仮定。依頼40と46で置き換えた。** 当時の全景は赤道半径 450 m、極半径 370 m のそろばん玉形。緯度パラメーター β に対して軸からの距離を 450 cos β (1 − 0.34 |sin β|) m とし、尾根の左右に最大約 22 m の起伏と角張った破片を重ねた。接近時の表示で機体と重ならないよう、全景の突起は中心から 460 m 以内に収める。局地は別の解像度で赤道の一帯を手続き生成する。経度 5°（約 39 m）ごとに同じ凹凸が繰り返す。中央の接地帯は平面、南側に埋もれた岩の突起、周囲に岩塊を置き、遠方では曲率による低下を加える。現在地の前後 2 区画まで、取り除いた量に応じて工具の前方 1 m 付近の切り跡を深さ 0〜10 cm で近似。採掘可能量と固定力の判定は現地計算による。描いた岩一個ごとの形や影は計算に戻していない。

**表示上の仮定。** 月で作った結合ロボットを基に左右の支持材、四つの接地脚、回収袋、炉と分離カプセルを描く。鏡の中心は機体座標 (−0.76, −2.16, 1.94) m、受光口は (0, −0.85, 0.68) m。直径 0.85 m、奥行き 0.4 m の二次集光器をその間に置き、加熱中の日なたでのみ鏡の法線を太陽と受光口の二等分線に向ける。パネルの厚み、支持位置、上段の外装、袋の外形、採掘一回を腕の 8 往復にまとめる動作は説明用。月面着地が記録されたカプセルだけを、記録位置の地面に三脚で支えて残す。中心間の遷移軌道を外観で見る際、近傍では天体半径と 20 m を画面上の距離に加える。遠方の模型は視直径を保って縮小する。これらの描画処理は世界の距離、速度、接触判定を変えない。

星表、銀河の面輝度、視野による点像の幅、測光と眼の順応は依頼 16 と共通。元期に地球から太陽へ向く軌道座標の −X を J2000 黄道の −Y に合わせ、黄道傾斜は既存の 23.4393°。現地経度 θ での東・北・上は順に (−sin θ, cos θ, 0)、(0, 0, 1)、(cos θ, sin θ, 0)。天体の向きと太陽の視半径は軌道で変わる。地球と月が点になる遠方では球の拡散反射を仮定。位相角 α、幾何アルベド p（地球 0.30、月 0.12、いずれも**仮定**）、半径 R、観測距離 d、太陽からその天体までの距離 a（au）から、1 au の直射光に対する比を p(R/d)² [sin α + (π−α) cos α] / (π a²) とした。地球と月の見かけの離角は数画素以下になることもあり、目印は光量に足さない。月近傍 160 万 km 以内は既存の地球・月の円盤描画を使う。散乱光と機体からの照り返しは直射照度の 3.4〜4.5 %、環境反射は 0.8〜2.4 % の表示用近似。消灯時は既存の未分解星光の項を使う。受光口の赤みは 500〜900 K の温度表示で、分光放射計の予測ではない。

### 契約、保存と再現

契約は従来の 53 件に加えて、上段での遷移開始、会合、固定、水の取得、試料を載せた復路出発の 5 件。各 1 回だけ支払う。前の契約の支払いを条件にしない。月を離れた後の成果は月面局が受信した記録で判定する。金額は冒頭の現実度別経済表の**仮定**で、既存の収入倍率と信用を適用する。公開課題は月に着地した密閉試料の炭素の累計 100 kg。期間を限らず、完了報酬や自動指令は設けない。

保存版 34 は機材、未発送の機体、往復の軌道、燃料、作業面、電力・熱・摩耗、通信中の指令と報告、坑跡、支払いと着地記録を保存する。版 33 からは計算区間をそのまま保ち、旧世界と地球局の受信済み・受信待ちの各記録に新しい貨物を 0 個、価格と契約を既存の倍率で追加する。過去の刻みを再計算しない。旧版の保存欄は保持する。作成中の画面入力、視点、早送りの目標は保存対象外。

[依頼39の検査と公開課題の実走](docs/ryugu39.md) ・ [軌道の照合](docs/ryugu-orbit.md) ・ [電力と熱の改訂値](docs/ryugu-surface.md) ・ [視点と表示の近似](docs/ryugu-view.md)

## 依頼40　リュウグウ全体の形と運動

**実績あり**　依頼主が再確認した値。地形の位置や機械の性能に実測の裏付けがあるという意味は含めない。

|対象|実績と出典|
|---|---|
|寸法と質量|平均半径 448 ± 2 m、赤道半径 502 ± 2 m、極半径 438 ± 2 m、かさ密度 1.19 ± 0.02 g/cm³、質量 (4.50 ± 0.06)×10¹¹ kg、体積 0.377 ± 0.005 km³。Watanabe ほか 2019, Science, doi:10.1126/science.aav8032。半径は同論文を引く二次資料による|
|自転|周期 7.63262 時間、逆行。角速度ベクトルは軌道面の法線から 171.64°（依頼主確認値）|
|表面温度|昼の最高で約 370 K。熱慣性 300 ± 100 J m⁻² K⁻¹ s⁻½。Okada ほか 2020, Nature, doi:10.1038/s41586-020-2102-6。250 K は放射平衡の見積もりであり、夜の最低温度として扱わない|
|試料|炭素 3.58〜3.76 質量 %、窒素 0.14〜0.16 質量 %。Yoshimura ほか 2024, Nature Communications の表、Naraoka ほか・Oba ほかの測定。構造水は CI コンドライト並み、層間水はほぼ無い。Yokoyama ほか 2022, Science, doi:10.1126/science.abn7850|
|表面の強さ|人工クレーターの形成は重力が支配。粘着力は約 1.3 Pa 以下、重力は約 10⁻⁴ m/s²。Arakawa ほか 2020, Science|
|岩塊|直径 5 m 以上が約 4,400 個、表面積約 2.7 km²。累積個数分布の指数は 5 m 以上で −2.65 ± 0.05、4 m 未満で −1.65〜−2.01。20 m 以上は約 50 個/km²。Michikami ほか 2019, Icarus 331|

### 依頼40の入力値と近似

**実測・計算・仮定**　依頼46で軸対称の形を実測の形状モデルに置き換えた。採掘層や小さな岩の配置、機材の性能、数値計算上の分解能は仮定。[式、手計算と実走値](docs/world40.md) ・ [実装](src/ryugu-world.mjs) ・ [物理検査](tests/world40.mjs)

|対象|仮定と計算|
|---|---|
|軸と形|初期経度 0° を近日点方向とし、北を軌道面の法線から進行方向へ 8.36° 傾け、西向きに自転。依頼46の実測格子で体積等価半径 448.255 m、基準面積 2.72845 km²、体積 0.377280 km³|
|重力|G = 6.67430×10⁻¹¹、質量 4.50×10¹¹ kg の点質量。μ = 30.03435 m³/s²、ω = 2π/27,477.432 rad/s。形・密度差による重力の偏りは省略。実効重力の中心向き成分は μ/r² − rω² cos²φ。赤道の経度 0° で 9.21770×10⁻⁵ m/s²、北極で 1.54000×10⁻⁴ m/s²|
|岩|種 40、線形合同列（乗数 1,664,525、加数 1,013,904,223、法 2³²）。直径 4〜13 m の順位は 5 m 以上 4,400 個を基準に指数 −2.65、2〜4 m は −1.8。番号 350〜27,676 の計 27,327 個を置く。20 m 以上は実測の形に含まれる。半径 a の回転放物面の高さ a−d²/a、質量は πa³/2 × 1,190 kg。天体の総質量に加算しない|
|採取層|南北 469 列、各緯度で幅約 3 m。場所ごとの厚さ 0.015〜0.180 m、密度 1,190 kg/m³ の 5 % を取り出せるがれきとする。層厚は列と区画の番号から一様に割り当てる。粘着力 0.5 Pa。組成分布は一様と仮定。測定の中点から炭素 3.67 %、窒素 0.15 %。構造水 4 %、硫黄 4 % は仮定を維持|
|温度|Γ = 300。表層の面熱容量 Γ/√ω、深部との熱伝達係数 Γ√ω、吸収率 0.955、放射率 0.95。深部はさらに 190 K の層に係数 Γ√(2π/公転周期) で接続。初温は 300 K からニュートン法 10 回。1 回転 128 分割、10 周反復し、緯度 1°・地球日 1 日・時角の間を補間する近似。近日点付近で計算した赤道の最高は 366.7 K、最低は 244.2 K|
|光と影|月産の翼は既存の開口面積、劣化・電力損失の計算に太陽高度の正弦の正の部分を掛けて受光量を決める。日射は 1 au で 1,361 W/m²、距離の二乗に反比例。発電と鏡には地上 1.5 m に届く光を使い、縁まで 32 m 以内の岩の影を接平面で解く。地温と飛行中の光圧には局地影を入れない。遠方の尾根、太陽の部分遮蔽は省く|
|運動|東・北・上の 3 成分と自転速度を加え、慣性系で重力と依頼39の光圧を積分し、位置・速度を回転する地面に戻す。反発係数と摩擦係数はともに 0.5、法線速度 0.025 m/s 以下の衝撃は吸収。接線速度 10⁻⁸ m/s 未満で停止扱い。ばね効率 20 %、噴射の比推力 420 秒。車輪の駆動は支持力の 0.5 倍で制限し、無負荷 8 W、効率 20 %。駆動区間の最後に合計力積を与え、その後の滑走を解く|
|積分|速度ベルレ法。基準面上 65 m 未満は最長 10 秒、ほかは最長 120 秒、速度に応じて短縮。移動幅の目安は前者が 0.5 m または高さの 7 % の大きい方、後者が半径の 1/24。刻み算定時の速さの下限は 0.01 m/s、接触時は 0.002 m/s² と 0.1 秒で制限。急な起伏を飛び越さないよう、中心距離 526 + 6.5 m 以内を通り得る区間は移動約 0.5 m ごとにも地面を調べる。接触を 24 回二分、法線は ±5 mm で差分。半径 570 m を越え外向きで脱出速度以上なら離脱。長い軌道は 3 日ずつ継続、保存用の経路は 160 点超で衝突点と対地・半径方向の最高点を残して約 150 点に間引く|
|行き先の候補|最小弦距離 0.2 m。平地の 45° の飛行時間の 0.72 倍と 1.55 倍から試し、高い候補は低い候補の最初の接触時間の 1.35 倍以上。時間倍率 1〜4.2 の 8 通りと最大 7 回の狙い直しを予測だけに使う。距離 100 m 未満では停止位置も比較、誤差 0.5 m 未満で時間探索を終える。着地点と跳ね返った後の位置が異なる。送った速度を自動補正しない|

### 依頼40の機体、作業と通信

[操作と実走](docs/ryugu40.md) ・ [基地と機材の製作、運搬記録](docs/start40.md) ・ [現地作業](src/ryugu-surface.mjs) ・ [通信](src/ryugu.mjs)

**仮定・機材**　月で積んだ質量、電池 1.2 kWh、翼 6 m²、鏡の有無、爪と脚の有無、腕 4 m、がれきの袋 18 kg、かす入れ 80 kg、返送容器 5 kg、姿勢用の燃料 2 kg を機体ごとに記録する。着陸と噴射で燃料と機体質量を減らし、帰還便を切り離すと乾燥質量、試料、積んだ燃料を現地の機体から引く。月産結合機の駆動部と地球製の機器を使う。保温は依頼38の熱漏れと停止中の保温式を使用。電池が空なら加熱や駆動は止まる。233 K 未満で電池容量半減、193 K 未満で基板故障。故障しても飛行中の慣性運動は続く。

**仮定・作業**　採掘は毎秒 0.02 kg、捕集率 90 %。袋に残った物があると次の採掘はできない。がれき、袋と残りのかす入れのうち最初になくなる所まで掘る。つかむのに 120 秒、爪を放すか袋を開閉するのに 1 回 10 J。腕の届く岩の質量 m とその場所の実効重力 g を使い、爪の限界を min(40 × 0.5, mg + 0.5 Pa × 0.3 m²) N とする。機体の重さとこの限界の和を、切削反力 1 + 0.5 × 0.06 + 0.02 × 0.5 = 1.04 N と比べる。超過分が 2 cm 押す仕事を機体の運動エネルギーにする。岩自体の転動と爪の破損は解かない。

**仮定・炉**　炉の周囲を 250 K とする既存の熱勘定は地表の夜温と別。加熱目標 250〜900 K。比熱 900 J/(kg K)、放出に 170 kJ/kg。900 K に達し必要熱量を満たすまで部分的な気体放出は扱わない。鏡からの入熱に指定した電力 0〜500 W の 90 % を加え、鏡だけでも作動する。中断後も有効放射面積 0.001 m² の熱損失を引く。袋が開いていれば生成気体は全部、閉じていれば返送容器からあふれた分が逃げる。炭素の回収率 30 %、窒素 50 %、水 80 %、硫黄 10 % は依頼39の仮定。分子種のまま重さを数え、失った物を戻さない。

**仮定・時間と通信**　計算・無線・保冷などの基礎負荷は既存の 33 W。片道の光行時間に先頭 4,096 bit、追加 1 行ごと 512 bit の送信時間を足す。報告は 8,192 bit、通常 60 秒おき、岩をつかみ袋が空なら 1,800 秒おき、ほかに状態の変化時。電池切れの間の定期報告は止め、復電時に残った結果をまとめる。終端故障の通知と通信内容の一定ビット数は簡略化。予測は最後に届いた報告と送信済みの列から計算し、将来の飛来物による破損は予知しない。未送信の下書きは保存しない。計画は 1 通 64 行まで、機上の結果は直近 64 件。速度の各成分は ±2 m/s、真下への降下は 0.001〜2 m/s、車輪は最長 600 秒、掘る量は 0.01〜100 kg、加熱と待機は 1 秒〜7 日。予測は 1 行あたり最長 8 日。計算の刻みは駆動・降下 1 秒、加熱 10 秒、待機・上空保持 60 秒、地上停止 300 秒、飛行中の機器は最初の 10 秒が 1 秒、その後は 10 秒まで。区間途中の受信や終了では短く切る。

**仮定・表示のみ**　[描画の分解能と測定](docs/ryugu-view40.md)を参照。夜の近景で星明かりの表示成分を 48 倍、露出応答を 150 倍に補正。採掘の往復を 8 回にまとめる。実際の熱と電力に影響しない。

## 依頼41　リュウグウへ送る機体と回収量

[構成と質量](src/ryugu-craft.mjs) ・ [予測](src/ryugu-estimate.mjs) ・ [探索と往復の記録](docs/ryugu41-craft.md) ・ [手計算](tests/ryugu-craft41-physics.mjs)

**仮定**　以下は部品を選ぶための工学上の仮定。実機の開発実績ではない。以前の機体の保存には従来の固定装備を使い、旧帰還容器の容量を 5 kg、乾燥質量を 8 kg、アンテナの倍率を 1 と読む。新規の見本では [依頼40](docs/ryugu40.md) の実走と同じ日程を比較条件とした。飛行に使う日程や現地の作業はプレイヤーが決める。

|対象|部品の由来、仮定と計算|
|---|---|
|本体|月発は月で作って取り置いた結合ロボット 78 kg または採掘ローバー 210 kg。製作時の制御器、軸受、摩耗、消費電力は引き継ぐ。ローバー本体内の月面用蓄電池は遠征用電源から切り離す。地球から直接買う場合は既存の地球製基準機の質量 60 / 180 kg と価格を使う。地球製駆動系は従来の単体試験と同じ、作業出力 100 W、効率 60 % の近似で、月製の個体別の摩耗は扱わない。|
|地球製の遠征用装備|従来の 24 kg 一式を、航法機器と飛行用電源 3 kg、電池 6 kg、ばね脚 3 kg、保温器 2 kg、アンテナ 2 kg、採取袋 2 kg、かす入れ 2 kg、加熱容器 4 kg に分ける仮定。電池は既存の 200 Wh/kg、0.6、1.2、2.4、5.42 kWh。地球で満充電の状態で供給。飛行中は現地用電池を切り離し自己放電を省く。地球製の爪 6 kg、計算チップ 0.025 kg、射出路専用の補強架台 12 kg は別。|
|取り付けと残り|袋容量 B は 9、18、36、72、144 kg、器の容量 H は 9、18、36、72 kg、アンテナ倍率 A は 0.5、1、2。袋とかす入れは各 2B/18 kg、かす入れの容量 80B/18 kg、器は 4H/18 kg、アンテナは 2A kg。月では既存の補給単位で ceil(max(電池 kWh / 1.2, B/18, H/18, A)) 組を丸ごと引き当てる。部品は分割して連結可能と仮定。取り外した分はドックに残し、重さに含め、再使用しない。荷役と取り付けを従来の積み込み作業に含める。独立した加工時間、接合部の形状や強度は解かない。|
|地球で購入する場合|地球の工場が取り付ける分だけを用意する。既存のローバーの価格計算にならい、装備一式と返送容器は質量に比例する部品代。基準は 24 kg に 55 Cr と 8 kg に 32 Cr。地球製の本体、太陽電池、鏡、爪、チップはその世界の機材単価をそのまま使う。標準の本体 55 / 110 Cr、太陽電池 45 Cr、鏡 35 Cr、爪 9 Cr、チップ 8 Cr。打ち上げ、上段と推進剤は別計算。|
|発電、熱、光圧|既存の翼 6 m² を 1〜4 枚。月製 28 kg は初期 4.5 %（世界設定で変化）、地球製 55 kg は 30 %。1 枚ごとに追尾上限 8 W と配線損失を引き、合計する。既存の鏡 4 m² は 0〜4 枚、月製 19 kg は反射率 82 %、地球製 21 kg は 88 %。焦点距離・入射角は代表の 1 枚と同じと仮定。受熱量と追尾中の消費電力 20 W は枚数倍。光圧と飛来物の確率は合計面積に応じて変わる。光圧の係数・劣化時の温度モデルは両製品で共通。表示では太陽電池の架台間隔 3.7 m、鏡 3 m。形状による干渉、追加の桁のたわみを省略。|
|保温、通信|機内熱容量は本体と取り付けた遠征用装備の質量 × 既存の 900 J/(kg K)。外皮 2 m² は一定。保温を外すとヒーターの電力と発熱がなくなる。アンテナは受送信とも通信速度を A 倍する仮定。送信電力は据え置き、光行時間は変わらない。|
|返送容器と推進剤|容量 2.5、5、10 kg の内筒 1〜4 本を同じ外殻にまとめて運ぶ。容量の合計 C に対しエンジン、冷凍機とタンク込みの乾燥質量を 8C/5 kg と仮定。月発では地球からの帰還装備 ceil(C/5) 組を使い、不使用分の重さをドックに残す。帰りの推進剤 F は 0〜2,000 kg、姿勢保持は 0〜100 kg の入力範囲とする。比推力 420 秒、補正を含む速さの変化 V に対し試料の上限は min(C, F/(exp(V/(420g₀))−1)−8C/5) kg。負なら空でも出発できない。タンク自体の容積限界、外殻内の実装、長期保冷が成立するかは未検証。全経路で同じ扱い。|
|回収見込み|1 回の採掘は実際の指示量、地面の残量と min(B,H,かす入れの残容量)/0.9 の小さい方まで。現地作業の指示上限 100 kg、従来の反力、作業時間、熱収支と回収率を使う。構成欄で比較する回数は 1〜128 回。毎回最大量を掘り、岩の保持と密閉加熱がすべて成功すると仮定し、かす入れ、内筒と帰りの燃料で制限する。炭素 100 kg の最少往復数は ceil(100 / 1 便の炭素 kg)。同じ条件で場所を替えながら繰り返せる場合の下限。自動では掘らない。|
|予測だけの比較|24 時間の予測は到着時に経度・緯度 0°、深さ未採取として、直下へ 0.02 m/s で降下、岩 #691 を保持、採掘、袋を閉じて 900 K を目指し最長 24 時間、再び袋を開く。1 通 64 行に収まる 15 回まで。熱源は鏡のみ、鏡がない場合は電熱 100 W。夜の試算は日没と日の出を 60 秒間隔で探し、日没時に満充電で地上待機する。将来の衝突と通信待ちは予測から除く。起点と作業順は比較のための仮定。|

## 依頼 41　月に戻った密閉容器

**仮定・運搬**　帰還時の外殻 1 基を折り畳んで 1 荷にする。中にある容器の本数にかかわらず、外殻ごと動かす。爪の把持強度や折り畳みの機構は独立に解かず、荷台に載るかは採掘ローバーの腕の有無と積載上限で判定する。基地で荷を下ろせる距離と同じ 1.12 m を腕の届く水平距離に使う。走行の停止誤差 0.08 m を見込み、容器の中心から 1.04 m の所で止める計画を立てる。進入点はローバー側から左右 45° 刻みの 8 方向。走れる候補がなければ運搬を始めない。着地点の占有は持ち上げが済むまで、その後は運搬する機体の占有で判定する。

採掘ローバーが向きを合わせ、給電を受けて荷を上げ下ろしする。機体の電源・電池、走行と姿勢変更の速度、腕の消費電力（基本 60 W と機体別の作業電力）、荷役の時間は月の補給貨物と共通。持ち上げと荷下ろしはそれぞれ PLANT.grip、PLANT.place の 4 秒に既存の腕の時間倍率を掛ける。入門でも各 4 秒、低速の腕なら各 80 秒。電力供給が足りない間は進みが遅れる。基地の荷下ろし位置に着いたら、倉庫の保管区画に密閉状態で置く。保管中の内部の温度・圧力は解かず、試料は漏れないと仮定する。開封、精製、利用できる資源への振替は未実装。保管のための新しい発電・冷却設備は設けていない。

**質量**　総質量は帰還した容器類の乾燥質量と月に降りた中身の質量の和。中身は既存の反応モデルで、水、二酸化炭素（炭素の 44/12 倍）、アンモニア（窒素の 17/14 倍）、硫化水素（硫黄の 34/32 倍）。炭素、窒素、硫黄は内数。着陸時の元素量は着地点から倉庫に移っても二重加算しない。保存版 35 以前の着陸記録には当時の標準機材 samplePod 1 個の乾燥質量 8 kg を補う。飛行中の機体に装備を追加しない。[移行と検査](docs/ryugu41-pods.md)。

## リュウグウの飛行の高さと時刻の表示（依頼 41）

**高さ**　経路の各計算点で中心からの距離を R とする。真下からの高さは既存の接触判定と同じで、R からその方向の地面または岩の表面までの半径を引く。出発点を基準にした高さは R から出発した緯度の半径とその場の岩の高さを引く。どちらも経路の点を表示用に間引く前に最大値を取る。独立した最大値なので時刻が違ってもよい。飛行と接触の計算にこの表示値は使わない。

**予定と報告**　月の基地局では届いた状態と送信した指示から推定する。地図で指定した点は基地局の記録で、機体が受け取る移動の指示は従来どおり初速度。送信した作業の予定は機体の結果記録と同じ直近 64 件を残す。受信の予定時刻には既存の片道の光行時間と報告 8,192 bit の通信時間を加え、表示と停止の単位を合わせるため秒に切り上げる。最後の作業の結果には、報告生成までの見込みとして遠征側で作業の完了を調べる間隔 1 秒（待機なら 60 秒）を加える。作業中の次報の目安も 60 秒後の発信を仮定する。電力不足、指示の不成立などで予定と実際の受信時刻は異なりうる。

**時刻の指定**　選んだ時刻と現時刻を既存の 1/30 秒刻みの整数に直して差を取り、残りを超える計算を要求しない。通常の倍率には時刻の上限を設けない。月面の地形補間は衝突で変形した格子の範囲外で差分 0 を使う。地表の向きのキャッシュは地形の版ごとに座標の組で引く。結果や時間刻みを変えないための実装で、物理定数の追加はない。[計測・照合](docs/ryugu-clock41.md)。

## 依頼41　地球からの直送と経路を比べる条件

**既存の計算**　地球の重力定数・半径、標準重力、打ち上げ機 4 種の段と覆いの質量、推力、比推力、料金は physics.mjs の EARTH、ROCKET、FIRST_ROCKETS と economy.mjs の launchCost。出発時の位置に地球中心を使って依頼39の太陽二体問題を解く。月発の位置は従来どおり月中心。地球直送には月との合流判定や月出発時の月重力圏の計算はない。帰りはどの経路でも月で受け取る。月産機体を地球へ運ぶ経路はない。

**仮定**　依頼主が指定した地球の高度 200 km の円軌道で、飛行開始時の地球に対する無限遠の速さを U、円軌道速度を V = √(μ地球 / (R地球 + 200,000 m)) とすると、必要な噴射は √(U² + 2 V²) − V。出発の方角に対する平面変更、重力圏の接続位置と時刻のずれは依頼39と同様に省く。実際の打ち上げ性能を保証しない。

上昇の損失と予備は既存の補給便と同じと仮定する。基準値は mission().dv の上昇 8,747.8690、月遷移 3,158.4863、予備 488.1212 m/s の合計 12,394.4765 m/s。うち月遷移の分だけを上の噴射に置き換える。第 1 段、覆いを外す前と後の第 2 段で、比推力 × 標準重力 × ln(噴射前質量 / 噴射後質量) を足し、これを満たす荷物の質量を補給便と同じ 34 回の二分法で求める。覆いは第 2 段始動から 26 秒後に外す。空でも不足なら 0 kg。ロケットの余力を機体の燃料に足すことはしない。

**仮定**　地球の事業者が発注済みの機体・推進剤・段を準備し、離陸までは地球側の電力で既存の冷凍機 25 W を動かす。月の電源や倉庫は使わない。発注から離陸までの製造待ち時間は設けず地球で購入可能な在庫とする。離陸は飛行開始の 3,571.8 秒前。これは基準打ち上げの噴射終了時刻を 1/30 秒単位に切り上げた値。失敗を扱う設定で、特大型の打ち上げだけは専用の確率がないので大型便と同じ 1 % と仮定。機体の地球での購入費、既存の打ち上げ料金に、従来の上段 65 Cr と上段用・帰還用・姿勢保持用燃料の合計 1 kg ごとに 0.018 Cr を加える。上段と燃料は価格倍率を適用。月産ロボットの送り出し契約には地球発を含めない。

**仮定**　地球からは合流用の独立した段を機体と一緒に運ぶ。到着時の減速に補正 50 m/s を加えて、比推力 342 秒で逆算する。ロケットが送り込める質量を補正・減速分の質量比で割り、さらに既存上段の空の質量 100 kg を差し引いた値が機体の上限。さらに上段の燃料上限も従来通り 1,800 kg とする。減速と補正の質量比を r として、1,800 / (r − 1) − 100 kg とロケットの上限の小さい方を採用する。地球から月まで上段を別送する場合だけ月での位置合わせ用燃料が要る。大容量タンクの構造・体積や水素の長期保冷の成立はどの経路でも未検証。帰りも水素用の既存の比推力 420 秒、軌道の補正 50 m/s、月面への降下 1,900 m/s を使う。

**予測の表示**　着陸機は 289.39084 kg から改装部品 42 kg を除く。マスドライバーは 300 kg までの従来の射出計算を使う。これらの範囲で、上段の合流・飛行用燃料 1,800 kg と地球の補給便の質量制限も満たす上限を二分法 28 回で探す。これは機体とその燃料の合計で、荷役能力・在庫・資金の検査は別。支えの強さは表示のみで破損を仮定しない。地図の色は 105 × 67 個の整数日組の標本。月発は上段の燃料、地球発は届けられる機体の上限、帰りは選んだ試料を運ぶ燃料。色の境はそれぞれ上段の上限、機体の重さ、搭載した帰りの燃料。選ぶと整数日で解き直す。出発と到着の間の線は同じ二体軌道を 144 分割して伝播する。地球の周りの月だけ拡大。色や表示の分割数は物理計算に使わない。初期の帰りの日付は空欄。未選択のときに往路で使う比較条件は依頼40の 1,887 日発・250 日間で、帰還指令には転用しない。

**出発点**　tools/starts41.mjs で依頼40の準備済み保存から月発と地球発を別々に進めた。1,494 日目発・369 日、帰り 65 kg は依頼40の実走例。月発は従来の装備、地球発は 1.2 kWh、太陽電池 6 m²、鏡 4 m²、爪と脚、袋と器は各 18 kg、返送 5 kg 1 本、姿勢用 2 kg、保温あり、標準のアンテナを地球で購入した。どちらも到着の報告を月で受信した 1,863 日目に停止。初回の地表への接触や作業はまだ指示していない。選択画面の表示や図の位置、未送信の計画は保存対象外。

## 依頼42　操作指令と地球管制の見積もり（保存37）

**月面の指令**　地球からの「ここを掘る」は受信時の機上制御器に目的地点と作業を渡す。入門と現地操作は従来どおり即時、遠隔は既存の指令遅延・通信経路を通す。後続指令の実行時にも能力、空き、荷、通行可否を再確認する。充電はドック位置に向かい、実際の電源で使用可能容量に達するのを待つ。救出は既存の始動給電・牽引作業。電力、熱、砂、補給品を指令そのものは生まない。走行・刃・ねじ・荷台は従来の駆動と収支を使う。

**仮定**　クリック位置は走行目標の機体中心。到着時の向きで既存の刃を下ろし、満杯か開始点から6 m（既存のお手本の行程を参考にした1指令の長さ）で上げる。E の操作は従来どおり。選択時と作業開始時の勾配上限20 %は atlas-route の経路判定、0.08 m は停止判定、前後各0.3 m は既存の走行傾斜、掘削可能深さは collector の刃先接触と摩耗込みの牽引力による。刃を下ろしきっても荷が増えないときは 2 × (π / 旋回角速度 + 車幅 / 掘削速度) 秒が過ぎたらその作業の行き詰まりを報告する。2回分の半回転と1車幅を目安にした制御上の仮定。地盤の硬さを実測した値ではない。車載電池20 %の給電候補は既存の残量警告に合わせた。復路は依頼37どおり満載とし、往路の積分終了時に片道時間を読む。

**建設**　予定は支え、占有、荷重、電路、運搬路の計算に実体として追加しない。施工予告のレールは既存の経路探索、接合面、車輪の段差限界、台車質量で調べる。取り付け面があっても進入路が無ければ未手配の予定だけを残す。再指示で見積もりと在庫を取り直す。着手済みの分は通常の焼結炉と結合ロボットが在庫から加工して運ぶ。取り消しは搬出前なら同じ予約を解除し、把持以降なら腕を戻してレールを引き返し、帰着時に既存の回収処理を使う。既に使った電力や時間は戻さない。表示時間は timing の現工程の電力と後続工程の定格による合計で、未着手の順番待ちは別扱い。

**滑走の警告**　受信した向き、荷、地盤、障害物の位置を固定し、車輪ロック、電力あり、操舵・駆動・掘削なしの条件で既存の走行式を 1/30 秒ずつ使う。停止か接触が見込める時だけ、全すべり牽引力 − 転がり抵抗 ＋ 斜面重力の進行方向成分の最小値が負、停止時に地上0.5 mで直射光がゼロまたは屋根の下、既存の進入制限に接触、の該当理由を知らせる。**仮定**　予測は最大12秒、再評価は世界時刻で0.5秒ごと、同一理由の集約は実時間60秒、印を残す目安は5秒。通信の古い報告や牽引中は停止位置を断定しない。[検証と限界](docs/slide42.md)。

**リュウグウ**　直送の既定は依頼41の機体上限と既存の打ち上げ料金から選ぶ。**仮定**　発電予測は赤道、経度0°の上空20 mに姿勢と装備を固定する。既存の自転周期27,477.432秒を夜の見積もりと同じ最長60秒で458等分し、中点で既存の影・追尾・配線損失を適用する。太陽高度が正の標本で昼の最大と平均を求める。影の0 Wも含む。昼が無い時は両方0 W。残りの標本数に区間長を掛けて夜の合計時間とする。移動、姿勢保持の燃料、電池、故障は予測外。実際の世界は進めない。

**表示・入力だけの仮定**　操作の境は5 CSS px、長押し550 ms、連続クリックは月面400 ms・8 px以内、遠征235 ms。回転は0.007 rad/px、傾きは0.006 rad/px、Alt＋矢印は横0.09 rad・縦10 px相当。月面の傾き0.09〜1.45 rad、視点距離3〜1,100 m（一部の近景は65 mまで）。ホイールの倍率は exp(0.001 × 縦変位)、拡大時の視点移動は指した点との相対位置 × (1 − 倍率)。地面をつかむ平面は注視点の地表の高さ。視線の下向き成分が0.02以下なら実際の地形に当たる場合のみ移動する。2本指は間隔の比、外積と内積から得る回転角、中心の上下変位を使う。画面端14 px、広域図は毎秒表示幅の0.55倍。遠征での図の傾斜、移動幅などは[各画面の操作](docs/ryugu42.md)に記載。字幕は Vorbis の言語別再生長、欠けた場合は同一IDの日本語の長さ、初便の場面別の既定値または8秒（仮定）。初便の前後余白は長い方の音声に合わせる。1保存につき各IDを1回提示する。

## 依頼43　建てた区間と積載量、支えの破損（保存38）

この節は依頼29・31・39のマスドライバーの上限、給電の固定、構造を予測だけに留める扱いを更新する。数値の出典は、明記したものを除き既存の依頼29の材料表・敷設機・送電・飛行モデル、依頼31の支持構造、依頼39〜41の探査機と上段。追加した設計定格と施工方法はすべて**仮定**。実際の発射設備の実証値ではない。[運転例と照合](docs/driver43.md)と[地形の探索、荷重の導出](docs/driver43-terrain.md)を併記する。

### 質量と力、電力

* 梱包後の積み荷を m kg とする。通常の液体には既存の密閉缶 1 kg、補強台は地球から届いた実数を使い 1 台 12 kg。補強の効果が並列で加算できると**仮定**し 1 台につき従来の 30 → 120 g の差 90 g を加える。機材・ロボットの基準は 30 g、材料・液体は 300 g。補強台も加速し、保持試射では荷と一緒に戻す。探査機は液体を含め機体設計の質量を使う。
* **台車の仮定**　走行部だけで従来の 10 kg。台枠 1 kg が荷 15 kg と、加速荷重 1,200 kg·g までを受ける。旧走行部に 150 kg を載せ 80 g で加速する設計点から置いた。最大合成加速度を地球重力の倍数 G とすると、必要量は max(10, m/15, mG/1200) を kg 単位で切り上げる。超過分は月の圧延板。設備では**取り付けた実質量**を使い、必要質量を超えた分も加速・制動・回収する。交換時は旧板を予備材として残し、在庫に戻さない。走行部喪失後は地球製の頭部一式 130 kg を再搬入し、残り 120 kg は予備。完全な 10 kg 台車への交換時も一式から取る。撤去材、破損区間、失った台車は稼働中の月産量に算入しない。
* a = 9.80665 × 指定 g、加速長 L = v²/(2a)、質量 M = m + 台車 kg。ある区間の加速部分を長さ Δs、標高差 Δh とすると、蓄電からの入力は M(aΔs + 1.624Δh)/(3,600,000 η) kWh。帰還仕事は先頭の区間に加算。接線の角 b、水平距離 d で推力 F = M[a + 1.624(sin b + d cos b / R)]、瞬間入力は Fv/η W。区間端と放出点を評価する近似。空台の制動は従来の 1,000 g、保持試射は指定加速と同じ。制動は受動ブレーキとみなし制動質量 × 減速度で照合、仕事は熱にする。
* **仮定**　加速・制動とも 1 組あたり 120 kN のコイルと取付部。従来の 10 kg 空台を 1,000 g で制動する 98.07 kN に約 2 割の余裕を置いた。1 組は 2 kWh、開閉器の瞬間入力は半導体 1,000 MW、月産回転機 150 MW。η はコンデンサ 0.90 またはフライホイール 0.80 と、開閉方式 0.80 または 0.55 の積。100 m ごとに必要な仕事、力、出力をその区間の組数と照合する。各区間は所要エネルギーに比例して並列充電し、発射時に放電する集中定数近似。未使用の区間の蓄電を他の区間で使うことはできない。
* **配線の仮定**　後付けの 8 kW 給電 1 系統ごとに各区間で往復線 1 巻、先頭で変換器 1 台。つながった区間のうち最少の系統数が全線に通じる。回転機は据付けた各機の銘板値の合計でも制限。充電入力は発電・割当と機器定格で決まり、5 kV の並列線それぞれで既存の I²R 損失を引く。工事・積み込みは従来の 1 系統。破損区間とその先の蓄電と変流機は使えない。
* **積載の仮定**　ドックで実在庫を払い出し、頭部一式に含む電動搬送機と巻き上げ機が 100 kg ずつ台上で結合する。機体は運搬単位に分けて最後に一体化する近似。回数 N は m/100 の切り上げ。敷設機の 100 kg 定格と従来の装荷時間、速度、電力を用い、ドックからの距離を D として定格 0.5 kW で 80N + (2N−1) D/0.25 秒。便の間は空で戻る。割当と線損に従って遅れる。給電停止中は積載・充電が進まない。
* 表の充電秒 = 3,600 × 所要 kWh / 正味 kW。間隔は装荷、充電、加減速、帰還の秒を足す。正味の荷 kg を掛けた 86,400 / 間隔が 1 日の取扱量。発電のみの上限は 24 × 発電 kW × 正味の荷 kg / 所要 kWh。発電が続き他回路に配らないとした比較。日照、残熱、手配、受け取り、指定周期と在庫で実績は変わる。保持試射の輸送量はゼロ。世界はこの表を使って自動的に発射を延期したり発電を増やしたりしない。

### 縦断線形と支持構造

* **仮定**　始点と方位を固定し、直線か、100 m ごとに一定曲率 k の円弧を接線連続でつなぐ。距離 s、t = ks/2 の弦長は s sin(t)/t、方向は b+t。t = 0 では弦長 s。月の基準面を d²/(2R) で補正する。追従では先 100〜1,200 m を 100 m 刻みで調べ、地盤から 5 m 下を目標にする。水平差 u、目標との高低差 h に対する曲率 2 sin(atan2(h,u)−b)/√(u²+h²) の最大を半径指定内に収める。先読み距離は 12 区間、深さは従来の 12 m 掘割に対し余地を取った設計例。水平に戻す位置を指定したら、残長 / 最小半径以内の角に収める。既設部は再測量しても引き直さない。
* **設計範囲の仮定**　初期半径 9 km は 2,600 m/s、90 g で合成 120 g 以内に収める例。最小 1 km は 100 m 区間で角度変化を 0.1 rad 以下にする端点近似の限界。接線角 ±45°、始点 −5〜45°、切土 12 m、橋脚高 800 m は従来の敷設断面の適用範囲。地形は既存の 25 km 四方だけを使い、未測定の場所に線路や月面の受取所を置かない。
* **盛土の仮定**　高さ H まで土留めするうち最初の 1 m を従来の幅 2 m とし、上の部分は両側に摩擦角 35° の法面を取る。断面積は 2H + max(0,H−1)²/tan 35°、片側の張り出しは max(0,H−1)/tan 35°。指定を超えた高さに支柱を使う。中心線標高による近似で、地盤の横断勾配、圧密、側方採土帯の枯渇は解かない。土量と施工電力は従来どおり区間の工事に計上。専用の路盤と占有を使う。
* 法線方向の加速 n = v²k、積み荷にかかる合成加速度は √(a²+n²)。反力の水平成分 M(−a cos b + n sin b)、下向き成分 M(1.624 + a sin b + n cos b)。制動時は a が負。放出点の前後で質量を替える。各区間で自重と、加速・制動それぞれの両端を独立に調べる。最も高い支柱と従来の継手、基礎、温度、材質のばらつきを使う。
* **控えの仮定**　1 組は従来の基礎、追加 1 組は 10 支点に焼結材各 30 kg、各 10 kN、計 300 kg と 100 kN の地中の控え。既設区間への後付けは締結板 1 kg も運ぶ。新設は基礎と一体焼結。控えが動荷重の合力を定格まで負担し、余りを元の支えが受ける。自重は元の支えがすべて受ける。限界との比が 1 を超えたら破損。浮上・支持喪失時の 2 は既存の不安定判定の表示値。地中の干渉、疲労、固有振動、衝撃伝播は未計算。
* **破損の簡略化**　仮支えを外す段階は最終便の敷設機が戻った時点。自重で耐えられない場合は引渡し前に区間が壊れる。射出時には据付温度を残して再計算し、弱い区間の入口、制動側なら制動開始以降の入口で破損。自重超過は発射開始時。1/30 秒刻みに切り上げる。制動失敗も一回の射出全体の事故とし、荷と台車を失い、全入力を設備と残骸の熱にする。破片ごとの軌道と熱分布は追わない。破損した 100 m は使えず、残骸が地表を占める。修理では残った掘割・盛土は再利用し、追加盛土と支持材、全区間機材を再発注して搬入、焼結、設置する。頭部の敷設機・搬送機は残し、台車は別に復旧する。

### 受け取り、保存、数値と表示

* **受取能力の仮定**　従来の荷 300 kg 分を 1 組の定格とした。地球からの月面網は 250 kg/組で、同じ地点（1 m 未満）への追設分を到着後に加算。複数同時の手配は各便の費用を払い同時到着・同一成否の船団として扱う。船も行き先ごとに従来の単価で追加契約し、準備が終わった組だけ使う。月面の停止距離・位置、宇宙の速度・位置の条件も必要。過積載で取り逃がした荷は従来どおり再落下または逸失する。料金を払うと受取側が用意する設備として扱い、船内の電源・熱・推進剤を個別には解かない。
* リュウグウの専用上段は既存のロケット式を逆算。W = min(100+1,800, 大型便の月遷移能力 × 0.996)、排気速度 u = 342 × 9.80665 m/s。会合増速 Δv₁、飛行増速 Δv₂ で受けられる質量は max(0, (W exp(−Δv₁/u) − 100)/expm1(Δv₂/u) − 100) kg。行き方の比較では上段の範囲内で、据付けた設備、荷の耐力と支えが通る質量を 28 回の二分で見積もる。計画した機体と在庫は別途調べる。
* **数値計算上の仮定**　光速は SI の定義 299,792,458 m/s。古典力学で相対論的運動エネルギーとの差を約 0.008% 以下に留めるため 1% 光速までとした。個数、積算仕事の定格時間と 30 Hz の時刻は JavaScript の安全な整数で扱える範囲。負の駆動仕事を回収する加速や、月面の逆算が収束しない計画もモデル外。測量の外、適用範囲外は画面に理由を表示する。
* 保存 37 以前は既設区間と工事、元の組数、長さを維持。旧台車 10 kg、控えなし、給電と蓄電は従来の各区間の数を使う。読込時に負荷を予測し、破壊しない。事故は区間、原因、負荷比と時刻を保存し、依頼42と同じ通知・一覧に残す。早送りの既定は継続。
* **表示だけの仮定**　計画図の負荷色の境は 80% と 100%。敷設面は水平距離 1 m ごとに標本化し 256 × 256 テクセルに収める。遠景は 10 m ごとの支えを代表表示し、近景の蓄電器は 1 m に 1 組まで描く。台車は既存の長さ 0.925 m の後端を固定し質量比の立方根で前へ伸ばす。荷姿は 100 kg 未満で 0.62 m、それ以上で 0.76 × (m/150)^(1/3) m。0.76 m は 10 kg 台車の前縁まで。積載各便の最後の 12 秒を巻き上げ表示とし、飛行中は離脱時の向き。ゲーム上の質量は実数を使うが、実物の容積、箱の内部運動や長い台車の曲げは解かない。

## 依頼44　ローバーの走路

* **追従誤差の仮定**　車載の経路探索は 0.5 m 格子の半幅 0.25 m を、丸い障害物の接触距離に加える。塔だけは従来の 1.6 m を保ち、余裕は 0.30 m。補給便では着陸機の占有半径に従来の車体分 0.53 m を加えた距離が実際の接触境界。現在位置から次の点まで、途中の全区間、指示した座標への最後の接近で、中心から線分への最短距離を調べる。接触直後は障害物に近づかない方向へ離れられる。台車に接続する終点だけは、そこが最近点で実際の接触距離より離れていれば端で余裕を使う。車庫の狭い進入口は既存の壁面と直進の制約を用いる。
* **地表の占有の仮定**　落ちて静止した部材は遠隔運転と同じ 1 m 角の投影で、角を車体半径分だけ丸めて扱う。船外作業者、他車と台車は計画した時の位置を使い、その後の進路を予知しない。壁、建物、工事、橋、帰還容器、マスドライバーの支えや破損区間、落下部材には従来の市街地の余裕 0.64 − 0.55 = 0.09 m を取る。区間の中点で、半分の長さを加えた範囲を検査する。重なる場合だけ区間を二分し、半分の長さが余裕の半分以下になっても重なる所は通さない。接触で既に余裕の内側にいる場合だけ、最初の 0.5 m で余裕を直線的に回復し、判定を 10⁻⁶ m まで細分する。実走の接触距離は維持する。
* 探索と引き直しは同じ車載制御器の処理として従来の制御電力に含める。曲がり方、車輪の滑り、登坂、電池、熱は引き続き実走で決まる。経路があっても地面の変化や動く物で進めない場合がある。

## 依頼45　品目の絵と一覧の見積もり

* **表示だけの仮定**　図は Z を上にして方向 (3, −5, 3) から正投影。投影した長辺の 0.54 倍を半幅として 384 × 384 画素の透明な面に描く。光は (−2, −4, 6) に暖色 #fff1d9・強度 1.85、(4, 0.5, 2) に寒色 #b6d8ff・1.05、環境光 #e4edff・0.22。金属度と粗さは実物の surf 属性を使う。真っ黒に反射しないよう撮影用の無彩色の周囲を仮定し、単位方向 n の反射光の強さを 0.52 + 0.24 n.z + 0.34 smoothstep(0.68, 0.9, |n.x|) とした。視認用の相対強度で、日射、発熱、発電、消費電力には使わない。稼働中の機器を動かさず、追尾面、鏡、扉、バケット等の姿勢は部品が見えるよう静止させる。照準方向や姿勢を決める角度も絵だけの仮定（`src/icon-models.mjs`）。倉庫は右軸まわり 0.45 rad、階段と斜路は鉛直軸まわり −0.55 rad、鋳造機とガラス炉は 0.47 rad。
* **見本の仮定**　単品の形が世界にない在庫には、既存の鋳型、加工台、動力計、タンク、荷箱等の部品を使い、足りない外形のみを補う。単品の寸法・色、線や繊維の巻数、粒の大きさ、束の本数、歯先や軸受の見せ方、容器の高さと帯色はすべて表示上の仮定（`src/icon-materials.mjs`）。気体は同じ口金の小容器で、酸素の胴は 0.37、水素は 0.56、水は取っ手付きの容器。タイロッドは単品図で左右 0.076 ずつ離す。図から実寸、充填量、組成、在庫単位を求めない。世界中の部品の寸法や色、質量は変更しない。
* **一部分を示す場合の仮定**　絵は水平な地面で、配管 1 m、貨物レール 3 m、舗装・索道・連系線 4 m、搬器は中央で空荷。選択がない時の見本は架空線、断熱水管、索の張力 1,200 N・荷重引数 120。射出軌道は高さ 2.3 m の 3 m 分、着陸場は 9 枚の舗装を含む一角、太陽電池塔は指定がなければ 6 m。反復する建物は 1 区画、登録図面はその構成部材、検査用の図面見本は基礎・柱 2 本・梁。建設一覧で経路未指定の時だけドックから Y が減る方に 5 m の例を既存の見積もり関数に渡す。この例は経路を登録せず、着工可能にも数えない。
* **画面操作・検査の仮定**　描画の投入は 1 フレーム約 5 ms、読出し中は最大 4 件。ポインターを重ねて 250 ms、タッチで 520 ms、移動 10 px 以内を長押しとした。材料が 4 項目以上の時は最初の 2 項目を先に出す。検査用見本の非透明画素の下限は面積の 0.5 %、外周 1 画素は透明。いずれもシミュレーションや保存形式に影響しない。

## 依頼46　リュウグウの実測地形と保存版39

**実測・出典**　ISAS/JAXA の [DARTS 公開資料](https://data.darts.isas.jaxa.jp/pub/hayabusa2/paper/Watanabe_2019/)にある SfM モデル `SHAPE_SFM_49k_v20180804.obj`。Watanabe ほか (2019), Science 364, 268–272, [doi:10.1126/science.aav8032](https://doi.org/10.1126/science.aav8032)。[原本・利用条件](research/ryugu-shape/README.md)と [加工したデータの表示](THIRD-PARTY.txt)を参照。元の 25,350 頂点、49,152 三角形の辺長の中央値は 11.36 m、平均は 11.75 m。約 11 m は形を表す細かさの目安で、位置精度を保証する値ではない。

**座標**　同梱の説明に天体固定座標・km とある。同梱の説明に軸の符号と経度 0 の定義は無い。**座標の照合**　OBJ の軸は、公開されている天体固定座標（+Z が北極、+X が経度 0、東経が正）と一致する事を、名前の付いた地形で確かめた。国際的な地名表では南極近くの大岩が南緯 69.8°、東経 274.4°（範囲は南緯 55.8〜83.8°、東経 241.3〜307.4°、差し渡し 160 m）に在り、OBJ で南緯 60° より南の最も突き出た頂点は南緯 75.1°、東経 268.8°、中心距離 492 m（その一帯の平均は 435 m）で、範囲に入る。Y の符号が逆なら東経 91° になるので、鏡像でもない。+Z が自転ベクトルの向きである事は、小天体の北を自転の右ねじの向きに取る国際的な取り決めに拠り、この版のモデルについて直接は確かめていない。 元の原点を保ち、列ベクトルに行列 **1000 diag(1, −1, −1)** を掛けて m にする。ゲームでは +X が経度 0、+Y が東、+Z が北で自転と逆。経度は atan2(y,x)、緯度は atan2(z,√(x²+y²))。**ゲームの緯度・経度は公開の値と向きが逆**：ゲームの緯度 = −公開の緯度、ゲームの東経 = 360° − 公開の東経（ゲームは自転と逆を北とする決まりを前から使っているため。形は回転しただけで、鏡像ではない）。現実の暦との対応は未確認。元の頂点 1、1719、22524、18982 の手計算と[照合](tests/ryugu-shape.mjs)した。

**計算**　[変換器](tools/ryugu-shape.mjs)は各方向の半直線に対し、面の向きによらず交点のうち中心距離が最大のものを採る。候補の絞り込みに立方体の各面 96² 区画、辺上の数値誤差の許容に 10⁻¹² を用いる。0.5° ごとに 720×359 と両極各 1 点。赤道の約 4.4 m 間隔で元の辺長あたり約 2〜3 標本を取る選択。2 cm 刻みに丸め、隣り合う行と列からの予測残差を 24 点ずつ Rice 符号で圧縮した。Base64 で 215,232 バイト。配布時は月面の標高と同じく HTML に 1 回収録し、計算用ワーカーと共有する。経度は周期境界、各極は全経度同値で[双線形補間](src/ryugu-shape.mjs)する。

|計算した量（追加の岩を除く）|原本の三角形|世界の格子|
|---|---:|---:|
|最小・最大中心距離（m）|377.564・525.526（頂点）|377.56・524.72|
|体積（km³）|0.377266830|0.377279530|
|表面積（km²）|2.741014|2.728452|
|体積等価半径（m）|448.250|448.255|

原本は符号付き四面体の和、格子は各軸 2 点ずつのガウス積分。質量 4.50×10¹¹ kg を格子の体積で割ったかさ密度は 1,192.75 kg/m³。重力は依頼40の点質量と遠心力を新しい r で評価し、多面体の重力場や重心のずれによる補正は解かない。原本の体積重心は元の軸で (0.361, 0.160, 0.013) m。検索用に最小半径を下回る 370 m の球、表示用に最大半径を切り上げた 526 m を使う。

**計算・失われる形**　量子化だけの半径誤差は最大 0.0100 m、二乗平均平方根（RMS）0.00576 m。原点に背を向ける 23 面（計 4,653.75 m²）やその下の空間を一つの半径で表せない。格子の 181 方向に複数の異なる交点があり、北緯 76.5° 東経 90° では 422.129、429.349、488.921 m のうち外側だけを残す。外側の距離は張り出しの縁で飛び、連続格子では急斜面になる。全区画の中央で元の外側と比べると RMS 0.533 m、最大 62.792 m。元の面重心そのものとの比較は RMS 1.202 m、最大 71.176 m。[差の分布と標本の定義](docs/ryugu46.md)を参照。

**仮定・岩と採掘**　直径 13 m 以上を二重に足さない。20 m 以上は実測の形に含まれる。解像度と境界値 13 m の間には不確かさがある。旧版の抽選中だけ半径 410 m 上の重複判定に大きい岩の候補も参加させ、残る岩の番号と緯度・経度を保存する。接触・把持・遮光に欠番を使わない。16 m 角の索引で検索し、足元の放物面が重なれば高い方の表面を採る。岩と表層の仮定密度 1,190 kg/m³ は据え置く。

|直径（下限を含む）|旧版の個数|現在の追加数|
|---|---:|---:|
|20 m 以上|129|0|
|13〜20 m|220|0|
|5〜13 m|4,051|4,051|
|4〜5 m|3,548|3,548|
|2〜4 m|19,728|19,728|

採掘の鍵と初期量は旧基準面の 469 列のまま。旧式は [区画の帳簿](docs/world40.md)と旧保存の中心距離の復元だけに使う。実際の斜面と区画面積の差は、厚さと採取率とともに仮定に含める。掘る地点と跡は同じ緯度・経度で新しい地面に載る。

**計算と近似**　降下の着地も跳躍と同じ局所法線と反発・摩擦を使う。地面と岩を囲む半径 526 + 6.5 m（直径 13 m 未満の岩を含む）まで接近し得る刻みでは、軌道を従来の接地付近の刻み幅 0.5 m を目安に分けて交差を調べる。機体と岩の支持力には実効重力の法線成分を、機体には光圧の法線成分も用いる。掘削反力による離陸はその法線に沿う。会合点は緯度・経度 0° の地面の上 20 m。太陽高度は従来どおり中心からの鉛直を基準とし、発電と鏡は依頼40の追尾・入射角、32 m 以内の岩の遮光を維持する。飛行時の地平線は直下の基準半径の球で近似。遠くの地形の影は全景の描画で扱い、電力や熱には反映しない。

**仮定・表示**　0.5° 格子の各辺を n 分割し、四隅の最大高低差が 6n m か対角ごとの高さの和の差が 0.6n² m を超えると n を 1 から最大 32 まで倍増する。後者が 0.12n² m を超えるか隣が細かいときは中心点を加える。視点近く ±2° は n ≥ 16、中央 ±1° は n = 32。三角形と双線形補間のずれや継ぎ目を抑えるための値。脚先は機体の上方向に沿った交点を最大 24 回、区間 0.01 mm を目安に二分する。爪は機体側の高さ 0.328 m（既存の腕の基部）から岩の中心軸上で半径の 0.2 倍の高さへ向けて最初に当たる描画面に合わせる。0.2 は手前の斜面を捉えるための表示上の仮定。地図は北西光の陰影として 128 + 125 (東勾配 − 北勾配) / √(1 + 東勾配² + 北勾配²) を重ねる。反射率 0.045、露出、太陽の強さは維持。[表示と限界](docs/ryugu-view40.md)。

**保存の移行**　版38までの機体・受信済み報告・送信中の報告をそれぞれの時刻で移行。接地は高さ 0、飛行中は旧地面と高度の和から新しい地面を引き、速度を保って以後の軌道だけ再積分する。版34は当時の半径 450 m を使う。新地面内だけ上空 20 m に移す。欠番の把持解除と埋没の補正は報告に表示。計画や掘削の履歴は保存する。把持開始時の腕の到達範囲は従来どおり。移行で縁までの距離が変わっても、閉じた爪の支持力には保持中の岩番号を使う。過去に送信した予測は当時の記録として保持し、受信済みで飛行中の経路はその報告から先を更新する。

#### 岩の表情と表層のがれき（依頼48）

**観測の出典**　[Jaumann ほか (2019), Science 365, 817–820](https://doi.org/10.1126/science.aaw8627) の MASCOT 近接像に見られる、暗く凹凸の多い岩、やや明るく角ばった岩、小さな明るい包有物、細粒の堆積が目立たない表面を参考にした。[Sugita ほか (2019), Science 364](https://doi.org/10.1126/science.aaw0422) は、はやぶさ2の観測による地形と岩塊の分布を扱う。以下の比率・寸法は表示のために選んだ値で、着地点ごとの観測値は分からない。

**表示だけの仮定**　[岩](src/ryugu-boulders.mjs)は番号に応じて凹凸型 60%、角張った型 40% の確率。割れ溝は 22%、残りの 25% に板状の肩を作る。接触用の高さを H = a − d²/a とし、描く頂点の高さを H − 0.47a 以上 H 以下に制限する。頂上は a、裾の水平距離は概ね 0.78a〜a、裾の埋め込みは 6 cm を目標とする。[肌](src/ryugu-minerals.mjs)は天体に固定した三方向の投影を合成し、亀裂、くぼみ、明るい粒を表す。地形の表示変位は半径方向に最大 ±12 mm。機体直下では変位と小石を抑える。

**表示だけの仮定**　[小石](src/ryugu-stones.mjs)は直径 0.041〜1.99 m。径をほぼ 2 倍ずつに区切り、各帯内の確率密度を直径の −3 乗に比例させる。形は 6 種、幅は径の 49〜99%、高さ方向の縮尺は 43〜100%。崩れた破片が残ると仮定し、岩の裾ほど候補を増やす。小石、肌、陰影には質量や接触を与えず、日照・把持・採掘量・保存内容に反映しない。

**表示だけの仮定**　機体付近の昼間は空からの散乱光を入れず、既存の星明かりは残す。照り返しを有効にした場合、水平な無限平面のランバート反射を 1 回だけ近似する。入射方向に垂直な面の直達照度を E、太陽高度を α、面法線と鉛直のなす角を β とすると、地面から受ける照度は E × 0.045 × max(0, sin α) × (1 − cos β) / 2。最後の因子は受光面から見た下半球の投影面積比。正午の鉛直壁で最大 2.25%、水平な上向き面で 0。周囲の斜面、岩の遮蔽、多重反射を解いていない。反射率の基準 0.045、太陽の強さ、露出則は維持した。[比較画像と測定](docs/ryugu48.md)。

## 波で判定する板の実験室（依頼47）

依頼主の別プロジェクト「LUNA 60 3D」から計算と例を移植した[独立の実験室](docs/luna47.md)。世界の計算対象に含めない。世界の時計は他の実験ノートと同様に止まり、着陸・機体・資材・資金・契約・保存（版39）に接続しない。設定とセルの編集は閉じると消える。

**仮定**　10 m 角の合成地形を 0.5 m 間隔で観測済みとし、20 × 20 点の高さを波の位相へ変換する。強調時は近似平面からのずれの絶対値 e に応じて振幅を 1 + (e / 0.15 m)³ とし、入力電力を正規化する。学習条件は 60 GHz、50 mm 角の位相板 3 枚、各 20 × 20 セル、刻み 2.5 mm、間隔 25 mm。通常の電力透過率は 0.95、非線形セルは局所強度 I に対して 0.95 − 0.90 I³ / (I³ + 0.064)。傾き 5° 以上または平面からの最大のずれ 30 cm 以上を除外とする実験用の基準。

**計算結果**　レイリー・ゾンマーフェルトのスカラー回折を各区間で計算する。左右の受信域（各 6 × 6 セル）の電力を総入力電力で割って比較し、大きい側を選ぶ。100 × 100 点の元地形に基準を適用した正解と、観測だけに同じ基準を当てた直接計算を併記する。いずれも着陸の可否や成功確率を示さない。

**実測値**　なし。造形と電波の測定は未実施。材料の比誘電率などは未確認で、板の厚みや製造可能性を推定しない。試験片の電磁場比較（FDTD）も対象外。

## 依頼 50　工場を増やす仕組み（種工場）

依頼 50 で足した決まりは以下の 4 つ。基地内で、生産設備一式が同じ機能の一式を作り、さらにその一式でも製作できる範囲を試す。発電所・着陸船・無線・輸送網まで含む基地の複製や、完全自給は前提にしない。[試走の記録と手計算](docs/seed50.md)では、現在の組合せで何日かかったかを測る。製造日数を決める倍率は設けていない。

### 1　共用設備にも月産の型を足す

[部品表](src/machines.mjs)は依頼 23 と同じ方法。実機データのない以下の入力は全て**仮定**。括弧内は比較用に想定する幅であり、試走で変更した値や統計的な信頼区間ではない。既存の同種機の大きさと用途から、ふるいは振動駆動、焼結炉は耐熱材と装入機、移載腕は既存の結合機と同等の走行部、押出機は加圧駆動、組立台は位置決め機と小型試験台を想定した。比較用の地球製の質量と基準寿命は既存の輸送品の積載質量や交換時期を変更しない。

| 機種 | 地球製の比較 kg | 月産完成 kg | 駆動・加熱 kW | 比較寿命 h | 駆動組数 | 用途別に追加するもの |
|---|---:|---:|---:|---:|---:|---|
| ふるい | 160 (100–240) | 184 (130–290) | 1.5 (0.75–3) | 6,000 (3,000–12,000) | 1 (1–2) | なし |
| 焼結炉 | 350 (240–520) | 390 (280–620) | 8 (4–16) | 3,000 (1,500–6,000) | 1 (1–2) | 地球製の内張り 1 組 (1–2) |
| 移載腕 | 60 (40–90) | 78 (50–120) | 0.3 (0.15–0.6) | 2,500 (1,250–5,000) | 1 (1–3) | 地球製カメラ 1 組 (1–2) |
| 押出機 | 140 (90–210) | 162 (110–260) | 3 (1.5–6) | 4,000 (2,000–8,000) | 1 (1–2) | 月産の切削工具 1 個 (1–2) |
| 組立台 | 110 (70–170) | 128 (85–210) | 2 (1–4) | 5,000 (2,500–10,000) | 1 (1–3) | なし |

制御器の消費は別計上。各機の完成質量 M から部品の合計を引いた残量を焼結材とし、既存の鋳造・押出・切削・巻線などで作った部品を組み付ける。本体の焼結と組立には従来の単位質量当たりの仕事を適用する。地球製部品の質量を E とすると、月産比率は (M − E) / M、補給効率は地球製の比較質量 / E。速度比は 0.8 × モーター効率 × 減速機効率 × 制御による比 (チップ 1、その他 0.92)。寿命はモーター・減速機・制御器（検出器を含む）の寿命の最小値。部品ごとに既存の摩耗・線量・予熱・交換を適用する。

**境界**　上の 5 機種にコンベヤ、巻線機、旋盤、電解炉、鋳造機、金属プリンタ、ガラス炉を加えた固定 12 機種各 1 台を一式とする。採掘と据付のロボットは複数の工場を担当できる。閉鎖率は境界内で製造を実証した各設計の月産質量合計 / 全機種各 1 台の完成質量合計。従来 9 機種 1,228 kg の契約判定を維持し、固定設備 1,882 kg と、移動機も含む 14 機種 2,170 kg を別集計する。次の一式に要る地球製 kg は選択中の設計で固定 12 台の E を合計する。標準設計で 73.8 kg、全機種実証後の固定設備の閉鎖率は 1,808.2 / 1,882 ≈ 96.08 %。架台、給電網、補修消耗品と材料の再処理はこの部品表の外にある。

### 2　工場一式ごとに 1 件を並行して進める

[工場の接続と給電](src/factories.mjs)では、同じ区画を重複使用せず、基地起点と接合済みレールでつながった機器を選ぶ。機器が載る区画も外側に搬送用のレールを持つと**仮定**。移載腕がその上を走って各区画の受け口まで届く。固定半径や区画数で制限しない。一式を組む指示がなければ従来の工程の応援に使える。独立化で製造は始まらない。組立台には既存のモーター・制御器の試験機能を含める。専用の磁気試験、薄膜蒸着、基地の切替盤の配線は標準設計の一式を作るのに必須でないため主工場に残す。発電、蓄電、配電、酸素の回収と貯蔵、採掘土の荷降ろしは基地で共用する。

**材料**　砂は共通ホッパーから各ふるいの実効出力の合計で既存の処理熱量 30 kJ/kg と歩留まりに従って供給する。固体はロット情報を含め共通の棚で引き当てる。追加工場では 1 件あたり代表 1 往復（**仮定**の幅 1–3 往復）で投入と返送をまとめて計上する。移動時間は各機までの最短所要時間の最大値を D として、つかむ 4 s ＋ 2D ＋ 置く 4 s。D は水平距離 / 0.6 m/s と上下距離 / 0.15 m/s の合計を経路ごとに比較する。数値は既存の PLANT。移載腕とコンベヤの各速度比 × 給電率の小さい方で進み、通電が途絶えれば止まる。両方の電力と摩耗を計上する。個々の荷の容積、外側レールでのすれ違い・渋滞は省略。鉄浴の質量・組成、スラグ、電極・ノズルは工場ごとに保有し、融体を他工場へ瞬時に融通しない。電極・ノズルはその工場に交換を指示し、共通在庫を消費する。

**電力と熱**　各区画の負荷は既存の優先順・時間帯・遮断・同順内の比例配分に入れる。最終 tick は残りの仕事量までに抑え、同時に終わる複数の負荷が余した電力を同じ順の残りに配る。浴を維持する熱量を先に払い、各工程は定格、実機の速度、使える電力、放熱で制約される。炉壁、造形台、ガラスには従来の温度・熱容量・放射式を独立に適用する。主工場の応援に戻した電解炉は温度と電極を保持し、再接続時に経過時間分の無通電冷却を既存の 60 s 以下の刻みで計上する。予熱や部品の通電寿命は実際の駆動回路に帰属する。

独立工場には工程用 1 面と作動中の各機の筐体放熱面（待機時は 1 面）を見込む。各面は既存の panelKW = σ × 1.8 m² × (450⁴ − 300⁴) / 1,000 ≈ 3.359 kW。筐体と工程用の各 1 面相当（**仮定**の幅はそれぞれ面積 0.9–3.6 m²）は表の完成質量内とする。試験台固有の放熱は既存式、ふるいは共用砂系で扱う。起動中は制御・検出器の入力を計上し、必要な予熱が終わるまで軸・移載・浴の加熱を止める。三極管制御と差動変圧器式検出器の試験例では、移載腕・コンベヤ・保温を同時に起動して 3 × 2.579866 ≈ 7.740 kW、4 面の上限 13.435 kW 以内になった。

### 3　採掘ローバーと結合ロボットの台数上限を外す

採掘ローバーは実在する機体に回路と番号を割り当てる。輸送可能数は便の残り質量・容積それぞれを選択機体の質量・容積で割った整数の小さい方。飛行中、着陸済み、組立中、搬出待ち、稼働中を区別する。充電位置と出庫位置、接触、砂、駆動、電池、地球製部品の従来条件を残す。遠い機体の接触候補を落とす 2 m は計算の省略に使う包囲幅で、既存車体の最大長 0.836 + 0.36 m より大きい。接触距離の式は同じ。

結合ロボットは従来の船上 2 か所を使用し、追加の 1 台につき空き区画 1 個（**仮定**の幅 1–2 区画）を[待機場所](src/builder-berths.mjs)にする。起点から空きレールをたどる木の末端で、従来の頭上余裕 0.74 m を確保できる所を使う。通過区画や作業予定地を塞がず、帰路を断つ設置や撤去はできない。作業時は空荷で待機区画から船へ来て、作業後は船から待機区画へ戻る。移動の電力・時間と架台の荷重を扱う。資材を渡す船の横行台は共用なので、据付は引き続き 1 件ずつ。増設優先を選ばないときは既存の地球製機体・寿命に達した機体の交換を優先する。

### 4　操作する人が指定した品目を作り続ける

[生産計画](src/production-plan.mjs)は各工場の明示的な指令。作業が空いた時に上から順に、在庫 ＋ 予約済み未完成量が目標を下回り、材料・設備・置き場の条件がそろう行を 1 件だけ着手する。共有在庫には他工場の仕掛かりも数える。機体は保有台数、溶鉄は各炉内の kg で判定。1 件の出来高未満の不足でも 1 件を製造する。停止・並べ替え・削除は次の着手に反映し、作業中の 1 件の一時停止は別操作。計画なしの 1 回注文を残し、材料の追加注文、地球への発注、設置・独立化は自動で行わない。

### 観測の方法

- [増殖の計器](src/growth.mjs)は製造を受けられる一式（指示待ちを含む）、採掘・結合機の保有台数、月産太陽電池の定格 kW、据付月産 kg の変化時刻を保存する。主工場は電解炉・旋盤・ガラス炉・押出機・金属プリンタ・焼結炉・ふるい・レールと専用化されていない巻線機がそろう場合に数える。独立工場は 12 機が残り故障していないことが条件。定格は区画と完成塔の月産パネル枚数 × 既存面積 × 太陽定数 × 選択効率 / 1,000。実発電は日照や向きで異なる。据付月産 kg は従来の origin の local、地球 1 kg あたりは local / 到着累計 imported とする。到着のないときは未確定。
- 量 x の実測倍加日数は、直近の正値の期間で x/2 以下を記録した最後の変化時刻から現在までの秒数 / 86,400。段階的に増えて半分ちょうどを飛ばす場合を含む。正の初回値 x₀、経過日数 d による見込みは d × x₀ / (x − x₀)。伸びがないとき、過去の記録が足りないときは未確定。版 40 から記録し、版 39 以前の保存と各出発点には過去の倍加を補わない。
- 直近 24 時間（表示窓の**仮定** 6–72 時間）の待機を 30 tick/s の区間と記録窓との共通部分で集計する。材料・設備、電力、放熱、搬出口・置き場、地球製部品、指示なし、故障のいずれかに 1 回だけ割り当てる。部分給電でも進んでいる時間は停止に含めない。計画を止めた時間や注文前の任意の待機は指示なしに含む。
- 「使う」の参考は [依頼 31 の 5 km 敷設](docs/flow31.md)。敷設機 1 台の定格 6 kW について、現在の発電と他の需要を維持し既存の優先順で割り当て直した給電率を f とする。工期は 126.26 年 / f。蓄電池からの一時的な放電を含めず、f = 0 で未確定。資材製造・運搬や将来の日照は含まない。一式が増えても敷設機の台数を勝手に増やさない。

### 考え方の出典

依頼で示された要旨の範囲に限る。NASA の 1980 年夏季研究 [Advanced Automation for Space Missions, NASA CP-2255](https://ntrs.nasa.gov/citations/19830007081) は遠隔操作と作り替えができる自動工場が複製を作り、その複製も同じ機能を持つ構想。Metzger, Muscatello, Mueller, Mantovani (2013), *Journal of Aerospace Engineering* 26(2), 18–29, [arXiv:1612.03238](https://arxiv.org/abs/1612.03238) は地球からの供給に依存する初期段階から自立へ移る考え方を扱う。ここでは世代ごとの地球製質量と倍加時間を観測する。文献の規模・年数をこの世界の定数や目標には採用していない。

<a id="ground61"></a>
## 依頼61　運ぶ・建てる・載せる・受け取るの担い手

操作の説明は [docs/ground61.md](docs/ground61.md)。結合ロボットの 2 組目の車輪は「近接模型」の節に記す。以下の質量、寸法、時間は、式を示したものを除いて**仮定**。

### 離れたフレーム

- 1 群は自分の原点を持つ独立した剛体。基地と同じ支点・沈下・傾き・部材強度の計算を群ごとに解く。基地とは力も熱も渡し合わない。範囲は原点から 14 m、180 区画まで。
- 担当のローバーがクレートを荷台に積み、結合ロボットを同乗させる。結合ロボットは停車した荷台から部材を置く。腕は 1.2 m × 2、肩は車輪の下端から 1.19 m。届かない高さは指示の時に断る。1 往復に部材 1 個、荷台に入らない機器は複数のクレートに分ける。
- 置ける機器は、発電（フィルム、追尾式パネル、月産太陽電池）、蓄電池、蓄熱ブロック、断熱材。電力は連系線が健全で投入されている間だけ基地と合算する。材料の出し入れが要る機器は、運ぶ担い手が無いので置けない。
- 高さ 1.9 m 未満の床の下はローバーが通れない。

### マスドライバーの積み込み

- 容器は焼結材を炉で焼いたもの。質量は 0.3 × kg^(2/3) kg。厚さ約 3 mm の殻が荷の表面積に比例するとした。10 kg で 1.39 kg、100 kg で 6.46 kg。焼く仕事は通常の焼結と同じ 1 kg 当たりの熱量で、定格 8 kW。容器込みの質量を加速し、受け取り側の上限とも比べる。試射で戻った容器は、同じ重さの荷に使い回す。
- 搬送機は 5 m の樋 1 本 42 kg、0.1 m³、3 Cr。月産は 1 本あたり板 36 kg と繊維 3 kg。本数は直線の区間ごとに長さを 5 m で割った切り上げ。1 本ごとに 1 往復と、12 秒＋1 m あたり 3 秒の溝掘り・埋戻しを行う。設備から 1.4 m、着陸場から 3.4 m、着陸機の脚の半径＋0.4 m より内側は掘れない。ドックと起点を結ぶ直線がふさがるときは、1 m 間隔の点を通る最短路を求め、見通せる区間をまとめて曲がり角を減らす。角では上流のベルトから次のベルトへ荷を落とす。道が無ければ、その起点は選べない。
- 100 kg までの荷ごとに、結合ロボットの腕 40 秒、巻上機 40 秒。搬送は従来の 0.25 m/s。結合ロボットは腕の作業中だけ通常の作業電力を使い、給電率と摩耗が速さに効く。積み込み中はほかの組立を受けない。
- 以前の保存で完成している走路には、搬送機があるものとして扱う。飛行中と装填中の荷には容器を足さない。

### 受け取り場所

- 1 組 250 kg の内訳は、網 75 kg、支柱とアンカー 8 組 80 kg、ロボット 45 kg、巻き取り機とマット 30 kg、索と予備 20 kg。
- 網は半径 40 m、支柱の高さ 6.2 m。置き場は中心から 46 m、射線に直角の側。
- ロボットの走行は 0.18 m/s。支柱 1 本に 600 秒、網は 0.05 m/s で引いて張る。合計 8 × (31.4 / 0.18 ＋ 600) ＋ 80 / 0.05 ≒ 7,796 秒。
- 荷物 1 個の回収は、距離 m メートルについて 2m / 0.18 ＋ 240 ＋ m / 0.05 秒。46 m で約 1,671 秒。1 か所で同時に 1 個だけ扱い、組を増やしても作業は並行しない。
- 作業 150 W、待機 10 W、太陽電池 350 W、蓄電池 3 kWh（着陸時は満充電）。日照は基地ではなく現地の地平線で判定する。電池が切れて発電が足りなければ、作業は発電の割合まで遅れるか止まり、進み具合は残る。低温による故障は扱わない。
- 網の受け止められる残りは、張り終えた組数 × 300 kg から、網に残る荷の質量を引いた値。定期射出では、飛行中の荷も差し引き、足りなければ 60 秒ごとに確かめ直す。手動の射出は止めず、失う見込みを表示する。
- 以前の保存の網は、張り終えた 1 組として扱う。最初の荷物が届いた時からロボットを扱う。

## 67　高さ 34 m の太陽光発電所

### 参照した数値

依頼で提示された以下の資料の値を用いた。ここでの寸法や荷重は飛行実績を示すものではない。

- Astrobotic の [VSAT-XL 検討](https://www.astrobotic.com/astrobotic-awarded-lunar-power-study-with-vsat-xl/)と[開発概要](https://www.astrobotic.com/astrobotic-developing-xl-solar-array-tech-for-lunar-power-infrastructure/)にある高さ 34 m、幅 12.5 m、受光部の長さ 20 m、下端 10 m 以上、50 kW と水平調整・追尾。
- NASA VSAT（NTRS [20230012849](https://ntrs.nasa.gov/citations/20230012849)、[20240004914](https://ntrs.nasa.gov/citations/20240004914)）の比出力 45 W/kg 以上、目標 65 W/kg、1 軸 360°、設置傾斜 15°。極域の日周運動は約 12°/地球日（[20205002844](https://ntrs.nasa.gov/citations/20205002844)）。実際の方位と高度は既存の天体計算に従う。
- NASA Tall Lunar Tower（[20250001459](https://ntrs.nasa.gov/citations/20250001459)）の 25 m 超の段積みトラス、月面重力と水平 0.15 g の設計荷重。50 kW 級を並べて 1 MW にする比較（[20220017244](https://ntrs.nasa.gov/citations/20220017244)）。

### このシミュレーションの仮定

- 依頼の設計案に合わせ、立てた受光面を幅 12 m、高さ 20 m、下端 10 m に統一。3 × 2 m を 4 列 10 段。姿勢は単軸の理想追尾で、日射 1361 W/m²、月製は既存の初期効率 4.5 %、地球製は 50 kW から逆算。発電中の駆動と制御を 80 W 上限の自家消費、光の反射率を 12 % とする。追尾の起動過渡と無電源時の軸の運動は省略。専用線は既存の cable を 100 m 単位で使用、3.7 kg/巻、直流 2 kV、片道 5 mm² の往復、アルミ抵抗率 2.82 × 10⁻⁸ Ω·m。損失は送出電力を電圧で割った電流による I²R、送出量で頭打ち。線量 25、熱サイクル 500 の指数減衰と既存設定の寿命倍率、ほこり、故障、時間割を適用。
- 月製は柱 20 kg/m、桁 10 kg/m、パネル 16.3 kg/枚、脚・旋回・巻き上げ等 628 kg、合計 2,200 kg。高さの代表値は柱 17 m、桁と受光部 20 m、巻き上げ等 100 kg を 26 m、残りを 0.6 m。地球製は 50,000 / 65 を丸めて 769 kg、柱 200 kg、桁 40 kg、パネル 400 kg、残り 129 kg。伸縮式の地球製 34 m はゲーム内の設計案。受光部は前方 1.2 m に偏心。主材の比較計算は許容 100 MPa、鋼 7,850 kg/m³。接合部の降伏や座屈は未計算。
- 足は東西・南北とも中心から ±4 m。地形 4 点を平面に当てはめ、勾配のうち tan 15° までを脚で相殺。中心と脚の支持面に 0.12 m の台を取る。4 箱に砂を均等分配。内寸 1.46 m 角、深さ 0.85 m、既存のかさ密度 1,500 kg/m³、合計上限 10,871 kg。設計用の地球重力 9.80665 m/s² × 0.15 と自重の月面重力 1.624 m/s² を区別。安全率の目安は 1.5。現場で地震は起こさず、実際の重心とローバーの停止力（作用高さ 0.75 m）で倒れるか判定。地形変更、取付時、接触時と追尾中の 1 分ごとに更新。転倒は高さ 1.4 m の支点、等価長 17 m、角度 g月 t² / (2 × 17)。柱の外接半径 0.85 m、受光面の厚み方向 0.09 m、1 m 間隔の接触点で地面まで二分探索（上限 0.8π、18 回）。
- 施工は既存の大工事と同じ運搬車と結合ロボットを確保。現場は北 7 m、引込端は北 1.06 m。端末用に 4 m を見込み、約 0.35 m ごとに走行軌跡で敷設。積載は車両上限からロボット分を除き最大 0.25 m³、パネル 0.025 m³/枚、巻線 0.012 m³/巻、他の月製部品は 1,500 kg/m³ 換算。地球製の価格と梱包は既存の輸入面 40 枚分の 1,800 Cr、8 m³ を 5 品に配分。月製に要る地球由来の直接投入は 6 kg。新設レシピ、材料量、加工残り、価格・体積の割り振りは[部品表](docs/park67.md#一基の部品)の全数値を仮定とする。
- 現場は仮設給電。ウインチ 400 W に既存の結合ロボットと掘削工具の消費、往復線の損失を加算。東西 ±2.25 m、北 6.75 m の 2 か所から既存の 570 kg 採掘区と同じ半径で一度に最大 5 kg を掘る。工具仕事率、保持力、摩耗、粉じん、地形更新は既存則。腕の時間係数を A として、積み降ろし 4A 秒、脚 32A 秒、結線・修理 12A 秒、各段・桁・受光板 4A 秒と 0.6/A m/s の往復、倒壊後の回収 8A 秒/単位。修理は板 1 kg。解体で掘り跡に砂を戻し、回収部材の破損は見込まない。点検口は北東脚から北 0.941 m、地上 0.64 m、車両中心はさらに北 0.91 m。掘り跡付近は地形 0.1 m ごとに前後 0.3 m の車輪勾配を既存の 20 % 制限と照合する。
- 配置と移動の接触判定は外形の近似。旋回台半径 1.35 m、箱 1.04 m、斜めの脚は半幅 0.2 m、経路では脚に沿って 3 点の半径 0.55 m の円。建設時は 12.25 m の相互間隔、ほかの設備にはその外形に基礎の半径約 6 m を加えた範囲で重複を調べる。地形は既存 LOLA の範囲（投影座標で ±12.5 km）。経路の障害物 64 件以上は 16 m 格子に索引を作る。1 回 256 基の制限は相互投影の組合せと経路探索の処理量を抑えるため。追加注文できる。
- 受光面を 3 等分した高さの中心で地平線を評価。相互の影は投影した長方形の合併面積。建物などは外接箱。稼働時は方位 0.0001 rad、高度 0.00001 rad の刻みで結果を再利用。年間予測では地平線を方位 5° 刻みで線形補間し、365.25 日を 3 時間ごとに中点で積分。方位図は高度 1.5°、方位 2° 刻み。地図の影は中心線で地表を 0.6～25 m 間隔で調べた概略。
- 描画の寸法、歯車、ワイヤ、反射防止膜、距離による簡略化は[描画の設計と検査](docs/park67.md#描画の設計と検査)に示す仮定。形状と見た目の補間は世界の発電・荷重計算に使わない。

## 68　重工場と大型掘削機

### 土工の形と質量

**根拠**　既存の `SOIL` の密度 1,500 kg/m³ と内部摩擦角 35°、`terrain` の 0.1 m 格子を使う。掘削前後でかさ密度は同じ、安息角は内部摩擦角と同じと仮定した。これは既存の地面の上に加える変化量のモデルである。

**形の仮定**　円は半径から中心距離を引いた値、矩形は最短の辺までの距離を内側距離 r とする。高さの絶対値は `max(0, min(指定量, r × 勾配))`。斜路の指定深さは南端の 0 から北端の指定値まで線形に増す。最深部・天端は元の地面からの相対指定。指定のり面は標準30°、範囲0.1～35°。0.5 m ごとの測量点で既存地面の0.1 m前後差の最大勾配を求め、tan 35° からその分を引いた値で勾配を制限する。手動ではドラム幅を基線とする。余裕がない場所では新しい形を開始できない。地図の数値範囲は中心座標±1,200 m、幅・長さ0.5～200 m、深さ・高さ20 mまでとし、作業域の判定も行う。微小な凹凸、後から重なる工事や衝突跡まで含めた斜面崩壊は解かない。

**進み方の仮定**　幅を3.5 m以下の等幅に割り、西から順に南北を往復する。帯の西端から東への距離を u、帯幅を b、刃先が通り越した距離を v として、既掘部分と今回の切り口の包絡線 `max(0,min(b−u,max(−u,v))) × 勾配` でも高さを制限する。0.1 m以下ごとの進行位置の間を線形補間する。掘削が負、盛土が正。全格子点でこの差の絶対値を積算し、0.01 m²と密度を掛けたものが運ぶ質量。各点が動き始める位置と止まる位置だけから累計表を作る。表は保存せず、進行位置と累計 kg を保存する。手動は前後のドラムの中心ごとに直径3.5 m、深さ上限1.2 mの円として扱い、1 m移動すると新しい切り口を作る。

### 台車とドラム

**根拠**　依頼68で提示された NASA IPEx / RASSOR の逆回転方式を使う。IPEx の月の1日当たり10,000 kgは原機の計画値。大型機の能力は以下の仮定から計算した。月重力1.624 m/s²、車輪の沈みと引く力は既存の `wheel()`、電池効率と保温・低温限界はローバー、線量は既存の宇宙線・原子炉の計算を共用する。

- **寸法の仮定**　月産8,400 kgと輸入1,602 kgで空車10,002 kg。荷12,000 kg、重し8,000 kgを足して慣性を求める。4輪、直径2.2 m、幅0.8 m、軸距3.3 m、左右の輪の中心間3.7 m。前後のドラム中心は機体中心から4.1 m、直径1.8 m、幅3.5 m、充填率45%で各約6 t。全長10 m、幅4.5 m。重しは荷からのみ移す。工場は東端の受け口、発電所は北東の箱の外側に停車して降ろす。停車点は中心からそれぞれ東14.65 m、東4 m・北10.8 m。投入時の末端の受け渡しは一括した機構と仮定する。
- **走行の仮定**　前後それぞれ左右の接地高の平均から縦勾配 g を計算し、1輪の垂直荷重は `W = 質量 × 1.624 / (4√(1+g²))`。牽引力は4(H−Rc)、接地圧は W/(幅 × 接地長)。すべりを10回の二分法で逆算し、加速度は駆動力から斜面方向の重力と転がり抵抗を引き質量で割る。路面の締まりは既存の履歴、舗装部の剛性は8倍。駆動24 kN、制動4.8 kNを上限とし、接地せん断力でも制限。効率80%、回生なし。最大指令速度0.5 m/s、旋回0.18 rad/s。接触は前後0、±1.65、±3.3 mの断面を半径2.3 m、ドラム側1.78 mの円で近似する。轍は爪32枚、最大圧力を幅方向9点、移動約4 cmごとに残し、長い移動は7.5 cm以下に分割する。
- **作業の仮定**　逆回転による水平反力の差を0とし、前後合計60 kW、2,500 J/kgで最大24 kg/s。帯では先頭のドラムが実際に進んだ距離でも制限する。逆転荷下ろしと重し移動は50 kg/s、120 J/kg。回転0.8 rad/s、昇降は全行程6秒、2 kW。手動は1/30秒、作業指令は最長0.5秒で更新する。操舵は速度指令を残距離の0.75倍と減速度0.12 m/s²の停止距離でも制限し、向きが0.04 rad超ずれていれば減速する。位置決め許容差5.5 cm、向き0.003 rad。直線の経路を使い、障害物は自動回避しない。
- **電力と劣化の仮定**　84個で100.8 kWh、充電効率90%、放電効率95%。基地か稼働中の発電所から15 m以内で接続、母線から最大60 kW。接続線の損失は効率に含む。往復充電を選ぶと指示地点、そこから接続できない時は基地北12 mへ戻る。電子機器は稼働160 W、待機8 W。断熱部16 m²、熱容量は空車質量×900 J/(kg K)、293 K保温、233 K未満で走行に使える電池容量が半分、193 K未満で制御停止。線量による既存の残存率を駆動力に掛ける。砂の付着度は、すべりで増やした走行距離100 kmまたは砂の取り扱い4,000 tで1、旋回は1 rad当たり2 mとする。最大で駆動力30%減、抵抗20%増。摩耗ありでは寿命1,200稼働時間を付着度に応じ最大3倍速く消費。点検は中心から4 m以内の空いた腕付きローバーと機上電源0.4 kWで600秒。砂を落とし摩耗を40%にする。故障時は接続可能な場所で予備品2 kgも消費する。

### 重工場の根拠と仮定

鉄の品位からの回収量、酸素量、熱の放射と炉の停止・再加熱には既存の金属加工モデルを使う。大型化の倍率、目標出力、寸法、費用は依頼の設計案をもとにした**仮定**。下記の数値は実機の試験結果を示さない。

- 屋外の床は東西18 m、南北12 m、高さ8 m。東辺中央が砂の受け口、北辺中央が部材の受け渡し口。基地の受け口から工場の北辺中央までの給電線は100 mまで。電源に直流2 kV、アルミ5 mm²の往復線4組を含め、抵抗率は既存の2.82 × 10⁻⁸ Ω·m。片道の直線距離を L、端子電力を P kW とすると、母線の需要は P + kP² kW、k = 2 × 2.82 × 10⁻⁸ L × 1000 / (4 × 5 × 10⁻⁶ × 2000²)。不足時は実際の分配電力から二次式を逆算する。給電源は基地に接続した発電所などと蓄電池。酸素の配管も給電線に沿うと仮定し、基地の既存タンクに余裕がある量を回収する。工場表示の酸素量は放出分も含む累計。
- 電解炉は8 kWの25倍となる200 kW。炉壁の熱容量は25 × 24 kJ/K。相似な炉壁の有効放射面積を 0.0012 × 25^(2/3) m² とし、既存の `radiate` で300 Kへの正味の損失を計算する。1873 Kでは7.155 kW。保温を優先し、温度が下がれば未処理分を残して止まる。凝固後の再開も1873 Kまで再加熱する。凝固による破損や追加の潜熱は入れていない。炉壁以外は連続して冷却・取り出すため、高温の金属を溜め続けない。放射の線形化は温度変化中60秒以下で更新する。
- 原料1 kg当たり5.4 MJの電解電力の半分が化学エネルギー、残りは冷却系で放熱。放熱板は片面実面積30 m²、両面、放射率0.9、有効面積54 m²。450 Kで100.759 kW。炉壁からの放射と配線の熱は別勘定。鉄14質量%なら金属は0.85 × 0.14 + 0.01 = 0.129 kg/kg。ふるいに残った粒とドラムの砂は品位を質量で平均し、基地の焼結前の細粒は品位記録がないので14%と仮定。輸入した焼結材は使わない。内張り込みの電極400 kgのうち電極200 kgは従来の8 kg電極の25組分。交換までの原料は25 × 60 × 120 = 180,000 kg、原料の運搬指示1回の上限にも使う。交換した旧一式は工場で保管。
- 圧延・鍛造・溶接は専用の60 kW駆動で1 kg当たり鋳造0.35、圧延1、仕上げ0.45の合計1.8 MJ。切り戻しは工程内で再使用し、正味歩留まり100%と仮定。同じ制御器と冷却系を使うので電解と交互に運転する。天井クレーンは定格2 t。引き渡す組は車載上限以下のため、吊り上げで定格を超えない。巻き上げと固定の動力は荷役・加工電力に含める。揺れや吊り荷の変形は計算しない。
- [製造と運搬の部品表](docs/heavy-production68.md)で月産部材の割り付けと輸入品の数を定める。輸入品1組当たりの梱包数・価格・容積・質量は冒頭の Optional item 表の仮定。専用輸入品は各64組、1.2 kWhの走行用電池は従来と同じ仕様で保管枠を128組に拡張。84個の電池は地球で充電済みとして出荷する。重工場の分割部材は各20 kg。荷台は0.25 m³、積載可能質量から同乗する結合ロボットの質量を引く。月産部材の梱包密度は既存の1,500 kg/m³。大工事と同じ腕の時間係数 A を使い、積み・降ろし・帰還時の載せ替えに各4A秒、工場で拾う場合はさらに4A秒、固定は1便の質量を20 kg単位に切り上げて1単位4A秒。砂を受け口に移す最終動作は1A秒。見積もりは平地・直線での車輪動力、腕の460 W、既存の充電器での補充時間を使用。実走はローバーの電力・経路・運搬速度で積算する。
- 配置は工場と機体の外接長方形を基準とする。既存の町の建物と設備は約2 m間隔・半径1.42 mで検査し、ローバーとセルは0.7 m、発電所基礎は5.1 mを見込む。接近地点は受け渡し口から外に2 m、工場での受け取りは指定点から0.16 m以内とする。施工中の進み具合は実際に据え付けた質量の比。未据え付けの運搬荷と完成分を分ける。

### 重機の外観と姿勢の仮定（初版）

- 機体座標の前方を +X とし、車軸の中心は前後 ±1.65 m、左右 ±1.85 m。カメラは前へ1.25 m、高さ3.25 m。ドラムの腕の回転軸は高さ2.52 m、軸から先端への水平距離2.45 m、下がり1.60 mを基準とする。車輪は幅方向3点と前後5点、ドラムは幅方向5点と前後3点で円弧と地表の間を調べる。車輪は計算済みの沈み、刃先は下降時 −51 mm、上昇時 +473 mm を目安に表示。ドラムの角度補正は −0.544〜0.169 rad の範囲で3回まで。車輪のばねの荷重移動、フレームのたわみは省略。
- 重しの箱の内寸は4.30 × 2.24 × 0.56 m。ドラムの土の表面は半径0.786 m、幅3.37 mの内筒の円弧と弦で囲まれた部分の体積で表し、描画更新は左右合計100 kg刻み。真空中の粒には既存の月面重力1.624 m/s²を使う。見た目の初速は掘削時に外向き0.49〜1.31 m/s、上向き0.29〜1.327 m/s、排出時に外向き0.36〜1.18 m/s、下向き0.21 m/s。横向き成分は ±0.36 m/s。直近1.72秒の等速走行を仮定し、粒の大きさは半径3〜15 mm、粒同士の衝突は省略。質量は世界側で一度だけ数える。
- 工場は柱間4.3 mの門形枠5組、左右5.61 mにある計10脚の最高地点から床まで0.17 m。放熱板は各1 × 2.5 mを12枚。炉窓の輝度は既存の3波長の黒体放射に透過率0.034を乗じる。塗膜の摩耗は掘削機240運転時間、工場100 t処理で見た目の上限。砂の付着には走行・作業による累積汚れと、工場周辺の既存の接地圧・着陸記録を使う。工程ごとの表示、距離で省略する部品、各面の色・寸法・汚れの係数は[重機の描画と確認](docs/heavy-view68.md)と同節から参照する描画コードでの仮定。性能計算や資材量はこれらの表示値から逆算しない。

### 68b　車輪と土の接触、作業灯、出発前の見通し

**計算から引き継ぐ値**　接地中は台車の沈み `t.sink` を使う。各車輪の爪の頂点と計算地盤の最小の鉛直差を −sink に合わせる。月重力、荷重、回転角、土工の形と進行位置、土の量、炉温、通電、日照、灯火の設定は世界側にある。地面の表示は高さ、土量、圧密履歴、動力や衝突の計算に戻さない。

**以下は表示の仮定**。初版の外観のうち該当する数値を更新した。

- 現行の土の指数 n = 1 では、車輪の式の平均接地圧 P は (2/3)(kc/b + kφ)z。幅 b = 0.8 m の輪が過ぎると未走行時の沈みの48%が残り、溝の深さは最大42 mm。地面の10 cm格子で両肩におよそ10～28 mmの寄り土を作り、接地中は前後にも押す。爪の間の半幅85 mmを平らに近づける。歯の食い込みは18%、最大12 mm。車輪1周32枚、幅64 mm、取付角0.29 rad。足跡と小車輪の上限5 mmは維持。直近は実際の回転角を使い、保存にない古い歯の向きは半径0.5 mの20方向の圧力分布から推定する。交差部では筋を弱める。描画用圧力の上限45 kPaは色と凹凸にだけ使う。
- 掘ったばかりの土は乾燥していて表層より少し暗いと仮定した。線形RGBの係数は 0.875、0.879、0.89。地面を押し固めると細粒の凹凸が減る。掘削底の筋は4分割の口ごとに4本、間隔約21 cm。地表の乱れは位置に固定し、切り口、盛土の重なり、崩れた縁を合わせて上下48 mm以内。盛土の中心は質量表を12 t区切りで逆引きした各区間の中央地点。1工区4,096区間を超える時は隣同士をまとめる。斜面の光の向きは片側約40 cm、粗い格子では約68 cmの高低差で丸める。寄り土と法面の塊は最大1,230個。遠い丘の模様と、上空から見た小さな穴の起伏は測量地形上に重ねた光学的な凹凸で、各々の追加の明暗は±20%以内。
- 口からの粒の位置は直近2.1秒の等速走行と回転を仮定して放出点を求め、鉛直に −1.624 m/s²、空気抵抗なし。掘削時の外向き初速0.37～1.11 m/s、横±0.305 m/s、鉛直−0.21～1.00 m/s。排出時は順に0.45～0.66、±0.095、−0.62～−0.22 m/s。ドラム当たり最大4,352点と機体当たり半径7～28 mmの塊208個で流量を表現する。地表で消し、粒間の衝突は解かない。
- 240時間の使用に加え、車輪は16 km、ドラムは掘削2,000 tで擦れが飽和する。砂の付き方は世界の付着度に走行800 m、稼働8時間までの寄与を加える。前照灯は稼働中の補機160 Wのうち15 W、半角0.6 radと仮定。連動時は活動中に日照率が下がると明るくなる。逆光で見える縁には地表からの拡散反射を含める。
- 工場の外形と10脚による高さの算出は同じ。約40 cmの床下梁と側板を置き、板の上端を越えない範囲で周囲に高さ20～30 cmの土を寄せる。階段下の擦れには処理量を使う。炉窓は3波長の黒体放射に係数0.424を掛け、奥から縁へ短波長を強く減衰。カメラに近い最大2か所の熱い炉口の有効面積を0.329 m²とし、向きと距離の二乗で近傍への照射を弱める。近端は距離の二乗に0.16 m²を加え、4～6 mでゼロまで減らす。細部の遮蔽の再計算は省く。
- 表示の補間と細部も仮定。車輪中心で10 cm格子の三角形と実際の地面の高さの差を取り、最大±48 mmを接地部で補う。遠景で歯が1画素より小さくなったら、受ける直射光のうち最大32%が歯の溝に遮られる。写実と最高で小石の直径分布は維持し、埋没率と厚さを[小石の描画](src/stones.mjs)で調整した。低い太陽の下でも細長い石の上面が見えるよう、土の上に出た部分の反射を強めた。高・最高での重機の塗装と砂には既存の微細な模様を3つの倍率で使う。これらの値は機械の質量、摩擦、消費電力に影響しない。

- 高・最高の白いカバーの継ぎ目は340 × 596 mm間隔、幅4 mm。角から27 mmの位置に半径9 mmの締め具を描く。細粒を表現する画質では、砂の中の小石の上面は傾きを加える前に短径の7.5%まで露出すると仮定し、傾きを元の24%に短径と長径の比を掛けた値に抑える。

**予測と保存の仮定**　旋回の外周は既存の接触円から半径3.30 + 1.78 = 5.08 m。受信済みの周囲が静止したまま、左右各180°、前後30 m、指示では最初の行き先での向き合わせまでを調べる。区間の中点からの移動の上限が2 mm以下になるまで接触候補を細分する。制動距離・指令の遅れは加算しない。保存枠は約5,242,880文字として、同一オリジンのキーと値の合計4,194,304文字から予告する。実際の上限はブラウザーによる。格子番号は差分で14ビットずつ、同値の連続は8方向で最大257点ずつ。整数0～53,999以外の値は倍精度の全ビットを保つ。版40のまま。

## 69　クレーン、六脚運搬機、舗装機

走行、沈み、電池、熱、線量は第68節の台車の式に、車輪の数・直径・幅だけを変えて入れる。寸法と費用は設計上の**仮定**で、実機の試験値ではない。見た目の手本と描画の重さは[4台の重機の形](docs/heavy-machines.md)に分けた。出典は NASA LSMS（NTRS 20250011487）、Tri-ATHLETE（Heverly ほか 2010）、Metzger・Autry 2022（arXiv 2205.00378）。

### クレーン

- 質量は台車7,200 kg、旋回部3,000 kg、腕1,800 kg。旋回部の重心は旋回中心の1 m後ろ、重しの箱は4 m後ろで容量30 m³（45 t）。腕25 m、届く範囲6.47～24.9 m。フックと滑車は180 kg、荷の上限は20 t。
- 倒れるかどうかは、4辺（前後の車軸線と左右の車輪の線）それぞれで、内側の質量×距離の和 ÷ 外側の質量×距離の和を求め、最小の辺で判定する。1未満で倒れる。傾いた地面では、高さ z の質量が z×勾配 だけ谷側へずれる。1.33は画面の目安で、これを下回っても吊れる。荷重を止める隠れた制限は無い。
- 手計算（平地、横向き、辺2.79 m）：10 tを15 m先、砂24 tで 1.53。20 tを8 m先、砂18 t。5 tを24.9 m先、砂24 t。試験で画面と同じ関数を照合する。下書きにあった「砂44 t、余裕1.5」は旋回中心まわりの釣り合いだったので、倒れる辺まわりの値に直した。空の腕に45 tを積むと、逆に後ろへ倒れる。
- 荷の揺れは、つり元の加速度で動く減衰比0.02の単振り子を、一定加速度の区間ごとに厳密に解く。長さ10 mで周期15.6秒。揺れた荷の力は、ロープの線が地面に当たる点に掛かるものとして釣り合いに入れる。腕のたわみ、ロープの伸び、風は無い。
- 高さから落とした荷は、衝突速度が1.5 m/sを超えると壊れる物が出る。倒れた機体の腕の線上にいた車と柱も壊れる。

### 六脚運搬機

- 機体3,100 kgに荷台900 kg。荷と荷台の上限20 t。腿3.32 m、すね4.19 m、車体の高さ2.5～8 m。
- 平地は車輪で走る。段差か傾きが車輪の限度を超えると、5脚で支えて1脚ずつ踏み替える。歩幅0.9 m。余裕は重心のずれと、残った5脚の多角形の辺までの距離1.77 mの差。負になると倒れる。
- 荷台を降ろすと左右の半分は離れる。その時は中央の車輪を内側へ寄せ、片側3輪の三角形で立つ。

### 舗装機と焼いた面

- 1列4 m。前の板で平らにし、後ろの7台のマイクロ波源で焼く。厚さ7.62 cmは吸収熱21.73 kWh/m²、2.54 cmは18.45 kWh/m²（出典）。発生器の効率50%で母線側は2倍。地形は平均した平面へ寄せ、縁から3 mで元の地面につなぐ。
- 焼成の前進は、届いた電力 ÷ 1 m当たりの電力量。電力が足りなければ遅くなるだけで、焼けていない面が出来ることはない。直径54 mの着陸場で87.6 MWh、120 kWで30.4日。
- 電線は500 m、2 kV、アルミ35 mm²の往復。損失は I²R で、500 m・120 kWで2.9 kW。上を車が通ると質量に応じて傷み、累計30 tで切れる。
- 焼いた面は放射（放射率0.95）で冷える。450 Kを超える所に乗った車輪は傷む。記録するのは列の番号と進んだ距離だけで、格子の画像は保存しない。

### 荷台と網

20 kg～300 kgの梱包を超える荷は、荷台（8.6 × 4.7 m、900 kg）か網に載せる。荷台は中身を持つ1個の物で、地面、フック、運搬機のどれかにある。基地の荷受け口から7 m以内に置くと、基地の腕が1箱ずつ倉庫へ入れる。

## 70　大きな宇宙港

**出典と仮定の区別**　着陸場の厚さと熱量は第69節の Metzger・Autry。砂の速さは 300 m/s～2 km/s という公表値（arXiv 2104.06248）の下限を使う。砂が飛ぶ角度 3°、飛ぶ質量が着陸時の質量に比例する事、施設の寸法・質量・価格・出力は**仮定**。「宇宙港」という名の NASA の計画は見つからなかった。規模の参考は Lunar Innovation Park（NTRS 20260002816）と Complex 39L（NTRS 19930008240、着陸場50 m、周囲250 mを空ける）。

### 40 t級の着陸船

- 打ち上げ機4,000 tを、既存の補給便と同じ式（第6節の軌道と質量比）に入れた値。月へ向かう質量88,242 kg、着陸時37,614 kg、空の船17,708 kg、荷19,905 kg。足の円は半径8 mで、同じ形を拡大した船ではない。
- 荷は2箱に分かれ、船の巻き上げ機で軸の10.4 m北に降りる。ローバーが1箱ずつ運ぶか、クレーンが網ごと荷台へ移す。
- 足は固い。4つの足の下の地面を通る平面に合わせて船が傾く。

### 噴射で飛ぶ砂

- 裸の地面では1,429 kg、焼いた着陸場では残り粉の4%、57 kgが飛ぶ。軸から12 m以内で85%が離れる正規分布を192点に等分し、焼けた点と裸の点を数える。中央の半径12 mが7.62 cmより薄いと板がめくれ、着陸場が壊れる。
- 砂の幕は、離れた地面の傾きに沿って0～3°に広がり、放物線で飛ぶ。途中の地形に当たった分は止まる。高さ2.5 m、距離40 mの土手は、平地で幕の全部を止める。
- 当たった設備は、受けた運動量と面の向きに応じて傷む。離陸時は着陸時の0.75倍（空の船と上昇用の推進剤の質量の比）。

### 推進剤工場、灯り、管制塔

- 工場は120 kW。基地の氷を水素と酸素に分けて液化する。1 kg当たりの電力量は既存の小型の液化と同じ式。タンクは水素1,300 kg、酸素10,500 kg。蒸発は1日に水素0.3%、酸素0.06%。
- 空の船が月から上がる推進剤は10,379 kg（水素1,153 kg、酸素9,226 kg）。月周回軌道まで1,900 m/s、比推力420秒。120 kWで約31.1日分。降りる時の推進剤は地球から荷と一緒に来る。1便の割引は約475 Cr。
- 給油は毎秒2 kg、15 kW。ローバー1台が継ぎ手に付いている間だけ流れる。
- 灯りは、便が向かっている間だけ1.2 kWを使い、着陸の失敗率を半分にする。管制塔は2 kWで、640 m以内の発着の重なりによる15ポイントの加算を無くす。どちらも給電が足りなければ効かない。暖かい管制室に健康な人がいる間は、レーダーが止まっていても管制塔が効く。
- 管制塔は高さ35 m、目の高さ29.2 m。1階（半径2.7 m、高さ3 m）、筒（半径1.38 m、高さ24.6 m）、管制室（半径3.75 m、高さ3 m）の3室を厚さ8 mmの鉄で作る。通路は半径1.04 m、軸の高さは床から1.1 m。空気、水、熱、線量、漏れは基地のほかの部屋と同じ式で、通路は長さに比例させる。管制室は窓から日射を受ける。
- 通路は塔の4方向の口と、基地の空いた扉の全組み合わせのうち、直線か直角の曲がり1～2回で80 m以内、当たりが無く、床の傾き0.18以下、脚1.6 m以下に収まる最短のものを選ぶ。床の高さは1 mごとに、地面より0.1 m以上で最も低い値にする。
- 640 mという範囲と2 kWは仮定。地平線の距離は高さ29 mで約10 kmあり、範囲は見通しではなく発着の間隔から決めた。
- 同じ着陸場に給油前の船が残っていると、定期便はその回を欠航にする。

**描画で省いた事**　断熱配管の上を車が通れるように描くが、配管の強度は計算しない。給油済みの船が箱を引き上げる動きは見た目だけで、質量には影響しない。

## 71　人が住む月面基地

**出典と仮定の区別**　家の外寸は NTRS 20220013669 の参照設計、人数と地面の傾きの条件は NTRS 20240010692、与圧ローバーの外寸は JAXA の2024年9月の目標。焼結の電力量 1.5 kWh/kg、殻の断面、施設の質量・価格・出力、ローバーの質量は**仮定**。

### 家

- 下の階は直径4.4 m、高さ2.6 m。上の2階は直径6.5 m、高さ5.2 m。エアロックは軸の7 m南、接続面は11.2 m南。気積は35 m³と77.5 m³が2つ。隣の家との間隔は10 m。
- 壁は厚さ8 mmの鉄。半径3.25 m、70.3 kPaで張力228.5 kN/m、応力28.6 MPa。
- 4室は既存の居住区と同じ空気、水、熱、線量、漏れの式で進む。別の仕組みは無い。1階から3階の各室に9 m²の放熱板があり、294 Kを超えると開く。
- 全室が気密試験に合格し、温度、酸素、二酸化炭素が範囲に入っている時間を数える。30日続くと合格。外れたら0に戻す。合格前でも便は禁止せず、点検項目に出す。

### 殻

- 平らな側面の間隔と両端の半円の直径は16 m、内側は10 m。高さ5 mまで垂直で、その上は半径8 mと5 mの円弧。外の高さ13 m。長さは16 + 10(n − 1) m。
- 0.5 mずつ26段。内壁30 cmと1.5 m角の仕切り10 cmを焼き、外の六角タイル（1辺間1.5 m、厚さ15 cm、643 kg）を張り、残りに砂を詰める。焼いた砂2,200 kg/m³。体積は各段を50等分して足す。
- 厚さ3 mの面密度は、ゆるい砂3.37 mに等しい。完成した時に、外面から0.5 m内側までの物を、線量と隕石から守る。工事中は守らない。
- 焼結の頭は2,275 kg、120 kW。タイルは1枚180秒で8 kW、砂詰めは毎秒12 kgで15 kW。電線の損失と待機0.5 kWを加える。電力が足りなければ、届いた分だけ進む。
- クレーンは軸の14.5 m北に立つ。段ごとに、頭の全位置での支える力と倒す力の比を計算し直す。1を下回ると倒れる。空の箱で0.62、6.5 tで1.34。

### 与圧ローバー

- 8,838 kg、電池120 kWh、毎秒1.5 m。車内の維持に3 kW。転がり抵抗は他の重機と同じ式で、1 kmに0.56 kWh。乗り込みに5分、家への接続に2分。
- 迎えと送りの全行程を先に計算し、電池の1割を残せない時は出ない。まっすぐか、角が1つか2つの道だけを通る。途中を他のローバーが横切る間は待つ。

**描画で省いた事**　殻の強度と、焼いた壁のひずみは計算しない。巻き上げ機と砂を配る腕の動きは見た目だけで、質量は殻の砂の収支に従う。家の中は描かない。

## 72　太いマスドライバー

線路の断面全体の倍率 b（1以上の整数、上限なし）を足した。b = 1 は第43節までの線路と1ビットも変わらず、保存にも書かない。実装は `src/driver-profile.mjs` の `bore`、描画は `src/driver-grand.mjs`、検査は `tests/driver72.mjs`。

**出典と仮定の区別**　座屈、曲げ、継手、地耐力の式と材料の値は第43節のまま。断面を相似に拡大するという前提と、機械の出力が大きさに比例するという前提は設計上の仮定。

| 量 | 倍率 | 根拠 |
|---|---|---|
| 路盤の幅、溝の深さ、線路の軸の高さ、足の間隔 | b | 相似 |
| 路盤3,000 kg/100 m、橋脚100 kg/m、控えの基礎300 kg、コイル、電線、給電 | b² | 長さは100 mのままで、断面だけが広がる |
| 敷設機130 kg、台車の枠10 kg、敷設機の1回の荷100 kg、走行0.6 kW | b³ | 長さも幅も高さも広がる |
| 焼結と敷設6 kW、給電1系統8 kW、控え1本100 kN | b² | 電線、炉口、棒の断面 |
| 向く荷物150 kg | b³ | 台車と容器の体積 |

- 橋脚の断面積は b²、断面2次モーメントは b⁴ に比例する。同じ高さなら、オイラー座屈の負荷率は、軸力が b² 倍でも 1/b² になる。
- 台車は、枠10b³ kg、荷の1/15、荷×加速÷1,200のうち最も重いもの。蓄電1組の2 kWh、120 kNは装置1台の値なので変えない。
- 積み込みは100 kgずつのまま。b > 1 では2台目の巻上機と一時置き場があり、40秒ごとに1つ届く。時間は 搬送機の長さ/0.25 + 40(n + 1) 秒。b = 1 は従来どおり1つずつ往復を待つ。
- 荷物の長さは、焼結材1,500 kg/m³が内径0.36b mの容器を満たすとした目安。長さで発射を止めない。
- 走路の占有、干渉、落下の判定も幅 b で計算する。始点はY ≤ −(4 + b) m。

**描画で省いた事**　蓄電器は実際の組数だけラックに並べる。支えは10 mごとに1基だけ描き、組数は強度の計算だけに使う。

## 80　月の核分裂炉

`src/nuclear.mjs`、描画は `src/nuclear-view.mjs`、画面は `src/nuclear-ui.mjs`、検査は `tests/nuclear80.mjs`。

**出典と仮定の区別**　質量、熱、放熱板の面積、遮蔽の角度と線量、送電線、設計寿命は INL/CON-25-82845（2025）の表Vと本文。価格、箱の分け方、現地での組み立て、起動の8時間、寿命のばらつきは**仮定**。検討の炉は組み立て済みで着陸する。

| 方式 | 出力 kW | 質量 kg | 炉心の熱 kW | 放熱板 m² |
|---|---:|---:|---:|---:|
| スターリング | 20 / 40 / 100 | 4,100 / 6,800 / 12,600 | 90 / 175 / 429 | 80 / 140 / 351 |
| ガスタービン | 20 / 40 / 100 | 4,600 / 7,400 / 12,500 | 120 / 230 / 517 | 93 / 180 / 380 |

- 部品は整数の箱なので、注文の質量は表と2%ほど違う。基礎と脚に月の金属1,000 kgを足す。
- 出力は送電線の先の値。放熱板が見る温度による係数は、検討の5点（100 Kで41.7、200 Kで40.7、270 Kで40、320 Kで38.6 kW）を直線で結ぶ。放熱板が見る温度は、放射率0.85、吸収率0.2の板の両面の平均。
- 遮蔽の半角は18°。1 km先の線量は、内側が年5 rem、外側が年50 rem × 熱/175 kW。距離の2乗に反比例する。丘は数えない。線量は居住区、機械、宇宙飛行士の計算に同じ値で入る。
- 停止後の熱は Way–Wigner の式 0.066(t^−0.2 − (t + T)^−0.2)。線量も同じ割合で残る。
- 起動は8時間、2 kW。1 kWの太陽電池と4 kWhの電池を先に使い、足りない分を基地の負荷にする。
- 寿命の設定がある時、4台の機関は10年 × (0.7〜1.3) で止まる。
- ウラン235の消費は1核分裂200 MeVから計算する。40 kWのスターリングで年67.3 g。

**描画で省いた事**　制御ドラムと機関の動き。送電線は4本を地面に置き、カメラから420 m以内だけを描く。

## 81　核融合とヘリウム3

`src/fusion.mjs`、描画は `src/fusion-view.mjs`、画面は `src/fusion-ui.mjs`、検査は `tests/fusion81.mjs`。2026年12月の時点で、正味の電気を作った核融合装置は無い。

**出典と仮定の区別**　発電炉の2 MW、正味0.57 MW、加熱0.79 MWは Galea ほか（2023）、doi 10.1007/s10894-023-00342-2。それ以外で下に「仮定」と書いた値は、このゲームで決めた。

### 実験装置

- 加熱は1秒、磁場0.5〜1.5 T、高周波50〜300 kW、密度0.2〜5 × 10²⁰/m³。上限の1.5 Tと300 kWは PFRC-3 の目標。
- 体積0.0515 m³。吸収の割合は n/(n + 5 × 10¹⁹)。熱を保つ時間は 0.07 s × H × (B/1.5)^1.5 × (n/10²⁰)^0.6。Hは0.6〜1.3で、世界の種と実験の番号から決まる。圧力は B²/2μ₀ を上限とし、イオンが70%を持つ。いずれも**仮定**。
- 水素だけを使うので核融合の出力は0。1.5 T、300 kW、2 × 10²⁰、中央のHで6.84 keV。
- 磁石の冷却は12 kWで24時間。電源を切ると同じ速さで温まる。1回分の電気は 300 kW × 1 s / 0.9 = 92.6 Wh で、3 kWで自分の電池にためる。

### ヘリウム3の採取工場

- 濃度は平均4 ppb。使える細かい粒が80%、700℃で出る割合が85%。1 tから2.72 mg。
- 受け口は8 t。毎時4.5 tで、炉55 kW（熱の85%を回収）、分離10 kW。1 kg当たり14.4 Wh。届いた電力の割合だけ進む。
- 処理した砂は掘った穴へ戻したものとし、地形には反映しない。

### 発電炉（仮説）

- 世界の設定 `hypothesis` が無い時は、注文も起動もできない。状態がどうであっても、電力と線量のどの合計にも入らない。
- D + ³He → ⁴He + p は18.353 MeV。2 MWで年107.5 gのヘリウム3と71.8 gの重水素を使う。
- 送電の損失3%を引いて基地に552.9 kW。起動は150 kWhの電池を25 kWで充電し、880 kWで600秒。いずれも**仮定**。
- 質量は論文に無い。機関を1 kW当たり25 kgとすると35 t。ここでは輸入品を36 tとした（**仮定**、幅は20〜45 t）。
- 中性子は出力の1%、2.45 MeV、4 × 10⁻¹⁰ Sv·cm²、砂の中で25 cmごとに1/eとした（**仮定**）。ガンマ線は入れない。遮蔽なしで100 m先は毎時58 Sv。
- 炉は半径2 m、長さ8 mの鉄のかまぼこ形の室に入り、17 × 13 × 6.5 mの箱で囲う。満杯の砂は 1,386 m³ × 1.5 t/m³ = 2,079 t。遮蔽の厚さは砂の高さ − 2 m で、最も薄い上側の値を全方向に使う。
- 砂を箱の上まで運ぶ仕事は満杯までで約6 kWh。小さいので電力に数えない。

**描画で省いた事**　プラズマの光は実験の1秒だけ見せる、色と形の目安。採取工場の砂の流れは描かない。

## 100　不整地の測量（ミミズ型ロボットと塔）

ねらい、依頼の言葉、手計算の表は[依頼書](docs/mapping100.md)。実装は `src/mapping.mjs`（入口）、`mapping-record.mjs`（地図）、`mapping-route.mjs`（道）、`worm.mjs`、`pillar.mjs`、`rough.mjs`（不整地）、`mapping-fault.mjs`（故障）、`tender.mjs`（整備）。数値は `mapping-spec.mjs` にまとめた。以下の試験値はシミュレーション内での測定値。

**出典と仮定の区別**　車輪と砂は既存の `wheel()`（Bekker、Janosi–Hanamoto）と `SOIL`。小さなクレーターの数は、できる数と消える数がつり合う密度の上限 1.54 D⁻²（Gault 1970）の 5 % とした（観測は 1〜10 %、5 % は**仮定**）。岩の数はサーベイヤー1号の写真につながる式で、指数 −2.56 は原典を開いて確かめていない。砂を使った試験はしていない。機体の質量、電力、値段、故障の割合は**仮定**。

### 不整地

設定 `rough`（どの現実度でも初期は切）が入った世界だけにある。切の世界は、前と同じ計算になる。

- 基地から 60 m と着陸場は、ならした土地とみなす。その外へ 20 m かけて増える。位置、大きさ、古さは種と場所だけで決まり、保存するのは種と、ならした範囲だけ。
- クレーター：直径 2〜20 m、直径 D 以上の数は 0.077 D⁻² 個/m²。深さは直径の 0.02〜0.18 倍で、比の対数を一様に振る。内側は放物面なので、最大の傾きは 4 × 深さ ÷ 直径（0.04 / 0.10 / 0.18 倍で 9 / 22 / 36 度）。縁の高まりは深さの 0.16 倍まで。
- 岩：直径 15 cm〜3 m、0.167 (D/0.14 m)⁻²·⁵⁶ 個/m²。高さは直径の 0.6 倍。深さが直径の 0.12 倍以上の新しいクレーターのまわり（直径の 0.5〜1.5 倍）では 3 倍。掘った所、道、舗装の上の岩は片づいたとみなす。
- ローバーと重機は、車輪の直径の 0.45 倍までの高さの岩を越え、それより高い岩に車体が触れる手前で止まる。車体の幅で掃いた範囲を調べるので、長い 1 歩でも岩を飛び越えない。ミミズ型は 9 cm、塔は 12 cm 以上の岩をよける。
- ゆるい砂：摩擦角 30 度、粘着力 0、固さ 0.3 倍。約 10 m のむらと、クレーターの縁と内側。面積の約 2 割。ほかは固さ 0.8〜1.5 倍、摩擦角 35〜37 度の間で変わる。

### 地図

- 1 m のマスを 16 × 16 で 1 枚。1 マス 9 バイト（高さ cm、岩の高さ、滑り、固さ、測った機械、時刻）。1 枚は 2,304 バイト、文字列で 3,072 文字。
- 高さの基準は、枚の中心の LOLA の標高を初めて測った時に控える。**地図を読む時に、今の本当の地面は使わない**。後で掘っても、もう一度見るまで地図は古いまま。
- 見分けられる距離は √(c × H ÷ p)。c は見分けたい大きさ、H は目の高さ、p = 0.5 mrad は 1 画素の角度。先頭車（1.2 m、5 cm）10.95 m、塔（3 m、10 cm）24.49 m。
- まわりのマスを近い順にたどり、方位（先頭車 72、塔 160）ごとの最大の見上げ角より低いマスは見えない。高さ h の岩の後ろは h × L ÷ (H − h) だけ陰になる。影の中もレーザーで測れるとした（**仮定**）。
- 10 cm おきに直線で調べる別の計算と比べると、見える・見えないの判定は、起伏と岩のある 6 か所で、先頭車 95 %、塔 97 % のマスが一致する。違いは、マス 1 つ分の陰の縁に出る。
- 岩の位置と寸法、細い段は別に保存する。不整地をレーザーで測るときは、各マスの中心から西、南、南西へ各軸 0.5 m の 3 点も調べる。中心との高低差がどこかで 2.5 cm を超えたマスだけ 3 点の高さを cm 単位で残す。短い急坂を 1 m 間隔の標高だけでは見落とすための**仮定**。ローバーのカメラで測り直すと、前の時刻の補助点は消える。これらの記録は上の 9 バイトに含まない。

### ローバーの道選び

不整地では、ならした円の中と測ったマスだけを既知とする。未測量の場所は軌道からの標高で見積もり、岩を先読みしない。勾配の上限は 20 %。補助点を使う辺では両端の丸めで 0.5 m に対し最大 1 cm の差があるため、18 % 以上を避ける。日照と温度の走行予報には軌道の起伏を使い、実際の走行はその場の地面で決まる。

**仮定**　未測量の距離は探索上の費用を 2 倍にし、自動運転では車輪の巡航速度を半分にする。手動で岩に阻まれた時は進行方向の 3 m、自動なら 60 秒かけて半径 √(1.4 × 0.05 ÷ 0.0005) ≈ 11.83 m を見回す。自動で再探索しても目的地までの残りが 5 m 減る前に 12 回引き直したら、次の接触で停止する。

`tests/known100.mjs` で同じ両端を結ぶ 150 m の走行を比較した。事前の測量時間を含めず、天体の時刻、車両、積載をそろえた。各回の停止ごとに 1 回見回した。

| 地形の種 | 未測量の停止回数 | 経過時間（秒） | 走行距離（m） | 測量後の停止回数 | 経過時間（秒） | 走行距離（m） |
|---|---:|---:|---:|---:|---:|---:|
| 2 | 3 | 1,954.83 | 188.21 | 0 | 1,112.53 | 160.12 |
| 4 | 2 | 1,858.47 | 173.49 | 0 | 1,017.33 | 152.62 |
| 5 | 2 | 2,196.27 | 173.27 | 0 | 1,134.83 | 158.97 |

種 554 の未測量の補給往復では 14 回、氷のくぼ地までに 10 回停止して到着した。`tests/rough100.mjs` では 150 m の帯を先に測り、道の各辺に岩がなく、実際の高さでも勾配 20 % 以内かを検査する。

### ミミズ型

- 先頭 10.8 kg（4 輪、400 Wh、目の高さ 1.2 m）と、後ろ 9 台（各 5 kg、2 輪、120 Wh）。間は 150 g のホースで 0.8 m。全体 57.15 kg、1.48 kWh。車輪は直径 26 cm、幅 8 cm。
- 全車の車輪が同じ滑りになるとして、押す力の合計と、転がり抵抗と坂の合計がつり合う滑りを求める。車どうしの差はホースが伝える。平らなふつうの砂で 14 %、10 度で 53 %。滑りが 60 % を超える所は、スパイクで 1 台ずつ 15 cm 進む（毎時 11 m）。
- 後ろの車は、先頭の通った線を道のりで 0.8 m ずつ遅れてなぞる。各車が自分でも向きを直すとした（**仮定**）。
- 電力は、走る時 33 W（先頭の機器 18 W、後ろの機器 9 W、保温の足し 5 W、車輪 1 W）、歩く時は槌の 8 W が加わる。
- 列の間隔 10 m。1 歩は最大 2 m で、始まりの地面から滑りと電力を決めて終わりまで一定とする。時間の分け方で結果は変わらない。
- 電波は、基地、ローバー、立っている塔、ほかのミミズ型を中継して届けばつながる。切れたら 1 歩戻って待つ。
- 壊れた車は前後の継手を開けて外し、残りが横へ 56 cm よけて 5.9 m 進み、つなぎ直す。118 s + 継手 120 s = 238 s。外した車は、その場に障害物として残る。
- 電波待ちや一時停止中も、帰路の見積もりの 1.3 倍まで電池が減ると帰る。基地から 15 m 以内で 200 W の給電を受ける。充電効率は 90 %、放電効率は 95 %。`tests/mapping100.mjs` の 60 × 40 m は最初の列から約 1.523 時間、測定率 100 %。
- 先頭車は直近 5 m を 0.2 m 以下の間隔で調べ、進行方向と横方向の傾きを合わせて判定する。35 度を超える区間は原則避ける。道を引き直せない場合は 50 度以下で短い区間に限り、後車が支えながら歩けると仮定。支えられる台数 k は 17.5 + 8.34(k − 1) ≤ 8.6(n − k) を満たす最大の整数（力は N、全 n 台）。10、20、30 台なら許す長さの上限は順に 3.2、7.2、11.2 m 未満。10 回続けて引き直しても進めない列は、測り残した位置を記録する。

### 塔

- 75 kg、3 輪（直径 40 cm、幅 12 cm）、高さ 3 m、3 kWh。毎秒 10 cm、12 度まで。立てるのと縮めるのに 60 s ずつ。
- 太陽電池は柱の三面（1 面 0.56 m²）。日が当たる時の平均は 0.535 m² × 0.3 × 1,361 W/m² = 218 W。縮めている間は発電しない。
- 起きている時 24 W、眠っている時は保温 6.1 W と待ち受け 1.5 W。14 日の夜を眠って越すのに 2.7 kWh。
- 1 時間ごとに見える範囲を測り直し、3 cm 以上違えば書き換えて知らせる。
- 置き場所の候補は、測った地図だけから選ぶ。基地から道と電波がつながり、傾き 8 度以下で、新しく見えるマスが一番多い所を 1 本ずつ決める。
- 新しく見える面積が視野の円の 5 % 未満の候補は省く。1.8、3、5 m の塔はそれぞれ 60、75、95 kg、視距離は 18.97、24.49、31.62 m。登坂上限は標準塔が 12 度で示す滑りにそろえる。展開半径は 5 m の塔だけ 1.2 m、ほかは 0.9 m。

### 故障と整備

以下はすべて**仮定**。摩耗を入れると、車ごとに走行距離に対する指数分布で次の故障を決める。1,090 m ごとに故障する確率を 5 % とすると、平均は −1,090 ÷ ln(0.95) ≈ 21.25 km。塔と整備車の車輪は平均 20 km、目か無線は起きている時間で平均 10,000 時間。種、個体番号、修理回数で乱数を決め、保存の回数や時計の区切りで引き直さない。

- 先頭車は整備車に直してもらう。救援がなければ同じ範囲の別のミミズ型が列を終えて助けに行き、後車と測り残しを引き継ぐ。車は 3〜30 台を目標に増減できる。増結は前の車を修理して再使用するか、予備車を使う。縮める時は基地で外す。
- 故障車の前後が 17.5 度を超える時は緩い所へ引く。牽引力は 5.15 × 1.624 × (0.479 cos θ + sin θ) N。平地、17.5 度、35 度でそれぞれ 4.01、6.34、8.08 N。引けず、踏ん張ってよけられる坂なら 5.9 × 3,600 ÷ 11 + 120 ≈ 2,051 秒。どちらも無理なら待つ。
- 4 輪の整備車は空で 70 kg、車 4 台と部品 10 kg を積むと 100.6 kg。電池 3 kWh、移動 0.1 m/s、上限 12 度。機器 24 W に加え、走行は平地 4 W、上り 12 度で 17 W、作業中の腕は 100 W。回収 300 秒、修理 600 秒と部品 2 kg、増結 180 秒。電池切れの相手には 0.45 kW で容量の 25 % まで分ける。
- 塔は目か無線の故障なら基地へ戻り、車輪の故障ならその場で待つ。基地では 4 m 以内の空いた腕付きローバーも直せる。修理後は元の見張り場所へ戻る。

`tests/mapping-fault100.mjs` では種 0〜199 の 10 台編成の初回故障が 1,090 m 以内で 87 件（理論値 40.1 %）、270 m 以内で 26 件（同 11.9 %）。約 200 m 先の塔の車輪修理は往復 4,560 秒。40 度で斜面長約 5 m の試験では 10 台は進入せず、20 台が通った。別の不整地 2 区画の測定率は 100 % と 95.11 % で、すべての地形での完走は保証しない。

同じ種の平地 120 × 120 m に 10 台編成 3 匹を出し、24 時間進めた。故障までの距離を各修理後も含めて 10 分の 1 にした試験専用条件。整備車なしでは 5 件故障して走れる車は 25 台、1 台なら 5 件故障して 28 台。どちらも 14,400 m² を測れた。全ての機械を直し切る保証はない。

**省いた事**　腹を下ろしたスパイクの踏ん張りと縁の崩れは、つなぎ直しと歩く速さにだけ入れ、転落は計算しない。わだちで地面が沈むことは地図に反映しない。測る時の誤差は 0 とした。

### 測量車の組立、帯の測量、外向きの送電と整備（依頼100の段階6～8）

以下は[依頼書の提案](docs/mapping100.md)を試すためのゲーム内の**仮定**。機器の実測値ではない。価格、荷物の容積、試遊時の在庫はこの試作の設定値で、通常の初回補給に無償で付加しない。

- 後続車1台は、月で作った金属板 3 kg と輸入駆動部 2.15 kg で、本体 5 kg とホース 0.15 kg を賄う。整備車の腕を定格 124 W で 1,800 秒使い、電池の空の車を倉庫に置く。地球へは測量時刻つきの更新と機体、在庫、敷設の状態を送り、未測量の標高や次の故障時刻を送らない。
- 帯の中心線の両側 5 m を往復する。幅 20 m の全体の測量率と、道路 3 m、線路 2 m、電線 1 m の工事幅の既知長を区別する。中心線方向に最大 1 m ごと、幅方向に 0.5 m ごとの記録を調べる。直径 15 cm 以上の岩は輪郭が工事幅に掛かれば一度だけ数える。既知の中心高から順に、縦断勾配が上限を超えた分だけ計画高を調整。断面は幅方向に一定とし、切土と盛土が入れ替わる点で区切って深さを台形積分し、密度 1,500 kg/m³ を掛ける。総土量最小化、法面、締固めは未計算。
- 専用の電線の車は始点が基地から 15 m 以内、長さ 1 km まで。電線は 100 m 巻で切り上げ、端材は再利用しない。勾配 12 度まで。地表は 60 W、0.05 m/s、工具の帰還と電柱8本ごとの補給は 0.1 m/s。柱の間隔は最長 40 m、曲がり角と両端にも立てる。穴は半径 0.06 m、深さ 0.8 m、建柱は 160 W で1本 3,300 秒。埋設は幅 0.1 m、深さ 0.3 m、300 W で毎秒 0.008 kg を扱う時間を加算する。土を戻した後の地形は変えない。走行中の障害物や電力不足は時間の見積もりに含めない。
- 基地から 2,000 V、断面積 10 mm² のアルミ線2本。既設の wire 関数で往復抵抗と損失を求める。1 km、10 kW で 141 W。埋設時の温度上昇は、単位長さ当たりの損失に ln(0.6/0.004)/(2π×0.008) を掛ける定常近似。電柱のたるみは線密度 0.1 kg/m、張力 100 N として水平距離の2乗に比例し、40 m で 0.3248 m。温度伸縮、破断後の張力、地中熱の時間変化は未計算。
- 終端から 4 m 以内の測量機に最大 200 W ずつ。終端と各柱の通常負荷は 24 W ずつ。柱には 100 Wh の予備電池を持たせ、最大 12 W で再充電する。通電中は先に接続した線を優先。通信の確認は 30 秒ごとで、120 m 以内かつ地形に遮られない隣局をたどる。電柱は1時間ごとに見張る。隕石ありでは故障間隔を平均 1 km 当たり月の1年に1件の指数分布とし、種と線の番号と修理回数で再現する。通信が切れるか故障地点に届く局が1局なら優先、ほかは後回し。整備車は走って現地へ行き、部品 2 kg、作業 600 秒を使う。一本の線で同時に扱う断線は1件。
- レーザーは1系統。送信 200 W、光への変換 50 %、受光変換 25 % とし、全光束を受ければ 25 W の電力と 75 W の受光側の熱。波長 1.07 µm、口径と受光直径は各 0.1 m。距離 d に対する回折径 2.44λd/口径が受光直径を超える場合は面積比で減らす。レンズ透過率は有効にした秒数を 10⁷ で割った値の負の指数。光路上の地形、船外活動者、ローバーや機械を確認し、遮られた時は止める。照準の揺れや受光器内部の温度分布は扱わない。

## 約 12 年後の見学用の場面

題名画面から独立して見る[将来の試算](docs/future72.md)。建設費、資材、日数は見積もりであり、遊びの建設条件、月ごとの需給や契約には加算しない。

**出典**　標高は本編と同じ LRO/LOLA の LDEM_875S_20M。月の姿勢は IAU WGCCRE の月の極と回転角の周期項 E1〜E13、地球方向は Meeus『Astronomical Algorithms』第47章の月の位置の主要項、太陽方向は低精度の太陽黄経による。南極付近の計画図で使う近似で、観測用の暦と突き合わせていない。既存の掘削機の接地・走行、荷の振れ、土の変形は重機の節を参照。基地機能は NASA の Artemis Base Camp 構想で挙げられた用途、建設の方式は依頼で指定された月の土の焼結と詰め土。各棟の寸法と数は依頼の施設別試算に従う。実際の建造計画の公称寸法ではない。

**計算の仮定**　約 12 年は、[整地と追加設備を含む試算](docs/future-estimate.md)の完成月（138 か月、11.5 年）を年に丸めた値。試算には外殻の焼結 1.5 kWh/kg、幅 1.5 m・厚さ 0.15 m の正六角板 1 枚 643 kg、壁厚 3 m、内側の荷重を受ける部分 0.30 m を使う。仕上げ材は中心を約 9 cm 高くし、目地と縁の欠損を作る。殻正面の開口は大ホール幅 18 m、高さ 13 m、他は幅 4.4 m、高さ 4.6 m。端の丸みに合わせた切り物と開口で、実装枚数は面積割りの概数から前後する。

**走路の仮定**　初期の運搬路は未舗装。測点間に補間と不規則な波を重ね、穴の累積個数を直径の −1.7 乗、直径 1〜30 m、深さはその 5〜12 % とする。踏み跡の外には、1 m² あたり平均 0.94 個の角礫を置く。直径 5 cm〜1 m、累積個数は遊びの石と同じ指数 −1.77 の分布を両端で切り、45〜55 % を埋める。仮定した小地形は測量値と区別し、遊びの地面には加えない。4 秒かけて加速し、平面速度 15 km/h で進み、4 秒かけて停止する。先行車との間隔は約 18 m。塵の鉛直速度は 4、5、6 m/s の標本と、それより低い速度も含む分布。真空での高さは vt − gt²/2、平地での飛行時間は 2v/g、最高点は v²/(2g)。細かい粒をまとめて 1 点で描き、質量を遊びの記録に書き込まない。

**見学中の光と動きの仮定**　踏み跡の周りの土の反射率を 0.145 とし、地面の傾きと影から、東西南北の面が受ける[照り返し](docs/future-bounce.md)を高さ 4 段で求める。下半球を写実では 96 方向、高と VR では 48 方向に分ける。直径 0.53° の太陽の半影は線形に近似。空から一様に入る散乱光は 0 とし、地球と近くの灯りからの光を別に加える。暗部を残す露光の限度や室内への入射割合は撮影の仮定。車体のばねは臨界減衰、固有角振動数 10.5 rad/s。出荷の列は月面車の停車 110 秒前に動き出す。ほかの機体の質量・寸法、建設資材、発電と補給の仮定は上記文書の表と式に従う。

### 連絡艇の乗客と足元

[着陸経路と脚の沈み込み](docs/arrival96.md)、[通路の灯りと暗転](docs/arrival-vision.ja.md)、[車輪による土の移動と描画の仮定](docs/photoperf8.ja.md)を参照。以下は表示のための仮定で、測量結果や歩行の接地高は変えない。

- 手を上げたときの肘の向きは、手への方向に合わせて回した基準面で、外側の重みを 0.75 + 0.7 × 交差度 + 挙上度、下側を 1.32 − 1.05 × 交差度 − 0.41 × 低さとした。手の相対回転を四元数で表し、前腕軸への射影を z、実部を w、u = 2zw とするとき、前腕のひねりは u(1 + 0.35u²) rad。実際の肘の計測値がないので姿勢を一意に復元するものではない。
- VR の見学と連絡艇では両眼の中点を使う。足元 4 m 四方は 10 cm 格子の辺を二分し、外周は元の格子と辺を共有する。三角形は 3,200 枚から 12,640 枚。中心から水平距離 1〜1.7 m で補間を戻し、移動は 0.5 m 刻み。高さテクスチャは 1 画素 15.625 mm、縮小段 1.5〜2.5。両眼と太陽の影に同じ変位を与え、距離 4〜8 m で変位を 0 に戻す。
- 視差は、頂点に反映済みの高さを引いた残差だけを使う。予測と補正を各 1 回、±5 mm、最大 2 テクセル。3〜6 m、または画素の幅 8〜18 mm で弱め、踏み固めた所には重ねない。
- 近くの岩は 25 m までを先に用意して、両眼と太陽で同じ形を使う。大きさに応じた係数に加え、17〜21 m の範囲で滑らかに縮小し、19 m で距離による倍率を 0.5 とする。岩の処理枠は 36。1 枠の頂点数が 49,152 を超える時は拡張の可能性がある。

### 体験版での再調整（2026-12-30、仮定）

以下は画面・操作の仮定と、体験版の移動や機体に使う近似値。実機測定や実在する基地の諸元を表す値ではない。

- **見え方。** 屋外は各眼の幅と高さに対して 72 %、85 %、100 % を選択する。標準は 72 %、使用可能なら 4 倍 MSAA。遠い輝点の補正は手前 21 m から 48 m の間で立ち上げ、遠端の 95 % を越えた空は除く。隣接 4 画素との輝度差を明るい方で割り、0.12〜0.8 で対ごとに最大 1/8 まで光を分配する。輝度 Y に対する応答は Y / (0.78 / 6 + Y)。左右の画面の時間履歴は混ぜない。
- **地形と影。** 足元の格子に加え、49〜80 m を 1 m 刻み、156〜236 m までの周方向を 256 分割にする。法線を取る間隔は 156〜300 m で 1〜10 m へつなぐ。歩行用測量は据え置く。建物の影を復元する高さの間隔は、路面付近を過ぎてから 5 段で倍にする。工場の側壁では粗さ 0.22〜0.42 で鏡面方向から周囲 4 方向の地表照度の積分へ移る。法線の鉛直成分の絶対値が 0.12〜0.60 で元の反射に戻す。
- **手袋。** 曲げ角を 1 節 0.69 rad とし、グリップは 8 % まで遊び。人差し指の触れ始めは 18 %、親指の接触は 73 %。前腕の肘寄りで回転の 32 % を受け持つ。手首は 1.25 rad までは追従し、最大 1.81 rad とする。2.35 rad を超えたら反転付近の不定性を弱める。実際の五指を測量する機能は使わない。
- **降下。** 横位置を降下開始から 68、96、109、118 秒で 0、+7、−1.2、0 m とし、区間ごとに五次補間する。102〜118 秒と 115.5〜119.5 秒の間に 3.2 m と 0.14 m の補正を sin⁴(πu) でかける。u は各区間の経過割合。接地時の脚の残り変位 0.12 m、速度 −0.4 m/s から x″ + 4.6x′ + 26.45x = 0 の解を使い、1.6〜2.6 秒で静止させる。
- **振動。** 内張りと計器が 7 Hz・3 mm と 11.5 Hz・1.5 mm で振動する。接地から 3 Hz・12 mm の減衰振動を加え、振幅は毎秒 exp(−2.4) 倍にする。視点は追跡に従う。対応する手の振動は最後の 30 秒に 130 ms 間隔で 75 ms、接地時 160 ms、余振は 0.18〜1.6 秒に 180 ms 間隔で 95 ms。機体音は 8 秒ループ、推力に合わせてゲインを 0.3 付近から最大 1 へ上げ、接地後に時定数 0.08 秒で下げる。接地音は 1.3 秒、きしみは 0.08 秒遅れで 2.6 秒。放送は約 0.8 秒待つ。
- **車両。** 直線と円弧の継ぎ目を、最大間隔 1.9 m の制御点を持つ三次 B スプラインで連続化した。中心の曲率を k とし、操舵角は atan2(前後距離 × k, 1 − 左右距離 × k)。車輪の転動距離を左右別に積算する。周回のマスドライバー案内は (350, −1850) m の付近で 13 秒停車し、住居案内は (350, −1840) m の近くで開始する。
- **建物。** 既存の連絡管を幅 2.12 m、高さ 2.47 m の室内に展開した。直交する通路の端では踊り場を水平にする。温室 9・10 に至る西側地下通路は基準面から 19 m 下を通り、昇降機で接続する。温室 1〜8 は直径 8 m、長さ 40 m の栽培筒に 4 段 2 列の水耕棚を置く。住居 2・3 は屋外の敷居と地形がつながらないため室内からのみ入る。
- **格納庫。** 第 1 格納庫の西壁側の 6 m 上に整備事務所を設ける。床の昇降機から整備通路へ降りる。第 2 格納庫は西幹線から地下に分岐し、基準面より 24 m 下の分岐先から、格納庫の床上 40.5 m の点検床に移る。これらの昇降機と連絡用地下道は体験版用の仮定。荷扱い階は真空、事務所と住居と温室は加圧し、移動中の気圧変化は既存の気密扉と共用する。
- **月面歩行の起動。** 待機中の準備1回に使う目安を 8 ms と仮定し、超過時か描画プログラムの追加時に待機表示へ処理を渡す。装着を外した時の進行を止めないよう、待つ長さは表示1周期以内とする。
- **見学車の運行（仮定）。** 着陸場の停留所をタンク車の折り返し点の 8 m 先に置く。帰路の給油所では 32 m ずつかけて進路を東へ 3.72 m ずらして戻す。車幅 2.64 m と 3.4 m から側面に 0.70 m が残る。停車時間 45 秒と出発準備 3.2 秒を含めて給油中に通過する。途中で乗り直す場合は踏切通過時刻に中心から踏切幅 26 m 以内に列車がいれば次の給油周期に送る。
- **検査台（仮定）。** 小型ローバーの荷下ろし場 3 か所と定置検査車の前にそれぞれ一対の固定台を置く。台の受け面は地表から 0.27 m。走行する 3 台はその場で旋回するので、検査台をタイヤ幅 1 本分（0.144 m）遠くに置く。検査用の腕は受け渡し位置でのみ台まで下げる。
- **屋外の両眼描画（画づくりの仮定）。** 屋外等倍では空の側の輝度が 0〜0.001 の間で隣から受ける光の割合を通常の 30% から 100% に戻す。地表や建物は視線方向の深度 165〜280 m で、隣接画素への配分を 9.4〜16% から 8.5〜15% に移す。視野外判定は機械の境界箱の各面に 0.1 m の余裕を持たせる。固定部品の頂点参照の共有は 4,096 頂点以上で 1/8 を超える重複を検出した場合に限る。
- **見学時の描画と入場準備（仮定）。** 温室は 768 三角形ごとに外接箱を 1 cm 広げ、視野外の連続が 8 箱未満ならまとめて描く。車輪の発生時刻判定には 1 ms の余裕を持たせ、最後の放出から粒の寿命 4 秒を残す。入場準備では短い仕事を 4 回または約 4 ms までまとめる。0.12 ms 未満の再確認は待機とみなしブラウザーに処理を戻す。
- **管制室（仮定）。** 正面窓中央の目の高さを床上 1.65 m とし、従来の塔の観測点（地上 25.5 m、奥行きの原点から前へ 7.2 m）に重ねる。外観用展望階の半幅・半奥行き・半高は 7、4.7、3.5 m、中心は地上 26 m として投影から外す。投影矩形には 2 画素の余白を付ける。床の映り込みの判定は 16 m × 10 m の床と手前へ 32 cm 張り出す腰壁に合わせ、壁の下へ 4 cm、他の縁に 2 cm 余分に残す。
- **見学中の順応（仮定）。** 両眼の露出を共通とし、視野の中央（屋外の地面や室内は高さの 9% 下）からの正規化距離 r に対し重みを 1/(1+4r²)² とする。暗部への時定数は 1.45 秒、客室では 0.56 秒、明部へは 0.16 秒。VR 測光間隔は 0.25 秒、客室は 0.125 秒。明るさの符号値 98〜137 を暗部判定の遷移帯とし、暗部比率 56〜90%、視野の重み 0.10〜0.153 で最大 3 段、倍率の上限は 2^14.5 とする。客室は 8.25 m より遠い面と窓正面への視線（内積 0.78〜0.93）で屋外を判別する。重み 0.004〜0.032 の間で室内側の目標倍率 2^11.4 と屋外側を補間する。人間の測定値ではなく表示用の近似。
- **連絡艇の内装と照明（仮定）。** 天井の間接灯 16 灯を各 410 lm、8 区画の読書灯各 2 灯を各 128 lm、窓下の収納棚 7 台の誘導灯を各 13 lm とし、機内電源から給電する。発光面の表示輝度の上限は客室のみ 5,400 cd/m² とする。窓の固定輪は 1 窓 42 本のボルトで支え、閉じた日よけは 18 山の連続布とする。取付寸法、布のしわ、座席札、留め具の形状は旅客用の意匠上の仮定。
- **客室の表面仕上げ（仮定）。** 床は一辺 570 mm の弾性タイルで継ぎ目の幅を 6 mm とする。座面の縫い目は間隔 10 mm、幅 1.9 mm で、画素の覆う幅が 1.5〜4 mm の間で平均の色に近づける。座席の縁取りとベルトの耳、扉の溝と座金、収納の折り返し、色と粗さは機内の意匠を表す。布地には既存の Fabric048 を使用し、これらの模様は形状や衝突の計算には使わない。
- **見学 Vlog の撮影と編集（仮定）。** 標準は水平画角 96 度、1920 × 1080、毎秒 30 コマ、画素ごとに 2 × 2 点を積算する。10 秒単位で映像を検証し、48 kHz の音を通して合成する。台本は 1 秒に約 5〜5.7 字、返答の最小間隔は 0.18 秒と仮定し、実測した発話の長さで詰め直す。発話中はゲーム音の振幅を 36% にし、前 0.15 秒、後 0.38 秒で滑らかに変える。これらは撮影と編集の選択で、月面の時間や物理を変えない。
- **見学の車庫と工場の外壁（仮定）。** 既設の構造と同じ外装材で、北面と露出した妻面の柱間を低層約 3.55 m、高層約 5.55 m に分割する。点検板と留め金の出は既存壁から 20 cm 以内。庇・配管・放熱ルーバーは壁沿いの地形を幅 1.2 m、約 1.5 m 間隔で測り、最高点に 2.9 m を加えた位置を取り付けの基準とする。高層の庇は最大 1.09 m 張り出す。歩行判定、設備の能力、地形の計算は変えない。
- **見学 Vlog の姿勢（仮定）。** 撮影時の目の基準を腰の 14.5 cm 前、水平補正の上限を 19 cm、腰の基準下限を 48 cm とする。膝は伸びきる手前 4 mm の余裕を残す。腰の下がり 1.8～8.5 cm で膝を前外側へ向ける。足先の回転は通常 ±0.91 rad までとし、1.7 rad から半回転までの間にねじれをほどく。俯仰 1.04～1.48 rad で首の向きを視線から両耳の軸を使う推定に移す。上体の傾きの補正は ±0.105 rad 以内。手の追跡を失ったら 100 ms 保持し、420 ms で休める。体に対する手の移動と回転を毎秒 3.6 m と 11 rad、指の曲げと手足の切り替えを毎秒それぞれ全幅 11 回と 4 回までとする。着座時の腿上面は座席の基準眼高から 56 cm 下とする。操作、視点、移動、判定は変えない。
- **見学の中断と編集（仮定）。** 最初の入力と約 250 ms ごとに動きを保存する。書き込み終了から 10 秒を復元の待ち時間とする。末尾の 3 秒以内の B 再押下を含む 3 回以上の操作が 3 秒以内の間隔で続き、A・X・Y のどれかを含むとき、足元が半径 0.5 m に収まり乗降や場面転換がなければ、最初の操作の 0.25 秒前を終了位置の候補にする。自動では切らない。
- **基地の検査員（演出上の仮定）。** 温室、HOME、格納庫、工場の計 7 人は 7.4～8.6 秒間隔で、視線を向けてから 0.24 秒後に上体、0.50 秒後に腕を動かす。交互に相手へ応じ、手首の計器や持ち場を確認する。腰の横移動は最大 37 mm とし、両足首を固定して股関節と膝の角度を求める。手すりに近い側の上腕は開きを抑える。
- **運搬と誘導（演出上の仮定）。** 曲がり角では 1.2 歩先の進路に視線を向け、歩行中の肘と手首は肩から約 0.12 秒、0.21 秒遅れて動く。誘導では腕の動きに肘が 0.09 秒、手が 0.18 秒遅れる。荷下ろしと回収の開始を 2 人で 0.72 秒ずらす。作業時の重心移動は左右に各 3 cm 以内、腰高の変化は 6 mm 以内とする。
- **停車中の乗員（演出上の仮定）。** 運転手と同乗者がそれぞれ 20.6 秒、17.4 秒の周期で乗り口や計器を確認し、首から約 0.14～0.17 秒遅れて肩を回す。停車後の 2.2 秒と次の発車準備前の 3 秒で姿勢をつなぐ。手すりを握る手袋は片側ずつ最大 0.13 rad 回し、軸方向に 6 mm 以内で動かす。腕を伸ばす際は肩を 12 mm 以内で動かす。いずれも VR と映像で同じ時刻から姿勢を求め、運行や乗降の判定は変えない。
- **シネマティック画質の設備と探査機（演出上の仮定）。** 月面の設備・測量機の細部は垂直画角 37 度を基準に表示範囲を変える。現地製ローバーの外板とハブ、建機の固定具、居住区の扉の密閉材と留め具、リュウグウの機体と試料容器の補強材や断熱箔、試料片の割れ方や岩の微細な反射は表示用の仮定。天体の形状データ、走行・接触判定、採取量、通信内容は変えない。
- **シネマティック画質と歩行の表現。** PC の機体と設備は、露出した金属の圧延方向、遮熱箔のしわ、焼結材の色むらで反射を変える。岩の細部と影は描画用の推定で、発電・熱・採掘の計算に影響しない。宇宙服は接地と移動量から重心移動と腕振りを描く。徒歩見学の視点の揺れは左右 5 mm、上下 10 mm まで。室内は歩幅を狭め、ヘッドセットに同じ揺れを加えない。
- **PC 版のシネマティック見学（演出上の仮定）。** [操作と測定条件](docs/cinematic.ja.md)。基地の時計が 389 秒の時点で展望台から歩き始める。地球の位置と星空には見学日の値を使い、太陽は北から時計回りに 131 度、地平から 20.5 度に固定する。地球の明暗境界、格納庫の反射と地面の影もこの光線から求める。G2 のにじみはカメラ側で加える。地面や機器を温める日射量には加算しない。
- **見学用の地形と影（表示の近似）。** 高台の折り返しと格納庫の裾の高さを補正し、歩行時の接地に反映する。見かけの直径 1～3.3 画素、距離 19～32 m で追加の小石を段階的に減らす。屋根の詳細形状は遠ざかるときに 422 m で簡略化し、近づくときに 388 m で戻す。停車中に遠方の投影が同じなら、遠景の深度を最大 60 ms 未満の範囲で再利用する。ミッションの掘削、物量、建築、発電の計算には一切使わない。

## 地球の試験場　小型4輪ローバー試作01

- **設計値と仮定。** [部材と寸法図](rover/chassis/README.md)の車輪は直径80 mm、幅10 mm。前後軸間110 mm、左右輪の中心間180 mm、車体の穴、板厚とねじの余裕は試作用の仮定。空転時の75 rpmは[モーターの公称値](https://www.pololu.com/product/4886)。エンコーダーはA相の立ち上がりのみを数え、出力軸1回転あたり48 ÷ 4 × 74.83 = 897.96パルスとして回転数を換算する。ゲームの標準車の値は変えない。
- **停止の仮定。** 指示と報告の途絶は各400 ms、最短の受信遅れに足す許容幅は250 ms。全出力からゼロまでの理想的な減速に150 msをかける。車輪を浮かせた[台上試験](docs/rover-bench.md)ではPWMの絶対値を51/255以下に制限。USB応答は100 ms、マイコンの指示監視は150 ms、許可スイッチの安定と報告の間隔は各20 ms、マイコンの処理停止監視は公称120 ms。起動時に2秒待ち、許可の確認は30秒まで。いずれも試験条件で、実測の停止時間や停止距離は未確定。

## 着陸地点から建設機械を大きくする

以下の寸法、物性、制限、作業単位はゲーム上の設計仮定。実機の保証値ではない。月面重力は既存の 1.624 m/s² を使う。

### 旋盤に届くまでと梁の製造

- 電解炉 65 kg × 4、押出機 70 kg × 2、旋盤 90 kg、昇降ねじなどのセット 48 kg（0.12 m³、基準価格 36 Cr）の計 538 kg。入門の指定機材は (78 + 44 + 33 + 36) × 0.95 + 62.5 / 0.8 = 259.575 Cr。初期の建設アームは箱を宙づりにできない。補給船と母機に固定した巻胴の半径 40 mm、引張限度 200 N、制動 8 N·m、設計荷重 1.25 倍。最大の 90 kg の箱で 182.7 N、7.308 N·m。1.2 m 先で横荷重の 10% を腕で案内し、荷下ろしに各 4 作業秒を追加。既存の機器回路と搬送時間で扱い、巻胴単独の消費電力は分離しない。
- 月産合金の 6 kg 棒は 5.5 kg/m の換算で 1.091 m。1 m 梁・柱は連続した 5.5 kg 材を 2 本使用し、10 kg の製品と切りくず 1 kg に分ける。レールの母材は各 3.3 kg。短い端材や長さ不明の旧在庫には再溶解と鋳造の 1.8 + 0.35 MJ/kg が必要。2 本の新品なら成形 11 MJ、加工 4.95 MJ、接合 180 秒と試験 120 秒を各 500 W で合計 16.1 MJ、定格 7,266.667 秒。試験前には完成在庫に入らない。
- 有効断面積は 10 kg 当たり 0.00125 m²、梁せい 0.12 m、断面係数 37.5 cm³。中央荷重 1 kN（レールは 400 N）のとき、1 m 梁の曲げ応力 6.667 MPa、4 個各 20 mm² のキーにかかるせん断応力 52.083 MPa。

### 作業台と可搬式門型クレーン

- 2 m 角に 8 kg の敷板 4 枚、6 kg の床部材 4 枚。厚さ 25 mm、支間 0.5 m、密度 2,200 kg/m³ の敷板に、長尺材加工機まで含む 308 kg を四等分した 125.048 N を載せる。予測曲げ応力 0.516 MPa の 2 倍が 4 MPa 以下、四隅の高低差 0.4 m 以下、半径 0.18 m の足の最大沈下 60 mm 以下を発注前に確認。肩高 1.19 m、腕長 2.4 m の先端 0.1 m は把持用。手首 60 N·m、24 kg を上限とし、治具が材料を手前に 0.8 m 送る。
- 作業台 56 kg → レールと止め具 26 kg → 地球製昇降セット 48 kg → 左右各 1 m の支柱と継手 24 kg を 3 段 → 横桁 20 kg → 試験荷 30 kg。可搬部は 40 + 72 + 20 = 132 kg。格納庫完成後に 2 m の加工台 56 kg を追加すると、月産 260 kg、地球製 48 kg。旧セーブの完成品は維持し、新規施工分で設備を判定。
- 試験荷を 1.25 m 上げて保持し、降ろしてから 24 kg 定格。片側のねじ推力 (132 + 30) × 1.624 / 2 = 131.544 N（上限 260 N）。有効長 6 m のオイラー荷重 π² × 160 GPa × 1.2 × 10⁻⁷ m⁴ / 36 m² = 5,264 N（推力の 2 倍以上）。支間 2.68 m、断面二次モーメント 2 × 10⁻⁷ m⁴ の横桁中央のたわみ 0.611 mm（上限 2 mm）。半径 40 mm の制動トルク 1.949 N·m（上限 3 N·m）。施工中の残量が 40% 未満なら固定を終えた部材を残して充電に戻る。

### 格納庫から高所作業へ

- 基礎 32、床 20、柱 4 × 30、梁 2 × 10、屋根 88、壁 3 × 132、開口部 12 で 688 kg。500 mm 角、厚さ 10 mm、5.5 kg の焼結板を屋根に 16 枚、壁に各 24 枚。合計 13 構造部材、施工前は 116 点に分割。遮蔽倉庫はさらに 80 mm 厚の砂 480 kg を最大 10 kg ずつ扱う。積載体積は 1,500 kg/m³ 換算で 0.25 m³ まで。標準車は建設ロボット 60 kg を載せて資材を 6 往復し、門型クレーンの運搬は別に 1 往復。
- 焼結は 1,032 MJ / 8 kW = 129,000 秒。初回は組立 428、設営と撤収 48、荷扱い 84 作業秒に走行時間を加算。長尺材加工機で 2 m 梁 2 本を接合すると 114 点に減る。車両は加工台に立ち寄り、アーム回路 460 W、梁ごとに 8 作業秒が必要。自動進行は格納庫に実際に入庫して昇降を確認し、帰還後に加工台を設置。運搬車はバケットの代わりに 0.4 m の走行と停止を確認。
- 手動の自立式クレーンは基礎 80、駆動部 13.5、ジブ 40、支柱 120、試験用バラスト 30 で 283.5 kg。加工台でジブを 2 組仮合わせし、現場では地上で頭部を組み、ねじで持ち上げて 1 m 材を下から 12 節挿入。有効ピッチは (11.095 − 0.62) / 12 m。組立と試験は 29 工程、各 24 作業秒。半径 4 m で試験し、支点からの転倒モーメント (30 × 3 + 40 × 1) × 1.624 = 211.12 N·m の 1.25 倍が、復元モーメント 346.724 N·m 以下になることを確認。合格前は上階の吊り上げに使えない。
- 自動進行の初期目標は格納庫 12 棟、遮蔽倉庫 6 棟、着陸場 1 か所、道路 4 区間。その後は 5 室の居住区と各室の覆い、発電膜と車両の増設ごとに 1 棟（3 棟に 1 棟は倉庫）。資金、資材、地形、経路、機器の故障で停止し得る。補給便の継続発注は初期設定で無効。自動施工の候補地と経路探索は有限で、全配置を最適化するものではない。
- 計算範囲は部材・荷姿ごとの搬送と組付け、簡易静荷重、地盤、供給電力。微小な製造公差、全可動部同士の衝突、すべての工具の個別摩耗までは扱わない。月産と輸入を区別し、精密部品や居住区の補給は継続する。
