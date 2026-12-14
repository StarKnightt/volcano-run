import { chromium } from 'playwright'
export async function open(query = '?hud=0&render', width = 1440, height = 810) {
  const browser = await chromium.launch({
    channel: 'chrome',
    headless: true,
    args: [
      '--ignore-gpu-blocklist',
      '--enable-gpu',
      '--use-angle=d3d11',
      '--disable-background-timer-throttling',
      '--disable-renderer-backgrounding',
      '--autoplay-policy=no-user-gesture-required',
    ],
  })
  const page = await browser.newPage({ viewport: { width, height } })
  const errors = []
  page.on('console', (e) => {
    if (e.type() === 'error') errors.push(e.text())
    if (e.type() !== 'debug') console.log(e.text().slice(0, 2200))
  })
  page.on('pageerror', (e) => {
    errors.push(e.message)
    console.error(e)
  })
  try {
    await page.goto('http://localhost:5173/' + query)
    await page.waitForFunction(() => window.ready, null, { timeout: 25000 })
    console.log(
      await page.evaluate(() => {
        const gl = document.querySelector('canvas').getContext('webgl2')
        return gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)
      }),
    )
    return { page, browser, errors }
  } catch (e) {
    await browser.close()
    throw e
  }
}
