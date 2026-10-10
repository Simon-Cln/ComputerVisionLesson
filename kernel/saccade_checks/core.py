from __future__ import annotations

import json
import traceback
from dataclasses import asdict, dataclass, field

MIME = "application/vnd.saccade.check+json"


@dataclass
class CheckResult:
    check_id: str
    passed: bool
    summary: str
    details: list[str] = field(default_factory=list)
    metrics: dict = field(default_factory=dict)
    error_tags: list[str] = field(default_factory=list)

    def _repr_markdown_(self) -> str:
        icon = "✅" if self.passed else "❌"
        lines = [f"{icon} **{self.check_id}** — {self.summary}"]
        lines += [f"- {d}" for d in self.details[:12]]
        return "\n".join(lines)


def emit(result: CheckResult) -> bool:
    """Affiche le résultat et le publie en MIME structuré pour la plateforme."""
    try:
        from IPython.display import display

        display(
            {MIME: asdict(result), "text/markdown": result._repr_markdown_()},
            raw=True,
        )
    except ImportError:  # hors noyau Jupyter (tests)
        print(json.dumps(asdict(result), ensure_ascii=False))
    return result.passed


def guarded(check_id: str):
    """Transforme une exception du code testé en échec lisible (pas en crash du check)."""

    def deco(fn):
        def wrapper(*args, **kwargs):
            try:
                result = fn(*args, **kwargs)
            except NotImplementedError:
                result = CheckResult(check_id, False, "Pas encore implémenté (NotImplementedError).",
                                     error_tags=["not-implemented"])
            except Exception as exc:  # noqa: BLE001 — on veut montrer l'erreur de Simon
                tb = traceback.format_exception_only(type(exc), exc)[-1].strip()
                result = CheckResult(check_id, False, f"Exception pendant le check : {tb}",
                                     error_tags=["exception"])
            emit(result)
            return None  # le résultat est affiché et publié ; pas de « True/False » parasite dans le notebook

        wrapper.__name__ = fn.__name__
        wrapper.__doc__ = fn.__doc__
        wrapper.raw = fn  # accès sans affichage, pour les tests
        return wrapper

    return deco


def rel_err(a: float, b: float) -> float:
    return abs(a - b) / max(1e-12, abs(a) + abs(b))
