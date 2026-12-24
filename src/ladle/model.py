"""Ladle linings, camera readings and four rules for when to stop. web/model.js is the same model."""
import numpy as np

RULES = ["count", "latest", "median", "forecast"]


class Rng:
    """mulberry32, one stream per lining, so that Python and the browser draw the same numbers."""

    def __init__(self, seeds):
        self.s = np.asarray(seeds, dtype=np.uint32) * np.uint32(2654435761)

    def u(self):
        self.s = self.s + np.uint32(0x6D2B79F5)
        t = (self.s ^ (self.s >> np.uint32(15))) * (self.s | np.uint32(1))
        t = t ^ (t + (t ^ (t >> np.uint32(7))) * (t | np.uint32(61)))
        return (t ^ (t >> np.uint32(14))).astype(float) / 4294967296

    def n(self):
        a, b = self.u(), self.u()
        return np.sqrt(-2 * np.log(1 - a)) * np.cos(2 * np.pi * b)


def simulate(c, seeds):
    r, S, H, n = Rng(seeds), c["sectors"], c["heats"], len(seeds)
    w, cam = c["wear"], c["camera"]
    brick = 1 + c["brick_spread"] * r.n()
    amp = c["hot_side"][0] + (c["hot_side"][1] - c["hot_side"][0]) * r.u()
    side = 2 * np.pi * r.u()
    m = np.stack([brick * (1 + amp * np.cos(2 * np.pi * s / S - side) + c["sector_spread"] * r.n()) for s in range(S)], 1)
    x = np.full((n, S), float(c["new_mm"]))
    X, Z, F = np.empty((n, H, S)), np.empty((n, H, S)), np.empty((n, H, 3))
    for h in range(H):
        for j, k in enumerate(("minutes", "over_1580", "feo")):
            mean, sd, lo, hi = c[k]
            F[:, h, j] = np.clip(mean + sd * r.n(), lo, hi)
        wear = w["base"] + w["minute"] * F[:, h, 0] + w["degree"] * F[:, h, 1] + w["feo"] * F[:, h, 2]
        for s in range(S):
            x[:, s] -= wear * m[:, s] * np.maximum(0, 1 + c["heat_spread"] * r.n())
        hit, where, size = r.u(), np.floor(r.u() * S).astype(int), r.u()
        lo, hi = c["spall"]["mm"]
        x[np.arange(n), where] -= np.where(hit < c["spall"]["chance"], lo + (hi - lo) * size, 0)
        X[:, h] = x
        missed = r.u() < cam["missed"]
        for s in range(S):
            noise, stuck, size = r.n(), r.u(), r.u()
            lo, hi = cam["skull_mm"]
            Z[:, h, s] = x[:, s] + cam["noise_mm"] * noise + np.where(stuck < cam["skull"], lo + (hi - lo) * size, 0)
        Z[missed, h] = np.nan
    return X, Z, F


def learn(c, X, F, stop=45):
    """Wear per heat, learned from old linings: average brick lost by the time they came out, against the heats they saw."""
    lost = c["new_mm"] - X[:, stop - 1].mean(1)
    A = np.column_stack([np.full(len(F), stop), F[:, :stop].sum(1)])
    return np.linalg.lstsq(A, lost, rcond=None)[0]


def signals(c, Z, F, coef):
    """After each heat, one number per rule. The rule stops the ladle when its number falls below its line."""
    n, H, S = Z.shape
    out = {k: np.empty((n, H)) for k in RULES}
    out["count"][:] = -np.arange(1, H + 1)
    R = c["camera"]["noise_mm"] ** 2
    typical = coef[0] + coef[1] * c["minutes"][0] + coef[2] * c["over_1580"][0] + coef[3] * c["feo"][0]
    x, m = np.full((n, S), float(c["new_mm"])), np.ones((n, S))
    a, b, d = np.full((n, S), 4.0), np.zeros((n, S)), np.full((n, S), 0.09)
    last = np.full((n, 5, S), float(c["new_mm"]))
    est = np.empty((n, H, S))
    for h in range(H):
        z, seen = Z[:, h], ~np.isnan(Z[:, h, 0])
        last[seen] = np.concatenate([last[seen, 1:], z[seen, None]], 1)
        out["latest"][:, h] = last[:, -1].min(1)
        out["median"][:, h] = np.median(last, 1).min(1)
        g = (coef[0] + F[:, h] @ coef[1:])[:, None]
        x = x - g * m
        a, b = a - 2 * g * b + g * g * d + (0.15 * g) ** 2 + 0.1, b - g * d
        gap, var = z - x, a + R
        use = seen[:, None] & (gap < 2.5 * np.sqrt(var))   # bricks do not grow back: a much thicker reading is slag
        gap = np.where(use, gap, 0)
        ka, kb = np.where(use, a / var, 0), np.where(use, b / var, 0)
        x, m = x + ka * gap, m + kb * gap
        a, b, d = a - ka * a, b - ka * b, d - kb * b
        est[:, h] = x
        out["forecast"][:, h] = (x - typical * m - 2 * np.sqrt(a)).min(1)
    return out, est


def stops(sig, line):
    below = sig < line
    return np.where(below.any(1), below.argmax(1), sig.shape[1] - 1)


def tune(c, X, sig):
    """Longest-running line that keeps the share of linings ending below the limit within the allowed risk."""
    lo, hi = (-c["heats"] - 1.0, 0.0) if sig[0, 0] == -1 and sig[0, 1] == -2 else (-50.0, float(c["new_mm"]))
    worst, i = X.min(2), np.arange(len(X))
    for _ in range(22):
        mid = (lo + hi) / 2
        if (worst[i, stops(sig, mid)] < c["limit_mm"]).mean() <= c["risk"]:
            hi = mid
        else:
            lo = mid
    return hi


def compare(c, coef, runs=None):
    runs = runs or c["runs"]
    X, Z, F = simulate(c, np.arange(1, runs + 1))
    sig, _ = signals(c, Z, F, coef)
    lines = {k: tune(c, X, sig[k]) for k in RULES}
    X, Z, F = simulate(c, np.arange(100001, 100001 + runs))
    sig, _ = signals(c, Z, F, coef)
    i, res = np.arange(runs), {}
    for k in RULES:
        s = stops(sig[k], lines[k])
        left = X.min(2)[i, s]
        res[k] = {"heats": (s + 1).mean(), "below": (left < c["limit_mm"]).mean(), "left": (left - c["limit_mm"]).mean(), "linings": 10000 / (s + 1).mean(), "line": lines[k], "low": np.percentile(s + 1, 5), "high": np.percentile(s + 1, 95)}
    res["perfect"] = {"heats": (X.min(2) >= c["limit_mm"]).sum(1).mean()}
    return res
