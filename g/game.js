import { THREE, D2R, clamp, lerp, easeOutBack, buildPart, createStage, Orbit, sfxInit, noZoom, mat } from '../common.js'
import { G_MODELS } from '../models.js'

noZoom(); sfxInit()
const $ = id => document.getElementById(id)
const R = 15
const st = createStage($('cv'), { R, HW: 4.4 }); st.setView($('view'))
const orbit = new Orbit(st.camera, { R, az: 0, el: 25, minEl: 4, maxEl: 75 })
const S = { qi: 0, phase: 'menu', time: 0, solved: 0, mistakes: 0, clearAt: 0, perfect: 0, run: 0, bestRun: 0 }
let M = null   // いまの問題

// ---- セルの回転（整数の 3x3）----
const I3 = () => [[1, 0, 0], [0, 1, 0], [0, 0, 1]]
const mulM = (A, B) => A.map((r, i) => [0, 1, 2].map(j => r[0] * B[0][j] + r[1] * B[1][j] + r[2] * B[2][j]))
const mulV = (A, v) => A.map(r => r[0] * v[0] + r[1] * v[1] + r[2] * v[2])
const rot90 = a => { const [x, y, z] = a; return [[x * x, x * y - z, x * z + y], [y * x + z, y * y, y * z - x], [z * x - y, z * y + x, z * z]] }
const norm = cells => { const mn = [0, 1, 2].map(k => Math.min(...cells.map(c => c[k]))); return cells.map(c => c.map((v, k) => v - mn[k])).sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2]).map(c => c.join()).join('|') }
const minOf = cells => [0, 1, 2].map(k => Math.min(...cells.map(c => c[k])))
const rotKey = A => A.flat().join()

// ---- 見た目の部品 ----
const ghostFill = new THREE.MeshBasicMaterial({ color: 0x14203a, transparent: true, opacity: 0.55, depthWrite: false })
const ghostEdge = new THREE.LineBasicMaterial({ color: 0xffffff })
const unitGeo = new THREE.BoxGeometry(1, 1, 1), unitEdge = new THREE.EdgesGeometry(unitGeo)
function cellGroup(cells, color, origin) {
  const g = new THREE.Group(), m = mat(color), em = new THREE.LineBasicMaterial({ color: new THREE.Color(color).multiplyScalar(0.5) })
  for (const c of cells) {
    const mesh = new THREE.Mesh(unitGeo, m); mesh.position.set(c[0] - origin[0], c[1] - origin[1], c[2] - origin[2]); mesh.scale.setScalar(0.98)
    mesh.add(new THREE.LineSegments(unitEdge, em)); g.add(mesh)
  }
  return g
}
function setRot(group, A) {
  const m = new THREE.Matrix4().set(A[0][0], A[0][1], A[0][2], 0, A[1][0], A[1][1], A[1][2], 0, A[2][0], A[2][1], A[2][2], 0, 0, 0, 0, 1)
  group.quaternion.setFromRotationMatrix(m)
}

// ---- 回す向きの輪（ボタンを押している間と、回した直後に、かけらの周りに出す）----
const AXCOL = { Y: 0xe0623a, X: 0x2f8fbf, Z: 0x7a56c9 }
const ringMats = {}
function mkRing(kind, rad) {
  const g = new THREE.Group(), col = AXCOL[kind]
  const m = ringMats[kind] || (ringMats[kind] = new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0, depthTest: false }))
  const pts = []; for (let a = 25; a <= 300; a += 5) pts.push(new THREE.Vector3(Math.cos(a * D2R) * rad, Math.sin(a * D2R) * rad, 0))
  const tube = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 60, 0.11, 6), m); tube.renderOrder = 10
  const cone = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.7, 12), m); cone.renderOrder = 10
  const a = 300 * D2R; cone.position.set(Math.cos(a) * rad, Math.sin(a) * rad, 0)
  const tan = new THREE.Vector3(-Math.sin(a), Math.cos(a), 0)
  cone.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), tan)
  g.add(tube, cone); g.visible = false; return g
}
let ring = null   // { kind, group, op }
function showRing(kind, op, fade) {
  if (!M || !M.piece) return
  if (!ring || ring.kind !== kind || ring.pid !== M.piece) {
    if (ring) M.inner.remove(ring.group)
    ring = { kind, group: mkRing(kind, M.piece.c.rad * 1.0 + 0.6), pid: M.piece }
    M.inner.add(ring.group)
  }
  const a = new THREE.Vector3(...axisFor(kind))
  // 輪の面を少しカメラへ傾け、軸が画面と平行でも細い線にならないようにする（回す軸そのものは変えない）
  const toCam = M.inner.worldToLocal(st.camera.position.clone()).sub(ring.group.position).normalize()
  const sgn = Math.sign(a.dot(toCam)) || 1
  const n = a.clone().multiplyScalar(Math.cos(0.65) * sgn).addScaledVector(toCam, Math.sin(0.65)).normalize().multiplyScalar(sgn)
  ring.group.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), n)
  ring.hold = op; ring.fade = fade ? 1 : 0; ring.op = op
}
function updRing(dt) {
  if (!ring || !M || !M.piece) return
  const g = ring.group, p = M.piece
  const v = mulV(p.c.R, p.c.cen); g.position.copy(p.group.position).add(new THREE.Vector3(v[0], v[1], v[2]))
  if (ring.fade > 0) { ring.fade -= dt / 0.9; ring.op = Math.max(ring.hold * ring.fade, ring.holding ? 0.55 : 0) } else if (!ring.holding) ring.op = 0
  ringMats[ring.kind].opacity = ring.op; g.visible = ring.op > 0.01
}

