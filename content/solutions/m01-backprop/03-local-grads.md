---
id: sol-m01-local-grads
title: "Dérivées locales : le _backward de chaque opération"
order: 3
module: m01-backprop
check: check_local_grads
applies_to: [nb-01-micrograd#c3-1, check_local_grads, nb-01-micrograd#k3]
question: "Que doit faire _backward pour +, *, **, exp, tanh, relu ? Pourquoi += ?"
keywords: [_backward, dérivée locale, règle de la chaîne, tanh, exp, relu, pow, accumulation, +=, __sub__, __truediv__, __neg__]
verified_by: "check_local_grads et check_backward (kernel/tests/test_solutions.py)"
verified_on: 2026-10-10
---

## L'idée
Chaque opération connaît **sa propre dérivée locale**. Si `out = f(a, b)` et que l'on connaît `out.grad` $= \partial L/\partial \text{out}$, la règle de la chaîne donne :

$$\frac{\partial L}{\partial a} \mathrel{+}= \frac{\partial \text{out}}{\partial a}\cdot \text{out.grad}$$

Le **`+=`** est essentiel : si `a` alimente plusieurs nœuds (fan-out), sa sensibilité est la **somme** des contributions de chaque chemin.

| op | dérivées locales |
|---|---|
| $a+b$ | $1,\ 1$ |
| $a\cdot b$ | $b,\ a$ |
| $a^n$ ($n$ constant) | $n\,a^{n-1}$ |
| $e^a$ | $e^a$ (= `out.data`) |
| $\tanh a$ | $1-\tanh^2 a$ (= `1 - out.data**2`) |
| $\mathrm{relu}(a)$ | $1$ si $a>0$, sinon $0$ |

Les opérations composées se réécrivent avec les primitives : $-a = a\cdot(-1)$, $a-b = a+(-b)$, $a/b = a\cdot b^{-1}$. Elles n'ont pas besoin de `_backward` propre.

## Le code
```python
import math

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
        out = Value(self.data + other.data, (self, other), "+")
        def _backward():
            self.grad += out.grad
            other.grad += out.grad
        out._backward = _backward
        return out

    def __mul__(self, other):
        other = other if isinstance(other, Value) else Value(other)
        out = Value(self.data * other.data, (self, other), "*")
        def _backward():
            self.grad += other.data * out.grad
            other.grad += self.data * out.grad
        out._backward = _backward
        return out

    def __pow__(self, n):
        assert isinstance(n, (int, float)), "exposant constant seulement"
        out = Value(self.data ** n, (self,), f"**{n}")
        def _backward():
            self.grad += n * self.data ** (n - 1) * out.grad
        out._backward = _backward
        return out

    def exp(self):
        out = Value(math.exp(self.data), (self,), "exp")
        def _backward():
            self.grad += out.data * out.grad
        out._backward = _backward
        return out

    def tanh(self):
        t = math.tanh(self.data)
        out = Value(t, (self,), "tanh")
        def _backward():
            self.grad += (1 - t * t) * out.grad
        out._backward = _backward
        return out

    def relu(self):
        out = Value(self.data if self.data > 0 else 0.0, (self,), "relu")
        def _backward():
            self.grad += (1.0 if self.data > 0 else 0.0) * out.grad
        out._backward = _backward
        return out

    # opérations composées : réécrites avec les primitives, donc dérivées automatiquement
    def __neg__(self):
        return self * -1

    def __sub__(self, other):
        return self + (-other)

    def __rsub__(self, other):   # 0.3 - v
        return (-self) + other

    def __truediv__(self, other):
        other = other if isinstance(other, Value) else Value(other)
        return self * other ** -1

    def __rtruediv__(self, other):
        return Value(other) * self ** -1

    def __radd__(self, other):
        return self + other

    def __rmul__(self, other):
        return self * other
```

## Pourquoi utiliser `out.data` dans exp et tanh
La valeur du forward contient déjà le résultat utile : $e^a$ ou $\tanh a$. On évite de la recalculer. C'est aussi ce que fait PyTorch : il **garde en mémoire** les tenseurs du forward dont le backward a besoin. C'est le coût mémoire de l'entraînement.

## Piège
- Écrire `self.grad = ...` au lieu de `+=` : le gradient est écrasé dès qu'une variable sert deux fois (`b = a + a` doit donner 2, pas 1).
- Prendre la dérivée de tanh en $1 - a^2$ au lieu de $1 - \tanh^2 a$.
- Dans `__mul__`, utiliser `other.grad` au lieu de `other.data`.
