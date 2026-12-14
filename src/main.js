import * as T from 'three'
import { world } from './world.js'
import { optics } from './optics.js'
import { spawn, step, flash, timeline, restart } from './flight.js'
import { installWorldTaste } from './world-taste-hook.js'
const params = new URLSearchParams(location.search)
const renderer = new T.WebGLRenderer({
  powerPreference: 'high-performance',
  preserveDrawingBuffer: params.has('render'),
})
renderer.shadowMap.enabled = true
renderer.shadowMap.type = T.PCFShadowMap
document.body.appendChild(renderer.domElement)
const scene = new T.Scene(),
  camera = new T.PerspectiveCamera(48, 1, 0.12, 9700)
function resize() {
  renderer.setPixelRatio(Math.min(2, devicePixelRatio))
  renderer.setSize(innerWidth, innerHeight)
  camera.aspect = innerWidth / innerHeight
  camera.updateProjectionMatrix()
}
resize()
addEventListener('resize', resize)
import { helicopter, helipad, cockpit } from './props.js'
import { eruption } from './eruption.js'
scene.add(camera)
const aircraft = helicopter(scene),
  panel = cockpit(camera),
  deck = helipad(scene)
const land = world(scene),
  draw = optics(renderer, scene, camera, land.u)
const fx = eruption(scene, land.u)

import { chase, filmView, positions, setView } from './director.js'
import { hud } from './hud.js'
import { enableAudio, sound } from './audio.js'
import { smoothstep, lerp } from './core.js'

const overlay = params.get('hud') === '0' ? null : hud()
const keys = new Set(),
  manual = params.has('render')
let state = spawn(),
  timeScale = 1,
  shot = null,
  inside = false,
  started = false,
  frames,
  motion = 0
function view(name) {
  state = spawn()
  state.dawn = name === 'dawn' ? 1 : 0
  state.clock = name === 'wide' || name === 'lava' ? 2 : 0
  if (name === 'dawn') Object.assign(state, { x: 135, y: 169, z: -1086, agl: 1.4 })
  shot = name
  render()
}
function render(film = false) {
  let pov = inside,
    pose
  if (film) {
    pose = filmView(state)
    pov = state.clock >= 16 && state.clock < 22
  } else if (shot) {
    pose = positions[shot]
    pov = shot === 'cockpit'
  } else if (!started && !inside) {
    pose = positions.hero
  } else {
    pose = chase(state, pov)
    if (!pov && !state.cp && state.deaths === 0 && state.time < 1.85) {
      const w = smoothstep(0, 1.85, state.time)
      pose = pose.map((v, i) => lerp(positions.hero[i], v, w))
    }
    if (state.mode === 'dead') {
      pose[1] += Math.sin(state.beat * 42) * Math.exp(-state.beat * 5) * 2
      pov = false
    }
  }
  setView(camera, pose)
  if (!shot) camera.rotateZ(state.bank * (pov ? 0.65 : 0.12))
  land.update(state, flash(state.clock) * (1 - state.dawn))
  fx(state, renderer.domElement.height)
  aircraft(state, pov)
  panel(state, pov)
  deck(state.clock)
  draw()
  if (!shot && !film) overlay?.(state, started, inside)
}
function retry() {
  if (state.mode === 'won') {
    state = spawn()
    started = false
    inside = false
    keys.clear()
  } else state = restart(state)
}
addEventListener('keydown', (e) => {
  if (
    !['KeyC', 'KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyR', 'Space', 'ShiftLeft', 'ShiftRight'].includes(e.code)
  )
    return
  e.preventDefault()
  if (e.repeat) return
  enableAudio()
  keys.add(e.code)
  shot = null
  timeScale = 1
  if (e.code === 'KeyC') inside = !inside
  else if (e.code === 'KeyR') retry()
  else started = true
})
addEventListener('keyup', (e) => keys.delete(e.code))
addEventListener('pointerdown', () => {
  enableAudio()
  retry()
})
addEventListener('blur', () => keys.clear())
const held = (key) => Number(keys.has(key))
let prev = performance.now(),
  accum = 0
function tick(now) {
  requestAnimationFrame(tick)
  const dt = Math.min(0.1, (now - prev) * 0.001) * timeScale
  prev = now
  if (motion) {
    motion += dt
    frames ??= timeline()
    state = frames[Math.floor(motion * 60) % frames.length]
    render(true)
    return
  }
  if (!shot) {
    if (started) {
      const axes = {
        forward: held('KeyW') - held('KeyS'),
        turn: held('KeyD') - held('KeyA'),
        lift: held('Space') - Math.max(held('ShiftLeft'), held('ShiftRight')),
      }
      accum += dt
      while (accum >= 1 / 120) {
        step(state, axes, 1 / 120)
        accum -= 1 / 120
      }
    } else state.clock += dt
    sound(state)
  }
  render()
}
installWorldTaste({
  cameras: positions,
  setView: (_, name) => view(name),
  setTimeScale: (s) => {
    timeScale = s
    motion = s === 0.25 ? 5 : 0
  },
})
if (manual || params.has('test')) {
  window.snapshot = () => ({ ...state, inside })
  window.frame = (index) => {
    frames ??= timeline()
    state = { ...frames[index] }
    render(true)
  }
}
render()
if (!manual) requestAnimationFrame(tick)
window.ready = true
