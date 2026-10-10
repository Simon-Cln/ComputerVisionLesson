from __future__ import annotations

import os
from dataclasses import dataclass
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]


@dataclass(frozen=True)
class Settings:
    root: Path
    content: Path
    workspace: Path
    data: Path
    kernel_python: Path
    ollama_url: str
    tutor_model: str
    cell_timeout_s: float
    kernel_max_rss_mb: int

    @property
    def db_path(self) -> Path:
        return self.data / "saccade.db"


def load_settings() -> Settings:
    root = Path(os.environ.get("SACCADE_ROOT", ROOT))
    return Settings(
        root=root,
        content=Path(os.environ.get("SACCADE_CONTENT", root / "content")),
        workspace=Path(os.environ.get("SACCADE_WORKSPACE", root / "workspace")),
        data=Path(os.environ.get("SACCADE_DATA", root / "data")),
        kernel_python=Path(os.environ.get("SACCADE_KERNEL_PYTHON", root / "kernel" / ".venv" / "bin" / "python")),
        ollama_url=os.environ.get("SACCADE_OLLAMA_URL", "http://127.0.0.1:11434"),
        tutor_model=os.environ.get("SACCADE_TUTOR_MODEL", "qwen2.5:7b-instruct"),
        cell_timeout_s=float(os.environ.get("SACCADE_CELL_TIMEOUT", "120")),
        kernel_max_rss_mb=int(os.environ.get("SACCADE_KERNEL_MAX_RSS_MB", "6000")),
    )
