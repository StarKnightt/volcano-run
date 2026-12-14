import assert from 'node:assert/strict'
import { step, spawn, pilot, restart, bombAt, bombs, timeline, flash } from '../src/flight.js'
import { keyboardPilot } from './pilot.mjs'
import { gates, channel, height, air, inZone, ceiling, grace, radii, pad } from '../src/land.js'
import { engine } from '../src/audio.js'
const dt = 1 / 120
function run(s, seconds, fn = () => ({})) {
  let failed = false,
    warnings = new Set(),
    cp = new Set()
  for (let i = 0; i < seconds * 120 && s.mode === 'fly'; i++) {
    step(s, fn(s, i), dt)
    if (s.mode === 'fly' && s.warning) warnings.add(s.warning)
    if (s.mode === 'fly' && s.limit) warnings.add(s.limit)
    cp.add(s.cp)
    failed ||= s.failed
  }
  return { s, failed, warnings, cp }
}
function expectDeath(data, reason) {
  const { s, warnings } = data
  assert.equal(s.reason, reason)
  assert.equal(s.deaths, 1)
  assert(warnings.size > 0)
  console.log(reason, 'at', s.time.toFixed(2), 's after', ...warnings)
}
const flight = (x, y, z, options = {}) => Object.assign(spawn(), { x, y, z, ...options })
const novice = run(spawn(), 30, () => ({ forward: 1 }))
expectDeath(novice, 'Lava contact')
assert.equal(novice.s.cp, 0)
assert(novice.warnings.has('LAVA  /  CLIMB'))
const [x1, y1, z1] = gates[0]
assert(channel(x1, z1) < 0 && y1 - height(x1, z1) < 20)
assert(height(x1 - 65, z1 - 17) > y1 && height(x1 + 55, z1 + 8) > y1)
assert(Math.hypot(gates[1][0], gates[1][2]) < 145)
assert(air(...gates[1]) > 0.3 && air(...gates[1]) < 0.7)
assert(gates[2][2] < -300)

// Cross the gate plane at speed. Approaching, cutting a corner or skipping a gate must fail.
for (const [i, radius] of radii.entries()) {
  const [x, y, z] = gates[i]
  function pass(dx, dy, cp = i) {
    const s = flight(x + dx, y + dy, z + 0.5, { cp, speed: 44, yaw: 0 })
    step(s, { forward: 1 }, dt)
    assert.equal(s.cp, cp)
    step(s, { forward: 1 }, dt)
    return s
  }
  assert.equal(pass(0.8 * radius, 0.8 * radius).cp, i)
  assert.equal(pass(0, radius + 0.1).cp, i)
  if (i > 0) assert.equal(pass(0, 0, i - 1).cp, i - 1)
  const valid = pass(radius - 0.1, 0)
  assert.equal(valid.cp, i + 1)
  assert.equal(valid.clearedAt, valid.clock)
}
assert.notEqual(run(flight(...pad), 1).s.mode, 'won')
console.log('Three disc crossings, missed gates, order and locked landing passed')

// Stay well clear of the vent to isolate the countdown from bomb impacts.
for (const [position, warning, reason] of [
  [[450, 300, 850], 'LEAVING RESCUE ZONE, TURN BACK', 'Rescue zone exit'],
  [[0, 300, -1240], 'LEAVING RESCUE ZONE, TURN BACK', 'Rescue zone exit'],
  [[0, ceiling + 1, 870], 'ABOVE CEILING, DESCEND', 'Ceiling exceeded'],
]) {
  const s = flight(...position, { cp: 1 })
  const data = run(s, grace - 0.25)
  assert.equal(s.mode, 'fly')
  assert.equal(s.limit, warning)
  assert(Math.abs(s.outside - (grace - 0.25)) < dt)
  run(s, 0.25)
  expectDeath(data, reason)
  assert(s.failed && Math.abs(s.time - grace) < dt)
  step(s, {}, 1)
  const retry = restart(s)
  assert.deepEqual([retry.x, retry.y, retry.z], gates[0])
  assert.equal(retry.outside, 0)
  assert(!retry.failed && !retry.limit && retry.deaths === 1)
}
const turnBack = run(flight(450, 300, 850, { yaw: -Math.PI / 2 }), 3, () => ({ forward: 1 }))
assert(turnBack.warnings.has('LEAVING RESCUE ZONE, TURN BACK'))
assert.equal(turnBack.s.outside, 0)
const descend = run(flight(0, ceiling + 5, 850), 2, () => ({ lift: -1 }))
assert(descend.warnings.has('ABOVE CEILING, DESCEND'))
assert.equal(descend.s.outside, 0)
assert.equal(descend.s.mode, 'fly')
// Even at full forward speed the grace period cannot bridge the narrow part of the zone.
assert(!inZone(200, 0) && !inZone(-200, 0))
const bypass = run(flight(390, 260, 540, { yaw: 0, speed: 44 }), 10, () => ({ forward: 1 }))
expectDeath(bypass, 'Rescue zone exit')
assert(bypass.s.z > 0)

