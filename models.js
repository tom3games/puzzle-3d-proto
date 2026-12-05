// 題材のモデルは全部プログラムで組む（箱・円柱・半球・三角柱）。外から取った素材は無い
const B = (x, y, z, w, h, d, c, r) => ({ t: 'box', p: [x, y, z], s: [w, h, d], c, r })
const CY = (x, y, z, rx, h, c, rz) => ({ t: 'cyl', p: [x, y, z], s: [rx, h, rz ?? rx], c })
const DO = (x, y, z, rx, ry, c) => ({ t: 'dome', p: [x, y, z], s: [rx, ry, rx], c })
const TR = (x, y, z, w, h, d, c) => ({ t: 'tri', p: [x, y, z], s: [w, h, d], c })

// ---------- F: 視点で組み上がる ----------
const pig = () => {
  const P = '#f3a9bb', P2 = '#e48ca3', K = '#2a2326'
  return {
    id: 'pig', name: 'ぶた', view: { az: 38, el: 14 }, tol: 6, manual: [],
    pieces: [
      { id: 'body', parts: [B(0, 1.3, 0, 3.2, 1.8, 2.2, P)] },
      { id: 'legFL', parts: [B(1.05, 0.4, 0.7, 0.65, 0.8, 0.65, P2)] },
      { id: 'legFR', parts: [B(-1.05, 0.4, 0.7, 0.65, 0.8, 0.65, P2)] },
      { id: 'legBL', parts: [B(1.05, 0.4, -0.7, 0.65, 0.8, 0.65, P2)] },
      { id: 'legBR', parts: [B(-1.05, 0.4, -0.7, 0.65, 0.8, 0.65, P2)] },
      { id: 'head', parts: [B(0, 1.75, 1.75, 1.9, 1.7, 1.5, P), B(0.55, 2.0, 2.52, 0.24, 0.32, 0.1, K), B(-0.55, 2.0, 2.52, 0.24, 0.32, 0.1, K)] },
      { id: 'snout', parts: [B(0, 1.55, 2.78, 1.0, 0.7, 0.5, P2), B(0.2, 1.55, 3.05, 0.16, 0.2, 0.06, K), B(-0.2, 1.55, 3.05, 0.16, 0.2, 0.06, K)] },
      { id: 'earL', parts: [B(0.72, 2.75, 1.5, 0.6, 0.7, 0.25, P2, [0, 0, -0.35])] },
      { id: 'earR', parts: [B(-0.72, 2.75, 1.5, 0.6, 0.7, 0.25, P2, [0, 0, 0.35])] },
      { id: 'tail', parts: [B(0, 1.95, -1.5, 0.22, 0.22, 0.7, P2, [0.5, 0, 0])] },
    ],
  }
}
const house = () => {
  const wall = '#f3e6c4', roof = '#c4553b', th = 0.5, hw = 2.35, rise = 1.3
  const L = Math.hypot(hw, rise), ang = Math.atan2(rise, hw)
  return {
    id: 'house', name: 'いえ', view: { az: -32, el: 24 }, tol: 5, manual: [],
    pieces: [
      { id: 'grass', parts: [B(0, 0.12, 0, 5.4, 0.24, 4.0, '#86b866')] },
      { id: 'walls', parts: [B(0, 1.3, 0, 4, 2.2, 3, wall)] },
      { id: 'roofL', parts: [B(-hw / 2, 2.4 + rise / 2, 0, L, th * 0.6, 3.5, roof, [0, 0, ang])] },
      { id: 'roofR', parts: [B(hw / 2, 2.4 + rise / 2, 0, L, th * 0.6, 3.5, roof, [0, 0, -ang])] },
      { id: 'gable', parts: [TR(0, 2.4 + 1.05 / 2 + 0.02, 1.52, 4, 1.1, 0.12, wall)] },
      { id: 'door', parts: [B(0.8, 1.05, 1.54, 0.95, 1.5, 0.12, '#7a4a2b'), B(1.1, 1.05, 1.62, 0.1, 0.1, 0.06, '#f0d25a')] },
      { id: 'window', parts: [B(-1.0, 1.55, 1.54, 1.05, 1.05, 0.1, '#ffffff'), B(-1.0, 1.55, 1.6, 0.8, 0.8, 0.06, '#8cc7e8')] },
      { id: 'chimney', parts: [B(1.15, 3.25, -0.6, 0.65, 1.3, 0.65, '#9c4a3c')] },
    ],
  }
}
const burger = () => {
  const bun = '#dfa056'
  const seeds = []
  const sp = [[-0.7, 1.55, 0.2], [0.5, 1.6, -0.5], [0.8, 1.35, 0.9], [-0.2, 1.65, -0.2], [-1.1, 1.2, -0.6], [0.1, 1.3, 1.25], [1.15, 1.1, -0.3], [-0.6, 1.25, 1.0]]
  for (const [x, y, z] of sp) seeds.push(B(x, y, z, 0.28, 0.1, 0.16, '#f6ecd0', [0.3, x, 0]))
  return {
    id: 'burger', name: 'ハンバーガー', view: { az: 24, el: 20 }, tol: 5, manual: ['cheese', 'tomato', 'top'],
    pieces: [
      { id: 'bottom', parts: [CY(0, 0.35, 0, 1.9, 0.7, '#d0924c')] },
      { id: 'patty', parts: [CY(0, 0.95, 0, 2.0, 0.55, '#5a3320')] },
      { id: 'cheese', parts: [B(0, 1.32, 0, 3.5, 0.14, 3.5, '#f4c33e', [0, 0.785, 0])] },
      { id: 'lettuce', parts: [CY(0, 1.52, 0, 2.2, 0.26, '#78c044')] },
      { id: 'tomato', parts: [CY(0, 1.8, 0, 1.75, 0.3, '#d63a2c')] },
      { id: 'top', parts: [DO(0, 1.95, 0, 1.95, 1.5, bun), ...seeds.map(s => ({ ...s, p: [s.p[0], s.p[1] + 0.95, s.p[2]] }))] },
    ],
  }
}

