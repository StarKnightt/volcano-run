![Rescue helicopter and volcanic lightning over the crater](checks/round-4/hero.png)

<p align="center">
  <a href="https://buymeacoffee.com/prasenx"><img src="https://raw.githubusercontent.com/StarKnightt/StarKnightt/main/assets/support/bmc-button.png" alt="Buy me a coffee" height="44"></a>&nbsp;&nbsp;<a href="https://github.com/sponsors/StarKnightt"><img src="https://raw.githubusercontent.com/StarKnightt/StarKnightt/main/assets/support/github-sponsor.svg" alt="Sponsor on GitHub" height="44"></a>
</p>

# Volcano Run

Fly a rescue helicopter across an erupting caldera at night. Clear three checkpoints, get out of the ash before the engine quits, and land on Ridge 09 at first light.

**[Play in your browser](https://starknightt.github.io/volcano-run/)** · [Run locally](#start)

## Start

Use Node.js 22.19 or a compatible newer release, npm and a desktop browser with hardware-accelerated WebGL 2. The eruption contains flashing light.

```sh
npm ci
npm run dev
```

Open the URL Vite prints. The first movement key starts the run. Press a control or click to enable sound. For a portable copy, run `npm run build` and open `dist/index.html`. The single HTML file contains the game, including the sound generator.

| Input | Action |
| --- | --- |
| W / S | Fly forward / brake and reverse |
| A / D | Turn left / right |
| Space / Shift | Climb / descend |
| C | Switch between chase and cockpit |
| Mouse | Click to look around, Esc to release |
| R or click after a crash | Restart at the last checkpoint |
| R after landing | Start a fresh run |

## Fly the route

Follow the mint pillar and fly through the glowing ring. The upper-left panel shows horizontal distance and the climb or descent to the centre. A mint arrow points toward an off-screen target, even during mouse look. A two-note chime, a brief flash and a cleared message confirm each save. If you miss, turn back through the same ring.

1. **Lava valley** (22 m radius). Climb about 23 m from launch to reach a height of 170 m. Ease off W as you reach the ring. The lava is only about 13 m below your skids at the centre. Climb if the heat meter rises.
2. **Crater rim** (33 m radius). Hold Space and pulse W on the climb to 375 m. Build speed again as you reach the rim. Watch for the orange bomb marker and change speed, height or heading when it appears. Within 560 m of the vent, some rocks head for where you will be if you keep flying straight.
3. **Far slope** (40 m radius). Turn right toward the beacon through the ash. Keep moving and clear the far rim before descending toward 358 m. A full ash meter cuts power. Steer out while autorotating and the engine relights below 67% ash.
4. **Ridge 09**. Once all three rings are clear, line up with the H and release forward thrust early. Aim for under 30 km/h and tap Shift to keep your descent below 5 m/s. A soft touchdown inside the marked pad stops the clock.

**Flight limits.** The rescue zone narrows to 340 m across at the vent. Stay near the route and below the **410 m ceiling**. The instrument strip shows your height against this ceiling and your clearance above terrain (AGL) separately. If you stray out or climb too high, turn back or descend immediately. Return inside both limits within four seconds or the engine fails and the game records a death. Press R or click to restart at the last cleared ring, or at launch if you haven't cleared one.

Use [HUD-free flight](http://localhost:5173/?hud=0) or the [fixed hero camera](http://localhost:5173/?hud=0&cam=hero). The other camera names are `wide`, `cockpit`, `lava`, `ash` and `dawn`.

## How it works

The flight model updates at 120 Hz in play. Thrust, lift and yaw take time to settle. The helicopter banks with turn rate and forward speed. The terrain generator and collision model share a seeded height field and a map of lava channels. Animated, distorted noise breaks the cooling surface into dark plates with orange seams. A separate volume pass integrates moving ash against scene depth. The plume has a matching gameplay envelope for ash intake.

The helicopter, instruments, rotor wash, deck and terrain are generated with Three.js. Lightning lights the cloud and ground in pulses. The sound generator mixes blade pulses, turbine harmonics, filtered noise, warning tones and delayed thunder. The film uses the same generator to produce a 48 kHz soundtrack.

## Verify or record

`npm test` checks gate crossings, route limits, hazards, recovery, restarts and audio. It compares forward-only and careful keyboard runs at 20 launch times without a browser. The remaining commands use a running dev server at http://localhost:5173 and installed Chrome. Build first for the standalone test.

| Command | Result |
| --- | --- |
| `node tools/smoke.mjs` | Exercises keyboard controls, crash, click restart and the standalone file |
| `node tools/hud.mjs` | Flies the standalone game to touchdown and saves five viewport captures in `.work/hud` |
| `node tools/perf.mjs --live-only` | Measures 1080p chase and cockpit frame rates. Omit the flag to also benchmark the scripted film route |
| `npm run shots -- .work/stills` | Captures the six fixed views without the HUD |
| `node tools/preview.mjs` | Samples the film's camera cuts in `.work/filmstrip` |
| `npm run film` | Replaces `media/volcano-run.mp4` with a new recording |

The film controller keeps the original route and uses the same flight physics. It lands without deaths at 66.8 seconds. The shot holds through 71.32 seconds. Each frame is drawn at 3840 × 2160, downsampled to 1920 × 1080 and encoded at 60 fps using WebCodecs. The recorder checks for another FFmpeg process before starting and measures bitrate before muxing. Windows x64 FFmpeg and FFprobe are optional npm dependencies. On other platforms, install both on the executable path. The included H.264 recording is about 363 MB and has a measured video rate of 40.47 Mbps.

## Visual review

The independent critic reviewed [four rounds](PROGRESS.md) of stills against 25 photographs. The final review had zero major findings. The [world-taste report](checks/proof/report.md), [contact sheet](checks/proof/contact-sheet.png) and [quarter-speed strip](checks/proof/motion.jpg) document the check. Distant ridges remain smoother than the photos, and the night palette has lower contrast in the wide shot. The finer cockpit and projectile details show some aliasing.

| Opening frame | Galunggung lightning reference by R. Hadian, USGS, public domain |
| --- | --- |
| ![Opening frame](checks/round-4/hero.png) | ![Lightning at Galunggung](refs/hero/02-galunggung.jpg) |

## Credits

- [Three.js](https://threejs.org/) supplies the renderer and geometry tools. All models, textures, sky and sounds are generated in code.
- [World-taste](https://github.com/StarKnightt/world-taste) by Prasenjit Nayak provided the starting kit, seeded noise helpers, camera hook and browser checker. The [MIT license](src/LICENSE-world-taste) covers the included kit code.
- See the [photo credits](refs/CREDITS.md) for individual Wikimedia Commons sources, authors and licenses, and [camera notes](refs/OBSERVATIONS.md) for how they informed the scene. The photos are for comparison only and stay out of the game and film.
- The original brief is preserved in [PROMPT.md](PROMPT.md).
