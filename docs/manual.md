# Player guide

[日本語](manual.ja.md) · [Back to the README](../README.md)

## Start

Choose **New game** for the standard cargo or **Launch settings** to set up your first flight. To play in cinematic quality from liftoff, select **Cinematic** under **Graphics**, then **Start game**. The chart in the corner shows your trajectory, elapsed flight time and distance to each world. It switches to the landing site and altitude on descent. You can also start at a developed base, a base ready for an expedition, or above Ryugu after a flight from the Moon or directly from Earth. **Trial · seed factories** opens a base about to grow from one workshop to two, without touching your saved mission.

Ryugu’s globe, map and landing calculations share a [measured shape model](ryugu46.md) with a resolution of about 11 m. The positions of smaller rocks and pebbles and the amount of recoverable material are assumptions.

Choose **Take control** to explore the landing site. With standard cargo, left-click a mining rover, right-click soil to dig, then right-click the hopper to unload. Select the sieve and turn it on to separate the fine grains used for sintering. **First steps** suggests up to three things you can do with the equipment and materials you have. Pick any order, use **Where?** to mark a location, or dismiss the suggestions and mouse tips. They also put themselves away after the first unloaded tray. **K** reopens the field guide, starting with a diagram of the flow from soil to finished parts and the current state of each stage.

**Two kinds of screens: Simple and Detailed.** The switch is at the bottom left. On the simple side, press **Leave it to us** and choose a whole job, such as extending the base, repairing a rover or flying to Ryugu, and Earth Control gives the orders one after another. It uses the same material, power, time and money as your own orders, shows the price first, and stops when you say so. On the detailed side you set every machine and figure yourself, and **More** lists every screen by subject. **Detailed screen** and **Simple screen** at the top of a window show its other side once. [How the screens are divided](screens92.md), [what the jobs can do](easy60.md) (Japanese)

**Not sure what to do next? Press Ask Mission Control (Y), bottom left.** Earth Control looks at your base and answers in one sentence: a next step, or the reason something has stopped. **How do I do that?**, **Where is it?** and **Why?** tell you more, only as far as you ask. You can also name a goal, such as getting more power. Nothing is explained until you call. If you stop giving orders, or several are refused in a row, Earth Control asks once whether you want help. Change this under **Settings → Detailed settings → Time and notices**. [How it decides](guide59.md) (Japanese)

Earth Control speaks in the selected language and reports each kind of event on the Moon once per world. Changing language stops the current voice and changes the subtitles. The next line uses the new language. Open the gear menu to mute the voice or shorten repeat flights.

Use the gear to pause, save, load, change settings, read the guide, return to the title screen or quit. **Esc** closes a menu, clears a selection or exits placement. With nothing selected in Base, **Esc** opens the pause menu. Saves made in flight resume at touchdown. [Flight chart and radio cues](flight35.md)

Wherever you have to wait, such as on opening the game, at the landing site, for a saved base or a trial, on going outside in the spacesuit or on changing the graphics, a **loading screen** says what is being prepared, how far it has come and for how long. The clock of the base stands still meanwhile. The first time can take some tens of seconds, later ones are shorter. In VR the headset shows it too.

