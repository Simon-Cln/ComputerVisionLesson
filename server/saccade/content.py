"""Lecture du contenu versionné (content/) : Markdown + frontmatter YAML, et YAML simple."""

from __future__ import annotations

from dataclasses import dataclass, field
from pathlib import Path

import yaml


def parse_md(path: Path) -> tuple[dict, str]:
    text = path.read_text(encoding="utf-8")
    if text.startswith("---\n"):
        _, fm, body = text.split("---\n", 2)
        return yaml.safe_load(fm) or {}, body.lstrip("\n")
    return {}, text


@dataclass
class Content:
    root: Path
    concepts: dict[str, dict] = field(default_factory=dict)
    modules: dict[str, dict] = field(default_factory=dict)
    videos: dict[str, dict] = field(default_factory=dict)
    papers: dict[str, dict] = field(default_factory=dict)
    curriculum: dict = field(default_factory=dict)
    solutions: dict[str, dict] = field(default_factory=dict)
    lessons: dict[str, dict] = field(default_factory=dict)

    @classmethod
    def load(cls, root: Path) -> "Content":
        c = cls(root)
        cur = root / "curriculum.yaml"
        if cur.exists():
            c.curriculum = yaml.safe_load(cur.read_text(encoding="utf-8")) or {}
        for p in sorted((root / "concepts").glob("*.md")):
            fm, body = parse_md(p)
            fm["body"] = body
            c.concepts[fm["id"]] = fm
        for p in sorted((root / "videos").glob("*.yaml")):
            v = yaml.safe_load(p.read_text(encoding="utf-8"))
            c.videos[v["id"]] = v
        for p in sorted((root / "papers").glob("*.md")):
            fm, body = parse_md(p)
            fm["body"] = body
            c.papers[fm["id"]] = fm
        # Leçons éditoriales autonomes : elles complètent les modules interactifs
        # sans prétendre disposer d'un notebook ou d'un check inexistant.
        for p in sorted((root / "lessons").glob("*.md")):
            fm, body = parse_md(p)
            fm["body"] = body
            fm["path"] = str(p.relative_to(root))
            c.lessons[fm["id"]] = fm
        # corrigés vérifiés : servis uniquement sur demande (badge « corrigé vérifié »)
        for p in sorted((root / "solutions").glob("**/*.md")):
            fm, body = parse_md(p)
            fm["body"] = body
            c.solutions[fm["id"]] = fm
        for d in sorted((root / "modules").glob("*/module.md")):
            fm, body = parse_md(d)
            fm["intro"] = body
            sections = []
            for name in fm.get("sections", []):
                sfm, sbody = parse_md(d.parent / name)
                sfm["body"] = sbody
                sections.append(sfm)
            fm["sections"] = sections
            c.modules[fm["id"]] = fm
        return c

    # -- helpers
    def check_map(self) -> dict[str, dict]:
        """check_id -> {exercise, concepts, module, kind} pour enregistrer les tentatives."""
        out = {}
        for m in self.modules.values():
            for check_id, spec in (m.get("checks") or {}).items():
                out[check_id] = {**spec, "module": m["id"]}
        return out

    def exercise(self, exercise_id: str) -> dict | None:
        for m in self.modules.values():
            for ex in m.get("exercises", []):
                if ex["id"] == exercise_id:
                    return {**ex, "module": m["id"]}
        return None

    def lesson_href(self, spec: dict) -> str | None:
        mod = self.modules.get(spec.get("module", ""))
        if mod:
            sec = next((x for x in mod.get("sections", []) if x["id"] == spec.get("section")), None)
            if sec:
                return f"/parcours/{mod['id']}/{sec['id']}"
            if not spec.get("section"):
                return f"/parcours/{mod['id']}"
        return f"/lecons/{spec['id']}" if spec["id"] in self.lessons else None

    def lesson_nav(self, lesson_id: str) -> dict | None:
        """Position d'une leçon dans le programme : chapitre, précédente et suivante (dans le même thème)."""
        for track in (self.curriculum or {}).get("tracks", []):
            flat = [(ch, spec) for ch in track.get("chapters", []) for spec in ch.get("lessons", [])]
            k = next((i for i, (_, spec) in enumerate(flat) if spec["id"] == lesson_id), None)
            if k is None:
                continue
            ch = flat[k][0]

            def ref(item):
                c, spec = item
                return {"id": spec["id"], "title": spec["title"], "href": self.lesson_href(spec), "chapter": c["title"]}

            return {
                "track": {"id": track["id"], "title": track["title"]},
                "chapter": {"id": ch["id"], "title": ch["title"], "why": ch.get("why", ""),
                            "index": [x["id"] for x in ch["lessons"]].index(lesson_id) + 1,
                            "lessons": [ref((ch, spec)) for spec in ch["lessons"]]},
                "prev": ref(flat[k - 1]) if k > 0 else None,
                "next": ref(flat[k + 1]) if k + 1 < len(flat) else None,
            }
        return None

    def lesson_ref(self, lesson_id: str) -> dict | None:
        for track in (self.curriculum or {}).get("tracks", []):
            for ch in track.get("chapters", []):
                for spec in ch.get("lessons", []):
                    if spec["id"] == lesson_id:
                        return {"id": spec["id"], "title": spec["title"], "href": self.lesson_href(spec),
                                "chapter": ch["title"], "track": track["title"]}
        return None

    def notebook(self, notebook_id: str) -> dict | None:
        for m in self.modules.values():
            for nb in m.get("notebooks", []):
                if nb["id"] == notebook_id:
                    return {**nb, "module": m["id"]}
        return None

    def graph(self) -> dict:
        nodes, edges = [], []
        for pid, p in self.papers.items():
            nodes.append({"id": f"paper:{pid}", "title": p.get("title"), "kind": "paper",
                          "week": None, "summary": p.get("reading"), "status": "active"})
        for cid, c in self.concepts.items():
            nodes.append({k: c.get(k) for k in ("id", "title", "kind", "week", "summary", "status", "module")})
            for e in c.get("edges", []):
                edges.append({"source": cid, "target": e["to"], "type": e["type"]})
        return {"nodes": nodes, "edges": edges}
