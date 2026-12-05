import { THREE, D2R, clamp, lerp, smooth, easeOutBack, buildPiece, recenter, createStage, Orbit, dirOf, sfxInit, noZoom } from '../common.js'
import { F_MODELS } from '../models.js?v=2'

noZoom(); sfxInit()
const $ = id => document.getElementById(id)
const R = 15
const st = createStage($("cv"), { R, HW: 4.5 }); st.setView($('view'))
const orbit = new Orbit(st.camera, { R, az: 0, el: 30 })
const S = { qi: 0, phase: 'menu', t0: 0, times: [], clearAt: 0 }
let Q = null, root = null
const QP = new URLSearchParams(location.search)
const SMIN = +(QP.get('smin') || 0.5), SMAX = +(QP.get('smax') || 1.7), MINSTART = +(QP.get('min') || 100)
const HINT_T = 8   // 秒。これを過ぎるとヒントが広がる

const ghostMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.2, depthWrite: false, side: THREE.FrontSide })
const ghostLine = new THREE.LineBasicMaterial({ color: 0xd4452b, transparent: true, opacity: 0.9 })

function makeGhost(g) {
  const gg = new THREE.Group()
  g.children.forEach(m => {
    if (!m.isMesh) return
    const l = new THREE.LineSegments(new THREE.EdgesGeometry(m.geometry, 12), ghostLine)
    l.position.copy(m.position); l.quaternion.copy(m.quaternion); l.scale.copy(m.scale); gg.add(l)
  })
  return gg
}

function loadQ(i) {
  if (root) st.scene.remove(root)
  root = new THREE.Group(); st.scene.add(root)
  S.qi = i
  const model = F_MODELS[i]
  const pcs = model.pieces.map(def => { const g = buildPiece(def.parts); recenter(g); return { def, g } })
  const box = new THREE.Box3(); pcs.forEach(p => box.union(new THREE.Box3().setFromObject(p.g)))
  const c0 = box.getCenter(new THREE.Vector3())
  const C = dirOf(model.view.az, model.view.el, R)
  pcs.forEach(p => { p.g.position.sub(c0); p.rad = new THREE.Box3().setFromObject(p.g).getBoundingSphere(new THREE.Sphere()).radius; p.T = p.g.position.clone(); p.dC = p.T.distanceTo(C); p.placed = false; p.loose = false; p.anim = null; root.add(p.g) })
  // 奥行きの順が変わらないよう、カメラからの距離が近い順に小さい倍率を配る
  const order = pcs.map((p, k) => k).sort((a, b) => pcs[a].dC - pcs[b].dC)
  order.forEach((k, r) => {
    const p = pcs[k]; p.s = lerp(SMIN, SMAX, (r + Math.random()) / pcs.length)
    // 大きいかけらほど散らし方を弱める（近づいて画面をふさぐのを防ぐ）
    p.s = 1 + (p.s - 1) * clamp(1.5 / p.rad, 0.35, 1)
    p.S = C.clone().add(p.T.clone().sub(C).multiplyScalar(p.s))
    p.g.position.copy(p.S); p.g.scale.setScalar(p.s)
  })
  Q = { model, pcs, C, ghosts: [], placedCount: 0, manualIds: model.manual, shuf: null }
  // 最初の向き: 答えから離れ、かけらが全部画面内に入り、完成形のシルエットとの重なりが小さい視点を選ぶ
  let az, el, best = 9
  const cand = QP.get('sel') === '0' ? 1 : 300
  for (let n = 0; n < cand; n++) {
    const a = model.view.az + (Math.random() < 0.5 ? -1 : 1) * (90 + Math.random() * 90), e = 8 + Math.random() * 50
    if (orbit.distTo.call({ az: a, el: e }, model.view.az, model.view.el) < MINSTART || Math.abs(e - model.view.el) < 14) { if (cand > 1) continue }
    const r = cand === 1 ? { iou: 0, ratio: 1 } : silIoU(a, e)
    const score = r.iou + (r.ratio < 0.8 ? 1 : 0)
    if (score < best) { best = score; az = a; el = e }
  }
  if (az === undefined) { az = model.view.az + 120; el = 40 }
  // 散らしたかけらが選んだ視点で画面の外に出たら、そのかけらだけ答えの位置へ寄せ直す（小さいかけらが遠くへ飛びすぎる。2026-12-05 ロケットのひれ・ロボットの腕）
  for (let it = 0; it < 8; it++) {
    const pr = projFrom(az, el, 'S'); let moved = false
    pr.forEach((q, k) => {
      const pc = Q.pcs[k]
      if (Math.abs(q.x) < st.rect.w / 2 - 30 && Math.abs(q.y) < st.rect.h / 2 - 60) return
      pc.s = 1 + (pc.s - 1) * 0.6; pc.S = C.clone().add(pc.T.clone().sub(C).multiplyScalar(pc.s)); pc.g.position.copy(pc.S); pc.g.scale.setScalar(pc.s); moved = true
    })
    if (!moved) break
  }
  orbit.az = az; orbit.el = el; orbit.stop(); orbit.apply()
  S.phase = 'search'; S.t0 = performance.now(); S.clearAt = 0
  $('meterW').classList.remove('on'); $('clearBox').hidden = true; $('nextBox').hidden = true
  $('tag').innerHTML = `No.${i + 1} / ${F_MODELS.length}<b>${model.name}</b>`
  setMsg('ゆびで回す。ばらばらのかけらが、ひとつの形に見える角度をさがす')
}
const setMsg = t => { $('msg').textContent = t }

