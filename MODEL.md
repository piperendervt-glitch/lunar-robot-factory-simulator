# World model, rules and evidence

Version 0.10 is built world first. `src/physics.mjs` is a small simulation of the place: where the Sun and Earth are, how warm the ground is, how a wheel grips regolith, what a footing or a joint carries, what it costs in energy to sinter, degas or launch a kilogram. It knows nothing about scores or unlocks. `src/sim.mjs` is the game: it owns the robots, the factory and the tutorial, and wherever it can it asks the world layer instead of using a tuned timer or a unit count. `src/solar.mjs` traces light in deck coordinates. `src/power.mjs` builds the electrical loads and the thermal links. `src/view.mjs` draws the result.

The world layer uses SI units. Every expected number in `tests/physics.mjs` is worked out by hand in a comment next to the check.

This is still a game. A good score is no evidence that an engineering design works. The tables say what is simulated, where each constant comes from, and where the model stops.

## One clock

After the 85-second opening, `w.t` is elapsed time in seconds on a 30 Hz grid. At 1× a real second advances everything by one second. The Sun, Earth, heat, electricity, factory, cargo and moving bodies all use this time. The display offers 1×, 10×, 100×, 1,000× and 10,000× and pause. A multiplier only requests a number of ticks from `advanceTicks`. Save format 12 records the original plan, the installed hardware, partially delivered sets, the current world and any unfinished integration interval. Loading a v12 world bypasses the planner and opening. The game ignores older saves and resumes at 1×.

| Work | Basis | World time at rated power |
|---|---|---|
| First manual haul | Initial position to nearest site, 200 kg, immediate return and unload | 20.67 s including 9.90 s digging |
| Sieve one load | 200 kg × 30 kJ/kg ÷ 1.5 kW | 4,000 s for 100 kg of feed |
| Sinter a 1 m frame | 30 kg × 1.5 MJ/kg ÷ 8 kW | 5,625 s |
| Install the first frame | Grip, travel, turn and lock at the +X face of cell 0 | 15.33 s after sintering, then 8.77 s to release and return |
| Assemble the first collector | 60 kg × 0.8 MJ/kg ÷ 3.5 kW | 13,714.29 s once the three modules and feed are available |
| Degas | 0.1 MJ/kg ÷ 4 kW | 25 s/kg while fresh, unsieved material remains |
| Charge a launch | 5 kg × (2,376 m/s)² ÷ (2 × 0.5 × 8 kW) | 3,528.36 s |
| Supply flight | Same orbital solution as the opening | 260,629.233… s to contact, then powered unloading and surface travel |
| Lunar solar day | Synodic period | 2,551,443 s |

The HUD quotes the selected job at rated power before commitment. During work it divides remaining joules by presently available watts, including the electrical and thermal limits. Carriage estimates follow the rail route, turns and speed controller. Travel and grading estimates assume level ground and the current route. Changing slopes, new cuts, traffic at the bay, power changes and failures can change the actual duration. A second builder can sinter during the first builder's trip. The estimates describe individual operations.

### Integration and playback

* The time coordinate is reconstructed from integer tick counts. Wheel dynamics, excavation, grading, the hoist, carriage, arms, sliding, free fall, overturning and final cargo approach run at 1/30 s. A stationary structure keeps its last equilibrium until loads, contacts or terrain change. Automatic collectors use the same routes, slip, power and soil edits at all speeds. They stop for a new instruction if no site is reachable or if the distance to their goal fails to decrease by 0.1 m in twice the grading stall window. This also detects circling. **Industry** can retry.
* At rest the model samples the environment on intervals up to 60 s, shortened to at most 1 s at a partially visible solar disc. It bisects a horizon crossing to the first tick on the other side. The Sun itself is evaluated at the exact display time. For slab rate f(T,t) from radiative balance, predict T at the middle of a sample using its initial rate, then use the midpoint rate as a constant slope. Generation, heater and radiator power use that same midpoint. This is a numerical approximation to changing illumination and nonlinear heat loss.
* Within this representation integration is piecewise exact. In Δt seconds a load of k kW gets 1,000 k × its circuit fraction × Δt joules. Storage changes by (generation − delivered load) × Δt / 3,600 kWh, clipped to capacity. The solver splits at the last fully powered tick and uses the remaining charge on the next tick. Other boundaries include material thresholds, work completion, launch, assembly, and the start of final approach. Completion is quantized to one tick. A partial frame evaluates from the saved interval origin. It cannot round work up early, alter sampling times or change the order of operations.
* A frame has a wall-time budget for acceleration. When that expires the HUD reports the achieved rate and drops the unfulfilled acceleration request. No motion ticks are skipped. Enabled alerts restore 1× at the event boundary and discard the rest of the request. Settings cover process completions, arrival, dawn, dusk, the onset of power throttling, a worsening tip or slide warning, joint breakage, overturning, and stuck rovers or carriages. A warned job reports tilt growth once it exceeds its starting angle by 1 µrad. Automatic pickups and unloading do not prompt for manual action.
* `tests/clock.mjs` compares whole states after one-tick calls, bulk calls and JSON reloads at irregular boundaries. A 5,625 s run with a sieve and furnace needs 96 intervals instead of 168,750 calls and has identical state. Against an independent 30 Hz Euler heat and battery calculation the absolute differences were 9.48 × 10⁻⁶ K and 1.02 × 10⁻⁹ kWh. `node tests/clock.mjs --cycle` also computes all 76,543,290 Euler ticks of a solar day. The maximum difference sampled every minute and at the end was 2.31 × 10⁻⁵ K, below the 10⁻⁴ K test tolerance. These are numerical comparisons within the model.

## World layer

