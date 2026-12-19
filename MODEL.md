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
| Excavation | A 0.6 m scoop cutting 0.15 m deep at 0.15 m/s moves 20 kg/s of 1500 kg/m³ soil. A full bin takes 9.9 s with sufficient traction. Mining removes material and grading redistributes it on one saved height field. | The same soil constants give 119 N cutting force. | See the ground model below for the scoop footprint and limits. |
| Footings | Each loaded pad or integral sole is a compression-only Bekker spring. The rigid deck and lattice settle together. The support polygon governs overturning. | Forward and aft radii 0.254 and 0.29 m from the shoe geometry. Frame radius 0.085 m. Lander 4200 kg. | One sample per sole. Ground reactions are vertical. |
| Joints | Sum signed moments of loads and soil reactions. A failed joint releases the branch if it has no surviving connection to the lander. | Frame mass 14 + 16 h kg. Joint rating 3.6 kN·m is an assumption. | One load path per frame at a time. No fragments. |
| Rail carriage | Adhesion limits acceleration to 0.3 × 1.624 = 0.49 m/s² or the 60 N motor limit. Travel speeds are 0.6 m/s on rail and 0.15 m/s climbing. The leading axle stops at an impassable seam. | Assumed friction and motor. Tread, flange and wheelbase from the rendered carriage. | Graph routing with a separate outside climbing face. See crossing model below. |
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

`npm test` runs hand-calculated world checks and play tests including JSON round trips during travel, sliding, overturning, free fall, excavation and grading. `python tests/browser.py` plays the tutorial in a browser and checks height entry, warnings, grading orders and narrow viewports. Rebuild the two ground textures with `python terrain.py` (NumPy, SciPy, Pillow). The shipped game makes no network requests.

