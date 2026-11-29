// Atelier de schémas : Excalidraw 0.18 (MIT) chargé à la demande, scènes enregistrées dans workspace/diagrams (fichiers .excalidraw).
import Avatar from "../chouette/Avatar";
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { api, type DiagramMeta } from "../api";
import { useChouette, useTutorContext } from "../lib/chouette";
import { StudioChrome, useStudio } from "../studio/Studio";
import "@excalidraw/excalidraw/index.css";

(window as unknown as { EXCALIDRAW_ASSET_PATH: string }).EXCALIDRAW_ASSET_PATH = "/excalidraw/";

const Excalidraw = lazy(() => import("@excalidraw/excalidraw").then((m) => ({ default: m.Excalidraw })));

const TEMPLATES = [
  { id: "m01-backprop-graphe", title: "Graphe de calcul — de mémoire", context: "m01-backprop", hint: "Redessine L = (a·b + c)·f : nœuds, valeurs du forward, puis les gradients de chaque arête en partant de la sortie." },
  { id: "m01-backprop-fanout", title: "Fan-out et accumulation", context: "m01-backprop", hint: "Dessine b = a·a + a. Combien de chemins de a vers b ? Écris la contribution de chacun." },
  { id: "m01-backprop-mlp", title: "Le MLP 2 → 16 → 16 → 1", context: "m01-backprop", hint: "Dessine les couches, annote les formes des tenseurs et entoure ce qui est appris." },
];

type Api = {
  getSceneElements: () => readonly unknown[];
  getAppState: () => Record<string, unknown>;
  getFiles: () => Record<string, unknown>;
  updateScene: (s: { elements: readonly unknown[] }) => void;
};

function isDark() {
  return document.documentElement.dataset.theme === "dark" || (!document.documentElement.dataset.theme && matchMedia("(prefers-color-scheme: dark)").matches);
}

