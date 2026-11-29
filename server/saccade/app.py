"""API locale de VisionLab.ai (lier à 127.0.0.1 uniquement)."""

from __future__ import annotations

import time
import json
import uuid
from contextlib import asynccontextmanager
from datetime import date, timedelta
from pathlib import Path

from fastapi import FastAPI, HTTPException
from fastapi.responses import FileResponse, StreamingResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel

from . import reviews as review_mod
from .config import Settings, load_settings
from .content import Content
from .db import connect, export_all, now, rows
from .kernel import KernelSession
from .mastery import Mastery
from .notebooks import Notebooks, _src, answer_text, from_nbformat
from .retrieval import build_index, find_solution
from .tutor import MODES, Tutor


class CellSource(BaseModel):
    source: str


class PredictionIn(BaseModel):
    context_ref: str
    text: str
    concepts: list[str] = []


class RestitutionIn(BaseModel):
    module_id: str
    text: str
    checklist: dict[str, bool]


class ReviewAnswer(BaseModel):
    answer: str
    rubric_checked: list[bool] | None = None


class TutorIn(BaseModel):
    session_id: str
    context_kind: str           # section | cell | review | paper | today
    context_ref: str            # ex. "nb-01-micrograd#c4-1", "m01-backprop/s3"
    message: str
    mode: str = "direct"        # direct | pas_a_pas | indice


class RestateIn(BaseModel):
    question: str
    answer: str
    restatement: str
    context_ref: str = ""
    session_id: str = ""


class VariantIn(BaseModel):
    question: str
    answer: str
    context_ref: str = ""


class CardIn(BaseModel):
    question: str
    answer: str
    context_ref: str = ""
    concepts: list[str] = []
    source: str = "generated"   # verified | generated | course
    restatement: str | None = None
    restate_verdict: str | None = None


class CardAnswer(BaseModel):
    result: str                 # ok | again
    answer: str = ""


class DiagramGenerateIn(BaseModel):
    prompt: str
    context: str = ""


