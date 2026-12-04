import './mute-auto.mjs'
import { chromium } from 'playwright'
import { startServer, GL, wait, openPage, tapEl, SIZES } from './vlib.mjs'
const server = await startServer(5371)
const b = await chromium.launch(GL)
for (const [label, qs] of [['前 (0.78-1.32, 70度)', 'smin=0.78&smax=1.32&min=70&sel=0'], ['後 (既定)', ''], ['試 0.55-1.6', 'smin=0.55&smax=1.6']]) {
  const out = []
  for (const q of [1, 2, 3]) {
    const p = await openPage(b, `http://localhost:5371/f/?q=${q}&${qs}`, SIZES[1])
    await tapEl(p, '#go'); await wait(300)
    const sc = []; let ins = 0, tot = 0
    for (let i = 0; i < 8; i++) {
      await p.evaluate(() => document.getElementById('retry').click()); await wait(450)
      sc.push(await p.evaluate(() => window.__f.iou().iou))
      const r = await p.evaluate(() => { const n = window.__f.count(), o = []; for (let k = 0; k < n; k++) o.push(window.__f.pieceXY(k)); return o })
      for (const pt of r) { tot++; if (pt.x > 4 && pt.x < 386 && pt.y > 50 && pt.y < 784) ins++ }
    }
    out.push(`q${q} シルエット重なり率(IoU) 平均 ${(sc.reduce((a, c) => a + c, 0) / sc.length).toFixed(2)} 最大 ${Math.max(...sc).toFixed(2)} / 画面内 ${(ins / tot * 100).toFixed(0)}%`)
    await p.context().close()
  }
  console.log(label + '\n  ' + out.join('\n  '))
}
await b.close(); server.kill()
