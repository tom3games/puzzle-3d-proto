// 人の速さのモデルで「初見で何秒かかるか」を数える（描画なし・視点の角度だけ）。F の許容角・ヒントの値は f/game.js と同じ
const D = Math.PI / 180
const vec = (a, e) => [Math.sin(a * D) * Math.cos(e * D), Math.sin(e * D), Math.cos(a * D) * Math.cos(e * D)]
const dist = (a1, e1, a2, e2) => { const p = vec(a1, e1), q = vec(a2, e2); return Math.acos(Math.max(-1, Math.min(1, p[0] * q[0] + p[1] * q[1] + p[2] * q[2]))) / D }
const rnd = (a, b) => a + Math.random() * (b - a), gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) * 2
const MODELS = [{ n: 'ぶた', az: 38, el: 14, tol: 4 }, { n: 'いえ', az: -32, el: 24, tol: 3.5 }, { n: 'ハンバーガー', az: 24, el: 20, tol: 3.5 }]
const P = Object.fromEntries(process.argv.slice(2).map(a => a.split('=')).map(([k, v]) => [k, +v]))
const VIS0 = P.vis0 ?? 30, VIS1 = P.vis1 ?? 60, HINT_T = P.hint ?? 12, TOLS = P.tolx ?? 1
function run(m) {
  let az, el
  do { az = m.az + (Math.random() < 0.5 ? -1 : 1) * rnd(90, 180); el = rnd(8, 58) } while (dist(az, el, m.az, m.el) < 100 || Math.abs(el - m.el) < 14)
  let trav = 0, t = 0, dir = [Math.random() < 0.5 ? 1 : -1, 0], phase = 'move', ph = rnd(0.8, 1.5), last = 99, lastT = 0, react = 0
  while (t < 300) {
    const d = dist(az, el, m.az, m.el)
    if (d <= m.tol * TOLS) return t
    const ramp = Math.min(1, Math.max(0, (t - HINT_T) / 20)), vis = VIS0 + ramp * (VIS1 - VIS0)
    const info = d < vis || (t > HINT_T && d < (P.mr ?? 75))
    const perceived = info ? d + gauss() * 4 : null
    if (phase === 'pause') { ph -= 0.1; if (ph <= 0) { phase = 'move'; ph = rnd(0.8, 1.6) } t += 0.1; continue }
    // 動く
    let speed = 110
    if (info) speed = Math.max(12, Math.min(110, d * 2.2))
    if (info && t - lastT >= 0.5) {
      if (last !== 99 && perceived > last + 1) { // 悪くなった: 向きを変える
        const r = Math.random(); dir = r < 0.4 ? [-dir[0], -dir[1]] : r < 0.7 ? [dir[1] || 1, dir[0]] : [-(dir[1] || 1), -dir[0]]
      }
      last = perceived; lastT = t
    }
    trav += Math.abs(dir[0]) * speed * 0.1; if (!info && trav > 300) { trav = 0; el = Math.min(70, Math.max(-5, el + (el > 40 ? -1 : 1) * rnd(15, 25))) }
    az += dir[0] * speed * 0.1 * (dir[0] ? 1 : 0); el += dir[1] * speed * 0.1 * 0.8
    if (el > 72) { el = 72; dir = [dir[0] || 1, -1] } if (el < -8) { el = -8; dir = [dir[0] || 1, 1] }
    ph -= 0.1
    if (ph <= 0) { phase = 'pause'; ph = rnd(0.2, 0.5); if (!info && Math.random() < 0.35) dir = Math.random() < 0.5 ? [Math.random() < 0.5 ? 1 : -1, 0] : [0, el > 40 ? -1 : 1]; last = 99 }
    t += 0.1
  }
  return 300
}
for (const m of MODELS) {
  const ts = Array.from({ length: 400 }, () => run(m)).sort((a, b) => a - b)
  const q = p => ts[Math.floor(p * (ts.length - 1))].toFixed(0)
  console.log(`${m.n}: 中央値 ${q(0.5)}秒  早い1割 ${q(0.1)}秒  遅い1割 ${q(0.9)}秒  最悪 ${ts.at(-1).toFixed(0)}秒`)
}
