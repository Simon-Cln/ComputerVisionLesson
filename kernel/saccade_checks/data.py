"""Données jouets reproductibles (infrastructure fournie, pas un exercice)."""

from __future__ import annotations

import numpy as np


def make_moons(n: int = 100, noise: float = 0.1, seed: int = 0):
    """Deux demi-lunes entrelacées. Renvoie (X: list[list[float]] de forme (n, 2), y: list[float] dans {-1, +1})."""
    rng = np.random.default_rng(seed)
    n_a = n // 2
    n_b = n - n_a
    t_a = np.linspace(0, np.pi, n_a)
    t_b = np.linspace(0, np.pi, n_b)
    a = np.stack([np.cos(t_a), np.sin(t_a)], axis=1)
    b = np.stack([1 - np.cos(t_b), 1 - np.sin(t_b) - 0.5], axis=1)
    X = np.concatenate([a, b]) + rng.normal(scale=noise, size=(n, 2))
    y = np.concatenate([-np.ones(n_a), np.ones(n_b)])
    perm = rng.permutation(n)
    return X[perm].tolist(), y[perm].tolist()
