"""Code node : les checks du module 1 acceptent un moteur correct et rejettent des moteurs bogués."""
import math
import random

from saccade_checks import m01
from torch_value import NotImplementedValue, TorchValue, WrongTanhValue

V = TorchValue


def test_forward_accepts_correct():
    assert m01.check_forward.raw(V).passed


def test_local_grads_accept_correct():
    r = m01.check_local_grads.raw(V)
    assert r.passed, r.details


def test_local_grads_reject_wrong_tanh_and_tag_it():
    r = m01.check_local_grads.raw(WrongTanhValue)
    assert not r.passed
    assert "tanh-derivative" in r.error_tags


def test_backward_accepts_correct():
    r = m01.check_backward.raw(V)
    assert r.passed, r.details


def test_backward_reports_not_implemented_without_crashing(monkeypatch):
    seen = []
    monkeypatch.setattr("saccade_checks.core.emit", seen.append)
    assert m01.check_backward(NotImplementedValue) is None
    assert seen[0].passed is False and "not-implemented" in seen[0].error_tags


def test_backward_cases_really_contain_fanout():
    cases = m01._gen_cases(41, 50, fanout=True)
    assert all(m01._has_fanout(p, len(xs)) for p, xs in cases)


class _MLP:
    """Modèle de test : délègue aux opérations de TorchValue (aucun backward manuel)."""

    def __init__(self):
        rng = random.Random(0)
        self.w1 = [[V(rng.uniform(-1, 1)) for _ in range(3)] for _ in range(4)]
        self.b1 = [V(0.0) for _ in range(4)]
        self.w2 = [V(rng.uniform(-1, 1)) for _ in range(4)]
        self.b2 = V(0.0)

    def __call__(self, x):
        h = [sum((wi * xi for wi, xi in zip(w, x)), b).tanh() for w, b in zip(self.w1, self.b1)]
        return sum((wi * hi for wi, hi in zip(self.w2, h)), self.b2).tanh()

    def parameters(self):
        return [p for row in self.w1 for p in row] + self.b1 + self.w2 + [self.b2]


def test_mlp_grads_accept_correct():
    r = m01.check_mlp_grads.raw(_MLP(), V)
    assert r.passed, r.details


def test_training_criteria():
    assert m01.check_training.raw({"losses": [1.0] + [0.1] * 20, "accuracy": 0.95}).passed
    r = m01.check_training.raw({"losses": [1.0] * 20, "accuracy": 0.5})
    assert not r.passed and "no-learning" in r.error_tags
    r = m01.check_training.raw({"losses": [1.0] * 10 + [float("nan")], "accuracy": 0.5})
    assert "divergence" in r.error_tags


def test_transfer_gradient_and_target():
    # simulation jouet (pas la simulation du notebook) : x = 2·sin(θ)·cos(θ)
    sim = lambda th: 2 * _sin(th) * _cos(th)
    target = 0.8
    theta = 0.5 * math.asin(target)  # 2·sin·cos = sin(2θ) = 0.8
    r = m01.check_transfer.raw(sim, theta, target, V)
    assert r.passed, r.details


def _sin(v):
    import torch
    return TorchValue(torch.sin(v.t), (v,), "sin")


def _cos(v):
    import torch
    return TorchValue(torch.cos(v.t), (v,), "cos")


def test_num_grad_rejects_bad_estimator(monkeypatch):
    # estimateur faux (pas de division par h) : doit échouer, et le check ne doit pas planter
    seen = []
    monkeypatch.setattr("saccade_checks.core.emit", seen.append)
    m01.check_num_grad(lambda f, x, h, mode: f(x + h) - f(x))
    assert seen[0].passed is False
