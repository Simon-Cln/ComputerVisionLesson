#!/usr/bin/env bash
# VisionLab.ai — lancement local (127.0.0.1 uniquement).
#   ./saccade.sh          → build du front puis serveur unique sur http://127.0.0.1:8765
#   ./saccade.sh dev      → serveur API (8765) + Vite en dev (http://127.0.0.1:5173)
#   ./saccade.sh test     → tous les code nodes (checks, serveur, front)
set -euo pipefail
ROOT="$(cd "$(dirname "$0")" && pwd)"
cd "$ROOT"

ensure() {
  [ -x kernel/.venv/bin/python ] || (cd kernel && uv sync)
  [ -x server/.venv/bin/python ] || (cd server && uv sync)
  [ -d web/node_modules ] || (cd web && npm install)
  if ! curl -s 127.0.0.1:11434/api/tags >/dev/null 2>&1; then
    echo "ℹ︎ Ollama n'est pas lancé : la chouette (le tuteur) sera hors ligne (le reste fonctionne). Pour l'activer : ollama serve"
  fi
}

case "${1:-start}" in
  start)
    ensure
    (cd web && npm run build)
    exec server/.venv/bin/python -c "from saccade.app import main; main()"
    ;;
  dev)
    ensure
    server/.venv/bin/python -c "from saccade.app import main; main()" &
    API=$!
    trap 'kill $API 2>/dev/null' EXIT
    cd web && npx vite
    ;;
  test)
    (cd kernel && .venv/bin/python -m pytest -q tests)
    (cd server && .venv/bin/python -m pytest -q -p no:warnings tests)
    (cd web && npm run typecheck && npm test && npx playwright test)
    ;;
  *) echo "usage: $0 [start|dev|test]"; exit 1 ;;
esac
