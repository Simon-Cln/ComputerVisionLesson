---
id: s1
title: Pourquoi pas les différences finies ?
summary: "Pourquoi on ne calcule pas les gradients en testant chaque réglage : c'est exact, mais beaucoup trop lent."
concepts: [numerical-derivative]
minutes: 35
---
## La question
Tu entraînes un réseau à $10^6$ paramètres. Pour faire un pas de descente de gradient, il te faut $\partial L / \partial \theta_i$ pour **chaque** $i$. La définition de la dérivée te donne une méthode immédiate : perturber, réévaluer, diviser.

:::predict
1. Combien d'évaluations de $L$ faut-il pour estimer tous les gradients par différences finies ?
2. En `float64`, quel ordre de grandeur de $h$ donne la meilleure estimation par différence **avant** ? Et **centrée** ? Justifie.
:::

## Intuition
La dérivée mesure une **sensibilité** : si je pousse $\theta_i$ d'un cheveu, de combien bouge $L$ ? Les différences finies posent exactement cette question, un paramètre à la fois. C'est honnête, simple… et ruineux : $N$ paramètres ⇒ $N+1$ évaluations (avant) ou $2N$ (centrée). Pour $10^6$ paramètres, un pas d'entraînement coûterait un million de forwards.

Mais les différences finies restent l'**arbitre** : elles ne supposent rien sur ton code. Tout ce module s'appuie sur elles pour vérifier ton moteur.

:::level{name=rigueur}
## Définitions et erreurs
Différence avant et différence centrée :

$$D_h^{+}f(x) = \frac{f(x+h)-f(x)}{h}, \qquad D_h^{c}f(x) = \frac{f(x+h)-f(x-h)}{2h}$$

Par Taylor, $f(x\pm h) = f(x) \pm h f'(x) + \tfrac{h^2}{2} f''(x) \pm \tfrac{h^3}{6} f'''(x) + O(h^4)$, d'où :

- **troncature** : $D_h^{+}f - f' = \tfrac{h}{2} f''(x) + O(h^2)$ — erreur en $O(h)$ ; $D_h^{c}f - f' = \tfrac{h^2}{6} f'''(x) + O(h^4)$ — erreur en $O(h^2)$ ;
- **arrondi** : chaque évaluation porte une erreur relative $\sim \varepsilon_{\text{mach}} \approx 2{,}2\cdot10^{-16}$ ; divisée par $h$, elle devient $\sim \varepsilon\,|f|/h$.

L'erreur totale $\approx a\,h^p + b\,\varepsilon/h$ est minimale quand les deux termes s'équilibrent : $h^\star \sim \varepsilon^{1/2}$ (avant, $p=1$) et $h^\star \sim \varepsilon^{1/3}$ (centrée, $p=2$). D'où la **courbe en U** en échelle log-log.
:::

:::level{name=implementation}
## Formes et coût
Pour $\theta \in \mathbb{R}^N$ et $L : \mathbb{R}^N \to \mathbb{R}$, le gradient $\nabla_\theta L$ a la forme `(N,)`. Différences finies : une boucle de $N$ perturbations, chacune un forward complet. La rétropropagation (section 3) obtient le même vecteur `(N,)` pour le prix d'environ **un forward et un backward**.
:::

::viz{name=fd-error}

## Exemple et contre-exemple
- Exemple : $f(x)=x^3-2x$ en $x=1{,}3$ — la différence centrée avec $h=10^{-5}$ donne environ 10 chiffres justes.
- Contre-exemple : $f(x) = |x|$ en $x=0$. La différence centrée donne $0$ quel que soit $h$ — une valeur « propre » pour une dérivée **qui n'existe pas**. Un gradient check peut donc passer là où il n'a pas de sens : retiens-le pour la question q12.

:::pitfalls
- Choisir $h$ « le plus petit possible » : l'arrondi explose (branche gauche du U).
- Comparer en erreur **absolue** des gradients de tailles très différentes : utilise une erreur relative.
- Faire un gradient check en `float32` avec les seuils de `float64` : $\varepsilon_{32} \approx 1{,}2\cdot10^{-7}$ change tout.
:::

::video{id=km-numderiv}

::check{id=check_num_grad}

**Liens** : [[computational-graph]] · [[backprop]] · [[autodiff-modes]]
