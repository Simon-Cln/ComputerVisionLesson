"""Tuteur « la chouette » : répond directement quand on lui demande ; la mémorisation passe par « Redis → Rejoue ».

Règles codées ici (et non confiées au modèle) :
- trois modes choisis par Simon : réponse directe, pas à pas, juste un indice ; aucun refus, aucun plafond ;
- le niveau d'aide réellement donné est journalisé (tutor_turn.help_level) : la maîtrise reste honnête
  (une réponse lue compte comme « aidé », jamais comme « refait seul ») ;
- le contexte transmis au modèle ne contient que des faits réels (code de Simon, sortie réelle du check) ;
- si un corrigé vérifié s'applique, il est injecté et la réponse porte la source « verified » ;
  sinon la source est « generated » et l'UI l'affiche comme non vérifiée.
"""

from __future__ import annotations

import time
import ast
import json
import math
import operator
import random
import re
import sqlite3
from collections.abc import AsyncIterator

import httpx

from .db import now

# mode -> niveau d'aide journalisé (0 réservé aux tours sans aide : reformulation, variante)
MODES = {"indice": 1, "pas_a_pas": 2, "direct": 3}
LEVEL_NAMES = ["sans aide", "indice", "pas à pas", "réponse directe"]

ROLE_BY_CONTEXT = {
    "section": "professeur",
    "cell": "professeur",
    "review": "examinateur bienveillant",
    "paper": "lecteur critique",
    "video": "professeur",
    "diagram": "professeur",
    "today": "guide",
}

BASE_RULES = """Tu es la chouette, la tutrice de VisionLab.ai, un atelier d'apprentissage (Computer Vision, deep learning, Physical AI).
Tu parles français, tutoiement, phrases courtes et claires. Simon est ingénieur : précis, concret, jamais condescendant.
Simon veut des réponses : quand il pose une question, tu réponds vraiment, sans le renvoyer à lui-même.
Règles absolues :
- Tu n'inventes JAMAIS un résultat d'exécution : tu ne connais que les sorties fournies dans le CONTEXTE.
- Tu ne cites aucune référence (article, auteur, date, chiffre de benchmark) qui n'est pas dans le CONTEXTE ;
  si tu en évoques une de mémoire, écris « (référence non vérifiée) ».
- Si un CORRIGÉ VÉRIFIÉ est fourni, appuie-toi dessus en priorité et ne le contredis pas ; reprends son code et
  ses exemples tels quels plutôt que d'en inventer d'autres.
- Si tu n'es pas sûr, dis-le explicitement plutôt que d'affirmer.
- Formules en LaTeX entre $...$ ; code en blocs ```python.
"""

MODE_RULES = {
    "direct": """MODE RÉPONSE DIRECTE. Structure OBLIGATOIRE, avec exactement ces titres Markdown :
### Réponse
(2 à 3 phrases qui répondent pleinement.)
### Pourquoi
(le mécanisme, en quelques lignes.)
### Exemple
(un exemple chiffré ou un court bloc de code.)
### Piège
(l'erreur classique à éviter, une ou deux phrases.)""",
    "pas_a_pas": """MODE PAS À PAS. Explique en étapes numérotées (3 à 6), chacune courte, jusqu'à la réponse complète.
Termine par une ligne « **En une phrase :** … » qui résume.""",
    "indice": """MODE JUSTE UN INDICE. Donne UN indice précis (la notion ou l'étape à regarder), sans la réponse finale.
Deux à trois phrases au maximum. Termine par : « Demande la réponse directe si tu veux tout de suite la solution. »""",
}

ROLE_RULES = {
    "professeur": "Rôle : professeur. Pars du texte du cours ou de la cellule fournis.",
    "examinateur bienveillant": "Rôle : examinateur bienveillant. Simon révise : réponds, puis dis ce qu'il faudrait retenir.",
    "lecteur critique": "Rôle : lecteur critique. Distingue ce que les auteurs affirment de ce que les expériences montrent.",
    "guide": "Rôle : guide du parcours. Appuie-toi uniquement sur l'état de maîtrise fourni.",
}

