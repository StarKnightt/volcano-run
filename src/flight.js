import { clamp, lerp, smoothstep as smooth, mulberry32 } from './core.js'
import { surface, start, gates, air, daylight, height } from './land.js'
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
export function bombAt(b, t) {
  const age = (t + b.offset) % 20
  const x = b.vx * age,
    z = b.vz * age,
    y = 321 + age * (b.up - 4.91 * age)
  return { x, y, z, age }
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
export function spawn(cp = 0, deaths = 0, time = 0) {
  const [x, y, z] = cp ? gates[cp - 1] : start,
    next = gates[cp]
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
    warning: '',
    agl: y - height(x, z) - 1.62,
    dawn: daylight(z),
  }
}
export const restart = (s) => (s.mode === 'dead' && s.beat > 0.85 ? spawn(s.cp, s.deaths, s.time) : s)
export function step(s, input, dt) {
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
  const scorch = smooth(21, 0, Math.max(0, g.d) * 1.7 + Math.max(s.agl, 0))
  s.heat = clamp(s.heat + dt * (scorch * 0.35 - (1 - scorch) * 0.21), 0, 1)
  s.warning = s.failed
    ? 'FLAMEOUT  /  EXIT ASH'
    : s.ash > 0.56
      ? 'ASH  /  EXIT PLUME'
      : s.heat > 0.18
        ? 'HEAT  /  CLIMB'
        : density > 0.4
          ? 'ASH INTAKE'
          : ''
  if (s.heat >= 1) return die('Engine overheated')
  for (const b of bombs) {
    const p = bombAt(b, s.clock)
    const x = p.x - s.x,
      y = p.y - s.y,
      z = p.z - s.z
    if (x * x + y * y + z * z < (b.size + 3) ** 2) return die('Lava bomb impact')
    if (Math.abs(y) < 130 && Math.abs(x) < 185 && Math.abs(z) < 185) {
      const u = b.vx - Math.sin(s.yaw) * s.speed,
        v = b.up - 9.82 * p.age - s.vy,
        w = b.vz + Math.cos(s.yaw) * s.speed
      const t = clamp(-(x * u + y * v + z * w) / (u * u + v * v + w * w + 1), 0, 2.4)
      if (Math.hypot(x + t * u, y + t * v - 4.91 * t * t, z + t * w) < 31) s.warning = 'BOMB  /  EVADE'
    }
  }
  if (Math.abs(s.x) > 1390 || Math.abs(s.z) > 1620 || s.y > 695) return die('Outside flight zone')
  if (Math.abs(s.x) > 1260 || Math.abs(s.z) > 1490 || s.y > 636) s.warning = 'LIMIT  /  TURN BACK'
  const ahead = surface(s.x + Math.sin(s.yaw) * s.speed * 1.7, s.z - Math.cos(s.yaw) * s.speed * 1.7)
  if (g.radius >= 19 && (s.agl < 12 || s.y + s.vy * 1.7 < ahead.y + 10))
    s.warning = g.d < 3 ? 'LAVA  /  CLIMB' : 'TERRAIN  /  CLIMB'
  const target = gates[s.cp]
  if (s.cp < 3 && Math.hypot(s.x - target[0], s.z - target[2]) < 108 && Math.abs(s.y - target[1]) < 86) {
    s.cp++
    s.beat = 0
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
// A feedback controller uses the same cyclic, collective and pedals as keyboard flight.
export function pilot(s) {
  const [x, y, z] = gates[s.cp],
    last = s.cp === 3
  const range = Math.hypot(x - s.x, z - s.z),
    error = angleDelta(Math.atan2(x - s.x, s.z - z) - s.yaw)
  const speed = last ? Math.min(41, Math.max(0, range - 2) * 0.53) : 41
  const alt = last
    ? lerp(166, 247, smooth(6, 286, range))
    : s.cp === 2
      ? lerp(346, y, smooth(-115, -352, s.z))
      : y
  const vy = last && range < 16 ? -2.7 : clamp((alt - s.y) * 0.29, -10, 13)
  return {
    forward: clamp((speed + (speed - s.speed) * 0.86) / 44, 0, 1),
    turn: range < 6 ? 0 : clamp(error * 1.6, -0.64, 0.64),
    lift: vy / 16,
  }
}
export function timeline() {
  let s = spawn(),
    frames = []
  for (let i = 0; i < 75 * 60; i++) {
    frames.push({ ...s })
    if (s.mode === 'dead') throw Error(JSON.stringify(s))
    if (s.mode === 'won' && s.beat > 4.5) break
    step(s, pilot(s), 1 / 60)
  }
  if (s.mode !== 'won') throw Error(JSON.stringify(s))
  return frames
}
