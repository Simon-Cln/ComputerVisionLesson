"""Code node : chaque corrigé de content/solutions/ passe réellement le check qu'il prétend résoudre.

Un corrigé porte le badge « vérifié » dans l'UI : ce test est la preuve. Les blocs ```python des corrigés
sont exécutés dans l'ordre (comme les cellules du notebook), avec les cellules fournies du notebook.
"""
import math
import random
import re
from pathlib import Path

import pytest
import yaml

from saccade_checks import data, m01

SOLUTIONS = Path(__file__).resolve().parents[2] / "content" / "solutions" / "m01-backprop"

# cellules fournies par le notebook (infrastructure, pas des exercices)
PROVIDED = {
    "check_transfer": "V0, G, K, DT, STEPS, TARGET = 10.0, 9.81, 0.1, 0.05, 30, 5.0\n",
}


def _load():
    sols = []
    for p in sorted(SOLUTIONS.glob("*.md")):
        _, fm, body = p.read_text(encoding="utf-8").split("---\n", 2)
        meta = yaml.safe_load(fm)
        code = "\n".join(re.findall(r"```python\n(.*?)```", body, re.S))
        sols.append((meta, code))
    return sols


@pytest.fixture(scope="module")
def namespace():
    ns = {"math": math, "random": random, "make_moons": data.make_moons}
    results = {}
    for meta, code in _load():
        exec(PROVIDED.get(meta["check"], "") + code, ns)  # noqa: S102 — contenu versionné du dépôt
        results[meta["check"]] = meta
    return ns, results


def test_every_solution_is_marked_verified(namespace):
    _, results = namespace
    assert set(results) == {"check_num_grad", "check_forward", "check_local_grads", "check_backward",
                            "check_mlp_grads", "check_training", "check_transfer"}
    assert all(m.get("verified_on") and m.get("verified_by") for m in results.values())


def test_num_grad_solution(namespace):
    ns, _ = namespace
    r = m01.check_num_grad.raw(ns["num_grad"])
    assert r.passed, r.details


def test_value_solutions_pass_forward_local_and_backward(namespace):
    ns, _ = namespace
    V = ns["Value"]
    for check in (m01.check_forward, m01.check_local_grads, m01.check_backward):
        r = check.raw(V)
        assert r.passed, (check.__name__, r.details)


def test_mlp_solution(namespace):
    ns, _ = namespace
    random.seed(0)
    r = m01.check_mlp_grads.raw(ns["MLP"](3, [4, 4, 1]), ns["Value"])
    assert r.passed, r.details


def test_training_solution_with_notebook_defaults(namespace):
    ns, _ = namespace
    X, y = data.make_moons(100, noise=0.1, seed=0)
    random.seed(1)
    hist = ns["train"](ns["MLP"](2, [16, 16, 1]), X, y)
    r = m01.check_training.raw(hist)
    assert r.passed, r.details


def test_transfer_solution(namespace):
    ns, _ = namespace
    r = m01.check_transfer.raw(ns["simulate"], ns["theta"], ns["TARGET"], ns["Value"])
    assert r.passed, r.details
