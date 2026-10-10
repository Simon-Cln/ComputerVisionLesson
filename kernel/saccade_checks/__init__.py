"""Checks de comportement pour les notebooks Saccade.

Règle : un check vérifie ce que fait le code de Simon (gradient numérique,
invariants, formes) et ne contient jamais l'implémentation attendue.
Chaque check publie un résultat structuré que la plateforme enregistre
comme tentative : c'est la seule source de « preuve » d'exécution.
"""

from .core import CheckResult, emit
from .m01 import (
    check_backward,
    check_forward,
    check_local_grads,
    check_mlp_grads,
    check_num_grad,
    check_training,
    check_transfer,
)
from .data import make_moons
from .draw import draw_graph

__all__ = [
    "CheckResult",
    "emit",
    "check_num_grad",
    "check_forward",
    "check_local_grads",
    "check_backward",
    "check_mlp_grads",
    "check_training",
    "check_transfer",
    "make_moons",
    "draw_graph",
]
