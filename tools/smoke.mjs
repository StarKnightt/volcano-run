import { open } from './browser.mjs'
import assert from 'node:assert/strict'
import { pathToFileURL } from 'node:url'
import path from 'node:path'
const { page, browser, errors } = await open('?test', 1920, 1080)
try {
  const state = () => page.evaluate(() => window.snapshot())
  const wait = (predicate) => page.waitForFunction(predicate, null, { timeout: 15000 })
  await page.keyboard.press('c')
  assert((await state()).inside)
  await page.keyboard.press('c')
  await page.keyboard.down('a')
  await page.keyboard.down('w')
  await page.keyboard.down('Shift')
  await wait(() => window.snapshot().bank > 0.2)
  await page.keyboard.up('a')
  await wait(() => window.snapshot().mode === 'dead' && window.snapshot().beat > 1)
  await page.keyboard.up('Shift')
  await page.keyboard.up('w')
  const dead = await state()
  assert.equal(dead.deaths, 1)
  await page.mouse.click(820, 510)
  await wait(() => window.snapshot().mode === 'fly')
  assert.equal((await state()).deaths, 1)
  console.log('Cockpit, bank, crash, death count, click restart passed')
  await page.keyboard.down('Space')
  await page.keyboard.down('s')
  await page.keyboard.down('d')
  await wait(() => {
    const s = window.snapshot()
    return s.vy > 6 && s.speed < -4 && s.bank < -0.1
  })
  for (const key of ['Space', 's', 'd']) await page.keyboard.up(key)
  console.log('Ascent, reverse, right turn passed')
  const url = pathToFileURL(path.resolve('dist/index.html'))
  url.search = '?test&hud=0'
  await page.goto(url.href)
  await wait(() => window.ready)
  assert.equal(await page.locator('#hud').count(), 0)
  await page.keyboard.down('w')
  await wait(() => window.snapshot().speed > 15)
  await page.keyboard.up('w')
  console.log('Standalone build and hidden HUD passed')
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