def create_app(settings: Settings | None = None, today=date.today) -> FastAPI:
    s = settings or load_settings()
    conn = connect(s.db_path)
    state: dict = {}

    def content() -> Content:
        return state["content"]

    def reload_content():
        state["content"] = Content.load(s.content)
        state["mastery"] = Mastery(conn, state["content"], today)
        state["notebooks"] = Notebooks(state["content"], s.workspace, conn)
        state["index"] = build_index(state["content"])

    reload_content()
    kernel = KernelSession(s.kernel_python, s.workspace / "notebooks", s.cell_timeout_s, s.kernel_max_rss_mb,
                           s.data / "kernels")
    tutor = Tutor(conn, s.ollama_url, s.tutor_model)

    @asynccontextmanager
    async def lifespan(_app):
        yield
        await kernel.shutdown()

    app = FastAPI(title="Saccade", lifespan=lifespan)
    app.state.kernel, app.state.conn, app.state.tutor = kernel, conn, tutor

    def M() -> Mastery:
        return state["mastery"]

    def NB() -> Notebooks:
        return state["notebooks"]

    # ------------------------------------------------------------ santé
    @app.get("/api/health")
    async def health():
        return {
            "kernel": {"alive": kernel.alive, "busy": kernel.busy, "python": str(s.kernel_python),
                       "python_exists": s.kernel_python.exists(),
                       "fallback": "cd kernel && uv run jupyter lab ../workspace/notebooks"},
            "tutor": {"available": await tutor.available(), "model": s.tutor_model, "url": s.ollama_url},
        }

    # ------------------------------------------------------------ contenu
    @app.post("/api/content/reload")
    def content_reload():
        reload_content()
        return {"modules": list(content().modules)}

    @app.get("/api/modules")
    def modules():
        return [{k: m.get(k) for k in ("id", "title", "day", "goal", "estimated_hours")} for m in content().modules.values()]

    @app.get("/api/modules/{module_id}")
    def module(module_id: str):
        m = content().modules.get(module_id)
        if not m:
            raise HTTPException(404, "module inconnu")
        return m

    @app.get("/api/lessons/{lesson_id}")
    def lesson(lesson_id: str):
        lesson_doc = content().lessons.get(lesson_id)
        if not lesson_doc:
            raise HTTPException(404, "leçon inconnue")
        prereqs = []
        for p in lesson_doc.get("prereqs") or []:
            r = content().lesson_ref(p["id"])
            if r:
                prereqs.append({**r, "why": p.get("why", "")})
        return {**lesson_doc, "prereqs": prereqs, "nav": content().lesson_nav(lesson_id)}

    @app.get("/api/lesson-diagrams/{diagram_id}")
    def lesson_diagram(diagram_id: str):
        """Schémas de référence des leçons (content/diagrams, versionnés) ; les schémas de Simon restent dans workspace/."""
        f = s.content / "diagrams" / f"{_safe_id(diagram_id)}.excalidraw"
        if not f.exists():
            raise HTTPException(404, "schéma inconnu")
        return json.loads(f.read_text(encoding="utf-8"))

    @app.get("/api/concepts")
    def concepts():
        g = content().graph()
        states = {x["concept_id"]: x for x in M().all()}
        for n in g["nodes"]:
            n["mastery"] = states.get(n["id"], {}).get("state", "unseen")
            n["next_review"] = states.get(n["id"], {}).get("next_review")
        return g

    @app.get("/api/concepts/{concept_id}")
    def concept(concept_id: str):
        c = content().concepts.get(concept_id)
        if not c:
            raise HTTPException(404, "concept inconnu")
        return {**c, "mastery": M().state(concept_id), "events": M().events(concept_id)}

    @app.get("/api/videos")
    def videos():
        return list(content().videos.values())

    @app.get("/api/papers")
    def papers():
        return list(content().papers.values())

    # ------------------------------------------------------------ prédictions (cours, articles)
    @app.get("/api/predictions")
    def predictions(prefix: str = ""):
        return rows(conn.execute("SELECT * FROM prediction WHERE context_ref LIKE ? ORDER BY id", (prefix + "%",)))

    @app.post("/api/predictions")
    def add_prediction(p: PredictionIn):
        if len(p.text.strip()) < 10:
            raise HTTPException(422, "Écris au moins une phrase : la prédiction doit pouvoir être fausse.")
        cur = conn.execute("INSERT OR IGNORE INTO prediction(context_ref,text,created_at,revealed_at) VALUES(?,?,?,?)",
                           (p.context_ref, p.text.strip(), now(), now()))
        frozen = cur.rowcount == 0
        tutor.note_attempt(p.context_ref)
        changes = M().on_prediction(p.concepts)
        row = conn.execute("SELECT * FROM prediction WHERE context_ref=?", (p.context_ref,)).fetchone()
        return {"prediction": dict(row), "already_frozen": frozen, "changes": changes}

    # ------------------------------------------------------------ notebooks
    @app.get("/api/notebooks")
    def notebooks():
        out = []
        for m in content().modules.values():
            for nb in m.get("notebooks", []):
                out.append({**nb, "module": m["id"], "unlocked": NB().is_unlocked(nb["id"])})
        return out

    @app.get("/api/notebooks/{notebook_id}")
    def get_notebook(notebook_id: str):
        try:
            nb = NB().load(notebook_id)
        except KeyError:
            raise HTTPException(404, "notebook inconnu")
        except PermissionError:
            spec = NB().spec(notebook_id)
            raise HTTPException(423, f"Verrouillé : débloqué après {spec.get('locked_until')} vert.")
        template = {c["id"]: _src(c) for c in NB().template(notebook_id)["cells"]}
        cells = []
        for c in nb["cells"]:
            meta = c.get("metadata", {}).get("saccade", {})
            cells.append({
                "id": c["id"], "cell_type": c["cell_type"], "kind": meta.get("kind", "provided"),
                "source": _src(c), "template": template.get(c["id"], ""),
                "outputs": [from_nbformat(o) for o in c.get("outputs", [])],
                "execution_count": c.get("execution_count"),
            })
        versions = rows(conn.execute("SELECT * FROM notebook_version WHERE notebook_id=? ORDER BY id DESC", (notebook_id,)))
        return {"id": notebook_id, "spec": NB().spec(notebook_id), "path": str(NB().path(notebook_id)),
                "cells": cells, "versions": versions}

    @app.put("/api/notebooks/{notebook_id}/cells/{cell_id}")
    def save_cell(notebook_id: str, cell_id: str, body: CellSource):
        try:
            NB().save_cell(notebook_id, cell_id, body.source)
        except KeyError:
            raise HTTPException(404, "cellule inconnue")
        return {"saved": True}

    @app.post("/api/notebooks/{notebook_id}/cells/{cell_id}/run")
    async def run_cell(notebook_id: str, cell_id: str, body: CellSource):
        nbs = NB()
        try:
            NB().save_cell(notebook_id, cell_id, body.source)
            nb = nbs.load(notebook_id)
            _, cell = nbs.find(nb, cell_id)
        except KeyError:
            raise HTTPException(404, "cellule inconnue")
        if cell["cell_type"] != "code":
            raise HTTPException(422, "cellule non exécutable")
        # prédiction facultative (décision du 10/10) : on garde seulement la trace de celles qui manquaient
        skipped = nbs.missing_predictions(nb, cell_id)
        nbs.freeze_predictions(notebook_id, nb, cell_id)
        run_id = conn.execute("INSERT INTO run(notebook_id,cell_id,started_at,status) VALUES(?,?,?, 'running')",
                              (notebook_id, cell_id, now())).lastrowid
        try:
            res = await kernel.execute(body.source)
        except RuntimeError as exc:
            conn.execute("UPDATE run SET status='error' WHERE id=?", (run_id,))
            raise HTTPException(503, {"message": f"Noyau indisponible : {exc}",
                                      "fallback": "cd kernel && uv run jupyter lab ../workspace/notebooks"})
        conn.execute("UPDATE run SET status=?, duration_ms=? WHERE id=?", (res.status, res.duration_ms, run_id))
        nbs.store_outputs(notebook_id, cell_id, body.source, res.outputs, res.execution_count)
        tutor.note_attempt(f"{notebook_id}#{cell_id}")
        records = []
        cmap = content().check_map()
        for payload in res.checks:
            spec = cmap.get(payload.get("check_id"), {})
            refs = [f"{notebook_id}#{c}" for c in spec.get("cells", [])] + [f"{notebook_id}#{cell_id}"]
            for ref in refs:
                tutor.note_attempt(ref)
            help_level = tutor.help_level_used(refs)
            rec = M().on_check(payload, help_level, f"{notebook_id}@run{run_id}#{cell_id}")
            if payload.get("passed"):
                rec["snapshot"] = nbs.snapshot(notebook_id, f"{payload['check_id']} vert")
            rec["check"] = payload
            rec["help_level"] = help_level
            records.append(rec)
        return {"run_id": run_id, "status": res.status, "outputs": res.outputs, "duration_ms": res.duration_ms,
                "execution_count": res.execution_count, "records": records, "skipped_predictions": skipped}

    @app.get("/api/kernel")
    async def kernel_status():
        return {"alive": kernel.alive, "busy": kernel.busy}

    @app.post("/api/kernel/restart")
    async def kernel_restart():
        await kernel.restart()
        return {"alive": kernel.alive}

    # ------------------------------------------------------------ maîtrise, révisions, restitution
    @app.get("/api/mastery")
    def mastery():
        return {"concepts": M().all(), "events": M().events(), "upcoming_reviews": M().upcoming_reviews(),
                "attempts": rows(conn.execute("SELECT id, exercise_id, concept_ids, kind, ended_at, result, help_level_max, error_tags FROM attempt ORDER BY id DESC LIMIT 100"))}

    @app.get("/api/reviews/due")
    def reviews_due():
        out = []
        for rv in M().due_reviews():
            ex = content().exercise(rv["exercise_id"])
            if ex:
                out.append({**rv, "exercise": review_mod.build(ex, rv["id"])})
        return out

    @app.post("/api/reviews/{review_id}/answer")
    def review_answer(review_id: int, body: ReviewAnswer):
        rv = conn.execute("SELECT * FROM review WHERE id=?", (review_id,)).fetchone()
        if rv is None:
            raise HTTPException(404, "révision inconnue")
        if rv["done_attempt_id"]:
            raise HTTPException(409, "révision déjà faite")
        ex = content().exercise(rv["exercise_id"])
        passed, evidence, self_assessed = review_mod.evaluate(ex, review_id, body.answer, body.rubric_checked)
        help_level = tutor.help_level_used([f"review:{review_id}"])
        res = M().on_review(review_id, passed, help_level, body.answer, evidence, self_assessed)
        return {"passed": passed, "self_assessed": self_assessed, "evidence": evidence, **res}

    @app.post("/api/restitutions")
    def restitution(body: RestitutionIn):
        return M().on_restitution(body.module_id, body.text, body.checklist)

    # ------------------------------------------------------------ parcours (libre, sans calendrier)
    def _module_progress(mod: dict) -> dict:
        passed = {r["eid"] for r in rows(conn.execute(
            "SELECT DISTINCT json_extract(evidence,'$.check_id') eid FROM attempt WHERE kind='check' AND result='pass'"))}
        preds = {r["context_ref"] for r in rows(conn.execute("SELECT context_ref FROM prediction WHERE context_ref LIKE ?",
                                                                (mod["id"] + "/%",)))}
        checks = list((mod.get("checks") or {}).keys())
        sections = [f"{mod['id']}/{x['id']}" for x in mod.get("sections", [])]
        done = len([c for c in checks if c in passed]) + len([x for x in sections if x in preds])
        total = len(checks) + len(sections)
        return {"done": done, "total": total, "sections_read": len([x for x in sections if x in preds]),
                "checks_passed": len([c for c in checks if c in passed]), "checks_total": len(checks),
                "restitution": M().has_restitution(mod["id"])}

    @app.get("/api/curriculum")
    def curriculum():
        """Thèmes → chapitres → leçons. Une leçon est disponible si son contenu existe (module, et section si précisée)."""
        cur = content().curriculum or {"title": "Parcours", "tracks": []}
        read = {r["context_ref"] for r in rows(conn.execute("SELECT context_ref FROM prediction"))}
        tracks = []
        for t in cur.get("tracks", []):
            chapters, flat = [], []
            for ch in t.get("chapters", []):
                lessons = []
                for l in ch.get("lessons", []):
                    mod = content().modules.get(l.get("module", ""))
                    sec = next((x for x in mod.get("sections", []) if x["id"] == l.get("section")), None) if mod else None
                    standalone = content().lessons.get(l["id"])
                    available = (bool(mod) and (sec is not None or not l.get("section"))) or bool(standalone)
                    if mod and available:
                        href = f"/parcours/{mod['id']}/{sec['id']}" if sec else f"/parcours/{mod['id']}"
                    elif standalone:
                        href = f"/lecons/{l['id']}"
                    else:
                        href = None
                    lessons.append({**l, "available": available, "href": href,
                                    "minutes": (sec or {}).get("minutes") or (standalone or {}).get("minutes"),
                                    "done": (bool(sec) and f"{mod['id']}/{sec['id']}" in read) or
                                            (bool(standalone) and f"lesson/{l['id']}" in read)})
                avail = [x for x in lessons if x["available"]]
                modules = sorted({x["module"] for x in avail if x.get("module") in content().modules})
                chapters.append({**ch, "lessons": lessons, "available": len(avail), "done": len([x for x in avail if x["done"]]),
                                 "modules": [{"id": m, "progress": _module_progress(content().modules[m])} for m in modules]})
                flat += [{**x, "chapter": ch["id"], "summary": x.get("learn", "")} for x in lessons]
            tracks.append({**{k: v for k, v in t.items() if k != "chapters"}, "chapters": chapters, "lessons": flat})
        return {"title": cur.get("title"), "tracks": tracks}

    @app.get("/api/home")
    def home():
        last = conn.execute(
            "SELECT context_ref, created_at FROM prediction ORDER BY id DESC LIMIT 1").fetchone()
        last_run = conn.execute("SELECT notebook_id, cell_id, started_at FROM run ORDER BY id DESC LIMIT 1").fetchone()
        resume = None
        if last_run and (not last or last_run["started_at"] >= last["created_at"]):
            resume = {"kind": "notebook", "href": f"/notebooks/{last_run['notebook_id']}#{last_run['cell_id']}",
                      "label": f"Notebook — cellule {last_run['cell_id']}"}
        elif last and "/" in last["context_ref"] and "#" not in last["context_ref"]:
            mod_id, sec_id = last["context_ref"].split("/", 1)
            mod = content().modules.get(mod_id, {})
            sec = next((x for x in mod.get("sections", []) if x["id"] == sec_id), None)
            if sec:
                resume = {"kind": "section", "href": f"/parcours/{mod_id}/{sec_id}", "label": f"{mod.get('title')} — {sec['title']}"}
        states = [x["state"] for x in M().all() if content().concepts.get(x["concept_id"], {}).get("status") != "planned"]
        count = {k: states.count(k) for k in ("unseen", "seen", "helped", "solo", "transferred", "review")}
        n_checks = conn.execute("SELECT COUNT(DISTINCT json_extract(evidence,'$.check_id')) n FROM attempt WHERE kind='check' AND result='pass'").fetchone()["n"]
        return {"resume": resume, "due_reviews": len(M().due_reviews()), "mastery": count,
                "checks_passed": n_checks, "concepts_total": len(states)}

    # ------------------------------------------------------------ schémas (Excalidraw)
    ddir = s.workspace / "diagrams"

    def _safe_id(i: str) -> str:
        if not i or not all(ch.isalnum() or ch in "-_" for ch in i) or len(i) > 80:
            raise HTTPException(422, "identifiant de schéma invalide")
        return i

    @app.get("/api/diagrams")
    def diagrams():
        ddir.mkdir(parents=True, exist_ok=True)
        out = []
        for f in sorted(ddir.glob("*.excalidraw"), key=lambda p: p.stat().st_mtime, reverse=True):
            meta = {}
            try:
                meta = json.loads(f.read_text(encoding="utf-8")).get("saccade", {})
            except json.JSONDecodeError:
                pass
            out.append({"id": f.stem, "title": meta.get("title", f.stem), "context": meta.get("context"),
                        "updated_at": f.stat().st_mtime})
        return out

    @app.get("/api/diagrams/{diagram_id}")
    def get_diagram(diagram_id: str):
        f = ddir / f"{_safe_id(diagram_id)}.excalidraw"
        if not f.exists():
            raise HTTPException(404, "schéma inconnu")
        return json.loads(f.read_text(encoding="utf-8"))

    @app.put("/api/diagrams/{diagram_id}")
    def put_diagram(diagram_id: str, body: dict):
        ddir.mkdir(parents=True, exist_ok=True)
        f = ddir / f"{_safe_id(diagram_id)}.excalidraw"
        f.write_text(json.dumps(body, ensure_ascii=False), encoding="utf-8")
        return {"saved": True}

    @app.post("/api/diagrams/generate")
    async def generate_diagram(body: DiagramGenerateIn):
        if len(body.prompt.strip()) < 8:
            raise HTTPException(422, "décris le schéma en une phrase")
        system = """Tu transformes une demande de schéma pédagogique en graphe compact.
Réponds en JSON strict : {"title":"...","nodes":[{"id":"n1","label":"...","detail":"...","group":0}],"edges":[{"from":"n1","to":"n2","label":"..."}]}.
5 à 12 nœuds, libellés courts, arêtes orientées, aucun markdown. Le graphe doit expliquer un mécanisme et non décorer."""
        raw = await _llm(tutor._json(system, f"CONTEXTE: {body.context}\nDEMANDE: {body.prompt}"))
        nodes = [n for n in raw.get("nodes", []) if isinstance(n, dict) and n.get("id") and n.get("label")][:12]
        ids = {str(n["id"]) for n in nodes}
        edges = [e for e in raw.get("edges", []) if isinstance(e, dict) and str(e.get("from")) in ids and str(e.get("to")) in ids][:20]
        if len(nodes) < 2:
            raise HTTPException(503, {"message": "La chouette n'a pas produit un graphe exploitable."})
        return {"title": str(raw.get("title") or body.prompt)[:90], "nodes": nodes, "edges": edges, "source": "generated"}

    # ------------------------------------------------------------ tuteur
    def _tutor_context(kind: str, ref: str) -> dict:
        ctx: dict = {"type": kind, "ref": ref}
        if kind == "cell" and "#" in ref:
            nb_id, cell_id = ref.split("#", 1)
            try:
                nb = NB().load(nb_id)
                idx, cell = NB().find(nb, cell_id)
            except (KeyError, PermissionError):
                return ctx
            ctx["cellule_de_simon"] = _src(cell)[:3000]
            prev = [c for c in nb["cells"][:idx] if c.get("metadata", {}).get("saccade", {}).get("kind") in ("prediction", "restitution")]
            if prev:
                ctx["sa_derniere_prediction"] = answer_text(_src(prev[-1]))[:1500]
            ctx["consigne"] = next((_src(c)[:1500] for c in reversed(nb["cells"][:idx]) if c["cell_type"] == "markdown"), "")
            spec = next((sp for sp in content().check_map().values() if cell_id in sp.get("cells", [])), None)
            if spec:
                last = conn.execute("SELECT result, evidence, error_tags FROM attempt WHERE exercise_id=? ORDER BY id DESC LIMIT 1",
                                    (spec["exercise"],)).fetchone()
                if last:
                    ev = json.loads(last["evidence"] or "{}")
                    ctx["dernier_check_reel"] = {"résultat": last["result"], "résumé": ev.get("summary"),
                                                 "détails": ev.get("details", [])[:6], "étiquettes": json.loads(last["error_tags"])}
                else:
                    ctx["dernier_check_reel"] = "aucun check exécuté pour l'instant"
        elif kind == "section" and ref.startswith("lesson/"):
            lesson_doc = content().lessons.get(ref.split("/", 1)[1])
            if lesson_doc:
                ctx["section"] = {"titre": lesson_doc["title"], "texte": lesson_doc["body"][:5000],
                                  "sources": lesson_doc.get("sources", [])}
        elif kind == "section" and "/" in ref:
            mod_id, sec_id = ref.split("/", 1)
            mod = content().modules.get(mod_id, {})
            sec = next((x for x in mod.get("sections", []) if x["id"] == sec_id), None)
            if sec:
                ctx["section"] = {"titre": sec["title"], "texte": sec["body"][:3500]}
                p = conn.execute("SELECT text FROM prediction WHERE context_ref=?", (ref,)).fetchone()
                ctx["sa_prediction"] = p["text"] if p else "pas encore de prédiction"
        elif kind == "review" and ref.startswith("review:"):
            rid = int(ref.split(":", 1)[1])
            rv = conn.execute("SELECT * FROM review WHERE id=?", (rid,)).fetchone()
            if rv:
                ex = content().exercise(rv["exercise_id"])
                ctx["exercice"] = review_mod.build(ex, rid) if ex else None
        ctx["maitrise"] = [{"concept": x["concept_id"], "état": x["state"]} for x in M().all() if x["state"] != "unseen"]
        return ctx

    @app.get("/api/tutor/last")
    def tutor_last():
        """Dernier échange terminé avec le tuteur (pour l'accueil). Les échanges sur une cellule de notebook sont
        exclus : ils peuvent contenir un corrigé, qui n'est servi que sur demande."""
        r = conn.execute(
            "SELECT t.text answer, t.at, t.context_ref, t.mode,"
            " (SELECT u.text FROM tutor_turn u WHERE u.session_id=t.session_id AND u.role='user' AND u.id<t.id"
            "  ORDER BY u.id DESC LIMIT 1) question"
            " FROM tutor_turn t WHERE t.role='tutor' AND t.text<>'' AND t.mode IN ('direct','pas_a_pas','indice')"
            " AND COALESCE(t.context_ref,'') NOT LIKE 'nb-%' ORDER BY t.id DESC LIMIT 1").fetchone()
        return dict(r) if r and r["question"] else None

    @app.post("/api/tutor/message")
    async def tutor_message(body: TutorIn):
        mode = body.mode if body.mode in MODES else "direct"
        # trace : les étapes réellement exécutées avant la génération, avec leur durée mesurée
        trace: list[dict] = []

        def step(tool: str, arg: str, t0: float, result: str) -> None:
            trace.append({"type": "step", "id": tool, "tool": tool, "arg": arg, "status": "done",
                          "ms": round((time.perf_counter() - t0) * 1000, 1), "result": result})

        t0 = time.perf_counter()
        ctx = _tutor_context(body.context_kind, body.context_ref)
        seen = [k for k in ctx if k not in ("type", "ref")]
        step("lire_contexte", body.context_ref or body.context_kind, t0,
             f"{len(seen)} élément(s) : {', '.join(seen)}" if seen else "aucun contenu associé à cette page")

        t0 = time.perf_counter()
        solution = find_solution(content(), state["index"], body.message, body.context_ref)
        step("chercher_corrige", body.message[:80], t0,
             f"trouvé : {solution.get('title', solution['id'])}" if solution else "aucun corrigé vérifié ne correspond")

        t0 = time.perf_counter()
        related = [{"id": d.id, "kind": d.kind, "title": d.title}
                   for _, d in state["index"].search(body.message, k=3, kinds={"section", "concept"})]
        step("chercher_dans_le_cours", body.message[:80], t0,
             " · ".join(r["title"] for r in related) if related else "aucun passage lié")
        if related:
            ctx["passages_du_cours_lies"] = [r["title"] for r in related]
        gen = tutor.stream(session_id=body.session_id, context_ref=body.context_ref, context_kind=body.context_kind,
                           context=ctx, message=body.message, mode=mode, solution=solution, trace=trace)
        return StreamingResponse(gen, media_type="application/x-ndjson")

    async def _llm(call):
        try:
            return await call
        except Exception as exc:  # Ollama absent, JSON illisible : message explicite, jamais de faux résultat
            raise HTTPException(503, {"message": f"La chouette ne peut pas répondre maintenant : {exc}"})

    @app.post("/api/tutor/restate")
    async def tutor_restate(body: RestateIn):
        out = await _llm(tutor.restate(body.question, body.answer, body.restatement))
        if body.session_id:
            tutor.log(body.session_id, body.context_ref, "user", "redis", 0, body.restatement)
        return out

    @app.post("/api/tutor/variant")
    async def tutor_variant(body: VariantIn):
        return await _llm(tutor.variant(body.question, body.answer))

    # ------------------------------------------------------------ cartes « Rejoue » (révisions espacées)
    @app.post("/api/cards")
    def add_card(c: CardIn):
        if c.source not in ("verified", "generated", "course"):
            raise HTTPException(422, "source inconnue")
        cid = conn.execute(
            "INSERT INTO qa_card(question,answer,context_ref,concept_ids,source,restatement,restate_verdict,created_at)"
            " VALUES(?,?,?,?,?,?,?,?)",
            (c.question, c.answer, c.context_ref, json.dumps(c.concepts), c.source, c.restatement, c.restate_verdict,
             now())).lastrowid
        start = today()
        dues = [(start + timedelta(days=d)).isoformat() for d in review_mod.CARD_DELAYS]
        for d in dues:
            conn.execute("INSERT OR IGNORE INTO qa_review(card_id,due_on) VALUES(?,?)", (cid, d))
        return {"id": cid, "due": dues}

    @app.get("/api/cards")
    def list_cards():
        cards = rows(conn.execute("SELECT * FROM qa_card ORDER BY id DESC LIMIT 200"))
        for c in cards:
            if isinstance(c["concept_ids"], str):  # `rows` décode déjà certaines colonnes JSON
                c["concept_ids"] = json.loads(c["concept_ids"])
            c["reviews"] = rows(conn.execute("SELECT * FROM qa_review WHERE card_id=? ORDER BY due_on", (c["id"],)))
        return cards

    @app.get("/api/cards/due")
    def due_cards():
        return rows(conn.execute(
            "SELECT r.id review_id, r.due_on, c.* FROM qa_review r JOIN qa_card c ON c.id=r.card_id"
            " WHERE r.done_at IS NULL AND r.due_on<=? ORDER BY r.due_on", (today().isoformat(),)))

    @app.post("/api/cards/review/{review_id}")
    def answer_card(review_id: int, a: CardAnswer):
        if a.result not in ("ok", "again"):
            raise HTTPException(422, "résultat inconnu")
        r = conn.execute("SELECT * FROM qa_review WHERE id=?", (review_id,)).fetchone()
        if not r:
            raise HTTPException(404, "révision inconnue")
        if r["done_at"]:
            raise HTTPException(409, "révision déjà faite")
        conn.execute("UPDATE qa_review SET done_at=?, result=?, answer=? WHERE id=?", (now(), a.result, a.answer, review_id))
        if a.result == "again":  # ratée : on la redonne demain
            conn.execute("INSERT OR IGNORE INTO qa_review(card_id,due_on) VALUES(?,?)",
                         (r["card_id"], (today() + timedelta(days=1)).isoformat()))
        return {"ok": True}

    @app.get("/api/tutor/session")
    def new_session():
        return {"session_id": uuid.uuid4().hex}

    # ------------------------------------------------------------ export
    @app.get("/api/export")
    def export():
        return {"exported_at": now(), "tables": export_all(conn),
                "note": "content/ et workspace/ sont déjà des fichiers simples (md, yaml, ipynb, excalidraw)."}

    # ------------------------------------------------------------ front compilé (production)
    dist = s.root / "web" / "dist"
    if dist.exists():
        app.mount("/assets", StaticFiles(directory=dist / "assets"), name="assets")

        @app.get("/{path:path}")
        def spa(path: str):
            f = dist / path
            if path and f.is_file():
                return FileResponse(f)
            return FileResponse(dist / "index.html")

    return app


def main() -> None:
    import uvicorn

    uvicorn.run("saccade.app:create_app", factory=True, host="127.0.0.1", port=8765, reload=False)
