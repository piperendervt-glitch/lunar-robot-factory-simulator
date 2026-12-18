# Lunar Robot Factory Simulator

**Land one factory. Build the machines that build the next one.**

[日本語](README.ja.md) · **0.9.0-beta.1** · [MIT](LICENSE) · [Simulation notes](MODEL.md) · [Independent contact study](validation/README.md)

## Play offline

[Download the single-file game](https://github.com/piperendervt-glitch/lunar-robot-factory-simulator/raw/refs/heads/main/play/LunarRobotFactorySimulator.html). Save the HTML and open it locally in Chrome or Edge with WebGL 2. You can also download the repository ZIP, extract it and open `play/LunarRobotFactorySimulator.html`. No server or install is necessary. If the browser displays code, save the file with its .html extension. English is the default. The 日本語 button switches languages.

Your lander folds down into a workshop. One collector and two rail builders need to make a fourth robot before your lunar factory can expand. Incoming capsules are scarce. Decide between expanding the track, placing a production module or leaving enough room to get past it.

### First shift

1. Select a gold beacon or **Collect nearest**. Press **Return & unload** to deliver to the blue intake. The refinery turns 2 raw into 1 feed. Repeat as needed. Three trips usually cover the tutorial.
2. Open **Build**. Pick a frame, select a face and a height, then **Print & join**. Try +X at 1 m, 1 m and 0.5 m. The third site rises above the base plane. **Suggest** previews a valid step without committing. Builder A or B returns to the common printer to restock.
3. Place the conveyor, coil winder and robot works on three free cells. Start at the far end. A module blocks passage. You can detach equipment, reclaim the parts and go around it.
4. Keep 2 feed for your first automatic collector. Unlock the full module catalogue, new cargo flights, solar panels, a battery, AI, He-3 processing, power generation and tourism. Open **Industry** to commission further rovers and order precision cores. New rovers collect automatically.
5. Experiment with a roof. Build a branch beside the machines. Add a 1.5 m column with +Z and extend a 0.5 m frame horizontally over a machine. An unbraced long arm can tip the lander. Add feet by building down where the terrain allows.

| Action | Input |
|---|---|
| Drive or send collector | WASD, arrows, touch stick in Rover view, click a capsule or the southern ground |
| Pick up or return | E or the highlighted action |
| Switch view | 1 Rover, 2 Base, 3 Build |
| Orbit / range | Drag / wheel or pinch |
| Pick frame / print | Click a cell or browse with ‹ ›, then B |
| Suggest / industry | R / F |
| Pause / settings | Space / Esc |
| Language | J or the language button |

Click the speed indicator for 1×, 2× and 4×. Switch shadows off for lower GPU cost. The current mission is saved in this browser when local storage is available. Keep the same path and browser to resume. **Save & pause** before closing the tab. The simulation stops when the tab is hidden. There is no account, analytics, remote hardware connection or automatic upload.

### Development

Use Node.js 22 or 24 and npm. The shipped HTML includes all required assets. To work on the code, run the following commands at the repository root.

```sh
npm ci
npm test
npm run validate
npm run build
```

`src/sim.mjs` runs independently of WebGL at 30 Hz. `src/view.mjs` renders the state, `src/hardware.mjs` generates the assemblies and `src/game.mjs` handles inputs and the tutorial. For the optional Windows x64 launcher, use PowerShell with Zig 0.13 on PATH and run `./win/build.ps1`. Keep the launcher and the game HTML together. The launcher uses the browser on the computer.

### What the score means

A completed robot earns 50 points. Each simulated He-3 shipment adds 250 points and 90 credits, accelerates supply and contributes 0.025 percentage points to a fictional, uncapped Earth indicator. This is an experimental game. The scripted landing, interplanetary shipping, electricity share, costs and productivity are assumptions. See [model boundaries](MODEL.md) before interpreting a result.

Forks and improvements are welcome. Please include a repeatable test for changes to the simulation and explain any adjustments to the scoring assumptions. Original code and generated assets are provided under MIT. See [third-party notices](THIRD-PARTY.txt) for Three.js.

For an optional end-to-end browser test, install Python Playwright with Chromium and run `python tests/browser.py`. It opens the release HTML in a fresh temporary browser context. It collects three loads, prints the first factory, checks a supply flight and reloads the saved mission.
