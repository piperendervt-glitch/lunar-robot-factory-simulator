# Code guide

[日本語](code-guide.ja.md)

A map of the source for people, and AI assistants, who want to read or change it. How to play is in the [player guide](manual.md). Where every number comes from is in [MODEL.md](../MODEL.md). The whole layout, the ways in, the start files and the tools are in [the description of this repository](handover/repository.md), and the standing rules and the work that is left are in [the hand-over](handover/README.md); both are in Japanese.

## Start here

Read these six places in order. They show how everything else is connected.

1. `src/physics.mjs`: the Moon itself. Pure functions for sunlight, heat, soil, wheels, footings and rockets.
2. `init()` in `src/sim.mjs`: the world object `w`. Everything a save holds is in it.
3. `advanceTicks()`, `interval()` and `integrate()` in `src/sim.mjs`: how time passes.
4. `rates()` in `src/power.mjs`: who makes power, who asks for it, who gets it.
5. `executeCommand()` in `src/sim.mjs`: every order the player can give.
6. `loop()` and `play()` in `src/game.mjs`: how the page asks for time and draws the result.

## How a frame runs

```mermaid
flowchart LR
  input["Mouse, keys, buttons<br>game.mjs"] -->|"command()"| world
  loop["loop() and play()<br>game.mjs"] -->|"ticks due"| worker["sim-worker.mjs<br>sim-batch.mjs"]
  worker -->|"advanceTicks()"| world["World w<br>sim.mjs"]
  world -->|"asks for sunlight, forces"| physics["physics.mjs<br>terrain.mjs"]
  world -->|"new world"| view["view.mjs and *-ui.mjs"]
  world -->|"reports that reached Earth"| earth["earth.mjs"]
  earth --> view
```

- **The simulation never looks at the screen.** `sim.mjs` and what it imports do not use the camera, the frame rate or the DOM. That is why it can run in a worker, in Node and in tests.
- **The renderer decides nothing.** `view.mjs` reads the world and draws it.
- **The player sees reports.** Under some settings the player only knows what has reached Earth. In `game.mjs`, `world` is the true state and `w` is what may be shown. Read `w` for display and change things only through `command()`.

## How time passes

The clock counts ticks of 1/30 s. `advanceTicks()` picks one of two ways to use them.

- **Something moves**: one tick at a time. Wheels, the carriage, falling parts and tipping are solved here.
- **Nothing moves**: one long interval, up to 60 s. Every system calls `until(seconds)` with the time to its own next change, such as a battery running empty or a batch finishing. The shortest one ends the interval.

Most systems therefore come as a pair. For example `lineInterval()` notes the starting amounts and calls `until()`, and `lineStep()` works out the amounts after `dt` seconds.

Two rules keep the result the same at 1× and at 10,000×:

- Compute from the start of the interval, `amount = start + rate * dt`. Never add up small steps frame by frame.
- After changing anything that alters power, heat or work, set `w.span = null` so that the interval is solved again.

`tests/clock.mjs` checks this by dividing the same run in different ways and comparing whole worlds.

## The physics models

Units are SI unless a name says otherwise. Power is in kW and stored energy in kWh. World axes are X east, Y north, Z up.

### Sunlight and terrain

`sky()` in `physics.mjs` gives the direction of the Sun and Earth. `horizon()` casts rays over the terrain, and `discFraction()` tells how much of the Sun's disc is above the ridge. `solar.mjs` adds the shadows of the base itself. The ground is measured LOLA data (`lola.mjs`) plus every dig, track and crater, kept as changed heights on a 10 cm grid (`terrain.mjs`). Always ask `ground(x, y, w)` for a height.

### Heat

| What | Model | Where |
|---|---|---|
| Ground at the base | One slab: absorbed sunlight + 2 W/m² from below − radiation `εσT⁴`, divided by 1.9 × 10⁵ J/m²K | `heat()` in `physics.mjs` |
| Ground elsewhere | Temperature at which the same terms balance, with local slope and shadow | `groundTemperature()` |
| Cooling | Both cargo door liners at 330 K, radiating to sky and ground. The assembly line, the computer rack and oxygen extraction slow down when their heat exceeds it | `radiator()`, `rejection()` in `power.mjs` |
| Frames | Heaters replace the leak through insulation, about 63 W per frame at night | `heater()`, `thermal()` in `power.mjs` |
| Rovers | One insulated mass. The pack is damaged below 233 K and the electronics below 193 K | `thermalRate()` in `rover.mjs` |