| Topic | Simulated | Constants and source | Boundary |
|---|---|---|---|
| Gravity | 1.624 m/s² on every vehicle, load, footing and dust grain. | [NASA Moon by the Numbers](https://solarsystem.nasa.gov/moons/earths-moon/by-the-numbers/). | Uniform field. |
| Sun | Direction from the hour angle at 0.674° N, 23.473° E (Tranquility Base). The 29.53-day cycle starts with the Sun 12° up. The 0.533° disc disappears behind the 1.2° horizon after 13.70 days and reappears 14.92 days later. | Synodic month 2,551,443 s. Solar constant 1361 W/m². | No libration, no 1.5° seasonal tilt, flat horizon mask instead of real terrain. |
| Earth | Fixed in the sky 66.5° up in the west, 1.9° across. Its phase follows the same Sun, and earthshine uses a Lambert-sphere phase curve up to 0.16 W/m² at full Earth. | Geometric albedo 0.434, radius 6371 km, distance 384,400 km. | No libration wobble. Cloud and land pattern is procedural. |
| Ground temperature | One slab in radiative balance: absorbs 88 % of the beam, emits with ε = 0.95, gains 2 W/m² from below. Reaches about 385 K at noon and falls to about 100 K before dawn. | Albedo 0.12. Slab heat capacity 1.9 × 10⁵ J/m²K, fitted so the pre-dawn value matches the roughly 95 to 100 K measured by LRO Diviner near the equator. | No depth profile, no slope or shadow effect on temperature. |
| Radiators | The white inside faces of the two cargo doors share the heat load of assembly, computing and habitation. A level installation rejects about 9.37 kW at local noon and 13.96 kW at midnight. | Drawn geometry, 330 K, long-wave emissivity 0.9 and solar absorptance 0.1. | Isothermal inner skin. The furnace and lander have separate loops. |
| Heaters | Each frame keeps 293 K inside 5 m² of multilayer insulation with effective emissivity 0.03, about 63 W per frame at night. | Assumed insulation. | |
| Power | Service PV 1 kW in full sun, stowed with the optional 10 kWe ship reactor. Added fission unit 10 kWe and 1500 kg. Two-axis tracking array 6 m² at 30 %: 2.45 kW whenever the disc is up, zero at night. Battery module 32 kWh, optional lander pack 20 kWh each. Loads are only what is running. By default a flat battery throttles every load by the same fraction. See the dispatch rules below. | Kilopower-class mass and output. 200 Wh/kg cells. | No cable losses or battery temperature limits. Impact dust and damage affect all deployed PV. |
| Wheel on regolith | Bekker sinkage, Janosi-Hanamoto thrust from slip, compaction resistance, weight along the grade, 500 W drive limit. A 380 kg loaded rover sinks 17 mm, needs about 15 % slip on level ground and stalls near 15° of slope. | LRV design soil: n = 1, kc = 1.4 kN/m², kφ = 820 kN/m³, c = 170 Pa, φ = 35°, K = 1.8 cm (Lunar Sourcebook, ch. 9). Rover 180 kg, six rigid wheels 0.32 m × 0.144 m. | All wheels share the load equally. No grousers, lateral slip, tipping or rover-to-rover contact. Slope is sampled at one point. |
| Excavation | A 0.6 m scoop cutting 0.15 m deep at 0.15 m/s moves 20 kg/s of 1500 kg/m³ soil. A full bin takes 9.9 s with sufficient traction. Mining removes material and grading redistributes it on one saved height field. | The same soil constants give 119 N cutting force. | See the ground model below for the scoop footprint and limits. |
| Footings | Each loaded pad or integral sole is a compression-only Bekker spring. The rigid deck and lattice settle together. The support polygon governs overturning. | Forward and aft radii 0.254 and 0.29 m from the shoe geometry. Frame radius 0.085 m. Lander 1,280–4,200 kg on contact. | One sample per sole. Ground reactions are vertical. |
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
| Sintering | Mass × 1.5 MJ/kg at 8 kW: 250 K to 1370 K at 0.9 kJ/kgK, 66 % furnace efficiency. | Up to one ship furnace and two builders. |
| Rover production | A 60 kg kit at 0.8 MJ/kg on a 3.5 kW line, scaled by bus and radiator capacity. | Specific energy. Precision parts are imported. |
| He-3 | Grade varies with location and depth. Heating releases 85 %, or 8.5 mg per tonne at the reference 10 ppb. Degassing costs 0.1 MJ/kg with 85 % heat recuperation. D + ³He gives 5.85 × 10¹⁴ J/kg. A 2 mg canister is 325 kWh of heat, counted as 162.5 kWh of electricity. | Mare composition model below, recuperation and conversion efficiencies. Commercial D-³He fusion does not exist. |
| Supply flights | Launch and lunar mass ratios, the reference transfer, receiver-level dust and collector routes | Three stack sizes, dry mass, packaging, launch tariff and landing field |
| Score | 50 per robot built, plus one point per kWh delivered to Earth. | The 50. |
| Credits | 0.55 Cr per delivered kWh, 1.7 Cr per kWh of compute, 3.5 Cr/s per habitat, 0.24 Cr/s data contract. | All prices. |
| Tutorial | | A complete production chain enables training. Flight plans missing a required link begin in free build with logistics available. |

The camera cuts, deployment sequence and tutorial lock are scripted. The prices are assumptions.

## Planning the first flight

The player buys the complete mission with **1,350 Cr** before starting either clock. The standard load costs 877 Cr. The factory lander costs 180 Cr as one set and the original launcher costs (10,000,000 + 350 × 446,500) / 700,000 = 237.535714… Cr. The remaining 55.464286… Cr covers a small launch or a preflight mirror kit. Adding the mirror leaves 20.464286… Cr. Carry the exact balance to the surface. There is no income in the planner or film. The existing 0.24 Cr/s contract and other income rates are unchanged.

### What can fly

The required **1,280 kg** buys landing, deployment, daytime power and communications. It comprises 550 kg of hull, legs and bay structure, 360 kg of tanks, propulsion and residuals, 210 kg of doors and plumbing and 160 kg of services. Services include controls, wiring, cooling, radio and a small tracking panel rated at the 1 kW base load. Assume it operates at 30% efficiency over about 2.45 m², scaled by visible disc fraction. It stays folded when the ship has a fission unit. The main hull, including its garage, has fixed dimensions. Assume **7 m³** of usable internal cargo space, **5,650 kg** of propellant capacity and the deck sockets listed below. These are packing allowances. The aggregate check does not solve internal three-dimensional packing.

The two flight planners share unit masses, packing volumes, unit prices and the dedicated launch tariff in `src/supply.mjs`. Additional prices, sockets and crate splits are game assumptions. A dash in the mount column means the hold or fleet limits apply. The last column counts transport crates per unit on later flights.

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

Ship hardware is factory fitted on Earth. Up to five collectors fit the first bay by volume. The first drives down on camera. Any others finish deployment at the cut to the surface. Loose film and mirror kits start stowed. Ship batteries arrive full on the first flight, while replacements add capacity and charge from the bus. The optional camera draws 50 W and reports horizontal irradiance in Industry. Its observation is a model reading. The spares set enables installation and use of the three workshop stages. As in the earlier recipes, stock depletion of individual non-printed machine parts is abstracted. The ship-mounted trackers ignore mutual shading and collision with future extensions.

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

Solar exchanges the reactor and one builder for two tracking arrays, two more batteries and a mirror kit. The panels and service array deliver 5.8996 kW in full sun. Before any building, 60 kWh can cover at most 60 hours of a 358-hour night at 1 kW. The preflight night check assumes only base services and a full battery. Other active loads shorten that time. In darkness a depleted plant can wait for sunrise. There is no permanent failure from loss of power alone.

### Surface feasibility and resupply

The warnings do not veto launch. A collector can dig without a sieve and leave raw material at the dock. The initial frame, rail set and a builder enable placement, including unrolling film without a furnace. Printing needs a furnace and feed. The assembly outlook assumes either a collector and sieve or enough packed feed for three minimum frames, the three machines and a rover (3 × 18.8 + 135 + 60 = 251.4 kg). It does not predict terrain, routing, construction choices or future power schedules.

Training starts when the ship has a collector, sieve, furnace, rails, starter, at least one builder and spares. Otherwise free build starts immediately, so that a missing component cannot lock out orders. The existing training completion award applies on the training path. The mission screen in Industry retains the launch manifest separately from changing stock.

A landed supply pod waits for a powered collector. An ordered collector can drive itself down the ramp. Other deck hardware travels in one or more equal crates of at most 200 kg and 0.25 m³. When the last crate reaches the dock, the delivering collector stays there and spends four powered seconds per set using its 500 W arm in addition to idle draw. Its circuit can suspend installation. The socket is reserved throughout delivery. An unpowered or absent collector cannot install equipment. Rail construction still requires a builder. The animation represents the arm operation at the dock and abstracts the routing of parts within the ship.

In the QA build `?manual` begins with Standard selected and the film clock stopped. `lab.plan()` opens the planner for test shots. `tests/first-flight.mjs`, `tests/first-plan.mjs` and `tests/first-supply.mjs` cover the burn calculations, validation, initial conditions, empty base and rebuilding from subsequent shipments.

## LR–01 from the ocean range to Tranquility

New games and Restart begin with flight planning. Launch starts the opening. The player can skip it at any point. The opening requests its trajectory on demand. The same solver in `physics.mjs` also supplies the reference mass ratios and flight time for later orders. The edit in `opening.mjs` maps 76 s of `u.launch` to mission time. The last 9 s retain the original `u.intro` clock. Neither advances or saves the surface simulation. Mission elapsed time starts at liftoff. The HUD shows its derivative with respect to film time. Speeds are relative to the rotating surface until fairing jettison and during powered descent, otherwise inertial about the named body. The reference changes from Earth to Moon at the sphere crossing.

| Film time, s | Physical event or interval |
|---|---|
| 0–8.5 | T−3.5 s through T+10 s, hold, ignition, liftoff |
| 8.5–19.5 | Gravity turn and maximum q, first cutoff at 166.61 s |
| 19.5–26.5 | Coast 1 s, separate, clear the booster for 4 s, start the upper engine and burn 26 s |
| 26.5–34 | Split the shell at 104.75 km, reach a 187.69 km circular orbit at 402.32 s |
| 34–42.5 | Coast 3,100 s, restart for 69.48 s prograde |
| 42.5–46.5 | End thrust, release the lander after 2 s, retreat for 26 s |
| 46.5–59 | Look back at Earth, then ahead to the Moon. Transfer from TLI cutoff to perilune takes 251,190 s |
| 59–66 | Lunar insertion for 112.47 s, then 1,977 s on the 100 km orbit |
| 66–69.5 | Retrofire for 2.43 s, coast 3,412 s to the 15 km low point |
| 69.5–76 | Brake for 360 s, including the last 10 s at 4× |
| 76–85 | Vertical descent for 3.85 s, gear and factory deployment at 1× |

Elapsed time at contact is about 260,629 s. A cubic ramp accelerates the departure view and a quadratic ramp slows the approach. Other shots use constant rates between the time marks in `sequence`. The QA build with `?manual` accepts `lab.launch(seconds)` for the flight and `lab.render(seconds)` for the existing landing.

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
* The upper stage follows inertial velocity during TLI. Bisect burn duration for the specific energy −GM/(2a) with a = 255,000 km. Propagate with Kepler's equation. At the Laplace sphere D(μₘ/μₑ)⁰·⁴ ≈ 66,183 km subtract the moving Moon's position and velocity. Solve the crossing geometry for h² = rₚ(2μₘ + rₚv∞²) at rₚ = 1,837.4 km, then propagate the incoming hyperbola. Position and velocity agree across the patch. The orbit is planar and targets the landing longitude. It neglects 0.674° latitude, plane changes, solar perturbations and navigation errors.
* Capture and descent-orbit injection use 8 m/s² tangential braking plus the radial component μ/r² − v²/r needed at constant radius. Coast half an ellipse to 15 km. The belly engines then follow a guided trajectory. With x = t/360, height loss D to the handoff and B = 360 × 4.46753 m, set r = r₀ − (5D−B)x⁴ + (4D−B)x⁵. Multiply the initial surface-relative angular rate by 1 − (8x−x⁸)/7. Differentiate these functions to get thrust components r″ + μ/r² − rθ′² and rθ″ + 2r′θ′. Their direction gives pitch and their magnitude determines the fuel needed by backward integration at ≤0.1 s. Peak axial and combined belly demands are about 81.0 and 39.9 kN. At 8.6 m, horizontal speed relative to the site vanishes, the deck is level and downward speed is 4.468 m/s. The final h = 8.6(1−t/3.85)² brakes to rest.
* Planet sizes follow the camera rays and distances. Geography, the 4 km cloud layer, atmospheric scattering, star field and crater relief are procedural illustrations. Fixed stars are enhanced in the space shots. The Sun is fixed in the orbital plane for the flight, oriented for the existing 12° morning at touchdown. Camera cuts reverse the view from receding Earth to approaching Moon. The final close view uses the game's local terrain. Exhaust expansion follows ambient density qualitatively. No external sound is played in vacuum.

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

The table shows full-load limits rounded for display. The model retains the unrounded results. For lighter manifests assume a proportionally smaller propellant requirement and throttled lunar burns at the same acceleration. Unused capacity earns no discount or material. All classes follow the same parking orbit, transfer conics, capture and descent. Assume an immediate launch window and negligible targeting differences across this site. Touchdown occurs on tick ceil(30 × mission().touchdown), 260,629.233… s after ordering. Final approach uses the last seven seconds of the reference altitude curve above the landing site.

### Launch tariff and cargo prices

For historical context, NASA's publicly announced launch service awards for the asteroid deflection demonstration (2019, about USD 69 million) and Europa mission (2021, about USD 178 million) illustrate the scale of dedicated launch contracts including related services. These are offline reference points, unverified against the announcements during this change. Mission scope, year and destination vary. No current vendor quote or actual lunar delivery price is implied. Assume a fixed USD 10 million mission cost plus USD 350 per kg of wet booster, a proxy for vehicle size. The dedicated fee includes the assumed lander service. Goods are charged separately at the original lot prices.

On the training path the first assembly pays 125 Cr once. The following tariff calibration excludes the carryover so the bonus alone can still cover the same order. With the base fully powered, no compute or habitat and no launches from the Moon, `rates` pays 0.24 Cr/s = 864 Cr/h. Retaining the former two-core order at 70 Cr leaves 55 Cr for a small launch. A conversion R in USD/Cr must satisfy R ≥ 34,500,000 / 55 ≈ 627,273 to afford that order immediately and R < 122,000,000 / 125 = 976,000 to make the large launch alone exceed the initial award. Choose **1 Cr = USD 700,000** inside that interval. The small two-core order leaves 5.714286 Cr. The medium and large versions need about 142.857 s and 497.024 s of additional base income respectively. Once a full flight has elapsed the contract alone can earn over 62,000 Cr. The savings constraint matters primarily for the first order. There is no change to the income model.

| One order unit | kg | m³ | Cr | Basis |
|---|---:|---:|---:|---|
| Sintering feed, 1 kg | 1 | 1/1500 | 0.45 | Assume the original bulk soil density for packed feed, 45 Cr per 100 kg |
| Precision core | 60 | 0.10 | 35 | Initial manifest, 70 Cr per pair |
| Collector | 180 | 1.20 | 110 | Existing empty vehicle |
| Roll-out PV kit | 12 | 0.08 | 25 | Packed laminate, reel and booms |
| Mirror kit | 9 | 0.10 | 35 | Packed membrane and drive, 12 kg more sintered locally |

Non-bulk volumes are assumed packing envelopes. Only aggregate volume and mass are tested. Each quantity must be a nonnegative whole number. Empty orders, surplus mass or volume, insufficient budget and insufficient vehicle slots are refused before spending. The nine-collector limit includes assembly reservations, vehicles in flight and those still stowed. One flight may be underway. Once it lands, another may launch while unloading continues. The browser only loads version 12. Legacy lot conversion remains covered at the simulation API level.

### Landing and collection

Survey the southern strip from Y = −13.5 to −26 m in 0.5 m steps, X = −10 to 11 m in 1 m steps starting near X = −2 m. The strip extends the original mining area's route grid for supply trips. Use a 1.6λ m footprint radius with a 1.5 m gap between footprints. Check the height difference from centre at the four cardinal edges against the planner's 20% grade limit and require a route to the pickup point. Reserve the location against subsequent frame construction. Landers stay in the world after unloading. The field is finite. An order with no suitable site costs nothing. A new cut, loss of power or blocked route can still delay a delivery. Stalled vehicles use the existing retry command.

Assume an acceptable peak dust weight of 0.01 at the base, using the distance factor 1/(1+d²) in Dust history. Keep at least 0.60λ + √99 metres from the southern garage edge (Y = −2.9 m) and from the edges of installed or queued cells. With the existing 9 m/s upper horizontal speed and slope 0.25, the outer root of 0.05 + 0.25d − 1.624d²/162 = 0 gives a level reach of 25.136845 + 0.60λ metres. Thus even a clear site can dust the base. At each approach tick compute actual exposure from site elevation, receiver position and height, and the existing height-dependent emission below 4 m. This assumed standoff applies only to the supply lander. Upper-stage targeting has no exclusion radius.

At contact the manifest stays aboard. New collectors descend one at a time under motor control. The illustrated deck is 0.60λ m high with a ramp from 0.75λ to 2.75λ m north, adjusted to terrain. The vehicle centre clears it at 3.45λ m north. Use the existing 0.6 m/s rail speed and 0.30g adhesion acceleration as governed ramp limits, with the existing 80% drive efficiency and 60 W idle draw. Wheel-soil calculations resume on the ground. The hoist then serves one available collector at a time at this same point. Allow 0.25 m³ on the bin rack and the existing 200 kg load. Pack whole cores, rolls and mirror kits in that order, then deck equipment crates, then fill spare capacity with feed. Use the existing 4 s grip interval at full power and charge the 500 W tool load to the collector circuit. The case moves from the lander inventory to the vehicle only when loading finishes. The collector returns under the ordinary wheel, terrain, dust and power rules with the actual cargo mass. Docking transfers sealed cargo to inventory without generating raw soil, helium, mining credit or hopper spray. Trips repeat as needed.

The planner leaves half the outside wheel width (0.457 + 0.144/2 m from the centreline) beyond a parked lander's footprint. It requires another 1 m between the pickup point and another lander's footprint for manoeuvring. Reserve a 0.75 m allowance for the corners of a new 1 m frame beside a parked vehicle. The hoist approach uses the grading controller's 8 cm, 4 cm/s capture tolerances. When retrying the same stalled destination, the controller reduces its waypoint radius from 0.55 m to one wheel radius (0.16 m), slows at corners using the existing 0.9 per metre throttle gain and respects the −2.04 m northern driving boundary. This avoids skipping a 0.5 m route segment on a steep crater rim.

The renderer shows the next stowed vehicle and one case per exposed load. Internal arrangements, detailed hoist dynamics, leg strength and collision clearance are unverified. Empty landers have no assigned salvage yield. Whether and how they can be recovered remains open.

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

The budget is checked in `tests/run.mjs`. The precision parts for older machines are still abstracted by their existing recipes, core stock and prices. Containers and workshop spares retain the older lumped-mass approximation. Feed brought from Earth and cores leave the hull load on transfer to a build. Local and reclaimed print stock are stored at the dock. New mirror and PV kits are reserved once on dispatch. Detaching and returning a kit restores the imported stock separately from printed feed. The original reclamation command abstracts disassembly and transfer. Dust remains on the returned sheet. One replacement roll costs 25 Cr and one mirror kit 35 Cr, plus the launch fee for the flight. Both goods prices are assumed.

### Film data and mounting

The following references identify the engineering inputs used offline. The original sheets were not included with the repository and were not fetched or independently checked during this change. Numbers for the lunar installation are design assumptions.

* **PV.** United Solar Ovonic, UNI-SOLAR *PowerBond PVL-136 photovoltaic laminate* product data, mechanical dimensions, weight and STC rating. Use 5.486 × 0.394 m, 7.7 kg and 136 W at 1,000 W/m². Dividing by gross area gives 3.5624 kg/m² and 6.292% module efficiency. The proposed 0.8 × 3 m cut uses these gross values, plus 3 kg for reel, leads, hooks and paired edge booms, rounded up with packing to 12 kg. Adapting a terrestrial laminate to this format, repeated winding, vacuum, temperature and AM0 illumination is unverified.
* **Mirror.** DuPont *Kapton HN Polyimide Film* data sheet, nominal 100HN gauge rounded to 25 µm and density 1.42 g/cm³. Assume a 100 nm aluminium coating at 2.70 g/cm³ (CRC Handbook of Chemistry and Physics, elemental aluminium). The combined areal density is 25 × 10⁻⁶ × 1420 + 10⁻⁷ × 2700 = 0.03577 kg/m². Use the 0.88 front reflectivity of the conventional NASA reference solar sail optical model described in Heaton and Artusio-Glimpse, *An Update to the NASA Reference Solar Sail Thrust Model* (2015). This is a proxy for aluminised film. The 4 m² skin weighs 0.14308 kg. Allow 8 kg for the drive and support hardware, rounded up with packing to 9 kg. The player also sinters 12 kg of local frame at the unchanged 1.5 MJ/kg. A player can pack the drive kit before launch or order it later. Standard carries none.

The builder picks up a roll at the transfer bed without a print. It travels to the anchor, seats the cassette in 4 s and supplies the extension drive through its existing 0.3 kW circuit. Edge booms pull the end bar north at an assumed 0.25 m/s for 12 powered seconds. The sheet is connected at full extension. Its lower edge is 0.54 m north of the cell centre (1.34 m on the starter to clear the traverser), 0.20 m above the rail plane. It leaves the anchor rail accessible. The construction check excludes overlapping deployed sheets and obstructing volumes. General arm and wing collisions remain approximate.

For the fixed sheet, multiply 1361 W/m² by area, efficiency, visible disc fraction, positive Sun/deck-normal cosine, unshaded fraction and mean exp(−τ) over eight deposition receivers. The original tracking wing still uses `panel()`. The new kit adds zero output while packed or in transit. There is no cleaning during storage.

### Direct solar sintering

The builder installs a folding 2 × 2 m concentrator with its axis 1.94 m above the rail. The imported two-axis servo requests an assumed 20 W whenever the disc is up and the player permits operation. In deck coordinates bisect the unit directions to the Sun and to the open receiver at (−2.7, 0, 2.45) m. Assume slight facet curvature or individual canting to bring all nine subapertures to that receiver. Use the centre normal for projected area. A perfectly flat sheet could not form this focus.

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

The player sets high, normal or low priority and always, daylight, night or off on each powered circuit. Daylight means any visible part of the disc. Passive collectors and storage have no switchable load. The original defaults are normal priority, always on. Supply is generation plus the charge available this tick. Give each tier its full request before the next one. Within a partially supplied tier, use a common fraction. The HUD's grid fraction is total delivered power divided by total requested power. Dispatch affects process work, revenue, builders and rovers. Stopped drives brake and exclude rest time from the stall timer. The 1 kW base powers the cooling pump. The three stages of each assembly line have individual settings and are paired in cell order. A disabled stage holds the line. Partial power limits useful production to the slowest stage and pump. Surplus input to faster stages is dissipated. Battery depletion, sunrise and sunset split the same saved 30 Hz timeline. The version 12 world preserves circuit choices, reserved kits and delivery progress.

The outlook runs the thermal and electrical solver on a private copy through the next disappearance of the upper solar limb, crossing dawn first at night. Use 1,800 s weather samples, 30 s during partial visibility and exact work, battery and horizon boundaries. Assume parked vehicles, present geometry and dust, and finish already committed furnace, sieve, extraction, launch and assembly work with available feed. Ignore future installations, new loads and arrivals. Show total available generation, delivered consumption, unmet demand and capacity-limited final charge. Curtailment at a full battery explains why generation minus consumption can exceed the change in storage.

### First-cycle comparison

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

The usable capacity is max(0, Q)/1000 kW. Assume each kW drawn on this circuit becomes one kW of heat. Demand is 3.5 kW per active line, 4 kW per AI module and 6 kW per habitat. The allowed fraction is min(1, capacity/demand), or 1 at zero demand. The bus can limit delivery further. At the 12° morning start the nose blocks 3.248 of 4.250 projected m², saving 442 W. At noon and at 12° in the west it blocks none.

| Level deck, first cycle | Ground | Previous panel flux and fraction at 420 W/m² | Door capacity | One line | Three AI modules |
|---|---:|---:|---:|---:|---:|
| Local noon | 386.16 K | 307.41 W/m², 73.19% | 9.37 kW | 100% | 78.07% |
| Local midnight | 120.18 K | 603.70 W/m², 100% | 13.96 kW | 100% | 100% |

## Picture

The Sun moves with mission time. Shadows are hard because there is no air. Fill light is sunlight bounced off ground of albedo 0.12, and at night earthshine at its true ratio to sunlight (about 1 : 8400 at full Earth) plus the lander's lamps. One exposure value scales everything, as a camera would, so stars appear only when it is dark enough and grain rises at night.

Regolith is shaded with a Lunar-Lambert law (0.75 Lommel-Seeliger, 0.25 Lambert) and a shadow-hiding opposition surge, which is why low-Sun ground stays bright and the area around the camera's own shadow glows. Albedo and relief textures carry no baked light. Metals reflect a bright ground and a black sky. The renderer samples saved peak pressure bilinearly on the same 10 cm nodes as excavation and grading. At 10 kPa (laden pressure rounded up), the graphic darkens by 30% and the normal uses a central difference of 18 mm nominal sinkage (rounded from 17.4 mm). The pressure mark adds no second physical depression.

Tone mapping, bloom, lens falloff, the brightness of indicator lamps and the HUD are artistic choices.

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

## Traceability

`npm test` runs hand-calculated world checks and play tests including JSON round trips during travel, sliding, overturning, free fall, excavation and grading. `python tests/browser.py` plays the tutorial in a browser and checks height entry, warnings, grading orders and narrow viewports. Rebuild the two ground textures with `python terrain.py` (NumPy, SciPy, Pillow). The shipped game makes no network requests.

Related research on electrical connections in robotic lattice assembly is available from [NASA](https://ntrs.nasa.gov/citations/20250010156). It does not validate this game's hardware.

## 日本語

0.10 は「世界シミュレーション先行」で作り直しています。`src/physics.mjs` が地球からの飛行、太陽と地球の位置、地表温度、車輪とレゴリスの力学、基礎と継手の荷重、焼結・脱ガス・射出のエネルギーを SI 単位で計算し、`src/sim.mjs` のゲームルールはその結果を使います。`src/view.mjs` は状態を描くだけです。

- 新規開始とやり直しでは「最初の便の計画」を開き、初期資金 1,350 Cr で等級と積み荷を選びます。残額は月面へ持ち越します。打ち上げを選ぶと射点から月面の展開まで85秒間を再生します。離床から接地までは約72時間24分です。画面に経過時間、倍率、基準天体、高度、速度を表示します。対地速度には自転を織り込み、軌道上では基準天体に対する慣性速度を表示します。スキップと保存再開では着陸後の世界に直接入ります。
- 基本構成は船体と脚550 kg、タンクと推進系360 kg、扉と配管210 kg、通信・制御・冷却・日中の基本負荷を賄う1 kWのパネルなど160 kgの計1,280 kgで、一式180 Crです。核分裂電源があればこのパネルは収納します。船体は固定で貨物室7 m³、推進剤5,650 kgまで。小型の月遷移軌道投入能力は1,544.233 kgで、最小構成の打ち上げ時質量3,001.912 kgにも届きません。
- 標準の総額は1,294.54 Crで、小型の打ち上げ費を賄える55.46 Crが残ります。最小は269.29 Cr、太陽光重視は1,181.29 Crです。計画と飛行演出の間は収入が発生しません。上の「Planning the first flight」に単価・質量・収納容積、機体ごとの能力と計算方法をまとめています。
- 上昇は重力、推力、回転する空気に対する抗力を入れた平面運動です。満載の特大型の計算では、最大動圧は離床69.75秒後に33.77 kPaです。高度187.69 kmの円軌道から進行方向に再噴射し、月の作用圏で地球中心の楕円と月中心の双曲線をつなぎます。月周回投入と降下軌道への移行は尾部、減速降下と接地は腹部のエンジンが担います。
- 標準の接地質量は 4,191 kg です。鏡の反射膜と駆動部を1組追加すると、満載の 4,200 kg になります。この場合、月周回投入と降下には計5,613.8 kgの推進剤が別途必要です。打ち上げ時は姿勢制御などの36.2 kgも含め9,850 kgと仮定しました。収納時の外形は同一です。タンク内部の設計と強度は未検証です。上の LR–01 の節に各段の質量、比推力、速度増分と近似条件を記しています。
- 採掘・焼結・組立・越夜の見通しは出発を制限しません。回収車、ふるい、焼結炉、レール、初期セル、結合ロボット、予備品がそろうとチュートリアルを開始し、欠けていれば着陸時から自由建設と補給が使えます。回収車がなければ補給品は着陸した場所に残ります。後から届いた回収車でも回収できます。船の設備は1箱200 kg・0.25 m³以下に分けて運び、最後の箱を届けた回収車が電力を使って1組4秒で取り付けます。
- 降下演出の後は時計を一本に統一し、1×では現実の1秒で世界のすべてが1秒進みます。1 mのフレームの焼結は45 MJ ÷ 8 kWで1時間33分45秒、最初の回収車の組立は48 MJ ÷ 3.5 kWで約3時間48分34秒です。
- 「運営」から「補給便」を開き、等級と積み荷を選びます。打ち上げ費用と品代を発注時にまとめて引き落とします。飛行中は1便まで。全等級とも着陸まで3日23分49.233…秒で、着陸後は次の発注ができます。回収車は自走で降り、ほかの貨物は回収車が基地へ届けた分だけ在庫になります。空になった着陸機は現地に残ります。
- 補給便の上段は既定で太陽周回へ捨てます。「月面へ衝突」を選ぶときは地図か東西・南北の座標（各 ±5 km）で指定します。発注前に必要な速度増分、推進剤、最大到達距離、質量の 90 % が落ちる半径と現在の機器の位置を照合できます。小型は推進剤が不足します。基地に近い標的も指定でき、砂の付着や損傷、地形の変化が生じます。
- 分光カメラ（20 kg・50 W）は先に基地に設置します。同じ便では衝突に間に合いません。見通し・日照・電力・距離の条件がそろえば、「運営」の「探査地図」に地下成分の推定と誤差が残ります。近くの採掘点を選ぶと回収車が向かいます。He-3 は水相当量と Fe・Ti からの間接推定です。実際の脱ガス量は掘った地点と深さの組成で決まります。
- 早送りは最大10,000×です。運動中は30 Hzを保ち、処理が追いつかないときは実効倍率を表示します。静止中は最大60秒の区間ごとに熱収支と電力を中点で評価し、蓄電切れや工程終了などの境界で区切ります。区間の開始値を保存するので、途中で倍率を変えたり再開したりしても同じ時刻の結果は一致します。保存版は12です。初便の計画と設置状況、分割貨物も記録し、旧版は読み込みません。
- 着陸直後から右上の稲妻ボタンで電力計画を開けます。標準は薄膜3組、鏡0組です。薄膜は初期セルにも結合機で展開できます。別のセルには集光鏡（地球から運ぶ1組と焼結材12 kg）と蓄熱ブロック（焼結材120 kg）を設置できます。薄膜と鏡は使い切った後、自由建設で地球に発注できます。
- 電力の優先順位は高・標準・低、時間割は終日・昼のみ・夜のみ・停止です。既定は全回路が標準・終日です。日没予測は車両を待機させて今の設備と投入済みの工程を計算します。配置や作業を勝手に変えません。
- 太陽は静かの基地の緯度経度で29.53日周期。朝の高度12°から始まり約13.70日後に日没です。夜は約14.92日続き、太陽光パネルは発電しません。
- 地表は正午約386 K、夜明け前約100 K。左右の貨物扉の内側31.90 m²を放熱に使います。水平な基地の放熱能力は正午約9.37 kW、真夜中約13.96 kWです。組立1組なら正午も全出力、計12 kWの計算機なら正午は約78 %までです。電力不足による制限は別に掛かります。朝の高度12°では機首が直射の投影面積の約76 %を遮ります。
- 噴射、車輪の滑り、掘削、整地、荷下ろしによる付着量を機体や部品ごとに保存します。付着量は自然に減りません。遮蔽は周囲光と地球照、下半球の可視率は地面の照り返しに使い、太陽の影はその時刻に描きます。正投影画像の作成・検査・取り込みは [tools/texgen の手順](tools/texgen/README.md) にまとめています。
- 回収車は Bekker の沈下、スリップによる駆動力、転がり抵抗、勾配で運動します。積載時は約17 mm 沈み、約15°で登れなくなります。
- 継手の曲げモーメント定格 3.6 kN·m、ふるい分けの歩留まり50 %、各種効率、価格は仮定です。上の表に出典と限界を記しています。
- 焼結した足板の底はフレーム上面から指定高さだけ下にあります。地面に届かない足は支えません。建設パネルの隙間は沈下後の底面標高から直下の地表高を引いた値で、負の値は沈み込みです。高さは 0.30〜1.50 m を 1 cm 刻みで指定します。
- 地面への干渉、定格超過、転倒のおそれは警告です。台車は通れない段差で停止し、固定されていない機材は傾斜の正接が 0.30 を超えると滑ります。継手が壊れて切り離された部材は月の重力で落ち、結合機のアームが届けば回収できます。転倒は支持辺まわりの回転で、着地しても基地は停止したままです。
- 回収車は南側でスコップを北に押し、切った土と同じ体積を前方の低い所へ移します。採掘と整地は同じ 10 cm 格子を変更し、車輪の最大接地圧も保存します。再載荷剛性は下記の Senatore の式を参考にした近似です。
- 地下成分は場所と深さで変わり、同じ組成を探査と採掘に使います。He-3 の抽出率は85 %で、濃度10 ppb ならレゴリス1トンあたり 8.5 mg。容器1本 2 mg を電力 162.5 kWh として計上します。D-³He 核融合発電は実用化されていません。

高得点は設計の妥当性を示す証拠ではありません。実機の測定結果は独立した検証用フォルダーで扱います。

## Motion that is shown the way it happens

- The nine-second landing film keeps the vehicle horizontal. Four downward-facing engines brake the descent. The axial vacuum bell stays cold. The struts swing away from the hull and the shoes deploy before touchdown at 3.85 s. Both the drawing and the solver put the forward shoes at x = −1.93 m to clear the hopper and bay. The simulation takes over after deployment.
- Both halves of the ogive and cargo shell open on dorsal hinges and travel aft on a lifting rail. Folding supports separate the hinge axes and the doors rotate farther to expose the lined faces to space. The rover rides inside its bay on a lateral slide. The hopper moves out from under the furnace. Once clear, the bay lowers, the bridge and starter frame settle onto their guides and the two loaded carriages roll to their cradles. The furnace has two sliding side beams and an open top.
- A fixed-size part is revealed at the sintering plane. The next print waits on the bed while the other carriage returns. The flanged wheels follow the deck, traverser and frame rails, turning at the crossings. The shoulder and wrist bearings move two rigid 1.2 m links. The spreader grips both frame rails or seats on a module. Pickup takes 4 s, placement 4 s and release 1.5 s.
- The first rover and newly built rovers leave through the same opening. Individual shutter slats turn onto a guide under the roof. Six grouser wheels rotate with rim travel. The chassis follows a plane fitted to the six contact patches. The rocker and bogie pivots have fixed relative angles. The wheel force model still samples one slope and omits the grousers.
- The scoop uses two rigid 0.4 m links. At the dock a powered roller throws material from the bin to the grate along lunar gravity arcs. This is a visual illustration of transfer. The game credits the deposit immediately.
- Supply vehicles unfold their legs and ramp during the final approach. They stay on site. A hoist transfers one load to a waiting collector. The game abstracts internal packing, assembly inside the bay and removal of installed parts. It does not solve collisions between arbitrary structures and the arms.

## Contact, load paths and failure

### What the operator decides

The existing furnace prints a rigid frame of height h from 0.30 to 1.50 m in 0.01 m steps. These are the specified range, furnace ceiling and input resolution. The unchanged mass is m = 14 + 16h kg. Energy is 1.5m MJ and time at full power is energy divided by 8 kW on the mission clock. The builder aligns top rails when joining sideways. A different height changes the bottom. **Suggest** can select a face or tutorial machine and preserves h.

The panel reports ground elevation and signed bottom clearance at four predicted contacts, with the carriage home. Negative clearance means compression. The peak moment forecast samples the loaded approach at the last parking cell, the installed part with the carriage still there and the unloaded structure. Motion between samples, new earthwork and subsequent failure can change the result. The tilt forecast is the intact pose before any break or overturn. There is no static final angle if the base tips.

Ground interference (`soil`), excess moment (`load`), loss of support (`tip`), sliding and rail limits are warnings. The player can still order the part. A missing anchor, hull interference, occupancy, headroom, work envelope, furnace dimensions, an absent route or builder, stock, precision cores and the tutorial lock still gate construction. The two-builder reservation and the rule against detaching a bridge remain. An overturned factory cannot accept work.

### Settlement

The fixed sole centres are at (±0.445, ±0.445, −h) m relative to each frame top. The 24 mm thick plates and 3 mm bevel are drawing assumptions within the frame mass. The 85 mm nominal bearing radius is unchanged. Pad centres are at X = −1.93 and −6.88 m, Y = ±1.69 m, with their unloaded bottoms at deck datum Z = 0. Both positions and radii follow the deployed hardware. The four soles, including those of the starter frame, have no independent actuators. Adjacent circular soles can overlap slightly in plan. The model samples at their centres and ignores pad-to-pad interference and overlapping soil stress fields.

For a bottom point at world (X,Y,Z), compression is δ = max(0, ground(X,Y) − Z). Upward reaction is kδ, where k is Bekker footing stiffness times the wheel reloading factor below. With deck normal n, a = nₓ/n_z and b = nᵧ/n_z, a point of local height H has Z = H/n_z − sink − aX − bY. Solve for sink, a and b by matching the weight and its two first moments. The solver rechecks unloaded as well as loaded points. When two diagonally opposed contacts temporarily remain, a small diagonal term (10⁻⁴ of summed stiffness in metre coordinates) conditions the numerical search direction only. The physical reaction always uses the actual compression. The numerical limits are 40 spring iterations and 15 updates to the horizontal positions of feet and centres of mass. No independent leveling or angular smoothing follows the solve.

The remaining hull and stowed cargo are concentrated at (−4.14, 0, 1.61) m using the existing longitudinal centre and hull axis. Start with the chosen touchdown mass and subtract all initial rovers on their own wheels, the separately supported starter frame if present, active or lost carriages and removed kits. Count newly arrived kits and unpacked crates in the hold. Frame mass is at mid-height. A seated module is represented 0.37 m above its base, half the nominal headroom. The extended roll uses its sheet centre at a height of 0.20 m. The active 60 kg carriage and its payload follow the current rail segment. For moments we concentrate them over the carriage at shoulder height and 0.62 m above the rail respectively. This omits the arm's lateral reach and the moving masses inside the lander. The printed and imported portions of a module travel as its installed mass. The existing inventory charges the print mass and specified cores.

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

## Supply upper-stage targeting

The default sends the stage into heliocentric disposal. That departure is assumed and its orbit is outside the simulation. For a lunar impact, use the supply flight's incoming hyperbola and assume the separated stage stays on the same approach until a single targeting burn 3,000 s before nominal lunar insertion. This assumed timing allows late navigation updates. Ignore the local separation impulse, finite burn duration, pointing error, terrain height and external perturbations. The lander continues on its original path.

Use the two-body constants, Kepler propagation and ideal rocket equation from *Trajectory and rendering limits* and *Vehicle and propellant* above (Curtis and Sutton & Biblarz). At the burn, let the radius and radial and eastward velocities be r, u and v. Keep u fixed. For a target x metres east and y north, take φ = φ₀ + y/R and λ = λ₀ + x/(R cos φ₀) on the lunar sphere of radius R. Allow for synchronous rotation at Ω = √[(μₑ + μₘ)/D³]. Let d be the target's inertial longitude at arrival minus the burn point's inertial longitude. The transfer angle has cosine c = cos φ cos d and sine s = hypot(cos φ sin d, sin φ). From the inverse-radius orbit equation choose the positive angular momentum per unit mass h satisfying

`(1/R − c/r) h² + u s h − μₘ (1 − c) = 0`.

The transverse burn changes the east and north components from (v, 0) to h/(r s) × (cos φ sin d, sin φ). Its magnitude is Δv. Set v∞² = u² + (h/r)² − 2μₘ/r, a = μₘ/v∞² and e² = 1 + h²/(μₘ a). Add the difference of the incoming hyperbolic times at r and R to the burn time. Iterate this arrival estimate eight times from nominal insertion to account for target rotation. Impact velocities east, north and down are (h sin d/(R s) − ΩR cos φ, h sin φ cos d/(R s), √[v∞² + 2μₘ/R − (h/R)²]). The incidence angle is measured from the local horizontal.

Assume each class retains its nominal full-load upper reserve even for a lighter order. With k and T from *Classes and payload limits*, exhaust speed V = 450 g₀ and the reference reserve Δv of 488.121 m/s **before** lander separation, this leaves (7,000k + T) × [exp(488.121/V) − 1] kg. Assume cryogenic boil-off and venting of excess mixture together remove 0.35% of the reference 87,000 kg per day times k^(2/3) for tank area. This is an uncalibrated loss rate. Over 248,189.84 s from TLI cutoff to the burn it consumes a larger share of a small stage's reserve. Require (7,000k + available) × [1 − exp(−Δv/V)] kg. Only a feasible burn yields an impact mass, including residual propellant.

At local (0, 0), all three classes target Δv = 357.451 m/s, elapsed time 254,033.662 s, surface speed 2,497.365 m/s and incidence 52.009°. This reference calculation is for comparison and would put the base at the impact point.

| Class | After TLI kg | Vented kg | Available kg | Required kg | Impact mass kg |
|---|---:|---:|---:|---:|---:|
| Small | 308.966 | 254.317 | 54.649 | 89.638 | Insufficient |
| Medium | 662.070 | 422.705 | 239.365 | 201.595 | 2,389.394 |
| Large | 1,412.417 | 700.503 | 711.914 | 445.729 | 5,282.983 |

## Impact, ejecta and observation

The ±5,000 m limit on each axis bounds the local tangent-map approximation. Targeting, measurement and damage are separate. The clock ends the coast at the first 30 Hz tick on or after the solved contact time. The impact alert can return playback to 1×. A pending shot lives on the order. Contact transfers it to the permanent survey map, even if no spectrum is obtained. Save format 12 retains the seed, unreleased shot, impact history, damage and dust. A missing history in an earlier v12 save means no impacts. No draw calls or wall-clock animation state are needed to resume.

### Scaling and the LCROSS check

The reference is K. R. Housen & K. A. Holsapple (2011), [Ejecta from impact craters](https://doi.org/10.1016/j.icarus.2010.09.017), *Icarus* 211, 856–875, gravity scaling and dry sand fits. Use μ = 0.41, ν = 0.4, H₁ = 0.59, C₁ = 0.55, k = 0.30, n₁ = 1.2, n₂ = 1.3 and p = 0.3. Apply these as a granular analog with the simulation's g = 1.624 m/s² and target density ρ = 1,500 kg/m³. A 10 m length gives ρgL ≈ 24 kPa compared with the nominal soil cohesion of 170 Pa. This motivates a gravity-regime approximation. Dynamic strength, porosity, oblique asymmetry and layering of strength are unresolved.

Assume an equivalent homogeneous sphere for a collapsed stage of mass m and effective bulk density δ = 150 kg/m³. This uncertain density represents void space and is especially consequential for the fastest tail. Assume the normal component U = speed × sin(angle above horizontal) controls coupling. Use the following SI relations in `src/impact.mjs`.

* Projectile radius a = (3m / 4πδ)^(1/3). Transient radius R = H₁ (m/ρ)^(1/3) (ρ/δ)^[(2+μ−6ν)/(3(2+μ))] (ga/U²)^[−μ/(2+μ)].
* Take b = n₁a and the outer ejection cutoff L = n₂R. Identifying L with the final rim radius is an added geometric assumption. For b ≤ x ≤ L, material launched interior to x has mass M(x) = kρ(x³−b³). Total mobilized mass M = M(L).
* Sample x = [b³ + f(L³−b³)]^(1/3) for a cumulative fast fraction f. Speed v = C₁U [(x/a)(ρ/δ)^ν]^(−1/μ) (1−x/L)^p. Assume simultaneous axisymmetric launch at 45° in vacuum. Range from centre is x + v²/g, with flight time √2 v/g. The map marks the fast 10% boundary and the maximum at b. The long tail is sensitive to the assumed inner cutoff. For the larger stage b/L increases slightly, reducing the extreme speed while most of the mass travels farther.

For comparison see P. H. Schultz et al. (2010), *The LCROSS Cratering Experiment*, *Science* 330, 468–472, and A. Colaprete et al. (2010), *Detection of Water in the LCROSS Ejecta Plume*, *Science* 330, 463–468. The task supplies the approximate 2009 LCROSS benchmark, 2,300 kg, 2,500 m/s and 20–30 m diameter. A vertical test gives **21.75 m**. It checks scale only. The polar target, Centaur structure and observing geometry differ. These are offline bibliographic references. The fits and historical numbers were not checked against online copies during this change.

Example target (16, −4) m. The common solution is Δv 357.445 m/s and contact at 254,033.667 s after ordering on the simulation clock. The supply pod lands about 1 h 50 min later.

| Class | Required / available kg | Impact kg | Speed m/s | Angle | Rim diameter m | Mobilized t | 90% radius m | Maximum m |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Small | 89.64 / 54.65 | Insufficient | — | — | — | — | — | — |
| Medium | 201.59 / 239.37 | 2,389.40 | 2,497.37 | 52.01° | 20.26 | 464.97 | 27.95 | 2,936.34 |
| Large | 445.72 / 711.91 | 5,282.99 | 2,497.37 | 52.01° | 25.24 | 897.42 | 34.43 | 2,918.49 |

### Soil balance and exposure

In the square |x|, |y| ≤ 30 m, contact changes the same 10 cm nodes seen by feet, routes, grading and mining. A compact sequence of impact profiles reconstructs the raster on reload. Approximate a transient cut of volume M/ρ by a paraboloid with nominal depth 2M/(πρL²). Where q is radial distance divided by L, relax 92% of the pre-existing natural and impact relief towards its weighted average, tapered with a smoothstep from q = 0.95 to 1.4. Sparse wheel-work edits remain additive. Deposit material with level range below L on a cosine rim of half-width 0.25L. Normalize both profiles by their sampled sums. This conserves volume through the smoothing and removes only the mass crossing the rim. Reset wheel pressure inside 1.4L. Depth for the observation is the actual change at the centre. Outside the square use nominal depth and retain only a map record for the ground. These shape, resolution and mixing choices are assumptions. The final bowl is applied at contact without simulating transient collapse.

For the medium example, about 133.1 t cross the rim. Dividing by the annular area out to maximum range gives **4.9 g/m²** on average, about 3.3 μm at bulk density. The local concentration is much higher near the rim. Most of the mass falls back into disturbed ground. The diffuse material has no separate stockpile, cargo, new patch or collection event. Ordinary excavation still needs reachable ground, traction, time and power. A survey can cost access to a site.

At each tick invert the monotonic flight time by bisection (38 iterations). Integrate the mass in the resulting annulus over its overlap with a 1 m wide strip at each receiver and divide by the strip area 2πd × 1 m. Use the mean of the endpoint values of v²/2 for specific energy. Inside the rim approximate fallback as uniformly mixed over πL². Sample the live horizontal footprints of the hull, garage, hopper, frames, machines, individual PV panels and collectors. Ignore height differences, intervening terrain, shielding, secondary impacts and fragment sizes for this deposition estimate. The preview checks current positions. The returning rings encounter the actual positions during flight.

Assume an optical depth increment 0.01 per kg/m² into the existing attached dust history. For local energy density J, surviving capacity is multiplied by exp(−J/J₀), with J₀ = 5,000 J/m² for the hull bus, 2,000 for a collector drive and 1,000 for a PV assembly. Affected panels also lose light to optical attenuation. These effective coefficients and the mixed near field are uncalibrated. The map shows the highest cumulative damage encountered per class during this event. There is no blast wave, safety certification or repair model. Rendered grains sample the same distribution with extra resolution in the fast tail. Flash brightness scales with kinetic energy relative to the LCROSS example and decays with an assumed 55 ms time constant.

### Spectral camera

The optional imported camera retains the existing 20 kg, 0.06 m³, 30 Cr, single mount and continuous 50 W circuit. Treat it as a steerable imaging spectrometer with assumed 4 km horizontal reach. Its entrance pupil is at (−1, −2.1, 2.155) m in garage deck coordinates from the deployed geometry. At 0.2 s after contact require full power, an upright operating base and at least half the solar disc visible. Use the plume axis at the height reached by the fast 1% boundary, z = z₀ + vt/√2 − gt²/2. Trace both camera and sunlight rays against the deck boxes, frames and plates. Check terrain on the camera ray every 0.1 m for the first 60 m then every metre, with curvature correction l(d−l)/(2Rₘ). Check terrain towards the Sun every 0.25 m out to 150 m. The quote assumes the current installation and battery with the future Sun. Installing this flight's camera would be too late.

Assume an idealized spectral inversion can separate material above and below the composition interface within the sampled column. It uses pre-impact depth relative to the original surface. For distance d and Sun elevation e, set F = (1 + d/4000) / √(visible fraction × sin e), times 1.4 in the buried layer. Add independent bounded uniform errors of ±F times 4 ppm water equivalent, 0.5 mass percentage points Fe and 0.3 points Ti, clipping below zero. A local 32-bit generator with multiplier 1,664,525 and increment 1,013,904,223 uses world seed, contact tick and centimetre coordinates for repeatability. All sensor performance and inversion choices are gameplay assumptions.

Infer He-3 indirectly from these noisy measurements using the basalt and exposure correlations below. Invert Fe and Ti jointly for B = (Fe + Ti − offset)/3 with offset 19 or 20.5. Use E = (water × multiplier − 50)/20 with multiplier 1 or 2. Apply the layer's He-3 formula with an additional uniform ±0.4F ppb calibration term. Propagate absolute error bounds through the linear calculation. This does not establish the feasibility of remote isotope assays. The archive shows estimates and bounds only. It lists existing dig sites by distance and can send the manual collector to a selected site. Distant columns need not represent local ore.

## Mare composition and extraction

The previous uniform 10 ppb He-3 yield gave a survey no way to distinguish sites or depths. We use two layers so a surface estimate and a deeper estimate can be compared. The physical motivation is the variability of mare basalt and the retention of solar wind gases by exposed grains. See Heiken, Vaniman & French (eds.), *Lunar Sourcebook* (1991), chapters 7–8, and Johnson, Swindle & Lucey (1999), *Estimated solar wind-implanted helium-3 distribution on the Moon*. Pieters et al. (2009), *Science* 326, 568–572, describe spectral signatures of OH/H₂O on the Moon. Here water denotes water-equivalent hydration, with no assumption of recoverable ice at Tranquility Base. These are qualitative offline references. All grades, metre-scale correlations and depth contrasts below are game assumptions. No local core measurements were used.

The world stores an unsigned 32-bit seed (default 554). For east and north coordinates x and y in metres use φ = seed × (√5 − 1)π, B = sin(x/6 − y/8 + φ) and E = cos(x/8 + y/6 − 2φ). These smooth fields represent variations in basalt and exposure. Adjacent points share similar grades. The upper layer extends one nominal scoop depth, 0.15 m below the original local surface. We assume less implanted gas and a greater fraction of Fe- and Ti-bearing basalt beneath it.

| Constituent | Surface | At and below 0.15 m |
|---|---|---|
| He-3, ppb by mass | 10 + 2B + E | 65 % of surface value |
| OH/H₂O equivalent, ppm by mass | 50 + 20E | 50 % of surface value |
| Elemental Fe, mass % | 14 + 1.5B | 15 + 1.5B |
| Elemental Ti, mass % | 5 + 1.5B | 5.5 + 1.5B |

The scoop samples the centre of its patch before and after each cut, weighting any crossing of the interface by thickness at constant density. The signed height change includes earlier cuts and impacts. Fill above the original surface uses the local top grade. The model omits lateral transport of individual minerals in grading. The entire rover bin and the unsieved material admitted to the extractor each use mass-weighted He-3 concentration. Only loads delivered after installation enter the extractor. Degassing m kg of material of grade c ppb yields 0.00085 mc mg, which also determines when a canister can begin charging. Older saves use 10 ppb for unlabelled loads. The three other constituents have no processing chain. A survey reads this field without changing it or adding material to inventory.
