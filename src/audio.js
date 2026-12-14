// Shared sample generator for the audio worklet and the offline soundtrack.
export function engine(rate) {
  let random = 4535,
    lo = 0,
    mid = 0,
    air = 0,
    roar = 0,
    phase = 0,
    speed = 0,
    t = 0,
    gain = 0,
    alarm = 0,
    thunder = 0,
    ash = 0
  const tau = 2 * Math.PI,
    sin = Math.sin,
    exp = Math.exp
  return function mix(s, out) {
    if (!s) {
      out.fill(0)
      return
    }
    const dist = Math.hypot(s.x, s.z)
    const delay = 0.7 + dist / 343
    const after = (s.clock + 7.8 - delay) % 7.8
    const target =
      s.mode === 'dead' ? 0 : s.failed ? 0.58 : s.mode === 'won' ? Math.max(0.28, 1 - s.beat * 0.25) : 1
    const near = exp(-dist / 570)
    const crash = s.mode === 'dead' ? exp(-s.beat * 2) : 0
    const calm = s.mode === 'won' ? Math.min(1, s.beat * 0.58) : 0
    const ambient = Math.min(1, near * 0.44 + exp(-Math.max(0, s.agl) / 24) * (1 - s.dawn))
    const hiss = ambient + 1.5 * s.heat
    const volume = (s.warning || s.limit) && s.mode === 'fly' ? 1 : 0
    // Two short rising notes on a real crossing, never on checkpoint respawn.
    const age = s.clock - s.clearedAt
    const note = s.mode === 'fly' && age < 0.62 ? (age < 0.17 ? 659.25 : 987.77) : 0
    const envelope = age < 0.17 ? age : age - 0.17
    const chime = note ? 0.16 * Math.min(1, envelope * 140) * exp(-envelope * 9) : 0
    for (let i = 0; i < out.length; i++) {
      t += 1 / rate
      speed += (target - speed) * 0.00023
      gain += (1 - gain) * 0.00034
      alarm += (volume - alarm) * 0.003
      thunder += (exp(-after * 1.47) * (1 - s.dawn) - thunder) * 0.002
      ash += (hiss - ash) * 0.0005
      random = (Math.imul(1664525, random) + 1013904223) | 0
      const n = random / 2147483648
      lo += 0.006 * (n - lo)
      mid += 0.032 * (n - mid)
      air += 0.43 * (n - air)
      roar += 0.012 * (n - roar)
      phase += (tau * (20.6 * speed + 0.14 * sin(2 * t))) / rate
      const beat = (0.51 + 0.49 * sin(phase)) ** 4
      const rotor =
        speed *
        (beat * (0.14 * sin(phase * 3) + mid * 0.41) + 0.049 * sin(phase * 2) + 0.023 * sin(phase * 0.5))
      const whine = speed * speed * (0.019 * sin(phase * 26.8 + sin(t * 1.7)) + 0.011 * sin(phase * 46.2))
      const wind = mid * (0.15 + (0.47 * Math.abs(s.speed)) / 44 + 0.046 * sin(t * 2.4))
      const cone = (1 - s.dawn) * (0.32 + near * 1.26) * (lo + roar * 0.22) + ash * 0.066 * air
      const boom = (lo * 2.41 + mid * 0.26 + 0.091 * sin(244 * t + 5 * sin(51 * t))) * thunder
      const warning =
        alarm * 0.077 * sin(tau * 841 * t) * Math.min(1, Math.max(0, 20 * (sin(18 * t) - 0.34)))
      const morning =
        calm *
        (0.019 * sin(tau * 164.81 * t) +
          0.018 * sin(tau * 246.94 * t) +
          0.014 * sin(tau * 329.63 * t) +
          0.048 * air)
      const cleared = chime * sin(tau * note * t)
      out[i] = Math.tanh(
        gain *
          (rotor + whine + wind + cone + boom + warning + cleared + morning + crash * (lo * 4 + mid + air * 0.3)) *
          1.36,
      )
    }
  }
}
let context, node
export async function enableAudio() {
  if (context) {
    await context.resume()
    return
  }
  context = new AudioContext()
  const code =
    'const build=' +
    engine.toString() +
    `
    class RotorAudio extends AudioWorkletProcessor {
      constructor(){super();this.mix=build(sampleRate);this.port.onmessage=e=>this.state=e.data}
      process(_,output){this.mix(this.state,output[0][0]);return true}
    }
    registerProcessor('rotor',RotorAudio)`
  // A self-contained data URL also works from the standalone file's opaque origin.
  await context.audioWorklet.addModule('data:text/javascript;charset=utf-8,' + encodeURIComponent(code))
  node = new AudioWorkletNode(context, 'rotor', { outputChannelCount: [1] })
  node.connect(context.destination)
}
export const sound = (s) => node?.port.postMessage(s)
