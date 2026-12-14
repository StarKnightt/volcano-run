import { clamp, lerp, smoothstep as smooth, mulberry32 } from './core.js'
import { surface, start, gates, pad, radii, inZone, ceiling, grace, air, daylight, height } from './land.js'
const filmGates = [[-28, 258, 545], [238, 335, 48], [80, 245, -508], pad]
const rng = mulberry32(725)
export const bombs = Array.from({ length: 24 }, (_, i) => {
  const angle = i % 3 === 0 ? 1 + rng() * 1.25 : rng() * 6.28
  const speed = 20 + rng() ** 1.4 * 47
  return {
    vx: Math.sin(angle) * speed,
    vz: Math.cos(angle) * speed,
    up: 39 + 36 * rng(),
    offset: rng() * 20,
    size: 1.16 + 2.8 * rng() ** 2,
  }
})
export const shotSlots = 5
export const bombWarning = 'BOMB  /  EVADE'
export function bombAt(b, t) {
  const age = b.launch == null ? (t + b.offset) % 20 : t - b.launch
  const x = b.vx * age,
    z = b.vz * age,
    y = 321 + age * (b.up - 4.91 * age)
  return { x, y, z, age }
}
// Lock in a ballistic arc at launch. Changing speed, direction or lift breaks the prediction.
function launch(s, vx, vz) {
  const distance = Math.hypot(s.x, s.z)
  if (distance > 560 || s.clock < s.nextShot) return
  const slot = s.shots.indexOf(null)
  if (slot < 0) return
  const lead = 3.4 + Math.max(0, distance - 130) / 66
  s.shots[slot] = {
    launch: s.clock,
    vx: vx + (s.x + (s.volley++ % 2 ? 3 : -3)) / lead,
    vz: vz + s.z / lead,
    up: s.vy + (s.y - 321) / lead + 4.91 * lead,
    size: 2.6,
  }
  s.nextShot = s.clock + 4.6
}
function bombImpact(s, dt, film) {
  const vx = Math.sin(s.yaw) * s.speed, vz = -Math.cos(s.yaw) * s.speed
  if (!film) launch(s, vx, vz)
  s.danger = null
  let nearest = Infinity
  for (let i = 0; i < bombs.length + shotSlots; i++) {
    const b = bombs[i] || s.shots[i - bombs.length]
    if (!b) continue
    const p = bombAt(b, s.clock)
    if (b.launch != null && p.y < 355 && p.y < height(p.x, p.z)) {
      s.shots[i - bombs.length] = null
      s.warned[i] = 0
      continue
    }
    const x = p.x - s.x, y = p.y - s.y, z = p.z - s.z
    const d2 = x * x + y * y + z * z
    if (d2 < (b.size + 3) ** 2 && (film || s.warned[i] >= 0.8)) return true
    // Both the ambient rocks and new shots need a continuous, visible warning before impact.
    if (d2 < 350 ** 2) {
      const u = b.vx - vx, v = b.up - 9.82 * p.age - s.vy, w = b.vz - vz
      const t = clamp(-(x * u + y * v + z * w) / (u * u + v * v + w * w + 1), 0, 2.4)
      if (Math.hypot(x + t * u, y + t * v - 4.91 * t * t, z + t * w) < 31) {
        s.warned[i] += dt
        if (d2 < nearest) {
          s.danger = p
          nearest = d2
        }
        continue
      }
    }
    s.warned[i] = 0
  }
  return false
}
export const stormPeriod = 7.8
export function flash(t) {
  const a = t % stormPeriod
  return Math.max(
    Math.exp(-a * 6),
    0.93 * Math.exp(-Math.abs(a - 0.22) * 26),
    0.55 * Math.exp(-Math.abs(a - 0.43) * 12),
  )
}
export const angleDelta = (a) => Math.atan2(Math.sin(a), Math.cos(a))
export function spawn(cp = 0, deaths = 0, time = 0, route = gates) {
  const [x, y, z] = cp ? route[cp - 1] : start,
    next = route[cp]
  return {
    x,
    y,
    z,
    cp,
    deaths,
    time,
    clock: 0,
    yaw: Math.atan2(next[0] - x, z - next[2]),
    turn: 0,
    bank: 0,
    pitch: 0,
    speed: 0,
    vy: 0,
    ash: 0,
    heat: 0,
    failed: false,
    mode: 'fly',
    beat: 0,
    clearedAt: -10,
    outside: 0,
    limit: '',
    shots: Array(shotSlots).fill(null),
    warned: Array(bombs.length + shotSlots).fill(0),
    nextShot: 0,
    volley: 0,
    danger: null,
    warning: '',
    agl: y - height(x, z) - 1.62,
    dawn: daylight(z),
  }
}
export const restart = (s) => (s.mode === 'dead' && s.beat > 0.85 ? spawn(s.cp, s.deaths, s.time) : s)
// Test the exact crossing of the visible disc, including passes back through a missed gate.
function crossed(s, x, y, z, film) {
  const [gx, gy, gz] = (film ? filmGates : gates)[s.cp]
  if (film) return Math.hypot(s.x - gx, s.z - gz) < 108 && Math.abs(s.y - gy) < 86
  if (s.z === z || (s.z - gz) * (z - gz) > 0) return false
  const t = (gz - z) / (s.z - z)
  return Math.hypot(lerp(x, s.x, t) - gx, lerp(y, s.y, t) - gy) <= radii[s.cp]
}
function heatRate(s, bankDistance) {
  if (s.agl >= 60 || bankDistance >= 20) return -0.21
  // A stationary hover fills the meter in 3 s at 10 m and about 9 s at 40 m.
  const depth = 1 - Math.max(0, s.agl) / 60
  const hover = depth * (0.3 + 0.12 * depth)
  const vent = 1 + smooth(75, 0, Math.hypot(s.x, s.z))
  // Airflow during a moving climb lets the pilot clear the long CP1 channel.
  const airflow = 1 + Math.abs(s.speed) / 30 + Math.max(0, s.vy) / 8
  return hover * smooth(20, 0, bankDistance) * vent / airflow
}
export function step(s, input, dt, film = false) {
  s.clock += dt
  s.beat += dt
  if (s.mode !== 'fly') return
  s.time += dt
  const approach = (v, b, k) => lerp(v, b, 1 - Math.exp(-dt * k))
  const die = (reason) => {
    s.mode = 'dead'
    s.reason = reason
    s.deaths++
    s.beat = 0
  }
  const turn = input.turn || 0,
    thrust = input.forward || 0,
    lift = input.lift || 0
  s.turn = approach(s.turn, turn * 1.03, 3.2)
  s.yaw += s.turn * dt
  s.bank = approach(s.bank, -s.turn * (0.19 + Math.abs(s.speed) * 0.009), 3)
  s.pitch = approach(s.pitch, -thrust * 0.158 + (s.speed - 40 * thrust) * 0.004, 2.1)
  s.speed = approach(
    s.speed,
    s.failed ? Math.max(10, s.speed * 0.9) : thrust * (thrust > 0 ? 44 : 16),
    thrust ? 0.82 : 1.04,
  )
  s.vy = approach(s.vy, s.failed ? -20 : lift * 16, 1.55)
  const x0 = s.x, y0 = s.y, z0 = s.z
  s.x += Math.sin(s.yaw) * s.speed * dt
  s.z -= Math.cos(s.yaw) * s.speed * dt
  s.y += s.vy * dt
  s.dawn = daylight(s.z)
  const g = surface(s.x, s.z)
  s.agl = s.y - g.y - 1.62
  const density = air(s.x, s.y, s.z)
  s.ash = clamp(s.ash + dt * (density * 0.191 - (1 - density) * 0.145), 0, 1)
  if (s.ash >= 1) s.failed = true
  if (s.ash < 0.67) s.failed = false
  if (!film) s.heat = clamp(s.heat + dt * heatRate(s, g.d), 0, 1)
  s.warning = s.failed
    ? 'FLAMEOUT  /  EXIT ASH'
    : s.ash > 0.56
      ? 'ASH  /  EXIT PLUME'
      : density > 0.4
        ? 'ASH INTAKE'
        : ''
  if (s.heat >= 1) return die('Engine overheated')
  if (bombImpact(s, dt, film)) return die('Lava bomb impact')
  const ahead = surface(s.x + Math.sin(s.yaw) * s.speed * 1.7, s.z - Math.cos(s.yaw) * s.speed * 1.7)
  if (g.radius >= 19 && (s.agl < 12 || s.y + s.vy * 1.7 < ahead.y + 10))
    s.warning = g.d < 3 ? 'LAVA  /  CLIMB' : 'TERRAIN  /  CLIMB'
  if (s.heat >= 0.6) s.warning = 'OVERHEAT  /  CLIMB'
  if (s.danger && !s.warning) s.warning = bombWarning
  if (!film) {
    const lost = !inZone(s.x, s.z)
    s.limit = lost ? 'LEAVING RESCUE ZONE, TURN BACK' : s.y > ceiling ? 'ABOVE CEILING, DESCEND' : ''
    s.outside = s.limit ? s.outside + dt : 0
    if (s.outside >= grace - 1e-8) {
      s.failed = true
      return die(lost ? 'Rescue zone exit' : 'Ceiling exceeded')
    }
  }
  if (s.cp < radii.length && s.agl > 0 && crossed(s, x0, y0, z0, film)) {
    s.cp++
    s.beat = 0
    if (!film) s.clearedAt = s.clock
  }
  if (g.radius < 55 && s.cp === 3 && s.agl < 35 && (s.vy < -4.6 || Math.abs(s.speed) > 9))
    s.warning = 'SLOW  /  SOFT LANDING'
  if (s.agl <= 0) {
    if (g.d <= 0) return die('Lava contact')
    if (s.failed) return die('Ash flameout')
    if (Math.abs(s.speed) > 10 || s.vy < -5) return die(g.radius < 19 ? 'Hard landing' : 'Terrain impact')
    s.y = g.y + 1.62
    s.vy = 0
    s.agl = 0
    if (g.radius < 17 && s.cp === 3) {
      s.mode = 'won'
      s.speed = 0
      s.beat = 0
      s.bank = s.pitch = 0
      s.warning = ''
    }
  }
}
// Both controllers use the same three axes as keyboard flight. Only the film
// follows the original waypoints and timing.
export const pilot = (s) => followRoute(s, false)
function followRoute(s, film) {
  const [x, y, z] = (film ? filmGates : gates)[s.cp],
    last = s.cp === 3
  const range = Math.hypot(x - s.x, z - s.z),
    error = angleDelta(Math.atan2(x - s.x, s.z - z) - s.yaw)
  let speed = film ? 41 : 44, alt = y
  if (last) {
    alt = lerp(166, 247, smooth(6, 286, range))
    speed = Math.min(!film && s.danger ? 28 : 41, Math.max(0, range - 2) * 0.53)
  } else if (film) {
    if (s.cp === 2) alt = lerp(346, y, smooth(-115, -352, s.z))
  } else {
    // Slow before the valley and during the steep climb. Carry speed through ash.
    if (s.cp === 0 && range < 100) speed = 29
    if (s.cp === 1 && range > 205) speed = 25
    if (s.cp === 2 && s.z > -140) alt = s.danger ? 392 : 375
    if (s.cp === 2 && s.z <= -140 && s.danger) speed = 30
  }
  let vy = film ? clamp((alt - s.y) * 0.29, -10, 13) : clamp((alt - s.y) * 0.48, -12, 16)
  if (last && range < 16) vy = -2.7
  return {
    forward: clamp((speed + (speed - s.speed) * 0.86) / 44, 0, 1),
    turn: range < 6 ? 0 : clamp(error * 1.6, -0.64, 0.64),
    lift: vy / 16,
  }
}
export const filmStart = () => spawn(0, 0, 0, filmGates)
export function timeline() {
  let s = filmStart(),
    frames = []
  for (let i = 0; i < 75 * 60; i++) {
    frames.push({ ...s })
    if (s.mode === 'dead') throw Error(JSON.stringify(s))
    if (s.mode === 'won' && s.beat > 4.5) break
    step(s, followRoute(s, true), 1 / 60, true)
  }
  if (s.mode !== 'won') throw Error(JSON.stringify(s))
  return frames
}
