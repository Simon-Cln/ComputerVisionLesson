> **Mise à jour du 09/10/2026, demande de Simon : plus de calendrier.**
> Le parcours est désormais **libre et organisé par thèmes** (`content/curriculum.yaml`) : fondations, vision, représentations, génératif, vision-langage, RL, world models et Physical AI.
> Les prérequis sont seulement *recommandés*. Le découpage par jours ci-dessous ne sert plus que d'estimation de charge.

# 05 — Plan de réalisation sur 30 jours

**Rythme :**
- **Jour de travail** : environ 7 h, soit environ 5 h 30 d'apprentissage et au maximum 1 h 30 de plateforme.
- **Consolidation** : J7, J14, J21 et J28, environ 4 h 30, sans nouvelle notion ni construction.
- **Total** : environ 200 h, dont environ 165 h d'apprentissage et environ 35 h de plateforme.
- **Budget plateforme** : la journée « plateforme » est surtout de la **relecture et du merge** du travail des agents, pas du code écrit par Simon.

**Journée type :**
1. Révisions dues (20 min)
2. Prédiction
3. Cours
4. Notebook (TODO de Simon)
5. Ablation
6. Article (30–45 min)
7. Restitution sans aide (15 min)
8. Revue et merge de la tranche plateforme (≤ 1 h 30)

**Adaptation :**
- Si un jour déborde, la colonne « plateforme » cède en premier.
- Si une notion reste « à revoir » à J+3, elle est réinjectée dans le jour de consolidation suivant.
- Le plan est **réécrit chaque consolidation** en fonction des erreurs constatées.

**Pratique actuelle** : chaque jour contient une question « pourquoi aujourd'hui ? », traitée dans le cours avec date et sources.

## Semaine 1 — Le moteur : gradients, optimisation, convolution
Nouvelles fonctions de la plateforme cette semaine : Aujourd'hui, révisions, export, visualisation de la convolution, Excalidraw.

