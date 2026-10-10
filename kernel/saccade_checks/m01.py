"""Checks du module 1 — gradient et rétropropagation.

Contrat d'API attendu de la classe `Value` de Simon (annoncé dans le notebook) :
  Value(x) ; .data ; .grad (0.0 à la création) ; ._backward() ; .backward()
  opérateurs + - * / ** (exposant constant), négation, opérandes float des deux côtés ;
  méthodes .exp(), .tanh(), .relu()
Les références de gradient sont toujours NUMÉRIQUES (différences centrées sur des floats),
calculées en réévaluant la même expression avec `math` : aucune implémentation de backward ici.
"""

from __future__ import annotations

import math
import random
from typing import Callable

from .core import CheckResult, guarded, rel_err

H = 1e-6


def _grad_close(analytic: float, numeric: float, tol: float = 1e-6) -> bool:
    return abs(analytic - numeric) / max(1.0, abs(analytic), abs(numeric)) < tol


# ---------------------------------------------------------------- partie 1

@guarded("check_num_grad")
def check_num_grad(num_grad: Callable) -> CheckResult:
    """num_grad(f, x, h, mode) avec mode ∈ {"forward", "central"}."""
    cases = [
        ("x³−2x en 1.3", lambda x: x**3 - 2 * x, lambda x: 3 * x**2 - 2, 1.3),
        ("exp en 0.5", math.exp, math.exp, 0.5),
        ("sin en 2.0", math.sin, math.cos, 2.0),
    ]
    details, ok = [], True
    best_h = {}
    for name, f, df, x in cases:
        errs = {}
        for h in [10.0**-k for k in range(1, 13)]:
            errs[h] = (
                abs(num_grad(f, x, h, "forward") - df(x)),
                abs(num_grad(f, x, h, "central") - df(x)),
            )
        h_fwd = min(errs, key=lambda h: errs[h][0])
        h_cen = min(errs, key=lambda h: errs[h][1])
        best_h[name] = (h_fwd, h_cen)
        e_cen = errs[h_cen][1]
        # comportements attendus : centré bien meilleur au mieux, erreur en U (h trop petit = pire)
        u_shape = errs[1e-12][1] > e_cen * 10 and errs[1e-1][1] > e_cen * 10
        good = e_cen < 1e-9 and errs[h_fwd][0] > e_cen and u_shape
        ok &= good
        details.append(
            f"{name} : meilleur h avant={h_fwd:.0e} (err {errs[h_fwd][0]:.1e}), "
            f"centré={h_cen:.0e} (err {e_cen:.1e}), courbe en U={'oui' if u_shape else 'non'}"
        )
    tags = [] if ok else ["finite-difference"]
    return CheckResult("check_num_grad", ok,
                       "Différences finies cohérentes." if ok else "Le comportement des différences finies n'est pas celui attendu.",
                       details, {"best_h": {k: list(v) for k, v in best_h.items()}}, tags)


# ---------------------------------------------------------------- générateur d'expressions

UNARY = ["tanh", "exp", "relu", "pow2", "pow3", "neg", "addc", "raddc", "mulc", "rmulc", "subc", "rsubc"]
BINARY = ["add", "mul", "sub", "div"]
LOCAL_UNARY = ["tanh", "exp", "relu", "pow2", "pow3", "addc", "raddc", "mulc", "rmulc"]
LOCAL_BINARY = ["add", "mul"]


def _apply(op: str, a, b=None, *, lib: str):
    if op == "add":
        return a + b
    if op == "mul":
        return a * b
    if op == "sub":
        return a - b
    if op == "div":
        return a / b
    if op == "neg":
        return -a
    if op == "pow2":
        return a**2
    if op == "pow3":
        return a**3
    if op == "addc":
        return a + 1.5
    if op == "raddc":
        return 1.5 + a
    if op == "mulc":
        return a * -0.7
    if op == "rmulc":
        return -0.7 * a
    if op == "subc":
        return a - 0.3
    if op == "rsubc":
        return 0.3 - a
    if lib == "float":
        if op == "tanh":
            return math.tanh(a)
        if op == "exp":
            return math.exp(a)
        if op == "relu":
            return max(0.0, a)
    else:
        return getattr(a, op)()
    raise ValueError(op)


