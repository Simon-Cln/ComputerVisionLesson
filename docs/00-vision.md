# 00 — Vision (brief BMAD)

> Nom provisoire : **Saccade**. Une saccade est le mouvement rapide par lequel l'œil choisit où regarder. C'est déjà un acte de perception au service de l'action, ce qui est exactement le sujet du mois.
> Tuteur-avatar : **Ocelle**. Un ocelle est l'œil simple des insectes, un capteur minimal qui suffit à agir.

## En une phrase
Saccade est un laboratoire personnel pour apprendre la Computer Vision et la Physical AI. Un tuteur incarné, Ocelle, questionne au lieu de répondre. Le laboratoire réunit :
- une carte des notions ;
- des schémas ;
- des extraits vidéo expliqués ;
- des articles de recherche ;
- des notebooks réellement exécutés.

Des agents construisent l'outil. Simon construit lui-même le savoir.

## Le but réel
À la fin du mois, Simon doit pouvoir **dériver, coder, expliquer et transférer** chaque mécanisme fondamental, puis lire un article récent et dire précisément ce que ses expériences montrent. Le but n'est ni de « reconnaître une réponse », ni de reproduire les grands modèles.

## Deux axes indissociables
1. **Fondations** : les mécanismes de bas niveau, avec les formes de tenseurs, une implémentation from scratch puis une implémentation avec bibliothèque.
2. **Être à la page, en sachant pourquoi.** Chaque concept porte une section *Pratique actuelle*. Chaque affirmation y est datée et précise la tâche, le benchmark et les sources. Elle indique aussi *ce qui pourrait la rendre fausse*. Exemple : pourquoi les grands noyaux (ConvNeXt 7×7) sont revenus après l'hégémonie des 3×3 empilés de VGG, et dans quels cas un CNN bat encore un ViT.

## Règle de frontière (non négociable)
| Les agents construisent | Simon écrit |
|---|---|
| L'interface, la persistance, l'exécution des notebooks, les visualisations, l'intégration vidéo, l'avatar | Chaque cellule `# TODO(simon)` |
| L'ossature des notebooks : énoncés, données, fonctions de tracé, **checks de comportement** | Chaque implémentation from scratch (micrograd, convolution, attention, diffusion, policy…) |
| Les cours et fiches, en brouillon sourcé, relus par Simon | Les prédictions, les restitutions sans aide, les fiches critiques finales |

- Un check vérifie un **comportement** : gradient analytique comparé au gradient numérique, forme des tenseurs, invariant. Il ne contient jamais la solution en clair.
- Une gate du graphe de développement rejette toute modification qui remplirait une cellule `TODO(simon)`.

## Méthode de construction : BMAD léger exécuté en graphe
Source : post @hanakoxbt « Loops and Graphs » / « Graph Engineering », 8 octobre 2026, attribué à Karpathy sans source primaire vérifiée.
- **Splitter** : une story BMAD par tranche verticale (`docs/stories/`).
- **Worker** : un agent implémente la story.
- **Code nodes** (déterministes) : `typecheck`, `pytest`, l'exécution réelle du notebook de référence sans les cellules TODO, Playwright sur le parcours cours → notebook → révision.
- **Gate** : une relecture rendue sous la forme `UNIT / VERDICT / REASON / EVIDENCE / SCOPE`.
  - Une unité rejetée revient à son worker, avec 3 corrections au maximum, puis escalade vers Simon.
  - Le niveau de la gate dépend des dégâts possibles : réversible / large mais réversible / irréversible. Toute suppression de données utilisateur est considérée comme irréversible.
- **Arête d'apprentissage** : une erreur de construction acceptée devient une règle dans `CLAUDE.md`.
- **Humain** : Simon n'approuve que le merge de chaque tranche.
- **Principe** : « L'absence d'erreur n'est pas une preuve de correction. » Chaque gate exige une preuve positive.

La même structure s'applique à la pédagogie :
- **Boucle** : tentative → check exécutable → correction (3 essais, puis escalade de l'aide).
- **Graphe** : la carte des concepts.
- **Arête d'apprentissage** : une erreur récurrente devient une révision ou un exercice cassé.
- **Gate de maîtrise** : elle exige une preuve (refait seul, transfert).

## Contraintes
- **Budget temps** : 30 jours, environ 200 h, dont 80 % d'apprentissage et 20 % de plateforme au maximum.
- **Machine** : uniquement un Mac M4 avec 24 Go de RAM (MPS).
  - ⚠️ Seuls 18 Go de disque sont libres.
  - Petits modèles, petits datasets, reproductibilité (graines fixées).
- **Tuteur** : LLM local via Ollama (`qwen2.5`, `mistral` déjà présents). La pédagogie est codée dans l'application, pas confiée au modèle.
- **Application** : utilisable sans voix, sans 3D, avec une connexion lente, au clavier. Exports en formats simples (md, json, ipynb, svg, excalidraw).
