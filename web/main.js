import { $, calm, makeStage, makeSound, veil } from './stage.js'
import { makeShop, ROW } from './shop.js'
import D from './data.json'
import { lining, read, signals, stop, compare } from './model.js'

const base = D.config, NAME = ['Count the heats', 'Latest reading', 'Middle of five readings', 'Readings and forecast'], N = base.sectors, SHIFTS = [[7, 45], [3, 33], [9, 49]], K = { ...structuredClone(base.camera) }
const st = makeStage($('gl'), 'ladles.jpg'), snd = makeSound($('sound')); let H = null, mode = 'intro', turn = 0, g = null, rule = 3, res = null, A = null, B = null, memo = {}
const tall = () => innerWidth < innerHeight, VIEW = { intro: () => tall() ? [[-.4, 3.5, 8.4], [.2, 1.1, -1], 62] : [[-2.6, 2.6, 7.4], [-1.5, 2.45, -1.6], 54], play: () => tall() ? [[0, 3.1, 9.3], [0, .75, 0], 58] : [[-.6, 2.9, 5.9], [-.5, 2.15, 0], 54], cmp: () => tall() ? [[5.2, 6, 11], [5.1, -4, 0], 64] : [[5.4, 4.6, 9.6], [3.6, -.3, -2.5], 54] }
const show = m => { for (const k of ['intro', 'play', 'cmp']) $(k).hidden = k !== m; $('heat').hidden = m !== 'play'; st.pins([]) }, goto = (v, s = 1.8, w = .12) => { mode = v; st.fly(...VIEW[v](), s, w) }
const all = () => { if (A) return; A = []; B = []; for (let i = 1; i <= base.runs; i++) { A.push(lining(base, i)); B.push(lining(base, 100000 + i)) } }, conf = () => ({ ...base, camera: K })

// ---------- one shift at the ladle ----------
function begin() { const [j, h] = SHIFTS[turn++ % 3], L = lining(base, 100001 + j), Z = read(base, L); g = { L, Z, h, sig: signals(base, Z, L.F, D.coef, true), over: false, asked: 0 }; show('play'); snd.room(.12, 160); goto('play'); heat() }
const at = (a, h) => Array.from({ length: N }, (_, s) => a[(h - 1) * N + s]), seen = s => { for (let h = g.h; h > 0; h--) { const z = g.Z[(h - 1) * N + s]; if (z === z) return z } return 180 }
function pins(a, real) { if (!H) return; const m = Math.min(...a.filter(z => z === z)); st.pins(a.map((z, s) => ({ at: H.spot(s, tall() ? 2.02 : 2.15), html: z === z ? Math.round(z) : 'no view', cls: `tag ${z !== z ? 'none' : real ? z < 50 ? 'bad' : '' : z === m ? 'low' : ''}` }))) }
function heat(tip = '') {
  const a = at(g.Z, g.h), ok = a.filter(z => z === z), low = Math.min(...ok); $('hn').textContent = g.h; if (H) H.wear(a.map((z, s) => z === z ? z : seen(s))); pins(a)
  $('who').textContent = ok.length ? `Thinnest reading: ${Math.round(low)} mm` : 'Dust. No picture after this heat'; $('msg').innerHTML = tip || 'The limit is 50 mm. The numbers around the mouth are what the camera saw, in mm. It can be 7 mm off, and slag can hide a thin part.'
  $('acts').innerHTML = '<button class="go" id="one">One more heat</button><button id="out">New bricks now</button><button id="ask">Ask the forecast</button>'; $('one').onclick = () => { g.h++; snd.hiss(1, 420, .16); g.h >= 90 ? end() : (heat(), $('one').focus({ preventScroll: true })) }; $('out').onclick = end; $('ask').onclick = () => { g.asked++; const e = Math.min(...at(g.sig.est, g.h)); heat(`The forecast puts the thinnest part at about <b>${Math.round(e)} mm</b>, and each heat takes about 2 mm from the average part. The worst part wears faster.`); $('ask').focus() }
}
function end() {
  g.over = true; const t = at(g.L.X, g.h), w = Math.min(...t), good = w >= 50; let best = 0; while (g.L.worst[best] >= 50) best++; const f = stop(g.sig.sig[3], 50.374507904052734) + 1; if (H) H.wear(t, true); pins(t, true); good ? snd.good() : (snd.hiss(2, 260, .3), snd.bad())
  $('who').textContent = good ? `Safe, with ${Math.round(w)} mm left` : `Too late: ${Math.round(w)} mm`; $('msg').textContent = `Now the ladle is cold and you can see the real bricks. The last safe heat was number ${best}. You stopped at ${g.h}. The forecast rule would stop at ${f}${f > best ? ', which is also too late: it accepts that risk for about 1 lining in 100' : ''}.${good && best - g.h > 0 ? ` You left ${best - g.h} good ${best - g.h === 1 ? 'heat' : 'heats'} in the wall.` : ''}`
  $('acts').innerHTML = '<button class="go" id="more">Compare four rules</button><button id="again">Another ladle</button>'; $('more').onclick = all4; $('again').onclick = begin; $('more').focus({ preventScroll: true })
}

