---
id: numerical-derivative
title: Dérivée numérique
kind: concept
week: 1
status: active
module: m01-backprop
summary: "Estimer f'(x) en perturbant x ; arbitre de tout gradient check, trop coûteux pour entraîner."
edges:
  - {type: used_by, to: backprop}
---
Différence avant (erreur O(h)) et centrée (O(h²)) ; compromis troncature/arrondi : courbe en U.
