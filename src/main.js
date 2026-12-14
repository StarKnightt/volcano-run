import * as T from 'three'
import { world } from './world.js'
import { optics } from './optics.js'
import { spawn, step, flash, timeline, filmStart, restart, angleDelta } from './flight.js'
import { height } from './land.js'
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
import { beacons } from './beacons.js'
scene.add(camera)
const aircraft = helicopter(scene),
  panel = cockpit(camera),
  deck = helipad(scene)
const land = world(scene),
  draw = optics(renderer, scene, camera, land.u)
const fx = eruption(scene, land.u),
  markGates = beacons(scene)

import { chase, filmView, positions, setView } from './director.js'
import { hud } from './hud.js'
import { enableAudio, sound } from './audio.js'
import { smoothstep, lerp, clamp, deg } from './core.js'

const overlay = params.get('hud') === '0' ? null : hud(camera)
const keys = new Set(),
  manual = params.has('render')
let state = spawn(),
  timeScale = 1,
  shot = null,
  inside = false,
  started = false,
  frames,
  motion = 0
const canvas = renderer.domElement,
  orbit = new T.Spherical(),
  up = new T.Vector3(0, 1, 0)
let looked = false,
  lookYaw = 0,
  lookPitch = 0,
  lastMove = 0
const lookWeight = () => smoothstep(2300, 1500, performance.now() - lastMove)
function orbitCamera(yaw, pitch) {
  // Rotate the existing shot around the helicopter, preserving its off-centre framing.
  const offset = camera.position.sub(state)
  orbit.setFromVector3(offset)
  const phi = orbit.phi
  orbit.theta += yaw
  orbit.phi = clamp(phi + pitch, deg(20), deg(150))
  offset.setFromSpherical(orbit)
  const floor = height(state.x + offset.x, state.z + offset.z) + 3.3 - state.y
  if (offset.y < floor) {
    offset.y = floor
    orbit.setFromVector3(offset)
  }
  camera.position.add(state)
  camera.rotateOnWorldAxis(up, yaw).rotateX(orbit.phi - phi)
}
function view(name) {
  state = filmStart()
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
  const weight = !shot && !film && state.mode === 'fly' ? lookWeight() : 0
  const yaw = lookYaw * weight, pitch = lookPitch * weight
  if (!pov && (yaw || pitch)) orbitCamera(yaw, pitch)
  if (!shot) camera.rotateZ(state.bank * (pov ? 0.65 : 0.12))
  if (pov && (yaw || pitch)) camera.rotateY(yaw).rotateX(pitch)
  land.update(state, flash(state.clock) * (1 - state.dawn))
  fx(state, renderer.domElement.height)
  aircraft(state, pov)
  const live = !shot && !film
  panel(state, pov, yaw, pitch, live)
  deck(state.clock)
  markGates(state, live)
  draw(live && overlay ? state.heat : 0)
  if (live) overlay?.(state, started, inside, !looked)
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
  if (shot) state = spawn()
  shot = null
  timeScale = 1
  if (e.code === 'KeyC') {
    inside = !inside
    lookYaw = lookPitch = 0
  } else if (e.code === 'KeyR') retry()
  else started = true
})
addEventListener('keyup', (e) => keys.delete(e.code))
canvas.addEventListener('pointerdown', async () => {
  enableAudio()
  if (state.mode === 'dead') return retry()
  if (shot || manual || motion || state.mode !== 'fly' || document.pointerLockElement) return
  try {
    await canvas.requestPointerLock?.()
  } catch {
    // A denied lock leaves keyboard flight available.
  }
})
document.addEventListener('pointerlockchange', () => {
  if (document.pointerLockElement === canvas) looked = true
})
document.addEventListener('mousemove', ({ movementX, movementY }) => {
  if (document.pointerLockElement !== canvas || shot || motion || state.mode !== 'fly') return
  if (!movementX && !movementY) return
  const weight = lookWeight()
  const yaw = lookYaw * weight - movementX * 0.0025
  lookYaw = inside ? clamp(yaw, -deg(100), deg(100)) : angleDelta(yaw)
  lookPitch = clamp(lookPitch * weight - movementY * 0.0025, -deg(60), deg(50))
  lastMove = performance.now()
})
addEventListener('blur', () => keys.clear())
const held = (key) => Number(keys.has(key))
let prev = performance.now(),
  accum = 0
function tick(now) {
  requestAnimationFrame(tick)
  const dt = clamp((now - prev) * 0.001, 0, 0.1) * timeScale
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
  window.snapshot = () => ({
    ...state, inside,
    eye: camera.position.toArray(),
    direction: camera.getWorldDirection(new T.Vector3()).toArray(),
  })
  window.frame = (index) => {
    frames ??= timeline()
    state = { ...frames[index] }
    render(true)
  }
}
render()
if (!manual) requestAnimationFrame(tick)
window.ready = true
