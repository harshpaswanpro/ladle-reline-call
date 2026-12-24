import * as T from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import D from './data.json'
import { lining, read, signals, stop, compare } from './model.js'

const $ = i => document.getElementById(i), calm = matchMedia('(prefers-reduced-motion:reduce)').matches, NAMES = ['Count the heats', 'Latest reading', 'Middle of five readings', 'Readings and forecast']
const c = structuredClone(D.config), S = c.sectors, N = c.runs, A = [], B = []; for (let i = 1; i <= N; i++) { A.push(lining(c, i)); B.push(lining(c, 100000 + i)) }
let rule = 0, pick = 0, clock = 0, playing = !calm, res, run

let gl = null; try { gl = new T.WebGLRenderer({ canvas: $('gl'), antialias: true }); gl.setPixelRatio(Math.min(devicePixelRatio, 2)); gl.shadowMap.enabled = true; gl.shadowMap.type = T.PCFSoftShadowMap } catch { $('gl').hidden = $('over').hidden = $('heads').hidden = $('key').hidden = true; $('flat').hidden = false; $('flat').querySelector('img').src = 'ladles.jpg' }
const scene = new T.Scene(); scene.background = new T.Color('#34464c'); scene.fog = new T.Fog('#34464c', 60, 120)
if (gl) { const p = new T.PMREMGenerator(gl); scene.environment = p.fromScene(new RoomEnvironment(), .04).texture; scene.environmentIntensity = .45 }
const cam = new T.PerspectiveCamera(32, 1, 1, 300), orb = new OrbitControls(cam, $('gl')); orb.enableDamping = !calm; orb.enablePan = false; orb.minDistance = 12; orb.maxPolarAngle = 1.45
scene.add(new T.HemisphereLight('#dfeef0', '#45382d', .9)); const sun = new T.DirectionalLight('#fff3df', 2.4); sun.position.set(-9, 26, 12); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -18, right: 18, top: 16, bottom: -16 }); sun.shadow.bias = -.0006; scene.add(sun)

const mats = {}, M = (col, o = {}) => mats[col + JSON.stringify(o)] ??= new T.MeshStandardMaterial({ color: col, roughness: .75, ...o })
const put = (g, geo, m, x = 0, y = 0, z = 0) => { const o = new T.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; g.add(o); return o }
const box = (g, w, h, d, col, x, y, z, o) => put(g, new T.BoxGeometry(w, h, d), M(col, o), x, y, z)
const floor = put(scene, new T.PlaneGeometry(300, 300), M('#475a60', { roughness: .95 }), 0, -5.3, 0); floor.rotation.x = -Math.PI / 2
for (const z of [-3.1, 3.1]) box(scene, 60, .18, .3, '#7d8b8e', 0, -5.2, z, { metalness: .6, roughness: .4 })

// 180 mm of brick is drawn 2 units thick so that wear can be seen from above
const R = 4, K = 2 / c.new_mm, ROWS = 4, PER = 3, BL = S * PER, cold = new T.Color('#d9c49b'), warm = new T.Color('#e08a3c'), hot = new T.Color('#e0341b')
const tag = () => { const k = document.createElement('canvas'); k.width = 760; k.height = 200; const t = new T.CanvasTexture(k); t.colorSpace = T.SRGBColorSpace; const s = new T.Sprite(new T.SpriteMaterial({ map: t, depthTest: false, transparent: true })); s.scale.set(6.4, 1.68, 1); s.renderOrder = 9; s.userData.set = (a, b, bg) => { if (s.userData.k === a + b) return; s.userData.k = a + b; const q = k.getContext('2d'); q.clearRect(0, 0, 760, 200); q.fillStyle = bg; q.beginPath(); q.roundRect(0, 0, 760, 200, 18); q.fill(); q.fillStyle = '#fff'; q.textAlign = 'center'; q.font = '700 66px "Gill Sans",Calibri,sans-serif'; q.fillText(a, 380, 86, 720); q.font = '50px "Gill Sans",Calibri,sans-serif'; q.fillText(b, 380, 156, 720); t.needsUpdate = true }; return s }

