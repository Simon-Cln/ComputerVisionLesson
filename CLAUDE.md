# VisionLab.ai (ex-Chouette, ex-Saccade) — règles pour les agents

Plateforme d'apprentissage CV / DL / Physical AI de Simon. Le nom affiché de la plateforme est **VisionLab.ai** et le tuteur s’appelle « la chouette » (décision de Simon du 12/10/2026, le logo chouette reste) ; les identifiants internes `saccade*` restent. La conception se trouve dans `docs/` (00 à 07) et les stories dans `docs/stories/`.

## Frontière (non négociable, révisée le 10/10/2026)
- Ne **jamais** remplir une cellule `# TODO(simon)` d'un notebook de Simon, ni pré-remplir les gabarits.
- Les **corrigés** sont autorisés uniquement dans `content/solutions/` (décision de Simon du 10/10). La chouette ne les sert **que sur demande**. Chaque corrigé porte `verified_by` et `verified_on`. Un corrigé de code doit passer le vrai check (`kernel/tests/test_solutions.py`). Aucune implémentation de référence ailleurs dans le dépôt.
- Les checks (`kernel/saccade_checks/`) vérifient un **comportement** : gradient numérique, oracle PyTorch, formes. Ils ne contiennent pas de solution réutilisable.
- Pour tester les checks, les implémentations de test **délèguent à torch.autograd** (cf. `server/tests/`). On ne réécrit jamais le mécanisme à la main.
- Les notebooks « cassés » (qui contiennent un moteur presque complet) restent dans `content/notebooks/locked/` et ne sont débloqués qu'après le check correspondant.

## Leçons
- Sources rédigées à la main dans `content/lessons/src/*.md`, assemblées par `python scripts/build_lessons.py` (`--verify` contrôle les identifiants arXiv). Ne jamais générer de leçon par LLM.
- Tout chiffre cité dans une leçon est vérifié par un `assert` dans un bloc ```python exécuté par `kernel/tests/test_lessons.py`. Code non exécutable : ```py.

## Honnêteté
- N'inventer ni résultat d'exécution, ni référence, ni progrès. Toute référence dans `content/papers/` porte `verified_on`.
- Une affirmation « pratique actuelle » indique une date, un périmètre, des sources et `would_change_if`.
- Distinguer dans l'UI et dans les messages ce qui est **opérationnel** de ce qui est **prévu** (`planned`).

## Graphe de développement
- Code nodes à faire passer avant de déclarer une story finie :
  - `cd web && npm run typecheck && npm test` ;
  - `cd server && uv run pytest` ;
  - `cd web && npx playwright test` ;
  - `cd kernel && .venv/bin/python -m pytest` (corrigés, checks, et code de chaque leçon).
- Gate : écrire dans la story `UNIT / VERDICT / REASON / EVIDENCE / SCOPE`. « Pas d'erreur » ne constitue pas une preuve.
- Maximum 3 tentatives de correction par unité, puis demander à Simon.
- Aucune opération irréversible sur `workspace/` ou `data/` sans accord explicite.

## Conventions
- UI en français, code et identifiants en anglais.
- Couleurs : sarcelle `--signal` pour le forward et les valeurs, vermillon `--grad` pour le backward et les gradients, partout.
- Serveur lié à 127.0.0.1 uniquement. Le code utilisateur ne s'exécute **que** dans le noyau séparé (`kernel/.venv`).
