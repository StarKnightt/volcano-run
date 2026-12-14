# world-check report

- URL: http://localhost:5173/?hud=0
- Renderer: ANGLE (NVIDIA, NVIDIA GeForce RTX 4060 (0x00002808) Direct3D11 vs_5_0 ps_5_0, D3D11)
- FPS: 200 (p95 frame 5 ms)
- Cameras: hero, wide, cockpit, lava, ash, dawn
- References: 25

## Must fix
- Nothing.

## Look at these
- [hero] Flatter than the references (contrast 0.111 vs 0.188).
- [wide] Low contrast (0.062). Usually flat, even lighting with no clear sun.
- [wide] Darker than the references (0.189 vs 0.346).
- [wide] Flatter than the references (contrast 0.062 vs 0.188).
- [cockpit] Darker than the references (0.186 vs 0.346).
- [cockpit] Flatter than the references (contrast 0.128 vs 0.188).
- [lava] Darker than the references (0.191 vs 0.346).
- [lava] More saturated than the references (0.542 vs 0.356).
- [ash] Flatter than the references (contrast 0.122 vs 0.188).
- [dawn] Less saturated than the references (0.175 vs 0.356).

## Next

Open contact-sheet.png. Put each shot next to the closest reference and go through the slop list in SKILL.md.
Write down every difference you can name (light direction, shadow color, fog density, grass color, scale), fix the biggest one, and run world-check again.
The numbers above catch broken renders. Your eyes catch slop. Use both.