let x = 0,
  z = 946
while (channel(x, z) > -4 && x < 450) x++
assert(x < 450)
const y = height(x, z)
expectDeath(run(flight(x, y + 4, z), 6), 'Engine overheated')
// Measure clearance from the skids, as on the HUD. Hover far from the vent and plume.
const hover = (agl) => flight(x, y + 1.62 + agl, z)
for (const [agl, min, max] of [[10, 2.8, 3.2], [40, 8, 10]]) {
  const data = run(hover(agl), max)
  expectDeath(data, 'Engine overheated')
  assert(data.s.time >= min && data.s.time <= max)
  assert.equal(data.s.heat, 1)
  assert(data.warnings.has('OVERHEAT  /  CLIMB'))
}
const climb = run(hover(10), 1.75).s
assert(climb.heat < 0.6 && climb.warning !== 'OVERHEAT  /  CLIMB')
run(climb, 0.1)
assert(climb.heat >= 0.6 && climb.warning === 'OVERHEAT  /  CLIMB')
run(climb, 4, () => ({ lift: 1 }))
assert(climb.agl > 60 && climb.heat > 0)
run(climb, 5)
assert.equal(climb.mode, 'fly')
assert.equal(climb.heat, 0)
assert.equal(climb.warning, '')
const vent = run(flight(0, height(0, 0) + 11.62, 0), 1).s
assert(vent.heat > run(hover(10), 1).s.heat)
console.log('Heat warning, climb recovery and stronger vent heat passed')
expectDeath(
  run(flight(x, y + 16, z), 5, () => ({ lift: -1 })),
  'Lava contact',
)
// A pause in the plume can be fatal. Keeping forward speed lets the engine relight.
const smoke = run(flight(-30, 405, 110, { speed: 26, yaw: 0 }), 15, (s) => ({
  forward: s.time < 2 ? 1 : s.time < 3 ? 0 : 26 / 44,
}))
assert(smoke.failed)
expectDeath(smoke, 'Ash flameout')
const clear = run(flight(-15, 405, 80, { speed: 36, yaw: 0 }), 12, () => ({
  forward: 1,
}))
assert(clear.failed && !clear.s.failed && clear.s.mode === 'fly')
console.log('Recovered from flameout', clear.s.ash.toFixed(2))
let struck = false
for (const b of bombs) {
  const time = (27 - b.offset) % 20
  if (time < 2) continue
  const p = bombAt(b, time)
  if (p.y > ceiling || !inZone(p.x, p.z)) continue
  const data = run(flight(p.x, p.y, p.z, { clock: time - 1.8 }), 2)
  if (data.s.reason !== 'Lava bomb impact') continue
  assert(data.warnings.has('BOMB  /  EVADE'))
  expectDeath(data, 'Lava bomb impact')
  struck = true
  break
}
assert(struck)
// Fly straight at constant speed. A shot must lead the moving aircraft, warn and hit.
const target = flight(-100, 355, 220, { speed: 36, yaw: 0 })
let firstAlert
const aimed = run(target, 7, (s) => {
  if (s.danger && s.warning === 'BOMB  /  EVADE') firstAlert ??= s.time
  return { forward: 36 / 44 }
})
expectDeath(aimed, 'Lava bomb impact')
assert(target.time - firstAlert >= 0.8)
const impact = bombAt(target.shots[0], target.clock)
assert(Math.hypot(impact.x - target.x, impact.y - target.y, impact.z - target.z) < 5.6)
assert(impact.z < 60 && target.volley >= 2)
assert.equal(novice.s.volley, 0)
for (let cp = 1; cp <= 3; cp++) {
  const s = spawn()
  while (s.cp < cp && s.mode === 'fly' && s.time < 50) step(s, pilot(s), dt)
  assert.equal(s.cp, cp)
  run(s, 14, () => ({ lift: -1 }))
  assert.equal(s.mode, 'dead')
  assert.equal(restart(s).mode, 'dead')
  step(s, {}, 0.91)
  const alive = restart(s)
  assert.deepEqual([alive.x, alive.y, alive.z], gates[cp - 1])
  assert.deepEqual([alive.deaths, alive.cp, alive.heat, alive.ash, alive.mode], [1, cp, 0, 0, 'fly'])
  const rest = run(alive, 90, pilot)
  console.log('Restart', cp, rest.s.mode, rest.s.reason || '')
  assert.equal(rest.s.mode, 'won')
}
const fly = keyboardPilot()
let crossingHeat, peakHeat = 0
const careful = run(spawn(), 100, (s, i) => {
  if (s.cp === 1) {
    crossingHeat ??= s.heat
    peakHeat = Math.max(peakHeat, s.heat)
  }
  return fly(s, i)
})
assert.equal(careful.s.mode, 'won')
assert(crossingHeat > 0.1 && peakHeat < 1)
console.log('CP1 heat at crossing and peak on climb', crossingHeat.toFixed(2), peakHeat.toFixed(2))
assert.equal(careful.s.deaths, 0)
assert.deepEqual([...careful.cp], [0, 1, 2, 3])
assert(careful.warnings.has('BOMB  /  EVADE') && careful.warnings.has('ASH INTAKE'))
assert(!careful.s.outside && careful.s.volley >= 3)
console.log('Naive W-only vs careful keyboard deaths:', novice.s.deaths, 'vs', careful.s.deaths,
  '· landed in', careful.s.time.toFixed(2), 's', [...careful.cp])

