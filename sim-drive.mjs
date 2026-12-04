// iOS シミュレーターの Safari を idb の本物のタップとスワイプで動かして最後まで通す。page は ?dbg=1 で状態を /__dbg に送る
import { execFileSync } from 'node:child_process'
const U = '337029F8-9B57-43CB-B39B-3B26B9EB4667', PORT = process.env.SPORT || 5361, OFF = 61
const game = process.argv[2] || 'g', SID = String(Date.now())
const sh = (...a) => execFileSync(a[0], a.slice(1), { encoding: 'utf8' })
const idb = (...a) => sh('idb', 'ui', ...a, '--udid', U)
const tap = (x, y) => idb('tap', String(Math.round(x)), String(Math.round(y + OFF)))
const swipe = (a, b, d = 0.5) => idb('swipe', String(Math.round(a.x)), String(Math.round(a.y + OFF)), String(Math.round(b.x)), String(Math.round(b.y + OFF)), '--duration', String(d))
const shot = n => sh('xcrun', 'simctl', 'io', U, 'screenshot', `${process.cwd()}/shots/${n}`)
const wait = ms => new Promise(r => setTimeout(r, ms))
const st = async () => { for (let i = 0; i < 12; i++) { try { const j = JSON.parse(await (await fetch(`http://localhost:${PORT}/__dbg`)).text()); if (j.sid === SID && (game === 'g' ? 'tiles' in j : 'sec' in j)) return j } catch (e) {} await wait(120) } return {} }
async function until(fn, ms = 20000) { const t0 = Date.now(); for (;;) { const s = await st(); if (fn(s)) return s; if (Date.now() - t0 > ms) throw new Error('待ち切れ ' + JSON.stringify(s).slice(0, 200)); await wait(300) } }
const norm = a => ((a + 540) % 360) - 180
sh('xcrun', 'simctl', 'openurl', U, `http://localhost:${PORT}/${game}/?dbg=1&slow=1&sid=${SID}`)
await wait(4000)
const log = []
if (game === 'g') {
  tap(201, 447)   // はじめる（開始画面の中央）
  for (let q = 0; q < 3; q++) {
    let s = await until(x => x.ph === 'play')
    if (q === 0) shot('ios-g-1-q1.png')
    tap(s.tiles[s.ok].x, s.tiles[s.ok].y); s = await until(x => x.plan)
    const BX = { Y: 72, X: 201, Z: 330 }
    for (const k of s.plan) { tap(BX[k], 574); await wait(700) }
    if (q === 0) shot('ios-g-2-rot.png')
    s = await until(x => x.piece && x.ph === 'play'); await wait(500); s = await st()
    swipe(s.piece, s.hole, 0.5)
    s = await until(x => x.ph === 'clear' || x.ph === 'over', 8000)
    log.push(`Q${q + 1}: ${s.ph}`)
    if (q === 1) shot('ios-g-3-clear.png')
    if (q < 2) await until(x => x.ph === 'play', 8000)
  }
  await wait(2500); shot('ios-g-4-result.png')
  log.push('結果: ' + (await st()).ph)
} else {
  tap(201, 447)
  for (let q = 0; q < 3; q++) {
    let s = await until(x => x.ph === 'search')
    if (q === 0) shot('ios-f-1-scatter.png')
    for (let i = 0; i < 20; i++) {
      s = await st(); if (s.ph !== 'search') break
      const daz = norm(s.sec.az - s.cam.az), del = s.sec.el - s.cam.el
      let dx = -daz / 0.42, dy = del / 0.32
      const big = Math.hypot(daz, del) > 15, lim = big ? 190 : 45
      const m = Math.max(Math.abs(dx), Math.abs(dy) * 1.4, 1); if (m > lim) { dx *= lim / m; dy *= lim / m }
      const sx = Math.min(360, Math.max(40, 201 - dx / 2)), sy = 250 - dy / 2
      swipe({ x: sx, y: sy }, { x: sx + dx, y: sy + dy }, big ? 0.5 : 0.9); await wait(500)
      if (q === 0 && i === 0) shot('ios-f-2-mid.png')
    }
    s = await until(x => x.ph === 'manual' || x.ph === 'clear', 15000)
    if (q === 0) shot('ios-f-3-built.png')
    if (s.ph === 'manual') {
      await wait(900); shot('ios-f-4-manual.png')
      for (let k = 0; k < 8; k++) { await wait(700); s = await st(); const l = s.loose && s.loose[0]; if (!l) break; swipe({ x: l.x, y: l.y }, l.slot, 0.8); await wait(900) }
      s = await until(x => x.ph === 'clear', 8000)
    }
    log.push(`Q${q + 1}: clear`)
    await wait(3200); tap(201, 668); await wait(800)
  }
  await wait(500); shot('ios-f-5-result.png'); log.push('結果: ' + (await st()).ph)
}
console.log(log.join('\n'))