// ---- 問題を作る ----
let modelG = null, tiles = []
const tileEls = [...document.querySelectorAll('.tile')]
function mkTileScene() {
  const sc = new THREE.Scene(), cam = new THREE.PerspectiveCamera(30, 1, 0.1, 50)
  cam.position.set(0, 0, 9); cam.add(new THREE.HemisphereLight(0xffffff, 0xc9b99a, 1.35))
  const d = new THREE.DirectionalLight(0xffffff, 1.4); d.position.set(2, 5, 4); cam.add(d); sc.add(cam)
  const tilt = new THREE.Group(); tilt.rotation.set(0.5, -0.65, 0); sc.add(tilt)
  return { sc, cam, tilt }
}
const tileScenes = [0, 1, 2].map(mkTileScene)

function loadQ(i) {
  if (modelG) st.scene.remove(modelG)
  S.qi = i
  const def = G_MODELS[i]
  modelG = new THREE.Group(); st.scene.add(modelG)
  const inner = new THREE.Group(); modelG.add(inner)
  // 範囲
  const mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9]
  const ext = (a, b) => { for (let k = 0; k < 3; k++) { mn[k] = Math.min(mn[k], a[k]); mx[k] = Math.max(mx[k], b[k]) } }
  def.boxes.forEach(b => ext(b.min, b.min.map((v, k) => v + b.size[k])))
  def.cells.forEach(c => ext(c, c.map(v => v + 1))); def.hole.cells.forEach(c => ext(c, c.map(v => v + 1)))
  const center = mn.map((v, k) => (v + mx[k]) / 2), maxDim = Math.max(...mn.map((v, k) => mx[k] - v))
  const u = 6.0 / maxDim
  modelG.userData.u0 = u; modelG.scale.setScalar(u); modelG.position.set(0, 0, 0); inner.position.set(-center[0], -center[1], -center[2])
  for (const b of def.boxes) inner.add(buildPart({ t: 'box', p: b.min.map((v, k) => v + b.size[k] / 2), s: b.size, c: b.c }))
  if (def.cells.length) {
    const im = new THREE.InstancedMesh(unitGeo, new THREE.MeshLambertMaterial({ color: 0xffffff }), def.cells.length)
    const base = new THREE.Color(def.cellColor), dm = new THREE.Matrix4(), col = new THREE.Color()
    def.cells.forEach((c, k) => { dm.makeScale(0.985, 0.985, 0.985).setPosition(c[0] + 0.5, c[1] + 0.5, c[2] + 0.5); im.setMatrixAt(k, dm); im.setColorAt(k, col.copy(base).multiplyScalar(0.92 + ((c[0] + c[1] + c[2]) & 1) * 0.1)) })
    inner.add(im)
  }
  // 穴（抜けた形）
  const hole = new THREE.Group()
  for (const c of def.hole.cells) {
    const m = new THREE.Mesh(unitGeo, ghostFill); m.position.set(c[0] + 0.5, c[1] + 0.5, c[2] + 0.5); m.scale.setScalar(0.96)
    m.add(new THREE.LineSegments(unitEdge, ghostEdge)); hole.add(m)
  }
  inner.add(hole)
  const hm = minOf(def.hole.cells)
  const holeCen = def.hole.cells.reduce((a, c) => a.map((v, k) => v + c[k] + 0.5), [0, 0, 0]).map(v => v / def.hole.cells.length)
  M = { def, inner, hole, holeKey: norm(def.hole.cells), hm, holeCen: new THREE.Vector3(...holeCen), cands: [], sel: -1, piece: null, spawn: null, filled: false, shake: 0 }
  // 候補: 並びをシャッフル
  const order = [0, 1, 2].sort(() => Math.random() - 0.5)
  order.forEach((ci, k) => {
    const cells = def.cand[ci], ts = tileScenes[k]
    let Rm = I3()
    const sp = def.spin[ci]
    for (let a = 0; a < 3; a++) for (let n = 0; n < sp[a]; n++) Rm = mulM(rot90([[1, 0, 0], [0, 1, 0], [0, 0, 1]][a]), Rm)
    if (ci === 0 && norm(cells.map(c => mulV(Rm, c))) === M.holeKey) Rm = mulM(rot90([0, 1, 0]), Rm)
    const cand = { k, ci, correct: ci === 0, cells, R: Rm, cen: cells.reduce((a, c) => a.map((v, j) => v + c[j]), [0, 0, 0]).map(v => v / cells.length) }
    cand.tileGroup = cellGroup(cells, def.hole.c, [0, 0, 0])
    while (ts.tilt.children.length) ts.tilt.remove(ts.tilt.children[0])
    ts.tilt.add(cand.tileGroup)
    cand.rad = Math.max(...cells.map(c => Math.hypot(c[0] - cand.cen[0], c[1] - cand.cen[1], c[2] - cand.cen[2]))) + 0.9
    M.cands.push(cand); updateTile(cand)
  })
  tileEls.forEach((e, k) => { e.classList.remove('sel', 'used') })
  orbit.az = def.view.az; orbit.el = def.view.el; orbit.stop(); orbit.apply()
  S.phase = 'play'; S.time = def.time; S.t0 = performance.now()
  $('tag').innerHTML = `No.${i + 1} / ${G_MODELS.length}<b>${def.name}</b>`
  $('stampBox').hidden = true; setRotEnabled(false)
  setMsg('下の3つから、穴に合う形をえらぶ')
  updHud()
}
const setMsg = t => { $('msg') ? ($('msg').textContent = t) : 0 }
function updateTile(c) {
  const ts = tileScenes[c.k], s = 1.9 / c.rad
  c.tileGroup.scale.setScalar(s); setRot(c.tileGroup, c.R)
  const cv = mulV(c.R, c.cen); c.tileGroup.position.set(-cv[0] * s, -cv[1] * s, -cv[2] * s)
}

