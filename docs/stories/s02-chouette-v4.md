# S02 — Chouette v4 : réponses à la demande, immersion, programme complet (10/10/2026)

Plan : `~/.claude/plans/snazzy-singing-nebula.md`. Décisions : `docs/07-decisions.md` (pivot du 10/10).

## Gate
| UNIT | VERDICT | REASON | EVIDENCE | SCOPE |
|---|---|---|---|---|
| Tuteur : réponses directes (3 modes), corrigés + BM25, Redis, Variante, cartes | accepté | répond sans refus ; badge « vérifié » seulement si un corrigé s'applique ; la réponse d'une variante est calculée par le serveur | `server/tests/test_api.py` (13 verts) ; essai réel avec qwen2.5:7b (corrigé trouvé pour `nb-01-micrograd#c4-1`, variante juste après correction de la substitution) | `server/saccade/{tutor,retrieval,app,db,reviews,content}.py` |
| Corrigés du module 1 | accepté | les 7 corrigés passent les vrais checks | `kernel/tests/test_solutions.py` (6 verts, entraînement compris) | `content/solutions/m01-backprop/` |
| Prédiction facultative | accepté | plus de 409 ; trace « sans prédiction » conservée | tests serveur et e2e (« Voir directement », « lu sans prédiction ») | `app.py`, `Learn.tsx`, `Notebook.tsx` |
| Identité Chouette + mascotte | accepté | 7 expressions + 2 boucles animées, yeux fermés dessinés (pas de « lunettes ») | planche-contact vérifiée ; rendus dans `avatar/renders/owl/` | `avatar/build_chouette.py`, `web/public/avatar/owl/` |
| Socle de mouvement, navigation en pilule, dock de chat | accepté | — | vérification visuelle dans Chrome ; e2e (dock hors ligne explicite) | `web/src/{motion,chouette}/`, `styles/v4.css` |
| Programme complet (8 thèmes, 45 chapitres, 146 leçons) | accepté | les 6 leçons disponibles pointent vers les sections réelles de m01 ; les autres sont « bientôt », rien n'est inventé | `/api/curriculum` ; page Parcours vérifiée | `content/curriculum.yaml`, `Curriculum.tsx` |
| Scènes de thème, cockpit d'accueil | accepté | — | vérification visuelle des 8 scènes | `web/src/scenes/`, `Home.tsx` |
| Mode Studio (vidéo, schéma, notebook) | accepté | état conservé ; Échap ; aucun plantage à la fermeture | e2e (ouverture puis fermeture d'une vidéo, pas d'erreur) | `web/src/studio/`, `VideoClip.tsx`, `Diagrams.tsx`, `Notebook.tsx` |

## Bugs trouvés en route (corrigés)
- Vidéo : l'API YouTube remplaçait un nœud géré par React, ce qui faisait planter la fermeture. Appeler les méthodes du lecteur avant `onReady` levait aussi une erreur.
- Markdown non mémoïsé : chaque changement d'humeur de Chouette démontait les visualisations embarquées, qui repartaient à l'étape 0.
- Bulle de Chouette : elle captait le clic destiné au contenu situé dessous.

## Pas fait dans cette tranche (prévu)
- Scrollytelling des leçons (visuel collant animé au fil du texte).
- Redécoupage de m01 en sections de 10 à 15 min.
- Rédaction de Ch0, Ch1 et Ch3.
- Mode sombre global.
