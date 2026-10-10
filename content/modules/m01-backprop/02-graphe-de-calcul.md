---
id: s2
title: Graphe de calcul et règle de la chaîne
summary: "Découper un calcul en petites étapes, et faire circuler les sensibilités de la fin vers le début."
concepts: [computational-graph, chain-rule]
minutes: 40
---
## La question
Une expression comme $L = (a\cdot b + c)\cdot f$ se calcule en plusieurs étapes. Si tu connais la sensibilité de $L$ à chaque **étape intermédiaire**, peux-tu remonter jusqu'aux entrées sans jamais réévaluer $L$ ?

:::predict
Avec $a=2$, $b=-3$, $c=10$, $f=-2$ : calcule $L$, puis $\partial L/\partial a$. Écris ton raisonnement étape par étape, pas seulement le nombre.
:::

## Intuition
Découpe le calcul en nœuds : $e = a\cdot b$, $d = e + c$, $L = d\cdot f$. Chaque nœud ne connaît que **sa** petite opération. Pour savoir comment $L$ réagit à $a$, on enchaîne des sensibilités locales :

> « $L$ réagit à $d$ avec un facteur $f$ ; $d$ réagit à $e$ avec un facteur 1 ; $e$ réagit à $a$ avec un facteur $b$. »

Le gradient qui arrive à un nœud depuis la sortie (le **gradient amont**) est multiplié par la **dérivée locale** de ce nœud, puis transmis vers ses entrées. Manipule le graphe ci-dessous : avance la passe arrière pas à pas, change les valeurs, observe ce qui bouge.

::viz{name=compgraph preset=basic}

:::level{name=rigueur}
## Règle de la chaîne
Pour $L = g(u)$ et $u = h(x)$ scalaires : $\dfrac{dL}{dx} = \dfrac{dL}{du}\cdot\dfrac{du}{dx}$.

Sur un graphe, pour une arête $x \to u$ :

$$\underbrace{\frac{\partial L}{\partial x}}_{\text{vers l'entrée}} \;\mathrel{+}=\; \underbrace{\frac{\partial L}{\partial u}}_{\text{gradient amont}} \cdot \underbrace{\frac{\partial u}{\partial x}}_{\text{dérivée locale}}$$

Le $\mathrel{+}=$ n'est pas un détail : il anticipe la section 3.

Dérivées locales des deux opérations de base : pour $u = x + y$, $\partial u/\partial x = \partial u/\partial y = 1$ (l'addition **distribue** le gradient) ; pour $u = x\cdot y$, $\partial u/\partial x = y$ et $\partial u/\partial y = x$ (la multiplication **échange** les valeurs).
:::

:::level{name=implementation}
## Ce que chaque nœud doit mémoriser
- `data` : la valeur calculée au forward ;
- `grad` : $\partial L/\partial(\text{ce nœud})$, rempli au backward, initialisé à 0 ;
- `_prev` : ses entrées (les arêtes du graphe) ;
- `_op` : l'opération (pour l'affichage et le débogage) ;
- `_backward` : une fonction qui, connaissant `self.grad`, ajoute la contribution aux `grad` des entrées.

Ici tout est scalaire : `data` a la forme `()`. Au J2, `data` deviendra un tenseur `(B, D)` et la dérivée locale une **matrice jacobienne** — mais on ne la construit jamais : on calcule directement le produit vecteur-jacobienne.
:::

## Exemple et contre-exemple
- Exemple : dans `L = (a*b + c)*f`, $\partial L/\partial c = f = -2$ : le gradient traverse l'addition sans changer.
- Contre-exemple : « le gradient d'un nœud ne dépend que de ses voisins ». Faux : il dépend du **gradient amont**, donc de tout ce qui se trouve entre lui et la sortie.

:::pitfalls
- Confondre la dérivée **locale** ($\partial u/\partial x$) et le gradient **global** ($\partial L/\partial x$).
- Oublier qu'une constante (`a + 1`) est aussi un nœud : il faut l'envelopper dans `Value` pour que l'opération fonctionne.
- Lire le graphe dans le sens du forward pendant le backward.
:::

::check{id=check_forward}

**Liens** : [[numerical-derivative]] · [[backprop]] · [[mlp]]