// ---- 選ぶ・回す ----
function setRotEnabled(on) { ['rX', 'rY', 'rZ'].forEach(id => { $(id).disabled = !on }) }
function selectCand(k) {
  if (S.phase !== 'play') return
  Snd.init(); Snd.play('tap', { vol: 0.7 })
  const c = M.cands[k]
  if (M.sel === k) return
  M.sel = k
  tileEls.forEach((e, j) => e.classList.toggle('sel', j === k))
  if (M.piece) M.inner.remove(M.piece.group)
  const g = cellGroup(c.cells, M.def.hole.c, [0, 0, 0]); setRot(g, c.R); M.inner.add(g)
  if (!M.spawn) {
    // 穴の横に出す（画面の中心に向かって）
    const hw = M.inner.localToWorld(M.holeCen.clone()), s = st.toScreen(hw)
    const mid = st.rect.x + st.rect.w / 2, sign = s.x > mid ? -1 : 1
    const tx = clamp(s.x + sign * 110, st.rect.x + 60, st.rect.x + st.rect.w - 60), ty = clamp(s.y - 90, st.rect.y + 60, st.rect.y + st.rect.h - 60)
    const dir = new THREE.Vector3(); st.camera.getWorldDirection(dir)
    const plane = new THREE.Plane().setFromNormalAndCoplanarPoint(dir, hw.clone().addScaledVector(dir, -2)), wpos = new THREE.Vector3()
    st.ray(tx, ty).ray.intersectPlane(plane, wpos)
    M.spawn = M.inner.worldToLocal(wpos)
  }
  g.position.copy(M.spawn)
  M.piece = { group: g, c, q: g.quaternion.clone(), anim: null }
  g.scale.setScalar(0.01); M.piece.anim = { t: 0, dur: 0.22, grow: true }
  setRotEnabled(true)
  setMsg('ボタンの色の輪が、回る向き。合わせたらつかんで穴へ')
}
function axisFor(kind) {
  if (kind === 'Y') return [0, 1, 0]
  const m = st.camera.matrixWorld.elements
  const right = [m[0], m[2]], fwd = [-m[8], -m[10]]
  const ri = Math.abs(right[0]) >= Math.abs(right[1]) ? 0 : 1
  const a = [0, 0, 0]
  if (kind === 'X') a[ri === 0 ? 0 : 2] = Math.sign(right[ri]) || 1
  else { const o = 1 - ri; a[o === 0 ? 0 : 2] = Math.sign(fwd[o]) || 1 }
  return a
}
function pressRot(kind) {
  if (S.phase !== 'play' || !M.piece) return
  Snd.init(); Snd.play('rot', { vol: 0.9 })
  const c = M.piece.c
  c.R = mulM(rot90(axisFor(kind)), c.R)
  const g = M.piece.group, q0 = g.quaternion.clone()
  setRot(g, c.R); M.piece.q = g.quaternion.clone(); g.quaternion.copy(q0)
  updateTile(c)
  showRing(kind, 0.95, true)
}
const matches = c => norm(c.cells.map(v => mulV(c.R, v))) === M.holeKey

