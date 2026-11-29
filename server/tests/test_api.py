"""Code nodes du serveur : contenu, gate de prédiction, exécution réelle, maîtrise, révisions, tuteur."""

from __future__ import annotations

import json
from datetime import date, timedelta
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from saccade.app import create_app
from saccade.config import ROOT, Settings
from saccade.tutor import Tutor


class Clock:
    def __init__(self):
        self.d = date(2026, 10, 12)

    def __call__(self):
        return self.d


@pytest.fixture()
def env(tmp_path: Path):
    s = Settings(root=ROOT, content=ROOT / "content", workspace=tmp_path / "ws", data=tmp_path / "data",
                 kernel_python=ROOT / "kernel" / ".venv" / "bin" / "python",
                 ollama_url="http://127.0.0.1:9", tutor_model="none", cell_timeout_s=60, kernel_max_rss_mb=6000)
    clock = Clock()
    app = create_app(s, today=clock)
    with TestClient(app) as client:
        yield client, app, clock


def test_content_loads_module_sections_and_graph(env):
    client, *_ = env
    m = client.get("/api/modules/m01-backprop").json()
    assert [s["id"] for s in m["sections"]] == ["s1", "s2", "s3", "s4", "s5", "s6"]
    g = client.get("/api/concepts").json()
    ids = {n["id"] for n in g["nodes"]}
    # toute arête pointe vers un nœud existant (pas de lien mort sur la carte)
    assert all(e["target"] in ids for e in g["edges"]), [e for e in g["edges"] if e["target"] not in ids]
    assert {"backprop", "paper:rumelhart-1986"} <= ids


def test_every_curriculum_lesson_is_available(env):
    client, *_ = env
    tracks = client.get("/api/curriculum").json()["tracks"]
    lessons = [lesson for track in tracks for lesson in track["lessons"]]
    assert len(lessons) == 146
    assert all(lesson["available"] and lesson["href"] for lesson in lessons)
    standalone = next(lesson for lesson in lessons if lesson["id"] == "v6-4")
    assert standalone["href"] == "/lecons/v6-4"
    doc = client.get("/api/lessons/v6-4").json()
    assert "SAM 3" in doc["body"] and doc["updated"] == "2026-10-11"


def test_lesson_nav_prereqs_and_reference_diagram(env):
    client, *_ = env
    doc = client.get("/api/lessons/v7-1").json()
    nav = doc["nav"]
    assert nav["chapter"]["title"] == "La géométrie de la caméra" and nav["chapter"]["index"] == 1
    assert [x["id"] for x in nav["chapter"]["lessons"]] == ["v7-1", "v7-2", "v7-3", "v7-4", "v7-5"]
    assert nav["prev"]["id"] == "v6-4" and nav["next"] == {**nav["next"], "id": "v7-2", "href": "/lecons/v7-2"}
    assert [p["id"] for p in doc["prereqs"]] == ["v0-1", "f0-2"] and all(p["href"] and p["why"] for p in doc["prereqs"])
    # première leçon d'un thème : pas de précédente ; une leçon de module pointe vers sa section
    assert client.get("/api/lessons/f0-1").json()["nav"]["prev"] is None
    assert client.get("/api/lessons/f1-4").json()["nav"]["next"]["href"] == "/parcours/m01-backprop/s1"
    scene = client.get(f"/api/lesson-diagrams/{doc['diagram']}").json()
    assert scene["elements"] and scene["saccade"]["title"]
    assert client.get("/api/lesson-diagrams/..secret").status_code == 422
    assert client.get("/api/lesson-diagrams/inconnu").status_code == 404
    videos = {v["id"]: v for v in client.get("/api/videos").json()}
    assert videos[doc["video"]]["end_s"] <= videos[doc["video"]]["duration_s"]


