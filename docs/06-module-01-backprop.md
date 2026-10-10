# 06 — Spécification du module 1 : « Gradient et rétropropagation »

## Fiche
- **Jour** : J1. Environ 5 h 30 d'apprentissage. La plateforme est livrée avant J1 par les agents.
- **Question d'entrée** : « Un réseau a 10⁶ paramètres. Combien d'évaluations de la fonction faut-il pour obtenir *tous* ses gradients ? Écris ton estimation avant de lire la suite. »
- **Prérequis**, avec un rappel intégré à la section 2 :
  - dérivée d'une fonction d'une variable ;
  - règle de la chaîne ;
  - classes Python et méthodes spéciales (`__add__`, `__mul__`).
- **Objectifs vérifiables.** À la fin, Simon peut :
  1. **Dériver** à la main ∂L/∂(chaque nœud) d'un graphe de 6 à 10 nœuds comportant un fan-out, puis vérifier le résultat numériquement.
  2. **Coder** un moteur d'autodiff scalaire qui passe un gradient check sur 50 expressions aléatoires (erreur relative < 1e-6).
  3. **Expliquer**, ligne par ligne, une boucle d'entraînement (forward, perte, zero_grad, backward, update) et prédire l'effet de 3 ablations.
  4. **Transférer** la méthode à un problème non vu : différencier une petite simulation physique pour optimiser une action.
- **Ce qui est appris** dans ce module : les poids et biais du MLP. Le reste (données, architecture, lr) est fixé. Simon doit le dire lui-même à la section 5.

## Sections du cours (`content/modules/m01-backprop/`)
| # | Titre | Prédiction demandée (avant de dérouler) | Contenu clé | Visualisation |
|---|---|---|---|---|
| 1 | Pourquoi pas les différences finies ? | Le meilleur `h` pour `(f(x+h)−f(x))/h` en float64, et le coût pour 10⁶ paramètres | Différences avant, O(h), et centrées, O(h²) ; erreur d'arrondi ~ε/h, d'où une **courbe en U** ; coût de N+1 évaluations | Courbe d'erreur en fonction de h (log-log), calculée |
| 2 | Graphe de calcul et règle de la chaîne | ∂L/∂a pour `L = (a·b + c)·f` à des valeurs données | Nœuds, arêtes, dérivée locale, **gradient amont × dérivée locale** | **Graphe interactif** : valeurs modifiables, passe avant en sarcelle, passe arrière pas à pas en vermillon |
| 3 | La passe arrière comme algorithme | Que se passe-t-il si un nœud est utilisé deux fois (`b = a + a`) ? | Ordre topologique inverse ; règle de la chaîne multivariée, d'où une **somme sur les chemins** et l'accumulation `+=` ; coût ≈ un petit multiple du forward | Même graphe, avec un exemple de fan-out et le basculement `=` / `+=` pour *voir* le bug |
| 4 | Fonctions élémentaires | Dérivée de tanh exprimée **avec sa sortie** ; pourquoi c'est utile en mémoire | Les `_backward` de add, mul, pow, exp, tanh, relu ; ce qu'il faut garder du forward | Tableau de dérivées, à reconstruire sans aide |
| 5 | Du neurone au MLP et à l'entraînement | Courbe de perte si on oublie `zero_grad` | Paramètres et activations ; la perte ; la boucle ; *ce qui est appris* ; lr, initialisation | Courbe de perte réelle (tirée de l'exécution du notebook de Simon) |
| 6 | Pratique actuelle : l'autodiff en 2026 | Pour f : ℝⁿ → ℝᵐ, quand le mode direct gagne-t-il ? | Voir ci-dessous | — |

