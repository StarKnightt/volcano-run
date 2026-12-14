import { createNoise, smoothstep as smooth, lerp } from './core.js'
const { noise2: n, fbm, ridged } = createNoise(3307)
export const pad = [135, 166, -1090]
// Vertical discs facing down the valley (+Z). The pad is a landing, not a fourth gate.
export const gates = [[-105, 170, 515], [-105, 375, 65], [45, 358, -380], pad]
export const radii = [22, 33, 40]
export const start = [-155, 147, 1050]
export const ceiling = 410
export const grace = 4
// Wide approaches at launch and Ridge 09 narrow to a 340 m crossing over the vent.
export function inZone(x, z) {
  const width = Math.min(440, 170 + Math.max(0, Math.abs(z) - 140) * 0.6)
  return Math.abs(z) <= 1230 && Math.abs(x) <= width
}
const cuts = [
  [-0.35, 18, 1020],
  [0.08, 32, 1320],
  [0.39, 13, 690],
  [1.17, 21, 940],
  [1.46, 9, 580],
  [2.07, 11, 770],
  [2.95, 21, 790],
  [3.33, 11, 1000],
  [4.35, 21, 930],
  [5.72, 7, 720],
]
// Radial drainage. Signed distance in metres drives both the thermal field and the rock shader.
export function channel(x, z, r = Math.hypot(x, z)) {
  if (r > 1400) return 480
  const a = Math.atan2(x, z) + 0.14 * Math.sin(r * 0.009) + 0.045 * n(r * 0.018, 4)
  let d = r - 75
  for (const [dir, width, end] of cuts) {
    const ang = Math.abs(a - dir)
    const offset = Math.min(ang, Math.abs(ang - 2 * Math.PI), Math.abs(ang - 4 * Math.PI)) * r
    d = Math.min(d, Math.max(offset - width * (1.15 - (0.55 * r) / end), r - end))
  }
  return d + 6 * n(x * 0.024, z * 0.024) + 2 * n(x * 0.077, z * 0.077)
}
export function height(x, z, r = Math.hypot(x, z), d = channel(x, z, r)) {
  const pd = Math.hypot(x - pad[0], z - pad[2])
  if (pd < 24) return pad[1] - 1
  const valley = Math.max(smooth(470, 1500, Math.abs(x)), smooth(1400, 2630, Math.abs(z)))
  const cone = 325 * Math.pow(Math.max(0, 1 - r / 1170), 1.45)
  const rim = smooth(69, 103, r) * smooth(280, 100, r)
  const crags = ridged(x * 0.0017, z * 0.0017, 4)
  const slope = fbm(x * 0.0025 + 12, z * 0.0025, 6)
  const rough = fbm(x * 0.038, z * 0.038, 4)
  const gullies =
    n((x * 6) / (r + 1) + r * 0.001, (z * 6) / (r + 1)) * 6 + 4 * n((x * 20) / (r + 4), (z * 20) / (r + 4))
  const base = cone + 19 + rim * 33
  const h =
    base +
    (gullies + crags * 18 + slope * 43 + rough * 3.3 + rim * n(x * 0.014, z * 0.014) * 13) *
      smooth(-4, 83, d) +
    smooth(-6, 5, d) * 1.3 +
    smooth(0, 10, d) * smooth(28, 6, d) * 1.9 +
    rough * 1.7 +
    valley * (129 + 138 * ridged(x * 0.00065, z * 0.00065) + fbm(x * 0.00078, z * 0.00078) * 187) +
    smooth(660, 1070, -z) *
      (119 + crags * 43 + slope * 72) *
      smooth(1370, 1115, -z) *
      smooth(-1270, -1110, z)
  const near = lerp(308 + rough * 0.9, h, smooth(69, 96, r))
  return lerp(pad[1] - 1, near, smooth(24, 89, pd))
}
export const air = (x, y, z) => {
  const core = Math.hypot(x - (y - 310) * 0.42, z + 24)
  const band = Math.hypot((x - 115) * 0.53, z + 50 + x * 0.21)
  return Math.max(
    smooth(218, 91, core) * smooth(248, 330, y),
    smooth(157, 68, band) * smooth(201, 278, y) * smooth(550, 412, y),
  )
}
export const daylight = (z) => smooth(-598, -1075, z)
export function surface(x, z) {
  const d = channel(x, z),
    radius = Math.hypot(x - pad[0], z - pad[2])
  return { d, radius, y: radius < 19 ? pad[1] : height(x, z, Math.hypot(x, z), d) }
}
