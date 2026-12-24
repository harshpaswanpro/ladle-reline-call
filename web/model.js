// The same model as src/ladle/model.py. tests/test_ladle.py checks that both give the same numbers.
export const RULES = ['count', 'latest', 'median', 'forecast']
const rng = seed => { let s = Math.imul(seed, 2654435761) >>> 0; const u = () => { s = (s + 0x6D2B79F5) >>> 0; let t = Math.imul(s ^ (s >>> 15), s | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }; return { u, n: () => { const a = u(), b = u(); return Math.sqrt(-2 * Math.log(1 - a)) * Math.cos(2 * Math.PI * b) } } }

export function lining(c, seed) {
  const r = rng(seed), S = c.sectors, H = c.heats, w = c.wear, brick = 1 + c.brick_spread * r.n(), amp = c.hot_side[0] + (c.hot_side[1] - c.hot_side[0]) * r.u(), side = 2 * Math.PI * r.u(), m = []
  for (let s = 0; s < S; s++) m.push(brick * (1 + amp * Math.cos(2 * Math.PI * s / S - side) + c.sector_spread * r.n()))
  const x = Array(S).fill(c.new_mm), X = new Float64Array(H * S), F = new Float64Array(H * 3), raw = new Float64Array(H * S * 3), miss = new Float64Array(H), worst = new Float64Array(H)
  for (let h = 0; h < H; h++) {
    ['minutes', 'over_1580', 'feo'].forEach((k, j) => { const [mean, sd, lo, hi] = c[k]; F[h * 3 + j] = Math.min(hi, Math.max(lo, mean + sd * r.n())) })
    const wear = w.base + w.minute * F[h * 3] + w.degree * F[h * 3 + 1] + w.feo * F[h * 3 + 2]
    for (let s = 0; s < S; s++) x[s] -= wear * m[s] * Math.max(0, 1 + c.heat_spread * r.n())
    const hit = r.u(), at = Math.floor(r.u() * S), size = r.u(), [lo, hi] = c.spall.mm; if (hit < c.spall.chance) x[at] -= lo + (hi - lo) * size
    X.set(x, h * S); worst[h] = Math.min(...x); miss[h] = r.u()
    for (let s = 0; s < S; s++) { const i = (h * S + s) * 3; raw[i] = r.n(); raw[i + 1] = r.u(); raw[i + 2] = r.u() }
  }
  return { X, F, raw, miss, worst }
}

export function read(c, L) {
  const S = c.sectors, k = c.camera, [lo, hi] = k.skull_mm, Z = new Float64Array(L.X.length)
  for (let i = 0; i < Z.length; i++) Z[i] = L.miss[Math.floor(i / S)] < k.missed ? NaN : L.X[i] + k.noise_mm * L.raw[i * 3] + (L.raw[i * 3 + 1] < k.skull ? lo + (hi - lo) * L.raw[i * 3 + 2] : 0)
  return Z
}

export function signals(c, Z, F, coef, keep) {
  const S = c.sectors, H = c.heats, R = c.camera.noise_mm ** 2, typical = coef[0] + coef[1] * c.minutes[0] + coef[2] * c.over_1580[0] + coef[3] * c.feo[0]
  const out = RULES.map(() => new Float64Array(H)), x = Array(S).fill(c.new_mm), m = Array(S).fill(1), a = Array(S).fill(4), b = Array(S).fill(0), d = Array(S).fill(.09), last = Array.from({ length: S }, () => Array(5).fill(c.new_mm)), est = keep && new Float64Array(H * S)
  for (let h = 0; h < H; h++) {
    const g = coef[0] + coef[1] * F[h * 3] + coef[2] * F[h * 3 + 1] + coef[3] * F[h * 3 + 2]; let lo = 1e9, md = 1e9, fc = 1e9
    for (let s = 0; s < S; s++) {
      const z = Z[h * S + s], q = last[s], seen = z === z; if (seen) { q.shift(); q.push(z) }
      if (q[4] < lo) lo = q[4]; const [v0, v1, v2, v3, v4] = q, mid = med5(v0, v1, v2, v3, v4); if (mid < md) md = mid
      x[s] -= g * m[s]; a[s] += -2 * g * b[s] + g * g * d[s] + (.15 * g) ** 2 + .1; b[s] -= g * d[s]
      const gap = z - x[s], v = a[s] + R
      if (seen && gap < 2.5 * Math.sqrt(v)) { const ka = a[s] / v, kb = b[s] / v, a0 = a[s], b0 = b[s]; x[s] += ka * gap; m[s] += kb * gap; a[s] = a0 - ka * a0; b[s] = b0 - ka * b0; d[s] -= kb * b0 }
      if (est) est[h * S + s] = x[s]; const f = x[s] - typical * m[s] - 2 * Math.sqrt(a[s]); if (f < fc) fc = f
    }
    out[0][h] = -h - 1; out[1][h] = lo; out[2][h] = md; out[3][h] = fc
  }
  return { sig: out, est }
}
const med5 = (a, b, c, d, e) => { const f = Math.max(Math.min(a, b), Math.min(c, d)), g = Math.min(Math.max(a, b), Math.max(c, d)); const lo = Math.min(f, g), hi = Math.max(f, g); return e < lo ? lo : e > hi ? hi : e }
export const stop = (sig, line) => { for (let h = 0; h < sig.length; h++) if (sig[h] < line) return h; return sig.length - 1 }

export function tune(c, Ls, sigs, k) {
  let [lo, hi] = k === 0 ? [-c.heats - 1, 0] : [-50, c.new_mm]
  for (let i = 0; i < 22; i++) { const mid = (lo + hi) / 2; let bad = 0; Ls.forEach((L, j) => { if (L.worst[stop(sigs[j][k], mid)] < c.limit_mm) bad++ }); if (bad / Ls.length <= c.risk) hi = mid; else lo = mid }
  return hi
}

export function compare(c, coef, A, B) {
  const sa = A.map(L => signals(c, read(c, L), L.F, coef).sig), sb = B.map(L => signals(c, read(c, L), L.F, coef).sig)
  return RULES.map((_, k) => { const line = tune(c, A, sa, k); let heats = 0, below = 0, left = 0; B.forEach((L, j) => { const s = stop(sb[j][k], line); heats += s + 1; left += L.worst[s] - c.limit_mm; if (L.worst[s] < c.limit_mm) below++ }); return { line, heats: heats / B.length, below: below / B.length, left: left / B.length } })
}