| J | Science (cas d'usage) | Question « pratique actuelle » | Notebook (Simon code) | Plateforme (agents) |
|---|---|---|---|---|
| 1 | **Gradient et backprop scalaire** : graphe de calcul, règle de la chaîne, accumulation | Pourquoi tous les frameworks font de l'AD en mode inverse, et quand utiliser le mode direct (JVP) | `01_micrograd` (cf. 06) | **Module 1 complet** (livré avant J1) |
| 2 | **Backprop tensorielle** : calcul matriciel, broadcasting, softmax + entropie croisée, formes | Pourquoi bf16 n'a pas besoin de *loss scaling*, contrairement à fp16 | `02_tensor_backprop` : couche linéaire et softmax-CE à la main, comparés à torch | Directive `:::shape` (annonce de forme vérifiée) |
| 3 | **Pertes et optimisation** : SGD, momentum, Adam, AdamW, schedules, initialisation, normalisation | Pourquoi AdamW + warmup + cosine est devenu le défaut, et pourquoi RMSNorm remplace souvent LayerNorm | `03_optim` : optimiseurs from scratch sur une surface 2D, puis un MLP | Visualisation de trajectoire d'optimiseur |
| 4 | **Données et évaluation** : splits, fuites, baselines, métriques, calibration, graines, intervalles | Pourquoi les benchmarks saturent, et ce qu'est la contamination | `04_eval` : MLP sur un petit dataset, matrice de confusion, ECE, bootstrap | Écran Aujourd'hui + révisions J+1/3/7 |
| 5 | **Convolution from scratch** : im2col, stride, padding, champ réceptif, backward de la convolution | Pourquoi les grands noyaux depthwise (7×7) sont revenus après VGG | `05_conv` : conv2d en numpy, vérifiée contre torch, et son gradient | Visualisation de convolution |
| 6 | **CNN → ResNet, transfert** : résiduel, BatchNorm, profondeur, fine-tuning ou linear probe | Quand un CNN bat encore un ViT (données, edge, latence) | `06_resnet` : mini-ResNet sur CIFAR-10 réduit (MPS), ablation du skip | Intégration d'Excalidraw et export |
| 7 | **Consolidation** : restitutions sans aide, exercices cassés tirés des erreurs, mise à jour de la carte | — | Variantes « refait seul » | — |

**Articles :**
- Central : He et al., *Deep Residual Learning*, CVPR 2016 ([1512.03385](https://arxiv.org/abs/1512.03385)).
- Lectures rapides :
  - Liu et al., *A ConvNet for the 2020s*, CVPR 2022 ([2201.03545](https://arxiv.org/abs/2201.03545)) ;
  - Loshchilov & Hutter, *Decoupled Weight Decay*, ICLR 2019 ([1711.05101](https://arxiv.org/abs/1711.05101)).

## Semaine 2 — Voir : tâches, représentations, attention
Nouvelles fonctions de la plateforme cette semaine : bibliothèque d'articles, vidéos, carte v2, visualisations IoU/NMS, attention et géométrie.

| J | Science | Pratique actuelle | Notebook | Plateforme |
|---|---|---|---|---|
| 8 | **Embeddings, retrieval, apprentissage métrique** : InfoNCE, kNN, recall@k | Pourquoi on prend des features DINOv2/v3 figées plutôt qu'un backbone supervisé ImageNet | `08_retrieval` : contrastif sur un petit dataset, puis les features d'un modèle pré-entraîné | Bibliothèque d'articles et statuts des affirmations |
| 9 | **Auto-supervision** : SimCLR, DINO (auto-distillation), MAE (masquage) | Contrastif, distillation ou reconstruction : qui l'emporte, et pour quelles tâches | `09_ssl` : mini-MAE ou mini-DINO sur 32×32, linear probe | Vidéos (lecteur + synchronisation) |
| 10 | **Attention et Transformer from scratch** : QKV, √d, multi-têtes, masques, RoPE, coût O(n²) | Pourquoi FlashAttention change le coût mémoire sans changer les maths | `10_attention` : attention et bloc Transformer en numpy/torch, formes annoncées | Visualisation d'attention |
| 11 | **ViT** : patchify, token CLS ou pooling, biais inductif, besoins en données | ViT, ConvNeXt ou hybrides : état daté selon la taille de données et de calcul | `11_vit` : mini-ViT ou mini-CNN à budget égal | Carte v2 (filtres, chemins) |
| 12 | **Détection** : IoU, NMS, ancres ou anchor-free, mAP, DETR et appariement hongrois | Pourquoi les détecteurs temps réel convergent vers des familles de type DETR | `12_detection` : IoU, NMS et mAP from scratch, analyse d'erreurs d'un détecteur pré-entraîné | Visualisation IoU/NMS |
| 13 | **Segmentation et géométrie** : FCN/U-Net, mIoU, segmentation promptable (SAM) ; caméra sténopé, homographie, épipolaire | Pourquoi les modèles « fondation » promptables ont changé l'annotation | `13_seg_geo` : U-Net minuscule, homographie DLT from scratch | Visualisation géométrie caméra |
| 14 | **Consolidation**, plus l'**Excalidraw de mémoire** : ResNet, ViT, DETR | — | Variantes | — |

**Articles :**
- Central : Dosovitskiy et al., *An Image is Worth 16x16 Words*, ICLR 2021 ([2010.11929](https://arxiv.org/abs/2010.11929)).
- Lectures rapides :
  - Oquab et al., *DINOv2*, 2023 ([2304.07193](https://arxiv.org/abs/2304.07193)) ;
  - Carion et al., *DETR*, ECCV 2020 ([2005.12872](https://arxiv.org/abs/2005.12872)).

## Semaine 3 — Générer, relier au langage, agir
Nouvelles fonctions de la plateforme cette semaine : visualisation de diffusion, environnement du fil rouge et sa vue de rollout.

| J | Science | Pratique actuelle | Notebook | Plateforme |
|---|---|---|---|---|
| 15 | **Vidéo et suivi** : flot optique, suivi par détection, suivi de points | Pourquoi le suivi de points dense devient une brique de la robotique | `15_tracking` : Lucas–Kanade, association hongroise | — |
| 16 | **Autoencodeurs et VAE** : ELBO, reparamétrisation, espace latent | Pourquoi les modèles de diffusion travaillent en espace latent | `16_vae` : VAE MNIST, interpolations | — |
| 17 | **Diffusion et flow matching** : processus avant et inverse, prédiction de ε, échantillonnage, vitesse | Pourquoi le flow matching et rectified flow sont souvent préférés à DDPM | `17_diffusion` : DDPM puis flow matching sur 2D, puis MNIST | Visualisation du bruitage et du champ de vitesse |
| 18 | **CLIP et VLM** : contrastif image-texte, zéro-shot, connecteurs (de type LLaVA), pièges d'évaluation | Ce que les VLM ratent encore (comptage, spatial) et comment on le mesure | `18_clip` : zéro-shot et retrieval avec un petit CLIP, sondes d'échec | — |
| 19 | **RL** : MDP, policy, valeur, Bellman, REINFORCE, rollouts, évaluation | Pourquoi le RL pur est rare en robotique réelle, et où il revient (sim, post-entraînement) | `19_rl` : **fil rouge v1**, policy réactive | Environnement 2D + vue de rollout |
| 20 | **Imitation et offline** : behavior cloning, décalage de covariables, DAgger, conservatisme offline | Pourquoi l'imitation domine les VLA | `20_bc` : **fil rouge**, policy imitée sous le même protocole | Tableau comparatif |
| 21 | **Consolidation** | — | — | — |

**Articles :**
- Central : Ho et al., *DDPM*, NeurIPS 2020 ([2006.11239](https://arxiv.org/abs/2006.11239)).
- Lectures rapides :
  - Lipman et al., *Flow Matching*, ICLR 2023 ([2210.02747](https://arxiv.org/abs/2210.02747)) ;
  - Radford et al., *CLIP*, ICML 2021 ([2103.00020](https://arxiv.org/abs/2103.00020)).

## Semaine 4 — Prédire pour agir : dynamique, world models, VLA
Nouvelles fonctions de la plateforme cette semaine : visualisation de prédiction multi-pas, de planification, et fil rouge observé en pixels.

| J | Science | Pratique actuelle | Notebook | Plateforme |
|---|---|---|---|---|
| 22 | **Modèles de dynamique et états latents** : f(s,a)→s', erreur composée, prédiction multi-pas | Prédire les pixels ou un espace latent (JEPA) : le débat | `22_dynamics` : **fil rouge**, modèle de dynamique | Prédit / réel en superposition |
| 23 | **Planification** : MPC, CEM, MPPI, horizon, coût | Pourquoi le MPC appris reste compétitif | `23_mpc` : **fil rouge**, planificateur, comparaison des 3 agents | Visualisation de trajectoires échantillonnées |
| 24 | **World models** : Dreamer (RSSM), V-JEPA 2, world models vidéo | Ce que « world model » veut dire selon les équipes, en démêlant le marketing | `24_latent_wm` : mini-RSSM ou JEPA sur le fil rouge | — |
| 25 | **Diffusion policy et action chunking** : ACT, multimodalité des actions, boucle fermée | Pourquoi des chunks d'actions, et quel compromis réactivité/cohérence | `25_diffusion_policy` : mini diffusion policy sur le fil rouge | — |
| 26 | **VLA et world-action models** : RT-2, OpenVLA, π0 (flow matching sur actions), généralisation, benchmarks (LIBERO, SimplerEnv) et leurs limites | État daté des VLA (ce qui est montré, et sur quoi) | Fiche critique + micro-repro d'une ablation publiée | — |
| 27 | **Sim-to-real** : domain randomization, données synthétiques, identification système, real2sim, évaluation en boucle fermée | Le lien avec l'expertise de Simon en données synthétiques | `27_sim2real` : randomisation sur le fil rouge et test hors distribution | Exports complets |
| 28 | **Consolidation** | — | — | — |

**Articles :**
- Central : Chi et al., *Diffusion Policy*, RSS 2023 ([2303.04137](https://arxiv.org/abs/2303.04137)).
- Lectures rapides :
  - Black et al., *π0*, 2024 ([2410.24164](https://arxiv.org/abs/2410.24164)) ;
  - Assran et al., *V-JEPA 2*, 2025 ([2506.09985](https://arxiv.org/abs/2506.09985)).

## J29–J30 — Fil rouge visuel et synthèse
- **J29** : le fil rouge passe aux observations en pixels (encodeur, puis dynamique latente, puis planification). Comparaison finale sous protocole fixe.
- **J30** : restitution globale (Excalidraw de la carte de mémoire, comparée à la carte réelle), bilan de maîtrise honnête et plan de l'après-mois.

> ⚠️ **Sélection d'articles provisoire.** Les références ont été vérifiées le 09/10/2026 à partir de leurs identifiants arXiv. Au début de chaque chapitre, on refait une recherche des publications 2025–2026 pertinentes et on remplace si nécessaire. Le catalogue ne doit pas devenir figé.
