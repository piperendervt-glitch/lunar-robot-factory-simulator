# World model, rules and evidence

Version 0.10 is built world first. `src/physics.mjs` is a small simulation of the place: where the Sun and Earth are, how warm the ground is, how a wheel grips regolith, what a footing or a joint carries, what it costs in energy to sinter, degas or launch a kilogram. It knows nothing about scores or unlocks. `src/sim.mjs` is the game: it owns the robots, the factory and the tutorial, and wherever it can it asks the world layer instead of using a tuned timer or a unit count. `src/view.mjs` only draws the result.

The world layer uses SI units. Every expected number in `tests/physics.mjs` is worked out by hand in a comment next to the check.

This is still a game. A good score is no evidence that an engineering design works. The tables say what is simulated, where each constant comes from, and where the model stops.

## Two clocks

| Clock | Rate | Drives |
|---|---|---|
| Motion | 1 s of play = 1 s | Rovers, rail carriages, scoops, dust, the last seconds of a landing |
| Mission | 1 s of play = 600 s (10 min) | Sun and Earth, ground temperature, the power bus, sieving, sintering, assembly, He-3 extraction, launch charging, cargo flights |

The split is the one deliberate break in consistency. Sintering a 30 kg frame takes 94 minutes at 8 kW and a lunar day is 29.5 Earth days, so those run in time-lapse, while a rover crossing 6 m is shown as it would happen. One consequence: the energy a rover spends per trip is tiny next to the time-lapsed plant, so rover drive power barely moves the bus.

## World layer