def test_template_has_no_filled_todo_cells():
    """Gate de frontière : chaque cellule TODO du gabarit est un stub (pas de solution)."""
    for path in (ROOT / "content" / "notebooks").rglob("*.ipynb"):
        nb = json.loads(path.read_text())
        for c in nb["cells"]:
            if c["metadata"].get("saccade", {}).get("kind") != "todo":
                continue
            src = c["source"] if isinstance(c["source"], str) else "".join(c["source"])
            code_lines = [l for l in src.splitlines() if l.strip() and not l.strip().startswith("#")]
            body = [l for l in code_lines if not l.strip().startswith(("def ", "class ", "'''", '"""', "raise NotImplementedError",
                                                                       "return f\"Value", "theta = None", "FixedValue = "))]
            assert len(body) <= 1, f"{path.name}#{c['id']} semble contenir du code : {body}"


def test_locked_notebook_is_locked(env):
    client, *_ = env
    assert client.get("/api/notebooks/nb-01b-debug").status_code == 423


def test_prediction_is_optional_then_real_execution(env):
    client, *_ = env
    nb = client.get("/api/notebooks/nb-01-micrograd").json()
    setup = next(c for c in nb["cells"] if c["id"] == "setup")
    r = client.post("/api/notebooks/nb-01-micrograd/cells/setup/run", json={"source": setup["source"]})
    assert r.status_code == 200, r.text
    assert r.json()["status"] == "ok" and "prêt" in r.json()["outputs"][0]["text"]
    # c1-2 est précédée par P0 vide : plus de refus (décision du 10/10), mais la trace « sans prédiction » reste
    c12 = next(c for c in nb["cells"] if c["id"] == "c1-2")
    r = client.post("/api/notebooks/nb-01-micrograd/cells/c1-2/run", json={"source": c12["source"]})
    assert r.status_code == 200
    assert r.json()["skipped_predictions"][0]["cell_id"] == "p0"
    # P0 remplie : exécution réelle, le stub lève NotImplementedError ⇒ check enregistré en échec
    p0 = next(c for c in nb["cells"] if c["id"] == "p0")
    client.put("/api/notebooks/nb-01-micrograd/cells/p0",
               json={"source": p0["source"] + "\n10⁶+1 évaluations ; h≈1e-8 avant, 1e-5 centrée"})
    assert client.post("/api/notebooks/nb-01-micrograd/cells/c1-2/run", json={"source": c12["source"]}).status_code == 200
    r = client.post("/api/notebooks/nb-01-micrograd/cells/k1/run", json={"source": "check_num_grad(num_grad)"})
    body = r.json()
    assert body["records"][0]["check"]["passed"] is False
    assert "not-implemented" in body["records"][0]["check"]["error_tags"]
    preds = client.get("/api/predictions?prefix=nb-01-micrograd").json()
    assert preds[0]["context_ref"] == "nb-01-micrograd#p0" and preds[0]["revealed_at"]


def _pass_check(app, check_id: str, help_level: int = 0):
    mastery = app.state  # noqa: F841 (lisibilité)
    from saccade.mastery import Mastery
    from saccade.content import Content
    m = Mastery(app.state.conn, Content.load(ROOT / "content"), today=lambda: date(2026, 10, 12))
    return m.on_check({"check_id": check_id, "passed": True, "error_tags": [], "summary": "ok"}, help_level, "test")


