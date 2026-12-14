import assert from 'node:assert/strict'
import { pathToFileURL } from 'node:url'
import { open } from './browser.mjs'
import { keyboardPilot } from './pilot.mjs'

// Feed real key transitions to the standalone game. Drive two 75 ms renders per
// decision so all 18 physics ticks run and viewport changes are reproducible.
const captures = new Map([
  [25, [1855, 936]],
  [101, [1280, 720]],
  [165, [1366, 768]],
  [219, [1920, 1080]],
  [380, [2560, 1440]],
])
const output = process.argv[2] || '.work/hud'
const { browser, page, errors } = await open('?test', 1280, 720)
try {
  await page.addInitScript(() => {
    let now = 5000
    const callbacks = []
    const paint = window.requestAnimationFrame.bind(window)
    window.afterResize = () => new Promise((resolve) => paint(() => paint(resolve)))
    performance.now = () => now
    window.requestAnimationFrame = (fn) => callbacks.push(fn)
    window.advance = () => {
      now += 75
      for (const fn of callbacks.splice(0)) fn(now)
    }
  })
  await page.goto(pathToFileURL('dist/index.html').href + '?test')
  const control = keyboardPilot()
  let state = await page.evaluate(() => window.snapshot())
  const held = new Set()
  for (let n = 1; n <= 500 && state.mode === 'fly'; n++) {
    const { forward, lift, turn } = control(state, (n - 1) * 18)
    for (const [key, value] of Object.entries({ w: forward, d: turn, a: -turn, Space: lift, Shift: -lift })) {
      if (value > 0 && !held.has(key)) {
        await page.keyboard.down(key)
        held.add(key)
      } else if (value <= 0 && held.delete(key)) await page.keyboard.up(key)
    }
    const size = captures.get(n)
    if (size) {
      await page.setViewportSize({ width: size[0], height: size[1] })
      await page.evaluate(() => window.afterResize())
    }
    state = await page.evaluate(() => {
      window.advance()
      window.advance()
      return window.snapshot()
    })
    if (size) {
      const [width, height] = size
      const box = await page.locator('#hud').boundingBox()
      assert.deepEqual(box, { x: 0, y: 0, width, height })
      // The centre of the instrument plate must be painted with space below it.
      const inset = await page.locator('#hud').evaluate((canvas) => {
        const { width, height } = canvas
        const strip = canvas.getContext('2d').getImageData(width / 2, 0, 1, height).data
        for (let y = height - 1; y >= 0; y--) {
          if (strip[y * 4 + 3]) return height - y - 1
        }
        return height
      })
      assert(inset >= 30 && inset < height * 0.1, 'HUD bottom inset ' + inset)
      const path = output + '/' + width + 'x' + height + '.jpg'
      await page.screenshot({ path, quality: 94 })
      console.log(path, state.time.toFixed(2), 's, cleared', state.cp, state.warning)
      await page.setViewportSize({ width: 1280, height: 720 })
    }
  }
  assert.equal(state.mode, 'won', state.reason)
  assert.equal(state.cp, 3)
  assert.equal(state.deaths, 0)
  assert.deepEqual(errors, [])
  console.log('Standalone keyboard landing', state.time.toFixed(2), 's')
} finally {
  await browser.close()
}
