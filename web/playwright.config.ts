import { defineConfig } from "@playwright/test";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

// Données et workspace JETABLES : le test ne touche jamais aux vraies données de Simon.
const tmp = mkdtempSync(join(tmpdir(), "saccade-e2e-"));

export default defineConfig({
  testDir: "e2e",
  timeout: 120_000,
  use: { baseURL: "http://127.0.0.1:5174", channel: "chrome", headless: true, viewport: { width: 1440, height: 900 } },
  webServer: [
    {
      command: `../server/.venv/bin/python -c "import uvicorn; uvicorn.run('saccade.app:create_app', factory=True, host='127.0.0.1', port=8766)"`,
      url: "http://127.0.0.1:8766/api/modules",
      env: { SACCADE_DATA: join(tmp, "data"), SACCADE_WORKSPACE: join(tmp, "ws"), SACCADE_OLLAMA_URL: "http://127.0.0.1:9" },
      reuseExistingServer: false,
    },
    {
      command: "npx vite --port 5174 --strictPort",
      url: "http://127.0.0.1:5174",
      env: { SACCADE_API: "http://127.0.0.1:8766" },
      reuseExistingServer: false,
    },
  ],
});
