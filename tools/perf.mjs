import { open } from './browser.mjs'
import { timeline } from '../src/flight.js'
import assert from 'node:assert/strict'
const { page, browser, errors } = await open('?test', 1920, 1080)
try {
  await page.waitForTimeout(650)
  await page.screenshot({ path: '.work/start.png' })
  await page.keyboard.down('w')
  for (const label of ['chase', 'cockpit']) {
    if (label === 'cockpit') await page.keyboard.press('c')
    const fps = await page.evaluate(
      () =>
        new Promise((resolve) => {
          const start = performance.now(),
            times = []
          let previous = start
          function frame(t) {
            times.push(t - previous)
            previous = t
            if (t - start < 3700) return requestAnimationFrame(frame)
            times.sort((a, b) => a - b)
            resolve({
              fps: (1000 * times.length) / (t - start),
              p95: times[Math.floor(times.length * 0.95)],
              state: window.snapshot(),
            })
          }
          requestAnimationFrame(frame)
        }),
    )
    console.log(label, fps)
    await page.screenshot({ path: '.work/' + label + '.png' })
  }
  await page.keyboard.up('w')
  if (!process.argv.includes('--live-only')) await scripted()
  if (errors.length) throw Error(errors.join('\n'))
} finally {
  await browser.close()
}

async function scripted() {
  await page.goto('http://localhost:5173/?test&render&hud=0')
  await page.waitForFunction(() => window.ready)
  const results = await page.evaluate(async (count) => {
    const delays = []
    window.frame(0)
    const next = () => new Promise((r) => requestAnimationFrame(r))
    let first = await next(),
      prev = first
    for (let i = 0; i < count; i++) {
      window.frame(i)
      const t = await next()
      delays.push(t - prev)
      prev = t
    }
    delays.sort((a, b) => a - b)
    const s = window.snapshot()
    return {
      fps: (count * 1000) / (prev - first),
      p95ms: delays[Math.floor(0.95 * count)],
      checkpoints: s.cp,
      deaths: s.deaths,
      status: s.mode,
    }
  }, timeline().length)
  console.log('Full scripted route', results)
  assert.equal(results.status, 'won')
  assert.equal(results.deaths, 0)
  assert.equal(results.checkpoints, 3)
}
