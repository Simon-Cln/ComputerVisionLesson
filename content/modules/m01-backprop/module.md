---
id: m01-backprop
title: Gradient et rétropropagation
track: fondations
order: 1

estimated_hours: 5.5
pitch: "Comment un réseau de neurones apprend-il ? En mesurant, pour chacun de ses millions de réglages, dans quel sens le tourner pour se tromper un peu moins."
overview: |
  Un réseau de neurones, c'est une grande formule remplie de **réglages** (les poids). Apprendre, c'est ajuster ces réglages pour que la formule se trompe de moins en moins sur des exemples.

  Pour savoir dans quel sens tourner chaque réglage, on calcule son **gradient** : de combien l'erreur change si on le pousse d'un tout petit peu. Essayer les réglages un par un serait exact… mais des millions de fois trop lent.

  La **rétropropagation** calcule *tous* ces gradients d'un coup, en parcourant le calcul de la fin vers le début. C'est le moteur caché derrière tout le deep learning, de la reconnaissance d'images aux robots. Dans cette leçon, tu vas construire ce moteur toi-même, en Python, à partir de zéro.
you_will:
  - {kind: cours, title: "Comprendre le problème", text: "Pourquoi on ne peut pas « tester chaque réglage », et comment un graphe de calcul résout le problème."}
  - {kind: schema, title: "Voir les gradients circuler", text: "Avancer pas à pas dans un graphe interactif, puis le redessiner de mémoire dans l'atelier."}
  - {kind: notebook, title: "Coder ton moteur", text: "Écrire une mini-version de PyTorch, vérifiée automatiquement sur 70 formules tirées au hasard."}
  - {kind: notebook, title: "Entraîner et casser", text: "Faire apprendre un petit réseau à séparer deux nuages de points, puis observer ce qui se passe quand on change un réglage."}
  - {kind: transfert, title: "Viser avec la physique", text: "Réutiliser ton moteur pour régler l'angle d'un tir et toucher une cible : différencier à travers une simulation, comme un robot."}
outcomes:
  - "Expliquer avec tes mots ce qu'est un gradient et pourquoi la rétropropagation est rapide."
  - "Calculer à la main les gradients d'un petit calcul, y compris quand une variable sert plusieurs fois."
  - "Coder un moteur d'autodifférentiation qui fonctionne, et savoir le déboguer."
  - "Comprendre ce que fait PyTorch quand tu écris loss.backward()."
level: "Débutant en deep learning · à l'aise en Python"
goal: "Écrire un moteur d'autodiff scalaire qui passe un gradient check sur 70 expressions, entraîner un MLP avec, puis différencier une simulation physique pour optimiser une action."
entry_question: "Un réseau a 10⁶ paramètres. Combien d'évaluations de la fonction faut-il pour obtenir tous ses gradients ?"
prerequisites:
  - "Dérivée d'une fonction d'une variable (rappel en section 2)"
  - "Règle de la chaîne (rappel en section 2)"
  - "Classes Python et méthodes spéciales (__add__, __mul__)"
learned: "Les poids et biais du MLP. Fixés : données, architecture, taux d'apprentissage, nombre de pas."
sections:
  - 01-differences-finies.md
  - 02-graphe-de-calcul.md
  - 03-passe-arriere.md
  - 04-fonctions-elementaires.md
  - 05-neurone-mlp.md
  - 06-pratique-actuelle.md
notebooks:
  - id: nb-01-micrograd
    title: "01 — micrograd from scratch"
    template: 01_micrograd.ipynb
    minutes: 240
  - id: nb-01b-debug
    title: "01b — moteur cassé (débogage)"
    template: locked/01b_debug.ipynb
    locked_until: check_backward
    minutes: 30
