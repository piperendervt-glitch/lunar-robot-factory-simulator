# Lunar Robot Factory Simulator

**The realer the game, the nearer the Moon.**

Land one factory. Build the machines that build the next one.

[日本語](README.ja.md) · **0.10.0-beta.1** · [MIT](LICENSE) · [World model and assumptions](MODEL.md) · [Independent contact study](validation/README.md)

Version 0.10 builds its game rules on a physics model of the lunar surface. Rovers dig regolith by the kilogram and move by wheel slip in lunar gravity. The Sun crosses the sky over a 29.5-day cycle. The simulation tracks power, heat and structural loads throughout. Watch the long shadows, Earthshine, vehicle lights and tracks left by the wheels.

## From hangar to habitat

Open **Build menu → Building** to place a hangar on the 1 m grid. Leave room at the entrance for collector 01. Save a group of finished bays as a blueprint to reuse it. Under **Operations**, move imported chips and precision parts into a store with at least 8 cm of roof cover. Bring them back to the dock for servicing.

Under **Habitat**, place Earth-made rooms, passages and an airlock on 2 m centres. Choose the pressure before building. Close the hatches and start life support to inflate the rooms and test their seals. Add a supported roof over each bay and check the arrival list. Use **Walk in**, WASD and drag to explore, then press Esc to leave.

### Lunar iron, underground rooms and Earth computing

Choose **Lunar shell & underground** to compare imported fabric with a welded iron shell. Make sheet on the Moon and import hatches, seals and any windows. Preheat with the inlet closed, admit gas and check for leaks. A separate proof test uses extra gas at 125% of nominal pressure.

For a buried store choose **Cut and cover**. Transfer chips under **Operations**. For a horizontal gallery, start with an airlock on a slope. Check the roof load, choose whether to drill a pilot bore or install shoring, then extend uphill at the same floor level. Keep the surface radiator supplied. The checklist for stays over 30 days recommends 2 m of cover or underground quarters.

Under **Operations → Three control layers**, fit chips, request a plan and decide whether to cache it on the Moon. One chip saves imports but pauses the procedure during a blackout. Two keep the accepted plan running. [Test records and images](logs/deep30/index.html) are in Japanese.

Save version 28 can import a version 25, 26 or 27 world and leaves the original slot intact.

### Residents, investigations and spacewalks

Use **Operations → People** to plan a crew flight. Check supply valves, stores, the airlock and shielding before placing an order. The checklist is advisory. Under **Safety**, inspect each room, choose a refuge during particle alerts and monitor the crew’s exposure. Intro records warnings, Standard allows injuries, and Realistic permits fatalities. Review the findings under **Reports** and verify corrective actions before resuming crew flights. Choose **Robots only** in launch details or disable residents in Settings after the crew leave.

