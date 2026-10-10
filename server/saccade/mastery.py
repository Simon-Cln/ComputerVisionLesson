"""Machine à états de la maîtrise (docs/01 §Maîtrise, docs/06 §Critères).

Invariant : un état ne change QUE par un mastery_event lié à une tentative (ou à une prédiction
pour « vu »). Lire une page ou exécuter un notebook ne fait jamais dépasser « vu ».
"""

from __future__ import annotations

import json
import sqlite3
from datetime import date, timedelta

from .content import Content
from .db import now, rows

ORDER = {"unseen": 0, "seen": 1, "helped": 2, "solo": 3, "transferred": 4, "review": 2}
REVIEW_OFFSETS = {"d1": 1, "d3": 3, "d7": 7}


class Mastery:
    def __init__(self, conn: sqlite3.Connection, content: Content, today=date.today):
        self.conn, self.content, self.today = conn, content, today

    # ------------------------------------------------------------ lecture
    def state(self, concept_id: str) -> str:
        r = self.conn.execute("SELECT state FROM mastery WHERE concept_id=?", (concept_id,)).fetchone()
        return r["state"] if r else "unseen"

    def all(self) -> list[dict]:
        states = {r["concept_id"]: r for r in rows(self.conn.execute("SELECT * FROM mastery"))}
        out = []
        for cid, c in self.content.concepts.items():
            st = states.get(cid)
            out.append({
                "concept_id": cid, "title": c.get("title"), "state": st["state"] if st else "unseen",
                "evidence_attempt_id": st["evidence_attempt_id"] if st else None,
                "updated_at": st["updated_at"] if st else None,
                "next_review": self._next_review(cid),
                "recurring_errors": self._recurring_tags(cid),
            })
        return out

    def events(self, concept_id: str | None = None) -> list[dict]:
        q = "SELECT * FROM mastery_event" + (" WHERE concept_id=?" if concept_id else "") + " ORDER BY id DESC LIMIT 200"
        return rows(self.conn.execute(q, (concept_id,) if concept_id else ()))

    def _next_review(self, cid: str) -> str | None:
        r = self.conn.execute("SELECT MIN(due_on) d FROM review WHERE concept_id=? AND done_attempt_id IS NULL",
                              (cid,)).fetchone()
        return r["d"] if r else None

    def _recurring_tags(self, cid: str) -> dict[str, int]:
        counts: dict[str, int] = {}
        for a in rows(self.conn.execute("SELECT concept_ids, error_tags FROM attempt WHERE result='fail'")):
            if cid in a["concept_ids"]:
                for t in a["error_tags"]:
                    counts[t] = counts.get(t, 0) + 1
        return {t: n for t, n in counts.items() if n >= 2}

    # ------------------------------------------------------------ écriture
    def _set(self, cid: str, to: str, attempt_id: int | None, reason: str) -> dict | None:
        frm = self.state(cid)
        if frm == to:
            return None
        self.conn.execute(
            "INSERT INTO mastery(concept_id,state,evidence_attempt_id,updated_at) VALUES(?,?,?,?) "
            "ON CONFLICT(concept_id) DO UPDATE SET state=excluded.state, evidence_attempt_id=excluded.evidence_attempt_id, updated_at=excluded.updated_at",
            (cid, to, attempt_id, now()))
        self.conn.execute("INSERT INTO mastery_event(concept_id,from_state,to_state,attempt_id,reason,at) VALUES(?,?,?,?,?,?)",
                          (cid, frm, to, attempt_id, reason, now()))
        return {"concept_id": cid, "from": frm, "to": to, "reason": reason}

    def _attempt(self, *, exercise_id, concept_ids, kind, result, evidence=None, help_level=0,
                 error_tags=(), answer=None, code_ref=None, prediction=None) -> int:
        cur = self.conn.execute(
            "INSERT INTO attempt(exercise_id,concept_ids,kind,ended_at,prediction,answer,code_ref,result,evidence,help_level_max,error_tags) "
            "VALUES(?,?,?,?,?,?,?,?,?,?,?)",
            (exercise_id, json.dumps(concept_ids), kind, now(), prediction, answer, code_ref, result,
             json.dumps(evidence, ensure_ascii=False) if evidence is not None else None, help_level,
             json.dumps(list(error_tags))))
        return cur.lastrowid

    def _schedule(self, cid: str, module_id: str, start: date | None = None) -> list[dict]:
        start = start or self.today()
        mod = self.content.modules.get(module_id, {})
        created = []
        for rv in mod.get("reviews", []):
            if cid not in rv.get("concepts", []):
                continue
            due = start + timedelta(days=REVIEW_OFFSETS[rv["kind"]])
            cur = self.conn.execute("INSERT OR IGNORE INTO review(concept_id,exercise_id,due_on,kind) VALUES(?,?,?,?)",
                                    (cid, rv["exercise"], due.isoformat(), rv["kind"]))
            if cur.rowcount:
                created.append({"concept_id": cid, "exercise_id": rv["exercise"], "due_on": due.isoformat()})
        return created

    def has_restitution(self, module_id: str) -> bool:
        r = self.conn.execute("SELECT 1 FROM attempt WHERE kind='restitution' AND exercise_id=? LIMIT 1",
                              (f"restitution:{module_id}",)).fetchone()
        return r is not None

    def has_transfer_evidence(self, cid: str) -> bool:
        for a in rows(self.conn.execute(
                "SELECT concept_ids FROM attempt WHERE kind='check' AND result='pass' AND help_level_max=0 AND exercise_id IN "
                f"({','.join('?' * len(self._transfer_exercises())) or 'NULL'})", tuple(self._transfer_exercises()))):
            if cid in a["concept_ids"]:
                return True
        return False

    def _transfer_exercises(self) -> list[str]:
        return [s["exercise"] for s in self.content.check_map().values() if s.get("kind") == "transfer"]

    # ------------------------------------------------------------ événements
    def on_prediction(self, concept_ids: list[str]) -> list[dict]:
        changes = []
        for cid in concept_ids:
            if self.state(cid) == "unseen":
                ch = self._set(cid, "seen", None, "prédiction écrite avant de dérouler la section")
                if ch:
                    changes.append(ch)
        return changes

    def on_check(self, payload: dict, help_level: int, code_ref: str) -> dict:
        spec = self.content.check_map().get(payload["check_id"])
        if spec is None:
            return {"attempt_id": None, "changes": [], "reviews": [], "note": "check inconnu du contenu"}
        passed = bool(payload.get("passed"))
        aid = self._attempt(exercise_id=spec["exercise"], concept_ids=spec["concepts"], kind="check",
                            result="pass" if passed else "fail", evidence=payload, help_level=help_level,
                            error_tags=payload.get("error_tags", []), code_ref=code_ref)
        changes, reviews, notes = [], [], []
        for cid in spec["concepts"]:
            st = self.state(cid)
            if passed and spec.get("kind", "main") == "main":
                if ORDER[st] < ORDER["helped"]:
                    ch = self._set(cid, "helped", aid, f"{payload['check_id']} vert (aide max {help_level})")
                    if ch:
                        changes.append(ch)
                        reviews += self._schedule(cid, spec["module"])
            elif passed and spec.get("kind") == "transfer":
                if help_level > 0:
                    notes.append(f"{cid} : transfert réussi avec aide — ne compte pas pour « transféré ».")
                elif st == "solo":
                    ch = self._set(cid, "transferred", aid, f"{payload['check_id']} vert sans aide")
                    if ch:
                        changes.append(ch)
                else:
                    notes.append(f"{cid} : preuve de transfert enregistrée ; « transféré » exige d'abord « refait seul ».")
            elif not passed:
                recurring = self._recurring_tags(cid)
                if st in ("solo", "transferred") and any(t in recurring for t in payload.get("error_tags", [])):
                    ch = self._set(cid, "review", aid, "erreur récurrente : " + ", ".join(payload.get("error_tags", [])))
                    if ch:
                        changes.append(ch)
                        reviews += self._schedule(cid, spec["module"])
        unlock = spec.get("unlocks") if passed else None
        return {"attempt_id": aid, "changes": changes, "reviews": reviews, "notes": notes, "unlocks": unlock}

    def on_restitution(self, module_id: str, text: str, checklist: dict) -> dict:
        complete = all(checklist.values()) and len(text.strip()) >= 40
        aid = self._attempt(exercise_id=f"restitution:{module_id}", concept_ids=[], kind="restitution",
                            result="self_assessed", answer=text, evidence={"checklist": checklist, "complete": complete})
        return {"attempt_id": aid, "complete": complete}

    def on_review(self, review_id: int, passed: bool, help_level: int, answer: str, evidence: dict,
                  self_assessed: bool = False) -> dict:
        rv = self.conn.execute("SELECT * FROM review WHERE id=?", (review_id,)).fetchone()
        if rv is None:
            raise KeyError(review_id)
        cid = rv["concept_id"]
        module_id = next((m for m, mod in self.content.modules.items()
                          if any(r["exercise"] == rv["exercise_id"] for r in mod.get("reviews", []))), None)
        aid = self._attempt(exercise_id=rv["exercise_id"], concept_ids=[cid], kind="review",
                            result="self_assessed" if self_assessed else ("pass" if passed else "fail"),
                            evidence=evidence, help_level=help_level, answer=answer)
        self.conn.execute("UPDATE review SET done_attempt_id=? WHERE id=?", (aid, review_id))
        changes, notes = [], []
        st = self.state(cid)
        if passed and help_level == 0:
            if st in ("helped", "review"):
                if module_id and self.has_restitution(module_id):
                    ch = self._set(cid, "solo", aid, "révision réussie sans aide + restitution écrite")
                    if ch:
                        changes.append(ch)
                    if self.has_transfer_evidence(cid):
                        ch = self._set(cid, "transferred", aid, "transfert sans aide déjà prouvé")
                        if ch:
                            changes.append(ch)
                else:
                    notes.append("Révision réussie, mais « refait seul » exige aussi la restitution sans aide du module.")
        elif not passed:
            ch = self._set(cid, "review", aid, "échec en révision")
            if ch:
                changes.append(ch)
            if module_id:
                self._schedule(cid, module_id)
        return {"attempt_id": aid, "changes": changes, "notes": notes}

    def due_reviews(self) -> list[dict]:
        return rows(self.conn.execute(
            "SELECT * FROM review WHERE done_attempt_id IS NULL AND due_on<=? ORDER BY due_on",
            (self.today().isoformat(),)))

    def upcoming_reviews(self) -> list[dict]:
        return rows(self.conn.execute("SELECT * FROM review WHERE done_attempt_id IS NULL ORDER BY due_on LIMIT 50"))