checks:
  check_num_grad: {exercise: ex-num-grad, concepts: [numerical-derivative], notebook: nb-01-micrograd, cells: [c1-2], kind: main, label: "Notebook 1 — différences finies"}
  check_forward: {exercise: ex-forward, concepts: [computational-graph], notebook: nb-01-micrograd, cells: [c2-1], kind: main, label: "Notebook 2 — Value (forward)"}
  check_local_grads: {exercise: ex-local-grads, concepts: [chain-rule], notebook: nb-01-micrograd, cells: [c3-1], kind: main, label: "Notebook 3 — dérivées locales"}
  check_backward: {exercise: ex-backward, concepts: [backprop], notebook: nb-01-micrograd, cells: [c4-1], kind: main, unlocks: nb-01b-debug, label: "Notebook 4 — passe arrière (70 expressions)"}
  check_mlp_grads: {exercise: ex-mlp, concepts: [mlp], notebook: nb-01-micrograd, cells: [c5-1], kind: main, label: "Notebook 5 — MLP"}
  check_training: {exercise: ex-training, concepts: [training-loop], notebook: nb-01-micrograd, cells: [c6-1], kind: main, label: "Notebook 6 — entraînement + ablations"}
  check_transfer: {exercise: ex-transfer, concepts: [backprop, chain-rule, computational-graph], notebook: nb-01-micrograd, cells: [c9-1], kind: transfer, label: "Notebook 9 — transfert : physique différentiable"}
exercises:
  - id: ex-rev-fanout
    concept: backprop
    kind: calculate
    level: 2
    generator: fanout_derivative
  - id: ex-rev-debug
    concept: backprop
    kind: debug
    level: 5
    prompt: "Ton gradient check passe sur `a*b` mais échoue sur `a*a`. Donne (1) ton hypothèse la plus probable, (2) une expérience minimale qui pourrait la RÉFUTER, (3) la correction."
    rubric:
      - "L'hypothèse nomme l'accumulation (+=) lors d'un fan-out, ou une autre cause précise"
      - "L'expérience isole un seul facteur (ex. b = a + a, attendu 2)"
      - "La correction est justifiée par la règle de la chaîne multivariée (somme sur les chemins)"
  - id: ex-rev-memory
    concept: backprop
    kind: explain
    level: 4
    prompt: "Sans rien relire, en 10 minutes : réécris backward() (pseudo-code) et explique pourquoi son coût ne dépend pas du nombre de paramètres comme les différences finies."
    rubric:
      - "Tri topologique (ou ordre équivalent) avant la propagation"
      - "Graine : gradient de la sortie = 1"
      - "Parcours dans l'ordre inverse, accumulation +="
      - "Coût : chaque arête visitée une fois ≈ petit multiple du forward"
  - id: ex-rev-local
    concept: chain-rule
    kind: derive
    level: 3
    prompt: "Sans support : écris la dérivée locale de tanh en fonction de sa sortie, celle de a**k, et dis ce que chaque nœud doit garder du forward."
    rubric:
      - "tanh' = 1 − out²"
      - "(a**k)' = k·a**(k−1)"
      - "Identifie ce qui est stocké (entrées ou sortie) et pourquoi"
reviews:
  - {kind: d1, exercise: ex-rev-fanout, concepts: [backprop]}
  - {kind: d3, exercise: ex-rev-debug, concepts: [backprop]}
  - {kind: d7, exercise: ex-rev-memory, concepts: [backprop]}
  - {kind: d1, exercise: ex-rev-local, concepts: [chain-rule]}
  - {kind: d3, exercise: ex-rev-fanout, concepts: [computational-graph]}
  - {kind: d1, exercise: ex-rev-local, concepts: [numerical-derivative, mlp, training-loop]}
restitution:
  prompt: "Sans aide et sans relire : (1) écris backward() en ≤ 10 lignes de pseudo-code ; (2) énonce la règle qui justifie l'accumulation ; (3) explique pourquoi la passe arrière coûte un petit multiple du forward."
  checklist:
    topo: "J'ai un ordre de parcours qui garantit qu'un nœud propage après tous ses consommateurs"
    seed: "J'initialise le gradient de la sortie à 1"
    accumulate: "J'accumule (+=) et je sais dire pourquoi (somme sur les chemins)"
    cost: "J'explique le coût sans invoquer le nombre de paramètres"
papers: [baydin-2018, rumelhart-1986, chen-2016]
videos: [km-numderiv, km-fanout, km-torch, b3-backprop-calculus]
---
Ce module part d'une question d'ingénieur — **combien coûte un gradient ?** — et finit par une question de robotique : **peut-on optimiser une action en différenciant à travers la physique ?** Entre les deux, tu écris toi-même le moteur.