def test_mastery_path_seen_helped_solo_transferred(env):
    client, app, clock = env
    # vu : prédiction de section
    r = client.post("/api/predictions", json={"context_ref": "m01-backprop/s3", "text": "b=a+a donne 2, ordre topo inverse",
                                              "concepts": ["backprop"]})
    assert r.json()["changes"][0]["to"] == "seen"
    # aidé : check vert ; révisions programmées J+1/J+3/J+7
    rec = _pass_check(app, "check_backward", help_level=1)
    assert rec["changes"][0]["to"] == "helped" and rec["unlocks"] == "nb-01b-debug"
    assert client.get("/api/notebooks/nb-01b-debug").status_code == 200  # déverrouillé par la tentative verte enregistrée
    # transfert sans aide avant « refait seul » : preuve enregistrée, pas de saut d'état
    rec = _pass_check(app, "check_transfer", help_level=0)
    assert rec["changes"] == [] and rec["notes"]
    # révision J+1 réussie sans aide mais sans restitution : reste « aidé »
    clock.d += timedelta(days=1)
    due = client.get("/api/reviews/due").json()
    rv = next(x for x in due if x["concept_id"] == "backprop")
    assert rv["exercise"]["kind"] == "numeric" and "expected" not in json.dumps(rv["exercise"])
    from saccade import reviews
    from saccade.content import Content
    ex = Content.load(ROOT / "content").exercise(rv["exercise_id"])
    expected = reviews.GENERATORS[ex["generator"]](rv["id"])["expected"]
    r = client.post(f"/api/reviews/{rv['id']}/answer", json={"answer": f"{expected:.6f}"}).json()
    assert r["passed"] and r["changes"] == [] and "restitution" in r["notes"][0]
    # restitution + révision suivante ⇒ refait seul, puis transféré (preuve de transfert déjà là)
    client.post("/api/restitutions", json={"module_id": "m01-backprop", "text": "topo, graine 1, += sur les chemins, coût ~2-3 forwards",
                                           "checklist": {"topo": True, "seed": True, "accumulate": True, "cost": True}})
    clock.d += timedelta(days=2)
    rv3 = next(x for x in client.get("/api/reviews/due").json() if x["concept_id"] == "backprop")
    r = client.post(f"/api/reviews/{rv3['id']}/answer", json={"answer": "accumulation += sur fan-out ; tester b=a+a, attendu 2",
                                                              "rubric_checked": [True, True, True]}).json()
    assert [c["to"] for c in r["changes"]] == ["solo", "transferred"]


def test_failed_review_sets_review_state(env):
    client, app, clock = env
    _pass_check(app, "check_backward")
    clock.d += timedelta(days=1)
    rv = next(x for x in client.get("/api/reviews/due").json() if x["concept_id"] == "backprop")
    r = client.post(f"/api/reviews/{rv['id']}/answer", json={"answer": "123456"}).json()
    assert not r["passed"] and r["changes"][0]["to"] == "review"


def test_tutor_modes_never_refuse_and_log_help(tmp_path):
    from saccade.db import connect
    t = Tutor(connect(tmp_path / "t.db"), "http://127.0.0.1:9", "none")
    assert t.level("direct") == 3 and t.level("pas_a_pas") == 2 and t.level("indice") == 1
    assert t.level("n'importe quoi") == 3  # par défaut : réponse directe
    p = t.system_prompt("direct", "professeur", {"ref": "x"})
    assert "### Réponse" in p and "### Piège" in p and "CORRIGÉ VÉRIFIÉ (" not in p
    p = t.system_prompt("direct", "professeur", {}, {"id": "s", "title": "T", "body": "corps", "verified_by": "check"})
    assert "CORRIGÉ VÉRIFIÉ" in p and "corps" in p


def test_verified_badge_only_when_a_solution_applies(tmp_path):
    from saccade.content import Content
    from saccade.retrieval import build_index, find_solution
    c = Content.load(ROOT / "content")
    c.solutions = {"sol-x": {"id": "sol-x", "title": "Gradient numérique centré", "applies_to": ["nb-01-micrograd#c1-2"],
                             "keywords": ["différence centrée"], "body": "f(x+h)-f(x-h) sur 2h"}}
    idx = build_index(c)
    assert find_solution(c, idx, "je bloque", "nb-01-micrograd#c1-2")["id"] == "sol-x"
    assert find_solution(c, idx, "quelle est la capitale de la France", "m01-backprop/s9") is None


def test_cards_are_scheduled_and_failed_ones_come_back(env):
    client, app, clock = env
    r = client.post("/api/cards", json={"question": "Pourquoi += ?", "answer": "fan-out : on somme les chemins",
                                        "context_ref": "m01-backprop/s3", "source": "generated"}).json()
    assert r["due"] == ["2026-10-13", "2026-10-15", "2026-10-19"]
    assert client.get("/api/cards/due").json() == []
    clock.d += timedelta(days=1)
    due = client.get("/api/cards/due").json()
    assert len(due) == 1 and due[0]["question"] == "Pourquoi += ?"
    assert client.post(f"/api/cards/review/{due[0]['review_id']}", json={"result": "again"}).json()["ok"]
    clock.d += timedelta(days=1)
    assert len(client.get("/api/cards/due").json()) == 1  # ratée hier : redonnée aujourd'hui