### Section 6 : « Pratique actuelle », affirmations datées (10/2026)
1. **Pourquoi le mode inverse pour l'entraînement.** Pour une perte **scalaire** et n paramètres, le mode inverse donne tout le gradient en une passe arrière, contre n passes pour le mode direct (JVP). Le mode direct reste préférable quand m ≫ n.
   - Sources : Baydin et al., *Automatic Differentiation in ML: a Survey*, JMLR 2018 ([1502.05767](https://arxiv.org/abs/1502.05767)).
   - Cette affirmation est mathématique : elle ne change pas avec le temps.
2. **Deux styles d'implémentation.**
   - PyTorch enregistre un graphe *dynamique* pendant le forward, puis le parcourt (doc *Autograd mechanics*).
   - JAX transforme des *fonctions* : `grad` est construit sur `vjp`, et `jvp` donne le mode direct (*Autodiff Cookbook*).
   - Sources : [docs.pytorch.org/…/autograd.html](https://docs.pytorch.org/docs/stable/notes/autograd.html), [docs.jax.dev/…/autodiff_cookbook](https://docs.jax.dev/en/latest/notebooks/autodiff_cookbook.html).
3. **La mémoire coûte plus que le calcul.** Le backward a besoin des activations du forward. Le *gradient checkpointing* les recalcule plutôt que de les stocker.
   - Sources : Chen et al., *Training Deep Nets with Sublinear Memory Cost*, 2016 ([1604.06174](https://arxiv.org/abs/1604.06174)).
   - C'est le lien direct avec la section 4 : « que garder du forward ».
4. **Micrograd comme référence pédagogique.** Karpathy, [github.com/karpathy/micrograd](https://github.com/karpathy/micrograd), et la vidéo ci-dessous. Simon **ne copie pas** ce code : il l'écrit, puis compare.

## Vidéos (oEmbed et chapitres vérifiés le 09/10/2026)
| Vidéo | Passage | Pourquoi | Question avant / après |
|---|---|---|---|
| Andrej Karpathy, *The spelled-out intro to neural networks and backpropagation: building micrograd* (`VMj-3S1tku0`) | 00:08:08 → 00:19:09 (dérivées numériques) | Construit l'intuition de la dérivée comme sensibilité | Avant : « quelle h choisirait-il ? » / Après : « pourquoi sa valeur fonctionne-t-elle ici mais pas en float32 ? » |
| idem | 01:22:28 → 01:27:05 (bug du nœud utilisé plusieurs fois) | Le piège central du module | Avant : prédis le symptôme / Après : énonce la règle multivariée qui l'explique |
| idem | 01:39:31 → 01:43:55 (comparaison avec PyTorch) | Faire le pont avec la bibliothèque | Après : quelles différences entre `Value` et `torch.Tensor` comptent vraiment ? |
| 3Blue1Brown, *Backpropagation calculus — Deep Learning Chapter 4* (`tIeHLnjs5U8`) | intégralité | Notation et vue « sensibilité » sur un réseau en chaîne | Après : réécris ∂C/∂w⁽ᴸ⁾ avec tes propres notations |

Alternative écrite : les sections 1 à 4 couvrent intégralement ces passages.

## Notebook `workspace/notebooks/01_micrograd.ipynb`
- **Entrées** : aucune donnée externe ; un dataset jouet (2 lunes, 100 points) est généré avec une graine fixe.
- **Sorties attendues** :
  - la courbe en U de l'erreur selon h ;
  - le graphe dessiné d'une expression ;
  - un gradient check vert ;
  - une courbe de perte décroissante ;
  - une frontière de décision ;
  - un tableau des ablations ;
  - le résultat du problème de transfert.
- **Pièges annoncés** :
  - `=` au lieu de `+=` ;
  - un ordre de parcours non topologique ;
  - `zero_grad` oublié ;
  - un `other` non enveloppé en `Value` (`a + 1`) ;
  - une dérivée de tanh calculée avec l'entrée au lieu de la sortie.
- **Critère de réussite** : tous les checks des parties 1 à 6 sont verts, la restitution est écrite et le transfert réussi avec un niveau d'aide 0.

| Partie | Cellules | Type | Contenu | Check (comportement) |
|---|---|---|---|---|
| 0 | P0 | prédiction | Coût de 10⁶ gradients ; meilleur h | — (figée avant P1) |
| 1 | 1.1 fourni · 1.2 **TODO** · 1.3 fourni | code | 1.2 : `num_grad(f, x, h, mode)` avant/centré ; 1.3 trace l'erreur en fonction de h | `check_num_grad` : l'erreur au h optimal est < 1e-9 (centré) et la courbe a son minimum à un h plausible |
| 2 | P2 · 2.1 **TODO** · 2.2 fourni | prédiction + code | `Value` : `data`, `grad`, `_prev`, `_op`, avec `__add__`, `__mul__` (forward seulement) ; 2.2 dessine le graphe (SVG) | `check_forward` : les valeurs du forward sur 20 expressions |
| 3 | 3.1 **TODO** | code | Les `_backward` de add, mul, pow (exposant constant), exp, tanh, relu ; `__radd__`, `__neg__`, `__sub__`, `__truediv__` | `check_local_grads` : chaque opération isolée, comparée au gradient numérique |
| 4 | P4 · 4.1 **TODO** | prédiction + code | `backward()` : tri topologique, graine `grad = 1`, parcours inverse | `check_backward` : 50 expressions aléatoires **avec fan-out**, erreur relative < 1e-6 comparée au gradient numérique centré |
| 5 | 5.1 **TODO** | code | `Neuron`, `Layer`, `MLP`, `parameters()` | `check_mlp_grads` : 25 gradients de paramètres comparés au gradient numérique centré (tol. 1e-5) — générique, quelle que soit la structure interne de ton MLP |
| 6 | P6 · 6.1 **TODO** · 6.2 fourni | prédiction + code | Boucle d'entraînement (perte hinge ou MSE, SGD). 6.2 lance **3 ablations** : lr ∈ {1e-3, 1e-1, 1}, sans `zero_grad`, init ×10 | `check_training` : la perte finale est < seuil et la précision > 0,9 ; les ablations sont tracées. Une prédiction P6 doit exister pour chaque ablation |
| 7 | notebook `01b_debug` (verrouillé) | debug | Moteur fourni avec 3 bugs : accumulation, ordre, dérivée de tanh. Débloqué quand `check_backward` est vert, pour ne pas montrer un moteur presque complet avant que tu aies écrit le tien | `check_backward` sur le moteur réparé |
| 8 | R8 | restitution | **Sans aide, sans relire** : réécrire de mémoire `backward()` et la règle du fan-out, en 10 lignes | Auto-évaluation + relecture par Ocelle (rubrique) |
| 9 | 9.1 **TODO** | transfert | **Projectile différentiable** : simulation d'Euler sur 30 pas avec tes `Value`. Il faut trouver l'angle θ qui atteint une cible x* par descente de gradient sur `(x_final − x*)²` | `check_transfer` : \|x_final − x*\| < 0,05 et le gradient de θ correspond au gradient numérique |
| + | extensions facultatives | — | Mode direct (nombres duaux) en 20 lignes ; coût mesuré du mode direct et du mode inverse selon n | — |

La partie 9 relie directement le module à la Physical AI : différencier à travers une dynamique, c'est déjà de la planification par gradient (J23).

## Questions graduées (banque d'exercices du module)
| Niveau | Id | Question |
|---|---|---|
| 1 reconnaître | q1 | Dans `L = (a·b + c)·f`, quels nœuds sont des feuilles ? Lesquels ont un gradient utile pour l'entraînement ? |
| 2 calculer | q2 | a=2, b=−3, c=10, f=−2 : calcule L et les quatre gradients à la main. |
| 2 calculer | q3 | `b = a·a + a` avec a=3 : donne ∂b/∂a de deux façons, analytique et par la somme sur les chemins. |
| 3 dériver | q4 | Montre que d tanh(x)/dx = 1 − tanh²(x) et explique pourquoi on stocke la sortie. |
| 3 dériver | q5 | Pour y = σ(w·x + b), écris ∂y/∂w et ∂y/∂b en fonction de y. |
| 4 coder | q6 | Implémente `__pow__` pour un exposant constant, puis explique pourquoi un exposant `Value` change la dérivée. |
| 4 forme | q7 | Pont vers J2 : pour `Y = X W + b`, avec X:(B,D_in) et W:(D_in,D_out), annonce les formes de ∂L/∂W et ∂L/∂X avant toute dérivation. |
| 5 déboguer | q8 | Le gradient check passe sur `a*b` mais échoue sur `a*a`. Donne une hypothèse et une expérience qui la réfute. |
| 5 déboguer | q9 | La perte oscille puis explose à lr=1, mais pas à lr=0,1. Est-ce un bug du backward ? Quel test le prouverait ? |
| 6 transférer | q10 | Le projectile (partie 9). |
| 6 transférer | q11 | Tu veux la jacobienne complète d'une fonction ℝ³ → ℝ¹⁰⁰⁰. Mode direct ou inverse ? Combien de passes ? |
| 6 critique | q12 | « Le gradient check passe, donc le backward est correct. » Donne un contre-exemple : des cas où le check passe malgré un bug, par exemple quand une branche n'est jamais exercée. |

Les variantes pour « refait seul » utilisent les mêmes formes avec de nouvelles valeurs ou de nouvelles expressions, générées par graine.

## Critères d'évaluation et maîtrise
Concepts touchés : `numerical-derivative`, `computational-graph`, `chain-rule`, `backprop`, `autodiff-modes`, `training-loop`.

| Transition | Preuve exigée |
|---|---|
| → vu | Section lue **et** prédiction écrite avant de la dérouler |
| → aidé | Check vert avec un niveau d'aide ≥ 1 |
| → refait seul | Variante inédite réussie avec une aide de 0 **et** restitution R8 jugée complète : tri topologique, graine 1, `+=`, ordre inverse |
| → transféré | q10 réussi avec une aide de 0 **et** réponse correcte à q11 |
| → à revoir | Échec à une révision J+1/J+3/J+7, ou erreur étiquetée récurrente (≥ 2 fois) |

**Révisions** : J+1 → q3 (variante), J+3 → q8, J+7 → réécrire `backward()` de mémoire en 10 minutes.

**Limite assumée** : un check vert prouve que le code se comporte correctement sur les cas testés (cf. q12). La compréhension se juge à la restitution et au transfert, et même cela reste une évaluation imparfaite.

## Tranche plateforme livrée pour J1 (stories `docs/stories/s01-*.md`)
1. Squelette de l'application (rail, palette, panneau Ocelle), le thème et les polices.
2. Rendu du cours, avec les directives `predict`, `viz`, `video` et `exercise`.
3. Visualisation interactive du graphe de calcul (forward et backward pas à pas, fan-out).
4. Exécution du notebook : noyau local isolé, édition et enregistrement, statuts, repli.
5. `saccade_checks` + l'enregistrement des tentatives + la machine à états de maîtrise + les révisions.
6. Tuteur Ocelle (Ollama, échelle d'aide côté serveur) et avatar 3D v1 avec repli SVG.
7. Test Playwright du parcours : prédiction → section → viz → notebook (check réel) → tentative → maîtrise → révision programmée.