// ---- 2026-12-05 追加（本人「Fよかったかも。もっと増やして」）。やさしい順に並べる ----
const rot = (part, r) => ({ ...part, r })
const PI = Math.PI
const onigiri = () => ({
  id: 'onigiri', name: 'おにぎり', view: { az: 18, el: 12 }, tol: 7, manual: [],
  pieces: [
    { id: 'rice', parts: [TR(0, 1.35, 0, 3.2, 2.7, 1.4, '#f7f4ec')] },
    { id: 'nori', parts: [B(0, 0.55, 0, 1.5, 1.1, 1.52, '#1f2a22')] },
    { id: 'ume', parts: [rot(DO(0, 1.75, 0.7, 0.32, 0.22, '#c9303e'), [PI / 2, 0, 0])] },
    { id: 'goma', parts: [B(-0.55, 1.1, 0.72, 0.12, 0.07, 0.04, '#2a2326'), B(0.5, 1.25, 0.72, 0.12, 0.07, 0.04, '#2a2326'), B(0.15, 2.2, 0.72, 0.12, 0.07, 0.04, '#2a2326')] },
    { id: 'plate', parts: [CY(0, 0.0, 0, 2.2, 0.12, '#e9e2d0')] },
  ],
})
const mushroom = () => {
  const cy = 1.7, rx = 1.8, ry = 1.3
  const spot = (th, ph, r) => DO(rx * Math.sin(th) * Math.cos(ph), cy + ry * Math.cos(th) + 0.02, rx * Math.sin(th) * Math.sin(ph), r, r * 0.45, '#fbf6ea')
  return {
    id: 'mushroom', name: 'きのこ', view: { az: 22, el: 20 }, tol: 6, manual: [],
    pieces: [
      { id: 'grass', parts: [CY(0, 0.08, 0, 2.3, 0.16, '#86b866')] },
      { id: 'stem', parts: [CY(0, 0.95, 0, 0.6, 1.8, '#f2e8d5')] },
      { id: 'cap', parts: [DO(0, cy, 0, rx, ry, '#d23b2e')] },
      { id: 'spotsA', parts: [spot(0.15, 0, 0.42), spot(0.75, 1.3, 0.32)] },
      { id: 'spotsB', parts: [spot(0.8, 2.6, 0.3), spot(0.95, 0.6, 0.26), spot(0.7, -0.6, 0.28)] },
    ],
  }
}
const car = () => {
  const blue = '#2f7fd1', W = '#222428'
  const wheel = (x, z) => rot(CY(x, 0.45, z, 0.46, 0.34, W), [PI / 2, 0, 0])
  return {
    id: 'car', name: 'くるま', view: { az: 58, el: 16 }, tol: 5, manual: [],
    pieces: [
      { id: 'body', parts: [B(0, 0.9, 0, 4.2, 0.85, 2.0, blue)] },
      { id: 'cabin', parts: [B(-0.25, 1.68, 0, 2.2, 0.75, 1.8, blue), B(-0.25, 1.7, 0, 1.9, 0.5, 1.84, '#bfe3f5')] },
      { id: 'wFL', parts: [wheel(1.35, 1.0)] }, { id: 'wFR', parts: [wheel(1.35, -1.0)] },
      { id: 'wBL', parts: [wheel(-1.35, 1.0)] }, { id: 'wBR', parts: [wheel(-1.35, -1.0)] },
      { id: 'lights', parts: [B(2.12, 1.0, 0.6, 0.06, 0.26, 0.36, '#ffe680'), B(2.12, 1.0, -0.6, 0.06, 0.26, 0.36, '#ffe680')] },
    ],
  }
}
const rocket = () => {
  const R = '#d63a2c'
  return {
    id: 'rocket', name: 'ロケット', view: { az: 25, el: 12 }, tol: 5, manual: [],
    pieces: [
      { id: 'body', parts: [CY(0, 2.3, 0, 0.8, 3.2, '#f2f2f2')] },
      { id: 'nose', parts: [DO(0, 3.9, 0, 0.8, 1.1, R)] },
      { id: 'stripe', parts: [CY(0, 1.3, 0, 0.83, 0.3, R)] },
      { id: 'window', parts: [rot(CY(0, 2.9, 0.78, 0.32, 0.12, '#5fb3e6'), [PI / 2, 0, 0])] },
      { id: 'finL', parts: [TR(-1.05, 1.05, 0, 0.9, 1.4, 0.14, R)] },
      { id: 'finR', parts: [TR(1.05, 1.05, 0, 0.9, 1.4, 0.14, R)] },
      { id: 'finB', parts: [rot(TR(0, 1.05, -1.05, 0.9, 1.4, 0.14, R), [0, PI / 2, 0])] },
      { id: 'flame', parts: [rot(DO(0, 0.7, 0, 0.55, 0.9, '#ffb02e'), [PI, 0, 0])] },
    ],
  }
}
const cake = () => {
  const sp = '#f7e3c8', cr = '#ffffff', berries = [], candles = []
  for (let k = 0; k < 6; k++) { const a = k / 6 * PI * 2; berries.push(DO(Math.cos(a) * 1.45, 1.94, Math.sin(a) * 1.45, 0.28, 0.36, '#e0313f')) }
  for (const [x, z, c] of [[-0.45, 0.2, '#6fb3e0'], [0.4, 0.3, '#f2a0c0'], [0, -0.45, '#9ed07a']]) candles.push(CY(x, 2.35, z, 0.08, 0.8, c), DO(x, 2.75, z, 0.09, 0.2, '#ffcc33'))
  return {
    id: 'cake', name: 'ケーキ', view: { az: 20, el: 28 }, tol: 5, manual: ['candles'],
    pieces: [
      { id: 'plate', parts: [CY(0, 0.08, 0, 2.5, 0.16, '#ffffff')] },
      { id: 'layer1', parts: [CY(0, 0.62, 0, 1.9, 0.9, sp)] },
      { id: 'band', parts: [CY(0, 1.1, 0, 1.95, 0.12, cr)] },
      { id: 'layer2', parts: [CY(0, 1.45, 0, 1.9, 0.62, sp)] },
      { id: 'top', parts: [CY(0, 1.84, 0, 1.96, 0.18, cr)] },
      { id: 'berriesA', parts: berries.slice(0, 3) },
      { id: 'berriesB', parts: berries.slice(3) },
      { id: 'candles', parts: candles },
    ],
  }
}
const turtle = () => {
  const G = '#9acb6b'
  return {
    id: 'turtle', name: 'かめ', view: { az: 40, el: 26 }, tol: 5, manual: [],
    pieces: [
      { id: 'shell', parts: [DO(0, 0.6, 0, 1.9, 1.3, '#3f8f4f')] },
      { id: 'rim', parts: [CY(0, 0.6, 0, 1.98, 0.2, '#2f6f3c')] },
      { id: 'patch', parts: [DO(0, 1.72, 0, 0.75, 0.22, '#5aa865'), DO(0.95, 1.35, 0.55, 0.45, 0.15, '#5aa865'), DO(-0.95, 1.35, -0.55, 0.45, 0.15, '#5aa865')] },
      { id: 'head', parts: [B(0, 0.75, 2.2, 0.9, 0.75, 0.9, G), B(0.25, 0.92, 2.66, 0.14, 0.16, 0.04, '#2a2326'), B(-0.25, 0.92, 2.66, 0.14, 0.16, 0.04, '#2a2326')] },
      { id: 'legFL', parts: [B(1.35, 0.3, 1.1, 0.7, 0.6, 0.7, G)] }, { id: 'legFR', parts: [B(-1.35, 0.3, 1.1, 0.7, 0.6, 0.7, G)] },
      { id: 'legBL', parts: [B(1.35, 0.3, -1.1, 0.7, 0.6, 0.7, G)] }, { id: 'legBR', parts: [B(-1.35, 0.3, -1.1, 0.7, 0.6, 0.7, G)] },
      { id: 'tail', parts: [B(0, 0.45, -2.05, 0.3, 0.25, 0.5, G)] },
    ],
  }
}
const robot = () => {
  const M = '#c7d0d8', M2 = '#9aa4ad'
  return {
    id: 'robot', name: 'ロボット', view: { az: -25, el: 16 }, tol: 5, manual: ['antenna'],
    pieces: [
      { id: 'legL', parts: [B(0.5, 0.8, 0, 0.6, 1.6, 0.7, M2)] }, { id: 'legR', parts: [B(-0.5, 0.8, 0, 0.6, 1.6, 0.7, M2)] },
      { id: 'body', parts: [B(0, 2.4, 0, 2.0, 1.6, 1.2, M), B(0, 2.5, 0.62, 1.0, 0.6, 0.06, '#3b82c4')] },
      { id: 'armL', parts: [B(1.35, 2.4, 0, 0.45, 1.5, 0.5, M2)] }, { id: 'armR', parts: [B(-1.35, 2.4, 0, 0.45, 1.5, 0.5, M2)] },
      { id: 'head', parts: [B(0, 3.75, 0, 1.2, 1.0, 1.0, M), B(0.27, 3.8, 0.51, 0.25, 0.2, 0.04, '#ffd64a'), B(-0.27, 3.8, 0.51, 0.25, 0.2, 0.04, '#ffd64a')] },
      { id: 'antenna', parts: [CY(0, 4.5, 0, 0.06, 0.5, '#555555'), DO(0, 4.74, 0, 0.16, 0.16, '#e0313f')] },
    ],
  }
}
const deer = () => {
  const C = '#b07a45', C2 = '#9a6638', A = '#e8dcc0'
  return {
    id: 'deer', name: 'しか', view: { az: 50, el: 12 }, tol: 5, manual: [],
    pieces: [
      { id: 'body', parts: [B(0, 2.0, 0, 1.4, 1.2, 2.8, C), B(0.71, 2.1, 0.3, 0.02, 0.14, 0.14, '#f5efe2'), B(0.71, 2.25, -0.5, 0.02, 0.14, 0.14, '#f5efe2'), B(-0.71, 2.15, -0.1, 0.02, 0.14, 0.14, '#f5efe2')] },
      { id: 'legFL', parts: [B(0.45, 0.75, 1.0, 0.35, 1.5, 0.35, C2)] }, { id: 'legFR', parts: [B(-0.45, 0.75, 1.0, 0.35, 1.5, 0.35, C2)] },
      { id: 'legBL', parts: [B(0.45, 0.75, -1.0, 0.35, 1.5, 0.35, C2)] }, { id: 'legBR', parts: [B(-0.45, 0.75, -1.0, 0.35, 1.5, 0.35, C2)] },
      { id: 'neck', parts: [B(0, 2.85, 1.3, 0.6, 1.3, 0.6, C, [-0.45, 0, 0])] },
      { id: 'head', parts: [B(0, 3.55, 1.8, 0.7, 0.65, 1.1, C), B(0, 3.5, 2.37, 0.32, 0.26, 0.06, '#2a2326'), B(0.3, 3.7, 2.1, 0.06, 0.12, 0.12, '#2a2326'), B(-0.3, 3.7, 2.1, 0.06, 0.12, 0.12, '#2a2326')] },
      { id: 'ears', parts: [B(0.52, 3.85, 1.5, 0.45, 0.18, 0.25, C2), B(-0.52, 3.85, 1.5, 0.45, 0.18, 0.25, C2)] },
      { id: 'antlers', parts: [B(0.28, 4.3, 1.55, 0.1, 0.85, 0.1, A, [0, 0, -0.3]), B(-0.28, 4.3, 1.55, 0.1, 0.85, 0.1, A, [0, 0, 0.3]), B(0.55, 4.45, 1.55, 0.08, 0.4, 0.08, A, [0, 0, -1.0]), B(-0.55, 4.45, 1.55, 0.08, 0.4, 0.08, A, [0, 0, 1.0])] },
      { id: 'tail', parts: [B(0, 2.3, -1.45, 0.3, 0.4, 0.2, '#f5efe2')] },
    ],
  }
}
const lighthouse = () => {
  const W = '#f2f2f2', R = '#d63a2c'
  return {
    id: 'lighthouse', name: 'とうだい', view: { az: 20, el: 18 }, tol: 5, manual: ['roof'],
    pieces: [
      { id: 'rock', parts: [DO(0, 0, 0, 2.4, 0.9, '#7c7468')] },
      { id: 'b1', parts: [CY(0, 1.3, 0, 1.05, 1.0, W), B(0, 1.15, 1.04, 0.5, 0.8, 0.1, '#5a3b24')] },
      { id: 'b2', parts: [CY(0, 2.3, 0, 0.95, 1.0, R)] },
      { id: 'b3', parts: [CY(0, 3.3, 0, 0.85, 1.0, W)] },
      { id: 'b4', parts: [CY(0, 4.3, 0, 0.75, 1.0, R)] },
      { id: 'gallery', parts: [CY(0, 4.88, 0, 1.0, 0.15, '#333333')] },
      { id: 'lamp', parts: [CY(0, 5.33, 0, 0.55, 0.75, '#ffe680')] },
      { id: 'roof', parts: [DO(0, 5.7, 0, 0.65, 0.6, R)] },
    ],
  }
}
// 縦に長いお題は、散らした時にかけらが画面の外へ出ないよう小さくする
const shrink = (m, k) => ({ ...m, pieces: m.pieces.map(pc => ({ ...pc, parts: pc.parts.map(pt => ({ ...pt, p: pt.p.map(v => v * k), s: pt.s.map(v => v * k) })) })) })
export const F_MODELS = [onigiri(), mushroom(), pig(), house(), burger(), car(), shrink(rocket(), 0.66), cake(), turtle(), robot(), deer(), shrink(lighthouse(), 0.72)]