RESTATE_PROMPT = """Tu es la chouette. Simon vient de lire une réponse et la redit avec ses mots.
Compare sa reformulation avec la réponse de référence. Réponds en JSON strict :
{"verdict": "juste" | "presque" | "à revoir", "manque": "<l'idée manquante ou fausse, une phrase, vide si rien>",
 "bravo": "<ce qu'il a bien dit, une phrase courte>"}
Sois exigeant sur le fond, indulgent sur la forme."""

VARIANT_PROMPT = """Tu es la chouette. À partir d'une question et de sa réponse, crée UNE variante courte :
même mécanisme, AUTRES valeurs numériques, réponse numérique unique.
Réponds en JSON strict :
{"template": "<énoncé où chaque valeur numérique est un repère {nom}, ex. : Si $L=(a\\\\cdot b)\\\\cdot f$ avec $a={a}$, $b={b}$, $f={f}$, que vaut $dL/da$ ?>",
 "values": {"<nom>": <nombre>, ...},
 "formula": "<expression Python de la réponse en fonction des noms, ex. b*f>",
 "method": "<la formule en notation lisible, ex. dL/da = b·f>"}
N'écris aucun résultat numérique : le serveur substitue les valeurs et calcule."""

OFFLINE = ("La chouette est hors ligne (Ollama injoignable ou modèle « {model} » absent : {exc}). "
           "Le cours, les notebooks et les checks fonctionnent sans moi. Pour me réveiller : `ollama serve`.")