// ---- つかむ ----
const cv = $('cv'); let drag = null
function pieceWorld() { return M.inner.localToWorld(M.piece.group.position.clone()) }
function pieceCen(c, g) { const v = mulV(c.R, c.cen); return M.inner.localToWorld(g.position.clone().add(new THREE.Vector3(...v))) }
cv.addEventListener('pointerdown', e => {
  if (drag && performance.now() - (drag.tm || drag.t0 || 0) > 500) drag = null   // 指が離れた通知が来なかった時の保険（iOS）
  if (drag || S.phase !== 'play') return
  Snd.init(); cv.setPointerCapture(e.pointerId)
  let hit = false
  if (M.piece && !M.piece.anim?.fly) {
    const rc = st.ray(e.clientX, e.clientY)
    if (rc.intersectObject(M.piece.group, true).length) hit = true
    else { const s = st.toScreen(pieceCen(M.piece.c, M.piece.group)); if (Math.hypot(s.x - e.clientX, s.y - e.clientY) < 52) hit = true }
  }
  if (hit) {
    const dir = new THREE.Vector3(); st.camera.getWorldDirection(dir)
    const pw = pieceWorld(), plane = new THREE.Plane().setFromNormalAndCoplanarPoint(dir, pw)
    const pt = new THREE.Vector3(); st.ray(e.clientX, e.clientY).ray.intersectPlane(plane, pt)
    drag = { t0: performance.now(), id: e.pointerId, mode: 'piece', plane, off: pw.clone().sub(pt) }
    M.piece.anim = null; M.piece.group.scale.setScalar(1.06); Snd.play('tap', { vol: 0.5 })
  } else { drag = { t0: performance.now(), id: e.pointerId, mode: 'orbit', x: e.clientX, y: e.clientY }; orbit.stop() }
})
cv.addEventListener('pointermove', e => {
  if (!drag || drag.id !== e.pointerId) return
  if (drag.mode === 'orbit') { orbit.drag(e.clientX - drag.x, e.clientY - drag.y); drag.x = e.clientX; drag.y = e.clientY; drag.tm = performance.now() }
  else if (M.piece) { const pt = new THREE.Vector3(); if (st.ray(e.clientX, e.clientY).ray.intersectPlane(drag.plane, pt)) M.piece.group.position.copy(M.inner.worldToLocal(pt.add(drag.off))); drag.tm = performance.now() }
})
function release(e) {
  if (!drag || drag.id !== e.pointerId) return
  const d = drag; drag = null
  if (d.mode === 'orbit' && performance.now() - (d.tm || 0) > 90) orbit.stop()
  if (d.mode !== 'piece' || !M.piece || S.phase !== 'play') return
  const p = M.piece, g = p.group
  g.scale.setScalar(1)
  const sc = st.toScreen(pieceCen(p.c, g)), sh = st.toScreen(M.inner.localToWorld(M.holeCen.clone()))
  const thr = Math.max(46, st.rect.w * 0.13)
  if (Math.hypot(sc.x - sh.x, sc.y - sh.y) > thr) { Snd.play('drop', { vol: 0.6 }); return }
  if (matches(p.c)) {
    const rc = p.c.cells.map(v => mulV(p.c.R, v)), t = [0, 1, 2].map(k => M.hm[k] - minOf(rc)[k])
    p.anim = { t: 0, dur: 0.2, fp: g.position.clone(), tp: new THREE.Vector3(t[0] + 0.5, t[1] + 0.5, t[2] + 0.5), fly: true, done: solvedQ }
    M.filled = true
  } else {
    S.mistakes++; S.time -= 3; S.run = 0; M.shake = 0.5; flash()
    Snd.play('bad', { vol: 0.9 })
    p.anim = { t: -0.25, dur: 0.3, fp: g.position.clone(), tp: M.spawn.clone(), fly: false }
    setMsg('形か向きが違う。3びょう減った')
  }
}
cv.addEventListener('pointerup', release); cv.addEventListener('pointercancel', release)
function flash() { const w = $('timerW'); w.style.outline = '2px solid #d4452b'; setTimeout(() => (w.style.outline = ''), 350) }