Under **Spacewalk**, complete prebreathing and command the exit. Delegate a task or use first person, with WASD to walk, drag to look, V for the visor and R to return. Leaving the view keeps the crew member outside. Stereo preview and seated WebXR share the same world and wrist display. [Model assumptions, example reports and test campaigns](MODEL.md#crew28) are in Japanese.

## Play offline

Choose **Launch** to fly from a night launch site to the lunar south pole. Earth Control speaks Japanese with subtitles in your display language. Open the gear to mute the voice or shorten repeat flights. At touchdown, choose **Take control** for 17 training steps. **Replay** repeats the current instruction. After 60 seconds without input a hint appears.

Use **Esc** or the gear to pause, save, load, change settings, read the field guide, return to the title screen or quit. Saves made in flight resume at touchdown. [Flight and training screenshots and test results](docs/mission34.md)

[Download the single-file game](https://github.com/piperendervt-glitch/lunar-robot-factory-simulator/raw/refs/heads/main/play/LunarRobotFactorySimulator.html). Save the HTML and open it locally in Chrome or Edge with WebGL 2 and HDR. If either is unavailable, the game explains why and switches to a 2D map. You can also download the repository ZIP, extract it and open `play/LunarRobotFactorySimulator.html`. No server or install is necessary. If the browser displays code, save the file with its .html extension. The game uses the browser language on first launch. Use the gear on the title screen to change it. After landing, press **J** or use **Settings → Language**.

The game briefly measures frame times on first launch. Open **Settings → Graphics** and choose **Auto test** to measure again in the current view. Pick Low, Medium, High or Ultra and adjust individual options to create a custom profile. Frame statistics and dynamic resolution are optional. Depth of field and grain apply only in photographic mode. The browser stores graphics preferences separately from your mission. The HTML includes a simulation worker. Busy vehicles may limit the speed you can reach during fast-forward.

In **Plan your first flight**, choose a launcher and cargo within the displayed budget. Check the outlook for mining, sintering, assembly and the lunar night, then select **Launch**. Unspent credits carry over to the Moon. The **Standard** loadout starts the tutorial below with one collector, two builders, three roll-out PV kits and no mirror kit.

Choose **Realism** separately. **Intro** (default, 1,450 Cr) speeds up handling and travel. **Standard** (1,350 Cr) uses slower robots and a second sieve pass. **Realistic** (1,340 Cr) also models the 1.2 kWh collector battery. Stop at the intake to charge it.

Realism also sets contract payments, service rates, prices and launch fees. Before launch, open **Details** to adjust the initial budget, income and prices independently. Each multiplier starts at 1× for the selected preset and ranges from 0.10× to 3.00×. Prices include launch fees. Launching with any multiplier changed marks your score **Adjusted**.

**Minimum** lands with daytime service power and communications. Plans missing the equipment for training start in free build. Select **Earth → Order supplies** to order missing hardware. If you have no collector, order one first or include it on the same flight. It drives itself off the pod, hauls the crates and installs ship equipment at the dock.

### Find your way around the factory

Select the current objective or press **O** to open **Goals & unlocks**. Check the next step, unlock conditions, contracts, realism and lunar material score. **Field guide** (**K**) covers the first 30 minutes for your settings and includes a glossary. At 1× a single job can take longer than 30 minutes.

- Click or tap a vehicle, module, frame, lander, cable or dig site to inspect it and see its actions. Right-click also works in Build. The clock keeps running during inspection. Opening a dialog pauses the simulation until you close it. **Search** (**/**) finds items, equipment and vehicles by name.
- **Build** (**Q**) opens the placement tools. **Menu** (**C**) groups parts and equipment under Structure, Production, Power, Logistics, Comms, Service and Survey. The preview snaps to the selected cell. Check the material cost, rated times and structural forecast before placing anything.
- **Flow** (**P**) shows mining, sieving, sintering, assembly and construction together. Sintering and assembly both use feed. Check each machine’s inputs, outputs, current rate, utilization and reasons for waiting. Hourly projections assume the current conditions persist.
- **Fleet** (**L**) shows each vehicle’s task, route, battery and condition where available. **Locate** takes you to the vehicle. To plan a trip, select a collector and task, choose **Add job**, then use ↑ to raise its priority or × to remove it. Choose **Send** for each instruction. Sending can replace a trip. Reloading clears unsent drafts. Open **Cargo routes** to review waypoints.
- Select the base radio and choose **Earth desk**, or open **Earth** (**U**). Here you can order supplies, track a flight, review the launch record and contracts, and check **Links & relay** when radio interruptions are enabled.
- **Notices** (**N**) lists events newest first. Select an entry to locate its subject. **Return to 1×** controls which events end fast-forward. Process alerts cover the current session.

### Teleoperation and PCVR

After landing press **T** or choose **Fleet → Teleoperation & VR**. Choose Collector 01 or Builder. Intro has no propagation delay, Standard lets you choose, and Realistic includes the delay. In Realistic, **Earth observations only** also limits the map, base view and accounts to received reports. Change this in the flight planner.

Use W/S to drive, A/D to turn, R/F to lift or lower the arm and hold E to dig. For the builder, order a job in Build, then hold E to grip, W to carry, E to seat and S to return. Keys 1–4 select received depth, prediction, spread and waypoints. Press Enter in waypoint mode to send the next distance. Cyan shows the prediction. Hatching marks unobserved space. M opens the received error log. Metrics also compares four predictors and scripted driving on lunar and Mars-length links. Esc exits control. Stop and exit commands take time to arrive. Onboard stops are opt-in.

For a seated Quest 3 test, run `node build.mjs` and then `node serve-vr.mjs`. Connect through Quest Link or SteamVR, select the matching OpenXR runtime, and open `http://127.0.0.1:8080/` in Edge or Chrome on the same PC. Choose VR graphics, start teleoperation at 1× and select VR after the first frame arrives. Use Stereo to preview both eyes without a headset. Test head rotation and translation while stationary. Drive with the left stick, hold the right grip and move or turn the hand to position the tool, and squeeze the right trigger to grip or dig. Right A cycles displays, right B releases a stop, and left X sends a waypoint. Check the spatial panel and optional vignette. Headset tracking and the 72 fps target still need hardware verification. Stop the vehicle, exit VR from the headset and press Ctrl+C to end the server.

### First shift

If you brought a packed reactor for remote deployment, open **More → Fission / dose**. Check the cable loss and dose forecast for the site, then choose **Send collector 01**. Close the dialog to let 01 work. Once the cable is connected, reopen it and choose **Start reactor**. Wait for 01 to return before assigning it to dig.

1. Select a gold marker and choose **01 · Dig**, or use **Dig nearest**. The 200 kg bin fills in about 10 s in Intro or 1 h 6 min 40 s in Standard and Realistic. Press **Return & unload** to deliver to the blue intake. At full power the sieve produces 100 kg of feed in 1 h 6 min 40 s in Intro or 1 h 20 min otherwise. Use fast-forward for long tasks. Three hauls cover the tutorial.
2. Open **Build** (**Q**). Choose a frame in **Menu → Structure** or press **1** with the default hotbar. Select an anchor cell, pick a face and enter a height from 0.30 to 1.50 m in 1 cm steps. A 1 m frame is 30 kg and takes 1 h 33 min 45 s to sinter at 8 kW (45 MJ). Try +X at 1 m, 1 m and 0.50 m. Set that last height yourself to clear the mound. **Suggest** keeps the selected height. Check the translucent preview, four gaps and forecast tilt before **Sinter & join**. **Repeat** uses the newly joined cell as the next anchor. Confirm each placement separately. **Cancel** leaves Build.
3. Open the build menu with **C**. Pick the conveyor under **Logistics** and the coil winder and robot works under **Production**. Install them on three free cells. Start at the far end. A module blocks passage. You can detach equipment, reclaim the mass and go around it.
4. Keep 60 kg of feed and 120 kg of workshop spares for your first automatic collector. Assembly takes about 3 h 49 min on one line at full power, or 4 h 11 min including the initial charge in Realistic. This unlocks the full module catalogue and cargo flights from Earth. Select **Move 01 west** to clear the intake for 02. If another vehicle blocks a route, move it before retrying from **More**.
   Open **Earth → Contracts** to review milestone payments. Using 60 kg of lunar feed for the collector earns a one-time payment of 150 Cr in Intro or 125 Cr in Standard and Realistic. Time alone earns nothing. In **Earth → Order supplies**, order the service cable, oxygen plant, cryogenic tanks and client dosimeter together on a medium launcher. With the Standard loadout, the first three contracts and default multipliers, this leaves 256.73 Cr in Intro, 14.18 Cr in Standard or 4.18 Cr in Realistic. All classes take about three days and 24 minutes to land. New collectors drive off, and other goods enter stock when a collector brings them back.

   Use **More → Landing pad** to sinter 180 kg of feed and send the empty first collector to lay the tiles. Accept a visitor. After landing, dispatch 01 to connect power and data. Billable service needs electricity, bandwidth and heat at night. Supply 50 kg of oxygen, disconnect and clear the visitor for launch before accepting another.

   **Flow → O₂ & compute** shows oxygen stocks and sales of compute capacity. Import the rack from Earth and monitor the power, radiators and Earth link. Select the current objective, then **Accounts** for a mass breakdown and the credit ledger.
5. Watch the Sun. It sets about 13.7 days after landing and stays down for 14.9 days. Tracking arrays give 2.45 kW each in sunlight and nothing at night, and a battery cannot carry a plant through two weeks. Fission units can, at 1.5 t each.
6. Pave a **Landing pad** with 180 kg of feed, invite a client and dispatch the collector to connect the cable and hoses. Sell oxygen produced from sieve rejects. A later flight can deliver a compute rack. It earns only for daytime work delivered over the Earth link, with sufficient power and cooling. Check **Accounts** before investing. Compute revenue alone is too low to recoup delivery costs over a useful hardware lifetime.
7. Experiment with a roof. Build a 1.5 m column with +Z and extend 0.5 m frames over a machine. A warning lets you proceed at your own risk. A joint above 3.6 kN·m breaks. A wheel can stop at a rail step, loose equipment can slide and an overturned base stops working. Use **More** to recover fallen parts within a builder’s reach.
8. In **Drive → Grade**, set a rectangle and a target elevation in the southern work area. The collector pushes soil north. A loaded bin can help on a hard cut. Check the result before building. A single pass may leave a ridge ahead or low spots behind.

### Make lunar metal parts

After the first collector, you can spend the next medium flight on the molten regolith cell, extruder and machine tool. Keep the intake clear while the collector delivers the crates. Open **Production → Metals** and follow the demonstration contracts under **Goals & unlocks**.

1. Smelt 60 kg of sieve rejects. The oxygen plant draws from the same bin. Unstored oxygen vents. Keeping the bath hot draws power between batches.
2. Sinter a mold from 2 kg of lunar feed. Cast 6.5 kg of Fe–Si into an ingot, extrude rod and machine a tie rod pair. A beam or post uses 11 kg of rod. Select the finished part under **Build → Structure**.
3. Import the electron-beam printer. Extrude two ingots into wire. Printing a wheel set takes 10 kg of wire and slows as the platen heats up. Select a worker and a parked collector to install the finished wheels at the intake.
4. Use high-voltage electrolysis for aluminium. Extrude 2.7 kg and use 1 kg of feed for insulators. Connect a visitor using the lunar conductors and imported plug and hose. You can also extend a remote reactor line by 100 m before laying it.

### Build a lunar solar array

After making a lunar tie rod pair, open **Production → Glass & fibre**. The example in [MODEL.md](MODEL.md#glass22) uses one small flight for a kiln, evaporation source, one dopant pack, five controllers and five wiring kits. Check the five contracts in **Goals & unlocks**.

1. Use slag from high-voltage electrolysis for clear glass. Check the Fe and Ti content if a batch fails the transmission threshold. Dark basalt glass from sieve rejects works for a front-surface mirror.
2. Draw fibre through the platinum-alloy nozzle and weave cloth. You can also make composite ties for **Build → Structure** or insulation for **Build → Power**.
3. In **Production → Vacuum coating**, refine silicon from the alloy before casting ingots. Load the dopant and combine the clear glass, cloth, metal, cable and imported parts. Give each tracking array room to turn and the builder a clear route home.
4. In **Power plan**, compare lunar generation with demand and check storage for the longest period of darkness. Three arrays can deliver 1 kW in sunlight. The heaters and other loads may still drain the battery. If base services lose full power, a radio command to reconnect other generators cannot get through. Use the same plan to aim a lunar mirror at the kiln or the ice site.

### Lunar controls and bench experiments

Open **Production flow** to build and test inductive sensors, latching relays, magnetic memory and saturable reactors. Choose **Try on Earth** to enter readings for a separate 120-second alignment test. The browser keeps the notebook separate from the mission and its score.

[Printable instructions in Japanese](docs/experiments.html) · [Measurement limits](docs/experiment-model.md) · [Core routes, controller comparisons and five contracts](MODEL.md#controls25)

### Lay a supply route

Choose **Build → Logistics** for a sintered road, freight rail, ropeway or pipeline. Feeders appear under **Build → Power**. Select the start, any intermediate points and the end on the ground or by coordinates. Review the grade, material list and estimated construction time. Free collector 01 and a builder for the job. Once firing is complete you can recall the crew and resume later.

For a first freight run, start at the dock. In **Fleet**, survey soil or ice near the far end and assign a collector. Select timed trips, full loads with a core card, or dispatch with a computer rack and a live link. Survey another patch when the first runs out. To send water back, leave ice in a transfer bin within 2 m of the pipe end and select **To base**. Watch pipe temperature, available power and tank space. If a fault trips a feeder, you can switch back to the dedicated pair manually.

[Model assumptions, five milestones and winter trials](MODEL.md#logistics26)

### Early power options

Open **Power plan** with **I** or the lightning button. Compare generation, consumption and stored energy over this session with the separate forecast. Select **Roll-out PV** and press **Deploy** on starter cell #0. The builder extends one of three cassettes 3 m north. The anchor rail stays open. Generation begins at full extension.

Under **Build → Menu → Power**, place a **Solar furnace mirror** with clear lines to the Sun and furnace. Pack a mirror and drive on your first flight or order the kit later. Its frame costs 12 kg of feed and tracking draws 20 W. A **Heat block** takes 120 kg of feed. Pick a sunny frame next to the equipment you want to keep warm. Extra prints may require additional hauls.

**Priorities & shifts** starts with every circuit set to Normal and Always. Use High to keep a load powered during a shortage or Day only to suspend it at night. **Outlook** estimates consumption, generation and charge through the next sunset with the current layout and schedule.

### Default controls

| Action | Input |
|---|---|
| Base / Drive 01 / Build | Home / G / Q |
| Pan the camera in Base or Build | WASD or arrows |
| Orbit / zoom | Drag / wheel or pinch |
| Drive 01 | WASD, arrows or touch stick in Drive. Tap open ground south of the base to send 01 there. |
| Dispatch from Base | Select southern ground or a dig site, then choose a collector’s **Move** or **Dig** action. |
| Dig nearest / return and unload | E or the highlighted action |
| Build menu / rotate face / suggest | C / X / R |
| Select anchor / place | Select a cell or browse with ‹ ›, then press B or tap the preview. |
| Select a hotbar item | 1–6. Defaults are frame, conveyor, coil winder, robot works, roll-out PV and heat block. |
| Assign the current part or equipment | In Build, press Shift + 1–6 or choose **Assign**, then tap a numbered slot. |
| Flow / Fleet / Earth / More | P / L / U / F |
| Search / Notices / Power plan | `/` / N / I |
| Goals & unlocks / Field guide | O / K |
| Teleoperation / Sky & lights | T / V |
| Hide the HUD for a photo | H or **Hide HUD** in Sky & lights. Press H or tap the view to restore it. |
| Slower / faster | `[` / `]` or select 1×, 10×, 100×, 1,000× or 10,000× |
| Pause / resume | Space |
| Back / Pause menu | Esc goes back one level. With no windows or selection open, Esc opens the pause menu. |
| Language | J or **Settings → Language** |

Use **Settings → Key bindings** to select an action and press its new key. Occupied keys swap. Esc cancels. Numbers 1–6, arrows and teleoperation controls are fixed. Change **Text size** in Settings. Text size, bindings and hotbar slots are stored in this browser separately from the mission.

**Wear and communications.** Intro leaves the seven new options off. Standard enables wear. Open **More → Service** to check remaining life and assign another robot to a job. The standard load leaves just 3 kg of spare parts after the first local collector. Keep a robot available to bring tools or tow a failed collector.

Realistic also enables radio interruptions, space radiation, micrometeoroids, charged dust, electronics ageing and supply flight losses. The first flight is guaranteed. Open **Earth → Links & relay** to see the age of the downlink, pending commands and relay passes. Orders wait for contact. Turning off base power also cuts the link needed to switch it back on. Open **Notices → Incident & command records** to review failures and rejected orders.

To see the Magellanic Clouds, press **V** after landing, select **Cold trap**, then reopen **V** and choose **Zenith**. Give your eyes a few seconds to adapt. Choose **Earth** for a view toward the horizon, where terrain may block the sight line. Press **Home** to return to Base.

**Sky & lights** also controls adaptation speed, daylight limiting magnitude, bloom and photographic exposure. The base lights, headlights and work lamps draw real power. In shade, switching off a headlight slows driving and switching off a work lamp slows digging. With the battery setting enabled, a parked collector away from the dock draws 60 W while you use its camera and another 15 W for each lighting circuit held on. Select **Linked** to run a lamp only when its drive or tool operates in shade.

At 1× everything runs in real time. The elapsed clock and countdowns always show time at 1×. Estimates before a job assume rated power. Countdown estimates change with the available power and cooling. Moving machinery can limit fast-forward speed, and the display shows when this happens. If a collector gets stuck, open **More** to retry.

Drive shows speed, wheel slip, sinkage and drive power. Switch shadows off for lower GPU cost. The current mission is saved in this browser when local storage is available. Save format 30 includes work on each route, loads in transit, transfer bins, pipe contents, temperatures and line faults. It also records core batches, component wear, calibration, connections, slag composition, glass temperature, consumables, panel and mirror wear, generator breakers and aiming. It retains lunar metals, thermal history, work in progress, fitted parts and cable extensions. It preserves control packets, observations, prediction errors, onboard stops, the mission, lights, selected rover camera, part condition, service orders, radio queue and event history. Versions before 22 remain in their original slots and cannot be loaded. Keep the same path and browser to resume on the Moon. Choose **Quit game** in the pause menu to save and leave fullscreen before closing the tab. The simulation stops when the tab is hidden. There is no account, analytics, remote hardware connection or automatic upload.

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
