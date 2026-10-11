# S04 — Accueil sans schémas, chat en feuille (11/10/2026)

Plan : `~/.claude/plans/snazzy-singing-nebula.md`. Demande de Simon : les schémas et l'UI du chat faisaient « générés » (boîtes-flèches, cartes imbriquées, bordures latérales colorées, pastilles, trop de couleurs).

## Gate
| UNIT | VERDICT | REASON | EVIDENCE | SCOPE |
|---|---|---|---|---|
| Règle du parcours (header) | accepté | remplace l'équation jouable, que Simon a jugée étrangère au site : un trait par leçon, jaune si lue, titre au survol, clic pour ouvrir | e2e (146 traits, titre affiché au focus, Entrée ouvre la leçon) ; capture | `web/src/home/PathRuler.tsx` |
| Trois fragments réels | accepté | données de Simon si elles existent, sinon « exemple » affiché ; aucun corrigé sur l'accueil | `GET /api/tutor/last` exclut les échanges sur cellule (test serveur) ; captures | `web/src/home/Fragments.tsx`, `server/saccade/app.py` |
| Chat : feuille qui grandit | accepté | trois tailles animées par ressort (Motion), voile, coins « pixel », Échap | captures des trois états ; e2e (ouverture, hors ligne explicite, Échap) | `web/src/chouette/CommandBar.tsx`, `styles/atelier.css` |
| Réponse en document | accepté | étiquettes en marge, filets, plus d'encadrés ni de bordures latérales ; un seul accent | capture d'une vraie réponse de qwen | `web/src/chouette/AnswerCard.tsx` |
| Trace des étapes | accepté | étapes réelles émises par le serveur, durées mesurées, une ligne dépliable | test serveur (ordre des outils, échec hors ligne) | `server/saccade/{app,tutor}.py`, `chouette/Thinking.tsx` |
| Une barre, trois gestes | accepté | Question / Redis / Variante dans la même saisie ; verdicts dans le fil | essai réel : reformulation jugée, carte créée, variante générée | `web/src/lib/chouette.tsx` |
| Ancrage au passage | implémenté, **non vérifié à l'écran** | la citation mémorise la page et le texte ; un clic y ramène | typecheck seulement | `chouette/{SelectionAsk,AnswerCard}.tsx` |
| `/api/cards` | corrigé | renvoyait 500 (double décodage JSON) ; découvert en branchant les fragments | nouveau test serveur | `server/saccade/app.py` |

## Non vérifié
- Les animations elles-mêmes (ressort de la feuille, fondu du texte) : l'onglet d'automatisation fige `requestAnimationFrame`. Seuls les états finaux ont été vus.
- Le retour au passage par clic sur une citation.

## Données de test laissées dans `data/`
Mes essais ont écrit dans la base de Simon : des échanges avec le tuteur et **une carte de révision** (« Pourquoi un pas trop grand fait-il diverger ? », reformulation comprise). Rien n'a été supprimé : c'est à Simon de décider.
