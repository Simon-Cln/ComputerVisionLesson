---
id: s5
title: Du neurone au MLP, et la boucle d'entraînement
summary: "Du calcul au réseau de neurones : ce qui est appris, et ce qui se passe à chaque pas d'entraînement."
concepts: [mlp, training-loop]
minutes: 40
---
## La question
Ton moteur calcule les gradients de n'importe quelle expression. Un réseau de neurones n'est qu'une **grosse expression** paramétrée. Qu'est-ce qui est appris, et que se passe-t-il exactement à chaque pas d'entraînement ?

:::predict
Pour un MLP 2 → 16 → 16 → 1 : combien de paramètres ? Lesquels sont **appris** et qu'est-ce qui ne l'est pas ? Et à quoi ressemble la courbe de perte si on oublie de remettre les gradients à zéro ?
:::

## Intuition
Un neurone calcule $\tanh(\mathbf{w}\cdot\mathbf{x} + b)$ ; une couche, c'est plusieurs neurones en parallèle ; un MLP, des couches en série. Les **paramètres** ($\mathbf{w}$, $b$) sont des feuilles du graphe, comme $a$ et $b$ dans les sections précédentes. Entraîner, c'est répéter :

1. **forward** : calculer la perte sur les données ;
2. **zero_grad** : remettre les `grad` des paramètres à 0 (ils s'accumulent !) ;
3. **backward** : remplir les `grad` ;
4. **update** : $\theta \leftarrow \theta - \eta\,\partial L/\partial \theta$.

:::level{name=rigueur}
## Ce qui est appris
- **Appris** (mis à jour par le gradient) : les poids et biais. Pour 2 → 16 → 16 → 1 : $(2\cdot16+16) + (16\cdot16+16) + (16\cdot1+1) = 48 + 272 + 17 = 337$.
- **Fixé** (hyperparamètres ou données) : l'architecture, la fonction de perte, $\eta$, le nombre de pas, l'initialisation, le jeu de données.

Pertes possibles pour une classification binaire $y\in\{-1,+1\}$ : MSE $(s-y)^2$, ou hinge $\max(0, 1 - y\,s)$. Le choix change le gradient : la hinge ne pousse plus les exemples bien classés avec marge — justifie ton choix dans le notebook.
:::

:::level{name=implementation}
## Formes
Avec des scalaires, un MLP 2 → 16 → 16 → 1 crée environ 337 feuilles et plusieurs milliers de nœuds **par exemple**. Au J2, la même couche s'écrira `Y = X @ W + b` avec `X:(B, 2)`, `W:(2, 16)`, `b:(16,)` et `Y:(B, 16)` — et tu devras annoncer la forme de `∂L/∂W` avant de la dériver.
:::

## Expériences à prédire (notebook, partie 6)
Avant d'exécuter les ablations, écris ce que tu attends pour : $\eta = 10^{-3}$, $\eta = 1$, pas de `zero_grad`, initialisation ×10. Ensuite, confronte : **où ton raisonnement a-t-il dévié ?**

:::pitfalls
- Oublier `zero_grad` : les gradients de tous les pas précédents s'ajoutent — le pas effectif grossit, puis oscille.
- Mettre à jour aussi les **entrées** `x` : elles sont des `Value` dans le graphe, mais pas des paramètres.
- Conclure qu'« apprendre a marché » sur la seule baisse de la perte d'entraînement : la précision sur des données jamais vues est une autre question (J4).
:::

::check{id=check_mlp_grads}

::check{id=check_training}

**Liens** : [[backprop]] · [[training-loop]] · [[optimizers]]
