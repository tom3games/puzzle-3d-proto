import './mute-auto.mjs'
import { chromium, webkit } from 'playwright'
import { startServer, GL, t, expect, wait, summary, openPage, finger, tapEl, tap, SIZES, overflow, ROOT } from './vlib.mjs'
const PORT = Number(process.env.VPORT || 5351)
const server = await startServer(PORT)
const URL0 = `http://localhost:${PORT}/g/`
const engine = process.env.ENGINE === 'webkit' ? webkit : chromium
const browser = await engine.launch(engine === chromium ? GL : {})
const G = (p, fn, arg) => p.evaluate(fn, arg)

async function pickAndRotate(p, tile) {
  const c = await G(p, k => window.__g.tileXY(k), tile); await tap(p, c.x, c.y); await wait(350)
  const plan = await G(p, () => window.__g.plan())
  for (const k of plan) { await tapEl(p, '#r' + k); await wait(120) }
  await wait(300)
  return plan
}
async function dragToHole(p) {
  const a = await G(p, () => window.__g.pieceXY()), h = await G(p, () => window.__g.holeXY())
  await finger(p, [{ x: a.x, y: a.y }, { x: h.x, y: h.y }], { step: 10 }); await wait(500)
}

await t('起動: エラー無し・開始→1問目', async () => {
  const p = await openPage(browser, URL0, SIZES[1])
  expect(await p.locator('#start').isVisible(), 'start')
  await p.screenshot({ path: ROOT + '/shots/g-00-start.png' })
  await tapEl(p, '#go'); await wait(500)
  expect(await G(p, () => window.__g.phase) === 'play', 'play')
  await p.screenshot({ path: ROOT + '/shots/g-01-q1.png' })
  expect(p.errs.length === 0, p.errs.join(' | ')); await p.context().close()
})

for (const sz of SIZES) await t(`一画面 ${sz.width}x${sz.height}: はみ出し無し・穴とタイルと回転ボタンが画面内`, async () => {
  const p = await openPage(browser, URL0, sz)
  await tapEl(p, '#go'); await wait(400)
  const o = await overflow(p); expect(o.sw <= o.w && o.sh <= o.h, 'overflow ' + JSON.stringify(o))
  for (let q = 0; q < 3; q++) {
    // 各問題の初期カメラで穴が見えている・選んだ後のかけらも画面内
    await G(p, i => { window.__g.setTime(99) }, 0)
    const h = await G(p, () => window.__g.holeXY()); expect(h.x > 10 && h.x < sz.width - 10 && h.y > 60 && h.y < sz.height - 200, `Q${q + 1} 穴が画面外 ${JSON.stringify(h)}`)
    await tap(p, (await G(p, () => window.__g.tileXY(0))).x, (await G(p, () => window.__g.tileXY(0))).y); await wait(500)
    const pc = await G(p, () => window.__g.pieceXY()); expect(pc.x > 20 && pc.x < sz.width - 20 && pc.y > 60 && pc.y < sz.height - 190, `Q${q + 1} かけらが画面外 ${JSON.stringify(pc)}`)
    if (q === 1) await p.screenshot({ path: ROOT + `/shots/g-size-${sz.width}.png` })
    // 次の問題へ（内部で進める: 正解の道をたどる）
    await tapEl(p, '#go').catch(() => {})
    const ci = await G(p, () => window.__g.correctTile()); await pickAndRotate(p, ci); await dragToHole(p)
    await p.waitForFunction(() => window.__g.phase === 'clear' || window.__g.phase === 'over', null, { timeout: 5000 })
    if (q < 2) await p.waitForFunction(() => window.__g.phase === 'play', null, { timeout: 6000 })
  }
  const bad = ['#rX', '#rY', '#rZ', '.tile'].filter(async s => false)
  expect(p.errs.length === 0, p.errs.join('|')); await p.context().close()
})

await t('通し: 3問を本物の指で解く（選ぶ→回す→つかんで穴へ）→クリア→結果→もういちど', async () => {
  const p = await openPage(browser, URL0, SIZES[1])
  await tapEl(p, '#go'); await wait(500)
  for (let q = 0; q < 3; q++) {
    const ci = await G(p, () => window.__g.correctTile())
    const plan = await pickAndRotate(p, ci)
    if (q === 0) await p.screenshot({ path: ROOT + '/shots/g-02-rotating.png' })
    expect(await G(p, () => window.__g.matches()), `Q${q + 1} 回した後に合っていない plan=${plan}`)
    // つかんで穴の途中を撮る
    const a = await G(p, () => window.__g.pieceXY()), h = await G(p, () => window.__g.holeXY())
    if (q === 1) { await finger(p, [{ x: a.x, y: a.y }, { x: (a.x + h.x) / 2, y: (a.y + h.y) / 2 }], { step: 10, hold: 1 }) }
    await dragToHole(p).catch(() => {})
    if (q === 1) await p.screenshot({ path: ROOT + '/shots/g-03-q2-done.png' })
    await p.waitForFunction(() => window.__g.phase === 'clear' || window.__g.phase === 'over', null, { timeout: 4000 })
    await wait(500); await p.screenshot({ path: ROOT + `/shots/g-04-clear-${q + 1}.png` })
    if (q < 2) await p.waitForFunction(() => window.__g.phase === 'play', null, { timeout: 6000 })
  }
  await p.waitForSelector('#result:visible', { timeout: 6000 })
  expect(await G(p, () => window.__g.solved) === 3, 'solved')
  await p.screenshot({ path: ROOT + '/shots/g-05-result.png' })
  await tapEl(p, '#again'); await wait(400)
  expect(await G(p, () => window.__g.phase) === 'play' && await G(p, () => window.__g.qi) === 0, 'もういちど')
  expect(p.errs.length === 0, p.errs.join(' | ')); await p.context().close()
})

