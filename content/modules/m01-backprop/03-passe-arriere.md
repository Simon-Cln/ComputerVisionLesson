---
id: s3
title: La passe arrière comme algorithme
summary: "L'algorithme complet : dans quel ordre propager, et pourquoi on additionne quand une valeur sert plusieurs fois."
concepts: [backprop]
minutes: 45
---
## La question
Tu sais propager un gradient le long d'une arête. Mais un vrai graphe a des **embranchements** : une même valeur peut servir à plusieurs endroits. Que se passe-t-il alors, et dans quel **ordre** faut-il traiter les nœuds ?

:::predict
Pour $b = a + a$ avec $a = 3$ : que vaut $\partial b/\partial a$ ? Que calculerait un `_backward` qui fait `self.grad = …` au lieu d'accumuler ? Et dans quel ordre faut-il appeler les `_backward` des nœuds ?
:::

## Intuition
Si $a$ influence $L$ par **deux chemins**, pousser $a$ d'un cheveu fait bouger $L$ par les deux chemins à la fois : les effets **s'additionnent**. C'est pour ça que chaque contribution doit être **accumulée** (`+=`) dans `a.grad`, jamais écrasée.

Et un nœud ne peut transmettre son gradient que lorsqu'il l'a **entièrement reçu** — donc après tous les nœuds qui l'utilisent. L'ordre qui le garantit : un **ordre topologique** du graphe, parcouru à l'envers.

::viz{name=compgraph preset=fanout}

:::level{name=rigueur}
## Règle de la chaîne multivariée
Si $L$ dépend de $x$ via $u_1, \dots, u_k$ :

$$\frac{\partial L}{\partial x} = \sum_{j=1}^{k} \frac{\partial L}{\partial u_j}\,\frac{\partial u_j}{\partial x}$$

Sur le graphe, c'est une **somme sur les chemins** de $x$ vers $L$, chaque chemin contribuant le produit des dérivées locales de ses arêtes. La rétropropagation calcule cette somme sans énumérer les chemins (leur nombre peut être exponentiel) : chaque arête est traitée **une seule fois**, grâce à l'ordre topologique et à l'accumulation.

**Algorithme** (à écrire toi-même dans le notebook, partie 4) :
1. construire un ordre topologique des nœuds dont dépend la sortie ;
2. graine : $\partial L/\partial L = 1$ ;
3. parcourir cet ordre à l'envers en appelant `_backward` de chaque nœud.

**Coût** : un passage par arête, soit un petit multiple (typiquement 2 à 3) du coût du forward — **indépendamment** du nombre de paramètres. Réponse à la question d'entrée du module.
:::

:::level{name=implementation}
## Mémoire
Le backward a besoin de valeurs du forward (dans `a*b`, la dérivée par rapport à `a` est `b`). Il faut donc **garder le graphe et ses valeurs en mémoire** jusqu'au backward. Pour un vrai réseau, ce sont les activations de toutes les couches : c'est souvent la mémoire, pas le calcul, qui limite la taille des batchs (voir section 6, *gradient checkpointing*).
:::

## Exemple et contre-exemple
- Exemple : $b = a\cdot a + a$ en $a=3$. Trois chemins : deux par la multiplication (contribution $a$ chacun) et un direct (contribution 1) : $\partial b/\partial a = 3 + 3 + 1 = 7 = 2a + 1$. ✔
- Contre-exemple : « parcourir les nœuds dans l'ordre inverse de leur **création** suffit ». Souvent vrai dans un script linéaire, mais pas garanti : un nœud créé tôt peut être réutilisé tard. L'ordre topologique est la vraie condition.

:::pitfalls
- `=` au lieu de `+=` : le check passe sur les arbres, échoue dès qu'il y a fan-out (étiquette `grad-accumulation`).
- Appeler `backward()` deux fois sans remettre les `grad` à zéro : les gradients doublent.
- Oublier la graine `grad = 1` : tout reste à 0, et « aucune erreur » ne prouve rien.
:::

::video{id=km-fanout}

::check{id=check_backward}

**Liens** : [[chain-rule]] · [[computational-graph]] · [[autodiff-modes]] · [[training-loop]]