function solvedQ() {
  S.phase = 'clear'; S.clearAt = performance.now(); S.solved++; S.run++; S.bestRun = Math.max(S.bestRun, S.run)
  M.hole.visible = false; bumpT = 0.3
  Snd.play('snap', { vol: 1 }); setTimeout(() => Snd.play('ok', { vol: 0.9 }), 120)
  $('stamp').textContent = 'ぴたっ'; $('stampBox').hidden = false; setRotEnabled(false)
  tileEls.forEach(e => e.classList.add('used')); setMsg('')
  updHud()
  if (S.qi + 1 >= G_MODELS.length) { Snd.play('win', { vol: 0.9 }); Snd.duck(0.3, 1.5) }
}
let bumpT = 0
function endRun(title) {
  S.phase = 'over'; Snd.play('lose', { vol: 0.8 })
  $('resH').textContent = title
  $('resP').textContent = `${S.solved} / ${G_MODELS.length} 問せいかい\nまちがい ${S.mistakes} 回`
  $('resP').style.whiteSpace = 'pre'; $('result').hidden = false
}
function updHud() { $('sec').textContent = Math.max(0, Math.ceil(S.time)); $('streak').textContent = `せいかい ${S.solved}` }

// ---- ループ ----
let last = performance.now()
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now
  if (M) {
    const p = M.piece
    if (S.phase === 'play') {
      orbit.step()
      if (!new URLSearchParams(location.search).has('slow')) S.time -= dt
      const tt = M.def.time
      $('timer').style.transform = `scaleX(${clamp(S.time / tt, 0, 1)})`; $('timer').classList.toggle('low', S.time < 4)
      updHud()
      if (S.time <= 0) endRun('時間切れ')
    } else if (S.phase === 'clear') {
      if (now - S.clearAt < 1900) { orbit.az += 1.1; orbit.apply() }
      else if (S.qi + 1 < G_MODELS.length) loadQ(S.qi + 1)
      else if (S.phase !== 'over') { S.phase = 'over'; $('resH').textContent = 'ぜんぶ組み上がった'; $('resP').textContent = `${S.solved} / ${G_MODELS.length} 問せいかい\nまちがい ${S.mistakes} 回`; $('resP').style.whiteSpace = 'pre'; $('result').hidden = false }
    }
    updRing(dt)
    if (p) {
      const a = p.anim
      if (a) {
        a.t += dt
        if (a.t >= 0) {
          const u = clamp(a.t / a.dur, 0, 1)
          if (a.grow) { p.group.scale.setScalar(easeOutBack(u)); if (u >= 1) p.anim = null }
          else { const e = a.fly ? easeOutBack(u) : u; p.group.position.lerpVectors(a.fp, a.tp, e); if (u >= 1) { p.anim = null; a.done && a.done() } }
        }
      }
      if (!(a && a.fly) || true) p.group.quaternion.slerp(p.q, 1 - Math.exp(-dt * 22))
      if (M.shake > 0) { M.shake -= dt; p.group.rotation.z += Math.sin(M.shake * 70) * 0.02 }
    }
    ghostFill.opacity = 0.5 + 0.12 * Math.sin(now / 240)
    const u0 = modelG.userData.u0
    if (bumpT > 0) { bumpT -= dt; modelG.scale.setScalar(u0 * (1 + 0.05 * Math.sin(clamp(bumpT / 0.3, 0, 1) * Math.PI))) } else modelG.scale.setScalar(u0)
  }
  st.begin(); st.render()
  tileEls.forEach((e, k) => { const r = e.getBoundingClientRect(); if (r.width > 0 && M) st.drawRect(tileScenes[k].sc, tileScenes[k].cam, { x: r.left, y: r.top, w: r.width, h: r.height }) })
  requestAnimationFrame(frame)
}
tileEls.forEach((e, k) => e.addEventListener('click', () => selectCand(k)))
const RC = { X: '#2f8fbf', Y: '#e0623a', Z: '#7a56c9' }
;['X', 'Y', 'Z'].forEach(k => {
  const b = $('r' + k)
  b.style.borderBottom = '5px solid ' + RC[k]
  b.addEventListener('click', () => pressRot(k))
  b.addEventListener('pointerdown', () => { if (!M || !M.piece || S.phase !== 'play') return; showRing(k, 0.55, false); ring.holding = true; ring.op = 0.55 })
  const off = () => { if (ring && ring.kind === k) { ring.holding = false } }
  b.addEventListener('pointerup', off); b.addEventListener('pointerleave', off); b.addEventListener('pointercancel', off)
})
$('go').onclick = () => { Snd.init(); $('start').hidden = true; S.solved = S.mistakes = S.run = 0; loadQ(clamp((+new URLSearchParams(location.search).get('q') || 1) - 1, 0, G_MODELS.length - 1)) }
$('again').onclick = () => { $('result').hidden = true; S.solved = S.mistakes = S.run = 0; loadQ(0) }
$('mute').onclick = () => { Snd.setMute(!Snd.muted); $('mute').style.textDecoration = Snd.muted ? 'line-through' : 'underline' }

