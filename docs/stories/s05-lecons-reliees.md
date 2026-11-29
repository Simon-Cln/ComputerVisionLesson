# S05 — Leçons reliées, pages de cours, schémas et vidéos (plan à revoir ensemble, 19/10/2026)

Demande de Simon : les leçons sont bonnes et bien découpées, mais il manque du contexte et des définitions au départ, et il n'y a pas de suite d'une leçon à l'autre. Il manque aussi des pages de cours plus classiques (« une page pour les VLA »). Chaque page doit avoir un schéma Excalidraw, et un extrait vidéo quand c'est possible. Le texte doit rester technique mais se comprendre facilement, sans ajouter de complexité au départ.

Page test : **`/lecons/v7-1`** (« Le modèle sténopé »), réécrite avec tout ce qui suit, sauf la page de cours classique.

## Diagnostic
- Les 140 leçons suivent le même gabarit (idée, mécanisme, exemple chiffré, piège, à retenir) et entrent directement dans le sujet. Elles ne disent pas pourquoi la leçon existe. Les définitions sont noyées dans le texte.
- Aucun lien explicite entre les leçons : pas de prérequis, pas de suivante ni de précédente. Le `why` du chapitre (dans `curriculum.yaml`) n'apparaît pas dans la leçon.
- Aucune page ne raconte un chapitre de bout en bout (les VLA, la diffusion, le Transformer).
- Schémas : 3 gabarits pour le module backprop dans l'atelier, aucun dans les leçons. Vidéos : 4 extraits, tous sur la rétropropagation.
- Mobile : sur toutes les leçons, la colonne de texte débordait de l'écran (789 px sur un écran de 390 px). C'est corrigé.

## 1. Gabarit de leçon v2 (déjà appliqué à la page test)
Ordre de lecture :
1. **Tu es ici** : leçon *n* sur *N* du chapitre, avec son but et la liste des leçons du chapitre (automatique).
2. **Il suffit de savoir** : 1 à 3 prérequis, chacun résumé en une phrase avec un lien vers sa leçon (rédigé, champ `prereqs`).
3. **Pourquoi cette leçon** (`:::context`) : 2 à 4 phrases sur des usages concrets, et sur ce que la suite du chapitre construit dessus.
4. **Les mots de la leçon** (`:::terms`) : 3 à 6 définitions d'une ligne, uniquement les mots employés plus bas.
5. **L'idée**, en prose et presque sans formule, en plusieurs paragraphes : ce que fait la chose physiquement ou fonctionnellement, pourquoi elle marche, ce qu'elle explique d'observable, et ce qu'on perd ou ce qu'elle ne fait pas.
6. **Le schéma** (`::diagram`), puis **un extrait vidéo** (`::video`) s'il en existe un de vérifié.
7. **À quoi ça sert, concrètement** : 3 à 5 cas d'usage réels, chacun avec ce qu'on calcule (un tableau court passe bien).
8. **Le mécanisme** : des étapes numérotées, chacune expliquée en mots et accompagnée de sa signification physique. La forme compacte (matrice, cas général) vient ensuite, avec la raison pour laquelle on l'utilise.
9. **L'exemple chiffré**, déroulé étape par étape. Chaque chiffre est vérifié par un `assert`.
10. **Comparer avec les alternatives** (si elles existent) : une courte fiche par alternative, avec quand l'utiliser, + et −, et un ordre de grandeur vérifié. Pas de tableau à plus de 3 colonnes : il est illisible dans la colonne de texte.
11. **Forces et limites** : ce qui fait son succès, ce qu'il ne gère pas, et quoi faire dans chaque cas.
12. **Le piège**, **À retenir**, la question de transfert.
13. **Et ensuite** : pourquoi la leçon suivante (`next_hook`), la carte « Leçon suivante » et un lien vers la précédente.

Les sections 7, 10 et 11 sont des cadres, pas des obligations : on les garde quand elles ont du sens (une leçon sur une notion pure n'a pas forcément d'alternatives).

