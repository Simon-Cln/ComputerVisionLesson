# 01 — Architecture fonctionnelle et navigation

## Squelette global
```
┌──────────┬──────────────────────────────────────────┬─────────────────┐
│ Rail     │  Espace courant                          │ Panneau Ocelle  │
│ (9 icônes│  (cours, notebook, carte…)               │ (repliable, ⌘J) │
│ + libellé│                                          │  avatar 3D 96px │
│ au focus)│                                          │  ou icône       │
│          │                                          │  fil de chat    │
│ ⌘K palette                                          │  niveau d'aide  │
└──────────┴──────────────────────────────────────────┴─────────────────┘
```
- **Rail gauche** : les 9 espaces. Raccourcis `g` puis une lettre : `g t` Aujourd'hui, `g m` carte, `g c` cours, `g s` schémas, `g v` vidéos, `g n` notebooks, `g a` articles, `g p` projet, `g y` maîtrise.
- **Palette `⌘K`** : recherche dans les concepts, sections, exercices, articles et notebooks ; elle sert aussi à lancer des actions (« nouvelle tentative », « exporter »).
- **Panneau Ocelle** à droite, toujours présent sous une forme ou une autre :
  - replié, c'est une icône d'état ;
  - ouvert, il affiche le chat, avec l'avatar 3D au-dessus ;
  - `⌘J` l'ouvre et le ferme, et le chat texte reste pleinement utilisable.
- **Contexte partagé** : chaque écran publie le « contexte courant » (concept, section, cellule, tentative). Le tuteur s'appuie dessus pour parler de ce que Simon regarde.
- **Accessibilité** : un lien d'évitement, des repères ARIA, un focus visible, aucune information portée par la seule couleur, le respect de `prefers-reduced-motion`. Le tout est utilisable à partir de 1100 px de large, et le panneau Ocelle passe en tiroir en dessous.

## Les 9 espaces

### 1. Aujourd'hui (`/`)
- **Carte du jour** : jour J/30, objectif vérifiable, prérequis (avec leur état de maîtrise), temps estimé, ratio apprentissage/plateforme de la semaine.
- **Séquence ordonnée** :
  1. Révisions dues (J+1/J+3/J+7)
  2. Prédiction à écrire
  3. Section de cours
  4. Notebook
  5. Article
  6. Restitution sans aide

  Chaque étape est cochée à partir d'une **preuve** (tentative enregistrée, check passé), jamais par un simple clic de lecture.
- **Interactions** : `Entrée` ouvre l'étape courante, `j/k` passent d'une étape à l'autre.

### 2. Carte des connaissances (`/map`)
- Un graphe de concepts (React Flow, disposition de gauche à droite par dépendances). Les nœuds sont typés : concept, architecture, cas d'usage, article, notebook.
- **Arêtes typées** : `prérequis`, `utilise`, `généralise`, `s'oppose à`, `implémenté dans`, `montré dans`.
- **Couleur et motif selon la maîtrise** : vu (contour), aidé (hachures), refait seul (plein), transféré (plein + anneau), à revoir (pointillé + badge). Le motif double toujours la couleur.
- **Interactions** :
  - cliquer sur un nœud ouvre un tiroir de détail (définition courte, liens, état, preuve, prochaine révision) ;
  - filtres par semaine et par type ;
  - « chemin vers… » surligne les prérequis d'un concept.
- **Alternative accessible** : une vue liste et arbre équivalente (`v` pour basculer).

### 3. Cours (`/learn/:module/:section`)
- **Structure fixe d'une section** :
  1. Question concrète
  2. **Bloc Prédiction** : on écrit avant de pouvoir dérouler la suite
  3. Intuition
  4. Définition rigoureuse et formules (KaTeX)
  5. Formes des tenseurs
  6. Visualisation interactive
  7. Exemple / contre-exemple
  8. Erreurs fréquentes
  9. Pratique actuelle (datée et sourcée)
  10. Liens
- **Trois niveaux de lecture**, à choisir par section : intuition / rigueur / implémentation.
- Les blocs `viz`, `video`, `exercise` et `paper` sont intégrés dans le texte et ouvrent leurs espaces respectifs avec le contexte.
- **Intérieur d'une section** : une table des matières collante, et `n/p` pour passer à la section suivante ou précédente.

### 4. Schémas (`/diagrams`)
- **Deux familles** :
  - **Libres** : Excalidraw (MIT, v0.18.1) pour reconstruire une architecture de mémoire ou annoter un schéma fourni.
  - **Exacts** : des visualisations calculées par le code (graphe de calcul et gradients, convolution, attention, bruitage par diffusion, trajectoires) avec des paramètres manipulables.
- **Enregistrement et export** : le fichier `.excalidraw` (JSON) est enregistré dans `workspace/diagrams/`, avec export en SVG et PNG. Les annotations sur une visualisation exacte forment une couche Excalidraw superposée, liée à l'identifiant de la visualisation.
- **Exercice type** : « reconstruis le graphe de calcul de ce MLP de mémoire ». La comparaison avec la référence se fait côte à côte, à la main, sans prétendre à une correction automatique.

