import fs from 'node:fs'

import { execFileSync } from 'node:child_process'

import assert from 'node:assert/strict'
import { open } from './browser.mjs'
import { timeline } from '../src/flight.js'
import { engine } from '../src/audio.js'

const win = process.platform === 'win32'
const ffmpeg = win ? 'node_modules/@ffmpeg-installer/win32-x64/ffmpeg.exe' : 'ffmpeg'
const probe = win ? 'node_modules/@ffprobe-installer/win32-x64/ffprobe.exe' : 'ffprobe'
const procs = win
  ? execFileSync('tasklist', ['/FI', 'IMAGENAME eq ffmpeg.exe'], { encoding: 'utf8' })
  : execFileSync('ps', ['-A', '-o', 'comm='], { encoding: 'utf8' })
if (/\bffmpeg(\.exe)?\b/i.test(procs))
  throw Error('FFmpeg already active. Wait for the other render to finish.')
console.log('No competing FFmpeg process.')
const preview = process.argv.includes('--sample')
const frames = timeline(),
  count = preview ? 120 : frames.length
const path = preview ? '.work/sample.mp4' : 'media/volcano-run.mp4'
fs.mkdirSync('media', { recursive: true })
fs.mkdirSync('.work', { recursive: true })
const pcm = new Float32Array(count * 800),
  mix = engine(48000)
for (let i = 0; i < count; i++) mix(frames[i], pcm.subarray(i * 800, (i + 1) * 800))
for (let i = 0; i < 24000; i++) pcm[pcm.length - 1 - i] *= i / 24000
fs.writeFileSync('.work/film.f32', new Uint8Array(pcm.buffer))
const { page, browser, errors } = await open('?hud=0&render', 3840, 2160)

const stream = '.work/stream.h264'
async function render(bitrate) {
  await page.evaluate(
    async ({ count, bitrate }) => {
      const source = document.querySelector('canvas')
      if (source.width !== 3840 || source.height !== 2160) throw Error('Incorrect supersampling')
      const target = new OffscreenCanvas(1920, 1080)
      const g = target.getContext('2d', { alpha: false })
      g.imageSmoothingEnabled = true
      const cfg = {
        codec: 'avc1.64002a',
        framerate: 60,
        bitrateMode: 'constant',
        width: 1920,
        height: 1080,
        bitrate,
        avc: { format: 'annexb' },
        hardwareAcceleration: 'prefer-hardware',
        latencyMode: 'realtime',
      }
      if (!(await VideoEncoder.isConfigSupported(cfg)).supported) cfg.hardwareAcceleration = 'no-preference'
      const parts = []
      let failure
      const enc = new VideoEncoder({
        error: (e) => {
          failure = e
        },
        output(chunk) {
          const bytes = new Uint8Array(chunk.byteLength)
          chunk.copyTo(bytes)
          parts.push(bytes)
        },
      })
      enc.configure(cfg)
      for (let i = 0; i < count; i++) {
        if (enc.encodeQueueSize > 6)
          await new Promise((r) => enc.addEventListener('dequeue', r, { once: true }))
        if (failure) throw failure
        window.frame(i)
        g.drawImage(source, 0, 0, 1920, 1080)
        const frame = new VideoFrame(target, { timestamp: Math.round((i * 1e6) / 60) })
        enc.encode(frame, {
          keyFrame: i % 120 === 0 || [10, 16, 22, 29.8, 36.8, 44, 52, 60].includes(i / 60),
        })
        frame.close()
        if (i % 600 === 0) console.log('Drawing frame', i, 'of', count)
      }
      await enc.flush()
      enc.close()
      if (parts.length !== count) throw Error('Dropped frames: ' + (count - parts.length))
      window.encoded = new Blob(parts, { type: 'application/octet-stream' })
    },
    { count, bitrate },
  )
  const download = page.waitForEvent('download')
  await page.evaluate(() => {
    const a = document.createElement('a')
    a.href = URL.createObjectURL(window.encoded)
    a.download = 'stream.h264'
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 2000)
    window.encoded = null
  })
  await (await download).saveAs(stream)
  const rate = (fs.statSync(stream).size * 8 * 60) / count
  console.log('Measured video bitrate', rate)
  return rate
}
try {
  let bitrate = 73e6
  for (let i = 0; i < 4; i++) {
    const rate = await render(bitrate)
    if (rate > 40.2e6 && rate < 49.8e6) break
    // Control hardware that treats the requested rate as an upper bound.
    bitrate = Math.round((bitrate * 45e6) / rate)
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
execFileSync(
  ffmpeg,
  [
    '-hide_banner',
    '-loglevel',
    'error',
    '-y',
    '-fflags',
    '+genpts',
    '-r',
    '60',
    '-i',
    stream,
    '-f',
    'f32le',
    '-ar',
    '48000',
    '-ac',
    '1',
    '-i',
    '.work/film.f32',
    '-c:v',
    'copy',
    '-c:a',
    'aac',
    '-b:a',
    '192k',
    '-movflags',
    '+faststart',
    path,
  ],
  { stdio: 'inherit', windowsHide: true },
)
const info = JSON.parse(execFileSync(probe, ['-v', 'error', '-show_streams', '-of', 'json', path]))
const [v, a] = info.streams
console.log(v.nb_frames, v.duration, v.avg_frame_rate, v.bit_rate, a.codec_name)
assert.equal(v.nb_frames, String(count))
assert.equal(v.width, 1920)
assert.equal(v.height, 1080)
assert.equal(v.avg_frame_rate, '60/1')
assert.equal(a.codec_name, 'aac')
assert(v.bit_rate >= 40000000 && v.bit_rate <= 50000000)