[Download the single-file game](https://github.com/piperendervt-glitch/lunar-robot-factory-simulator/releases/download/v0.10.0-beta.3/LunarRobotFactorySimulator.html). Save the HTML and open it locally in Chrome or Edge with WebGL 2 and HDR. If either is unavailable, the game explains why and switches to a 2D map. The repository ZIP holds only the source, not the game page. No server or install is necessary. The game uses the browser language on first launch. Use the gear on the title screen to change it. After landing, press **J** or use **Settings → Language**.

For cinematic graphics from launch through landing and factory operations, select **Launch settings → Cinematic → Start game**. Saved bases, visits and challenges also offer a **PC graphics** selector. This setting is independent of the difficulty and saved progress.

The game briefly measures frame times on first launch. **Settings → Graphics & full screen → Auto test** repeats the measurement in the current view and chooses Low, Medium, High or Ultra. Select **Photoreal** manually to see finer shadows and ground detail on the Moon and Ryugu, especially around wheels and lander legs.

Photoreal enables **Manufactured surfaces** on lunar vehicles and equipment. Orbit the lander to see panel joints, fasteners and bevels catch the light as reflections shift across machined metal and folded insulation.

Photoreal also enables **Dust and wear marks**. As dust builds up, look for grains caught in seams. Driving and digging polish wheel treads and bucket edges. Turning this effect off restores the previous appearance without changing machine performance.

Photoreal also enables **Ray tracing** for sunlight, light bounced between surfaces, and reflections. Look at the darkness under equipment and at sunlit panels brightening the ground beside them. It covers the title screen, the descent and the lunar surface; the launch, the flight and Ryugu use the previous method. It needs a browser with WebGPU and falls back to the previous method without it. Ray density adapts to keep the frame rate. On a spacewalk in VR only the Sun's shadows are traced. This has not been tried on a real headset yet; [measurements and limits](vr60.md) are in Japanese.

Photoreal shows light and shade the way motion picture film does, and sets anti-aliasing to **Over time**. It overlays frames that are shifted by less than a pixel to remove jagged outlines and shadow edges. The picture is smoothest about half a second after the camera stops.

The launch site on Earth and the view in flight look much the same on Photoreal and Ultra. Bloom is off by default and reflections on the vehicle change slightly. Possible future improvements include more accurate light scattering in the sky, reflections on waves, the glow of the exhaust through smoke and finer detail in Earth’s clouds and atmosphere. [Measurements and image comparisons](photo49.md) are in Japanese.

Lunar shadows are darker on Photoreal than on Ultra because Photoreal limits the light bouncing off the ground to an estimate based on the soil’s reflectance. If details are hard to see, turn off **Local reflections** or use the work lights. If rendering slows down, turning off both **Screen-space bounce** and **Indirect occlusion** skips an extra rendering pass. Each effect has its own switch. Frame statistics and dynamic resolution are optional. Depth of field and grain are off by default in Photoreal. Both require the photographic camera.

The browser stores graphics preferences separately from your mission. The HTML includes a simulation worker. Busy vehicles may limit the speed you can reach during fast-forward.

In **Plan your first flight**, choose a launcher and cargo within the displayed budget. Check the outlook for mining, sintering, assembly and the lunar night, then select **Start game**. Unspent credits carry over to the Moon. The **Standard** loadout includes one mining rover, two builders, three roll-out PV kits and no mirror kit.

Choose **Realism** separately. **Intro** (default, 1,450 Cr) speeds up handling and travel. **Standard** (1,350 Cr) uses slower robots, a second sieve pass and a transmission delay for surface driving. **Realistic** (1,340 Cr) adds failures and communications outages. Every preset uses onboard batteries and the solar panels you select.

Configure a rover before launch, when planning supplies, or before lunar assembly. Choose each rover separately on the first flight and on resupply flights. Increase the count to add a default rover, or copy one of the designs already aboard. Launch directly for a medium rover with a 200 kg tray, a 1.2 kWh battery and three vertical panels. See the [design comparison and field results](rover38.md).

The trip estimate shows how long you can park at the destination. It assumes a full return load and excludes excavation. Charge at the hopper dock or park in sunlight with panels. **Fleet** lets you switch automatic charging trips on or off and send another rover with an arm for a charge or tow.

A sleeping rover still powers its receiver, clock and heater. In permanent shadow the default design lasts about 34.6 hours from full charge. The rover warns you at 20% and tries to reach a charging site if automatic trips are on. Without a heater or power, the interior cools on cold ground. Below 233 K the battery loses half its usable capacity. Below 193 K the controller fails. Both limits are assumptions. Order a replacement from **Fleet**. It uses spares and energy for warming. The helper stops heating while it still has the charge to get home, refills at the dock and returns to carry on. A deeply frozen rover can take more than a day. Tow it to the dock first and the base supplies the heat instead. Request a charge separately.

Realism also sets contract payments, service rates, prices and launch fees. Before launch, open **Customize rules** to adjust the initial budget, income and prices independently. Each multiplier starts at 1× for the selected preset and ranges from 0.10× to 3.00×. Prices include launch fees. Launching with any multiplier changed marks your score **Adjusted**.

**Minimum** lands with daytime service power and communications. **Earth → Order supplies** is available from landing. A mining rover can travel on the same flight as the equipment you need. Give the freight order under **Fleet → Cargo routes** so it can carry the crates back and install equipment.

### Challenges

**Challenges** on the title screen start from a base in the middle of its work and set a goal. Four teach a job each, and six are problems people will meet when they build on the Moon. Any way that reaches the goal counts. Choose Intro, Standard or Realistic, change single settings, and pick how much time you get. Best time, money spent and mass brought from Earth are kept for each level. A challenge is saved by itself, apart from your mission, and can be continued from the list. [All challenges, in Japanese](challenge89.md)

**Earth test yard** on the title screen lets you drive a small four-wheel rover under the gravity, air, weather and soils of Earth. Drive with W A S D or the arrow keys and compare sand, clay, ramps, rain and snow. A run can be saved as CSV. Your lunar base is not affected. [Sources and limits](earth90.md) (in Japanese). Under Settings, “Real rover” lets you practise driving and testing one that is far away ([details](rover91.md), in Japanese).

### Find your way around the factory

**M** opens the terrain map. Select a vehicle or a machine there, or pick a destination for your rover. **K** opens the field guide with the controls, places you can visit, nearby machines and the materials they lack. Selecting a place marks it on the map and in the scene. **O** opens long-term questions about the base. Earth contracts are optional and can pay out in any order.

- Click or tap an object to see its purpose, inputs, outputs and current state. Open the sieve itself to switch it on or off. The clock runs during inspection and while Flow, Fleet, Power and the other work windows are open. Settings and confirmations stop it. To stop the clock in every window, turn off **Keep time running while a window is open** under **Settings** or in the launch details. **Search** (**/**) finds items, equipment and vehicles by name.
- Open **Build** (**Q**) and choose a part with **1–6** or browse **All parts** (**C**). Move the preview beside a frame. **X** changes the direction. Click the preview or press **B** to order the work. A support is required. Rail, strength and tilt warnings are advisory. A planned part with no rail access waits for a new order. A translucent outline marks the site. **Plans** lists the builder, materials and estimated time, with options to retry or cancel. Material already in transit returns to stock when the builder gets back.
- In **Field guide** (**K**), choose **Explore the region → Visit on map** to mark a place. To send a rover there, select it, left-click the ground and choose **Move here**. **M** closes the map.
- **Flow** (**P**) shows mining, sieving, sintering, assembly and construction together. Sintering and assembly both use sinter feed. Check each machine’s inputs, outputs, current rate, utilization and reasons for waiting. Hourly projections assume the current conditions persist.
- **Fleet** (**L**) shows each vehicle’s task, route, battery and condition where available. **Show location** takes you to the vehicle. To plan a trip, select a mining rover and task, choose **Add job**, then use ↑ to raise its priority or × to remove it. Choose **Send** for each instruction. Sending can replace a trip. Reloading clears unsent drafts. Open **Cargo routes** to review waypoints.
- Select the base radio and choose **Earth desk**, or open **Earth** (**U**). Here you can order supplies, track a flight, review the launch record and contracts, and check **Links & relay** when radio interruptions are enabled.
- **Notices** (**N**) lists recent events. Select **Completed tasks** to see jobs grouped by type and location. Select a row to visit its latest location, or **Dismiss all** to clear the list.
- By default, selecting a speed leaves fast-forward running through completions, alerts and expedition reports. Under **Notices → Fast-forward settings**, choose which events return the clock to 1×. A separate Ryugu command lets you choose a target time and pauses there by default.

### Teleoperation and PCVR

For the separate teleoperation console, press **T** or choose **Fleet → Teleoperation & VR**. Choose Mining rover 01 or Builder. Intro has no propagation delay, Standard lets you choose, and Realistic includes the delay. In Realistic, **Earth observations only** also limits the map, base view and accounts to received reports. Change this in the flight planner.

Use W/S to drive, A/D to turn, R/F to lift or lower the arm and hold E to dig. For the builder, order a job in Build, then hold E to grip, W to carry, E to seat and S to return. Keys 1–4 select received depth, prediction, spread and waypoints. Press Enter in waypoint mode to send the next distance. Cyan shows the prediction. Hatching marks unobserved space. M opens the received error log. Metrics also compares four predictors and scripted driving on lunar and Mars-length links. Esc exits control. Stop and exit commands take time to arrive. Onboard stops are opt-in.

**Walk on the Moon in VR (trial).** Start Quest Link on the headset and choose this PC (once only: Meta Horizon Link app → Settings → General → OpenXR Runtime → set as active; SteamVR works too). Double-click `start-vr-demo.cmd`, or choose **Visits and VR → Walk on the Moon** on the title, then “Enter in VR”. Your saved mission is not touched. Left stick: walk where you look. Right stick: turn by 30°, press for the list of controls. A: visor. X: get up. B: back to the airlock. Leaning moves the view up to 35 cm. Choose “Smooth” if the picture lags. Under “Breath in the helmet”, choose your own breath from the headset's microphone, automatic breathing, or none. Breathing out fogs the visor for a moment. Your breath is only played back on this PC, never recorded or sent. Earphones are best.

For a seated Quest 3 test, run `node serve-vr.mjs`, which builds the page first if needed. Connect through Quest Link or SteamVR, select the matching OpenXR runtime, and open `http://127.0.0.1:8080/` in Edge or Chrome on the same PC. Choose VR graphics, or Photoreal to try traced shadows on a spacewalk, start teleoperation at 1× and select VR after the first frame arrives. Use Stereo to preview both eyes without a headset. Test head rotation and translation while stationary. Drive with the left stick, hold the right grip and move or turn the hand to position the tool, and squeeze the right trigger to grip or dig. Right A cycles displays, right B releases a stop, and left X sends a waypoint. Check the spatial panel and optional vignette. Headset tracking and the 72 fps target still need hardware verification. Stop the vehicle, exit VR from the headset and press Ctrl+C to end the server.

### What can you do on the surface?

**Choose where to dig.** Drag the ground with the left button to pan. The wheel zooms toward the pointer. Left-click a mining rover or press its number to select it. Look for the ring and name tag. Left-click the ground to review distance, travel time, battery use and the return estimate. You can then choose to move, dig or cancel. Right-click the ground to send the rover to dig there immediately. In Standard and Realistic, the position prediction helps you steer while commands are in transit.

**Queue work.** After giving a dig order, Shift + right-click the hopper to unload when the dig ends. Remove pending work with × in the rover panel. Shift + left-click rovers or Shift + drag a box to select several. A right-click sends an order to each selected rover. Each needs suitable hardware, power and a clear route.

**Cut a trench.** Press **E** on loose ground. The bucket lowers and the rover moves forward. Steer during the cut. Press **E** again to lift the bucket, or let it rise when the cargo bed fills. Digging leaves a trench. Check the cut, wheel slip and load before deciding where to go next. Near the **hopper**, press **Z** to approach, turn and tip. Spilled sand stays on the ground. The sieve separates fine sinter feed from coarse grains.

**Repeat a trip.** With a rover parked and its bucket raised, open **Details → Record or repeat**. Start recording, then drive or use the bucket. Stop with the bucket raised, save the recording and choose a rover with a working controller. A trench or another vehicle can obstruct the return trip. Details also lets you set coordinates or operate the bucket, alignment and cargo bed manually.

**Extend the base.** A 1 m frame takes 30 kg of sinter feed and 1 h 33 min 45 s to fire at 8 kW (45 MJ). An available builder carries it along the rail and attaches it. Open **Details** to pick a specific builder, select an upper or lower face, set the height from 0.30 to 1.50 m in 1 cm steps and check corner gaps, tilt and joint loads. Keeping the base level is up to you: level the ground with a rover or choose a shorter frame where it rises. If a part would break or tip the base, the outline turns red and the game says why before it takes the order. You can still place it.

**Make another rover.** The build menu (**C**) lists the conveyor under **Logistics** and the coil winder and robot works under **Production**. Mount these on free cells. A module blocks through traffic. A builder takes it off and carries the material back, which can open another route.
The assembly order under **More → More rovers** uses 60 kg of sinter feed and 120 kg of workshop spares. Assembly takes about 3 h 49 min on one line at full power, or 4 h 11 min including the initial charge in Realistic. A vehicle at the hopper can block another rover’s return.

**Plan a supply flight.** The price and mass of your order depend on the cargo and launcher. A medium launcher can carry a service cable, oxygen plant, cryogenic tanks and a client dosimeter together. The journey takes about three days and 24 minutes. The goods enter stock when a mining rover delivers them.

**Serve visiting landers.** Paving a landing pad uses 180 kg of sinter feed. An empty rover lays the tiles and connects the power cable and hoses after landing. Service needs electricity, bandwidth and heat at night. The visitor needs 50 kg of oxygen, disconnection and launch clearance to depart.

**Sell computation.** The rack comes from Earth. The base can sell daytime work when power, cooling and the Earth link are available. Check the credit ledger under **Accounts** before ordering a flight.

**Explore the energy budget.** Press **I** to compare generation, storage and the power drawn by the sieve, furnace and charging circuit. The Sun sets about 13.7 days after landing and stays down for 14.9 days. Tracking arrays deliver 2.45 kW each in sunlight. A fission unit weighs 1.5 t. If you brought a remote unit, open **More → Fission / dose** to inspect cable losses and dose before assigning the site rover to the installation. Start the reactor once connected.

**Experiment with a roof.** Build a 1.5 m column with +Z and extend 0.5 m frames over a machine. A warning lets you proceed at your own risk. A joint above 3.6 kN·m breaks. A wheel can stop at a rail step, loose equipment can slide and an overturned base stops working. Use **More** to recover fallen parts within a builder’s reach.

**Grade the site.** Under the rover’s **Details**, set a rectangle and a target elevation in the southern work area. The mining rover pushes soil north. A loaded bin can help on a hard cut. Check the result before building. A single pass may leave a ridge ahead or low spots behind.

### Make lunar metal parts

One medium supply flight can carry the molten regolith cell, extruder and machine tool. Keep the hopper clear while the mining rover delivers the crates. Open **Production → Metals** to see the equipment and inventory.

1. Smelt 60 kg of sieve rejects. The oxygen plant draws from the same bin. Unstored oxygen vents. Keeping the bath hot draws power between batches.
2. Sinter a mold from 2 kg of Moon-made sinter feed. Cast 6.5 kg of Fe–Si into an ingot, extrude rod and machine a tie rod pair. A beam or post uses 11 kg of rod. Select the finished part under **Build → Structure**.
3. Import the electron-beam printer. Extrude two ingots into wire. Printing a wheel set takes 10 kg of wire and slows as the platen heats up. Select a worker and a parked mining rover to install the finished wheels at the hopper.
4. Use high-voltage electrolysis for aluminium. Extrude 2.7 kg and use 1 kg of sinter feed for insulators. Connect a visitor using the lunar conductors and imported plug and hose. You can also extend a remote reactor line by 100 m before laying it.

### Build a lunar solar array

Open **Production → Glass & fibre**. The example in [MODEL.md](../MODEL.md#glass22) uses one small flight for a kiln, evaporation source, one dopant pack, five controllers and five wiring kits.

1. Use slag from high-voltage electrolysis for clear glass. Check the Fe and Ti content if a batch fails the transmission threshold. Dark basalt glass from sieve rejects works for a front-surface mirror.
2. Draw fibre through the platinum-alloy nozzle and weave cloth. You can also make composite ties for **Build → Structure** or insulation for **Build → Power**.
3. In **Production → Vacuum coating**, refine silicon from the alloy before casting ingots. Load the dopant and combine the clear glass, cloth, metal, cable and imported parts. Give each tracking array room to turn and the builder a clear route home.
4. In **Power plan**, compare lunar generation with demand and check storage for the longest period of darkness. Three arrays can deliver 1 kW in sunlight. The heaters and other loads may still drain the battery. If base services lose full power, a radio command to reconnect other generators cannot get through. Use the same plan to aim a lunar mirror at the kiln or the ice site.

### Lunar controls and bench experiments

Open **Production flow** to build and test inductive sensors, latching relays, magnetic memory and saturable reactors. Choose **Try on Earth** to enter readings for a separate 120-second alignment test. The browser keeps the notebook separate from the mission and its score.

[Printable instructions in Japanese](experiments.html) · [Measurement limits](experiment-model.md) · [Core routes, controller comparisons and five contracts](../MODEL.md#controls25)

### Multiply workshops with a seed factory

Assign twelve Moon-made machines to a seed factory, a workshop that can build the equipment for another like it. In **Flow**, open **Seed factories** to give each workshop a single order, or set stock targets in priority order to keep it producing. **Seed factory growth** shows doubling times, delays and the mass of parts needed from Earth. A workshop starts nothing until you order it. To see how it works first, choose **Trial · seed factories** on the title screen. The guide in the panel lists things to try in any order and points to each control. [Four-workshop trial and assumptions (Japanese)](seed50.md) · [The trial and its guide (Japanese)](seed55.md)

### Lay a supply route

Choose **Build → Logistics** for a sintered road, freight rail, ropeway or pipeline. Feeders appear under **Build → Power**. Select the start, any intermediate points and the end on the ground or by coordinates. Review the grade, material list and estimated construction time. Free the site rover and a builder for the job. Once firing is complete you can recall the crew and resume later. The site rover is mining rover 01 until you pick another one with an arm under **Fleet**. A failed route shows the part it needs, and the same crew can repair it or take it up and bring the parts back to the store ([notes in Japanese](review58.md)).

For a first freight run, start at the dock. In **Fleet**, survey soil or ice near the far end and assign a mining rover. Select timed trips, full loads with a core card, or dispatch with a computer rack and a live link. Survey another patch when the first runs out. To send water back, leave ice in a transfer bin within 2 m of the pipe end and select **To base**. Watch pipe temperature, available power and tank space. If a fault trips a feeder, you can switch back to the dedicated pair manually.

[Model assumptions, five milestones and winter trials](../MODEL.md#logistics26)

### Build away from the base and launch cargo

**Separate frames.** Under **Build → Separate frame**, start a frame away from the lander. Rovers bring the parts and a builder and assemble one frame at a time. For a level frame, grade the ground and lay footings first. Add solar panels or batteries, then connect it to the base with a feeder.

**Mass driver.** Cargo goes into a fired shell, and a builder loads it onto the buried conveyor. A test shot brings the cargo back with the cart. For a real shot, first send the net and its robot to the landing point. The robot on site puts up the net and hauls each arrival to the depot. Choose the rail size with the first section. A [wider rail](driver72.md) (Japanese) can send 10 t in one shot.

[Who does what, step by step](ground61.md) (Japanese) · [Assumptions](../MODEL.md#ground61)

### Early power options

Open **Power plan** with **I** or the lightning button. Compare generation, consumption and stored energy over this session with the separate forecast. Select **Roll-out PV** and press **Deploy** on starter cell #0. The builder extends one of three cassettes 3 m north. The anchor rail stays open. Generation begins at full extension.

Under **Build → Menu → Power**, place a **Solar furnace mirror** with clear lines to the Sun and furnace. Pack a mirror and drive on your first flight or order the kit later. Its frame costs 12 kg of sinter feed and tracking draws 20 W. A **Heat block** takes 120 kg of sinter feed. Pick a sunny frame next to the equipment you want to keep warm. Extra prints may require additional hauls.

**Priorities & shifts** starts with every circuit set to Normal and Always. Use High to keep a load powered during a shortage or Day only to suspend it at night. **Outlook** estimates consumption, generation and charge through the next sunset with the current layout and schedule.

### Default controls

| Action | Input |
|---|---|
| Base view / Drive / Build | Home / G / Q |
| Pan | Left-drag the ground. WASD or arrows pan with nothing selected. Enable edge panning in Settings if desired. |
| Orbit or tilt / zoom | Middle-drag, Alt + left-drag or Alt + arrows / wheel |
| Touch | One finger pans. Two fingers rotate and zoom. Long-press for right-click. |
| Select / zoom to an object / drive | Left-click or press 1–9 for a rover outside Build / double-click / WASD or arrows with a rover selected |
| Plan a move | With a rover selected, left-click the ground and choose **Move here**, **Dig here** or **Cancel**. |
| Give an immediate order | Right-click soil, the hopper, the dock or a stranded rover to dig, unload, charge or help. |
| Start or stop digging / unload at the hopper | E / Z |
| All parts / rotate / find space | C / X / R |
| Position / place | Point and click, or use Previous / Next and the direction controls in Details, then press B. |
| Select a hotbar item in Build | 1–6. Defaults are frame, conveyor, coil winder, robot works, roll-out PV and heat block. |
| Assign the current part or equipment | In Build, press Shift + 1–6 or choose **Details → Bind to a number**, then tap a numbered slot. |
| Flow / Fleet / Earth / More | P / L / U / F |
| Search / Notices / Power plan | `/` / N / I |
| Map / Field guide / Long-term questions | M / K / O |
| Ask Mission Control | Y |
| Teleoperation / Sky & lights | T / V |
| Hide the HUD for a photo | H or **Hide HUD** in Sky & lights. Press H or tap the view to restore it. |
| Slower / faster | `[` / `]` or select 1×, 10×, 100×, 1,000× or 10,000× |
| Pause / resume | Space |
| Close the open window / Switch window | Press its key again / Press another window key (Flow, Fleet, Earth, More, Power, Notices, Search, Field guide, Build menu, Sky, Long-term questions) |
| Back / Pause menu | Esc goes back one level. With no windows or selection open, Esc opens the pause menu. |
| Language | J or **Settings → Language** |

Use **Settings → Key bindings** to select an action and press its new key. Occupied keys swap. Esc cancels. Numbers 1–6, arrows and teleoperation controls are fixed. Change **Text size** in Settings. Text size, bindings and hotbar slots are stored in this browser separately from the mission.

**Wear and communications.** Intro leaves wear and radio interruptions off. Standard enables wear and models driving delay. Open **More → Service** to check remaining life and assign another robot to a job. The standard load leaves just 3 kg of spare parts after the first local mining rover. Keep a robot available to bring tools or tow a failed mining rover. A rover bent by a collision or by landing debris is repaired by another robot from **Fleet**, using up to 20 kg of spares, on every setting.

Realistic also enables radio interruptions, space radiation, micrometeoroids, charged dust, electronics ageing and supply flight losses. The first flight is guaranteed. Open **Earth → Links & relay** to see the age of the downlink, pending commands and relay passes. Orders wait for contact. Turning off base power also cuts the link needed to switch it back on. Open **Notices → Incident & command records** to review failures and rejected orders.

To see the Magellanic Clouds, press **V** after landing, select **Cold trap**, then reopen **V** and choose **Zenith**. Give your eyes a few seconds to adapt. Choose **Earth** for a view toward the horizon, where terrain may block the sight line. Press **Home** to return to Base.

**Sky & lights** also controls adaptation speed, daylight limiting magnitude, bloom and photographic exposure. The base lights, headlights and work lamps draw real power. In shade, switching off a headlight slows driving and switching off a work lamp slows digging. A parked default mining rover away from the dock draws 60 W while you use its camera and another 15 W for each lighting circuit held on. Select **Linked** to run a lamp only when its drive or tool operates in shade.

At 1× everything runs in real time. The elapsed clock and countdowns always show time at 1×. Estimates before a job assume rated power. Countdown estimates change with the available power and cooling. Moving machinery can limit fast-forward speed, and the display shows when this happens. If a mining rover gets stuck, open **More** to retry.

Rover details include wheel slip and sinkage. Switch shadows off for lower GPU cost.

### Save and resume

The current mission is saved in this browser when local storage is available. Save format 40 imports versions 22–39 and leaves the original slots intact. It stores rover orders, construction plans, completed task counts, presented lines and the pending queue for Earth Control. Migrated saves start with zero completed task notices and recover recorded introductions and battery warnings where available. The browser retains your explicit fast-forward preferences.

Migration preserves the design, remaining charge and automatic charging preference from version 32, with an initial interior temperature of 293 K. It assigns existing vehicles the default hardware, preserves recorded charge (full if absent) from version 31 and preserves changes to the ground.

The save includes work on each route, loads in transit, transfer bins, pipe contents, temperatures and line faults. It also records core batches, component wear, calibration, connections, slag composition, glass temperature, consumables, panel and mirror wear, generator breakers and aiming. It retains lunar metals, thermal history, work in progress, fitted parts and cable extensions. It preserves control packets, observations, prediction errors, onboard stops, the mission, lights, selected rover camera, part condition, service orders, radio queue and event history.

Versions before 22 remain in their original slots and cannot be loaded. Keep the same path and browser to resume on the Moon. Choose **Quit game** in the pause menu to save and leave fullscreen before closing the tab. The simulation stops when the tab is hidden. There is no account, analytics, remote hardware connection or automatic upload.

### What does the Moon-made share measure?

The Moon-made share is the lunar material in commissioned frames, machines, mining rovers and paving divided by that material plus all dry mass imported for the base. Propellant, loose soil, unused lunar stock and visitors are excluded. The credit balance is separate. [MODEL.md](../MODEL.md) explains the assumptions about prices, process efficiencies, joint strength and the limits of the physical model.

## Building the first lifting rig

These steps apply to the development build after 0.10.0-beta.3. For automatic construction, choose **Launch settings → Intro → Automatic progress** for a new mission. Approve each shipment when asked, or enable **Allow automatic supply orders** to spend mission credits on workshop equipment, habitats and later expansions. Revert to individual approvals in the menu. Orders already placed remain active.

To build by hand, open **Building → Construction machinery**. Reserve level ground with a clear approach for the workbench and jig (56 kg of sintered feed). Make metal beams with the electrolysis furnace, extruder and lathe. Import the winch kit. Install the guide rails and winch, then raise the crosshead from below by inserting three pairs of 1 m posts. Fit the trolley and test the brake. Lift, hold and lower 30 kg before using the 24 kg hook.

The first 2 m bay takes 688 kg of feed. Deliver the parts in batches, including 0.5 m square roof and wall panels. Keep the bench and door approaches clear. Once a hangar is in service, return to the machinery menu for the 2 m feed bed. The automatic crew first drives a rover in, checks its tools and exits.

**View site** shows the original landing area. The first 23 jobs include 12 hangars, 6 shielded stores, a paved pad and 4 road sections. Five habitat sections and covers follow, then more solar film, vehicles and buildings as space and credits allow. Check the menu for an obstruction or a pending shipment if progress stops.

## From hangar to habitat

[Building walkthrough](build36.md) · [Screen comparisons](screens36.md) · [Excavation and tracks](surface36.md) · [Rover range and power](range36.md) (reports in Japanese)

Open **Build menu → Building** to place a hangar on the 1 m grid. Leave room at the entrance for the site rover (01 unless you choose another). Save a group of finished bays as a blueprint to reuse it. Under **More**, move imported chips and precision parts into a store with at least 8 cm of roof cover. Bring them back to the dock for servicing.

Under **Habitat**, place Earth-made rooms, passages and an airlock on 2 m centres. Choose the pressure before building. Close the hatches and start life support to inflate the rooms and test their seals. Add a supported roof over each bay and check the arrival list. Use **Walk in**, WASD and drag to explore, then press Esc to leave.

### Lunar iron, underground rooms and Earth computing

Choose **Lunar shell & underground** to compare imported fabric with a welded iron shell. Make sheet on the Moon and import hatches, seals and any windows. Preheat with the inlet closed, admit gas and check for leaks. A separate proof test uses extra gas at 125% of nominal pressure.

For a buried store choose **Cut and cover**. Transfer chips under **More → Chips & precision parts**. For a horizontal gallery, start with an airlock on a slope. Check the roof load, choose whether to drill a pilot bore or install shoring, then extend uphill at the same floor level. Keep the surface radiator supplied. The checklist for stays over 30 days recommends 2 m of cover or underground quarters.

Under **More → Three control layers**, fit chips, request a plan and decide whether to cache it on the Moon. One chip saves imports but pauses the procedure during a blackout. Two keep the accepted plan running.

See the [control reference](controls42.md), [operator scripts and recordings](voice-todo.md) and [slide warnings](slide42.md) for details in Japanese.

### Residents, investigations and spacewalks

Use **More → Residents & safety** to plan a crew flight. Check supply valves, stores, the airlock and shielding before placing an order. The checklist is advisory. Under **Safety**, inspect each room, choose a refuge during particle alerts and monitor the crew’s exposure. Intro records warnings, Standard allows injuries, and Realistic permits fatalities. Review the findings under **Reports** and verify corrective actions before resuming crew flights. Choose **Robots only** in launch details or disable residents in Settings after the crew leave.

Under **Spacewalk**, complete prebreathing and command the exit. Delegate a task or use first person, with WASD to walk, drag to look, V for the visor and R to return. Leaving the view keeps the crew member outside. In stereo preview, read the wrist display. In WebXR, press the right stick to see suit details on the visor. Low reserves trigger a warning even with the list closed. [Model assumptions, example reports and test campaigns](../MODEL.md#crew28) are in Japanese.

## Ground survey and power lines

Choose **Visits and VR → Survey the ground with worm robots**. The trial uses rough terrain and leaves the mission save intact. Use the detailed controls and let the clock run for commands to reach the Moon.

1. Tap opposite corners of an area 20–200 m across and send one or more trains. Hatching marks unknown ground. Slip readings require physical contact. Select a surveyed area and place a tower at a suggested site or on measured ground. It reports visible changes hourly. A relay may restore contact in a radio shadow.
2. Choose **View in 3D** to follow a machine. In the trial you can fail a car. The service robot recovers detached cars and supplies replacements. Under **Build a survey car on the Moon**, an idle service arm at base uses 3 kg of plate and one imported drive kit to assemble a trailing car in 30 minutes.
3. In **Routes and power**, select **Survey the east test line · 20 m** and wait for both passes. A strip can also be used for road and rail estimates. Unknown cross sections withhold the rock count and cut and fill estimates.
4. Selecting a cable method reserves the equipment and starts construction. Surface cable is fast. Poles add relays and sensors. Burial takes more power and time to move the soil. Two poles on the test line take about 1 h 57 min at rated power. The terminal supplies survey units within 4 m.
5. Once connected, **Simulate a break**. Watch the power drop and the service robot respond. Repairs need communication, access, energy, 2 kg of parts and 10 minutes on site. **Pause service** cancels the request.
6. Under **Laser backup**, select a receiver. Wired power takes priority. Terrain or crossing traffic interrupts the beam. Choose **Stop laser** to disarm it.

**Survey from base to ice** starts a longer survey. If the train loses contact again after relay placement, choose **Back up and try a detour**. It avoids the last failed contact and stops again on losing the link. Close gaps in coverage and revise steep routes before approving work. Automatic construction of the entire transport corridor is still pending.
