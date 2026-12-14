import assert from 'node:assert/strict'
import { step, spawn, pilot, restart, bombAt, bombs, timeline, flash } from '../src/flight.js'
import { gates, channel, height } from '../src/land.js'
import { engine } from '../src/audio.js'
const dt = 1 / 120
function run(s, seconds, fn = () => ({})) {
  let failed = false,
    warnings = new Set(),
    cp = new Set()
  for (let i = 0; i < seconds * 120 && s.mode === 'fly'; i++) {
    step(s, fn(s, i), dt)
    if (s.warning) warnings.add(s.warning)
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
expectDeath(novice, 'Terrain impact')
let x = 0,
  z = 946
while (channel(x, z) > -4 && x < 450) x++
assert(x < 450)
const y = height(x, z)
expectDeath(run(flight(x, y + 4, z), 6), 'Engine overheated')
expectDeath(
  run(flight(x, y + 16, z), 5, () => ({ lift: -1 })),
  'Lava contact',
)
const smoke = run(flight(125, 423, -50), 24)
assert(smoke.failed)
expectDeath(smoke, 'Ash flameout')
const clear = run(flight(124, 519, -52, { ash: 0.98, yaw: Math.PI / 2, speed: 41 }), 10, () => ({
  forward: 1,
}))
assert(clear.failed && !clear.s.failed && clear.s.mode === 'fly')
console.log('Recovered from flameout', clear.s.ash.toFixed(2))
let struck = false
for (const b of bombs) {
  const time = (27 - b.offset) % 20
  if (time < 2) continue
  const p = bombAt(b, time)
  const data = run(flight(p.x, p.y, p.z, { clock: time - 1.8 }), 2)
  if (data.s.reason !== 'Lava bomb impact') continue
  assert(data.warnings.has('BOMB  /  EVADE'))
  expectDeath(data, 'Lava bomb impact')
  struck = true
  break
}
assert(struck)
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
// Press or release actual axes at 150 ms intervals with a carried fractional command.
let keys = {},
  debt = { forward: 0, lift: 0, turn: 0 }
const human = run(spawn(), 100, (s, i) => {
  if (i % 18 === 0) {
    const goal = pilot(s)
    for (const name in debt) {
      debt[name] += goal[name]
      keys[name] = Math.round(debt[name])
      debt[name] -= keys[name]
    }
  }
  return keys
})
console.log('Keyboard run', human.s.time, human.s.mode, human.s.reason, human.s.deaths, [...human.cp])
assert.equal(human.s.mode, 'won')
assert.deepEqual([...human.cp], [0, 1, 2, 3])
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