def _random_program(rng: random.Random, n_inputs: int, n_ops: int, fanout: bool, ops_un, ops_bin):
    """Programme = liste d'instructions sur des indices de nœuds (DAG)."""
    prog, n_nodes, uses = [], n_inputs, [0] * n_inputs
    for _ in range(n_ops):
        if rng.random() < 0.55 and ops_bin:
            op = rng.choice(ops_bin)
            pool = list(range(n_nodes)) if fanout else [i for i in range(n_nodes) if uses[i] == 0] or list(range(n_nodes))
            i, j = rng.choice(pool), rng.choice(pool)
            if not fanout and i == j and len(pool) > 1:
                j = rng.choice([p for p in pool if p != i])
            prog.append((op, i, j))
            uses[i] += 1
            uses[j] += 1
        else:
            op = rng.choice(ops_un)
            pool = list(range(n_nodes)) if fanout else [i for i in range(n_nodes) if uses[i] == 0] or list(range(n_nodes))
            i = rng.choice(pool)
            prog.append((op, i, None))
            uses[i] += 1
        uses.append(0)
        n_nodes += 1
    return prog


def _run(prog, inputs, lib):
    nodes = list(inputs)
    for op, i, j in prog:
        nodes.append(_apply(op, nodes[i], None if j is None else nodes[j], lib=lib))
    out = nodes[-1]
    # combiner tous les nœuds non utilisés pour qu'ils contribuent à la sortie
    used = {i for _, i, j in prog} | {j for _, _, j in prog if j is not None}
    for k in range(len(nodes) - 1):
        if k not in used:
            out = out + nodes[k] * 0.5
    return out


def _safe(prog, xs) -> bool:
    """Évite les régions où la dérivée numérique n'a pas de sens (pli de relu, division ~0, overflow)."""
    try:
        nodes = list(xs)
        for op, i, j in prog:
            a = nodes[i]
            b = None if j is None else nodes[j]
            if op == "relu" and abs(a) < 1e-3:
                return False
            if op == "div" and abs(b) < 0.2:
                return False
            if op == "exp" and a > 6:
                return False
            v = _apply(op, a, b, lib="float")
            if not math.isfinite(v) or abs(v) > 1e4:
                return False
            nodes.append(v)
        return True
    except (OverflowError, ZeroDivisionError, ValueError):
        return False


def _numeric_grads(prog, xs):
    grads = []
    for k in range(len(xs)):
        plus, minus = list(xs), list(xs)
        plus[k] += H
        minus[k] -= H
        grads.append((_run(prog, plus, "float") - _run(prog, minus, "float")) / (2 * H))
    return grads


def _gen_cases(seed, count, fanout, ops_un=UNARY, ops_bin=BINARY, n_ops=(3, 9)):
    rng = random.Random(seed)
    cases = []
    while len(cases) < count:
        n_in = rng.randint(2, 4)
        prog = _random_program(rng, n_in, rng.randint(*n_ops), fanout, ops_un, ops_bin)
        if fanout and not _has_fanout(prog, n_in):
            continue
        xs = [rng.uniform(-2, 2) for _ in range(n_in)]
        if _safe(prog, xs):
            cases.append((prog, xs))
    return cases


def _has_fanout(prog, n_in) -> bool:
    counts = {}
    for _, i, j in prog:
        counts[i] = counts.get(i, 0) + 1
        if j is not None:
            counts[j] = counts.get(j, 0) + 1
    return any(c >= 2 for c in counts.values())


def _describe(prog, n_in) -> str:
    names = [f"x{k}" for k in range(n_in)]
    for op, i, j in prog:
        names.append(f"{op}({names[i]}{', ' + names[j] if j is not None else ''})")
    return names[-1] if len(names[-1]) < 120 else names[-1][:117] + "…"


# ---------------------------------------------------------------- partie 2

@guarded("check_forward")
def check_forward(Value) -> CheckResult:
    """Forward seulement : + et * entre Value, puis avec un float des deux côtés."""
    cases = _gen_cases(2, 20, fanout=True, ops_un=["addc", "mulc"], ops_bin=["add", "mul"], n_ops=(2, 6))
    bad = []
    for prog, xs in cases:
        got = _run(prog, [Value(x) for x in xs], "value").data
        want = _run(prog, xs, "float")
        if rel_err(got, want) > 1e-12:
            bad.append(f"{_describe(prog, len(xs))} : obtenu {got:.6g}, attendu {want:.6g}")
    tags = []
    scalar_ok = True
    try:
        v = Value(2.0) + 1.0
        w = Value(2.0) * 3.0
        scalar_ok = abs(v.data - 3.0) < 1e-12 and abs(w.data - 6.0) < 1e-12
    except Exception:  # noqa: BLE001
        scalar_ok = False
    if not scalar_ok:
        tags.append("scalar-wrap")
        bad.append("`Value(2.0) + 1.0` ou `Value(2.0) * 3.0` échoue : l'opérande float n'est pas enveloppé.")
    if bad:
        tags.append("forward")
    ok = not bad
    return CheckResult("check_forward", ok,
                       f"{len(cases) - len(bad)}/{len(cases)} expressions correctes." if ok else "Des valeurs du forward sont fausses.",
                       bad[:8], {"n": len(cases)}, tags)


