# Volcano Run

The review stops at zero MAJOR issues or five rounds. The six fixed views are hero, wide, cockpit, lava, ash and dawn. Each review uses a separate image-only critic and the photos in refs/.

## Round 1 · 8 MAJOR

Saved the six [first renders](checks/round-1/) from Chrome on the RTX 4060. The terrain, atmospheric pass, aircraft, instruments, eruption, pad and flight simulation are in place. The controller completed a 66.8 s landing without deaths.

The critic found eight distinct issues across the views.

1. Hero aircraft paint, windows and frozen rotor read as a toy.
2. Thin lightning forks turn into dotted lines or loops.
3. The plume is translucent with a visible diagonal pattern and weak billows.
4. The bright, evenly spaced projectiles have beaded tails.
5. Spiky slopes and scattered dark rocks break the sense of scale.
6. Bright banks look like flames instead of narrow breaks in a dark crust.
7. Repeated gauges and lights look flat and the centre pillar blocks the vent.
8. The landing site lacks contact and long shadows.

Next pass covers all eight, including cloud density, lightning coverage, crust, slope frequencies, glass, rotor exposure, instrument variety and low sun shadows. Also finish live controls, audio, automated playtests and film tooling. Reproduce with npm install, npm run dev and node tools/check.mjs checks/round-2.
## Round 2 · 4 MAJOR

Saved [second renders](checks/round-2/). Changed the ridge envelope and boulder distribution, broke the hot banks into seams, thickened the ash, reduced ray jitter, narrowed the fountain, adjusted branch thickness and bomb trails, and added rotor sweep, glass, a varied instrument layout and directional pad shadows. The terrain change preserves a 66.8 s zero-death landing.

The critic cleared the terrain, plume, lava and dawn shadow issues. Four remain. Reflected glass looks like a silver band over flat red panels. Lightning loops and sits above the ash. Bright comets form a ring, with faceted heads and segmented tails. The cockpit still looks printed. Minor issues include sky bands, the pad halo and crowded dial numbers.

Next pass changes the rendering approach for all four remaining issues, then captures checks/round-3/. Live control integration and automated verification continue alongside the visual passes.
## Round 3 · 1 MAJOR

[Third renders](checks/round-3/) added shaped rear panels, darker glass, environmental reflections, raised bezels and switch hardware. Replaced bead meshes with diffuse ballistic particles and rebuilt the fork generator. The critic cleared aircraft, projectiles and cockpit. The remaining MAJOR is a dark line where faint lightning tips cross bright ash in hero and ash. Minor issues include sky bands, window reflections, gauge lettering, pad halo, faceted rock and stair steps at the vent.

Automated playtests pass five lethal outcomes, recovery, three restarts through to victory, a 150 ms keyboard controller and the film route. An initial live 1080p RTX 4060 test averaged 200 fps in chase and 185 in cockpit. A 30-frame preview showed the descent needs a wider shot to keep the landing target visible. Next, change how lightning and smoke combine, refine the descent camera, review round 4 and recheck performance.
## Round 4 · 0 MAJOR · visual stop rule met

[Fourth renders](checks/round-4/) use additive lightning with no depth writes, so faint branches brighten smoke instead of cutting dark lines into it. Also adjusted the volcano spray, sky, pad contact and film approach. The image-only critic found zero MAJOR issues. Stop visual iterations here.

Remaining minor differences from photographs include similar reflections across cabin windows, door seam aliasing, soft plume contours, a narrow fountain, occasional beading and square sparks, angular terrain and rim edges, smooth far ridges, soft instrument text and repeated switches. These are visible especially in still enlargements. Keep the reviewed scene and proceed with final performance, recording, documentation and commit.
## Delivery checks

- Final RTX 4060 run in Chrome at 1920 × 1080 averaged 200.4 fps in live chase and 168.3 fps in live cockpit. Replaying all 4,279 scripted frames at display speed averaged 196.7 fps with 5.1 ms at the 95th percentile. Three checkpoints, a successful landing and no deaths. The [browser report](checks/proof/report.md) has no must-fix items. No console errors, page errors or failed requests.
- The first standalone build exposed Chrome's audio worklet loading failure on a local file. Embedded the worklet as a data URL, rebuilt and reran both live and standalone keyboard checks successfully. The smoke test includes banking, climbing, reverse, camera switching, dying, clicking to restart and the hidden HUD.
- The simple forward-only run crashed into terrain after 12.47 seconds. The careful keyboard simulation completed the run in 66.9 seconds. Hazard, warning, recovery and restart checks pass with npm test. No external first-time players took part.
- Checked the process list and NVIDIA encoder load before rendering. No competing FFmpeg process, 0% encoder use. The third hardware encode met the measured target after two undershoots. The [film](media/volcano-run.mp4) was drawn at 3840 × 2160. FFprobe confirms H.264 at 1920 × 1080, 60 fps, 40.47 Mbps video, 71.316667 seconds and 48 kHz AAC. Decoded and inspected the full timeline, opening lightning and final touchdown. Audio peaks at −2.6 dB.
- README and reference credits are ready. PROMPT.md is byte-identical to GOAL.md. Local commit only.

## Mouse look

Click to orbit in chase or look around the cockpit. The view eases back after 1.5 seconds of inactivity. Keyboard flight still works if the browser denies pointer lock. Chrome on the RTX 4060 averaged 200.0 fps in chase and 184.3 fps in cockpit with the pointer locked at 1080p.

## Gameplay fixes

The three rings now cross a low lava channel, the western crater rim and the far slope. Each save requires crossing the lit ring in order. The pillar fades, two notes sound and the HUD confirms the save. Guidance follows the camera during mouse look. The rescue zone narrows to 340 m across at the vent. Flying outside the zone or above 410 m starts a four-second countdown. Rocks launched within 560 m of the helicopter lead its path, with at least 0.8 seconds of warning before a lethal impact.

- `npm test` passed. With an immediate start the forward-only bot hit lava at 12.63 s (one death). The careful bot changed keys every 150 ms, cleared all three rings and landed at 64.50 s (zero deaths). Across 20 starts spaced one second apart in the eruption cycle, first-attempt deaths were 20 for the forward-only bot and 3 for the careful bot. All three retries landed. These are automated playtests.
- Tested off-centre misses, skipped gates, a wide bypass, both countdowns, returning in time, engine failure and restarts from every checkpoint. Both ash flameout and recovery occurred from a clean engine. The moving-target test confirmed a warning before impact.
- `npm run build` and `node tools/smoke.mjs` passed, including pointer lock, keyboard controls, click restart and `?hud=0`. Chrome ran the rebuilt `dist/index.html` from a local file. Both limit warnings counted down to one death each and R restarted the flight.
- `node tools/hud.mjs checks/gameplay` flew the local file through touchdown. Inspected [1280 × 720](checks/gameplay/1280x720.jpg), [1366 × 768](checks/gameplay/1366x768.jpg), [1855 × 936](checks/gameplay/1855x936.jpg), [1920 × 1080](checks/gameplay/1920x1080.jpg) and [2560 × 1440](checks/gameplay/2560x1440.jpg). Altitude, speed and the rest of the instrument strip fit in every capture. The third beacon stays visible through dense ash.
- `node tools/perf.mjs --live-only` averaged 200.5 fps in chase and 162.3 fps in cockpit at 1920 × 1080 in Chrome on the RTX 4060. Chase frame time at the 95th percentile was 5.1 ms. Compared all six fixed views against the previous build. Framing matched and the largest channel difference was 2 out of 255. The original film and its route are unchanged.