export default function Diagrams() {
  const [params, setParams] = useSearchParams();
  const [list, setList] = useState<DiagramMeta[]>([]);
  const [current, setCurrent] = useState<{ id: string; title: string; context?: string | null; initial: Record<string, unknown> | null } | null>(null);
  const [status, setStatus] = useState("");
  const [aiPrompt, setAiPrompt] = useState("");
  const [generating, setGenerating] = useState(false);
  const xApi = useRef<Api | null>(null);
  const timer = useRef<number | undefined>(undefined);
  const { say } = useChouette();
  useTutorContext({ kind: current ? "diagram" : "today", ref: current ? current.id : "schemas", label: current ? `Schéma · ${current.title}` : "Schémas" });
  const studio = useStudio();
  const [left, setLeft] = useState<number | null>(null);
  useEffect(() => {
    if (left === null) return;
    if (left <= 0) {
      setLeft(null);
      say("Temps écoulé ! Compare maintenant avec le cours : qu'est-ce qui manque sur ton schéma ?", { mood: "question", ms: 8000 });
      return;
    }
    const t = window.setTimeout(() => setLeft(left - 1), 1000);
    return () => window.clearTimeout(t);
  }, [left, say]);
  const chrono = (
    <button className="studio-close" onClick={() => setLeft(left === null ? 300 : null)} title="Redessiner de mémoire, sans regarder le cours">
      {left === null ? "De mémoire · 5 min" : `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")} · arrêter`}
    </button>
  );

  const refresh = useCallback(() => api.diagrams().then(setList).catch(() => setList([])), []);
  useEffect(() => {
    refresh();
  }, [refresh]);

  const open = useCallback(async (id: string, title: string, context?: string | null) => {
    let initial: Record<string, unknown> | null = null;
    try {
      initial = await api.diagram(id);
    } catch {
      initial = null; // nouveau schéma
    }
    const meta = (initial?.saccade as { title?: string; context?: string } | undefined) ?? {};
    setCurrent({ id, title: meta.title ?? title, context: meta.context ?? context, initial });
    lastVersion.current = null;
    setStatus(initial ? "chargé" : "nouveau");
  }, []);

  useEffect(() => {
    const id = params.get("id");
    if (id) open(id, params.get("title") ?? id, params.get("context"));
  }, [params, open]);

  const save = useCallback(async () => {
    if (!current || !xApi.current) return;
    const scene = {
      type: "excalidraw",
      version: 2,
      source: "saccade",
      elements: xApi.current.getSceneElements(),
      appState: { viewBackgroundColor: (xApi.current.getAppState().viewBackgroundColor as string) ?? "#ffffff" },
      files: xApi.current.getFiles(),
      saccade: { title: current.title, context: current.context },
    };
    await api.saveDiagram(current.id, scene);
    setStatus(`enregistré à ${new Date().toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}`);
    refresh();
  }, [current, refresh]);

  const lastVersion = useRef<number | null>(null);
  const onChange = useCallback((elements: readonly { version: number }[]) => {
    const v = elements.reduce((acc, e) => acc + e.version, 0);
    if (lastVersion.current === null || lastVersion.current === v) {
      lastVersion.current = v; // premier rendu ou simple mouvement : rien à enregistrer
      return;
    }
    lastVersion.current = v;
    window.clearTimeout(timer.current);
    setStatus("modifié…");
    timer.current = window.setTimeout(save, 1200);
  }, [save]);

  async function exportAs(kind: "svg" | "png") {
    if (!xApi.current || !current) return;
    const lib = await import("@excalidraw/excalidraw");
    const opts = { elements: xApi.current.getSceneElements() as never, appState: { ...xApi.current.getAppState(), exportBackground: true } as never, files: xApi.current.getFiles() as never };
    const blob = kind === "svg" ? new Blob([(await lib.exportToSvg(opts)).outerHTML], { type: "image/svg+xml" }) : await lib.exportToBlob({ ...opts, mimeType: "image/png" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `${current.id}.${kind}`;
    a.click();
  }

  async function generateWithChouette() {
    if (!current || !xApi.current || aiPrompt.trim().length < 8) return;
    setGenerating(true);
    setStatus("La chouette structure le mécanisme…");
    try {
      const plan = await api.generateDiagram(aiPrompt.trim(), current.context ?? current.title);
      const lib = await import("@excalidraw/excalidraw");
      const width = 230, height = 96, gapX = 110, gapY = 85;
      const cols = Math.min(3, Math.ceil(Math.sqrt(plan.nodes.length)));
      const positions = new Map(plan.nodes.map((n, i) => [n.id, { x: 80 + (i % cols) * (width + gapX), y: 80 + Math.floor(i / cols) * (height + gapY) }]));
      const skeleton: Record<string, unknown>[] = [];
      plan.nodes.forEach((n, i) => {
        const p = positions.get(n.id)!;
        skeleton.push({ id: n.id, type: "rectangle", x: p.x, y: p.y, width, height, roundness: { type: 3 }, backgroundColor: i === 0 ? "#d7f0ff" : "#fdfbf7", strokeColor: "#4a2b20", label: { text: n.detail ? `${n.label}\n${n.detail}` : n.label, fontSize: 18 } });
      });
      plan.edges.forEach((e, i) => {
        const a = positions.get(e.from), b = positions.get(e.to);
        if (!a || !b) return;
        skeleton.push({ id: `edge-${i}`, type: "arrow", x: a.x + width / 2, y: a.y + height / 2, points: [[0, 0], [b.x - a.x, b.y - a.y]], strokeColor: "#a44f2d", endArrowhead: "arrow", label: e.label ? { text: e.label, fontSize: 14 } : undefined });
      });
      const elements = lib.convertToExcalidrawElements(skeleton as never, { regenerateIds: false });
      xApi.current.updateScene({ elements });
      setCurrent({ ...current, title: plan.title });
      setAiPrompt("");
      setStatus("schéma généré · à vérifier et modifier");
    } catch (e) {
      setStatus(e instanceof Error ? e.message : "génération indisponible");
    } finally {
      setGenerating(false);
    }
  }

  const initialData = useMemo(() => {
    if (!current?.initial) return { appState: { viewBackgroundColor: "transparent" } };
    const { elements, appState, files } = current.initial as { elements?: unknown[]; appState?: Record<string, unknown>; files?: Record<string, unknown> };
    return { elements: elements ?? [], appState: { ...(appState ?? {}), collaborators: new Map() }, files: files ?? {} };
  }, [current]);

  return (
    <div className="page" style={{ paddingBottom: 40 }}>
      <div className="section-head" style={{ marginBottom: 20 }}>
        <div>
          <span className="eyebrow">Atelier</span>
          <h1 className="display" style={{ fontSize: 44, marginTop: 10 }}>
            Schémas
          </h1>
          <p className="lead" style={{ marginTop: 10 }}>
            Redessiner de mémoire, c'est vérifier qu'on a compris.
            <span className="trail"> Tes schémas sont enregistrés en .excalidraw dans ton workspace, exportables en SVG et PNG.</span>
          </p>
        </div>
      </div>
      <div className="draw-shell">
        <nav className="draw-list" aria-label="Mes schémas">
          <span className="eyebrow">À dessiner</span>
          {TEMPLATES.map((t) => (
            <button key={t.id} className={current?.id === t.id ? "active" : ""} onClick={() => setParams({ id: t.id, title: t.title, context: t.context })}>
              <div style={{ fontSize: 14 }}>{t.title}</div>
              <div className="dim" style={{ fontSize: 12 }}>
                {list.some((d) => d.id === t.id) ? "commencé" : "à faire"}
              </div>
            </button>
          ))}
          <span className="eyebrow" style={{ display: "block", marginTop: 20 }}>
            Mes schémas
          </span>
          {list.filter((d) => !TEMPLATES.some((t) => t.id === d.id)).map((d) => (
            <button key={d.id} className={current?.id === d.id ? "active" : ""} onClick={() => setParams({ id: d.id, title: d.title })}>
              <div style={{ fontSize: 14 }}>{d.title}</div>
              <div className="dim" style={{ fontSize: 12 }}>
                {new Date(d.updated_at * 1000).toLocaleDateString("fr-FR")}
              </div>
            </button>
          ))}
          <button
            className="btn small"
            style={{ width: "auto", marginTop: 12 }}
            onClick={() => {
              const id = `libre-${Date.now().toString(36)}`;
              setParams({ id, title: "Schéma libre" });
            }}
          >
            + Nouveau schéma
          </button>
        </nav>
        <div className={`draw-canvas ${studio.on ? "is-studio" : ""}`} ref={studio.ref}>
          <StudioChrome on={studio.on} kind="Schéma · atelier" title={current?.title ?? ""} onClose={studio.close} actions={chrono} />
          <div className="window-bar">
            <span className="dot" />
            <span className="dot" />
            <span className="dot" />
            <span className="label">{current ? current.title : "aucun schéma ouvert"}</span>
            <span className="grow" />
            {current && (
              <>
                <span>{status}</span>
                <button className="btn small ghost" onClick={() => exportAs("svg")}>
                  SVG
                </button>
                <button className="btn small ghost" onClick={() => exportAs("png")}>
                  PNG
                </button>
                {current.context && (
                  <Link className="btn small ghost" to={`/parcours/${current.context}`}>
                    Leçon
                  </Link>
                )}
                {!studio.on && (
                  <button className="btn small primary" onClick={studio.open}>
                    Plein écran
                  </button>
                )}
              </>
            )}
          </div>
          {current ? (
            <>
              <form className="diagram-ai" onSubmit={(e) => { e.preventDefault(); void generateWithChouette(); }}>
                <Avatar mood="hint" size={56} />
                <label htmlFor="diagram-prompt"><strong>Construire avec la chouette</strong><span>Décris un mécanisme ; elle crée les nœuds et les relations, puis tu gardes la main.</span></label>
                <input id="diagram-prompt" value={aiPrompt} onChange={(e) => setAiPrompt(e.target.value)} placeholder="Ex. le pipeline de SAM 3, de l’invite au masque suivi dans la vidéo" />
                <button type="submit" disabled={generating || aiPrompt.trim().length < 8}>{generating ? "Construction…" : "Créer le schéma"}</button>
              </form>
              {TEMPLATES.find((t) => t.id === current.id) && (
                <div className="notice" style={{ borderRadius: 0 }}>
                  {TEMPLATES.find((t) => t.id === current.id)!.hint}{" "}
                  <button className="btn small ghost" onClick={() => say("Quand tu as fini, compare avec le graphe interactif de la section 2. Où ton dessin diffère-t-il ?", { mood: "question" })}>
                    Et ensuite ?
                  </button>
                </div>
              )}
              <div className="excal" key={current.id}>
                <Suspense fallback={<div className="dim" style={{ padding: 24 }}>Chargement d'Excalidraw…</div>}>
                  <Excalidraw
                    excalidrawAPI={(a: unknown) => (xApi.current = a as Api)}
                    initialData={initialData as never}
                    onChange={onChange as never}
                    theme={studio.on || isDark() ? "dark" : "light"}
                    langCode="fr-FR"
                    UIOptions={{ canvasActions: { loadScene: false, saveToActiveFile: false, export: false } }}
                  />
                </Suspense>
              </div>
            </>
          ) : (
            <div style={{ display: "grid", placeItems: "center", flex: 1, padding: 40, textAlign: "center" }}>
              <div>
                <Avatar mood="idle" size={190} />
                <p className="lead" style={{ marginTop: 10 }}>
                  Choisis un schéma à dessiner
                  <span className="trail"> ou crée-en un nouveau.</span>
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
