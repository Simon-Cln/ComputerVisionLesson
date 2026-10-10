---
id: backprop
title: Rétropropagation
kind: concept
week: 1
status: active
module: m01-backprop
summary: "Calcul de tous les ∂L/∂θ en une passe arrière ordonnée topologiquement, avec accumulation."
edges:
  - {type: prerequisite, to: training-loop}
  - {type: generalizes_to, to: tensor-backprop}
  - {type: shown_in, to: paper:rumelhart-1986}
  - {type: used_by, to: mpc-gradient}
practice:
  - claim: "Les frameworks font de l'AD en mode inverse (graphe dynamique pour PyTorch, transformation de fonctions pour JAX)."
    as_of: 2026-10
    scope: "entraînement, perte scalaire"
    sources: [baydin-2018]
    would_change_if: "évolution majeure des API ; les coûts, eux, sont mathématiques"
---
Coût ≈ petit multiple du forward, indépendant du nombre de paramètres ; mémoire = activations stockées.
