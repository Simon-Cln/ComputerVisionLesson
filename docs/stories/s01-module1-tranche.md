# Story S01 — Module 1 « gradient et backprop », de bout en bout

**But** : rendre le module 1 utilisable de bout en bout, du cours jusqu'à la révision, avant J1.

## Gates (UNIT / VERDICT / REASON / EVIDENCE / SCOPE) — 09/10/2026

| UNIT | VERDICT | REASON | EVIDENCE | SCOPE |
|---|---|---|---|---|
| Checks `saccade_checks` | ACCEPT | Acceptent un moteur correct (délégué à torch.autograd), rejettent les moteurs bogués avec étiquettes | `kernel: pytest` 10/10 ; moteur 01b : échec `backward-order-or-local` + `tanh-derivative`, vert après exactement 3 corrections (vérifié en mémoire, non enregistré) | `kernel/` |
| Serveur (contenu, gate, noyau, maîtrise, révisions, tuteur) | ACCEPT | Machine à états conforme à docs/06 ; exécution réelle dans un processus séparé (IPC) | `server: pytest` 8/8 ; PID noyau ≠ PID serveur ; timeout 10 s → interruption, noyau vivant | `server/` |
| Front (cours, viz, notebook, Ocelle, carte, maîtrise) | ACCEPT | Typecheck, tests de la viz (gradients = numérique), revue visuelle clair/sombre | `vitest` 4/4 ; captures Chrome ; console sans erreur après correctif setState | `web/src` |
| Parcours E2E | ACCEPT | Prédiction → viz → notebook (gate 409 puis exécution réelle) → check vert → « aidé » → révisions → tuteur hors ligne explicite | `playwright` 1/1 (données jetables) | `web/e2e` |
| Gate de frontière | ACCEPT | Aucune cellule TODO remplie ; aucune implémentation de référence du mécanisme dans le dépôt (hors notebook verrouillé, autorisé par CLAUDE.md) | `test_template_has_no_filled_todo_cells` | `content/notebooks` |

## Arêtes d'apprentissage (règles ajoutées)
- `Path.resolve()` sur un python de venv suit le lien symbolique vers le Python système : utiliser `absolute()`.
- Sockets IPC : chemin court obligatoire (~104 caractères max) → `/tmp/saccade-<uid>`.
- Avatar 3D : vérifier la profondeur (z) des éléments de face par rapport à la surface du corps.
