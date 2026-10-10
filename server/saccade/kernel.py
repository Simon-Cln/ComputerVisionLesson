"""Exécution RÉELLE du code de Simon dans un noyau ipykernel séparé.

Isolation : processus distinct, venv dédié (kernel/.venv), cwd = workspace/notebooks,
timeout par cellule (interruption puis redémarrage), garde-fou mémoire (RSS).
Ce n'est pas un bac à sable de sécurité : c'est le code de Simon, en local.
Aucun code utilisateur ne s'exécute dans le processus du serveur.
"""

from __future__ import annotations

import asyncio
import os
import queue
import time
from dataclasses import dataclass, field
from pathlib import Path

import psutil
import json

from jupyter_client.kernelspec import KernelSpecManager
from jupyter_client.manager import AsyncKernelManager

CHECK_MIME = "application/vnd.saccade.check+json"
KEEP_MIMES = ["image/png", "image/svg+xml", "text/markdown", "text/html", "text/plain"]


@dataclass
class CellResult:
    status: str  # ok | error | timeout | killed
    outputs: list[dict] = field(default_factory=list)
    checks: list[dict] = field(default_factory=list)
    duration_ms: int = 0
    execution_count: int | None = None


class KernelSession:
    def __init__(self, python: Path, cwd: Path, timeout_s: float, max_rss_mb: int, spec_dir: Path):
        self.python, self.cwd, self.timeout_s, self.max_rss_mb = python, cwd, timeout_s, max_rss_mb
        self.spec_dir = spec_dir
        self.km: AsyncKernelManager | None = None
        self.kc = None
        self.lock = asyncio.Lock()
        self.busy = False

    @property
    def alive(self) -> bool:
        return self.km is not None and self.km.has_kernel

    async def start(self) -> None:
        if not self.python.exists():
            raise RuntimeError(f"Python du noyau introuvable : {self.python}")
        self.cwd.mkdir(parents=True, exist_ok=True)
        kdir = self.spec_dir / "saccade"
        kdir.mkdir(parents=True, exist_ok=True)
        (kdir / "kernel.json").write_text(json.dumps({
            "argv": [str(self.python), "-m", "ipykernel_launcher", "-f", "{connection_file}"],
            "display_name": "Saccade (noyau isolé)", "language": "python",
        }))
        ksm = KernelSpecManager(kernel_dirs=[str(self.spec_dir)])
        # transport IPC (sockets Unix locales, dossier privé 0700) : chemin court (limite ~104 caractères)
        ipc_dir = Path("/tmp") / f"saccade-{os.getuid()}"
        ipc_dir.mkdir(mode=0o700, exist_ok=True)
        self.km = AsyncKernelManager(kernel_name="saccade", kernel_spec_manager=ksm,
                                     transport="ipc", ip=str(ipc_dir / "k"))
        await self.km.start_kernel(cwd=str(self.cwd))
        self.kc = self.km.client()
        self.kc.start_channels()
        await self.kc.wait_for_ready(timeout=60)
        # matplotlib en PNG inline, sans backend interactif
        await self._run_silent("%matplotlib inline")

    async def _run_silent(self, code: str) -> None:
        msg_id = self.kc.execute(code, silent=True, store_history=False)
        while True:
            msg = await self.kc.get_iopub_msg(timeout=30)
            if msg["parent_header"].get("msg_id") == msg_id and msg["msg_type"] == "status" \
                    and msg["content"]["execution_state"] == "idle":
                return

    async def ensure(self) -> None:
        if not self.alive or not await self.km.is_alive():
            await self.start()

    async def shutdown(self) -> None:
        if self.kc:
            self.kc.stop_channels()
        if self.km and self.km.has_kernel:
            await self.km.shutdown_kernel(now=True)
        self.km, self.kc = None, None

    async def restart(self) -> None:
        await self.shutdown()
        await self.start()

    def _rss_mb(self) -> float:
        try:
            pid = self.km.provisioner.process.pid  # type: ignore[union-attr]
            return psutil.Process(pid).memory_info().rss / 1e6
        except Exception:  # noqa: BLE001
            return 0.0

    async def execute(self, code: str) -> CellResult:
        async with self.lock:
            await self.ensure()
            self.busy = True
            t0 = time.monotonic()
            res = CellResult(status="ok")
            msg_id = self.kc.execute(code, store_history=True, allow_stdin=False)
            deadline = t0 + self.timeout_s
            try:
                while True:
                    if time.monotonic() > deadline:
                        await self.km.interrupt_kernel()
                        res.status = "timeout"
                        res.outputs.append({"type": "error", "ename": "Timeout",
                                            "evalue": f"Cellule interrompue après {self.timeout_s:.0f} s", "traceback": []})
                        await self._drain_until_idle(msg_id, 10)
                        break
                    if self._rss_mb() > self.max_rss_mb:
                        res.status = "killed"
                        res.outputs.append({"type": "error", "ename": "MemoryLimit",
                                            "evalue": f"Noyau tué : mémoire > {self.max_rss_mb} Mo. Il a été redémarré (variables perdues).",
                                            "traceback": []})
                        await self.restart()
                        break
                    try:
                        msg = await self.kc.get_iopub_msg(timeout=0.5)
                    except (queue.Empty, asyncio.TimeoutError):
                        continue
                    if msg["parent_header"].get("msg_id") != msg_id:
                        continue
                    if self._handle(msg, res):
                        break
            finally:
                self.busy = False
            res.duration_ms = int((time.monotonic() - t0) * 1000)
            return res

    async def _drain_until_idle(self, msg_id: str, timeout_s: float) -> None:
        end = time.monotonic() + timeout_s
        while time.monotonic() < end:
            try:
                msg = await self.kc.get_iopub_msg(timeout=0.5)
            except (queue.Empty, asyncio.TimeoutError):
                continue
            if msg["parent_header"].get("msg_id") == msg_id and msg["msg_type"] == "status" \
                    and msg["content"]["execution_state"] == "idle":
                return
        await self.restart()

    @staticmethod
    def _handle(msg: dict, res: CellResult) -> bool:
        t, c = msg["msg_type"], msg["content"]
        if t == "status" and c["execution_state"] == "idle":
            return True
        if t == "execute_input":
            res.execution_count = c.get("execution_count")
        elif t == "stream":
            if res.outputs and res.outputs[-1]["type"] == "stream" and res.outputs[-1]["name"] == c["name"]:
                res.outputs[-1]["text"] += c["text"]
            else:
                res.outputs.append({"type": "stream", "name": c["name"], "text": c["text"]})
        elif t in ("display_data", "execute_result"):
            data = c.get("data", {})
            if CHECK_MIME in data:
                res.checks.append(data[CHECK_MIME])
            kept = {m: data[m] for m in KEEP_MIMES if m in data}
            if CHECK_MIME in data:
                kept[CHECK_MIME] = data[CHECK_MIME]
            res.outputs.append({"type": "display", "data": kept})
        elif t == "error":
            res.status = "error"
            res.outputs.append({"type": "error", "ename": c["ename"], "evalue": c["evalue"],
                                "traceback": c.get("traceback", [])})
        return False
