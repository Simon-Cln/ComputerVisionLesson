"""Code node : chaque bloc ```python d'une leçon (content/lessons/*.md) s'exécute sans erreur.

Les blocs d'une même leçon sont enchaînés dans l'ordre (comme un notebook), dans un processus séparé,
avec numpy et torch seulement. Les `assert` placés dans les blocs vérifient les chiffres annoncés dans le texte :
un exemple chiffré faux fait échouer ce test.
"""
import re
import subprocess
import sys
from pathlib import Path

import pytest

LESSONS = Path(__file__).resolve().parents[2] / "content" / "lessons"


def _lessons():
    out = []
    for p in sorted(LESSONS.glob("*.md")):
        blocks = re.findall(r"```python\n(.*?)```", p.read_text(encoding="utf-8"), re.S)
        if blocks:
            out.append(pytest.param(p.stem, "\n\n".join(blocks), id=p.stem))
    return out


@pytest.mark.parametrize("lesson,code", _lessons())
def test_lesson_code_runs(lesson, code, tmp_path):
    script = tmp_path / f"{lesson}.py"
    script.write_text(code, encoding="utf-8")
    r = subprocess.run([sys.executable, "-I", str(script)], capture_output=True, text=True, timeout=180, cwd=tmp_path)
    assert r.returncode == 0, f"{lesson} : le code de la leçon échoue\n{r.stderr[-2000:]}"