function ladle(x, col) {
  const g = new T.Group(); g.position.x = x; scene.add(g); const steel = { metalness: .55, roughness: .5 }
  const pts = [[0, -4.4], [3.7, -4.4], [3.95, -4], [4.35, 1.05], [4.6, 1.05], [4.6, 1.3], [4.12, 1.3], [4.05, 1], [3.72, -3.9], [0, -3.9]].map(p => new T.Vector2(...p)); const sh = put(g, new T.LatheGeometry(pts, 72), M('#66757a', { ...steel, side: T.DoubleSide }))
  for (const [y, r] of [[-3, 4.12], [-.6, 4.3]]) { const b = put(g, new T.TorusGeometry(r, .14, 10, 72), M(col, { roughness: .6 }), 0, y, 0); b.rotation.x = Math.PI / 2 }
  for (const s of [-1, 1]) { const p = put(g, new T.CylinderGeometry(.5, .5, 1.3, 24), M('#93a0a3', steel), s * 4.75, -.9, 0); p.rotation.z = Math.PI / 2; box(g, .5, 1.7, 1.7, '#5a686c', s * 4.3, -.9, 0, steel) }
  box(g, 7.6, .5, 6.8, '#2b383c', 0, -4.75, 0); for (const a of [-2.8, 2.8]) for (const z of [-3.1, 3.1]) { const w = put(g, new T.CylinderGeometry(.42, .42, .3, 24), M('#1d2629'), a, -4.85, z); w.rotation.x = Math.PI / 2 }
  const pool = put(g, new T.CircleGeometry(3.7, 64), new T.MeshStandardMaterial({ color: '#3a1206', emissive: '#ff5a14', emissiveIntensity: .75, roughness: 1 }), 0, -3.75, 0); pool.rotation.x = -Math.PI / 2; pool.castShadow = false
  const lamp = new T.PointLight('#ff7a30', 26, 12, 1.6); lamp.position.set(0, -2.4, 0); g.add(lamp)
  const geo = new T.BoxGeometry(1, 1, 1); geo.translate(-.5, 0, 0); const br = new T.InstancedMesh(geo, new T.MeshStandardMaterial({ roughness: .92 }), BL * ROWS); br.castShadow = br.receiveShadow = true; br.frustumCulled = false; g.add(br)
  const dots = new T.InstancedMesh(new T.SphereGeometry(.15, 16, 12), new T.MeshBasicMaterial({ color: '#fff' }), S); dots.frustumCulled = false; g.add(dots)
  const lim = put(g, new T.TorusGeometry(R - c.limit_mm * K, .045, 8, 96), new T.MeshBasicMaterial({ color: '#ff5a36' }), 0, 1.2, 0); lim.rotation.x = Math.PI / 2; lim.castShadow = false
  const eye = new T.Group(); box(eye, .9, .55, .55, '#e8edec', 0, 0, 0); const lens = put(eye, new T.CylinderGeometry(.2, .24, .35, 24), M('#14191b', { metalness: .4, roughness: .2 }), 0, -.4, 0); box(eye, .22, .22, 5.4, '#93a0a3', 0, .25, -2.9); box(eye, .3, 8.2, .3, '#93a0a3', 0, -3.6, -5.5); eye.position.set(0, 3.1, 0); g.add(eye)
  const say = tag(); say.position.set(0, 1.6, 6.1); say.visible = false; g.add(say)
  return { br, dots, say, eye, pool }
}
const L = [ladle(-5.8, '#b5512e'), ladle(5.8, '#1b7f8b')], mtx = new T.Matrix4(), q = new T.Quaternion(), up = new T.Vector3(0, 1, 0), P = new T.Vector3(), Z3 = new T.Vector3(), tone = new T.Color(), zero = new T.Matrix4().makeScale(0, 0, 0)

function paint(k, t, end) {
  const h = Math.min(t, end), i = Math.floor(h), f = h - i, X = run.X, at = (n, s) => n < 1 ? c.new_mm : X[(n - 1) * S + s], sect = j => { const u = (j + .5) / PER - .5, a = Math.floor(u), v = u - a, g = s => at(i, s) + (at(Math.min(i + 1, c.heats), s) - at(i, s)) * f; return g((a + S) % S) * (1 - v) + g((a + 1) % S) * v }
  let n = 0
  for (let r = 0; r < ROWS; r++) for (let j = 0; j < BL; j++) { const wear = c.new_mm - sect(j), mm = c.new_mm - wear * [1, 1, .72, .55][r] - ((j * 7 + r * 5) % 5) * .6, a = 2 * Math.PI * (j + .5 * (r % 2)) / BL, y = .62 - r * .93, rad = R - .0 - r * .075, w = 2 * Math.PI * (rad - .6) / BL * 1.02; q.setFromAxisAngle(up, -a); P.set(Math.cos(a) * rad, y, Math.sin(a) * rad); Z3.set(Math.max(.05, mm * K), .9, w); br(k, n, Z3); const m = mm - c.limit_mm; m > 60 ? tone.copy(cold) : m > 20 ? tone.lerpColors(warm, cold, (m - 20) / 40) : tone.lerpColors(hot, warm, Math.max(0, m / 20)); k.br.setColorAt(n++, tone.multiplyScalar(.93 + ((j * 13 + r * 7) % 6) * .02)) }
  k.br.instanceMatrix.needsUpdate = k.br.instanceColor.needsUpdate = true
  for (let s = 0; s < S; s++) { const z = i ? run.Z[(i - 1) * S + s] : NaN; if (!(z === z)) { k.dots.setMatrixAt(s, zero); continue } const a = 2 * Math.PI * (s * PER + 1) / BL, rr = R - z * K; mtx.makeTranslation(Math.cos(a) * rr, 1.22, Math.sin(a) * rr); k.dots.setMatrixAt(s, mtx) } k.dots.instanceMatrix.needsUpdate = true
}
const br = (k, n, s) => { mtx.compose(P, q, s); k.br.setMatrixAt(n, mtx) }

