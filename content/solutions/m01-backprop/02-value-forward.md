---
id: sol-m01-value-forward
title: "La classe Value : le forward (+ et ×)"
order: 2
module: m01-backprop
check: check_forward
applies_to: [nb-01-micrograd#c2-1, check_forward, nb-01-micrograd#k2]
question: "Comment écrire une classe Value qui construit le graphe de calcul pendant le forward ?"
keywords: [Value, graphe de calcul, forward, __add__, __mul__, _prev, _op, enveloppe float, __radd__]
verified_by: "check_forward (kernel/tests/test_solutions.py)"
verified_on: 2026-10-10
---

## L'idée
Une `Value` est un scalaire qui **se souvient d'où il vient**. Chaque opération crée un nouveau nœud :
- `data` : la valeur ;
- `grad` : $\partial L / \partial \text{ce nœud}$, qui vaut 0 tant que le backward n'est pas passé ;
- `_prev` : les nœuds parents (les entrées de l'opération) ;
- `_op` : le nom de l'opération ;
- `_backward` : une fonction qui sera remplie à l'étape suivante.

## Le code
```python
class Value:
    def __init__(self, data, _children=(), _op=""):
        self.data = float(data)
        self.grad = 0.0
        self._prev = set(_children)
        self._op = _op
        self._backward = lambda: None

    def __repr__(self):
        return f"Value(data={self.data:.4g}, grad={self.grad:.4g})"

    def __add__(self, other):
        other = other if isinstance(other, Value) else Value(other)
        return Value(self.data + other.data, (self, other), "+")

    def __mul__(self, other):
        other = other if isinstance(other, Value) else Value(other)
        return Value(self.data * other.data, (self, other), "*")

    def __radd__(self, other):   # 1.5 + v
        return self + other

    def __rmul__(self, other):   # -0.7 * v
        return self * other
```

## Pourquoi `__radd__` et `__rmul__`
Avec `1.5 + v`, Python appelle d'abord `float.__add__(1.5, v)`. Ce dernier ne connaît pas `Value` et renvoie `NotImplemented`, alors Python essaie `v.__radd__(1.5)`. Sans ces méthodes, on obtient un `TypeError`.

## Piège
Ne pas envelopper le float (`Value(other)`) fait planter `Value(2.0) + 1.0` sur `other.data`. Autre piège : stocker `_prev` dans une liste partagée entre instances (argument par défaut mutable). Le tuple `()` et `set(...)` évitent ce problème.
