# Lunar Robot Factory Simulator

**The realer the game, the nearer the Moon.**

Land one factory. Build the machines that build the next one.

[日本語](README.ja.md) · **0.10.0-beta.3** · [Player guide](docs/manual.md) · [World model and assumptions](MODEL.md) · [Contributing](CONTRIBUTING.md)

![A developed base: lander, rovers, production line and the build bar](docs/images/base-en.jpg)

A factory-automation game for the browser, built on a simulation of the lunar surface. You give orders from Earth. Robots dig soil by the kilogram, sinter it into parts and add machines until the base can grow on its own. The Sun crosses the sky over a 29.5-day cycle, and power, heat and structural loads follow from it. If a base is not level, it tilts. If a rail carries too much, it breaks.

[Watch 9 minutes of gameplay](https://youtu.be/GLPIRgTk2Vc) (YouTube)

| Descent | Lunar night | Asteroid Ryugu |
|---|---|---|
| ![The lander firing its engines just above the ground](docs/images/landing.jpg) | ![Landers under a cable at night, with Earth in the sky](docs/images/night.jpg) | ![A mining robot anchored among the boulders of Ryugu](docs/images/ryugu.jpg) |

## Play

1. [Download the game](https://github.com/piperendervt-glitch/lunar-robot-factory-simulator/releases/download/v0.10.0-beta.3/LunarRobotFactorySimulator.html), one HTML file of about 104 MB.
2. Open the file in Chrome on a computer. There is nothing to install, no account, and the game makes no network requests.
3. Choose **New game**. To use Cinematic from liftoff, choose **Launch settings → Cinematic → Start game**.

The 3D view needs WebGL 2 with HDR. Without them the game explains why and shows a 2D map. Ray tracing in the **Photoreal** setting also needs WebGPU. The game measures your computer on the first launch and picks a graphics setting. It speaks and reads in English or Japanese.

**Your first minutes on the Moon**

- Left-click a mining rover, then right-click the soil to dig.
- Right-click the hopper to unload.
- Select the sieve and switch it on. It separates the fine grains that the kiln sinters into parts.
- Later, open **Power → Solar park** to compare shadows and build [rows of 34 m tracking arrays](docs/park67.md).
- Open **Heavy equipment** to [build a 200 kW workshop, assemble an excavator and move soil](docs/heavy68.md). Check forward and rear clearance and the turning circle before moving.
- The same desk builds a [25 m crane, a six-legged carrier and a paving machine](docs/heavy69.md). The crane really tips over when its soil box is too light for the load.
- Fire a 54 m pad and book [landers that bring 20 t each](docs/heavy70.md). Build a propellant plant, pad lamps and a control tower. On bare soil the exhaust throws 1.4 t of grit at your base.
- Let robots build [homes of NASA’s reference size](docs/heavy71.md), then print a 3 m shell of fired soil over them. Thirty days of good air come first, then a pressurised rover fetches the crew.
- Choose a [wider mass driver](docs/driver72.md). A 2.8 m bore throws 10 t to escape speed in one shell. Too few supports and the rail really breaks.
- Order a [fission plant of 20, 40 or 100 kW](docs/nuclear80.md) that runs through the night. Its shield covers one sector only, so point it at your base.
- Try [fusion](docs/fusion81.md) as it stands today: a laboratory that only uses power. A power plant is there as a hypothesis, off until you choose it, with a mill that bakes helium-3 out of soil.
- See how [low sunlight reveals lunar soil, tracks and stones](docs/photo71.md) in the ground rendering comparison.
- [Moon dust, footprints and glare](docs/photo74.md) compares ground detail, film response and rendering times across quality settings.
- [Thermal blankets and exterior panels](docs/photo75.md) compares lander and building materials, visibility in shadow and rendering costs.
- [The spacesuit up close](docs/suit82.md) shows the helmet, gold visor, sewn cloth, gloves and dust, with the old suit beside the new one. [Its wear and dirt](docs/suit83.md) stay on the suit, and fresh dust builds up on a spacewalk. [The helmet](docs/suit84.md) has a working visor arm, a double shell, a riveted neck ring and a face behind the gold.
- On a [VR spacewalk](docs/walk86.md), press the left stick to switch between Stick, Walk in the room and Swing your arms. You can still use the stick to move in all three modes.
- [Tour the base about 13 years from now](docs/future72.md) from the title screen. The construction estimate reaches 13 years and 4 months with the two glass greenhouses. Choose one of four starting points on screen or in VR. The tour leaves your saved mission unchanged.
- [Walk through that base yourself](docs/visit87.md) from "VR trial" on the title screen or with `start-vr-trial.cmd`: leave the airlock, ride the car, follow a spoken tour, go inside a home, the control room, the oxygen plant and the greenhouses, and choose the day to see (details in Japanese). Start it with `start-vr-trial-record.cmd` to [keep your movements and microphone on this PC](docs/record88.md).
- [Arrive at that base by crew shuttle](docs/arrival96.md) from the same page of the title screen or with `start-vr-arrival.cmd`: watch the Moon from your window seat for the last two minutes, leave through the movable bridge, and walk where you like, with no guide (details in Japanese).

**Challenges** on the title screen offers [ten problems](docs/manual.md#challenges) that start from a base in the middle of its work.

**Earth test yard** on the title screen drives a small rover under [the weather and soils of Earth](docs/earth90.md), ready to be compared with a real one. You can also [drive over a delayed link and feed test results back](docs/rover91.md), so far with a calculated stand-in.

Press **Leave it to us**, bottom left, and pick a whole job. To set every machine and figure yourself, switch to **Detailed** next to it. Not sure what to do next? Press **Ask Mission Control** (Y). The [player guide](docs/manual.md) covers everything else, from metal parts and solar cells to crews, seed factories and Ryugu.

## What is real and what is assumed

This is a game in development, not an engineering tool.

- **Measured data**: the south-pole terrain comes from NASA’s LRO / LOLA survey at 20 m, the shape of Ryugu from Hayabusa2, and the stars from the Yale catalogue.
- **Calculated**: gravity, wheel slip, sunlight, power, heat, structural loads and orbits. `tests/physics.mjs` checks them against values worked out by hand.
- **Assumed**: prices, process efficiencies, joint strength, detail finer than the survey, and the amount of ice. [MODEL.md](MODEL.md) lists each assumption with its source (partly in Japanese).
- **Not yet checked**: VR, and the breath from its microphone, have been tested with a simulated headset only, not on real hardware.

Most development notes in [docs](docs/README.md) are in Japanese.

## Build from source

Use Node.js 24.

```sh
npm ci
npm run build    # writes play/LunarRobotFactorySimulator.html
npm test         # everything, well over 15 minutes
```

The built page is not in the repository, only in the [Releases](https://github.com/piperendervt-glitch/lunar-robot-factory-simulator/releases). The `start-vr-*.cmd` files and `node serve-vr.mjs` build it by themselves when it is missing or older than the source, which takes about half a minute.

**Developer mode** lets you mark a problem on the Moon with a mouse or a Quest 3 controller. It opens a copy of the mission with unlimited suit supplies. Run `start-vr-debug.cmd` on Windows or `node serve-vr.mjs 8089 --debug` and open [the local page](http://127.0.0.1:8089/#debug). Each tag includes a picture and the world at that moment. Start with `debug-reports/REPORT.md`. The [instructions in Japanese](docs/debug66.md) also cover browser storage and the command-line reader.

**System tests** start from debug saves and show the steps and what to look for beside the game. Run `start-checks.cmd` on Windows or `node serve-vr.mjs 8131 --checks`. The saves stay on your computer in `private/debug-saves/` and are not in the repository. The texts of the tests are in Japanese, as are the [instructions](docs/checks96.md).

**New to the code?** The [code guide](docs/code-guide.md) says where to start reading, how the physics models work, what each file does and which tests to run. `npm run validate` runs the separate [contact study](validation/README.md).

For the end-to-end browser test with Python Playwright, set `PW_CHANNEL=chrome` and run `python tests/browser.py`. For the optional Windows x64 launcher, run `./win/build.ps1` in PowerShell with Zig 0.13 on PATH, and keep the launcher and the game HTML together.

Bug reports, ideas and pull requests are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md).

## License

[Surface scans and lunar samples](docs/scan.md) include CC0 textures from ambientCG and public-domain Apollo 16 data from NASA Astromaterials 3D.

The [MIT License](LICENSE) covers the code, images and documents except the scans, lunar samples and **audio**. The music, sound effects and voices in `src/audio`, also embedded in the game HTML, were made with ElevenLabs. You may share them as part of this game, but not extract them for other uses. See [src/audio/LICENSE.txt](src/audio/LICENSE.txt), and [THIRD-PARTY.txt](THIRD-PARTY.txt) for Three.js and the survey data.