// ---------- G: 最後の1ピース（セルの単位。1セル = 1マス）----------
// 箱は min と size（セル）。hole は抜けた部品（セル座標）、cand は候補（1つ目が正解の形、あとは偽物）
const cb = (x, y, z, w, h, d, c) => ({ min: [x, y, z], size: [w, h, d], c })
const cat = () => {
  const O = '#ea9440', D = '#b9631a', K = '#2a2326'
  return {
    id: 'cat', name: 'ねこ', view: { az: 88, el: 24 }, time: 18,
    boxes: [
      cb(-2, 0, -3, 5, 4, 6, O), cb(-2, 3, 2, 5, 4, 4, O),
      cb(-2, 7, 4, 1, 2, 1, O), cb(2, 7, 4, 1, 2, 1, O), cb(-2, 7, 5, 1, 1, 1, '#f08aa3'), cb(2, 7, 5, 1, 1, 1, '#f08aa3'),
      cb(-1, 5, 6, 1, 1, 0.3, K), cb(1, 5, 6, 1, 1, 0.3, K), cb(0, 4, 6, 1, 0.7, 0.3, '#f08aa3'),
      cb(-2, -3, 2, 1, 3, 1, O), cb(2, -3, 2, 1, 3, 1, O), cb(-2, -3, -3, 1, 3, 1, O), cb(2, -3, -3, 1, 3, 1, O),
      cb(-2.05, 1, -2, 5.1, 1, 1, D), cb(-2.05, 2, 0, 5.1, 1, 1, D),
    ],
    cells: [],
    hole: { c: D, cells: [[0, 2, -4], [0, 2, -5], [0, 3, -5], [0, 4, -5]] },
    cand: [
      [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 2, 1]],
      [[0, 0, 0], [0, 1, 0], [0, 2, 0], [0, 3, 0]],
      [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 2]],
    ],
    spin: [[1, 0, 1], [0, 1, 0], [1, 0, 0]],
  }
}
// 屋根は段々のセル。欠けた所は立体のねじれた4マス
const houseG = () => {
  const roofCells = []
  const layers = [[4, -4, 6], [5, -3, 5], [6, -2, 4], [7, -1, 3], [8, 0, 2]]   // y, xmin, xmax(含まず)
  for (const [y, x0, x1] of layers) for (let x = x0; x < x1; x++) for (let z = -3; z < 4; z++) roofCells.push([x, y, z])
  const hole = [[3, 5, 3], [4, 5, 3], [3, 6, 3], [4, 5, 2]]
  const key = c => c.join()
  const hs = new Set(hole.map(key))
  return {
    id: 'house', name: 'いえ', view: { az: 30, el: 28 }, time: 20,
    boxes: [
      cb(-4, 0, -3, 10, 4, 7, '#f3e6c4'), cb(0, 0, 4, 2, 3, 0.4, '#7a4a2b'),
      cb(-3, 1.5, 4, 2, 2, 0.3, '#8cc7e8'), cb(3, 1.5, 4, 2, 2, 0.3, '#8cc7e8'),
      cb(-5, -0.4, -3.5, 12, 0.4, 8, '#86b866'),
    ],
    cells: roofCells.filter(c => !hs.has(key(c))), cellColor: '#c4553b',
    hole: { c: '#c4553b', cells: hole },
    cand: [
      [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 0, -1]],
      [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 0, 1]],
      [[0, 0, 0], [1, 0, 0], [2, 0, 0], [0, 1, 0]],
    ],
    spin: [[0, 1, 0], [1, 0, 1], [1, 1, 0]],
  }
}
const elephant = () => {
  const G = '#9aa6b0', G2 = '#7d8993', K = '#2a2326'
  return {
    id: 'elephant', name: 'ぞう', view: { az: 38, el: 20 }, time: 22,
    boxes: [
      cb(-3, 3, -4, 7, 5, 8, G), cb(-2, 4, 4, 5, 5, 4, G),
      cb(-5, 5, 3, 2, 5, 3, G2), cb(4, 5, 3, 2, 5, 3, G2),
      cb(-3, 0, 2, 2, 3, 2, G2), cb(2, 0, 2, 2, 3, 2, G2), cb(-3, 0, -4, 2, 3, 2, G2), cb(2, 0, -4, 2, 3, 2, G2),
      cb(-2, 7, 8, 1, 1, 0.3, K), cb(2, 7, 8, 1, 1, 0.3, K), cb(-2, 4, 8, 1, 1, 2, '#f4efe2'), cb(2, 4, 8, 1, 1, 2, '#f4efe2'),
      cb(0, 6, -4.5, 1, 4, 0.6, G2),
    ],
    cells: [],
    hole: { c: G, cells: [[0, 6, 8], [0, 6, 9], [0, 5, 9], [0, 4, 9], [0, 3, 9], [1, 3, 9]] },
    cand: [
      [[0, 0, 0], [0, 0, 1], [0, -1, 1], [0, -2, 1], [0, -3, 1], [1, -3, 1]],
      [[0, 0, 0], [0, 0, 1], [0, -1, 1], [0, -2, 1], [0, -3, 1], [-1, -3, 1]],
      [[0, 0, 0], [0, 0, 1], [0, -1, 1], [0, -2, 1], [0, -3, 1], [0, -3, 2]],
    ],
    spin: [[1, 1, 0], [0, 1, 1], [1, 0, 1]],
  }
}
export const G_MODELS = [cat(), houseG(), elephant()]
