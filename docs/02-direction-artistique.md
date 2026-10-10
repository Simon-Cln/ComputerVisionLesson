> **v2 (09/10/2026)**
>
> **Direction artistique**, inspirée de steel.dev :
> - fond papier `#FDFDFC` avec grain ;
> - Geist (OFL) en graisse fine pour les titres, Geist Mono en capitales pour la navigation et les boutons ;
> - bandeaux pastel par thème ;
> - « fenêtres » à trois points pour les notebooks ;
> - filets de 0,5 px.
>
> La convention signal (bleu) / gradient (orange) est conservée. Jetons : `web/src/styles/tokens.css`.
>
> **Ocelle v2** : petite créature fictive (fennec × objectif photo), modélisée dans Blender par script (`avatar/build_ocelle.py`).
> - Elle est exportée en GLB Draco (484 Ko) et rendue en temps réel avec une fourrure en *shells*.
> - Un portrait rendu en Cycles avec de vrais poils sert d'icône et de repli.
> - C'est un compagnon flottant, animé selon des événements réels : prédiction demandée, check vert ou rouge, révisions dues.
> - Il parle par bulles. Un clic ouvre la discussion, un double-clic le réduit.
>
> Les sections ci-dessous décrivent la v1, dont le principe reste valable.

# 02 — Direction artistique et avatar Ocelle

## Parti pris : « carnet de laboratoire chaleureux »
Saccade ressemble à un carnet de chercheur bien tenu plutôt qu'à un tableau de bord SaaS :
- un fond papier chaud ;
- une encre sombre ;
- deux encres d'accent qui ont un **sens** : le *signal* (avant, forward) et le *gradient* (arrière, backward) ;
- des schémas au trait précis ;
- du mouvement uniquement quand il explique quelque chose.

### Couleurs (jetons CSS, contraste AA vérifié sur fond `--paper`)
| Jeton | Clair | Sombre | Sens |
|---|---|---|---|
| `--paper` | `#F6F2EA` | `#1A1917` | fond |
| `--surface` | `#FFFDF8` | `#23211E` | cartes, éditeur |
| `--ink` | `#1E1D1B` | `#ECE7DD` | texte |
| `--ink-2` | `#5C5850` | `#A8A196` | texte secondaire |
| `--rule` | `#DDD5C6` | `#3A3732` | filets |
| `--signal` | `#1F6F78` (sarcelle) | `#5FB3BB` | passe avant, valeurs, données |
| `--grad` | `#B4492F` (vermillon) | `#E58468` | passe arrière, gradients, erreurs à corriger |
| `--ochre` | `#9A6A12` | `#D9A74A` | prédiction, attention requise |
| `--ok` | `#3B7A3A` | `#7CC27A` | preuve validée (toujours doublée d'une icône) |

Cette convention signal/gradient vaut **partout** : dans les schémas, les graphes de calcul, les courbes et l'avatar. Une flèche vermillon signifie toujours « gradient ».

### Typographie (auto-hébergée via @fontsource, aucun appel réseau)
- **Texte de cours** : *Source Serif 4*, 18 px, interligne 1,6, 68 caractères par ligne au maximum.
- **Interface** : *Inter*, 14 à 15 px.
- **Code et tenseurs** : *JetBrains Mono*, avec ligatures désactivées dans le code d'apprentissage pour que `!=` reste `!=`.
- **Mathématiques** : KaTeX. Les formes de tenseurs suivent toujours la même convention typographique : `x : (B, D_in)` en mono, avec les axes nommés.

### Schémas
- Un trait de 1,5 px, des têtes de flèche pleines, des étiquettes en Inter 12 px, et aucun dégradé.
- Les schémas Excalidraw de Simon gardent le style « main levée ». Les visualisations exactes ont un trait net, ce qui distingue d'un coup d'œil ce qui est **calculé** de ce qui est **dessiné**.

### Mouvement
- 150 à 250 ms, en `ease-out`, uniquement pour les changements d'état.
- L'animation pédagogique (propagation d'un gradient, par exemple) se fait **pas à pas, au contrôle de Simon**, jamais en lecture automatique.
- `prefers-reduced-motion` coupe toutes les animations non essentielles et met l'avatar en pose fixe.

## Ocelle, l'avatar tuteur

### Concept
Ocelle est un petit **capteur-agent** : un œil qui a appris à agir. Il incarne le sujet du mois, le passage de la perception à la prédiction puis à l'action. Ce n'est ni un humain, ni un robot humanoïde, ni un animal de mascotte. C'est un instrument devenu interlocuteur.

### Apparence
- **Corps** : un galet low-poly un peu aplati (icosaèdre subdivisé une fois, environ 80 faces), couleur `--surface`, arêtes ombrées en `--ink-2`.
- **Œil** : une seule grande lentille qui occupe 55 % de la face avant. La pupille est un **diaphragme à 6 lamelles** (d'où l'hexagone de la silhouette). L'iris, en sarcelle `--signal`, reflète une mire fine.
- **Mains** : deux petites **pinces à deux doigts** de part et d'autre, en vermillon `--grad`. C'est l'action, la couleur du gradient : on apprend en agissant.
- **Socle** : une ombre portée elliptique, sans pieds. Il flotte d'un millimètre, comme un drone de labo.

### Silhouette reconnaissable à 16–24 px
Un **cercle avec un hexagone central et deux crochets latéraux** : `⊂(⬡)⊃`. C'est cette forme qui sert de favicon et d'icône repliée. Elle reste lisible en monochrome.

