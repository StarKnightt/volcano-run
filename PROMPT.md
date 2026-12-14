# Volcano Run — goal

Build a photoreal, playable browser game in three.js: you fly a rescue helicopter at night through the ash plume of an erupting volcano, past rivers of glowing lava, and land on a helipad on the far ridge.

End state (the goal is met only when ALL are true):
- Runs from `npm run dev`, 60 fps on an RTX 4060 at 1080p, no console errors.
- The helicopter flies with simple, learnable controls: W/S forward/back, A/D turn, Space climb, Shift descend, C to switch between the chase camera and the cockpit camera. It banks into turns, the rotor wash kicks up ash and dust near the ground, and it feels heavy, not floaty.
- The volcano looks real at night: a glowing crater, lava fountains, slow rivers of lava with a dark cooling crust that cracks to show bright orange underneath, rising ash columns, falling ash, embers drifting in the air, heat haze over the lava.
- Volcanic lightning (a real phenomenon): forks of lightning inside the ash cloud that light the whole plume and the landscape for a moment. Thunder follows with a delay.
- The player can die, and passing takes real effort (a first-time player should usually crash at least once):
  - Lava bombs: glowing rocks thrown from the crater on arcing paths with visible trails. A direct hit destroys the helicopter.
  - Ash: flying inside thick ash builds up an engine-ash meter. When it fills, the engine flames out and the helicopter autorotates down; the player can recover if they get out of the ash in time.
  - Heat: hovering low over lava overheats the engine. Touching lava or terrain at speed is a crash.
  - Every danger is telegraphed (glowing trails, a warning tone, a meter on screen), so deaths feel fair, never random.
  - Three checkpoints along the route. On death, a short crash beat, then restart at the last checkpoint with R or a click. A small death counter on screen.
- Reaching the helipad ends the run: the ash thins, the sky clears, first light breaks over the ridge, and the screen shows the time and the number of deaths.
- A clean HUD: altitude, speed, engine-ash meter, heat warning, checkpoint marker. `?hud=0` hides it.
- Audio: rotor thump, engine whine, wind, rumble of the eruption, lava hiss, delayed thunder, and a calm dawn at the end. All sound synthesized in code.
- A 60-75 s cinematic recording at 1080p60 in `media/`, made with a scripted autopilot that flies a clean run and never dies. Frame 0 is already a strong shot: the helicopter silhouetted against the erupting crater with volcanic lightning in the plume, no black start. Rendered at 2x supersample, encoded at 40-50 Mbps.

Method:
1. Use the world-taste skill. Download real reference photos into `refs/` before building, with a credits file: volcanic lightning, erupting volcanoes at night, lava rivers and lava fountains, ash plumes, helicopters flying near volcanoes, and the look of a dawn sky after an eruption.
2. After each major pass, take screenshots from 6 fixed viewpoints into `checks/round-N/` (hero, wide, cockpit, lava close-up, ash/lightning, helipad at dawn).
3. Critic: a separate sub-agent compares each screenshot against the reference photos and lists what reads fake, as MAJOR or minor. It never edits code.
4. Fix every MAJOR, then repeat. Stop when the critic finds 0 MAJOR issues or after 5 rounds, whichever comes first.
5. Playtest the difficulty with automated runs: confirm each danger can kill, each checkpoint restarts correctly, and a careful human-like route can pass.
6. Write README.md (play link placeholder, controls, how it works, credits for any CC0 textures or photos used) and PROMPT.md (this goal, verbatim). Commit with the repo's local git config. Do not push.

Rules:
- No imported 3D models. The helicopter, volcano, terrain, lava and helipad are generated in three.js. CC0 textures and a sky panorama are allowed; list them in the credits.
- Write progress to PROGRESS.md after each round so the work can resume if the PC shuts down.
- Before rendering the final film, check that no other ffmpeg render is running on the GPU.