def test_restate_and_variant_are_explicit_when_offline(env):
    client, *_ = env
    r = client.post("/api/tutor/restate", json={"question": "q", "answer": "a", "restatement": "r"})
    assert r.status_code == 503 and "chouette" in r.json()["detail"]["message"]
    assert client.post("/api/tutor/variant", json={"question": "q", "answer": "a"}).status_code == 503


def test_tutor_offline_is_explicit(env):
    client, *_ = env
    r = client.post("/api/tutor/message", json={"session_id": "s", "context_kind": "section", "context_ref": "m01-backprop/s1",
                                                "message": "je bloque"})
    lines = [json.loads(l) for l in r.text.splitlines() if l]
    meta = next(l for l in lines if l["type"] == "meta")
    assert meta["mode"] == "direct" and meta["source"] == "generated"
    assert any(l["type"] == "offline" for l in lines)
    # la trace : les étapes réellement exécutées, avec une durée mesurée, puis la génération qui échoue hors ligne
    steps = [l for l in lines if l["type"] == "step"]
    assert [s["tool"] for s in steps[:3]] == ["lire_contexte", "chercher_corrige", "chercher_dans_le_cours"]
    assert all(s["status"] == "done" and s["ms"] >= 0 for s in steps[:3])
    assert steps[-1]["tool"] == "generer" and steps[-1]["status"] == "error"


def test_variant_answer_is_computed_safely():
    from saccade.tutor import safe_eval
    assert safe_eval("(-1)*(-5)") == 5.0
    assert abs(safe_eval("1 - tanh(0.5)^2") - (1 - __import__("math").tanh(0.5) ** 2)) < 1e-12
    for bad in ("__import__('os').system('ls')", "open('x')", "2**999999", "(lambda: 1)()"):
        with pytest.raises(ValueError):
            safe_eval(bad)


def test_m01_solutions_are_linked_to_their_cells():
    from saccade.content import Content
    from saccade.retrieval import build_index, find_solution
    c = Content.load(ROOT / "content")
    idx = build_index(c)
    assert find_solution(c, idx, "je bloque", "nb-01-micrograd#c4-1")["id"] == "sol-m01-backward"
    assert find_solution(c, idx, "comment marche la passe arrière, tri topologique et graine ?", "")["id"] == "sol-m01-backward"


def test_tutor_last_excludes_notebook_cells(env):
    """L'accueil montre le dernier échange, jamais un échange sur une cellule (il pourrait contenir un corrigé)."""
    client, *_ = env
    assert client.get("/api/tutor/last").json() is None
    from saccade.db import now
    conn = client.app.state.conn if hasattr(client.app.state, "conn") else None
    if conn is None:
        pytest.skip("connexion non exposée par l'application de test")
    for ref, q, a in [("m01-backprop/s1", "C'est quoi un gradient ?", "La pente de la perte."),
                      ("nb-01-micrograd#c4-1", "Donne la solution", "def backward(self): ...")]:
        for role, text in (("user", q), ("tutor", a)):
            conn.execute("INSERT INTO tutor_turn(session_id,context_ref,role,mode,help_level,text,at) VALUES(?,?,?,?,?,?,?)",
                         ("s", ref, role, "direct", 3, text, now()))
    last = client.get("/api/tutor/last").json()
    assert last["question"] == "C'est quoi un gradient ?" and last["answer"] == "La pente de la perte."


def test_cards_listing_returns_reviews_and_restatement(env):
    client, *_ = env
    r = client.post("/api/cards", json={"question": "q", "answer": "a", "context_ref": "m01-backprop/s1", "concepts": ["gradient"],
                                        "source": "generated", "restatement": "avec mes mots", "restate_verdict": "juste"})
    assert r.status_code == 200
    cards = client.get("/api/cards").json()
    assert cards[0]["restatement"] == "avec mes mots" and cards[0]["restate_verdict"] == "juste"
    assert cards[0]["concept_ids"] == ["gradient"] and len(cards[0]["reviews"]) == 3