| Topic | Simulated | Constants and source | Boundary |
|---|---|---|---|
| Gravity | 1.624 m/s² on every vehicle, load, footing and dust grain. | [NASA Moon by the Numbers](https://solarsystem.nasa.gov/moons/earths-moon/by-the-numbers/). | Uniform field. |
| Sun | Direction from the hour angle at 0.674° N, 23.473° E (Tranquility Base). One synodic period of 29.53 days is 70.9 min of play at 1×. Play starts in the morning with the Sun 12° up, as the Apollo landings did. The disc is 0.533° wide and sets gradually behind a 1.2° horizon. | Synodic month 2,551,443 s. Solar constant 1361 W/m². | No libration, no 1.5° seasonal tilt, flat horizon mask instead of real terrain. |
| Earth | Fixed in the sky 66.5° up in the west, 1.9° across. Its phase follows the same Sun, and earthshine uses a Lambert-sphere phase curve up to 0.16 W/m² at full Earth. | Geometric albedo 0.434, radius 6371 km, distance 384,400 km. | No libration wobble. Cloud and land pattern is procedural. |
| Ground temperature | One slab in radiative balance: absorbs 88 % of the beam, emits with ε = 0.95, gains 2 W/m² from below. Reaches about 385 K at noon and falls to about 100 K before dawn. | Albedo 0.12. Slab heat capacity 1.9 × 10⁵ J/m²K, fitted so the pre-dawn value matches the roughly 95 to 100 K measured by LRO Diviner near the equator. | No depth profile, no slope or shadow effect on temperature. |
| Radiators | Net rejection of a zenith-facing 330 K panel: 605 W/m² emitted, minus absorbed sunlight (α = 0.1) and infrared from the ground through a 0.15 view factor. The assembly line, AI clusters and habitats run at rejection / 420 W/m², which is 100 % at night and about 73 % at noon. | Assumed panel properties. | One shared figure for all modules. Furnace and lander loops are not derated. |
| Heaters | Each frame keeps 293 K inside 5 m² of multilayer insulation with effective emissivity 0.03, about 63 W per frame at night. | Assumed insulation. | |
| Power | Lander fission unit 10 kWe. Added fission unit 10 kWe and 1500 kg. Two-axis tracking array 6 m² at 30 %: 2.45 kW whenever the disc is up, zero at night. Battery module 32 kWh, lander 20 kWh. Loads are only what is running. When storage is empty every load is throttled by the same fraction. | Kilopower-class mass and output. 200 Wh/kg cells. | No conversion or cable losses, no dust on arrays, no battery temperature limits. |
| Wheel on regolith | Bekker sinkage, Janosi-Hanamoto thrust from slip, compaction resistance, weight along the grade, 500 W drive limit. A 380 kg loaded rover sinks 17 mm, needs about 15 % slip on level ground and stalls near 15° of slope. | LRV design soil: n = 1, kc = 1.4 kN/m², kφ = 820 kN/m³, c = 170 Pa, φ = 35°, K = 1.8 cm (Lunar Sourcebook, ch. 9). Rover 180 kg, six rigid wheels 0.32 m × 0.144 m. | All wheels share the load equally. No grousers, lateral slip, tipping or rover-to-rover contact. Slope is sampled at one point. |
| Excavation | A 0.6 m scoop cutting 0.15 m deep at 0.15 m/s moves 20 kg/s of 1500 kg/m³ soil, so the 200 kg bin fills in 9.9 s. The 119 N cutting force from passive earth pressure is checked against what the wheels can hold. | Same soil constants. | The dig bowl is drawn, but the terrain the wheels feel is not reshaped. |
| Footings | Landing pads and frame feet are Bekker springs under a rigid base. Solving the plate gives settlement and tilt. A build that would leave fewer than three supports loaded is refused as tipping. | Pad radius 0.29 m (218 kN/m), foot radius 0.085 m. Lander 4200 kg. | Linear soil, small angles. With a 4.2 t lander the tilt is usually well under a milliradian, and the joint rating is reached long before the base can tip. |
| Joints | Frames with two feet on the ground, and the lander deck, are supports. Every other frame hangs from the shortest chain of joints back to a support, and each joint on the chain carries weight × horizontal arm. A build is refused if the peak, with the 60 kg carriage parked at the anchor, would pass the rating. | Frame mass 14 + 16 h kg. **Joint rating 3.6 kN·m is an assumption**, not a tested value. | Statically determinate tree, so redundant load paths are ignored and the result is conservative. No collapse dynamics. |
| Rail carriage | Adhesion-limited: 0.3 × 1.624 = 0.49 m/s², or 60 N of motor force on heavy loads. 0.6 m/s on rail, 0.15 m/s climbing, with a stop where the rail turns vertical. | Assumed friction and motor. | Path is a graph over frame tops, not continuous arm kinematics. |
| Power pickup | Two shoes 0.25 m apart bridging a 0.074 m dead zone, checked every step. | Nominal geometry from the earlier concept. See the [bench study](validation/README.md). | No measured resistance, dust, arcing or bounce. |
| Launch | A 5 kg canister needs ½mv² = 14.1 MJ at the 2376 m/s escape speed, 28.2 MJ from the bus at 50 %. | Lunar escape velocity. | No trajectory, capture or re-entry. |

## Game layer

| Rule | Now derived from | Still an assumption |
|---|---|---|
| Raw material | Regolith dug at surveyed patches of 570 kg (2.5 m² × 0.15 m × 1500 kg/m³). New patches are surveyed on gentle ground as needed. | Patch size and spacing. |
| Hauling time | Wheel-soil dynamics, bin mass, slope, and a route planned on a 0.5 m grid that closes grades over 20 %. | Rovers stay in the southern work zone. |
| Sieve | 30 kJ/kg at 1.5 kW, plus 1 kW per extra sieve. | 50 % of the mass passes as feed. |
| Sintering | Mass × 1.5 MJ/kg at 8 kW: 250 K to 1370 K at 0.9 kJ/kgK, 66 % furnace efficiency. | One furnace, two builders. |
| Rover production | A 60 kg kit at 0.8 MJ/kg on a 3.5 kW line, scaled by bus and radiator capacity. | Specific energy. Precision parts are imported. |
| He-3 | Mare regolith carries about 10 ppb He-3, 85 % released on heating: 8.5 mg per tonne. Degassing costs 0.1 MJ/kg with 85 % heat recuperation. D + ³He gives 5.85 × 10¹⁴ J/kg. A 2 mg canister is 325 kWh of heat, counted as 162.5 kWh of electricity. | Recuperation and conversion efficiencies. Commercial D-³He fusion does not exist. |
| Supply flights | Three days from Earth, 7 min 12 s at 1×. | Price and payload. The last 5 s are a constant 1.04 m/s² descent. |
| Score | 50 per robot built, plus one point per kWh delivered to Earth. | The 50. |
| Credits | 0.55 Cr per delivered kWh, 1.7 Cr per kWh of compute, 3.5 Cr/s per habitat, 0.24 Cr/s data contract. | All prices. |
| Tutorial | | Three machine types are locked until the first robot is built. |

The scripted parts are the landing film, the last seconds of a cargo flight, the tutorial lock and the prices.

## Picture

The image follows the same world state. The Sun is the only strong light and moves with mission time; shadows are hard because there is no air. Fill light is sunlight bounced off ground of albedo 0.13, and at night earthshine at its true ratio to sunlight (about 1 : 8400 at full Earth) plus the lander's lamps. One exposure value scales everything, as a camera would, so stars appear only when it is dark enough and grain rises at night.

Regolith is shaded with a Lunar-Lambert law (0.75 Lommel-Seeliger, 0.25 Lambert) and a shadow-hiding opposition surge, which is why low-Sun ground stays bright and the area around the camera's own shadow glows. Albedo and relief textures carry no baked light. Metals reflect a bright ground and a black sky. Wheel ruts are painted as wide as the wheel and as dark as the computed sinkage, dig sites become bowls in the ground mesh, and thrown dust flies drag-free parabolas.

Not physical: tone mapping, bloom, lens falloff, the brightness of indicator lamps, and the HUD.

## Traceability

`npm test` runs 29 hand-calculated world checks and 37 game checks, including a deterministic save and resume. `python tests/browser.py` plays the tutorial in a browser. Rebuild the two ground textures with `python terrain.py` (NumPy, SciPy, Pillow). The shipped game makes no network requests.

Related research on electrical connections in robotic lattice assembly is available from [NASA](https://ntrs.nasa.gov/citations/20250010156). It does not validate this game's hardware.

## 日本語

0.10 は「世界シミュレーション先行」で作り直しています。`src/physics.mjs` が月面という場所（太陽と地球の位置、地表温度、車輪とレゴリスの力学、基礎と継手の荷重、焼結・脱ガス・射出のエネルギー）を SI 単位で計算し、`src/sim.mjs` のゲームルールはその結果を使います。`src/view.mjs` は状態を描くだけです。

- 時計は2つです。車両やアームの運動は実時間、太陽・熱・電力・工程はプレイ1秒をミッション10分として進めます。これが唯一の意図的な不整合です。
- 太陽は静かの基地の緯度経度で29.53日周期。朝の高度12°から始まり、1×で約71分が月の1日です。夜は約14.8日続き、太陽光パネルは発電しません。
- 地表は放射平衡で正午約385 K、夜明け前約100 K。放熱器は正午に能力が約73 %へ下がります。
- 回収車は Bekker の沈下、スリップによる駆動力、転がり抵抗、勾配で運動します。積載時は約17 mm 沈み、約15°で登れなくなります。
- 継手の曲げモーメント定格 3.6 kN·m、ふるい分けの歩留まり50 %、各種効率、価格は仮定です。上の表に出典と限界を記しています。
- He-3 はレゴリス1トンあたり 8.5 mg。容器1本 2 mg を電力 162.5 kWh として計上します。D-³He 核融合発電は実用化されていません。

高得点は設計の妥当性を示す証拠ではありません。実機の測定結果は独立した検証用フォルダーで扱います。

## Motion that is shown the way it happens

- The nine-second landing film keeps the vehicle horizontal. Four downward-facing engines brake the descent. The axial vacuum bell stays cold. The struts swing away from the hull and the shoes level before touchdown at 3.85 s. The forward shoes are drawn at x = −1.93 m to clear the hopper and bay. The balance calculation still uses its original idealised supports at x = −1.40 m.
- Both halves of the ogive and cargo shell open on a dorsal hinge and travel aft on a lifting rail. The rover rides inside its bay on a lateral slide. The hopper moves out from under the furnace. Once clear, the bay lowers, the bridge and starter frame settle onto their guides and the two loaded carriages roll to their cradles. The furnace has two sliding side beams and an open top.
- A fixed-size part is revealed at the sintering plane. The next print waits on the bed while the other carriage returns. The flanged wheels follow the deck, traverser and frame rails, turning at the crossings. The shoulder and wrist bearings move two rigid 1.2 m links. The spreader grips both frame rails or seats on a module. Pickup takes 4 s, placement 4 s and release 1.5 s.
- The first rover and newly built rovers leave through the same opening. Individual shutter slats turn onto a guide under the roof. Six grouser wheels rotate with rim travel. The chassis follows a plane fitted to the six contact patches. The rocker and bogie pivots have fixed relative angles. The wheel force model still samples one slope and omits the grousers.
- The scoop uses two rigid 0.4 m links. At the dock a powered roller throws material from the bin to the grate along lunar gravity arcs. This is a visual illustration of transfer. The game credits the deposit immediately.
- Supply vehicles unfold their legs, touch down clear of the open fairings and lift off again. Landing, deployment and return are scripted. The game abstracts cargo transfer, assembly inside the bay and removal of installed parts. It does not solve collisions between arbitrary structures and the arms.
