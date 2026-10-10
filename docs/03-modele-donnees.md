# 03 — Modèle de données minimal

## Principe : trois lieux de stockage, tous exportables
| Lieu | Contenu | Format | Qui écrit |
|---|---|---|---|
| `content/` (git) | concepts, modules, sections, exercices, articles, vidéos, notes de pratique | Markdown + frontmatter YAML | agents (brouillon) → relu par Simon |
| `workspace/` (git, dépôt séparé possible) | notebooks de Simon, schémas, notes, fiches critiques | `.ipynb`, `.excalidraw`, `.md` | Simon |
| `data/saccade.db` | tentatives, exécutions, maîtrise, révisions, conversations | SQLite (export JSON via `saccade export`) | application |

Le contenu reste lisible sans l'application, et l'application peut être reconstruite à partir des fichiers.

## Contenu (fichiers)

### Concept — `content/concepts/<id>.md`
```yaml
id: backprop
title: Rétropropagation
kind: concept            # concept | architecture | use_case | tool
week: 1
summary: "Calcul de tous les ∂L/∂θ en une passe arrière sur le graphe de calcul."
edges:
  - {type: prerequisite, to: chain-rule}
  - {type: prerequisite, to: computational-graph}
  - {type: implemented_in, to: nb-01-micrograd}
  - {type: used_by, to: sgd}
  - {type: shown_in, to: paper-rumelhart-1986}
practice:                # « Pratique actuelle », toujours daté
  - claim: "Les frameworks utilisent l'AD en mode inverse sur un graphe dynamique (PyTorch) ou par transformation de fonctions (JAX)."
    as_of: 2026-10
    scope: "entraînement de réseaux, perte scalaire"
    sources: [pytorch-autograd-docs, baydin-2018]
    would_change_if: "…"
```

### Module et section — `content/modules/<id>/module.md` et `NN-<slug>.md`
- **Module** : `id`, `title`, `day`, `goal` (vérifiable), `prerequisites[]`, `estimated_hours`, `notebook`, `papers[]`, `videos[]`, `transfer_problem`.
- **Section** : un corps Markdown contenant des directives :
  - `:::predict{id}` ;
  - `:::viz{component props}` ;
  - `:::video{id}` ;
  - `:::exercise{id}` ;
  - `:::practice{concept}`.

### Exercice — dans le frontmatter du module ou dans `exercises.yaml`
```yaml
id: ex-01-fanout
concept: backprop
kind: debug              # predict | derive | code | debug | explain | transfer | shape
level: 5                 # 1 reconnaître · 2 calculer · 3 dériver · 4 coder · 5 déboguer · 6 transférer
prompt: "…"
check: notebook:nb-01-micrograd#check_fanout   # ou: rubric (évalué par Simon + Ocelle)
hints: ["question", "indice conceptuel", "exemple partiel"]   # la solution n'est jamais ici
error_tags: [grad-accumulation]
variant_of: null         # pour les variantes « refait seul »
```

### Article — `content/papers/<id>.md`
- **Champs** : `id`, `title`, `authors[]`, `date`, `venue`, `url`, `arxiv|doi`, `verified_on` (date à laquelle la référence a été vérifiée), `concepts[]`, `role` (central | lecture rapide | historique), `repro_cost`.
- **Affirmations** : `claims[]: {text, status: authors|independent|my_repro|open, evidence}`.
- **Corps** : hypothèse, idée, méthode, données, baselines, métriques, résultats, limites, plus les trois questions critiques, à remplir par Simon.

### Vidéo — `content/videos/<id>.yaml`
`youtube_id`, `title`, `creator`, `url`, `start_s`, `end_s`, `why`, `question_before`, `question_after`, `section`, `sync[]: {t, anchor}`, `text_alternative` (lien vers une section).

## Données utilisateur (SQLite)
```
attempt(id, exercise_id, concept_id, started_at, ended_at, kind,
        prediction TEXT, answer TEXT, code_ref TEXT,         -- code_ref = notebook@version#cell
        result ENUM(pass, fail, partial, self_assessed),
        evidence JSON,                                       -- sortie réelle du check, jamais générée
        help_level_max INT,                                  -- 0..3
        error_tags JSON)

notebook_version(id, notebook_path, sha256, created_at, reason)   -- instantané lors d'un check passé ou d'une sauvegarde manuelle
run(id, notebook_path, cell_id, started_at, duration_ms, status ENUM(ok,error,timeout,killed), output_digest)

mastery(concept_id PK, state ENUM(unseen,seen,helped,solo,transferred,review),
        evidence_attempt_id, updated_at)
mastery_event(id, concept_id, from_state, to_state, attempt_id, at)
review(id, concept_id, due_on DATE, kind ENUM(d1,d3,d7,extra), done_attempt_id NULL)

prediction(id, context_ref, text, created_at, revealed_at)        -- écrite AVANT de voir la suite
tutor_turn(id, session_id, context_ref, role ENUM(user,tutor), mode, help_level, text, at)
day_log(day INT, date, learn_minutes, build_minutes, notes)
diagram(id, path, kind ENUM(free, annotation), target_viz NULL, updated_at)
```

## Invariants
- `mastery.state` ne change **que** par un `mastery_event` lié à une `attempt`. Il n'existe aucune autre voie (pas de bouton « marquer comme compris »).
- `attempt.evidence` provient d'une exécution réelle (`run`) ou d'une auto-évaluation explicitement marquée `self_assessed`.
- `prediction.created_at < prediction.revealed_at` : la prédiction est figée avant que la suite soit révélée.
- **Export** : `saccade export` produit `export/<date>/` avec le JSON de toutes les tables, en plus de `content/` et `workspace/` tels quels.