### Power

`rates()` lists each circuit with the kW it wants. `allocate()` serves priority 2 first, then 1, then 0. The battery is used before anything is cut. Within the priority that runs short, every circuit gets the same share. `w.grid` is available power divided by requested power, at most 1. A machine that gets half its power works at half speed: work is always counted in joules.

### Soil, wheels and digging

- `wheel()`: a wheel sinks until the soil carries it (Bekker) and pulls by slipping (Janosi-Hanamoto). `drive()` in `sim.mjs` turns that force into motion, minus rolling resistance and the slope.
- `blade()`: the force needed to cut soil. A rover can only cut as deep as its wheels can push.
- `collector.mjs` finds where the blade meets the ground. `sweepBlade()` in `terrain.mjs` removes that volume, and exactly that mass goes into the tray. What does not fit spills.
- In Standard and Realistic, a parked arm moves 5 kg per stroke, about 0.05 kg/s. Intro digs far faster (`realism.mjs`).

### From soil to parts

| Step | Energy | Where |
|---|---|---|
| Sieve | 30 kJ/kg in Intro, 36 otherwise. Half the mass becomes feed | `sieveWork()`, `plant()` |
| Sinter | 1.5 MJ/kg at up to 8 kW | `plant()` in `sim.mjs` |
| Oxygen from rejects | 6 MJ/kg | `industry.mjs` |
| Metal, glass, cells, machines | A list of steps per product | `metallurgy.mjs`, `glassworks.mjs`, `steel.mjs`, `machines.mjs` |

### Structures

`balance()` in `sim.mjs` puts every mass on the frame and every foot on a soil spring, then finds the tilt at which they agree (`settle()` in `physics.mjs`). If the centre of mass leaves the supported area, `startTip()` begins a fall. In Standard and Realistic, `structure.mjs` checks bending, shear and each joint. If one is overloaded, `fracture()` breaks it and the rest is solved again. Nothing props a base up for the player.

### Flights

`mission()` in `physics.mjs` flies the first launch from burn to burn. Supply flights use the same transfer. `impact.mjs` covers craters and thrown soil, `deposition.mjs` dust, `driver-physics.mjs` the mass driver, and `ryugu-orbit.mjs` the trip to the asteroid.

## Folders

| Path | Contents |
|---|---|
| `src/` | The game. One flat folder, explained below |
| `src/starts/` | Packed worlds for the later starting points on the title screen |
| `src/audio/`, `src/tex/`, `src/art/` | Sound (not MIT, see its licence), surface pictures, drawings |
| `src/*-data.mjs` | Packed survey data. Generated, never edited by hand |
| `tests/` | `.mjs` runs in Node. `.py` drives a browser |
| `tools/` | Scripts that made the data, textures, sound and videos. Not needed to build |
| `research/`, `validation/` | Side studies. The game does not import them, apart from the survey file used by one test |
| `docs/` | Guides, and development records by request number |
| `play/` | The built game, one HTML file |

## Files in `src`

The name usually tells the role:

| Ending | Role |
|---|---|
| `-physics.mjs` | Formulas for one subject |
| no ending, such as `reactor.mjs` | Rules and state of that subject |
| `-ui.mjs`, `-panel.mjs`, `-desk.mjs` | The window for it |
| `-view.mjs`, `-hardware.mjs` | How it is drawn, and its 3D shape |

