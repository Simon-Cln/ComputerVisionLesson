---
id: sol-m01-training
title: "La boucle d'entraînement"
order: 6
module: m01-backprop
check: check_training
applies_to: [nb-01-micrograd#c6-1, check_training, nb-01-micrograd#k6]
question: "Comment écrire la boucle d'entraînement : perte, zero_grad, backward, mise à jour ? Hinge ou MSE ?"
keywords: [train, boucle d'entraînement, perte hinge, MSE, zero_grad, descente de gradient, learning rate, précision, make_moons]
verified_by: "check_training sur make_moons(100, noise=0.1, seed=0) avec MLP(2, [16, 16, 1]) (kernel/tests/test_solutions.py)"
verified_on: 2026-10-10
---

## L'idée
Un pas d'entraînement se fait en 4 temps, toujours dans le même ordre :
1. **forward** : prédictions, puis une perte (un seul nombre) ;
2. **zero_grad** : remise à 0 des `.grad` (sinon ils s'additionnent d'un pas à l'autre) ;
3. **backward** : `loss.backward()` ;
4. **mise à jour** : `p.data -= lr * p.grad` pour chaque paramètre.

**La perte : hinge.** Les étiquettes sont $y \in \{-1, +1\}$. La perte hinge $\max(0,\ 1 - y\cdot s)$ ne pénalise que les points mal classés **ou** classés avec une marge trop faible. Elle est adaptée à une sortie linéaire et à des étiquettes $\pm 1$. La MSE marche aussi, mais elle pénalise inutilement les points déjà bien classés avec un score $s \gg 1$.

On fait la **somme** des pertes, pas la moyenne. Avec `lr=0.05`, cela revient à un pas effectif de $0{,}05 \times 100$ sur la moyenne, assez grand pour converger en 100 pas sur ce petit problème.

## Le code
```python
def train(model, X, y, steps=100, lr=0.05, zero_grad=True):
    '''Renvoie {"losses": [float], "accuracy": float}. Perte au choix (hinge ou MSE), justifie-la.'''
    losses = []
    for _ in range(steps):
        scores = [model(x) for x in X]
        loss = sum(((1 + -yi * si).relu() for yi, si in zip(y, scores)), Value(0.0))
        if zero_grad:
            for p in model.parameters():
                p.grad = 0.0
        loss.backward()
        for p in model.parameters():
            p.data -= lr * p.grad
        losses.append(loss.data)
    scores = [model(x).data for x in X]
    accuracy = sum((s > 0) == (yi > 0) for s, yi in zip(scores, y)) / len(y)
    return {"losses": losses, "accuracy": accuracy}
```

## Ce que montrent les ablations
- `lr` trop petit : la perte descend à peine.
- `lr` trop grand : elle oscille ou diverge.
- **Sans zero_grad** : les gradients s'accumulent d'un pas à l'autre. Le pas effectif grossit sans cesse et l'entraînement devient instable.
- **Init ×10** : les tanh saturent (sortie ≈ ±1, dérivée ≈ 0), le gradient s'éteint et l'apprentissage stagne.

## Piège
- Mettre à jour les paramètres **avant** `backward()`.
- Calculer la précision sur les scores du dernier forward *avant* la dernière mise à jour. Ici on refait un forward à la fin, pour être propre.