class Tutor:
    def __init__(self, conn: sqlite3.Connection, ollama_url: str, model: str):
        self.conn, self.url, self.model = conn, ollama_url.rstrip("/"), model

    def note_attempt(self, context_ref: str) -> None:
        """Conservé pour compatibilité : les tentatives ne conditionnent plus l'aide."""

    def help_level_used(self, refs: list[str]) -> int:
        """Aide maximale effectivement donnée sur ces contextes (lue en base : preuve, pas mémoire)."""
        if not refs:
            return 0
        q = f"SELECT MAX(help_level) m FROM tutor_turn WHERE role='tutor' AND context_ref IN ({','.join('?' * len(refs))})"
        r = self.conn.execute(q, tuple(refs)).fetchone()
        return int(r["m"] or 0)

    @staticmethod
    def level(mode: str) -> int:
        return MODES.get(mode, MODES["direct"])

    # ------------------------------------------------------------ prompt
    @staticmethod
    def system_prompt(mode: str, role: str, context: dict, solution: dict | None = None) -> str:
        ctx = json.dumps(context, ensure_ascii=False, indent=1)[:6000]
        parts = [BASE_RULES, ROLE_RULES.get(role, ""), MODE_RULES.get(mode, MODE_RULES["direct"]),
                 "CONTEXTE (faits réels) :", ctx]
        if solution:
            parts += [f"CORRIGÉ VÉRIFIÉ ({solution.get('verified_by', 'vérifié')}) — « {solution.get('title', '')} » :",
                      solution.get("body", "")[:5000]]
        return "\n".join(parts)

    def history(self, session_id: str, limit: int = 8) -> list[dict]:
        rs = self.conn.execute("SELECT role, text FROM tutor_turn WHERE session_id=? ORDER BY id DESC LIMIT ?",
                               (session_id, limit)).fetchall()
        return [{"role": "assistant" if r["role"] == "tutor" else "user", "content": r["text"]} for r in reversed(rs)]

    def log(self, session_id, context_ref, role, mode, level, text) -> None:
        self.conn.execute("INSERT INTO tutor_turn(session_id,context_ref,role,mode,help_level,text,at) VALUES(?,?,?,?,?,?,?)",
                          (session_id, context_ref, role, mode, level, text, now()))

    async def available(self) -> bool:
        try:
            async with httpx.AsyncClient(timeout=2) as c:
                r = await c.get(f"{self.url}/api/tags")
                return r.status_code == 200 and any(m["name"] == self.model for m in r.json().get("models", []))
        except httpx.HTTPError:
            return False

    async def stream(self, *, session_id: str, context_ref: str, context_kind: str, context: dict,
                     message: str, mode: str, solution: dict | None = None,
                     trace: list[dict] | None = None) -> AsyncIterator[str]:
        role = ROLE_BY_CONTEXT.get(context_kind, "professeur")
        level = self.level(mode)
        self.log(session_id, context_ref, "user", mode, level, message)
        meta = {"type": "meta", "mode": mode, "level": level, "level_name": LEVEL_NAMES[level], "role": role,
                "source": "verified" if solution else "generated",
                "solution": {"id": solution["id"], "title": solution.get("title", ""),
                             "verified_by": solution.get("verified_by", ""),
                             "verified_on": str(solution.get("verified_on", ""))} if solution else None}
        for ev in trace or []:
            yield json.dumps(ev, ensure_ascii=False) + "\n"
        yield json.dumps(meta, ensure_ascii=False) + "\n"
        gen_step = {"type": "step", "id": "generer", "tool": "generer", "arg": self.model, "status": "running"}
        yield json.dumps(gen_step, ensure_ascii=False) + "\n"
        t_gen = time.perf_counter()
        messages = [{"role": "system", "content": self.system_prompt(mode, role, context, solution)}]
        messages += self.history(session_id)[:-1]  # le dernier tour user vient d'être loggé
        messages.append({"role": "user", "content": message})
        full = []
        try:
            async with httpx.AsyncClient(timeout=httpx.Timeout(180, connect=3)) as c:
                async with c.stream("POST", f"{self.url}/api/chat",
                                    json={"model": self.model, "messages": messages, "stream": True,
                                          "options": {"temperature": 0.2, "num_ctx": 8192}}) as r:
                    if r.status_code != 200:
                        raise httpx.HTTPError(f"Ollama HTTP {r.status_code}")
                    async for line in r.aiter_lines():
                        if not line:
                            continue
                        chunk = json.loads(line)
                        piece = chunk.get("message", {}).get("content", "")
                        if piece:
                            full.append(piece)
                            yield json.dumps({"type": "text", "text": piece}, ensure_ascii=False) + "\n"
                        if chunk.get("done"):
                            break
        except (httpx.HTTPError, OSError) as exc:
            yield json.dumps({**gen_step, "status": "error", "result": "modèle local injoignable"}, ensure_ascii=False) + "\n"
            yield json.dumps({"type": "offline", "text": OFFLINE.format(model=self.model, exc=exc)}, ensure_ascii=False) + "\n"
            yield json.dumps({"type": "done"}) + "\n"
            return
        self.log(session_id, context_ref, "tutor", mode, level, "".join(full))
        yield json.dumps({**gen_step, "status": "done", "ms": round((time.perf_counter() - t_gen) * 1000, 1),
                          "result": f"{len(full)} fragments reçus du modèle local"}, ensure_ascii=False) + "\n"
        yield json.dumps({"type": "done"}) + "\n"

    # ------------------------------------------------------------ Redis / Rejoue (réponses JSON courtes)
    async def _json(self, system: str, user: str) -> dict:
        async with httpx.AsyncClient(timeout=httpx.Timeout(120, connect=3)) as c:
            r = await c.post(f"{self.url}/api/chat", json={
                "model": self.model, "stream": False, "format": "json",
                "messages": [{"role": "system", "content": system}, {"role": "user", "content": user}],
                "options": {"temperature": 0.3, "num_ctx": 8192}})
            if r.status_code != 200:
                raise httpx.HTTPError(f"Ollama HTTP {r.status_code}")
            text = r.json().get("message", {}).get("content", "")
        m = re.search(r"\{.*\}", text, re.S)
        if not m:
            raise ValueError("réponse du modèle illisible")
        # LaTeX mal échappé (\frac lu comme \f + rac) : un antislash suivi de 2 lettres ou plus reste littéral
        raw = re.sub(r'(?<!\\)\\(?=[a-zA-Z]{2,})', r'\\\\', m.group(0))
        return json.loads(raw)

    async def restate(self, question: str, answer: str, restatement: str) -> dict:
        user = f"QUESTION :\n{question}\n\nRÉPONSE DE RÉFÉRENCE :\n{answer[:4000]}\n\nREFORMULATION DE SIMON :\n{restatement}"
        out = await self._json(RESTATE_PROMPT, user)
        verdict = out.get("verdict") if out.get("verdict") in ("juste", "presque", "à revoir") else "presque"
        return {"verdict": verdict, "manque": str(out.get("manque", ""))[:600], "bravo": str(out.get("bravo", ""))[:300]}

    async def variant(self, question: str, answer: str) -> dict:
        """La réponse attendue est CALCULÉE par le serveur (le 7B se trompe souvent en arithmétique)."""
        last: Exception | None = None
        for _ in range(2):
            out = await self._json(VARIANT_PROMPT, f"QUESTION :\n{question}\n\nRÉPONSE :\n{answer[:4000]}")
            try:
                base = {str(k): float(v) for k, v in dict(out["values"]).items()}
                formula = str(out["formula"])
                safe_eval(formula, base)  # la formule doit être valide avec les valeurs proposées
                values = _fresh_values(base, formula)
                value = safe_eval(formula, values)
                question_text = str(out["template"]).format(**{k: f"{v:g}" for k, v in values.items()})
                return {"question": question_text, "expected": value, "answer": f"{value:.6g}",
                        "method": str(out.get("method", "")), "expr": formula, "values": values, "source": "computed"}
            except (KeyError, IndexError, TypeError, ValueError, SyntaxError, ZeroDivisionError, OverflowError) as exc:
                last = exc
        raise ValueError(f"variante non calculable : {last}")


