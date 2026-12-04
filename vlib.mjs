import './mute-auto.mjs'
import { chromium, webkit } from 'playwright'
import { spawn } from 'node:child_process'
import { mkdirSync } from 'node:fs'
export const ROOT = import.meta.dirname
mkdirSync(ROOT + '/shots', { recursive: true })
export async function startServer(port) {
  const server = spawn(process.execPath, ['server.mjs'], { cwd: ROOT, env: { ...process.env, PORT: String(port) } })
  await new Promise(r => setTimeout(r, 500))
  return server
}
export const GL = { args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }
export const results = []
let pass = 0, fail = 0
export async function t(name, fn) {
  try { const r = await fn(); if (r === false) throw new Error('false'); pass++; results.push(`ok   ${name}${r && r !== true ? '  ' + JSON.stringify(r) : ''}`) }
  catch (e) { fail++; results.push(`FAIL ${name}  ${e.message.split('\n')[0]}`) }
}
export const expect = (c, m) => { if (!c) throw new Error(m) }
export const wait = ms => new Promise(r => setTimeout(r, ms))
export function summary() { console.log(results.join('\n')); console.log(`\n${pass} ok / ${fail} fail`); return fail }
export async function openPage(browser, url, size, name = '') {
  const ctx = await browser.newContext({ locale: 'ja-JP', viewport: size, deviceScaleFactor: 2, hasTouch: true, isMobile: true })
  const p = await ctx.newPage(); p.errs = []
  p.on('pageerror', e => p.errs.push('pageerror ' + e.message))
  p.on('console', m => { if (m.type() === 'error') p.errs.push('console ' + m.text()) })
  p.on('requestfailed', r => p.errs.push('reqfail ' + r.url()))
  await p.goto(url); await p.waitForFunction(() => window.__fReady || window.__gReady, null, { timeout: 15000 })
  return p
}
// 本物の指（touch イベント）でドラッグ。chromium は CDP、WebKit は mouse で代用
export async function finger(p, pts, { step = 14, hold = 0 } = {}) {
  const path = []
  for (let i = 0; i < pts.length - 1; i++) {
    const [a, b] = [pts[i], pts[i + 1]], n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / step))
    for (let k = 1; k <= n; k++) path.push({ x: a.x + (b.x - a.x) * k / n, y: a.y + (b.y - a.y) * k / n })
  }
  if (p.cdp === undefined) { try { p.cdp = await p.context().newCDPSession(p) } catch (e) { p.cdp = null } }
  if (p.cdp) {
    const tp = (x, y) => [{ x, y, id: 1, radiusX: 8, radiusY: 8, force: 0.5 }]
    await p.cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: tp(pts[0].x, pts[0].y) })
    for (const q of path) { await p.cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: tp(q.x, q.y) }); await wait(8) }
    if (hold) await wait(hold)
    await p.cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  } else {
    await p.mouse.move(pts[0].x, pts[0].y); await p.mouse.down()
    for (const q of path) { await p.mouse.move(q.x, q.y); await wait(8) }
    if (hold) await wait(hold)
    await p.mouse.up()
  }
}
export async function tap(p, x, y) { await p.touchscreen.tap(x, y) }
export async function tapEl(p, sel) { const r = await p.locator(sel).boundingBox(); await p.touchscreen.tap(r.x + r.width / 2, r.y + r.height / 2) }
export const SIZES = [{ width: 360, height: 640 }, { width: 390, height: 844 }, { width: 430, height: 932 }]
export const overflow = p => p.evaluate(() => ({ sw: document.documentElement.scrollWidth, sh: document.documentElement.scrollHeight, w: innerWidth, h: innerHeight }))