// Idle time shifts the original 20 s eruption cycle. Compare first attempts
// at the same offsets and check that a checkpoint retry can finish the job.
let naiveDeaths = 0, carefulDeaths = 0
for (let offset = 0; offset < 20; offset++) {
  const launch = () => Object.assign(spawn(), { clock: offset })
  const naive = run(launch(), 30, () => ({ forward: 1 }))
  assert.equal(naive.s.mode, 'dead')
  naiveDeaths += naive.s.deaths
  let attempt = run(launch(), 100, keyboardPilot()).s
  carefulDeaths += attempt.deaths
  if (attempt.mode === 'dead') {
    step(attempt, {}, 1)
    attempt = run(restart(attempt), 100, keyboardPilot()).s
  }
  assert.equal(attempt.mode, 'won')
}
console.log('First-attempt deaths over 20 launch times, naive vs careful', naiveDeaths, 'vs', carefulDeaths)

// Compare otherwise identical audio blocks on a clear and a respawn.
const audio = (s) => {
  const out = new Float32Array(800)
  engine(48000)(s, out)
  return out
}
const saved = spawn(1)
saved.clock = 0.2
assert.notDeepEqual(audio(saved), audio({ ...saved, heat: 0.5 }))
assert.notDeepEqual(audio(saved), audio({ ...saved, clearedAt: 0 }))
assert.deepEqual(audio(saved), audio({ ...saved, clearedAt: -1 }))
const frames = timeline()
assert.equal(frames.at(-1).deaths, 0)
assert(frames.length / 60 >= 60 && frames.length / 60 <= 75 && flash(0) > 0.9)
const mix = engine(48000),
  samples = new Float32Array(800)
let power = 0
for (const s of frames) {
  mix(s, samples)
  for (const f of samples) power += f * f
}
assert(power > 300 && Number.isFinite(power))
console.log(
  'Scripted run',
  frames.length,
  'frames',
  frames.length / 60,
  's. Audio RMS',
  Math.sqrt(power / (800 * frames.length)).toFixed(3),
)