Règles d'écriture (« technique mais fonctionnel ») :
- Commencer par un usage concret, pas par une définition.
- Ne jamais employer un mot nouveau sans l'avoir défini ou relié à un prérequis. Aucun sigle non défini.
- Dire la formule en mots avant de l'écrire. Le cas simple vient avant la forme générale.
- Ne pas ajouter de complexité au départ : les définitions restent courtes et les formules arrivent après l'explication en mots. En revanche, l'explication, elle, ne doit pas être succincte (retour de Simon du 19/10, sur la première version de v7-1, jugée « trop succincte, avec des formules »).
- Durée cible : 18 à 25 min (v7-1 v2 : 22 min). Si une leçon déborde, le contenu de fond va dans la page de cours, pas l'explication.
- Toute affirmation comparative (« standard d'OpenCV », « la plupart des smartphones ») doit être vérifiable dans les sources de la leçon, ou formulée prudemment.

## 2. Enchaînements
- **Automatique, déjà actif sur les 140 leçons** : bloc « Tu es ici », et liens suivante et précédente dans l'ordre du thème, y compris vers les sections du module backprop.
- **Rédigé leçon par leçon** : `prereqs` (avec la phrase « il suffit de savoir ») et `next_hook` (1 à 2 phrases : quelle limite de cette leçon motive la suivante). Les prérequis peuvent traverser les thèmes : la diffusion policy (p3-1) renvoie par exemple à la diffusion (g2).
- **Contrôles** : le build refuse un prérequis inconnu ou circulaire, un schéma absent ou une vidéo absente (déjà en place). À ajouter : un prérequis doit précéder la leçon dans le programme, pour éviter les cycles.

## 3. Pages de cours « classiques » (nouveau type, pas encore construit)
Une page de 25 à 35 min qui raconte un sujet entier, à l'adresse `/cours/<id>`, et renvoie vers les leçons détaillées pour approfondir. Structure proposée :
1. le problème ;
2. la carte du sujet (un schéma d'ensemble) ;
3. l'histoire en 4 à 6 étapes, chacune résumée et reliée à sa leçon ;
4. comment les pièces s'emboîtent : le pipeline complet, avec des chiffres vérifiés ;
5. la pratique actuelle, datée et sourcée (`:::practice`) ;
6. ce qu'on construit dans les notebooks ;
7. un quiz de synthèse.

Première liste, une page par thème :

| Thème | Page de cours | Leçons couvertes |
|---|---|---|
| Fondations | Comment un réseau apprend | f1, f2 |
| Vision | La géométrie de la caméra | v7 |
| Représentations | Le Transformer | r2, r3 |
| Génératif | La diffusion | g2, g3 |
| Vision et langage | ~~Les modèles vision-langage~~ | m1, m2 |
| RL | Apprendre par essais et erreurs | l0, l1, l2 |
| World models | Les modèles du monde | w0, w1, w2 |
| Physical AI | ~~Les modèles vision-langage-action (VLA)~~ | p3, p4 |

**Décision du 19/10, après relecture ensemble.** Pas de page `/cours/` pour les VLA, ni pour les VLM. Elle raconterait le même sujet que le chapitre « gros objet » décrit en section 3 bis. Les six autres pages du tableau restent ouvertes (question 2, plus bas).

Prochaine page test, quand on passera à l'écriture : le chapitre de liaison **« Des pixels aux mètres »**, pas une page de cours. VLM et VLA viennent ensuite, en scindant le texte déjà écrit.

## 3 bis. Chapitres de liaison et chapitres « gros objet » (décision du 19/10/2026)

Deux manques distincts. Les leçons s'enchaînent dans un chapitre ; le programme change de sujet sans dire pourquoi. Et certains objets centraux (VLM, VLA) n'ont pas de chapitre à la hauteur de « Les architectures CNN » (`v3` : quatre leçons, une idée chacune).

On ne rédige pas ces leçons dans ce passage. Les sources de `content/lessons/src/` restent écrites à la main, une page test à la fois, comme v7-1. Ici : les titres, la place, et ce que chaque leçon a le droit de faire. Aucune ligne nouvelle dans `curriculum.yaml` tant que le texte n'existe pas : on n'annonce pas un chapitre vide.

### Deux types, à ne pas mélanger

- **Chapitre de liaison** (2 leçons, 12 à 15 min, plus court que le gabarit v2). Leçon 1 : le problème que la partie précédente ne sait pas résoudre, en prose, sans formule nouvelle. Leçon 2 : la carte de ce qui arrive, avec un lien vers chaque leçon déjà écrite. Pas de mécanisme : il reste dans la première vraie leçon du thème. v7-1 reste la leçon du sténopé.
- **Chapitre « gros objet »**, sur le modèle de `v3`. Une leçon par brique ou par tournant, avec à quoi ça sert, les variantes, les + et les −. Ce n'est pas une page `/cours/`.

### Les huit liaisons

- **Début de la vision**, avant `v0`. « Pourquoi ouvrir l'image ? » On sort de PyTorch et de MNIST. Leçon 1 : un réseau dense a déjà classé des chiffres, qu'est-ce qu'il n'a pas vu (les pixels voisins). Leçon 2 : la carte filtre, convolution, détecteur, mètres, 3D.
- **Avant `v7`**, dans la vision. « Des pixels aux mètres. » Leçon 1 : une boîte en pixels ne dit pas où est l'objet. Leçon 2 : sténopé, calibration, deux vues, profondeur, et ce que chacune débloque. Quand cette leçon s'écrira, on raccourcira l'ouverture de v7-1 pour ne pas la dire deux fois.
- **Début des représentations**, avant `r0`. « Des features qui se transfèrent. » Leçon 1 : un CNN calcule déjà des features, pourquoi ça ne suffit pas. Leçon 2 : embeddings, auto-supervision, attention, Transformer, ViT.
- **Début du génératif**, avant `g0`. « Reconnaître n'est pas inventer. » Leçon 1 : une frontière entre classes n'est pas une distribution qu'on peut tirer. Leçon 2 : VAE, GAN, diffusion, flow.
- **Dans vision-langage, entre `m0` et `m1`.** « Deux modalités, un même espace. » `m0` (les tokens) reste. Leçon 1 : pourquoi une image et une phrase devraient être proches. Leçon 2 : CLIP, VLM, vocabulaire ouvert, et ce qu'on réutilise du contrastif (`r1`) et du ViT (`r4`).
- **Début du RL**, avant `l0`. « Voir ne suffit pas. » Leçon 1 : une perte sur un jeu d'images n'apprend pas à agir. Leçon 2 : valeur, politique, imitation. Le fil rouge 2D est cité comme prévu, pas comme existant.
- **Début des world models**, avant `w0`. « Et si l'agent prédisait la suite ? » Leçon 1 : ce qu'un agent sans modèle du futur ne peut pas faire. Leçon 2 : dynamique, planification, latent.
- **Début de Physical AI**, avant `p0`. « De l'écran au bras. » Leçon 1 : ce qui change quand l'état est une pose et la caméra un vrai capteur (renvoi à `v7`, sans refaire le sténopé). Leçon 2 : bases, simulation, sim-to-real, politique visuelle (renvoi à la diffusion), VLA (renvoi au chapitre ci-dessous).

### VLM et VLA, au grain du chapitre CNN

Le texte est déjà dans les leçons, mais tassé. `m2-1` met dans une seule leçon les trois pièces, les deux familles (tokens type LLaVA, attention croisée type Flamingo), l'entraînement en deux temps et le coût des tokens. `p4-1` met la définition, les actions en tokens, la tête continue, les données et les annonces de labos. Le chapitre `p4` s'appelle « Les robots généralistes » : le mot VLA n'est que le titre d'une leçon.

On scinde, on n'invente pas un nouveau sujet.

- **`m2` Les modèles vision-langage**, de 2 à 4 leçons. On garde « Brancher un œil sur un modèle de langage » (encodeur, connecteur, modèle de langage). On en sort deux leçons : « Comment une image devient des tokens que le modèle peut se payer » et « Comment on l'entraîne sans tout réapprendre ». On garde « Ce qu'ils ratent encore ».
- **`p4`, renommé « Les modèles vision-langage-action »**, de 2 à 4 leçons. On garde la leçon sur le pari (un VLM qui sort des actions, entrées et sorties). On en sort deux leçons : « Actions en tokens ou actions continues » et « D'où viennent les données, et que permet chacune ». On garde « Comment évaluer un robot généraliste ».

Même symptôme, hors de cette décision : `w2` met Dreamer, JEPA et les world models vidéo dans un seul chapitre. À revoir plus tard, sur le même principe.

## 4. Schémas Excalidraw
- Les schémas de référence sont versionnés dans `content/diagrams/<id>.excalidraw`. Ils s'affichent en SVG statique (net, sans capturer le défilement de la page), avec un bouton « Le redessiner de mémoire » qui ouvre une page vierge dans l'atelier (ton `workspace/`). L'original n'est jamais modifié.
- Un schéma par leçon, plus un schéma d'ensemble par page de cours. Couleurs : sarcelle pour les valeurs et la passe avant, vermillon pour les gradients, jaune pour le résultat, gris pour les repères.
- À traiter : sur mobile, le texte des schémas larges devient petit. Une option serait d'agrandir le schéma au toucher.

## 5. Vidéos
- Uniquement des extraits vérifiés : titre et chaîne via oEmbed, durée sur la page YouTube, bornes de l'extrait lues dans la transcription horodatée, puis `chapters_verified_on`.
- « Si possible » : pas de vidéo plutôt qu'une vidéo approximative. Les fondations, la vision et la géométrie sont bien couvertes par des cours filmés (Nayar, 3Blue1Brown, Stachniss, CS231n). Sur les sujets récents (VLA, world models), je m'attends à moins d'extraits courts et propres. La couverture réelle sortira du premier lot.

## 6. Lots
| Lot | Contenu | Gate |
|---|---|---|
| 0 | Page test v7-1, infrastructure (enchaînements, schémas, vidéos) | **fait**, voir ci-dessous |
| 1 | Chapitre de liaison test « Des pixels aux mètres » (2 leçons), puis scission de m2 et p4 | décidé le 19/10, pas commencé |
| 2 | Vision : 38 leçons en v2 + page de cours | build, `test_lessons`, serveur, typecheck, vitest, captures bureau et mobile |
| 3 | Fondations (34 leçons hors module) + page de cours | idem |
| 4 à 8 | Représentations, génératif, multimodal, RL, world models, Physical AI | idem, un thème par lot |

## À décider ensemble
1. Le gabarit v2 sur `/lecons/v7-1` : qu'est-ce qui est en trop, qu'est-ce qui manque ?
2. Pages de cours : 8 grandes pages (une par thème, tableau ci-dessus) ou une par chapitre (48) ? Tranché pour deux sujets : VLM et VLA seront des chapitres (section 3 bis), pas des pages `/cours/`.
3. Vidéos : d'accord pour « pas de vidéo plutôt qu'une approximative » ? Des extraits en anglais, ça te va ?
4. Schémas : je les dessine et tu les relis, ou tu préfères en dessiner une partie toi-même dans l'atelier ?
5. Ordre des lots : vision d'abord (ton exemple), ou un autre thème ?

## Gate — lot 0 (page test)
| UNIT | VERDICT | REASON | EVIDENCE | SCOPE |
|---|---|---|---|---|
| Enchaînements | accepté | position dans le chapitre, prérequis résolus, suivante et précédente dans le thème | `test_lesson_nav_prereqs_and_reference_diagram` vert ; capture de v7-1 | `server/saccade/{content,app}.py`, `web/src/pages/LessonPage.tsx` |
| Contexte et définitions | accepté | blocs `:::context` et `:::terms` | captures de v7-1 | `web/src/components/Markdown.tsx`, `content/lessons/src/v7-1.md` |
| Schéma de référence | accepté | scène Excalidraw versionnée, rendue en SVG ; identifiant invalide → 422, schéma inconnu → 404 | test serveur ; captures bureau et mobile | `content/diagrams/v7-1-stenope.excalidraw`, `web/src/components/LessonDiagram.tsx` |
| Vidéo | accepté | Nayar, *Pinhole and Perspective Projection* : titre et chaîne vérifiés (oEmbed), durée 1243 s, extrait 0:00 → 3:24 borné d'après la transcription (fin de la dérivation de x = f·X/Z, à 200,5 s) | vérifié le 19/10/2026 | `content/videos/fpcv-pinhole.yaml` |
| Exactitude de v7-1 | accepté | chaque étape chiffrée a son `assert` | `test_lessons.py -k v7-1` vert | `content/lessons/src/v7-1.md` |
| Build | accepté | le build refuse un prérequis, un schéma ou une vidéo introuvable | `build_lessons.py` : 140 leçons assemblées | `scripts/build_lessons.py` |
| Mobile | accepté | la colonne de texte ne déborde plus (350 px sur un écran de 390 px) | mesure et captures à 390 px | `web/src/styles/atelier.css` |
| v7-1 v2, plus fonctionnelle (retour du 19/10) | accepté | « L'idée » en prose (le trou, l'objectif, la règle, ce qu'on perd) ; nouvelles sections « À quoi ça sert », « Comparer avec les autres modèles », « Forces et limites » ; rétroprojection ; nouveaux chiffres (focale en pixels, f·tan θ, erreur de la perspective faible) vérifiés | `test_lessons.py -k v7-1` vert ; build : 140 leçons ; captures (largeur de page 390 px à 390 px) | `content/lessons/src/v7-1.md` |
| Code nodes | accepté, avec réserve | — | serveur : 17 verts (le test du noyau ne passe que hors sandbox) ; typecheck OK ; Playwright : 1 vert ; `test_lessons -k v7-1` vert ; vitest : 4 verts avec `--pool=threads` | réserve : `npm test` (pool par défaut) échoue au démarrage du processus de test (délai de 60 s dépassé au chargement de jsdom), indépendamment de ce lot |

## Non vérifié
- La suite complète `kernel/tests` n'a pas été relancée : seule v7-1 a changé, et son test passe.
- v7-1 v2 cite des faits d'outillage que ni `hz` ni `szeliski` ne couvrent : le modèle Kannala-Brandt du module fisheye d'OpenCV, le message `camera_info` de ROS, la caméra définie par `fovy` dans MuJoCo, l'obturateur roulant fréquent sur les CMOS. Ils viennent de ma connaissance générale et n'ont pas été vérifiés sur la documentation en ligne. À sourcer ou à retirer avant d'appliquer le gabarit à d'autres leçons.
- Le serveur lancé par `./saccade.sh dev` (port 8765) tourne encore avec l'ancien code d'API. La page test a été vérifiée sur une instance séparée (ports 8767 et 5175, données jetables).
