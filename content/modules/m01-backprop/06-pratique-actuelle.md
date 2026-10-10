---
id: s6
title: "Pratique actuelle : l'autodiff en 2026"
summary: "Comment PyTorch et JAX font la même chose à grande échelle, et pourquoi la mémoire devient le vrai problème."
concepts: [autodiff-modes]
minutes: 30
---
## La question
Ton moteur fait de la différentiation automatique en **mode inverse** sur un graphe construit pendant le forward. Est-ce ce que font PyTorch et JAX ? Et existe-t-il des cas où l'autre mode, le **mode direct**, est le bon choix ?

:::predict
Pour une fonction $f : \mathbb{R}^n \to \mathbb{R}^m$, combien de passes faut-il au mode inverse pour obtenir la jacobienne complète ? Et au mode direct ? Dans quel cas chacun gagne-t-il ?
:::

## Intuition
- **Mode inverse** (ce que tu as écrit) : une passe arrière donne le gradient d'**une** sortie par rapport à **toutes** les entrées. Parfait pour une perte scalaire et des millions de paramètres.
- **Mode direct** : on propage, *pendant* le forward, la dérivée par rapport à **une** entrée vers **toutes** les sorties (nombres duaux). Parfait quand il y a peu d'entrées et beaucoup de sorties.

:::level{name=rigueur}
## Coûts
Jacobienne $J \in \mathbb{R}^{m\times n}$ : le mode inverse calcule un produit vecteur-jacobienne $v^\top J$ (une ligne) par passe, donc $m$ passes ; le mode direct calcule un produit jacobienne-vecteur $J u$ (une colonne) par passe, donc $n$ passes. Pour une perte, $m = 1$ : une seule passe inverse.
:::

## Pratique actuelle (datée et sourcée)
:::practice
- **Affirmation** : l'entraînement de réseaux utilise l'AD en mode inverse ; le mode direct (JVP) sert quand $m \gg n$ ou pour des produits jacobienne-vecteur. **Périmètre** : toute optimisation d'une perte scalaire. **Date** : propriété mathématique, stable. **Source** : Baydin et al., *Automatic Differentiation in Machine Learning: a Survey*, JMLR 2018 ([arXiv 1502.05767](https://arxiv.org/abs/1502.05767)). **Ce qui la changerait** : rien pour les coûts ; seuls les usages évoluent.
- **Affirmation** : PyTorch enregistre un graphe **dynamique** pendant le forward puis le parcourt en arrière ; JAX **transforme des fonctions** (`grad` est construit sur `vjp`, `jvp` donne le mode direct). **Date** : 10/2026, d'après les documentations officielles. **Sources** : [PyTorch — Autograd mechanics](https://docs.pytorch.org/docs/stable/notes/autograd.html), [JAX — Autodiff Cookbook](https://docs.jax.dev/en/latest/notebooks/autodiff_cookbook.html). **Ce qui la changerait** : une évolution majeure des API (à revérifier à chaque mise à jour du chapitre).
- **Affirmation** : pour les grands modèles, la **mémoire** des activations limite souvent davantage que le calcul ; le *gradient checkpointing* les recalcule au backward au lieu de les stocker (mémoire sous-linéaire en la profondeur pour un surcoût de calcul d'environ un forward). **Source** : Chen et al., *Training Deep Nets with Sublinear Memory Cost*, 2016 ([arXiv 1604.06174](https://arxiv.org/abs/1604.06174)). **Ce qui la changerait** : un matériel où la mémoire cesse d'être le goulot.
:::

**Statut de ces affirmations** : sources primaires et documentations vérifiées le 09/10/2026 (liens consultés). Aucune n'a été reproduite par toi — l'extension facultative du notebook (mode direct en 20 lignes, coût mesuré selon $n$) te permettrait de passer la première en « ma reproduction ».

:::pitfalls
- Croire que PyTorch calcule la jacobienne complète à chaque `backward()` : il calcule un **produit** vecteur-jacobienne.
- Confondre « graphe dynamique » (reconstruit à chaque forward, comme ton moteur) et « graphe statique » (compilé une fois).
:::

::video{id=km-torch}

::video{id=b3-backprop-calculus}

**Liens** : [[backprop]] · [[gradient-checkpointing]] · [[mpc-gradient]]