### 5. Vidéos (`/videos`)
- Chaque carte indique le titre, le créateur, le lien source, les bornes début/fin, la raison du choix, une question **avant** et une question **après**.
- Le lecteur est un iframe `youtube-nocookie` avec `start`/`end` (API IFrame officielle). Rien n'est téléchargé.
- **Synchronisation** : le texte du cours associé défile avec le passage (marqueurs temporels).
- L'**alternative écrite** est toujours présente. Une vidéo n'est jamais une étape obligatoire.

### 6. Notebooks (`/notebooks/:id`)
- **Cellules** : un éditeur CodeMirror 6 par cellule et une exécution réelle par un noyau `ipykernel` local, dans un processus séparé. Sorties texte, images et graphiques.
- **Badges de cellule** : `TODO(simon)`, `fourni`, `prédiction`, `check`. Une cellule *prédiction* doit être remplie pour que la cellule de code suivante puisse s'exécuter.
- **Barre d'état du noyau** : actif / occupé / mort / indisponible. Si le noyau est indisponible, la page affiche la commande de repli : `uv run jupyter lab workspace/notebooks/…`.
- **Enregistrement** : automatique dans `workspace/notebooks/*.ipynb` (nbformat), avec un instantané versionné à chaque check passé. Le diff entre versions est consultable.
- La **sortie d'un check** devient une **tentative** dans le dossier de maîtrise.

### 7. Articles (`/papers`)
- Une fiche par article : référence vérifiable (auteurs, date, venue, arXiv ou DOI), hypothèse, idée, méthode, données, baselines, métriques, résultats, limites, coût de reproduction, concepts reliés.
- **Statut de chaque affirmation** : `auteurs` · `vérifié ailleurs` (avec source) · `ma reproduction` (avec lien vers le notebook) · `question ouverte`.
- **Trois questions imposées** avant de marquer une fiche « lue » :
  - « Qu'ont précisément montré les expériences ? »
  - « Quelle autre explication ? »
  - « Quel test ferais-tu ? »
- **Sélection hebdomadaire** : un article central et deux lectures rapides, choisis *au moment du chapitre*.

### 8. Projet fil rouge (`/project`)
- Un environnement 2D (d'abord l'état, puis les pixels) où un agent perçoit, prédit et agit.
- La **vue de rollout** affiche côte à côte l'observation, l'état réel, l'état prédit et la séquence d'actions, avec une frise temporelle contrôlable.
- Un **tableau comparatif sous protocole fixe** (mêmes graines, mêmes conditions initiales, N épisodes) : taux de succès, intervalle de confiance, erreur de prédiction selon l'horizon.
- Trois agents s'y succèdent : policy réactive → imitation → planification avec modèle de dynamique.

### 9. Maîtrise (`/mastery`)
- Par concept : un état, la **preuve** associée (lien vers la tentative), l'historique, les erreurs étiquetées et la prochaine révision.
- **Erreurs récurrentes** : des étiquettes comme `shape-mismatch`, `grad-accumulation` ou `sign-error` sont regroupées et transformées en exercices cassés de révision.
- **Calendrier** des révisions J+1/J+3/J+7.
- **Avertissement visible** : l'évaluation de la compréhension est limitée. Un check passé prouve un comportement du code, pas la compréhension.

## Machine à états de la maîtrise
```
non vu → vu (section lue + prédiction écrite)
vu → aidé (exercice réussi avec un niveau d'aide > 0)
vu|aidé → refait seul (variante inédite réussie avec aide 0, restitution écrite)
refait seul → transféré (problème de transfert réussi avec aide 0)
* → à revoir (échec en révision, ou révision manquée)
```
- Lire une page ou exécuter un notebook ne fait jamais passer au-delà de « vu ».
- Les révisions sont programmées à J+1, J+3 et J+7 après chaque passage à « aidé » ou « à revoir ».

## Tuteur Ocelle : une voix, cinq rôles internes
Les rôles sont des modes du même tuteur, choisis par l'application selon le contexte. On ne les présente pas comme des agents distincts :

| Rôle | Déclencheur |
|---|---|
| tuteur socratique | Simon pose une question ou bloque |
| examinateur | restitution, révision, variante |
| relecteur de code | une cellule est soumise ou un check échoue |
| lecteur critique | fiche d'article |
| planificateur | Aujourd'hui, maîtrise |

**Échelle d'aide** (machine à états côté serveur) : `question → indice conceptuel → exemple partiel → solution`.
- Simon fixe un plafond : « question seulement / indice / explication / solution ».
- On ne monte d'un niveau qu'après une tentative.
- Après une aide, un **problème différent** est proposé, sans indice.

**Garde-fous** :
- Ocelle ne voit les résultats d'exécution que par les tentatives réelles et ne les invente jamais.
- Il ne cite que les références présentes dans `content/papers/`. Pour toute autre, il dit « non vérifié ».
