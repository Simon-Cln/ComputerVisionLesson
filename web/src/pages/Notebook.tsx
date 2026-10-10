import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import { ApiError, api, type Cell, type Health, type NotebookDoc, type RunRecord } from "../api";
import CodeEditor from "../components/CodeEditor";
import Markdown from "../components/Markdown";
import Outputs from "../components/Outputs";
import { useChouette, useTutorContext } from "../lib/chouette";
import { changeText } from "./Learn";
import { StudioChrome, useStudio } from "../studio/Studio";

const MARKS = ["*Ta réponse :*", "*Ta restitution :*"];
const KIND_LABEL: Record<Cell["kind"], string> = {
  provided: "fourni",
  todo: "à toi · TODO(simon)",
  prediction: "prédiction",
  restitution: "restitution",
  check: "check",
};

function splitAnswer(src: string): { head: string; mark: string; answer: string } {
  for (const m of MARKS) {
    const i = src.indexOf(m);
    if (i >= 0) return { head: src.slice(0, i), mark: m, answer: src.slice(i + m.length).replace(/^\n/, "") };
  }
  return { head: src, mark: MARKS[0], answer: "" };
}

type CellState = Cell & { dirty?: boolean; running?: boolean; records?: RunRecord[]; gate?: { cell_id: string; title: string }[]; runError?: string };

