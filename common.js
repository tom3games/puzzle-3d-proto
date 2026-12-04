// 2本の試作の共通部品。three.js・部品の作り・カメラの回し方・描画の枠
import * as THREE from 'three'
export { THREE }
export const D2R = Math.PI / 180
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v))
export const lerp = (a, b, t) => a + (b - a) * t
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t) }
export const easeOutBack = t => { const c = 1.9; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2) }

const mats = {}
export function mat(hex) {
  return mats[hex] || (mats[hex] = new THREE.MeshLambertMaterial({ color: hex }))
}
const edgeMats = {}
function edgeMat(hex) {
  return edgeMats[hex] || (edgeMats[hex] = new THREE.LineBasicMaterial({ color: new THREE.Color(hex).multiplyScalar(0.5) }))
}
const geoCache = {}
function geo(key, make) { return geoCache[key] || (geoCache[key] = make()) }
function triGeo(w, h, d) {
  const sh = new THREE.Shape(); sh.moveTo(-w / 2, -h / 2); sh.lineTo(w / 2, -h / 2); sh.lineTo(0, h / 2); sh.closePath()
  const g = new THREE.ExtrudeGeometry(sh, { depth: d, bevelEnabled: false }); g.translate(0, 0, -d / 2); return g
}

// 部品1つ。t: box / cyl / dome / tri。s は大きさ、p は中心、r は回転(ラジアン)
export function buildPart(sp) {
  let g, edges = true
  if (sp.t === 'cyl') { g = geo('cyl', () => new THREE.CylinderGeometry(1, 1, 1, 28)); edges = false }
  else if (sp.t === 'dome') { g = geo('dome', () => new THREE.SphereGeometry(1, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2)); edges = false }
  else if (sp.t === 'tri') g = triGeo(...sp.s)
  else g = geo('box', () => new THREE.BoxGeometry(1, 1, 1))
  const m = new THREE.Mesh(g, mat(sp.c))
  if (sp.t === 'cyl') m.scale.set(sp.s[0], sp.s[1], sp.s[2] ?? sp.s[0])
  else if (sp.t === 'dome') m.scale.set(...sp.s)
  else if (sp.t !== 'tri') m.scale.set(...sp.s)
  m.position.set(...sp.p)
  if (sp.r) m.rotation.set(...sp.r)
  if (edges) {
    const eg = geo('e' + sp.t + (sp.t === 'tri' ? sp.s.join() : ''), () => new THREE.EdgesGeometry(g, 25))
    const l = new THREE.LineSegments(eg, edgeMat(sp.c)); m.add(l)
  }
  return m
}

// 破片: parts を世界座標で組み、中心を原点に寄せた Group を返す（group.position が組み上がりの位置 T）
export function buildPiece(parts) {
  const g = new THREE.Group()
  for (const sp of parts) g.add(buildPart(sp))
  return g
}
export function recenter(group) {
  const b = new THREE.Box3().setFromObject(group); const c = b.getCenter(new THREE.Vector3())
  group.children.forEach(ch => ch.position.sub(c)); group.position.copy(c); return c
}

// 描画の枠。canvas 全面に1つの renderer。視点は #view の矩形に合わせ、横幅の見える範囲を HW で固定する
export function createStage(canvas, { R = 15, HW = 5 } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true })
  const small = Math.min(innerWidth, innerHeight) < 500
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, small ? 2 : 1.5))
  renderer.setClearColor(0x000000, 0)
  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 200)
  scene.add(camera)
  // 光はカメラに付ける。どの角度でも組み上がった絵が同じ明るさで見える
  const hemi = new THREE.HemisphereLight(0xffffff, 0xc9b99a, 1.35); camera.add(hemi)
  const sun = new THREE.DirectionalLight(0xffffff, 1.5); sun.position.set(2, 5, 4); camera.add(sun); camera.add(sun.target)
  sun.target.position.set(0, 0, -10)
  const st = { renderer, scene, camera, R, HW, rect: { x: 0, y: 0, w: 1, h: 1 }, viewEl: null }
  st.setView = el => { st.viewEl = el }
  st.measure = () => {
    const cw = innerWidth, ch = innerHeight
    if (canvas.width !== Math.round(cw * renderer.getPixelRatio()) || canvas.height !== Math.round(ch * renderer.getPixelRatio())) renderer.setSize(cw, ch, false)
    const r = st.viewEl ? st.viewEl.getBoundingClientRect() : { left: 0, top: 0, width: cw, height: ch }
    st.rect = { x: r.left, y: r.top, w: Math.max(r.width, 1), h: Math.max(r.height, 1) }
    const asp = st.rect.w / st.rect.h
    camera.aspect = asp; camera.fov = 2 * Math.atan(HW / asp / st.R) / D2R; camera.updateProjectionMatrix()
  }
  st.drawRect = (sc, cam, r, clear = true) => {
    const ch = innerHeight
    renderer.setScissorTest(true)
    renderer.setViewport(r.x, ch - r.y - r.h, r.w, r.h); renderer.setScissor(r.x, ch - r.y - r.h, r.w, r.h)
    renderer.render(sc, cam)
  }
  st.begin = () => { st.measure(); renderer.setScissorTest(false); renderer.clear() }
  st.render = () => { st.drawRect(scene, camera, st.rect) }
  // 世界座標 → 画面(CSS px)
  st.toScreen = (v3) => {
    const v = v3.clone().project(camera)
    return { x: st.rect.x + (v.x * 0.5 + 0.5) * st.rect.w, y: st.rect.y + (-v.y * 0.5 + 0.5) * st.rect.h, z: v.z }
  }
  st.ray = (cx, cy) => {
    const ndc = new THREE.Vector2(((cx - st.rect.x) / st.rect.w) * 2 - 1, -(((cy - st.rect.y) / st.rect.h) * 2 - 1))
    const rc = new THREE.Raycaster(); rc.setFromCamera(ndc, camera); return rc
  }
  return st
}