// ---------- 1,000 linings ----------
function all4() { veil(() => { show('cmp'); goto('cmp', 0, .3); snd.room(.1, 200); $('say').textContent = 'Running 2,000 linings…'; setTimeout(table, 30) }) }
function table() {
  all(); const k = JSON.stringify(K), R = Math.round; res = memo[k] ??= compare(conf(), D.coef, A, B)
  $('tabs').innerHTML = res.map((o, i) => `<button data-i="${i}" aria-pressed="${i === rule}"><span>${NAME[i]}</span><b>${R(o.heats)} heats</b><span>${o.below ? `1 in ${R(1 / o.below)}` : `0 in ${base.runs}`} ends too thin</span></button>`).join(''); $('tabs').querySelectorAll('button').forEach(e => e.onclick = () => { rule = +e.dataset.i; table(); $('tabs').querySelector(`[data-i="${rule}"]`).focus() })
  const a = R(res[0].heats), v = R(res[rule].heats), l = R(res[1].heats), f = R(res[3].heats); $('say').textContent = [`The ladle comes out after ${a} heats, whatever the bricks look like. Many good bricks are thrown away.`, `The ladle comes out when the newest picture shows a thin part. That gives ${v - a} more heats than counting.`, `One wrong picture cannot stop the ladle, but the rule reacts late. It gets ${v} heats.`, `The forecast gets ${f - l > 0 ? `${f - l} more ${f - l === 1 ? 'heat' : 'heats'} than` : 'the same as'} the latest reading. Its lead grows when the camera is poor.`][rule] + ' Each glowing slab is one heat.'
  $('knobs').innerHTML = [['noise_mm', 'Camera error', `${K.noise_mm} mm`, 1, 3, 16], ['missed', 'No picture', `${R(K.missed * 100)}%`, .1, 0, .5], ['skull', 'Hidden by slag', `${R(K.skull * 100)}%`, .02, 0, .3]].map(([q, t, x, d, lo, hi]) => `<div><span>${t}</span><button data-k="${q}" data-d="-${d}" data-x="${lo}" aria-label="Less: ${t}" ${K[q] - d >= lo - 1e-9 ? '' : 'disabled'}>−</button><b>${x}</b><button data-k="${q}" data-d="${d}" data-x="${hi}" aria-label="More: ${t}" ${K[q] + d <= hi + 1e-9 ? '' : 'disabled'}>+</button></div>`).join('') + '<button id="poor">Poor camera</button>'; $('poor').onclick = () => { Object.assign(K, K.noise_mm === 14 ? base.camera : { noise_mm: 14, missed: .4, skull: .2 }); table(); $('poor').focus() }; $('poor').textContent = K.noise_mm === 14 && K.missed > .39 ? 'Good camera' : 'Poor camera'
  $('knobs').querySelectorAll('[data-k]').forEach(e => e.onclick = () => { const { k: q, d } = e.dataset; K[q] = +(K[q] + +d).toFixed(3); table(); ($('knobs').querySelector(`[data-k=${q}][data-d="${d}"]:not(:disabled)`) ?? $('knobs').querySelector(`[data-k=${q}]:not(:disabled)`)).focus() })
  if (H) { H.wear(Array(N).fill(180).map((x, i) => 120 + 20 * Math.sin(i))); H.slabs(res.map(o => R(o.heats)), rule); st.pins(res.map((o, i) => ({ at: [ROW(i)[0], .55 + .42 * (i % 2), ROW(i)[1] + .25], html: `${R(o.heats)}`, cls: `tag ${i === rule ? 'low' : ''}` }))) }
}
st.frame = (now, dt) => H?.frame(now, dt, calm)
st.resized = () => { if (!H || !st.home) return; st.fly(...VIEW[mode](), 0, .12); if (mode === 'play') g.over ? pins(at(g.L.X, g.h), true) : pins(at(g.Z, g.h)); if (mode === 'cmp' && res) table() }
$('start').onclick = begin; $('skip').onclick = all4; $('about').onclick = () => $('info').showModal(); $('shut').onclick = () => $('info').close(); st.free = .5
document.fonts.load('700 40px Head').finally(() => { if (st.gl) { H = makeShop(); H.wear(Array.from({ length: N }, (_, i) => 110 + 28 * Math.sin(i * .9)), false, true); st.scene(H.scene, { exposure: 1.02, bloom: .42, threshold: 1, vignette: .9 }) } st.start(); st.fly(...VIEW.intro(), 0, .4); if (H) { st.bake(H.scene, H.room, [0, 4, 7], .35); st.shadows() } })
window.__go = { more: n => { g.h += n; heat() }, end }
