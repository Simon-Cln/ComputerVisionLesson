---
id: s4
title: Fonctions élémentaires et ce qu'il faut garder du forward
summary: "Les quelques règles de dérivée dont un réseau a besoin, et ce qu'il faut garder en mémoire."
concepts: [chain-rule]
minutes: 30
---
## La question
Un réseau n'est fait que de quelques opérations élémentaires répétées. Pour chacune : quelle est la dérivée locale, et **quelle valeur du forward** faut-il conserver pour la calculer ?

:::predict
Écris, sans regarder ailleurs, la dérivée locale de : `a+b`, `a*b`, `a**k` (k constant), `exp(a)`, `tanh(a)` exprimée **avec la sortie**, `relu(a)`. Pour chacune, dis ce que le nœud doit garder.
:::

## Intuition
Une bonne dérivée locale réutilise ce que le forward a déjà calculé. Pour `exp`, la dérivée **est** la sortie. Pour `tanh`, la dérivée s'écrit avec la sortie : pas besoin de recalculer `tanh`. C'est le même raisonnement qui fait choisir, dans les vraies bibliothèques, de stocker tantôt l'entrée, tantôt la sortie d'une opération.

:::level{name=rigueur}
## Tableau à reconstruire
| Opération | Dérivée locale | Ce qu'on garde |
|---|---|---|
| $u = a + b$ | $1,\ 1$ | rien |
| $u = a\cdot b$ | $b,\ a$ | les deux entrées |
| $u = a^k$ | $k\,a^{k-1}$ | l'entrée, $k$ |
| $u = e^{a}$ | $e^{a} = u$ | la sortie |
| $u = \tanh a$ | $1 - u^2$ | la sortie |
| $u = \max(0, a)$ | $\mathbb{1}[a > 0]$ | le signe de l'entrée (ou de la sortie) |

Démonstration pour tanh : $\tanh a = \dfrac{e^{a}-e^{-a}}{e^{a}+e^{-a}}$, et $\dfrac{d}{da}\tanh a = 1 - \tanh^2 a$ (à refaire toi-même : question q4).

Les opérations **composées** n'ont pas besoin de leur propre dérivée : $a - b = a + (-1)\cdot b$, $a / b = a \cdot b^{-1}$. Le graphe s'en charge.
:::

:::level{name=implementation}
## Non-dérivabilité
`relu` n'est pas dérivable en 0. Les bibliothèques choisissent une **sous-dérivée** (souvent 0). En pratique, tomber exactement sur 0 en flottant est rare — mais c'est précisément là qu'un gradient check numérique se trompe (cf. contre-exemple $|x|$, section 1). Les checks de Saccade évitent ces points.
:::

:::pitfalls
- Dérivée de tanh calculée avec l'entrée ($1 - a^2$) au lieu de la sortie (étiquette `tanh-derivative`).
- `a**k` avec `k` un `Value` : la dérivée par rapport à `k` existe ($a^k \ln a$) mais n'est pas dans ce tableau — refuse ce cas explicitement plutôt que de renvoyer un gradient faux.
- Oublier `__radd__` / `__rmul__` : `2 * a` échoue alors que `a * 2` marche.
:::

::check{id=check_local_grads}

**Liens** : [[chain-rule]] · [[backprop]]
