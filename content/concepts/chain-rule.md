---
id: chain-rule
title: Règle de la chaîne
kind: concept
week: 1
status: active
module: m01-backprop
summary: "Gradient amont × dérivée locale ; en multivarié, somme sur les chemins."
edges:
  - {type: prerequisite, to: backprop}
---
dL/dx = Σ_j dL/du_j · du_j/dx.
