---
id: sol-m01-mlp
title: "Neuron, Layer, MLP"
order: 5
module: m01-backprop
check: check_mlp_grads
applies_to: [nb-01-micrograd#c5-1, check_mlp_grads, nb-01-micrograd#k5]
question: "Comment construire Neuron, Layer et MLP avec parameters() ?"
keywords: [Neuron, Layer, MLP, parameters, poids, biais, tanh, couche, perceptron multicouche]
verified_by: "check_mlp_grads (kernel/tests/test_solutions.py)"
verified_on: 2026-10-10
---

## L'idée
- **Neurone** : $\tanh(\sum_i w_i x_i + b)$. Ses paramètres sont les $w_i$ et $b$.
- **Couche** : plusieurs neurones qui voient la même entrée.
- **MLP** : des couches enchaînées. La sortie de l'une est l'entrée de la suivante.

La dernière couche est **linéaire** (pas de tanh) pour que la sortie ne soit pas bornée à $[-1, 1]$. C'est utile avec une perte hinge.

## Le code
```python
import random

class Neuron:
    def __init__(self, nin, nonlin=True):
        self.w = [Value(random.uniform(-1, 1)) for _ in range(nin)]
        self.b = Value(0.0)
        self.nonlin = nonlin

    def __call__(self, x):
        act = sum((wi * xi for wi, xi in zip(self.w, x)), self.b)
        return act.tanh() if self.nonlin else act

    def parameters(self):
        return self.w + [self.b]


class Layer:
    def __init__(self, nin, nout, **kw):
        self.neurons = [Neuron(nin, **kw) for _ in range(nout)]

    def __call__(self, x):
        out = [n(x) for n in self.neurons]
        return out[0] if len(out) == 1 else out

    def parameters(self):
        return [p for n in self.neurons for p in n.parameters()]


class MLP:
    def __init__(self, nin, nouts):
        sizes = [nin] + list(nouts)
        self.layers = [Layer(sizes[i], sizes[i + 1], nonlin=(i != len(nouts) - 1)) for i in range(len(nouts))]

    def __call__(self, x):
        for layer in self.layers:
            x = layer(x)
        return x

    def parameters(self):
        return [p for layer in self.layers for p in layer.parameters()]
```

## Pourquoi `sum(..., self.b)`
`sum` part de 0 par défaut. En lui donnant le biais comme valeur de départ, on obtient directement $\sum w_i x_i + b$, sous forme de `Value`.

## Piège
- Mettre une non-linéarité sur la dernière couche puis utiliser une perte qui veut des sorties non bornées.
- Initialiser tous les poids à la même valeur : les neurones d'une couche restent identiques pour toujours (symétrie jamais brisée).
- Oublier le biais dans `parameters()` : il ne sera jamais mis à jour.
