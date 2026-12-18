# Model boundaries and evidence

This is a playable lunar factory scenario. The operational and scoring numbers are tuning parameters. A high score supplies no evidence that an engineering design works.

| Topic | Implemented in 0.9 | Boundary |
|---|---|---|
| World | Deterministic seed, 30 ticks per game second, right handed XYZ with Z up. Body and rail positions in metres. | Synthetic basin labelled Mare Tranquillitatis for the setting. No actual elevation measurements or ephemeris. Earth has been enlarged and the sky composed for readability. |
| Gravity | 1.624 m/s² from [NASA Moon by the Numbers](https://solarsystem.nasa.gov/moons/earths-moon/by-the-numbers/). Used in particle arcs, payload descent and a traction limit. | Controlled rocket attitude and flight are scripted. Capsule survival, rarity, timing and velocities are fiction. No Earth launcher design or trajectory solution. |
| Rover | Terrain sampled at wheelbase, slope penalty, acceleration bound of 1.35 g in lunar units, steering, a southern work zone and an intake stop. | Arcade traction and speed. No tyre slip model, deformable soil, or full vehicle-to-vehicle collision handling. The collection lane is a separate layer. |
| Rail | One metre pitch. Height 0.5, 1 or 1.5 m. Adjacent sides share the top datum. Vertical rails link touching levels. The model checks terrain at four corners and the centre. Short feet bridge up to 0.32 m. | The builder's running gear spans about 0.92 m and runs on two upper bars. Exterior climbing and folding are abstracted. The path is a graph, not continuous arm collision detection or IK. |
| Power pickup | Two sets of collectors at 0.25 m spacing bridge an idealized 0.074 m dead zone. The simulation checks the phase at each motion step. All pinned frames conduct. | Nominal geometry adapted from the earlier 80 mm concept. No measured resistance, dust, current limit, sparking, voltage drop or contact bounce. See the separate [bench study](validation/README.md). |
| Assembly | One printer, two cradles, one moving builder at a time. A second job reserves material and the target before work starts. A frame or equipment kit is shown in compressed form during transfer. A dovetail with a removable key is represented by a lock event. Removing a part returns the cost. | No validated print process, retention strength, joint tolerance or physical wedge actuator. The assembly line requires connected machines. Part routing is abstracted. Robots never use occupied cells as through-rails. |
| Stability | Mass-weighted centre offsets include modules and the moving work load. Contact feet transfer part of the load locally. A projected radial support approximation drives a damped base tilt and motion slowdown. | The 1,120 kg reference mass, spring, foot reactions and display angles are game assumptions. This index is not a stability factor. There is no collapse, rigid-body solver or finite element certification. |
| Grid | kW and kJ ledger, variable solar, firm power, battery, simultaneous consumers and proportional throttling at low storage. | 10 kW starter. Short synthetic solar cycle, no lunar night, radiators or conversion losses. |
| Industry | Two units of delivered stock yield one printable unit. A conveyor, a winder and a robot works require two more feed units to produce a collector. Precision components are imported. | Accelerated virtual time, mass units, extraction, automatic dispatch and prices are fictional. The booster kit and tourism yield are economic abstractions. |
| Score | +50 per manufactured rover. Each returned batch adds 250 points, 90 credits and 0.025 percentage points of the displayed Earth metric. Extra deliveries arrive more frequently. There is no 100% cap. | The percentage is a cumulative fictional index, not an annual energy prediction. He-3 separation, mass driver launch, delivery and commercial fusion are assumed future capabilities. No claim of current commercial viability. |

Related research on electrical connections in robotic lattice assembly is available from [NASA](https://ntrs.nasa.gov/citations/20250010156). It does not validate this game's hardware.

## Traceability

World logic lives in `src/sim.mjs`. Mesh conventions from the earlier WHITEOUT project are in `src/mesh.mjs`. UI and camera do not decide material balances or route availability. Rebuild using the checked-in procedural surface texture. To regenerate an equivalent surface, run `python terrain.py` with NumPy, SciPy and Pillow. The checked-in game uses no network requests for code or assets.

## 日本語

月の重力値とゲームの仮定を区別しています。着陸は演出、姿勢変化は簡易モデル、機械の移動は接続グラフで判定します。1 m ピッチで車体幅は約0.92 mです。機材を載せたセルは通過できません。積み上げたセルの外面を使う登り動作、運搬時の折り畳み、蟻継ぎと楔の固定は簡略化しています。地球供給率は返送1便につき0.025ポイントを加算するゲーム内の累計指標で、実際の年間電力量を予測しません。実機の測定結果は独立した検証用フォルダーで扱います。
