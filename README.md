# Lunar Robot Factory Simulator

**The realer the game, the nearer the Moon.**

Land one factory. Build the machines that build the next one.

[日本語](README.ja.md) · **0.10.0-beta.1** · [MIT](LICENSE) · [World model and assumptions](MODEL.md) · [Independent contact study](validation/README.md)

Version 0.10 builds its game rules on a physics model of the lunar surface. Rovers dig regolith by the kilogram and move by wheel slip in lunar gravity. The Sun crosses the sky over a 29.5-day cycle. The simulation tracks power, heat and structural loads throughout. Watch the long shadows, Earthshine, vehicle lights and tracks left by the wheels.

## Play offline

[Download the single-file game](https://github.com/piperendervt-glitch/lunar-robot-factory-simulator/raw/refs/heads/main/play/LunarRobotFactorySimulator.html). Save the HTML and open it locally in Chrome or Edge with WebGL 2 and HDR. If either is unavailable, the game explains why and switches to a 2D map. You can also download the repository ZIP, extract it and open `play/LunarRobotFactorySimulator.html`. No server or install is necessary. If the browser displays code, save the file with its .html extension. English is the default. The 日本語 button switches languages.

The game briefly measures frame times on first launch. Open **Settings → Graphics** and choose **Auto test** to measure again in the current view. Pick Low, Medium, High or Ultra and adjust individual options to create a custom profile. Frame statistics and dynamic resolution are optional. Depth of field and grain apply only in photographic mode. The browser stores graphics preferences separately from your mission. The HTML includes a simulation worker. Busy vehicles may limit the speed you can reach during fast-forward.

In **Plan your first flight**, choose a launcher and cargo within the displayed budget. Check the outlook for mining, sintering, assembly and the lunar night, then select **Launch**. Unspent credits carry over to the Moon. The **Standard** loadout starts the tutorial below with one collector, two builders, three roll-out PV kits and no mirror kit.

Choose **Realism** separately. **Intro** (default, 1,450 Cr) speeds up handling and travel. **Standard** (1,350 Cr) uses slower robots and a second sieve pass. **Realistic** (1,340 Cr) also models the 1.2 kWh collector battery. Stop at the intake to charge it.

Realism also sets contract payments, service rates, prices and launch fees. Before launch, open **Details** to adjust the initial budget, income and prices independently. Each multiplier starts at 1× for the selected preset and ranges from 0.10× to 3.00×. Prices include launch fees. Launching with any multiplier changed marks your score **Adjusted**.

**Minimum** lands with daytime service power and communications. Plans missing the equipment for training start in free build. Open **Industry → Supply flight** to order missing hardware. If you have no collector, order one first or include it on the same flight. It drives itself off the pod, hauls the crates and installs ship equipment at the dock.

### Teleoperation and PCVR

Press **T** or **FPV** after landing. Choose Collector 01 or Builder. Intro has no propagation delay, Standard lets you choose, and Realistic includes the delay. In Realistic, **Earth observations only** also limits the map, base view and accounts to received reports. Change this in the flight planner.

Use W/S to drive, A/D to turn, R/F to lift or lower the arm and hold E to dig. For the builder, order a job in Build, then hold E to grip, W to carry, E to seat and S to return. Keys 1–4 select received depth, prediction, spread and waypoints. Press Enter in waypoint mode to send the next distance. Cyan shows the prediction. Hatching marks unobserved space. M opens the received error log. Metrics also compares four predictors and scripted driving on lunar and Mars-length links. Esc exits control. Stop and exit commands take time to arrive. Onboard stops are opt-in.

For a seated Quest 3 test, run `node build.mjs` and then `node serve-vr.mjs`. Connect through Quest Link or SteamVR, select the matching OpenXR runtime, and open `http://127.0.0.1:8080/` in Edge or Chrome on the same PC. Choose VR graphics, enter FPV at 1× and select VR after the first frame arrives. Use Stereo to preview both eyes without a headset. Test head rotation and translation while stationary. Drive with the left stick, hold the right grip and move or turn the hand to position the tool, and squeeze the right trigger to grip or dig. Right A cycles displays, right B releases a stop, and left X sends a waypoint. Check the spatial panel and optional vignette. Headset tracking and the 72 fps target still need hardware verification. Stop the vehicle, exit VR from the headset and press Ctrl+C to end the server.

### First shift

1. Select a gold marker or **Dig nearest**. The 200 kg bin fills in about 10 s in Intro or 1 h 6 min 40 s in Standard and Realistic. Press **Return & unload** to deliver to the blue intake. At full power the sieve produces 100 kg of feed in 1 h 6 min 40 s in Intro or 1 h 20 min otherwise. Use fast-forward for long tasks. Three hauls cover the tutorial.
2. Open **Build**. Pick a frame, select a face and enter a height from 0.30 to 1.50 m in 1 cm steps. A 1 m frame is 30 kg and takes 1 h 33 min 45 s to sinter at 8 kW (45 MJ). Try +X at 1 m, 1 m and 0.50 m. Set that last height yourself to clear the mound. **Suggest** keeps the selected height. Check the four gaps and forecast tilt before **Sinter & join**.
3. Place the conveyor, coil winder and robot works on three free cells. Start at the far end. A module blocks passage. You can detach equipment, reclaim the mass and go around it.
4. Keep 60 kg of feed and 120 kg of workshop spares for your first automatic collector. Assembly takes about 3 h 49 min on one line at full power, or 4 h 11 min including the initial charge in Realistic. This unlocks the full module catalogue and cargo flights from Earth. Select **Move 01 west** to clear the intake for 02. If another vehicle blocks a route, move it before retrying from Industry.
   Open **Industry → Contracts** to review milestone payments. Using 60 kg of lunar feed for the collector earns a one-time payment of 150 Cr in Intro or 125 Cr in Standard and Realistic. Time alone earns nothing. In **Supply flight**, order the service cable, oxygen plant, cryogenic tanks and client dosimeter together on a medium launcher. With the Standard loadout, the first three contracts and default multipliers, this leaves 256.73 Cr in Intro, 14.18 Cr in Standard or 4.18 Cr in Realistic. All classes take about three days and 24 minutes to land. New collectors drive off, and other goods enter stock when a collector brings them back.

   Use **Industry → Landing pad** to sinter 180 kg of feed and send the empty first collector to lay the tiles. Accept a visitor. After landing, dispatch 01 to connect power and data. Billable service needs electricity, bandwidth and heat at night. Supply 50 kg of oxygen, disconnect and clear the visitor for launch before accepting another.

   **Production** shows oxygen stocks and sales of compute capacity. Import the rack from Earth and monitor the power, radiators and Earth link. Select the **Lunar** percentage at the top of the screen for the mass breakdown and accounts.
5. Watch the Sun. It sets about 13.7 days after landing and stays down for 14.9 days. Tracking arrays give 2.45 kW each in sunlight and nothing at night, and a battery cannot carry a plant through two weeks. Fission units can, at 1.5 t each.
6. Pave a **Landing pad** with 180 kg of feed, invite a client and dispatch the collector to connect the cable and hoses. Sell oxygen produced from sieve rejects. A later flight can deliver a compute rack. It earns only for daytime work delivered over the Earth link, with sufficient power and cooling. Check **Accounts** before investing. Compute revenue alone is too low to recoup delivery costs over a useful hardware lifetime.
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
| Sky & lights | V or the star button |
| Hide the HUD for a photo | H or **Hide HUD**. Press H again or tap the view to restore it. |
| Pick frame / sinter | Click a cell or browse with ‹ ›, then B |
| Suggest / industry | R / F |
| Slower / faster | `[` / `]` or select 1×, 10×, 100×, 1,000× or 10,000× |
| Pause / settings | Space / Esc |
| Language | J or the language button |

**Wear and communications.** Intro leaves the seven new options off. Standard enables wear. Open **Industry → Service** to check remaining life and assign another robot to a job. The standard load leaves just 3 kg of spare parts after the first local collector. Keep a robot available to bring tools or tow a failed collector.

Realistic also enables radio interruptions, space radiation, micrometeoroids, charged dust, electronics ageing and supply flight losses. The first flight is guaranteed. Open **Links** to see the age of the downlink, pending commands and relay passes. Orders wait for contact. Turning off base power also cuts the link needed to switch it back on. Open **Log** to review failures and rejected orders.

To see the Magellanic Clouds, press **V** after landing, select **Cold trap**, then reopen **V** and choose **Zenith**. Give your eyes a few seconds to adapt. Choose **Earth** for a view toward the horizon, where terrain may block the sight line. Press **2** to return to Base.

**Sky & lights** also controls adaptation speed, daylight limiting magnitude, bloom and photographic exposure. The base lights, headlights and work lamps draw real power. In shade, switching off a headlight slows driving and switching off a work lamp slows digging. With the battery setting enabled, a parked collector away from the dock draws 60 W while you use its camera and another 15 W for each lighting circuit held on. Select **Linked** to run a lamp only when its drive or tool operates in shade.

At 1× everything runs in real time. The elapsed clock and countdowns always show time at 1×. Estimates before a job assume rated power. Countdown estimates change with the available power and cooling. Moving machinery can limit fast-forward speed, and the display shows when this happens. In **Settings**, choose which events return the game to 1×. If a collector gets stuck, open **Industry** to retry.

Rover view shows speed, wheel slip, sinkage and drive power. Switch shadows off for lower GPU cost. The current mission is saved in this browser when local storage is available. Save format 18 preserves control packets, observations, prediction errors, onboard stops, the mission, lights, selected rover camera, part condition, service orders, radio queue and event history. Older saves remain in their original storage and cannot be loaded by this version. Keep the same path and browser to resume on the Moon. **Save & pause** before closing the tab. The simulation stops when the tab is hidden. There is no account, analytics, remote hardware connection or automatic upload.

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

Your score is the lunar material in commissioned frames, machines, collectors and paving divided by that material plus all dry mass imported for the base. Propellant, loose soil, unused lunar stock and visitors are excluded. The credit balance is separate. [MODEL.md](MODEL.md) explains the assumptions about prices, process efficiencies, joint strength and the limits of the physical model.

Forks and improvements are welcome. Please include a repeatable test for changes to the simulation, with the expected number derived by hand, and explain any new assumption. Original code and generated assets are provided under MIT. See [third-party notices](THIRD-PARTY.txt) for Three.js.

For an optional end-to-end browser test, install Python Playwright with Chromium and run `python tests/browser.py`, or set `PW_CHANNEL=msedge` to use an installed browser. It opens the release HTML in a fresh temporary browser context. It hauls three loads, builds the first factory, waits for a supply flight and reloads the saved mission.