function distNow() { return orbit.distTo(Q.model.view.az, Q.model.view.el) }
// 指定の視点から見た、かけら中心の画面位置（散らした位置 S）
function projFrom(az, el, pos) {
  const cam = st.camera.clone(); cam.position.copy(dirOf(az, el, R)); cam.lookAt(0, 0, 0); cam.updateMatrixWorld(true); cam.updateProjectionMatrix()
  return Q.pcs.map(p => { const v = (pos === 'T' ? p.T : p.S).clone().project(cam); return { x: v.x * st.rect.w / 2, y: -v.y * st.rect.h / 2 } })
}
// 散らばり度: いまの視点で見たかけらの並びが、答えの視点で見た形からどれだけ離れているか（0=同じ・大きいほど崩れている）
function scatterScore(az, el) {
  const a = projFrom(az, el, 'S'), b = projFrom(Q.model.view.az, Q.model.view.el, 'T')
  const cen = arr => ({ x: arr.reduce((s, p) => s + p.x, 0) / arr.length, y: arr.reduce((s, p) => s + p.y, 0) / arr.length })
  const ca = cen(a), cb = cen(b)
  const rad = b.reduce((s, p) => s + Math.hypot(p.x - cb.x, p.y - cb.y), 0) / b.length
  return a.reduce((s, p, i) => s + Math.hypot((p.x - ca.x) - (b[i].x - cb.x), (p.y - ca.y) - (b[i].y - cb.y)), 0) / a.length / rad
}
// シルエットの重なり率: 開始視点で見たかけらの並び（円で近似）と、答えの視点で見た完成形の重なり（IoU）
const GN = 56
function silMask(az, el, useT) {
  const cam = st.camera.clone(); cam.position.copy(dirOf(az, el, R)); cam.lookAt(0, 0, 0); cam.updateMatrixWorld(true); cam.updateProjectionMatrix()
  const right = new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 0), asp = st.rect.w / st.rect.h
  const m = new Uint8Array(GN * GN); let onscreen = 0
  for (const p of Q.pcs) {
    const c = (useT ? p.T : p.S).clone(), sc = useT ? 1 : p.s
    const a = c.clone().project(cam), e = c.clone().addScaledVector(right, p.rad * sc).project(cam)
    const r = Math.hypot((e.x - a.x) * asp, e.y - a.y)
    if (Math.abs(a.x) < 0.92 && Math.abs(a.y) < 0.88) onscreen++
    for (let j = 0; j < GN; j++) for (let i = 0; i < GN; i++) {
      const x = ((i + 0.5) / GN * 2 - 1) * asp, y = 1 - (j + 0.5) / GN * 2
      if (Math.hypot(x - a.x * asp, y - a.y) < r) m[j * GN + i] = 1
    }
  }
  return { m, ratio: onscreen / Q.pcs.length }
}
function silIoU(az, el) {
  const A = silMask(az, el, false), B = silMask(Q.model.view.az, Q.model.view.el, true)
  let i = 0, u = 0
  for (let k = 0; k < A.m.length; k++) { if (A.m[k] && B.m[k]) i++; if (A.m[k] || B.m[k]) u++ }
  return { iou: i / u, ratio: A.ratio }
}