### États expressifs (pilotés par l'application, pas par le LLM)
| État | Diaphragme | Pinces | Quand |
|---|---|---|---|
| repos | ouvert à 60 % | baissées | panneau ouvert, rien en cours |
| écoute | grand ouvert | levées, ouvertes | Simon écrit |
| réflexion | les lamelles tournent lentement | une pince « tape » | le LLM génère |
| question | se ferme en point, l'œil s'incline de 10° | une pince pointe vers le texte | Ocelle pose une question |
| indice | pulsation ocre unique | une pince tend « quelque chose » | une aide de niveau ≥ 2 est donnée |
| preuve | anneau `--ok` autour de l'iris, 1 s | se referment, satisfaites | un check passe ou une maîtrise progresse |
| hors ligne | lamelles fermées, grisé | rangées | Ollama indisponible : le chat affiche l'explication |

Les états ne sont **jamais** les seuls porteurs d'information. Chaque changement s'accompagne d'un texte dans le chat (« Ocelle pose une question »).

### Version 1 (dès le module 1, décision de Simon)
- **Rendu** : react-three-fiber avec une **géométrie procédurale générée en code** (galet, diaphragme, pinces). Aucun asset à télécharger : moins de 20 Ko de code en plus de three.js.
- **Coût** : le canvas fait 96 à 128 px, avec `frameloop="demand"` (rendu seulement lors d'un changement d'état) et un DPR plafonné à 1,5.
- **Chargement** : en différé (`React.lazy`), après le premier affichage. Pendant le chargement, ou si WebGL est absent, la silhouette SVG `⊂(⬡)⊃` le remplace avec les mêmes états en 2D.
- **Interrupteur** : « Avatar 3D : activé / icône / masqué », enregistré localement.

### Versions suivantes (après le module 1, si les 80/20 le permettent)
- **v2** : des animations interpolées entre états (ressorts), un suivi du curseur par l'œil (désactivable) et un léger rebond lors d'une preuve.
- **v3** : la voix, avec reconnaissance vocale locale (whisper.cpp) et synthèse vocale locale (synthèse macOS ou Piper), plus un indicateur visuel de parole sur le diaphragme. Elle reste désactivée par défaut, et le texte reste la source de vérité.
- **v4** : Ocelle « agit » dans le projet fil rouge, comme un avatar de l'agent dans l'environnement 2D. Il fait le lien entre le tuteur et le sujet d'étude.

## v4 — Chouette, immersion (10/10/2026)
**Identité.** Le projet s'appelle **Chouette**. La mascotte et la tutrice sont une petite chevêche duveteuse : un animal de la vision (yeux frontaux, vision binoculaire et nocturne). Elle est rendue dans Blender (`avatar/build_chouette.py`) avec 7 expressions ; les yeux fermés sont dessinés en trait de peluche, plus 3 boucles animées. Elle n'apparaît qu'aux moments clés : accueil, dock de question, check réussi ou raté.

**Palette resserrée.**
- Papier et bleu ciel dominants.
- **Ocre-jaune** des yeux de la chouette (`--owl`) en accent d'action.
- **Nuit** (`--night`) pour les surfaces immersives : navigation, dock, Studio, section « méthode ».
- Les 8 couleurs de thème ne servent plus qu'aux scènes et aux repères de thème.

**Mouvement** (`web/src/motion/`), repris du code de podiumautomation.com :
- Lenis synchronisé sur le ticker GSAP ;
- révélations ligne par ligne (SplitText), en bloc ou en cascade, déclenchées par IntersectionObserver ;
- sections « takeover » et ouvertures en clip-path (ScrollTrigger, mode scrub) ;
- View Transitions entre les pages ;
- tout est désactivé si `prefers-reduced-motion`.

**Navigation.** Une pilule noire flottante qui se rétracte au défilement, avec une barre de progression de lecture en dégradé ciel → ocre.

**Scènes de thème** (`web/src/scenes/ThemeScene.tsx`). Un dessin technique au trait sur canvas, qui illustre réellement le mécanisme :
- descente de gradient sur un paysage de perte ;
- noyau de convolution qui balaie une image ;
- attention entre tokens ;
- débruitage ;
- liaisons CLIP ;
- agent RL dans une grille ;
- trajectoire prédite sur un relief topographique (Abatable) ;
- bras robot en cinématique inverse.

Elles sont présentées dans des cadres à coins pixel.

**Mode Studio** (`web/src/studio/`). Vidéo, schéma ou notebook s'ouvrent en plein écran depuis leur position (clip-path) sur fond nuit, avec des coins ocre et Échap pour sortir. L'élément reste le même, donc son état est conservé.
- **Vidéo :** API IFrame YouTube, timeline limitée à l'extrait, question avant puis après, notes.
- **Schéma :** Excalidraw en thème sombre, chrono « de mémoire » de 5 min.
- **Notebook :** mode focus.

**Chat** (`web/src/chouette/`). Une barre de commande sombre en bas au centre (⌘J), qui s'ouvre en panneau :
- réponses en cartes Réponse / Pourquoi / Exemple / Piège, révélées pendant le streaming ;
- badge « corrigé vérifié » ou « générée · non vérifiée » ;
- actions Redis-le / Variante / Retenir ;
- pastille de sélection de texte « Expliquer · Exemple · Pas à pas ».
