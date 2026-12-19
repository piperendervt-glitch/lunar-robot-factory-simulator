# Lunar Robot Factory Simulator

**The realer the game, the nearer the Moon.**

Land one factory. Build the machines that build the next one.

[日本語](README.ja.md) · **0.10.0-beta.1** · [MIT](LICENSE) · [World model and assumptions](MODEL.md) · [Independent contact study](validation/README.md)

Version 0.10 is built world first: a small physics model of the lunar surface runs underneath, and the game rules read from it. Regolith is dug by the kilogram, rovers move by wheel slip in lunar gravity, the Sun crosses the sky over a 29.5 day cycle, and power, heat and structure follow from that. The picture uses the same state: one hard light, a black sky, no baked shading.

## Play offline

[Download the single-file game](https://github.com/piperendervt-glitch/lunar-robot-factory-simulator/raw/refs/heads/main/play/LunarRobotFactorySimulator.html). Save the HTML and open it locally in Chrome or Edge with WebGL 2. You can also download the repository ZIP, extract it and open `play/LunarRobotFactorySimulator.html`. No server or install is necessary. If the browser displays code, save the file with its .html extension. English is the default. The 日本語 button switches languages.

In **Plan your first flight**, choose a launcher and cargo within 1,350 Cr. Check the outlook for mining, sintering, assembly and the lunar night, then select **Launch**. Unspent credits carry over to the Moon. **Standard** starts the tutorial below with one collector, two builders, three roll-out PV kits and no mirror kit.

**Minimum** lands with daytime service power and communications. Plans missing the equipment for training start in free build. Open **Industry → Supply flight** to order missing hardware. If you have no collector, order one first or include it on the same flight. It drives itself off the pod, hauls the crates and installs ship equipment at the dock.

### First shift

1. Select a gold marker or **Dig nearest**. The scoop fills the 200 kg bin in about 10 seconds. Press **Return & unload** to deliver to the blue intake. At full power the sieve produces 100 kg of feed in 1 h 6 min 40 s. Try **1,000×** to watch this in about four seconds. Three hauls cover the tutorial.
2. Open **Build**. Pick a frame, select a face and enter a height from 0.30 to 1.50 m in 1 cm steps. A 1 m frame is 30 kg and takes 1 h 33 min 45 s to sinter at 8 kW (45 MJ). Try +X at 1 m, 1 m and 0.50 m. Set that last height yourself to clear the mound. **Suggest** keeps the selected height. Check the four gaps and forecast tilt before **Sinter & join**.
3. Place the conveyor, coil winder and robot works on three free cells. Start at the far end. A module blocks passage. You can detach equipment, reclaim the mass and go around it.
4. Keep 60 kg of feed for your first automatic collector. Assembly takes about 3 h 49 min on one line at full power. That unlocks the full module catalogue and cargo flights from Earth.
   Open **Industry → Supply flight** to choose a class and mix cargo. The initial 125 Cr award covers a small launch with two precision cores. All classes take about three days and 24 minutes to land. You can book again at touchdown. New collectors drive off, and other goods enter stock when a collector brings them back. Use **View** in **Industry** to watch unloading and delivery.
5. Watch the Sun. It sets about 13.7 days after landing and stays down for 14.9 days. Tracking arrays give 2.45 kW each in sunlight and nothing at night, and a battery cannot carry a plant through two weeks. Fission units can, at 1.5 t each.
6. Add a He-3 extractor and a mass driver. Each 200 kg load of regolith holds 1.7 mg of helium-3. A 2 mg canister launched at escape velocity counts as 163 kWh delivered to Earth.
7. Experiment with a roof. Build a 1.5 m column with +Z and extend 0.5 m frames over a machine. A warning lets you proceed at your own risk. A joint above 3.6 kN·m breaks. A wheel can stop at a rail step, loose equipment can slide and an overturned base stops working. Use **Industry** to recover fallen parts within a builder’s reach.
8. In **Rover → Grade**, set a rectangle and a target elevation in the southern work area. The collector pushes soil north. A loaded bin can help on a hard cut. Check the result before building. A single pass may leave a ridge ahead or low spots behind.

### Early power options

Open **Power plan** with the lightning button. Select **Roll-out PV** and press **Deploy** on starter cell #0. The builder extends one of three cassettes 3 m north. The anchor rail stays open. Generation begins at full extension.

Under **Build → Equipment**, place a **Solar furnace mirror** with clear lines to the Sun and furnace. Pack a mirror and drive on your first flight or order the kit later. Its frame costs 12 kg of feed and tracking draws 20 W. A **Heat block** takes 120 kg of feed. Pick a sunny frame next to the equipment you want to keep warm. Extra prints may require additional hauls.

**Priorities & shifts** starts with every circuit set to Normal and Always. Use High to keep a load powered during a shortage or Day only to suspend it at night. **Outlook** estimates consumption, generation and charge through the next sunset with the current layout and schedule.

| Action | Input |
|---|---|
| Drive or send collector | WASD, arrows, touch stick in Rover view, click a marker or the southern ground |
| Dig or return | E or the highlighted action |
| Switch view | 1 Rover, 2 Base, 3 Build |
| Orbit / range | Drag / wheel or pinch |
| Pick frame / sinter | Click a cell or browse with ‹ ›, then B |
| Suggest / industry | R / F |
| Slower / faster | `[` / `]` or select 1×, 10×, 100×, 1,000× or 10,000× |
| Pause / settings | Space / Esc |
| Language | J or the language button |

At 1× everything runs in real time. The elapsed clock and countdowns always show time at 1×. Estimates before a job assume rated power. Countdown estimates change with the available power and cooling. Moving machinery can limit fast-forward speed, and the display shows when this happens. In **Settings**, choose which events return the game to 1×. If a collector gets stuck, open **Industry** to retry.

Rover view shows speed, wheel slip, sinkage and drive power. Switch shadows off for lower GPU cost. The current mission is saved in this browser when local storage is available. Save format 12 records the first flight plan and resumes on the Moon. Earlier saves are ignored. Keep the same path and browser to resume. **Save & pause** before closing the tab. The simulation stops when the tab is hidden. There is no account, analytics, remote hardware connection or automatic upload.

### Development

Use Node.js 22 or 24 and npm. The shipped HTML includes all required assets. To work on the code, run the following commands at the repository root.

```sh
npm ci
npm test
npm run validate
npm run build
```

`src/physics.mjs` is the world layer in SI units, with hand-calculated checks in `tests/physics.mjs`. `src/sim.mjs` advances motion at 30 Hz and integrates quiet intervals in larger steps, independently of WebGL. `src/timing.mjs` estimates job durations. `src/view.mjs` renders the state, `src/hardware.mjs` generates the assemblies and `src/game.mjs` handles inputs and the tutorial. For the optional Windows x64 launcher, use PowerShell with Zig 0.13 on PATH and run `./win/build.ps1`. Keep the launcher and the game HTML together. The launcher uses the browser on the computer.

### What the score means

A completed robot earns 50 points. Each kWh of electricity delivered to Earth as helium-3 earns one point and 0.55 credits. The physics is real within the limits listed in [MODEL.md](MODEL.md). Prices, plant efficiencies, the joint rating and the existence of commercial D-³He fusion are assumptions. Read the model boundaries before interpreting a result.

Forks and improvements are welcome. Please include a repeatable test for changes to the simulation, with the expected number derived by hand, and explain any new assumption. Original code and generated assets are provided under MIT. See [third-party notices](THIRD-PARTY.txt) for Three.js.

For an optional end-to-end browser test, install Python Playwright with Chromium and run `python tests/browser.py`, or set `PW_CHANNEL=msedge` to use an installed browser. It opens the release HTML in a fresh temporary browser context. It hauls three loads, builds the first factory, waits for a supply flight and reloads the saved mission.
