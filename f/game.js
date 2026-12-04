import { THREE, D2R, clamp, lerp, smooth, easeOutBack, buildPiece, recenter, createStage, Orbit, dirOf, sfxInit, noZoom } from '../common.js'
import { F_MODELS } from '../models.js'

noZoom(); sfxInit()
const $ = id => document.getElementById(id)
const R = 15
const st = createStage($("cv"), { R, HW: 3.9 }); st.setView($('view'))
const orbit = new Orbit(st.camera, { R, az: 0, el: 30 })
const S = { qi: 0, phase: 'menu', t0: 0, times: [], clearAt: 0 }
let Q = null, root = null
const SMIN = 0.78, SMAX = 1.32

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
  pcs.forEach(p => { p.g.position.sub(c0); p.T = p.g.position.clone(); p.dC = p.T.distanceTo(C); p.placed = false; p.loose = false; p.anim = null; root.add(p.g) })
  // 奥行きの順が変わらないよう、カメラからの距離が近い順に小さい倍率を配る
  const order = pcs.map((p, k) => k).sort((a, b) => pcs[a].dC - pcs[b].dC)
  order.forEach((k, r) => {
    const p = pcs[k]; p.s = lerp(SMIN, SMAX, (r + Math.random()) / pcs.length)
    p.S = C.clone().add(p.T.clone().sub(C).multiplyScalar(p.s))
    p.g.position.copy(p.S); p.g.scale.setScalar(p.s)
  })
  Q = { model, pcs, C, ghosts: [], placedCount: 0, manualIds: model.manual }
  // 最初の向きは答えから離す
  let az, el
  do { az = model.view.az + (Math.random() < 0.5 ? -1 : 1) * (90 + Math.random() * 90); el = 8 + Math.random() * 50 }
  while (orbit.distTo.call({ az, el }, model.view.az, model.view.el) < 70)
  orbit.az = az; orbit.el = el; orbit.stop(); orbit.apply()
  S.phase = 'search'; S.t0 = performance.now(); S.clearAt = 0
  $('meterW').classList.remove('on'); $('clearBox').hidden = true; $('nextBox').hidden = true
  $('tag').innerHTML = `No.${i + 1} / ${F_MODELS.length}<b>${model.name}</b>`
  setMsg('ゆびで回す。ばらばらのかけらが、ひとつの形に見える角度をさがす')
}
const setMsg = t => { $('msg').textContent = t }

function distNow() { return orbit.distTo(Q.model.view.az, Q.model.view.el) }

function lock() {
  S.phase = 'snapping'; orbit.stop()
  setMsg('')
  Q.pcs.forEach((p, k) => {
    p.anim = { t: -k * 0.045, dur: 0.42, fp: p.g.position.clone(), fs: p.g.scale.x, tp: p.T, ts: 1, snd: true }
  })
  Snd.play('snap', { vol: 1 })
}

function tweenStep(dt) {
  let busy = false
  for (const p of Q.pcs) {
    const a = p.anim; if (!a) continue
    a.t += dt; busy = true
    if (a.t < 0) continue
    const u = clamp(a.t / a.dur, 0, 1), e = easeOutBack(u)
    p.g.position.lerpVectors(a.fp, a.tp, e); p.g.scale.setScalar(lerp(a.fs, a.ts, e))
    if (u >= 1) { p.anim = null; if (a.snd) Snd.play('snap', { vol: 0.45 }); if (a.done) a.done() }
  }
  return busy
}

function assembled() {
  Snd.play('ok', { vol: 0.9 })
  bump()
  if (Q.manualIds.length) { setTimeout(() => startManual(), 900) } else clearQ()
}
let bumpT = 0
function bump() { bumpT = 0.3 }

function startManual() {
  S.phase = 'manual'
  const cam = st.camera.matrixWorld.elements
  const right = new THREE.Vector3(cam[0], cam[1], cam[2]), up = new THREE.Vector3(cam[4], cam[5], cam[6])
  const halfH = 3.9 / (st.rect.w / st.rect.h)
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
  setTimeout(() => { if (S.phase === 'clear') { $('nextBox').hidden = false; $('next').textContent = S.qi + 1 < F_MODELS.length ? 'つぎへ' : 'けっかを見る' } }, 2200)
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
    drag = { id: e.pointerId, mode: 'piece', p, plane, off: p.g.position.clone().sub(pt || p.g.position) }
    p.g.scale.setScalar(1); Snd.play('tap', { vol: 0.6 })
  } else {
    drag = { id: e.pointerId, mode: 'orbit', x: e.clientX, y: e.clientY }
    orbit.stop()
  }
})
cv.addEventListener('pointermove', e => {
  if (!drag || drag.id !== e.pointerId) return
  if (drag.mode === 'orbit') {
    orbit.drag(e.clientX - drag.x, e.clientY - drag.y); drag.x = e.clientX; drag.y = e.clientY; drag.tm = performance.now()
  } else {
    const rc = st.ray(e.clientX, e.clientY), pt = new THREE.Vector3()
    if (rc.ray.intersectPlane(drag.plane, pt)) drag.p.g.position.copy(pt.add(drag.off))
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
      const f = smooth(12, Q.model.tol, dist) * 0.3
      for (const p of Q.pcs) { p.g.position.lerpVectors(p.S, p.T, f); p.g.scale.setScalar(lerp(p.s, 1, f)) }
      if (now - S.t0 > 9000) $('meterW').classList.add('on')
      $('meter').style.width = (1 - clamp(dist / 75, 0, 1)) * 100 + '%'
      if (dist <= Q.model.tol && !drag) lock()
      else if (dist <= Q.model.tol) lock()
    } else if (S.phase === 'snapping') {
      if (!tweenStep(dt)) assembled()
    } else if (S.phase === 'manual') {
      orbit.step(); tweenStep(dt)
      const pulse = 0.12 + 0.06 * Math.sin(now / 220)
      ghostLine.opacity = 0.55 + pulse * 2
    } else if (S.phase === 'clear') {
      tweenStep(dt)
      if (now - S.clearAt < 2600) { orbit.az += 0.9; orbit.apply() } else orbit.step()
    }
    if (bumpT > 0) { bumpT -= dt; const k = 1 + 0.05 * Math.sin(clamp(bumpT / 0.3, 0, 1) * Math.PI); root.scale.setScalar(k) } else root.scale.setScalar(1)
  }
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
  placed: () => Q && Q.placedCount, count: () => Q && Q.pcs.length,
  rect: () => st.rect,
}
window.__f.ghostMat = ghostMat; window.__f.root = () => root
const DBG = new URLSearchParams(location.search).has('dbg'); let dbgEl = null
setInterval(() => { if (!DBG) return; if (!dbgEl) { dbgEl = document.createElement('div'); dbgEl.style.cssText = 'position:fixed;left:0;top:60%;z-index:99;font:10px monospace;background:#fffc;color:#000;pointer-events:none;max-width:100%;word-break:break-all'; document.body.appendChild(dbgEl) } try { dbgEl.textContent = JSON.stringify({w:innerWidth,h:innerHeight,ph:window.__f.phase,cam:window.__f.cam(),sec:window.__f.secret(),d:window.__f.dist&&window.__f.dist(),loose:window.__f.phase==='manual'?window.__f.looseXY():0}) } catch (e) { dbgEl.textContent = String(e) } }, 400)
window.__fReady = true
requestAnimationFrame(frame)
