import './mute-auto.mjs'
import { chromium } from 'playwright'
const b = await chromium.launch({ args: ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'] })
for (const g of ['f','g']) {
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }); const p = await c.newPage(); const errs = []
  p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type()==='error') errs.push(m.text()) })
  await p.goto(`https://tom3games.github.io/puzzle-3d-proto/${g}/`); await p.waitForFunction(() => window.__fReady || window.__gReady, null, { timeout: 20000 })
  await p.click('#go'); await p.waitForTimeout(1500)
  console.log(g, errs.length ? errs : 'ok')
}
await b.close()
