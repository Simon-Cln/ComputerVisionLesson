---
id: sol-m01-num-grad
title: "Différences finies : avant et centrée"
order: 1
module: m01-backprop
check: check_num_grad
applies_to: [nb-01-micrograd#c1-2, check_num_grad, nb-01-micrograd#k1]
question: "Comment estimer numériquement la dérivée f'(x) ? Quelle différence entre avant et centrée ? Quel h choisir ?"
keywords: [num_grad, différence finie, avant, centrée, pas h, erreur d'arrondi, troncature, float64]
verified_by: "check_num_grad (kernel/tests/test_solutions.py)"
verified_on: 2026-10-10
---

## L'idée
La dérivée est la pente pour un tout petit déplacement. On fait le déplacement « pour de vrai », puis on divise.

- **Avant** : $\dfrac{f(x+h) - f(x)}{h}$. L'erreur de troncature est en $O(h)$.
- **Centrée** : $\dfrac{f(x+h) - f(x-h)}{2h}$. Les termes en $h^2$ du développement de Taylor s'annulent, donc l'erreur de troncature est en $O(h^2)$.

## Le code
```python
def num_grad(f, x, h, mode="central"):
    '''Estimation numérique de f'(x). mode ∈ {"forward", "central"}. Renvoie un float.'''
    if mode == "forward":
        return (f(x + h) - f(x)) / h
    if mode == "central":
        return (f(x + h) - f(x - h)) / (2 * h)
    raise ValueError(f"mode inconnu : {mode}")
```

## Pourquoi une courbe en U
Deux erreurs se disputent :
- la **troncature** diminue quand $h$ diminue ($h$ pour la formule avant, $h^2$ pour la centrée) ;
- l'**arrondi** augmente : $f(x+h)$ et $f(x)$ ne diffèrent que de quelques bits, et la soustraction perd la précision. Cette erreur vaut environ $\varepsilon / h$, avec $\varepsilon \approx 10^{-16}$ en float64.

L'optimum se trouve donc autour de $h \approx \sqrt{\varepsilon} \approx 10^{-8}$ pour la formule avant, et de $h \approx \varepsilon^{1/3} \approx 10^{-5}$ pour la centrée. Au-delà, rendre $h$ plus petit *dégrade* l'estimation.

## Pourquoi on ne s'en sert pas pour entraîner
Avec $10^6$ paramètres, il faut $10^6 + 1$ évaluations de la perte (ou $2 \times 10^6$ en centrée) **par pas**. La rétropropagation obtient tous les gradients pour environ le coût de 2 à 3 forwards. Les différences finies servent à **vérifier** un gradient (gradient check), pas à entraîner.

## Piège
Prendre $h = 10^{-12}$ « pour être plus précis » : l'erreur d'arrondi explose. Autre piège : oublier le facteur $2h$ au dénominateur de la formule centrée.
