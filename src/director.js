import { smoothstep as smooth, lerp } from './core.js'
import { height, pad } from './land.js'
export const positions = {
  hero: [-145, 146, 1073, -150.8, 149.9, 1050, 43],
  wide: [-615, 425, 1270, 0, 285, 0, 45],
  cockpit: [-155, 148, 1048, -90, 293, 0, 68],
  lava: [95, height(95, 420) + 11, 420, 54, 281, 250, 55],
  ash: [-386, 407, 524, 0, 540, 0, 53],
  dawn: [123, 178, -1056, 135, 172, -1090, 52],
}
export function setView(camera, [x, y, z, a, b, c, f]) {
  camera.position.set(x, y, z)
  camera.lookAt(a, b, c)
  if (camera.fov !== f) {
    camera.fov = f
    camera.updateProjectionMatrix()
  }
}
export function chase(s, inside) {
  const { x, y, z, yaw, bank, pitch, clock } = s
  const a = Math.sin(yaw),
    b = Math.cos(yaw)
  const low = smooth(130, 25, Math.hypot(x - pad[0], z - pad[2]))
  if (inside) {
    const dy = 0.018 * Math.sin(clock * 27)
    return [x + a * 2, y + 0.43 + dy, z - b * 2, x + a * 85, y + 6 + pitch * 35 - low * 14, z - b * 85, 68]
  }
  const dist = 22 + 5 * low
  const swing = 3.8 + bank * 6 + low * 3.7
  const cx = x - a * dist + b * swing,
    cz = z + b * dist + a * swing
  const cy = Math.max(height(cx, cz) + 3.3, y + 4 + low * 10)
  return [cx, cy, cz, x + 14 * a, y + 3 - 5 * low, z - 14 * b, 53]
}
export function filmView(s) {
  const { x, y, z, clock: t } = s
  if (t < 10) {
    const b = smooth(0.15, 10, t)
    return [
      x + 10 - 15 * b,
      y - 1 + 6 * b,
      z + 23 - 3 * b,
      x + 4.2 - b * 6,
      y + 2.9 - 2 * b,
      z - 6 * b,
      43 + 4 * b,
    ]
  }
  if (t < 16) {
    const u = t - 10
    return [x - 25 - u * 2, y + 8 + u * 2, z + 25 + u, x + 9, y - 2, z - 24, 45]
  }
  if (t < 22) {
    const v = chase(s, true)
    v[3] -= 13
    return v
  }
  if (t < 29.8) {
    const u = smooth(22, 29.8, t)
    return [x + 25 + u * 4, y + 4 + 6 * u, z + 16 - u * 14, x - 12, y + 3, z - 6, 53]
  }
  if (t < 36.8) return chase(s, false)
  if (t < 44) {
    const u = t - 36.8
    return [x - 14 + u * 3.8, y + 2, z - 23, x - 2, y + 5, z + 7, 48]
  }
  if (t < 52) return chase(s, false)
  if (t < 60) {
    const l = smooth(52, 60, t)
    return [x + 16, y + 13 - 4 * l, z + 35 - l * 5, x - 2, y - 17 + l * 8, z - 8, 54]
  }
  const arc = lerp(-0.86, 0.14, smooth(60, 72, t)),
    r = lerp(26, 18, smooth(60, 71, t))
  return [
    x + Math.sin(arc) * r,
    y + 8 - 6.4 * smooth(60, 69, t),
    z + Math.cos(arc) * r,
    x,
    y + 0.8 - 8 * smooth(67, 60, t),
    z,
    48,
  ]
}