const load = () => { const l = B[pick], Z = read(c, l), { sig } = signals(c, Z, l.F, D.coef); run = { X: l.X, Z, worst: l.worst, ends: [rule, 3].map(k => stop(sig[k], res[k].line) + 1) } }
function table() {
  res = compare(c, D.coef, A, B); const r = Math.round
  $('tb').innerHTML = res.map((o, k) => `<tr class="${k === rule ? 'on a' : k === 3 ? 'on b' : ''}"><td>${NAMES[k]}</td><td>${r(o.heats)}</td><td>${o.below ? `1 in ${r(1 / o.below)}` : `0 in ${N}`}</td></tr>`).join('')
  const a = res[rule], b = res[3], d = r(b.heats) - r(a.heats); $('say').textContent = `The forecast gets ${d > 0 ? `${d} more` : 'about the same number of'} heats from each lining. For 10,000 heats that is ${r(10000 / b.heats)} linings instead of ${r(10000 / a.heats)}.`
  $('na').textContent = NAMES[rule]; $('nv').textContent = `${c.camera.noise_mm} mm`; $('mv').textContent = `${r(c.camera.missed * 100)}%`; $('kv').textContent = `${r(c.camera.skull * 100)}%`; load(); label()
}
let wait; const bind = (id, k, m) => { $(id).value = c.camera[k] * m; $(id).oninput = e => { c.camera[k] = e.target.value / m; $('nv').textContent = `${c.camera.noise_mm} mm`; $('mv').textContent = `${Math.round(c.camera.missed * 100)}%`; $('kv').textContent = `${Math.round(c.camera.skull * 100)}%`; clearTimeout(wait); wait = setTimeout(table, 160) } }; bind('noise', 'noise_mm', 1); bind('missed', 'missed', 100); bind('skull', 'skull', 100)
$('rule').value = 0; $('rule').onchange = e => { rule = +e.target.value; table() }
const press = p => { playing = p; $('play').textContent = p ? 'Pause' : 'Play' }; $('play').onclick = () => { if (!playing && clock >= Math.max(...run.ends) + 6) clock = 0; press(!playing) }; $('clock').oninput = e => { clock = +e.target.value }; $('next').onclick = () => { pick = (pick + 1) % N; clock = 0; load(); press(true) }; press(playing)
function label() { run.ends.forEach((e, i) => { const w = run.worst[Math.min(Math.max(Math.floor(Math.min(clock, e)) - 1, 0), c.heats - 1)], left = clock < 1 ? c.new_mm : w, out = clock >= e; $(i ? 'sb' : 'sa').textContent = out ? `Relined after ${e} heats` : `Heat ${Math.floor(clock)}. Thinnest: ${Math.round(left)} mm`; const s = L[i].say; s.visible = out; if (out) { const m = Math.round(run.worst[e - 1] - c.limit_mm); s.userData.set(`Out after ${e} heats`, m >= 0 ? `${m} mm above the limit` : `${-m} mm below the limit`, m >= 0 ? (i ? '#156069' : '#a34425') : '#c01f0c') } }); $('now').textContent = Math.floor(clock); $('clock').value = clock }

let set = false; new ResizeObserver(() => { const b = $('stage').getBoundingClientRect(); gl?.setSize(b.width, b.height, false); cam.aspect = b.width / b.height; cam.updateProjectionMatrix(); if (!set) { set = true; const d = Math.max(1, 1.42 / cam.aspect); orb.target.set(0, -.7, .9); cam.position.set(0, 27 * d, 21 * d); orb.maxDistance = 75 * d; scene.fog.near = 60 * d; scene.fog.far = 130 * d } }).observe($('stage'))
if (calm) clock = 40; table(); let last = performance.now()
const frame = now => { const dt = Math.min(.05, (now - last) / 1000); last = now; if (playing) { clock += dt * 3.2; if (clock > Math.max(...run.ends) + 6) press(false) } L.forEach((k, i) => { paint(k, clock, run.ends[i]) }); label(); orb.update(); gl.render(scene, cam) }
gl?.setAnimationLoop(frame)
window.__at = (t, p = pick) => { gl?.setAnimationLoop(null); pick = p; load(); clock = t; playing = false; if (gl) frame(performance.now()); return run.ends }