function lock() {
  S.lockDist = distNow()
  S.phase = 'snapping'; orbit.stop()
  setMsg('')
  // 外側のかけらから順に、加速しながら吸い寄せられて一斉にはまる
  const order = Q.pcs.map((p, k) => k).sort((x, y) => Q.pcs[y].T.length() - Q.pcs[x].T.length())
  order.forEach((k, r) => {
    const p = Q.pcs[k]
    p.anim = { t: -r * 0.035, dur: 0.46, fp: p.g.position.clone(), fs: p.g.scale.x, tp: p.T, ts: 1, snd: true, suck: true, rank: r }
  })
  Snd.play('pop', { vol: 0.7 })
}
const easeSuck = u => { const c1 = 1.2, c2 = c1 * 1.525; return u < 0.5 ? (Math.pow(2 * u, 2) * ((c2 + 1) * 2 * u - c2)) / 2 : (Math.pow(2 * u - 2, 2) * ((c2 + 1) * (u * 2 - 2) + c2) + 2) / 2 }
let shakeT = 0

function tweenStep(dt) {
  let busy = false
  for (const p of Q.pcs) {
    const a = p.anim; if (!a) continue
    a.t += dt; busy = true
    if (a.t < 0) continue
    const u = clamp(a.t / a.dur, 0, 1), e = a.suck ? easeSuck(u) : easeOutBack(u)
    p.g.position.lerpVectors(a.fp, a.tp, e); p.g.scale.setScalar(lerp(a.fs, a.ts, e))
    if (u >= 1) { p.anim = null; if (a.snd) Snd.play('snap', { vol: a.suck ? 0.55 : 0.45, rate: a.suck ? 0.92 + 0.035 * a.rank : 1 }); if (a.done) a.done() }
  }
  return busy
}

function assembled() {
  Snd.play('ok', { vol: 0.9 })
  bump(); shakeT = 0.4
  if (Q.manualIds.length) { setTimeout(() => startManual(), 900) } else clearQ()
}
let bumpT = 0
function bump() { bumpT = 0.3 }

function startManual() {
  S.phase = 'manual'
  const cam = st.camera.matrixWorld.elements
  const right = new THREE.Vector3(cam[0], cam[1], cam[2]), up = new THREE.Vector3(cam[4], cam[5], cam[6])
  const halfH = 4.5 / (st.rect.w / st.rect.h)
  const loose = Q.pcs.filter(p => Q.manualIds.includes(p.def.id))
  loose.forEach((p, j) => {
    const gh = makeGhost(p.g); gh.position.copy(p.T); root.add(gh); p.ghost = gh
    p.loose = true
    const tp = right.clone().multiplyScalar((j - (loose.length - 1) / 2) * 3.0).add(up.clone().multiplyScalar(-halfH * 0.56))
    p.anim = { t: -j * 0.08, dur: 0.5, fp: p.g.position.clone(), fs: 1, tp, ts: 0.62, snd: false }
  })
  Snd.play('pop', { vol: 0.8 })
  setMsg('はずれたかけらを、もとの場所へ')
}

function clearQ() {
  S.phase = 'clear'; S.clearAt = performance.now()
  S.times[S.qi] = Math.round((S.clearAt - S.t0) / 1000)
  $('stamp').textContent = `${Q.model.name} 完成`
  $('clearBox').hidden = false; $('meterW').classList.remove('on'); setMsg('')
  Snd.play('win', { vol: 0.9 }); Snd.duck(0.3, 1.5)
  setTimeout(() => { if (S.phase === 'clear') { $('nextBox').hidden = false; $('next').textContent = S.qi + 1 < F_MODELS.length ? 'つぎへ' : 'けっかを見る' } }, 2800)
}