const scr = v => { const s = st.toScreen(v); return { x: Math.round(s.x), y: Math.round(s.y) } }
function plan() {
  const c = M.piece.c, start = c.R, seen = new Set([rotKey(start)]), q = [[start, []]]
  while (q.length) {
    const [R0, path] = q.shift()
    if (norm(c.cells.map(v => mulV(R0, v))) === M.holeKey) return path
    for (const k of ['X', 'Y', 'Z']) { const R1 = mulM(rot90(axisFor(k)), R0), key = rotKey(R1); if (!seen.has(key)) { seen.add(key); q.push([R1, [...path, k]]) } }
  }
  return null
}
window.__g = {
  get phase() { return S.phase }, get qi() { return S.qi }, get solved() { return S.solved }, get mistakes() { return S.mistakes }, time: () => S.time,
  setTime(t) { S.time = t },
  tileXY: k => { const r = tileEls[k].getBoundingClientRect(); return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) } },
  correctTile: () => M.cands.findIndex(c => c.correct),
  holeXY: () => scr(M.inner.localToWorld(M.holeCen.clone())),
  pieceXY: () => M.piece && scr(pieceCen(M.piece.c, M.piece.group)),
  matches: () => M.piece && matches(M.piece.c), plan: () => M.piece && plan(),
  sel: () => M && M.sel, rect: () => st.rect, setCam(az, el) { orbit.az = az; orbit.el = el; orbit.stop(); orbit.apply() },
  cam: () => ({ az: orbit.az, el: orbit.el }),
}
const DBG = new URLSearchParams(location.search).has('dbg'); let dbgEl = null
setInterval(() => { if (!DBG) return; if (!dbgEl) { dbgEl = document.createElement('div'); dbgEl.style.cssText = 'position:fixed;left:0;top:60%;z-index:99;font:10px monospace;background:#fffc;color:#000;pointer-events:none;max-width:100%;word-break:break-all'; document.body.appendChild(dbgEl) } try { if (!M) { dbgEl.textContent = 'menu'; return } dbgEl.textContent = JSON.stringify({sid:new URLSearchParams(location.search).get('sid'),w:innerWidth,h:innerHeight,ph:window.__g.phase,t:+window.__g.time().toFixed(1),tiles:[0,1,2].map(k=>window.__g.tileXY(k)),ok:window.__g.correctTile(),hole:window.__g.holeXY(),piece:window.__g.pieceXY&&M&&M.piece?window.__g.pieceXY():0,plan:M&&M.piece?window.__g.plan():0}); fetch('/__dbg', { method: 'POST', body: dbgEl.textContent }).catch(() => {}) } catch (e) { dbgEl.textContent = String(e) } }, 300)
window.__g.ringVisible = () => !!ring && ring.group.visible
window.__gReady = true
requestAnimationFrame(frame)