# ---------------------------------------------------------------- partie 3

@guarded("check_local_grads")
def check_local_grads(Value) -> CheckResult:
    """Chaque opération PRIMITIVE isolée : out.grad = 1 puis out._backward(), comparé au numérique.

    Les opérations composées (neg, sub, div…) s'écrivent souvent via d'autres opérations :
    un seul _backward() ne suffit pas à les tester, elles sont couvertes par check_backward.
    """
    rng = random.Random(3)
    bad, n = [], 0
    for op in LOCAL_UNARY:
        for _ in range(4):
            x = rng.uniform(-1.8, 1.8)
            if op == "relu" and abs(x) < 1e-2:
                continue
            vx = Value(x)
            out = _apply(op, vx, lib="value")
            out.grad = 1.0
            out._backward()
            num = (_apply(op, x + H, lib="float") - _apply(op, x - H, lib="float")) / (2 * H)
            n += 1
            if not _grad_close(vx.grad, num, 1e-5):
                bad.append(f"{op}(x={x:.3f}) : ∂/∂x obtenu {vx.grad:.6g}, numérique {num:.6g}")
    for op in LOCAL_BINARY:
        for _ in range(4):
            a, b = rng.uniform(-1.8, 1.8), rng.choice([-1, 1]) * rng.uniform(0.5, 1.8)
            va, vb = Value(a), Value(b)
            out = _apply(op, va, vb, lib="value")
            out.grad = 1.0
            out._backward()
            na = (_apply(op, a + H, b, lib="float") - _apply(op, a - H, b, lib="float")) / (2 * H)
            nb = (_apply(op, a, b + H, lib="float") - _apply(op, a, b - H, lib="float")) / (2 * H)
            n += 1
            if not (_grad_close(va.grad, na, 1e-5) and _grad_close(vb.grad, nb, 1e-5)):
                bad.append(f"{op}(a={a:.3f}, b={b:.3f}) : obtenu ({va.grad:.5g}, {vb.grad:.5g}), numérique ({na:.5g}, {nb:.5g})")
    ok = not bad
    tags = []
    if any(s.startswith("tanh") for s in bad):
        tags.append("tanh-derivative")
    if bad:
        tags.append("local-derivative")
    return CheckResult("check_local_grads", ok,
                       f"{n} dérivées locales correctes." if ok else f"{len(bad)} dérivée(s) locale(s) fausse(s) sur {n}.",
                       bad[:10], {"n": n}, tags)


# ---------------------------------------------------------------- partie 4

def _check_programs(Value, cases):
    bad = []
    for prog, xs in cases:
        vs = [Value(x) for x in xs]
        out = _run(prog, vs, "value")
        out.backward()
        num = _numeric_grads(prog, xs)
        for k, (v, g) in enumerate(zip(vs, num)):
            if not _grad_close(v.grad, g):
                bad.append(f"{_describe(prog, len(xs))} — ∂/∂x{k} : obtenu {v.grad:.6g}, numérique {g:.6g}")
                break
    return bad


@guarded("check_backward")
def check_backward(Value) -> CheckResult:
    """50 expressions aléatoires AVEC fan-out (+ 20 arbres sans fan-out pour diagnostiquer)."""
    trees = _gen_cases(40, 20, fanout=False)
    fan = _gen_cases(41, 50, fanout=True)
    bad_tree = _check_programs(Value, trees)
    bad_fan = _check_programs(Value, fan)
    tags = []
    if bad_fan and not bad_tree:
        tags.append("grad-accumulation")
    elif bad_tree:
        tags.append("backward-order-or-local")
    ok = not bad_fan and not bad_tree
    details = []
    if bad_tree:
        details.append(f"Arbres sans fan-out : {len(bad_tree)}/20 en échec.")
    if bad_fan:
        details.append(f"Expressions avec fan-out : {len(bad_fan)}/50 en échec.")
    details += (bad_tree + bad_fan)[:6]
    return CheckResult("check_backward", ok,
                       "70/70 gradients conformes au gradient numérique centré (tol. 1e-6)." if ok else "Le backward diverge du gradient numérique.",
                       details, {"tree_fail": len(bad_tree), "fanout_fail": len(bad_fan)}, tags)


