---
id: computational-graph
title: Graphe de calcul
kind: concept
week: 1
status: active
module: m01-backprop
summary: "Décomposition d'un calcul en nœuds (opérations) et arêtes (dépendances) ; support du forward et du backward."
edges:
  - {type: prerequisite, to: backprop}
---
Chaque nœud garde sa valeur, son gradient, ses entrées et sa règle locale.
