import fs from 'node:fs'
import { open } from './browser.mjs'
const { page, browser, errors } = await open('?hud=0&render', 1280, 720)
fs.mkdirSync('.work/filmstrip', { recursive: true })
try {
  for (const t of [
    0, 5, 9, 10, 13, 15, 16, 19, 21, 22, 25, 28, 29, 30, 31, 32, 35, 37, 40, 43, 44, 48, 51, 52, 56, 59, 60,
    64, 66, 70,
  ]) {
    const data = await page.evaluate(
      (i) => {
        window.frame(i)
        return document.querySelector('canvas').toDataURL('image/jpeg', 0.96).split(',')[1]
      },
      Math.round(t * 60),
    )
    fs.writeFileSync('.work/filmstrip/' + String(t).padStart(2, '0') + '.jpg', Buffer.from(data, 'base64'))
  }
  if (errors.length) throw Error(errors.join('\n'))
} finally {
  await browser.close()
}