# ---------------------------------------------------------------- partie 5

@guarded("check_mlp_grads")
def check_mlp_grads(model, Value) -> CheckResult:
    """model(x: list[float]) -> Value (ou [Value]) ; model.parameters() -> list[Value]."""
    rng = random.Random(5)
    X = [[rng.uniform(-1, 1) for _ in range(3)] for _ in range(4)]
    Y = [1.0, -1.0, -1.0, 1.0]

    def loss_value():
        total = Value(0.0)
        for x, y in zip(X, Y):
            out = model(x)
            out = out[0] if isinstance(out, (list, tuple)) else out
            total = total + (out - y) ** 2
        return total

    params = model.parameters()
    if not params:
        return CheckResult("check_mlp_grads", False, "model.parameters() est vide.", error_tags=["parameters"])
    for p in params:
        p.grad = 0.0
    L = loss_value()
    L.backward()
    analytic = [p.grad for p in params]
    idx = rng.sample(range(len(params)), min(25, len(params)))
    bad = []
    for k in idx:
        p = params[k]
        orig = p.data
        p.data = orig + H
        lp = loss_value().data
        p.data = orig - H
        lm = loss_value().data
        p.data = orig
        num = (lp - lm) / (2 * H)
        if not _grad_close(analytic[k], num, 1e-5):
            bad.append(f"paramètre #{k} : obtenu {analytic[k]:.6g}, numérique {num:.6g}")
    ok = not bad
    return CheckResult("check_mlp_grads", ok,
                       f"{len(idx)} gradients de paramètres conformes ({len(params)} paramètres au total)." if ok else "Gradients de paramètres incorrects.",
                       bad[:8], {"n_params": len(params)}, [] if ok else ["mlp-grad"])


# ---------------------------------------------------------------- partie 6

@guarded("check_training")
def check_training(history: dict) -> CheckResult:
    """history = {"losses": [float, ...], "accuracy": float} produit par TA boucle."""
    losses = [float(l) for l in history.get("losses", [])]
    acc = float(history.get("accuracy", float("nan")))
    details = []
    if len(losses) < 10:
        return CheckResult("check_training", False, "Moins de 10 pertes enregistrées.", error_tags=["training-loop"])
    finite = all(math.isfinite(l) for l in losses)
    drop = losses[-1] < 0.25 * losses[0]
    good_acc = acc >= 0.9
    details.append(f"perte : {losses[0]:.4g} → {losses[-1]:.4g} ({len(losses)} pas)")
    details.append(f"précision : {acc:.3f}")
    tags = []
    if not finite:
        tags.append("divergence")
    if finite and not drop:
        tags.append("no-learning")
    ok = finite and drop and good_acc
    return CheckResult("check_training", ok,
                       "Apprentissage effectif." if ok else "L'entraînement n'atteint pas les critères (perte ÷4 et précision ≥ 0,9).",
                       details, {"first_loss": losses[0], "last_loss": losses[-1], "accuracy": acc}, tags)


# ---------------------------------------------------------------- partie 9

@guarded("check_transfer")
def check_transfer(simulate, theta: float, target: float, Value) -> CheckResult:
    """simulate(theta: Value) -> Value (position finale). theta = ton angle optimisé."""
    x = simulate(Value(theta))
    hit = abs(x.data - target)
    th = Value(theta)
    xf = simulate(th)
    xf.backward()
    num = (simulate(Value(theta + H)).data - simulate(Value(theta - H)).data) / (2 * H)
    grad_ok = _grad_close(th.grad, num, 1e-5)
    ok = hit < 0.05 and grad_ok
    details = [
        f"|x_final − cible| = {hit:.4f} (seuil 0,05)",
        f"∂x_final/∂θ : obtenu {th.grad:.6g}, numérique {num:.6g}",
    ]
    tags = [] if ok else (["transfer-grad"] if not grad_ok else ["transfer-optim"])
    return CheckResult("check_transfer", ok,
                       "Simulation différentiable et cible atteinte." if ok else "Transfert incomplet.",
                       details, {"miss": hit}, tags)