await t('間違い: 偽物の形・違う向きでは入らず、3秒減って続けられる', async () => {
  const p = await openPage(browser, URL0, SIZES[1])
  await tapEl(p, '#go'); await wait(500)
  const ci = await G(p, () => window.__g.correctTile()), wrong = [0, 1, 2].find(k => k !== ci)
  const t0 = await G(p, () => window.__g.time())
  const c = await G(p, k => window.__g.tileXY(k), wrong); await tap(p, c.x, c.y); await wait(350)
  await dragToHole(p)
  expect(await G(p, () => window.__g.mistakes) === 1, 'mistakes')
  expect(await G(p, () => window.__g.phase) === 'play', '続行')
  expect(await G(p, () => window.__g.time()) < t0 - 2.5, '3秒減る')
  await p.screenshot({ path: ROOT + '/shots/g-06-wrong.png' })
  // 正解の形でも向きが違えば入らない
  const c2 = await G(p, k => window.__g.tileXY(k), ci); await tap(p, c2.x, c2.y); await wait(350)
  if (await G(p, () => window.__g.matches())) { await tapEl(p, '#rY'); await wait(200) }
  if (await G(p, () => window.__g.matches())) { await tapEl(p, '#rX'); await wait(200) }
  expect(!(await G(p, () => window.__g.matches())), '準備: 向きが違う状態')
  await dragToHole(p)
  expect(await G(p, () => window.__g.mistakes) === 2, '向き違いが通った')
  await p.context().close()
})

await t('回す向き: ボタンを押すと輪が出て、押している間は薄く出る', async () => {
  const p = await openPage(browser, URL0, SIZES[1])
  await tapEl(p, '#go'); await wait(400)
  const ci = await G(p, () => window.__g.correctTile()), c = await G(p, k => window.__g.tileXY(k), ci); await tap(p, c.x, c.y); await wait(400)
  expect(!(await G(p, () => window.__g.ringVisible())), '最初から輪が出ている')
  await tapEl(p, '#rY'); await wait(150)
  expect(await G(p, () => window.__g.ringVisible()), '回した直後に輪が出ない')
  await wait(1500)
  expect(!(await G(p, () => window.__g.ringVisible())), '輪が消えない')
  await p.screenshot({ path: ROOT + '/shots/g-08-ring-clean.png' })
  await p.context().close()
})

await t('時間切れ → 結果 → もういちど', async () => {
  const p = await openPage(browser, URL0, SIZES[1])
  await tapEl(p, '#go'); await wait(400)
  await G(p, () => window.__g.setTime(0.3)); await wait(700)
  expect(await G(p, () => window.__g.phase) === 'over', 'over')
  expect(await p.locator('#result').isVisible(), 'result')
  await p.screenshot({ path: ROOT + '/shots/g-07-timeup.png' })
  await tapEl(p, '#again'); await wait(300)
  expect(await G(p, () => window.__g.phase) === 'play', 'retry')
  await p.context().close()
})

await t('操作: 何も無い所はカメラ・かけらをつかむとカメラは動かない・タイルを押しても穴の外では入らない', async () => {
  const p = await openPage(browser, URL0, SIZES[1])
  await tapEl(p, '#go'); await wait(400)
  const c0 = await G(p, () => window.__g.cam())
  await finger(p, [{ x: 120, y: 230 }, { x: 230, y: 230 }], { hold: 120 }); await wait(200)
  const c1 = await G(p, () => window.__g.cam()); expect(Math.abs(c1.az - c0.az) > 10, 'カメラが回らない')
  await G(p, () => window.__g.setCam(74, 20))
  const ci = await G(p, () => window.__g.correctTile()), c = await G(p, k => window.__g.tileXY(k), ci); await tap(p, c.x, c.y); await wait(400)
  const a = await G(p, () => window.__g.pieceXY()), cam0 = await G(p, () => window.__g.cam())
  await finger(p, [{ x: a.x, y: a.y }, { x: 180, y: 500 }], { step: 10 }); await wait(200)
  const cam1 = await G(p, () => window.__g.cam())
  expect(Math.abs(cam1.az - cam0.az) < 0.5, 'かけらをつかんだのにカメラが動いた')
  expect(await G(p, () => window.__g.mistakes) === 0 && await G(p, () => window.__g.phase) === 'play', '穴の外で判定された')
  await p.context().close()
})
await browser.close(); server.kill()
const f = summary(); process.exit(f ? 1 : 0)
