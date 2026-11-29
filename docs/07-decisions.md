# 07 — Décisions

## Déjà prises (09/10/2026)
| Sujet | Décision |
|---|---|
| Calcul | Mac M4, 24 Go de RAM, MPS uniquement |
| Méthode de construction | BMAD léger exécuté en graphe (boucles, gates, merge par Simon) |
| Tuteur | LLM local via Ollama ; pédagogie codée dans l'application |
| Frontière | Les agents codent la plateforme ; Simon code tout le savoir |
| Avatar | 3D dès la v1, légère, différée, avec repli SVG |

## Pivot du 10/10/2026 (demandé par Simon)
| Sujet | Décision |
|---|---|
| Identité | Le projet s'appelle **Chouette** (« Saccade » sonnait comme « saccadé »). Mascotte et tuteur : une chouette chevêche, rendue dans Blender. Les identifiants internes (`saccade`, `saccade_checks`, `SACCADE_*`) restent tels quels pour ne pas casser les notebooks. |
| Tuteur | Il **donne les réponses** quand on les demande. Trois modes : réponse directe (par défaut), pas à pas, juste un indice. Plus de plafond ni d'escalade conditionnée. Le niveau d'aide reste journalisé : une réponse lue compte comme « aidé ». |
| Méthode | **Demande → Redis → Rejoue** : une réponse structurée ; la reformulation facultative est comparée par Chouette ; une variante immédiate, puis une carte de révision J+1/J+3/J+7. |
| Prédiction | **Facultative**, avec un bouton « Voir directement ». Le notebook n'est plus bloqué (fin du 409) ; la trace des prédictions sautées est conservée. |
| Corrigés | Les agents **peuvent** écrire des corrigés vérifiés dans `content/solutions/`. Ils ne sont servis que sur demande. Les corrigés de code passent les vrais checks (`kernel/tests/test_solutions.py`). Sans corrigé applicable, la réponse est générée et marquée « non vérifiée ». |
| Modèle | qwen2.5:7b-instruct, toujours en local. |

## Nom affiché (12/10/2026, demandé par Simon)
| Sujet | Décision |
|---|---|
| Identité | La plateforme s’affiche **VisionLab.ai** (« Chouette » ne faisait pas assez professionnel pour un partage au travail). Le tuteur s’appelle **la chouette** (« Parler à la chouette »). Le logo chouette reste pour l’instant. Les identifiants internes (`saccade*`, `chouette*`) ne changent pas. |

## À prendre : seulement celles qui changent la conception
1. **Disque (bloquant à partir de J6).** Il reste 18 Go libres. torch, CIFAR-10 et les checkpoints représentent environ 3 Go, ce qui est jouable, mais un second modèle Ollama ou un modèle vidéo ne passera pas. Deux options : libérer environ 20 Go, ou rester sur `qwen2.5` + petits modèles. *Hypothèse par défaut : on reste sur l'existant.*
2. **Environnement du fil rouge.**
   - **(a)** Environnement 2D maison (point-masse « atteindre puis pousser », numpy) : simple, entièrement compris, mais isolé de la littérature.
   - **(b)** Une tâche de type **PushT**, utilisée par *Diffusion Policy* : on peut se comparer aux papiers, mais cela ajoute une dépendance physique (pymunk).

   *Hypothèse par défaut :* (a) en semaine 3, puis bascule vers une tâche de type PushT en semaine 4 pour la diffusion policy. Les agents écrivent l'environnement ; Simon écrit les agents.
3. **Sauvegarde de `workspace/`.** Choisir entre git local seulement et un dépôt privé distant (GitHub). Le choix change la stratégie de versionnage des notebooks. *Implémenté (v1) : instantané `.ipynb` dans `workspace/notebooks/.versions/` à chaque check vert, tracé en base. `workspace/` et `data/` sont exclus du dépôt : à toi de choisir leur sauvegarde (Time Machine, dépôt privé…).*
4. **Langue du contenu.** *Hypothèse par défaut :* le cours en français, les termes techniques et le code en anglais (backward, loss, policy), avec un glossaire bilingue sur la carte.
5. **Temps réel disponible.** Si ce n'est pas 7 h/jour, je replanifie en retirant J15 (suivi) et J24 (world models dédiés) avant de toucher aux fondations.