// 軌道カメラ。az は +z から +x へ回る角度（度）
export class Orbit {
  constructor(cam, { R, az = 0, el = 20, minEl = -8, maxEl = 72, target = new THREE.Vector3() }) {
    Object.assign(this, { cam, R, az, el, minEl, maxEl, target, vaz: 0, vel: 0 })
    this.apply()
  }
  apply() {
    const a = this.az * D2R, e = this.el * D2R
    this.cam.position.set(this.target.x + this.R * Math.sin(a) * Math.cos(e), this.target.y + this.R * Math.sin(e), this.target.z + this.R * Math.cos(a) * Math.cos(e))
    this.cam.lookAt(this.target)
  }
  drag(dx, dy) {
    const daz = -dx * 0.42, del = dy * 0.32
    this.az += daz; this.el = clamp(this.el + del, this.minEl, this.maxEl)
    this.vaz = daz * 0.6; this.vel = del * 0.6; this.apply()
  }
  step() {
    if (Math.abs(this.vaz) < 0.02 && Math.abs(this.vel) < 0.02) { this.vaz = this.vel = 0; return false }
    this.az += this.vaz; this.el = clamp(this.el + this.vel, this.minEl, this.maxEl)
    this.vaz *= 0.86; this.vel *= 0.86; this.apply(); return true
  }
  stop() { this.vaz = this.vel = 0 }
  // 別の角度との距離（度）。球面上の角度差
  distTo(az, el) {
    const v = (a, e) => new THREE.Vector3(Math.sin(a * D2R) * Math.cos(e * D2R), Math.sin(e * D2R), Math.cos(a * D2R) * Math.cos(e * D2R))
    return Math.acos(clamp(v(this.az, this.el).dot(v(az, el)), -1, 1)) / D2R
  }
}
export function dirOf(az, el, R) {
  return new THREE.Vector3(Math.sin(az * D2R) * Math.cos(el * D2R), Math.sin(el * D2R), Math.cos(az * D2R) * Math.cos(el * D2R)).multiplyScalar(R)
}

// 音
export function sfxInit() {
  Snd.def({
    tap: '../snd/tap.mp3', rot: '../snd/rot.mp3', drop: '../snd/drop.mp3', snap: ['../snd/snap1.mp3', '../snd/snap2.mp3'],
    bad: '../snd/bad.mp3', ok: '../snd/ok.mp3', win: '../snd/win.mp3', lose: '../snd/lose.mp3', pop: '../snd/pop.mp3',
  })
}
// 拡大止め
export function noZoom() {
  const opt = { passive: false }
  ;['gesturestart', 'gesturechange', 'gestureend'].forEach(n => document.addEventListener(n, e => e.preventDefault(), opt))
  document.addEventListener('touchmove', e => { if (e.touches && e.touches.length > 1) e.preventDefault() }, opt)
  let last = 0
  document.addEventListener('touchend', e => { const n = Date.now(); if (n - last < 300 && !(e.target.closest && e.target.closest('button,a'))) e.preventDefault(); last = n }, opt)
  document.addEventListener('dblclick', e => e.preventDefault(), opt)
  addEventListener('wheel', e => { if (e.ctrlKey) e.preventDefault() }, opt)
}
