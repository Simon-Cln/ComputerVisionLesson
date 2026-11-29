"""Recherche BM25 (Python pur) sur le contenu versionné : sections de cours, notions et corrigés.

Sert à ancrer les réponses de la chouette : si un corrigé vérifié correspond à la question ou au contexte,
il est injecté dans le prompt et la réponse porte le badge « corrigé vérifié ». Sinon la réponse est
marquée « générée, non vérifiée ».
"""

from __future__ import annotations

import math
import re
import unicodedata
from collections import Counter
from dataclasses import dataclass

STOP = set("""
a au aux avec ce ces cet cette d de des du elle en est et eux il ils je la le les leur lui ma mais me mes moi mon ne
nos notre nous on ou par pas pour qu que qui sa se ses son sur ta te tes toi ton tu un une vos votre vous y c l j m n s t
ça cela comme dans donc est-ce quoi quel quelle quels quelles comment pourquoi faut il-y est fait faire être avoir plus
the of and to in is it for on with as be this that
""".split())


def tokens(text: str) -> list[str]:
    t = unicodedata.normalize("NFD", text.lower())
    t = "".join(ch for ch in t if unicodedata.category(ch) != "Mn")
    out = []
    for w in re.findall(r"[a-z0-9_]+", t):
        if w in STOP or len(w) < 2:
            continue
        # racinisation minimale : pluriels français/anglais
        if len(w) > 4 and w.endswith("s"):
            w = w[:-1]
        out.append(w)
    return out


@dataclass
class Doc:
    id: str
    kind: str            # section | concept | solution
    title: str
    text: str
    meta: dict


class Index:
    def __init__(self, docs: list[Doc], k1: float = 1.4, b: float = 0.75):
        self.docs, self.k1, self.b = docs, k1, b
        self.tf = [Counter(tokens(d.title + " " + d.title + " " + d.text)) for d in docs]
        self.len = [sum(c.values()) for c in self.tf]
        self.avg = (sum(self.len) / len(self.len)) if docs else 1.0
        df: Counter = Counter()
        for c in self.tf:
            df.update(c.keys())
        n = len(docs)
        self.idf = {w: math.log(1 + (n - f + 0.5) / (f + 0.5)) for w, f in df.items()}

    def search(self, query: str, k: int = 5, kinds: set[str] | None = None) -> list[tuple[float, Doc]]:
        q = tokens(query)
        scored = []
        for i, d in enumerate(self.docs):
            if kinds and d.kind not in kinds:
                continue
            tf, ln, s = self.tf[i], self.len[i], 0.0
            for w in q:
                f = tf.get(w)
                if f:
                    s += self.idf[w] * f * (self.k1 + 1) / (f + self.k1 * (1 - self.b + self.b * ln / self.avg))
            if s > 0:
                scored.append((s, d))
        scored.sort(key=lambda x: -x[0])
        return scored[:k]


def build_index(content) -> Index:
    docs: list[Doc] = []
    for mod in content.modules.values():
        for sec in mod.get("sections", []):
            docs.append(Doc(f"{mod['id']}/{sec['id']}", "section", sec.get("title", ""), sec.get("body", ""),
                            {"module": mod["id"]}))
    for c in content.concepts.values():
        docs.append(Doc(c["id"], "concept", c.get("title", c["id"]), c.get("body", ""), {}))
    for s in content.solutions.values():
        text = " ".join([s.get("question", ""), " ".join(s.get("keywords", [])), s.get("body", "")])
        docs.append(Doc(s["id"], "solution", s.get("title", s["id"]), text, s))
    return Index(docs)


# Un corrigé n'est retenu par la seule recherche textuelle que s'il ressort nettement.
SOLUTION_MIN_SCORE = 6.0


def find_solution(content, index: Index, question: str, context_ref: str) -> dict | None:
    """Corrigé vérifié applicable : d'abord par lien explicite avec le contexte, sinon par score BM25."""
    linked = [s for s in content.solutions.values() if _applies(s, context_ref)]
    if linked:
        if len(linked) == 1:
            return linked[0]
        ids = {s["id"] for s in linked}
        hits = [d for _, d in index.search(question, k=10, kinds={"solution"}) if d.id in ids]
        return content.solutions[hits[0].id] if hits else linked[0]
    hits = index.search(question, k=1, kinds={"solution"})
    if hits and hits[0][0] >= SOLUTION_MIN_SCORE:
        return content.solutions[hits[0][1].id]
    return None


def _applies(sol: dict, context_ref: str) -> bool:
    if not context_ref:
        return False
    for ref in sol.get("applies_to", []):
        if ref == context_ref or context_ref.endswith("#" + ref):
            return True
    return False
