---
id: sol-m01-transfer
title: "Transfert : différencier une simulation physique"
order: 7
module: m01-backprop
check: check_transfer
applies_to: [nb-01-micrograd#c9-1, check_transfer, nb-01-micrograd#k9]
question: "Comment rendre la simulation différentiable et optimiser l'angle theta pour atteindre la cible ?"
keywords: [simulate, physique différentiable, theta, angle, cible, TARGET, frottement, sqrt, cos, sin, optimisation]
verified_by: "check_transfer (kernel/tests/test_solutions.py)"
verified_on: 2026-10-10
---

## L'idée
La simulation, c'est juste une **longue expression** : 30 pas d'Euler, chacun fait de +, ×, racine carrée. Si chaque opération est une `Value`, le graphe de calcul de la simulation entière est construit tout seul, et `backward()` donne $\partial x_\text{final} / \partial\theta$. On peut alors faire une descente de gradient **sur l'angle**, comme on le ferait sur un poids.

Il manque à `Value` trois fonctions, qu'on écrit avec les primitives existantes :
- $\sqrt{u} = u^{0.5}$ ;
- $\cos$ et $\sin$ de $\theta$, qui demandent chacune une opération nouvelle avec sa dérivée locale.

## Le code
```python
import math

def _cos(v):
    out = Value(math.cos(v.data), (v,), "cos")
    def _backward():
        v.grad += -math.sin(v.data) * out.grad
    out._backward = _backward
    return out

def _sin(v):
    out = Value(math.sin(v.data), (v,), "sin")
    def _backward():
        v.grad += math.cos(v.data) * out.grad
    out._backward = _backward
    return out

def simulate(theta):
    x, y = Value(0.0), Value(0.0)
    vx, vy = V0 * _cos(theta), V0 * _sin(theta)
    for _ in range(STEPS):
        speed = (vx * vx + vy * vy) ** 0.5
        ax, ay = -K * speed * vx, -G - K * speed * vy
        x, y = x + vx * DT, y + vy * DT
        vx, vy = vx + ax * DT, vy + ay * DT
    return x

# optimisation : minimiser (x_final - TARGET)^2 par descente de gradient sur theta
theta = math.pi / 4
for _ in range(200):
    th = Value(theta)
    loss = (simulate(th) - TARGET) ** 2
    loss.backward()
    theta -= 0.002 * th.grad
    if loss.data < 1e-6:
        break
```

## Pourquoi c'est la même chose qu'entraîner un réseau
Les paramètres (ici $\theta$), un modèle (ici la physique), une perte, un gradient : la rétropropagation ne « sait » pas que c'est de la physique. C'est l'idée derrière la **physique différentiable**, utilisée en robotique pour optimiser des trajectoires ou des paramètres de simulation.

## Piège
- Partir de $\theta = \pi/4$ : la portée est-elle au-dessus ou en dessous de la cible ? Il y a souvent **deux** angles qui atteignent la même distance (tir tendu ou en cloche). La descente de gradient trouve celui du côté où elle part.
- Un pas trop grand fait osciller $\theta$ autour de la solution.
- Écrire `math.cos(theta.data)` casse le graphe : le gradient ne passe plus.