def _fresh_values(base: dict[str, float], formula: str, tries: int = 50) -> dict[str, float]:
    """Nouvelles valeurs tirées côté serveur (le modèle recopie souvent celles de l'énoncé)."""
    rng = random.Random()
    for _ in range(tries):
        vals = {}
        for k, v in base.items():
            if float(v).is_integer():
                choices = [x for x in range(-6, 7) if x not in (0, int(v))]
                vals[k] = float(rng.choice(choices))
            else:
                vals[k] = round(v * rng.uniform(0.4, 1.6) * rng.choice([-1, 1]), 2) or 0.5
        try:
            safe_eval(formula, vals)
            return vals
        except (ValueError, ZeroDivisionError, OverflowError):
            continue
    return base


_BIN = {ast.Add: operator.add, ast.Sub: operator.sub, ast.Mult: operator.mul, ast.Div: operator.truediv,
        ast.Pow: operator.pow}
_FUN = {"exp": math.exp, "tanh": math.tanh, "sqrt": math.sqrt, "log": math.log, "cos": math.cos, "sin": math.sin}


def safe_eval(expr: str, names: dict[str, float] | None = None) -> float:
    """Évalue une expression arithmétique (nombres, + - * / **, quelques fonctions). Jamais de code arbitraire."""
    expr = expr.replace("^", "**").replace("×", "*").replace("·", "*").replace("−", "-").strip()
    if len(expr) > 200:
        raise ValueError("expression trop longue")

    def ev(n):
        if isinstance(n, ast.Expression):
            return ev(n.body)
        if isinstance(n, ast.Constant) and isinstance(n.value, (int, float)) and not isinstance(n.value, bool):
            return float(n.value)
        if isinstance(n, ast.UnaryOp) and isinstance(n.op, (ast.USub, ast.UAdd)):
            v = ev(n.operand)
            return -v if isinstance(n.op, ast.USub) else v
        if isinstance(n, ast.BinOp) and type(n.op) in _BIN:
            a, b = ev(n.left), ev(n.right)
            if isinstance(n.op, ast.Pow) and abs(b) > 10:
                raise ValueError("exposant trop grand")
            return _BIN[type(n.op)](a, b)
        if isinstance(n, ast.Call) and isinstance(n.func, ast.Name) and n.func.id in _FUN and len(n.args) == 1:
            return _FUN[n.func.id](ev(n.args[0]))
        if isinstance(n, ast.Name) and names and n.id in names:
            return float(names[n.id])
        if isinstance(n, ast.Name) and n.id in ("pi", "e"):
            return math.pi if n.id == "pi" else math.e
        raise ValueError(f"élément non autorisé : {ast.dump(n)[:60]}")

    v = ev(ast.parse(expr, mode="eval"))
    if not math.isfinite(v):
        raise ValueError("résultat non fini")
    return v