// ---- 入力: つかんだらかけら、何も無い所はカメラ ----
let drag = null
const cv = $('cv')
function pickLoose(x, y) {
  if (S.phase !== 'manual') return null
  const rc = st.ray(x, y)
  let best = null, bd = 1e9
  for (const p of Q.pcs) {
    if (!p.loose || p.placed) continue
    const hit = rc.intersectObject(p.g, true)[0]
    if (hit && hit.distance < bd) { bd = hit.distance; best = p }
  }
  if (best) return best
  // 指が太いので、近い所も拾う
  let bp = null, bdd = 46
  for (const p of Q.pcs) {
    if (!p.loose || p.placed) continue
    const s = st.toScreen(p.g.position), d = Math.hypot(s.x - x, s.y - y)
    if (d < bdd) { bdd = d; bp = p }
  }
  return bp
}
cv.addEventListener('pointerdown', e => {
  if (drag && performance.now() - (drag.tm || drag.t0 || 0) > 500) drag = null   // 指が離れた通知が来なかった時の保険（iOS）
  if (drag || (S.phase !== 'search' && S.phase !== 'manual' && S.phase !== 'clear')) return
  Snd.init()
  cv.setPointerCapture(e.pointerId)
  const p = pickLoose(e.clientX, e.clientY)
  if (p) {
    const rc = st.ray(e.clientX, e.clientY)
    const dir = new THREE.Vector3(); st.camera.getWorldDirection(dir)
    const plane = new THREE.Plane().setFromNormalAndCoplanarPoint(dir, p.g.position)
    const pt = new THREE.Vector3(); rc.ray.intersectPlane(plane, pt)
    p.anim = null
    drag = { t0: performance.now(), id: e.pointerId, mode: 'piece', p, plane, off: p.g.position.clone().sub(pt || p.g.position) }
    p.g.scale.setScalar(1); Snd.play('tap', { vol: 0.6 })
  } else {
    drag = { t0: performance.now(), id: e.pointerId, mode: 'orbit', x: e.clientX, y: e.clientY }
    orbit.stop()
  }
})
cv.addEventListener('pointermove', e => {
  if (!drag || drag.id !== e.pointerId) return
  if (drag.mode === 'orbit') {
    // 組み上がっている間は、指が動いたままでもカメラを回さない（合った角度から外れて見えないように）
    if (S.phase === 'snapping') return
    orbit.drag(e.clientX - drag.x, e.clientY - drag.y); drag.x = e.clientX; drag.y = e.clientY; drag.tm = performance.now()
  } else {
    const rc = st.ray(e.clientX, e.clientY), pt = new THREE.Vector3()
    if (rc.ray.intersectPlane(drag.plane, pt)) { drag.p.g.position.copy(pt.add(drag.off)); drag.tm = performance.now() }
  }
})
function release(e) {
  if (!drag || drag.id !== e.pointerId) return
  const d = drag; drag = null
  if (d.mode === 'orbit' && performance.now() - (d.tm || 0) > 90) orbit.stop()
  if (d.mode !== 'piece') return
  const p = d.p, sc = st.toScreen(p.g.position), sl = st.toScreen(p.T)
  const thr = Math.max(38, st.rect.w * 0.1)
  if (Math.hypot(sc.x - sl.x, sc.y - sl.y) < thr) {
    p.placed = true; p.loose = false
    p.anim = { t: 0, dur: 0.22, fp: p.g.position.clone(), fs: p.g.scale.x, tp: p.T, ts: 1, snd: true,
      done: () => { root.remove(p.ghost); Q.placedCount++; bump(); if (Q.placedCount >= Q.manualIds.length) { Snd.play('ok', { vol: 0.9 }); setTimeout(clearQ, 350) } } }
  } else { p.g.scale.setScalar(0.62); Snd.play('drop', { vol: 0.6 }) }
}
cv.addEventListener('pointerup', release); cv.addEventListener('pointercancel', release)

