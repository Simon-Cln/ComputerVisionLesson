"""Notebooks de Simon : copie de travail dans workspace/, gabarits dans content/notebooks/.

- Une prédiction (cellule kind=prediction|restitution) doit être remplie avant d'exécuter
  toute cellule de code qui la suit (vérifié ici, côté serveur).
- Un instantané versionné est créé à chaque check vert (workspace/notebooks/.versions/).
"""

from __future__ import annotations

import hashlib
import json
import os
import shutil
import sqlite3
import tempfile
from datetime import datetime
from pathlib import Path

from .content import Content
from .db import now

ANSWER_MARK = "*Ta réponse :*"
ALT_MARKS = ("*Ta restitution :*",)
GATE_KINDS = ("prediction", "restitution")
MIN_ANSWER_CHARS = 15


def _src(cell: dict) -> str:
    s = cell.get("source", "")
    return "".join(s) if isinstance(s, list) else s


def answer_text(source: str) -> str:
    for mark in (ANSWER_MARK, *ALT_MARKS):
        if mark in source:
            return source.split(mark, 1)[1].strip()
    return ""


class Notebooks:
    def __init__(self, content: Content, workspace: Path, conn: sqlite3.Connection):
        self.content, self.workspace, self.conn = content, workspace, conn
        self.dir = workspace / "notebooks"
        self.dir.mkdir(parents=True, exist_ok=True)

    # ------------------------------------------------------------ fichiers
    def spec(self, notebook_id: str) -> dict:
        nb = self.content.notebook(notebook_id)
        if nb is None:
            raise KeyError(notebook_id)
        return nb

    def template_path(self, notebook_id: str) -> Path:
        return self.content.root / "notebooks" / self.spec(notebook_id)["template"]

    def path(self, notebook_id: str) -> Path:
        return self.dir / Path(self.spec(notebook_id)["template"]).name

    def is_unlocked(self, notebook_id: str) -> bool:
        spec = self.spec(notebook_id)
        cond = spec.get("locked_until")
        if not cond:
            return True
        r = self.conn.execute(
            "SELECT 1 FROM attempt WHERE kind='check' AND result='pass' AND json_extract(evidence,'$.check_id')=? LIMIT 1",
            (cond,)).fetchone()
        return r is not None

    def load(self, notebook_id: str) -> dict:
        if not self.is_unlocked(notebook_id):
            raise PermissionError(notebook_id)
        p = self.path(notebook_id)
        if not p.exists():
            shutil.copyfile(self.template_path(notebook_id), p)
        return json.loads(p.read_text(encoding="utf-8"))

    def template(self, notebook_id: str) -> dict:
        return json.loads(self.template_path(notebook_id).read_text(encoding="utf-8"))

    def write(self, notebook_id: str, nb: dict) -> None:
        p = self.path(notebook_id)
        fd, tmp = tempfile.mkstemp(dir=p.parent, suffix=".tmp")
        with os.fdopen(fd, "w", encoding="utf-8") as fh:
            json.dump(nb, fh, ensure_ascii=False, indent=1)
        os.replace(tmp, p)

    # ------------------------------------------------------------ cellules
    @staticmethod
    def find(nb: dict, cell_id: str) -> tuple[int, dict]:
        for i, c in enumerate(nb["cells"]):
            if c.get("id") == cell_id:
                return i, c
        raise KeyError(cell_id)

    def save_cell(self, notebook_id: str, cell_id: str, source: str) -> dict:
        nb = self.load(notebook_id)
        _, cell = self.find(nb, cell_id)
        cell["source"] = source
        self.write(notebook_id, nb)
        return cell

    def missing_predictions(self, nb: dict, cell_id: str) -> list[dict]:
        idx, _ = self.find(nb, cell_id)
        missing = []
        for c in nb["cells"][:idx]:
            kind = c.get("metadata", {}).get("saccade", {}).get("kind")
            if kind in GATE_KINDS and len(answer_text(_src(c))) < MIN_ANSWER_CHARS:
                title = next((l.strip("# ✍️").strip() for l in _src(c).splitlines() if l.startswith("#")), c["id"])
                missing.append({"cell_id": c["id"], "title": title})
        return missing

    def freeze_predictions(self, notebook_id: str, nb: dict, cell_id: str) -> None:
        """Fige (une seule fois) chaque prédiction précédant la cellule exécutée, et la marque révélée."""
        idx, _ = self.find(nb, cell_id)
        for c in nb["cells"][:idx]:
            kind = c.get("metadata", {}).get("saccade", {}).get("kind")
            if kind not in GATE_KINDS:
                continue
            ref = f"{notebook_id}#{c['id']}"
            text = answer_text(_src(c))
            self.conn.execute("INSERT OR IGNORE INTO prediction(context_ref,text,created_at) VALUES(?,?,?)",
                              (ref, text, now()))
            self.conn.execute("UPDATE prediction SET revealed_at=? WHERE context_ref=? AND revealed_at IS NULL",
                              (now(), ref))

    def store_outputs(self, notebook_id: str, cell_id: str, source: str, outputs: list[dict], count: int | None) -> None:
        nb = self.load(notebook_id)
        _, cell = self.find(nb, cell_id)
        cell["source"] = source
        cell["execution_count"] = count
        cell["outputs"] = [_to_nbformat(o, count) for o in outputs]
        self.write(notebook_id, nb)

    def snapshot(self, notebook_id: str, reason: str) -> dict:
        p = self.path(notebook_id)
        data = p.read_bytes()
        sha = hashlib.sha256(data).hexdigest()
        vdir = self.dir / ".versions" / notebook_id
        vdir.mkdir(parents=True, exist_ok=True)
        dest = vdir / f"{datetime.now().strftime('%Y%m%d-%H%M%S')}-{sha[:8]}.ipynb"
        dest.write_bytes(data)
        self.conn.execute("INSERT INTO notebook_version(notebook_id,path,sha256,created_at,reason) VALUES(?,?,?,?,?)",
                          (notebook_id, str(dest.relative_to(self.workspace)), sha, now(), reason))
        return {"path": str(dest.relative_to(self.workspace)), "sha256": sha}


def _to_nbformat(o: dict, count: int | None) -> dict:
    if o["type"] == "stream":
        return {"output_type": "stream", "name": o["name"], "text": o["text"]}
    if o["type"] == "error":
        return {"output_type": "error", "ename": o["ename"], "evalue": o["evalue"], "traceback": o.get("traceback", [])}
    return {"output_type": "display_data", "data": o["data"], "metadata": {}}


def from_nbformat(o: dict) -> dict:
    t = o.get("output_type")
    if t == "stream":
        text = o.get("text", "")
        return {"type": "stream", "name": o.get("name", "stdout"), "text": "".join(text) if isinstance(text, list) else text}
    if t == "error":
        return {"type": "error", "ename": o.get("ename"), "evalue": o.get("evalue"), "traceback": o.get("traceback", [])}
    return {"type": "display", "data": o.get("data", {})}
