"""Exercices de révision : variantes générées par graine et vérifiées côté serveur.

Les réponses numériques sont vérifiées par différence centrée sur la fonction de la variante :
la vérification ne dépend d'aucune implémentation de backward.
"""

from __future__ import annotations

import math
import random

H = 1e-6

# cartes « Rejoue » créées depuis une question posée à la chouette : J+1, J+3, J+7
CARD_DELAYS = (1, 3, 7)


def _fanout_variant(seed: int) -> dict:
    rng = random.Random(seed)
    a = rng.choice([-2, -1.5, -1, 0.5, 1, 1.5, 2, 3])
    k = rng.choice([-3, -2, 2, 3, 4])
    c = rng.choice([-2, 2, 5])
    templates = [
        (f"b = a·a + {k}·a", lambda a: a * a + k * a),
        (f"b = (a + {k})·a", lambda a: (a + k) * a),
        (f"b = a·{c} + a·a", lambda a: a * c + a * a),
        ("b = tanh(a)·a", lambda a: math.tanh(a) * a),
        (f"b = exp(a)·a + {k}", lambda a: math.exp(a) * a + k),
    ]
    text, f = rng.choice(templates)
    expected = (f(a + H) - f(a - H)) / (2 * H)
    return {
        "prompt": f"Avec a = {a}, et {text} : combien vaut ∂b/∂a ? Raisonne sur le graphe (combien de chemins de a vers b ?).",
        "answer_kind": "number",
        "expected": expected,
        "tolerance": 1e-3,
    }


GENERATORS = {"fanout_derivative": _fanout_variant}


def build(exercise: dict, seed: int) -> dict:
    """Vue d'un exercice de révision envoyée au navigateur (sans la réponse attendue)."""
    if exercise.get("generator"):
        v = GENERATORS[exercise["generator"]](seed)
        return {"id": exercise["id"], "kind": "numeric", "prompt": v["prompt"], "answer_kind": v["answer_kind"]}
    return {"id": exercise["id"], "kind": "open", "prompt": exercise["prompt"], "rubric": exercise.get("rubric", [])}


def evaluate(exercise: dict, seed: int, answer: str, rubric_checked: list[bool] | None) -> tuple[bool, dict, bool]:
    """Renvoie (réussi, preuve, auto_évalué)."""
    if exercise.get("generator"):
        v = GENERATORS[exercise["generator"]](seed)
        try:
            got = float(answer.replace(",", ".").strip())
        except ValueError:
            return False, {"error": "réponse non numérique", "answer": answer}, False
        ok = abs(got - v["expected"]) <= v["tolerance"] * max(1.0, abs(v["expected"]))
        return ok, {"expected": round(v["expected"], 6), "got": got, "prompt": v["prompt"]}, False
    checked = rubric_checked or []
    rubric = exercise.get("rubric", [])
    ok = len(checked) == len(rubric) and all(checked) and len(answer.strip()) >= 20
    return ok, {"rubric": rubric, "checked": checked}, True
