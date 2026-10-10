---
id: baydin-2018
title: "Automatic Differentiation in Machine Learning: a Survey"
authors: [Atılım Güneş Baydin, Barak A. Pearlmutter, Alexey Andreyevich Radul, Jeffrey Mark Siskind]
date: 2015-02-20
venue: "JMLR 18(153), 2018"
url: https://arxiv.org/abs/1502.05767
arxiv: "1502.05767"
verified_on: 2026-10-09
role: central
module: m01-backprop
concepts: [autodiff-modes, backprop, numerical-derivative]
repro_cost: "faible — mode direct (nombres duaux) et comparaison de coûts en < 1 h sur CPU"
reading: "Sections 2 (ce que l'AD n'est pas) et 3 (modes direct et inverse) — environ 40 min."
claims:
  - text: "L'AD n'est ni la différentiation symbolique ni la différentiation numérique ; elle calcule des dérivées exactes à la précision machine près."
    status: authors
  - text: "Le mode inverse obtient le gradient d'une fonction scalaire en un coût d'ordre constant × le coût de l'évaluation."
    status: independent
    evidence: "Résultat classique (Griewank & Walther, Evaluating Derivatives) — non revérifié ici."
  - text: "Le coût du mode direct croît avec n, celui du mode inverse avec m."
    status: open
    evidence: "À reproduire : extension facultative du notebook 01 (mesure du coût selon n)."
---
## Hypothèse
Le ML gagne à traiter l'AD comme une technique générale (et pas seulement « la backprop »).

## Idée / méthode
Taxonomie : AD vs symbolique vs numérique ; mode direct (nombres duaux, JVP) ; mode inverse (adjoint, VJP) ; implémentations (surcharge d'opérateurs — comme ton `Value` — vs transformation de source).

## Données, baselines, métriques
Article de synthèse : pas d'expérience nouvelle. Les « résultats » sont des propriétés de complexité.

## Limites
Antérieur aux compilateurs ML actuels (XLA, torch.compile) : l'aspect « outils » est daté ; l'aspect mathématique non.

## Mes trois questions (à remplir)
1. Qu'ont précisément montré les auteurs ? —
2. Quelle autre explication ou nuance ? —
3. Quel test ferais-tu ? —