| Area | Main files |
|---|---|
| Core | `physics` `terrain` `lola` `sim` `power` `solar` `realism` `timing` |
| Running and saving | `sim-worker` `sim-batch` `sim-bridge` `playback` `save` `earth` |
| Challenges | `challenge` `challenge-list` `challenge-setup` `challenge-ui` `challenge-store` |
| [Debug saves and system tests](checks96.md) | `checks` `checks-list` `checks-ui` |
| Earth test yard | `earth-env` `earth-yard` `earth-rover` `earth-log` `earth-lab` `earth-view` `earth-ground` `earth-sky` `earth-scenery` `earth-parts` |
| Rover far away | `rover-link` `rover-onboard` `rover-remote` `rover-standin` `rover-record` `rover-fit` `rover-desk`, and the programs in `rover/` |
| Rovers and digging | `rover` `collector` `traverse` `field-orders` `teaching` `reliability` `maintenance` |
| Building | `masonry` `structure` `building-space` `builder-berths` `carriage` `yards` `yard-build` |
| Making things | `metallurgy` `steel` `glassworks` `machines` `factories` `production-plan` `industry` |
| Energy | `energy` `reactor` `winter-plant` `line-grid` `switchboard` |
| Transport | `supply` `services` `spaceport` `logistics` and `line-*`, `driver` and `driver-*` |
| People | `crew` `habitat` `town` `safety` `eva` `residency`. `architecture` means buildings on the Moon, not code |
| [VR walking](walk86.md) | `vr-gait` `vr-room` `vr-arms` (poses to steps), `vr-walk` (WebXR and commands), `eva-pace` (targets, speed and return trail), `vr-walk-view` (visual cues), `vr-options` `vr-options.css` (settings) |
| [Spacesuit motion](walk86.md#体の動き) | `vr-buttons` (grip and action gates), `suit-motion` (display poses), `suit-gait` (foot placement), `suit-rig` (joints and skinning), `resident-view` `helmet` (outside and inside views), `track-surface` (live prints) |
| [Trial of the base 13 years on](visit87.md) | `trial` (events and clock), `trial-desk` (screen and controls), `trial-walk` `trial-ground` `trial-movers` (footing and walls), `trial-path` (guided route), `trial-doors`, `trial-script` `trial-sound` (voice and sound), `trial-date` `future-date` (day to see), `room-view` `room-pictures` `room-dome` (interiors). `trial-arrival` (the visit by shuttle: events, doors, footing), `arrival-path` `arrival-spec` `arrival-site` `shuttle` (way down, sizes, outside), `room-live` (rooms whose windows show the base). `tools/rooms` makes the shapes and the light in `src/rooms` |
| [Picture and speed of the trial](handover/photoreal.md) (photoreal in the headset, in Japanese) | `visit-picture` (picture size and smoothing by place), `visit-warm` `visit-geometry` `prepare-view` (programs and shapes made ready before entry), `visit-sun` (depth ranges of the shadow maps of both eyes), `future-sun-survey` `future-sun-bake` `future-sun-stock` `future-ground-sun` `future-sun-volume` (long shadows of things that never move, baked into a plan and sections), `future-apron-light` `future-terminal-light` `future-wall-light` (light returned from sunlit ground and walls into shade), `future-lock-fixed` `future-lock-light` (light on the fixed parts of the airlock), `future-seat` `future-skin` (fine shapes of the ridden car and its crew), `helmet-opening` `visor-suit` `trial-neck` `trial-suit` (opening of the own helmet, visor display, upper body, hands and body), `future-scatter` `future-traffic` `future-grain-launch` (soil thrown by wheels). The outside of the shuttle is `shuttle` and `shuttle-*` ([record](shuttle99.md)). Filming a recorded visit is `play-lines` with `tools/film.py` and `tools/film-*.mjs` ([record](record88.md)) |
| Ryugu | `ryugu` (the expedition), `ryugu-world` (its surface), other `ryugu-*` |
| Signals and control from Earth | `radio` `teleop` `predict` `remote-*` |
| Help for the player | `easy` and `easy-*` (Leave it to us), `advice` `control-room` `control-voice` |
| Page and windows | `game` `console-ui` `production-ui` `dispatch-ui` `windows` `icons` |
| Picture | `view` `hardware` `mesh` `surface` `shadows` `photo-*` `ray-*` `planets` `stars` `helmet*` `breath` `suit-*` |
| Separate experiment | `luna` `luna-*`: a wave laboratory with no effect on the world |

`npm run build` runs `build.mjs`, which puts the code, the two workers, pictures, sound and data into the single HTML file. `sim-worker.mjs` and `ray-worker.mjs` are bundled first and embedded as text.

## Names you will meet

The code uses short names. The same letter can mean different things in different files.

| Name | Meaning |
|---|---|
| `w` | The world. In `game.mjs`, the version the player may see |
| `r` | A rover. In `interval()`, the result of `rates()` |
| `s` | The interval being integrated (`w.span`) |
| `c`, `c.k` | A part of the frame and its kind |
| `j` | A builder's job. `j.p` is its sintering progress, `j.phase` what the arm is doing |
| `u` | View state: camera, selection, mode |
| `P` | Everything exported by `physics.mjs` |
| `D(en, ja)` | Picks the text for the current language |
| `w.grid`, `powerShare` | Share of requested power that arrives, 0 to 1. Saves keep the name `grid`, local variables use `powerShare` |
| `ROVER`, `spec` | `ROVER` is the standard rover. `spec` is the size and tools of the rover in hand, from `vehicle(r)` |
| `r.v`, `r.w`, `r.a` | Speed, rim speed of the wheels, heading |
| `solar`, `pv` | Panels from Earth, panels made on the Moon |
| `driver` | Usually the mass driver |
| `site`, `raw`, `feed` | Patch to dig, soil in the hopper, sieved soil ready for the furnace |

Numbers in names such as `controls42` or `tests/yard61.mjs` are request numbers, the order in which the work was asked for (依頼42).

## Build and test

Use Node.js 24. On Node.js 22 the game builds and runs, but some recorded results differ in the last digits.

```sh
npm ci
npm run build              # writes play/LunarRobotFactorySimulator.html
node tests/physics.mjs     # formulas against values worked out by hand
node tests/clock.mjs       # same result however time is divided
npm test                   # everything, well over 15 minutes
```

The two single tests take about ten seconds each. Run the ones near your change:

| You changed | Run |
|---|---|
| A formula | `physics.mjs` and the `-physics.mjs` test of that subject |
| Time steps, power, stores | `clock.mjs` `worker.mjs` |
| Saves, or a new field in `w` | `clock.mjs` `worker.mjs` `radio.mjs` |
| Rovers and soil | `terrain19.mjs` `dig35.mjs` `controls42.mjs` |
| Windows and text | `production-ui.mjs` `live57.mjs` `easy60.mjs` |

Browser tests need Python Playwright. `node build.mjs --qa` writes `play/qa.html`, a build with test hooks, and most of the `.py` files use it. Set `PW_CHANNEL=chrome` to use your installed Chrome.

## Common changes

**Change a number.** Find it by its unit or name in `physics.mjs`, `power.mjs` (`specs`, `ROVER`, `PLANT`), `realism.mjs` or `economy.mjs`. Change its source or the word "assumption" in `MODEL.md` too.

**Add an order.** Add a `case` to `executeCommand()`. Return `''` when it was accepted or a short reason when not. Send it from the page with `command(w, 'name', [arguments])`.

**Add a field to the world.** Set it in `init()`. Give old saves a default in `restorePower()`. If a window shows it, add its name to `channels` in `earth.mjs`, or it stays empty when only reports are shown. Keep it plain data, because the world is saved as JSON and copied to the worker.

**Add something that uses power.** Call `load()` for it in `rates()`, and use the `fraction` it is given.

**Add a button.** Give it a `data-key` such as `name:value`. It arrives at `carryOut()` in `game.mjs`, which asks one group of buttons after another: `driveButtons()`, `townButtons()`, `supplyButtons()` and so on. Add a line such as `else if(cmd==='name')` to the group it belongs to. To find what an existing button does, search for `cmd==='name'`.

## Readable first, fast where it counts

Clear names and small functions cost nothing in the built game. Only code that runs for every tick, frame or pixel needs care:

- every tick: `rates()`, `drive()`, `ground()`, `horizon()`, and the shadow tests in `solar.mjs`
- every frame: `draw()` in `view.mjs`, and `readout()` in `game.mjs` about ten times a second
- every ray or pixel: `ray-*kernel.mjs` and shader text

There, avoid creating objects and keep the caches. If a line is odd for speed, say why in a comment. [perf57.md](perf57.md) shows how to measure before and after.

A comment should say why, or give the unit and the frame of reference. What a line does is already in the code.