// ---- ループ ----
let last = performance.now()
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now
  if (Q) {
    if (S.phase === 'search') {
      orbit.step()
      const dist = distNow()
      const tt = (now - S.t0) / 1000, ramp = clamp((tt - HINT_T) / 20, 0, 1)
      const vis = 45 + ramp * 45
      const f = smooth(vis, Q.model.tol, dist) * (0.5 + 0.25 * ramp)
      for (const p of Q.pcs) { p.g.position.lerpVectors(p.S, p.T, f); p.g.scale.setScalar(lerp(p.s, 1, f)) }
      if (tt > HINT_T) $('meterW').classList.add('on')
      $('meter').style.width = (1 - clamp(dist / 100, 0, 1)) * 100 + '%'
      if (dist <= Q.model.tol) lock()
    } else if (S.phase === 'snapping') {
      if (!tweenStep(dt)) assembled()
    } else if (S.phase === 'manual') {
      orbit.step(); tweenStep(dt)
      const pulse = 0.12 + 0.06 * Math.sin(now / 220)
      ghostLine.opacity = 0.55 + pulse * 2
    } else if (S.phase === 'clear') {
      tweenStep(dt)
      if (now - S.clearAt < 3400) { orbit.az += 0.5; orbit.apply() } else orbit.step()
    }
    if (bumpT > 0) { bumpT -= dt; const k = 1 + 0.05 * Math.sin(clamp(bumpT / 0.3, 0, 1) * Math.PI); root.scale.setScalar(k) } else root.scale.setScalar(1)
  }
  if (shakeT > 0) { shakeT -= dt; orbit.apply(); const k = Math.max(0, shakeT) / 0.4 * 0.16; st.camera.position.x += (Math.random() - 0.5) * k; st.camera.position.y += (Math.random() - 0.5) * k }
  st.begin(); st.render()
  requestAnimationFrame(frame)
}

const QS = new URLSearchParams(location.search)
$('go').onclick = () => { Snd.init(); $('start').hidden = true; loadQ(clamp((+QS.get('q') || 1) - 1, 0, F_MODELS.length - 1)) }
$('retry').onclick = () => { Snd.init(); if (S.phase !== 'menu') loadQ(S.qi) }
$('next').onclick = () => {
  Snd.play('tap', { vol: 0.6 })
  if (S.qi + 1 < F_MODELS.length) loadQ(S.qi + 1)
  else { S.phase = 'result'; $('nextBox').hidden = true; $('clearBox').hidden = true; $('resP').textContent = F_MODELS.map((m, i) => `${m.name}　${S.times[i]}秒`).join('\n'); $('resP').style.whiteSpace = 'pre'; $('result').hidden = false }
}
$('again').onclick = () => { $('result').hidden = true; S.times = []; loadQ(0) }
$('mute').onclick = () => { Snd.setMute(!Snd.muted); $('mute').style.textDecoration = Snd.muted ? 'line-through' : 'underline' }

const scr = v => { const s = st.toScreen(v); return { x: Math.round(s.x), y: Math.round(s.y) } }
window.__f = {
  get phase() { return S.phase }, get qi() { return S.qi }, get tol() { return Q && Q.model.tol },
  cam: () => ({ az: orbit.az, el: orbit.el }), secret: () => Q && Q.model.view, dist: () => Q && distNow(),
  setCam(az, el) { orbit.az = az; orbit.el = el; orbit.stop(); orbit.apply() },
  looseXY: () => Q.pcs.filter(p => p.loose && !p.placed).map(p => ({ id: p.def.id, ...scr(p.g.position), slot: scr(p.T) })),
  pieceXY: i => scr(Q.pcs[i].g.position), slotXY: i => scr(Q.pcs[i].T),
  placed: () => Q && Q.placedCount, count: () => Q && Q.pcs.length, manualN: () => Q ? Q.model.manual.length : 0, lockDist: () => S.lockDist, total: () => F_MODELS.length,
  rect: () => st.rect,
}
window.__f.iou = () => silIoU(orbit.az, orbit.el); window.__f.scatter = () => scatterScore(orbit.az, orbit.el); window.__f.scatterAt = (a, e) => scatterScore(a, e); window.__f.ghostMat = ghostMat; window.__f.root = () => root
const DBG = new URLSearchParams(location.search).has('dbg'); let dbgEl = null
setInterval(() => { if (!DBG) return; if (!dbgEl) { dbgEl = document.createElement('div'); dbgEl.style.cssText = 'position:fixed;left:0;top:60%;z-index:99;font:10px monospace;background:#fffc;color:#000;pointer-events:none;max-width:100%;word-break:break-all'; document.body.appendChild(dbgEl) } try { dbgEl.textContent = JSON.stringify({sid:new URLSearchParams(location.search).get('sid'),w:innerWidth,h:innerHeight,ph:window.__f.phase,cam:window.__f.cam(),sec:window.__f.secret(),d:window.__f.dist&&window.__f.dist(),loose:window.__f.phase==='manual'?window.__f.looseXY():0}); fetch('/__dbg', { method: 'POST', body: dbgEl.textContent }).catch(() => {}) } catch (e) { dbgEl.textContent = String(e) } }, 300)
window.__fReady = true
requestAnimationFrame(frame)
