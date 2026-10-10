# 04 — Choix techniques

Contraintes réelles : Mac M4 avec 24 Go de RAM, **18 Go de disque libres**, usage personnel et local, confidentialité (aucun cloud nécessaire), budget nul, et une construction de la plateforme limitée à 20 % du temps. Versions vérifiées le 09/10/2026 (`npm view`, `uv python list`).

## Vue d'ensemble
```
navigateur ── Vite + React 19 + TS ──┐
                                     │ HTTP / WebSocket (127.0.0.1 uniquement)
                          FastAPI (Python 3.13, uv) ── SQLite (data/saccade.db)
                             │            │                 │
                   jupyter_client     Ollama (local)     content/ + workspace/ (fichiers, git)
                   → ipykernel dans un PROCESSUS séparé,
                     venv dédié kernel/.venv (numpy, matplotlib, torch MPS)
```

## Premier mois : choix et motifs
| Brique | Choix | Pourquoi | Opérationnel en v1 ? |
|---|---|---|---|
| **Front** | Vite 8 + React 19 + TypeScript + react-router | Écosystème des briques retenues (Excalidraw, R3F, React Flow), démarrage instantané | oui |
| **Rendu cours** | react-markdown 10 + remark-directive + remark-math + KaTeX 0.19 | Le contenu reste du Markdown lisible ; les directives `:::viz` / `:::predict` montent des composants React | oui |
| **Back** | FastAPI + SQLite (sqlite3 standard) | Python est déjà requis pour les noyaux, d'où un seul langage serveur ; SQLite se sauvegarde par simple copie de fichier | oui |
| **Notebooks** | Format `.ipynb` (nbformat), éditeur CodeMirror 6 par cellule, exécution via `jupyter_client` sur un `ipykernel` local | Un vrai Python avec numpy et torch, et des fichiers ouvrables dans Jupyter/VS Code | oui |
| **Isolation du noyau** | Processus séparé, venv dédié, `cwd=workspace/`, timeout par cellule (interruption puis kill), garde-fou mémoire `psutil` (RSS > 6 Go → kill), serveur lié à 127.0.0.1 | macOS ignore `RLIMIT_AS`, d'où un watchdog. Le noyau n'est **pas** un bac à sable contre du code malveillant : c'est le code de Simon, en local. Il faudra un conteneur (Colima/Docker) si un jour l'exécution devient distante | oui |
| **Repli notebooks** | `uv run --project kernel jupyter lab workspace/notebooks` | Documenté, affiché par l'interface quand le noyau est indisponible | oui |
| **Checks d'exercices** | Module `saccade_checks` importé dans le notebook : comparaison au gradient numérique, aux formes, à PyTorch comme oracle | Il vérifie un comportement sans contenir de solution ; son résultat est renvoyé en JSON et enregistré comme tentative | oui |
| **Visualisations exactes** | Composants React + SVG, calculs en TS | Un graphe de calcul de 10 à 30 nœuds n'a besoin ni de D3 ni d'un canvas | oui (graphe de calcul) |
| **Schémas libres** | `@excalidraw/excalidraw` 0.18.1 (MIT, peer React 17–19), chargé en différé | Composant React officiel avec `exportToSvg`/`exportToBlob` et sérialisation JSON de la scène | semaine 1 (J6) |
| **Carte** | `@xyflow/react` 12 (MIT) + disposition dagre | Nœuds React personnalisés et navigation au clavier ; vue liste en alternative | v1 simple, enrichie en semaine 2 |
| **Tuteur** | Ollama (`qwen2.5` déjà installé, `mistral` en secours), en streaming. La pédagogie est une **machine à états serveur** (échelle d'aide, plafond, exigence de tentative), et le LLM ne fait que formuler | Aucun coût, privé. Un modèle local de 7B est fragile en raisonnement : on lui donne le contexte exact (cellule, sortie réelle du check, étiquettes d'erreur), jamais la solution | oui (texte) |
| **Avatar** | three 0.186 + @react-three/fiber 9 + drei 10, géométrie procédurale, `frameloop="demand"`, chargé en différé, repli SVG | La décision de Simon impose la 3D dès la v1. Ce choix la garde légère et non bloquante | oui (états de base) |
| **Polices** | @fontsource (auto-hébergées) | Fonctionne hors ligne et sur une connexion lente | oui |
| **Tests** | Vitest (front), pytest (back et checks), Playwright (parcours) | Ce sont les code nodes du graphe de développement | oui |

## Écartés pour le premier mois, avec la raison
- **Pyodide** : tout tourne en local et le noyau est déjà un vrai Python. Un second chemin d'exécution double le coût de maintenance, pour environ 10 Mo de téléchargement. À reconsidérer si Saccade doit tourner sans backend (version hébergée statique).
- **JupyterLab embarqué en iframe** : lourd, avec un style incohérent et peu de contrôle sur l'ordre prédiction → exécution. Il reste le *repli*.
- **Base de données graphe (Neo4j)** : environ 150 concepts tiennent dans des fichiers et un objet en mémoire.
- **Authentification** : application mono-utilisateur liée à 127.0.0.1.
- **Voix** : prévue en v3 de l'avatar, désactivée par défaut.

## Améliorations futures (après le mois)
- Exécution distante ou GPU (Modal, RunPod ou serveur personnel) pour la diffusion et les VLA, à travers la même interface de noyau.
- Révisions FSRS à la place de J+1/J+3/J+7.
- Avatar v2/v3 (animations, voix locale).
- Synchronisation `workspace/` vers un dépôt privé.
- Version hébergée statique avec Pyodide pour les modules légers.
