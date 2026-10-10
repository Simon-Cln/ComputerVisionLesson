# S03 — Direction « atelier » et réécriture des 140 leçons (11/10/2026)

Demande de Simon : header, logo et sections à la Podium ; footer marquant ; plus de brun (bleu, jaune doux `#ffec88`, gris foncé) ; leçons « on point et sans erreur ».

## Gate
| UNIT | VERDICT | REASON | EVIDENCE | SCOPE |
|---|---|---|---|---|
| Direction visuelle « atelier » | accepté | palette bleu / jaune / gris foncé, aucun brun ; héros, cartes empilées, différence, colonnes et pied de page à la Podium | captures Chrome de l'accueil, du parcours et d'une leçon (1512 px) ; typecheck vert | `web/src/styles/atelier.css` (remplace `renaissance.css`), `pages/Home.tsx`, `components/{SiteFooter,LineArt,Brand}.tsx` |
| Logo et mascotte | accepté | glyphe plein géométrique + chouette au trait (SVG), yeux selon l'humeur ; l'image 3D est abandonnée | captures (nav, dock, accueil, pied de page) | `components/Brand.tsx`, `chouette/Avatar.tsx`, `public/favicon-chouette.svg` |
| Nom | accepté | « Chouette » partout dans l'UI et les prompts du tuteur (la session de Codex avait remis « Saccade/Ocelle ») | e2e « Chouette est hors ligne » vert | `web/src/**`, `server/saccade/{tutor,app}.py` |
| 140 leçons réécrites | accepté | rédigées à la main, une source par fichier `content/lessons/src/*.md` ; le gabarit généré (sans contenu) est remplacé | `scripts/build_lessons.py` : 140 leçons assemblées | `content/lessons/` |
| Exactitude des exemples | accepté | chaque bloc `python` des leçons s'exécute, et ses `assert` vérifient les chiffres cités dans le texte | `kernel/tests/test_lessons.py` : 140 verts (~2 min 30) ; une dizaine d'erreurs de chiffres trouvées et corrigées en route | `kernel/tests/test_lessons.py` |
| Références | accepté | registre unique ; chaque identifiant arXiv est comparé au titre réel ; les annonces récentes (Genie 3, Gemini Robotics 2, SAM 3, V-JEPA 2, DINOv3) sont vérifiées sur la source | `python scripts/build_lessons.py --verify` : 94/94 | `scripts/build_lessons.py` |
| Code nodes | accepté | — | serveur 14 verts ; noyau 16 + 140 verts ; vitest 4 verts ; typecheck OK ; Playwright 1 vert | — |

## Non vérifié
- Rendu mobile : la fenêtre Chrome d'automatisation ne descend pas sous ~1 200 px ; les media queries existent mais n'ont pas été vues.
- Les blocs « Le code complet, à lancer dans un notebook » (MNIST avec torchvision, MuJoCo) utilisent ```py et ne sont pas exécutés par les tests (dépendances absentes du noyau).

## Retiré
- `scripts/generate_lessons.py` (générateur de gabarits) : le relancer écraserait les leçons. Une copie est conservée hors du dépôt, dans le scratchpad de la session.
