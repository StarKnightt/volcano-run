import { open } from './browser.mjs'
import fs from 'node:fs'
const path = process.argv[2] || '.work/initial'
fs.mkdirSync(path, { recursive: true })
const { page, browser, errors } = await open()
try {
  for (const name of await page.evaluate(() => window.__worldTaste.cameras)) {
    const b64 = await page.evaluate((name) => {
      window.__worldTaste.setCamera(name)
      return document.querySelector('canvas').toDataURL('image/png').split(',')[1]
    }, name)
    fs.writeFileSync(path + '/' + name + '.png', Buffer.from(b64, 'base64'))
  }
  if (errors.length) throw Error(errors.join('\n'))
} finally {
  await browser.close()
}
