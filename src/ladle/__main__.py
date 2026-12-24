"""Run every comparison and write reports/, assets/ and web/data.json."""
import copy
import json
from pathlib import Path

import matplotlib
import numpy as np
import yaml

from .model import RULES, compare, learn, signals, simulate, stops

matplotlib.use("Agg")
import matplotlib.pyplot as plt

ROOT = Path(__file__).resolve().parents[2]
C = yaml.safe_load((ROOT / "config.yml").read_text())
OLD = np.arange(200001, 200301)


def main():
    X, _, F = simulate(C, OLD)
    coef = learn(C, X, F)
    out = {"base": compare(C, coef)}
    for name, change in {"dusty": {"missed": 0.4}, "noisy": {"noise_mm": 14}, "clear": {"noise_mm": 3, "missed": 0.02, "skull": 0.01}, "bad": {"noise_mm": 14, "missed": 0.4, "skull": 0.2}}.items():
        c = copy.deepcopy(C)
        c["camera"].update(change)
        out[name] = compare(c, coef)
    # what happens if the plant acts only when a reading itself reaches the limit
    X, Z, F = simulate(C, np.arange(100001, 100001 + C["runs"]))
    sig, est = signals(C, Z, F, coef)
    s, i = stops(sig["latest"], C["limit_mm"]), np.arange(C["runs"])
    out["act_at_limit"] = {"below": float((X.min(2)[i, s] < C["limit_mm"]).mean()), "heats": float((s + 1).mean())}
    half = slice(20, 40)
    out["error_mm"] = {"reading": float(np.sqrt(np.nanmean((Z[:, half] - X[:, half]) ** 2))), "forecast": float(np.sqrt(np.mean((est[:, half] - X[:, half]) ** 2)))}
    true = np.array([C["wear"][k] for k in ("base", "minute", "degree", "feo")])
    a = true[0] + F @ true[1:]
    out["wear_r2"] = float(1 - ((coef[0] + F @ coef[1:] - a) ** 2).sum() / ((a - a.mean()) ** 2).sum())
    out["coef"] = coef.tolist()
    (ROOT / "reports/results.json").write_text(json.dumps(out, indent=1))
    (ROOT / "web/data.json").write_text(json.dumps({"config": C, "coef": coef.tolist()}))
    names = {"count": "Count the heats", "latest": "Latest reading", "median": "Middle of five readings", "forecast": "Readings and forecast"}
    fig, ax = plt.subplots(figsize=(8, 3.2), dpi=150)
    v = [out["base"][k]["heats"] for k in RULES]
    ax.barh([names[k] for k in RULES], v, color=["#9a4a2f", "#8d9a9c", "#8d9a9c", "#1d6a72"])
    for y, q in enumerate(v):
        ax.text(q - 0.8, y, f"{q:.0f}", va="center", ha="right", color="w", fontweight="bold")
    p = out["base"]["perfect"]["heats"]
    ax.axvline(p, color="#222", ls=":")
    ax.text(p + 0.5, -0.35, f"{p:.0f} if you could\nsee every brick", fontsize=8, va="center")
    ax.invert_yaxis()
    ax.set_xlim(0, 72)
    ax.set_xlabel("Heats from one lining, at the same risk of ending too thin")
    ax.spines[["top", "right"]].set_visible(False)
    fig.tight_layout()
    fig.savefig(ROOT / "assets/heats.png")
    for k, r in out.items():
        print(k, {a: ({b: round(float(z), 3) for b, z in q.items()} if isinstance(q, dict) else round(q, 4)) for a, q in r.items()} if isinstance(r, dict) else r)


if __name__ == "__main__":
    main()
