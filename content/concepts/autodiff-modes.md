---
id: autodiff-modes
title: Modes direct et inverse
kind: concept
week: 1
status: active
module: m01-backprop
summary: "Inverse : v^T J (une ligne par passe) ; direct : J u (une colonne par passe)."
edges:
  - {type: contrasts_with, to: backprop}
  - {type: used_by, to: gradient-checkpointing}
---
Pour une perte scalaire : une passe inverse suffit.