export default function Notebook() {
  const { notebookId = "nb-01-micrograd" } = useParams();
  const { hash } = useLocation();
  const [doc, setDoc] = useState<NotebookDoc | null>(null);
  const [cells, setCells] = useState<CellState[]>([]);
  const [error, setError] = useState<ApiError | null>(null);
  const [health, setHealth] = useState<Health | null>(null);
  const [focus, setFocus] = useState<string | null>(null);
  const saveTimers = useRef<Record<string, number>>({});
  const { say, pulse, ask } = useChouette();

  const focusedCell = cells.find((c) => c.id === focus);
  const studio = useStudio();
  useTutorContext(doc ? { kind: "cell", ref: `${notebookId}#${focus ?? cells[0]?.id ?? ""}`, label: focusedCell ? `cellule ${focusedCell.id}` : doc.spec.title } : null);

  const load = useCallback(async () => {
    try {
      const d = await api.notebook(notebookId);
      setDoc(d);
      setCells(d.cells);
      setError(null);
    } catch (e) {
      setError(e as ApiError);
    }
  }, [notebookId]);

  useEffect(() => {
    load();
    api.health().then(setHealth).catch(() => setHealth(null));
  }, [load]);

  useEffect(() => {
    if (!hash || !cells.length) return;
    const el = document.getElementById(`cell-${hash.slice(1)}`);
    if (el) {
      el.scrollIntoView({ block: "center" });
      setFocus(hash.slice(1));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hash, cells.length]);

  const update = (id: string, patch: Partial<CellState>) => setCells((cs) => cs.map((c) => (c.id === id ? { ...c, ...patch } : c)));

  const save = useCallback(
    async (id: string, source: string) => {
      window.clearTimeout(saveTimers.current[id]);
      await api.saveCell(notebookId, id, source);
      update(id, { dirty: false });
    },
    [notebookId],
  );

  const edit = (id: string, source: string) => {
    update(id, { source, dirty: true });
    window.clearTimeout(saveTimers.current[id]);
    saveTimers.current[id] = window.setTimeout(() => save(id, source), 800);
  };

  const run = async (cell: CellState) => {
    update(cell.id, { running: true, gate: undefined, runError: undefined });
    window.clearTimeout(saveTimers.current[cell.id]);
    await Promise.all(cells.filter((c) => c.dirty && c.id !== cell.id).map((c) => save(c.id, c.source)));
    try {
      const r = await api.runCell(notebookId, cell.id, cell.source);
      update(cell.id, { running: false, outputs: r.outputs, execution_count: r.execution_count, records: r.records, dirty: false });
      const changes = r.records.flatMap((x) => x.changes);
      if (r.skipped_predictions?.length && !r.records.length)
        say("Exécuté sans pari. C'est permis ; un pari de 30 secondes avant aide juste à retenir.", { mood: "listening", ms: 4500 });
      const passed = r.records.filter((x) => x.check.passed);
      const failed = r.records.filter((x) => !x.check.passed);
      if (passed.length) {
        say(
          changes.length ? `Check vert, exécuté pour de vrai. Progression : ${changeText(changes)}.` : "Check vert. Et maintenant : saurais-tu expliquer pourquoi ça marche, sans relire ton code ?",
          { mood: "proof", ms: 7000 },
        );
      } else if (failed.length) {
        const tags = failed.flatMap((x) => x.check.error_tags);
        const ctx = { kind: "cell" as const, ref: `${notebookId}#${cell.id}`, label: `Cellule ${cell.id}` };
        say(
          tags.includes("not-implemented")
            ? "Le check attend ton implémentation. Tu veux la réponse commentée, ou juste un indice pour démarrer ?"
            : `Pas encore${tags.length ? ` (${tags.join(", ")})` : ""}. Je peux te montrer la solution, ou juste te dire où ça diverge.`,
          {
            mood: "sad",
            ms: 12000,
            actions: [
              { label: "Voir la réponse", run: () => void ask("Donne-moi la solution de cette cellule et explique-la.", { mode: "direct", context: ctx }) },
              { label: "Un indice", run: () => void ask("Où est-ce que ça diverge ? Juste un indice.", { mode: "indice", context: ctx }) },
            ],
          },
        );
      } else if (r.status === "error") pulse("sad", 1500);
      if (r.records.some((x) => x.unlocks)) say("Nouveau notebook débloqué : le moteur cassé. À toi de jouer au détective.", { mood: "proof" });
      api.health().then(setHealth).catch(() => undefined);
    } catch (e) {
      const err = e as ApiError;
      if (err.status === 409) {
        const det = err.detail as { missing: { cell_id: string; title: string }[] };
        update(cell.id, { running: false, gate: det.missing });
        say("Avant d'exécuter : écris ta prédiction. Elle sera figée, pour comparer ensuite.", { mood: "question", ms: 7000 });
        document.getElementById(`cell-${det.missing[0]?.cell_id}`)?.scrollIntoView({ block: "center", behavior: "smooth" });
      } else {
        update(cell.id, { running: false, runError: err.message });
      }
    }
  };

  if (error)
    return (
      <div className="page">
        <h1 className="h2">Notebook</h1>
        <p className={`notice ${error.status === 423 ? "" : "err"}`} style={{ marginTop: 20 }}>
          {error.status === 423 ? `🔒 ${error.message}` : error.message}
        </p>
        <Link className="arrow-link" to="/notebooks" style={{ marginTop: 20 }}>
          <span>Tous les notebooks</span>
        </Link>
      </div>
    );
  if (!doc) return <div className="page dim">Chargement…</div>;

  const kernelOk = health?.kernel.python_exists;
  const todo = cells.filter((c) => c.kind === "todo").length;
  return (
    <div className={`page narrow nb-page ${studio.on ? "is-studio" : ""}`} style={{ maxWidth: 920 + 64 }} ref={studio.ref} data-lenis-prevent={studio.on || undefined}>
      <StudioChrome on={studio.on} kind="Notebook · focus" title={doc.spec.title} onClose={studio.close} />
      <div className="breadcrumb">
        <Link to="/notebooks">Notebooks</Link> <span>/</span> <Link to={`/parcours/${doc.spec.module}`}>{doc.spec.module}</Link>
      </div>
      <div className="nb-head" style={{ marginTop: 14 }}>
        <div>
          <h1 className="display" style={{ fontSize: 40 }}>
            {doc.spec.title}
          </h1>
          <p className="dim mono" style={{ fontSize: 12, marginTop: 8 }} title={doc.path}>
            workspace/notebooks/{doc.path.split("/").pop()} · aussi ouvrable dans JupyterLab
          </p>
        </div>
        <div className="row">
          <span className="chip gr">{todo} cellules à toi</span>
          {doc.spec.minutes && <span className="chip">~{doc.spec.minutes} min</span>}
          {!studio.on && (
            <button className="btn small primary" onClick={studio.open}>
              Mode focus
            </button>
          )}
        </div>
      </div>
      <div className="kernel-bar" role="status">
        <span className="pulse" style={{ background: !kernelOk ? "var(--danger)" : health?.kernel.busy ? "var(--grad-fill)" : health?.kernel.alive ? "var(--ok)" : "var(--line-strong)" }} />
        <span>
          Noyau Python isolé ·{" "}
          {!health ? "statut inconnu" : !kernelOk ? "introuvable" : health.kernel.busy ? "occupé" : health.kernel.alive ? "actif" : "démarre à la première exécution"}
        </span>
        <span className="dim">Maj+Entrée exécute · ⌘S enregistre</span>
        <span style={{ flex: 1 }} />
        <button className="btn small" onClick={() => api.restartKernel().then(() => api.health().then(setHealth))}>
          Redémarrer
        </button>
      </div>
      {health && !kernelOk && (
        <p className="notice err">
          Exécution intégrée indisponible. Repli : <code>{health.kernel.fallback}</code>. Aucune exécution n'est simulée ici.
        </p>
      )}
      {cells.map((c) => (
        <CellView key={c.id} cell={c} focused={focus === c.id} onFocus={() => setFocus(c.id)} onEdit={(s) => edit(c.id, s)} onSave={() => save(c.id, c.source)} onRun={() => run(c)} />
      ))}
      {doc.versions.length > 0 && (
        <section className="side-card" style={{ marginTop: 32 }}>
          <span className="eyebrow">Versions · instantané à chaque check vert</span>
          <ul className="mono" style={{ fontSize: 12, paddingLeft: 18 }}>
            {doc.versions.slice(0, 10).map((v) => (
              <li key={v.id}>
                {new Date(v.created_at).toLocaleString("fr-FR")} — {v.reason}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

function CellView({ cell, focused, onFocus, onEdit, onSave, onRun }: { cell: CellState; focused: boolean; onFocus: () => void; onEdit: (s: string) => void; onSave: () => void; onRun: () => void }) {
  const [confirmReset, setConfirmReset] = useState(false);
  const isGate = cell.kind === "prediction" || cell.kind === "restitution";
  if (cell.cell_type === "markdown" && !isGate)
    return (
      <section id={`cell-${cell.id}`} className="nb-cell md-cell prose" style={{ fontSize: 16 }}>
        <Markdown source={cell.source} />
      </section>
    );
  if (isGate) return <GateCell cell={cell} onEdit={onEdit} onFocus={onFocus} />;
  const accent = cell.kind === "todo" ? "var(--grad-fill)" : cell.kind === "check" ? "var(--signal-fill)" : "var(--line-strong)";
  return (
    <section id={`cell-${cell.id}`} className={`nb-cell ${focused ? "focused" : ""}`} onFocusCapture={onFocus} aria-label={`Cellule ${cell.id} (${KIND_LABEL[cell.kind]})`}>
      <div className="window">
        <div className="window-bar">
          <span className="dot" style={{ background: accent }} />
          <span className="dot" />
          <span className="dot" />
          <span className="label">{KIND_LABEL[cell.kind]}</span>
          <span className="dim">· {cell.id}</span>
          {cell.execution_count != null && <span className="dim">[{cell.execution_count}]</span>}
          <span className="grow" />
          {cell.dirty && <span className="dim">non enregistré…</span>}
          {cell.kind === "todo" &&
            cell.source !== cell.template &&
            (confirmReset ? (
              <>
                <span>Remettre le gabarit ?</span>
                <button
                  className="btn small grad"
                  onClick={() => {
                    onEdit(cell.template);
                    setConfirmReset(false);
                  }}
                >
                  Oui
                </button>
                <button className="btn small" onClick={() => setConfirmReset(false)}>
                  Non
                </button>
              </>
            ) : (
              <button className="btn small ghost" onClick={() => setConfirmReset(true)}>
                Gabarit
              </button>
            ))}
          <button className="btn small primary" onClick={onRun} disabled={cell.running} aria-label={`Exécuter la cellule ${cell.id}`}>
            {cell.running ? "…" : "▶ Exécuter"}
          </button>
        </div>
        <CodeEditor value={cell.source} onChange={onEdit} onRun={onRun} onSave={onSave} label={`Code de la cellule ${cell.id}`} />
        {cell.gate && (
          <div className="nb-out">
            <p className="notice">
              Écris d'abord ta prédiction :{" "}
              {cell.gate.map((g) => (
                <a key={g.cell_id} href={`#${g.cell_id}`} style={{ marginRight: 8 }}>
                  {g.title}
                </a>
              ))}
            </p>
          </div>
        )}
        {cell.runError && (
          <div className="nb-out">
            <p className="notice err">{cell.runError}</p>
          </div>
        )}
        <Outputs outputs={cell.outputs} />
        {cell.records?.map((r, i) => (
          <div key={i} className="nb-out" role="status">
            <span className="dim">
              Tentative #{r.attempt_id} enregistrée · aide utilisée : {r.help_level}
              {r.snapshot ? ` · version ${r.snapshot.sha256.slice(0, 8)}` : ""}
            </span>
            {r.changes.length > 0 && <p className="notice ok">Progression : {changeText(r.changes)}</p>}
            {r.notes.map((n, k) => (
              <p key={k} className="notice">
                {n}
              </p>
            ))}
            {r.unlocks && (
              <p className="notice ok">
                Débloqué : <Link to={`/notebooks/${r.unlocks}`}>{r.unlocks}</Link>
              </p>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}

function GateCell({ cell, onEdit, onFocus }: { cell: CellState; onEdit: (s: string) => void; onFocus: () => void }) {
  const { head, mark, answer } = splitAnswer(cell.source);
  const filled = answer.trim().length >= 15;
  return (
    <section id={`cell-${cell.id}`} className={`nb-cell gate ${cell.kind}`} onFocusCapture={onFocus}>
      <div className="prose" style={{ fontSize: 16 }}>
        <Markdown source={head} />
      </div>
      <label className="sr-only" htmlFor={`ans-${cell.id}`}>
        {cell.kind === "restitution" ? "Ta restitution" : "Ta réponse"}
      </label>
      <textarea id={`ans-${cell.id}`} value={answer} onChange={(e) => onEdit(`${head}${mark}\n${e.target.value}`)} placeholder={cell.kind === "restitution" ? "Sans relire ton code…" : "Ta prédiction, même incertaine…"} />
      <div className="dim" style={{ fontSize: 12, marginTop: 6 }}>
        {filled ? "✓ remplie, elle sera figée à la prochaine exécution d'une cellule suivante" : "facultatif : un pari de 30 secondes aide à retenir"}
      </div>
    </section>
  );
}