Related research on electrical connections in robotic lattice assembly is available from [NASA](https://ntrs.nasa.gov/citations/20250010156). It does not validate this game's hardware.

## 日本語

0.10 は「世界シミュレーション先行」で作り直しています。`src/physics.mjs` が月面という場所（太陽と地球の位置、地表温度、車輪とレゴリスの力学、基礎と継手の荷重、焼結・脱ガス・射出のエネルギー）を SI 単位で計算し、`src/sim.mjs` のゲームルールはその結果を使います。`src/view.mjs` は状態を描くだけです。

- 時計は2つです。車両やアームの運動は実時間、太陽・熱・電力・工程はプレイ1秒をミッション10分として進めます。これが唯一の意図的な不整合です。
- 太陽は静かの基地の緯度経度で29.53日周期。朝の高度12°から始まり、1×で約71分が月の1日です。夜は約14.8日続き、太陽光パネルは発電しません。
- 地表は放射平衡で正午約385 K、夜明け前約100 K。放熱器は正午に能力が約73 %へ下がります。
- 回収車は Bekker の沈下、スリップによる駆動力、転がり抵抗、勾配で運動します。積載時は約17 mm 沈み、約15°で登れなくなります。
- 継手の曲げモーメント定格 3.6 kN·m、ふるい分けの歩留まり50 %、各種効率、価格は仮定です。上の表に出典と限界を記しています。
- 焼結した足板の底はフレーム上面から指定高さだけ下にあります。地面に届かない足は支えません。建設パネルの隙間は沈下後の底面標高から直下の地表高を引いた値で、負の値は沈み込みです。高さは 0.30〜1.50 m を 1 cm 刻みで指定します。
- 地面への干渉、定格超過、転倒のおそれは警告です。台車は通れない段差で停止し、固定されていない機材は傾斜の正接が 0.30 を超えると滑ります。継手が壊れて切り離された部材は月の重力で落ち、結合機のアームが届けば回収できます。転倒は支持辺まわりの回転で、着地しても基地は停止したままです。
- 回収車は南側でスコップを北に押し、切った土と同じ体積を前方の低い所へ移します。採掘と整地は同じ 10 cm 格子を変更し、車輪の最大接地圧も保存します。再載荷剛性は下記の Senatore の式を参考にした近似です。
- He-3 はレゴリス1トンあたり 8.5 mg。容器1本 2 mg を電力 162.5 kWh として計上します。D-³He 核融合発電は実用化されていません。

高得点は設計の妥当性を示す証拠ではありません。実機の測定結果は独立した検証用フォルダーで扱います。

## Motion that is shown the way it happens

- The nine-second landing film keeps the vehicle horizontal. Four downward-facing engines brake the descent. The axial vacuum bell stays cold. The struts swing away from the hull and the shoes deploy before touchdown at 3.85 s. Both the drawing and the solver put the forward shoes at x = −1.93 m to clear the hopper and bay. The simulation takes over after deployment.
- Both halves of the ogive and cargo shell open on a dorsal hinge and travel aft on a lifting rail. The rover rides inside its bay on a lateral slide. The hopper moves out from under the furnace. Once clear, the bay lowers, the bridge and starter frame settle onto their guides and the two loaded carriages roll to their cradles. The furnace has two sliding side beams and an open top.
- A fixed-size part is revealed at the sintering plane. The next print waits on the bed while the other carriage returns. The flanged wheels follow the deck, traverser and frame rails, turning at the crossings. The shoulder and wrist bearings move two rigid 1.2 m links. The spreader grips both frame rails or seats on a module. Pickup takes 4 s, placement 4 s and release 1.5 s.
- The first rover and newly built rovers leave through the same opening. Individual shutter slats turn onto a guide under the roof. Six grouser wheels rotate with rim travel. The chassis follows a plane fitted to the six contact patches. The rocker and bogie pivots have fixed relative angles. The wheel force model still samples one slope and omits the grousers.
- The scoop uses two rigid 0.4 m links. At the dock a powered roller throws material from the bin to the grate along lunar gravity arcs. This is a visual illustration of transfer. The game credits the deposit immediately.
- Supply vehicles unfold their legs, touch down clear of the open fairings and lift off again. Landing, deployment and return are scripted. The game abstracts cargo transfer, assembly inside the bay and removal of installed parts. It does not solve collisions between arbitrary structures and the arms.

## Contact, load paths and failure

### What the operator decides

The existing furnace prints a rigid frame of height h from 0.30 to 1.50 m in 0.01 m steps. These are the specified range, furnace ceiling and input resolution. The unchanged mass is m = 14 + 16h kg. Energy is 1.5m MJ and time at full power is energy divided by 8 kW on the mission clock. The builder aligns top rails when joining sideways. A different height changes the bottom. **Suggest** can select a face or tutorial machine and preserves h.

The panel reports ground elevation and signed bottom clearance at four predicted contacts, with the carriage home. Negative clearance means compression. The peak moment forecast samples the loaded approach at the last parking cell, the installed part with the carriage still there and the unloaded structure. Motion between samples, new earthwork and subsequent failure can change the result. The tilt forecast is the intact pose before any break or overturn. There is no static final angle if the base tips.

Ground interference (`soil`), excess moment (`load`), loss of support (`tip`), sliding and rail limits are warnings. The player can still order the part. A missing anchor, hull interference, occupancy, headroom, work envelope, furnace dimensions, an absent route or builder, stock, precision cores and the tutorial lock still gate construction. The two-builder reservation and the rule against detaching a bridge remain. An overturned factory cannot accept work.

### Settlement

The fixed sole centres are at (±0.445, ±0.445, −h) m relative to each frame top. The 24 mm thick plates and 3 mm bevel are drawing assumptions within the frame mass. The 85 mm nominal bearing radius is unchanged. Pad centres are at X = −1.93 and −6.88 m, Y = ±1.69 m, with their unloaded bottoms at deck datum Z = 0. Both positions and radii follow the deployed hardware. The four soles, including those of the starter frame, have no independent actuators. Adjacent circular soles can overlap slightly in plan. The model samples at their centres and ignores pad-to-pad interference and overlapping soil stress fields.

For a bottom point at world (X,Y,Z), compression is δ = max(0, ground(X,Y) − Z). Upward reaction is kδ, where k is Bekker footing stiffness times the wheel reloading factor below. With deck normal n, a = nₓ/n_z and b = nᵧ/n_z, a point of local height H has Z = H/n_z − sink − aX − bY. Solve for sink, a and b by matching the weight and its two first moments. The solver rechecks unloaded as well as loaded points. When two diagonally opposed contacts temporarily remain, a small diagonal term (10⁻⁴ of summed stiffness in metre coordinates) conditions the numerical search direction only. The physical reaction always uses the actual compression. The numerical limits are 40 spring iterations and 15 updates to the horizontal positions of feet and centres of mass. No independent leveling or angular smoothing follows the solve.

The 4200 kg lander is concentrated at (−4.14, 0, 1.61) m using the existing longitudinal centre and hull axis. Frame mass is at mid-height. A seated module is represented 0.37 m above its base, half the nominal headroom. The active 60 kg carriage and its payload follow the current rail segment. For moments we concentrate them over the carriage at shoulder height and 0.62 m above the rail respectively. This omits the arm's lateral reach and the moving masses inside the lander. The printed and imported portions of a module travel as its installed mass. The existing inventory charges the print mass and specified cores.

### Rail crossing

Use the modeled wheel geometry from `hardware.carriage`. Tread radius r = 80 mm, flange radius 90 mm, radial engagement e = 10 mm and half wheelbase l = 220 mm. The following conservative limits assume rigid wheels, a sharp step, no run-up and sufficient braking for the return trip.

1. On a rail with vertical component s per metre of travel, remaining force divided by normal weight is μ' = min(0.30, 60 N / (mg n_z)) − |s|/n_z. A negative value stops the carriage. The friction coefficient and motor force are the existing limits. This checks adhesion at a seam in both directions.
2. At step height d, the load moment arm about the corner is √(2rd − d²) and the horizontal push arm is r − d. Requiring √(2rd − d²) ≤ μ'(r − d) gives d_max = min(e, r(1 − 1/√(1 + μ'²))). At μ' = 0.30 this is 3.37 mm.
3. At a symmetric change of direction in elevation through angle α, the assumed clearance condition is l tan(α/2) ≤ e. Thus α_max = 2 atan(e/l) = 0.09085 rad. Connected frame faces rotate together, so a uniform tilt produces no kink. At an offset seam the effective axle pitch change is atan(|ΔZ|/(2l)) while the axles straddle it. The step limit usually governs first. The exterior climbing face has its own clamped travel mode.

