---
id: sol-m01-backward
title: "La passe arrière : tri topologique et graine"
order: 4
module: m01-backprop
check: check_backward
applies_to: [nb-01-micrograd#c4-1, check_backward, nb-01-micrograd#k4]
question: "Comment écrire Value.backward() ? Dans quel ordre appeler les _backward ? Pourquoi la graine vaut 1 ?"
keywords: [backward, tri topologique, ordre topologique inverse, graine, dL/dL, fan-out, accumulation, DFS]
verified_by: "check_backward : 70 expressions dont 50 avec fan-out (kernel/tests/test_solutions.py)"
verified_on: 2026-10-10
---

## L'idée
Un nœud ne peut propager son gradient vers ses parents que lorsque **son propre** gradient est complet, c'est-à-dire après que tous les nœuds qui l'utilisent ont propagé vers lui. On a donc besoin d'un **ordre topologique** (chaque nœud apparaît après ses entrées), que l'on parcourt **à l'envers**, de la sortie vers les entrées.

La **graine** : $\partial L/\partial L = 1$.

## Le code
```python
def backward(self):
    # 1. ordre topologique par parcours en profondeur : un nœud est ajouté après tous ses parents
    topo, seen = [], set()
    def build(v):
        if v not in seen:
            seen.add(v)
            for child in v._prev:
                build(child)
            topo.append(v)
    build(self)
    # 2. graine, puis propagation de la sortie vers les entrées
    self.grad = 1.0
    for v in reversed(topo):
        v._backward()

Value.backward = backward
```

## Pourquoi pas un simple parcours récursif depuis la sortie
Un parcours naïf (« j'appelle `_backward`, puis la même chose récursivement sur mes parents ») traite un nœud partagé **avant** d'avoir reçu toutes ses contributions. Avec du fan-out, le gradient propagé vers l'amont est alors incomplet. Le tri topologique garantit l'ordre.

## Coût
Chaque nœud est visité une fois et chaque arête traversée une fois. Le backward coûte donc **du même ordre que le forward**, quel que soit le nombre de paramètres : c'est tout l'intérêt par rapport aux différences finies.

## Piège
- Oublier `self.grad = 1.0` : tout reste à 0.
- Appeler `backward()` deux fois sans remettre les `.grad` à zéro : les gradients **s'additionnent** (c'est le `+=`). C'est pour cela qu'on fait `zero_grad()` à chaque pas d'entraînement.
- Récursion trop profonde sur de très longs graphes. Une pile explicite règle le problème si besoin.
