import json
import subprocess
from pathlib import Path

import numpy as np
import pytest
import yaml

from ladle.model import RULES, compare, learn, signals, simulate, stops

ROOT = Path(__file__).resolve().parents[1]
C = yaml.safe_load((ROOT / "config.yml").read_text())


@pytest.fixture(scope="module")
def coef():
    X, _, F = simulate(C, np.arange(200001, 200301))
    return learn(C, X, F)


@pytest.fixture(scope="module")
def result(coef):
    return compare(C, coef)


def test_lining_only_gets_thinner():
    X, _, _ = simulate(C, np.arange(1, 50))
    assert (np.diff(X, axis=1) <= 0).all() and X.max() < C["new_mm"]


def test_wear_stays_near_the_published_range():
    X, _, _ = simulate(C, np.arange(1, 200))
    lo, hi = np.percentile(-np.diff(X, axis=1), [5, 95])
    assert 0.8 < lo and hi < 3.6


def test_every_rule_keeps_the_risk_low(result):
    assert all(result[k]["below"] <= 0.025 for k in RULES)


def test_camera_helps_and_forecast_helps_a_little_more(result):
    h = {k: result[k]["heats"] for k in RULES}
    assert h["count"] + 6 < h["latest"] < h["forecast"] < result["perfect"]["heats"]


def test_rules_never_look_ahead(coef):
    X, Z, F = simulate(C, np.arange(1, 20))
    a, _ = signals(C, Z, F, coef)
    Z2, F2 = Z.copy(), F.copy()
    Z2[:, 30:] = 0
    F2[:, 30:] = 0
    b, _ = signals(C, Z2, F2, coef)
    assert all(np.array_equal(a[k][:, :30], b[k][:, :30]) for k in RULES)


def test_web_page_gives_the_same_numbers(coef):
    small = {**C, "runs": 60}
    js = """import{lining,compare}from'./web/model.js';const[c,k]=JSON.parse(process.argv[1]);
    const A=[],B=[];for(let i=1;i<=c.runs;i++){A.push(lining(c,i));B.push(lining(c,100000+i))}console.log(JSON.stringify(compare(c,k,A,B)))"""
    got = json.loads(subprocess.run(["node", "--input-type=module", "-e", js, json.dumps([small, coef.tolist()])], cwd=ROOT, capture_output=True, text=True, check=True).stdout)
    want = compare(small, coef)
    for g, k in zip(got, RULES):
        for f in ("line", "heats", "below", "left"):
            assert g[f] == pytest.approx(want[k][f], abs=1e-6)