The builder prefers a level route. If only a stepped route exists it brakes with its leading axle at the first impassable seam. An outbound job can return with its payload for reclamation. A blocked return requires the physical condition to change. The builders draw the existing 0.3 kW active load from the base bus.

### Loose equipment, joint failure and recovery

The lander mechanisms have structural mountings, frames have dovetail joints and the builder uses flanges, climbing clamps and an arm gripper. Furnace guides constrain a part before pickup. The module base has a seat and the gripper releases it. No tested attachment to the frame is specified, so every installed module uses Coulomb friction. We assume μ_s = μ_k = 0.30, borrowing the existing rail adhesion figure as an uncalibrated contact estimate. Gravity drives sliding when tan θ > μ_s. Per step, add the in-plane gravity impulse to velocity, then reduce speed by at most μ_k g cos θ Δt. At the edge of the 1 m cell the centre transfers to an empty coplanar neighbour or goes into free fall. Electrical service follows the occupied cell. A moving payload can change the next equilibrium.

Following a breadth-first tree from the deck, sum signed vertical forces and their first moments from the leaves. At each shared face, M = |Σ Fᵢ (Xᵢ − Xⱼ, Yᵢ − Yⱼ)|. Feet can relieve a joint or bend it upwards. When M exceeds the existing assumed 3600 N·m, remove the worst joint, reroute surviving paths and repeat. A detached branch, its equipment and any builder it carries fall separately. The model ignores elastic flexure and load sharing in loops.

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
