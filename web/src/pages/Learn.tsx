import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { api, type MasteryChange, type Module, type Prediction } from "../api";
import Markdown, { splitPredict } from "../components/Markdown";
import { useLoad } from "../lib/data";
import { useChouette, useTutorContext } from "../lib/chouette";

const STATE_LABEL: Record<string, string> = {
  unseen: "non vu",
  seen: "vu",
  helped: "aidé",
  solo: "refait seul",
  transferred: "transféré",
  review: "à revoir",
};

export function changeText(changes: MasteryChange[]) {
  return changes.map((c) => `${c.concept_id} : ${STATE_LABEL[c.from]} → ${STATE_LABEL[c.to]}`).join(" · ");
}

function useLevels() {
  const [levels, setLevels] = useState<Record<string, boolean>>(() => {
    try {
      return JSON.parse(localStorage.getItem("saccade.levels") || "") as Record<string, boolean>;
    } catch {
      return { rigueur: true, implementation: true };
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem("saccade.levels", JSON.stringify(levels));
    } catch {
      /* stockage indisponible */
    }
  }, [levels]);
  return [levels, setLevels] as const;
}

export default function Learn() {
  const { moduleId = "m01-backprop", sectionId } = useParams();
  const nav = useNavigate();
  const { data: mod, error } = useLoad(`module:${moduleId}`, () => api.module(moduleId), { cached: true });
  const { data: concepts } = useLoad("concepts", api.concepts, { cached: true });
  const { data: preds, reload: reloadPreds } = useLoad(`preds:${moduleId}`, () => api.predictions(`${moduleId}/`));
  const [levels, setLevels] = useLevels();
  const titles = useMemo(() => Object.fromEntries((concepts?.nodes ?? []).map((n) => [n.id, n.title])), [concepts]);

  const sections = mod?.sections ?? [];
  const isRestitution = sectionId === "restitution";
  const idx = isRestitution ? sections.length : Math.max(0, sections.findIndex((s) => s.id === sectionId));
  const section = isRestitution ? null : sections[idx];
  useTutorContext(
    mod && section ? { kind: "section", ref: `${mod.id}/${section.id}`, label: section.title } : mod ? { kind: "section", ref: `${mod.id}/restitution`, label: "Restitution" } : null,
  );

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [sectionId]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (t.closest("input, textarea, select, [contenteditable], .cm-editor") || e.metaKey || e.ctrlKey || e.altKey || !mod) return;
      if (e.key === "n") nav(idx < sections.length - 1 ? `/parcours/${mod.id}/${sections[idx + 1].id}` : `/parcours/${mod.id}/restitution`);
      if (e.key === "p" && idx > 0) nav(`/parcours/${mod.id}/${sections[idx - 1].id}`);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mod, idx, sections, nav]);

  if (error) return <div className="page notice err">Impossible de charger la leçon : {error.message}</div>;
  if (!mod) return <div className="page dim">Chargement…</div>;
  const done = new Set((preds ?? []).map((p) => p.context_ref));

  return (
    <div className="page">
      <div className="lesson-layout">
        <nav className="lesson-toc" aria-label="Sections de la leçon">
          <Link to={`/parcours/${mod.id}`} className="eyebrow" style={{ textDecoration: "none" }}>
            ← {mod.title}
          </Link>
          <ol>
            {sections.map((s, i) => (
              <li key={s.id}>
                <Link to={`/parcours/${mod.id}/${s.id}`} className={!isRestitution && i === idx ? "active" : ""} aria-current={!isRestitution && i === idx ? "page" : undefined}>
                  <span className={`dot ${done.has(`${mod.id}/${s.id}`) ? "done" : ""}`} aria-label={done.has(`${mod.id}/${s.id}`) ? "lu" : "à lire"} />
                  <span>{s.title}</span>
                </Link>
              </li>
            ))}
            <li>
              <Link to={`/parcours/${mod.id}/restitution`} className={isRestitution ? "active" : ""}>
                <span className="dot" />
                <span>Restitution sans aide</span>
              </Link>
            </li>
          </ol>
          <fieldset style={{ border: 0, padding: 0, marginTop: 22 }}>
            <legend className="eyebrow">Niveaux de lecture</legend>
            {[
              ["intuition", "Intuition", true],
              ["rigueur", "Rigueur", !!levels.rigueur],
              ["implementation", "Implémentation", !!levels.implementation],
            ].map(([k, label, on]) => (
              <label key={k as string} className="row" style={{ gap: 8, marginTop: 8, fontSize: 13.5 }}>
                <input type="checkbox" checked={on as boolean} disabled={k === "intuition"} onChange={(e) => setLevels({ ...levels, [k as string]: e.target.checked })} />
                {label}
              </label>
            ))}
          </fieldset>
          <p className="dim" style={{ fontSize: 12, marginTop: 18 }}>
            <kbd>n</kbd> / <kbd>p</kbd> : suivante / précédente
          </p>
        </nav>
        <article>
          {isRestitution ? (
            <Restitution mod={mod} />
          ) : section ? (
            <SectionView key={section.id} mod={mod} idx={idx} prediction={preds?.find((p) => p.context_ref === `${mod.id}/${section.id}`)} onPredicted={reloadPreds} levels={levels} titles={titles} />
          ) : null}
        </article>
        <div />
      </div>
    </div>
  );
}

function SectionView({ mod, idx, prediction, onPredicted, levels, titles }: { mod: Module; idx: number; prediction?: Prediction; onPredicted: () => void; levels: Record<string, boolean>; titles: Record<string, string> }) {
  const section = mod.sections[idx];
  const { before, question, after } = splitPredict(section.body);
  const ref = `${mod.id}/${section.id}`;
  const opts = { showLevels: levels, conceptTitles: titles };
  const prev = mod.sections[idx - 1];
  const next = mod.sections[idx + 1];
  const { say } = useChouette();
  useEffect(() => {
    if (question && !prediction) {
      const t = window.setTimeout(() => say("Petit pari avant la suite ? 30 secondes de prédiction aident à retenir. Tu peux aussi passer directement.", { mood: "question", ms: 6000 }), 1400);
      return () => window.clearTimeout(t);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ref]);
  return (
    <>
      <div className="breadcrumb">
        <Link to="/parcours">Parcours</Link> <span>/</span> <Link to={`/parcours/${mod.id}`}>{mod.title}</Link> <span>/</span>
        <span>
          Section {idx + 1} sur {mod.sections.length} · {section.minutes} min
        </span>
      </div>
      <h1 className="display" style={{ fontSize: "clamp(32px, 4vw, 48px)", margin: "16px 0 12px" }}>
        {section.title}
      </h1>
      {section.summary && (
        <p className="lead" style={{ fontSize: 19, margin: "0 0 28px" }}>
          <span className="trail">En bref : </span>
          {section.summary}
        </p>
      )}
      <div className="prose">
        <Markdown source={before} options={opts} />
        {question && <PredictBlock refId={ref} question={question} concepts={section.concepts} prediction={prediction} onDone={onPredicted} />}
        {!question || prediction ? (
          <Markdown source={after} options={opts} />
        ) : (
          <div className="hidden-rest" role="note">
            La suite apparaît dès que tu as parié, ou que tu choisis <strong>Voir directement</strong>.
          </div>
        )}
      </div>
      <nav className="pager" aria-label="Navigation entre sections">
        {prev ? (
          <Link to={`/parcours/${mod.id}/${prev.id}`}>
            <span className="dir">← Précédente</span>
            <div className="t">{prev.title}</div>
          </Link>
        ) : (
          <Link to={`/parcours/${mod.id}`}>
            <span className="dir">← Vue d'ensemble</span>
            <div className="t">{mod.title}</div>
          </Link>
        )}
        <Link className="next" to={next ? `/parcours/${mod.id}/${next.id}` : `/parcours/${mod.id}/restitution`}>
          <span className="dir">Suivante →</span>
          <div className="t">{next ? next.title : "Restitution sans aide"}</div>
        </Link>
      </nav>
    </>
  );
}

/** Trace honnête d'une section lue sans prédiction (la prédiction est facultative depuis le 10/10). */
export const SKIPPED = "(lu sans prédiction)";

function PredictBlock({ refId, question, concepts, prediction, onDone }: { refId: string; question: string; concepts: string[]; prediction?: Prediction; onDone: () => void }) {
  const [text, setText] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const { say, hush } = useChouette();
  async function submit(skip = false) {
    setBusy(true);
    setErr(null);
    try {
      const r = await api.predict(refId, skip ? SKIPPED : text, concepts);
      if (skip) {
        hush();
        onDone();
        return;
      }
      hush();
      say(r.changes.length ? `C'est noté et figé. Progression : ${changeText(r.changes)}. Lis la suite et compare.` : "C'est noté et figé. Lis la suite et compare avec ce que tu as écrit.", { mood: "proof", ms: 5500 });
      onDone();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="block block-predict" aria-labelledby={`pq-${refId}`}>
      <div className="row" style={{ justifyContent: "space-between" }}>
        <span className="block-title" id={`pq-${refId}`}>
          ✍ Ton pari, avant de lire la suite <span className="dim">(facultatif)</span>
        </span>
        {prediction && prediction.text !== SKIPPED && <span className="chip warn">figée le {new Date(prediction.created_at).toLocaleString("fr-FR")}</span>}
        {prediction?.text === SKIPPED && <span className="chip">lu sans prédiction</span>}
      </div>
      <Markdown source={question} />
      {prediction ? (
        prediction.text !== SKIPPED && <blockquote style={{ margin: "10px 0 0", whiteSpace: "pre-wrap", borderColor: "var(--ochre)" }}>{prediction.text}</blockquote>
      ) : (
        <div className="stack">
          <label className="sr-only" htmlFor={`pt-${refId}`}>
            Ta prédiction
          </label>
          <textarea id={`pt-${refId}`} value={text} onChange={(e) => setText(e.target.value)} placeholder="Ton raisonnement, même incertain. Une bonne prédiction peut être fausse." />
          <div className="row">
            <button className="btn primary" onClick={() => submit()} disabled={busy || text.trim().length < 10}>
              Figer mon pari
            </button>
            <button className="btn" onClick={() => submit(true)} disabled={busy}>
              Voir directement
            </button>
            <span className="dim" style={{ fontSize: 12.5 }}>
              Un pari faux fait souvent mieux retenir qu'une lecture passive.
            </span>
          </div>
          {err && <p className="notice err">{err}</p>}
        </div>
      )}
    </section>
  );
}

function Restitution({ mod }: { mod: Module }) {
  const [text, setText] = useState("");
  const [checks, setChecks] = useState<Record<string, boolean>>({});
  const [result, setResult] = useState<{ complete: boolean } | null>(null);
  const [started, setStarted] = useState<number | null>(null);
  const { setChatOpen, say } = useChouette();
  const items = Object.entries(mod.restitution.checklist);
  return (
    <>
      <div className="breadcrumb">
        <Link to="/parcours">Parcours</Link> <span>/</span> <Link to={`/parcours/${mod.id}`}>{mod.title}</Link>
      </div>
      <h1 className="display" style={{ fontSize: "clamp(32px, 4vw, 48px)", margin: "16px 0 20px" }}>
        Restitution sans aide
      </h1>
      <p className="lead">
        {mod.restitution.prompt}
        <span className="trail"> Sans relire le cours ni ton code.</span>
      </p>
      {!started ? (
        <div className="band round t-yellow" style={{ padding: 24, marginTop: 28 }}>
          <p style={{ marginTop: 0 }}>
            Compte une dizaine de minutes. La chouette se tait pendant ce temps. L'auto-évaluation qui suit est <strong>déclarative</strong> : elle est enregistrée comme telle, pas comme une preuve.
          </p>
          <button
            className="btn primary"
            onClick={() => {
              setStarted(Date.now());
              setChatOpen(false);
            }}
          >
            Commencer
          </button>
        </div>
      ) : (
        <div className="stack" style={{ marginTop: 28 }}>
          <label htmlFor="resti" className="sr-only">
            Ta restitution
          </label>
          <textarea id="resti" style={{ minHeight: 280 }} value={text} onChange={(e) => setText(e.target.value)} disabled={!!result} />
          <fieldset className="side-card" style={{ margin: 0 }}>
            <legend className="eyebrow">Auto-évaluation, critère par critère</legend>
            {items.map(([k, label]) => (
              <label key={k} className="row" style={{ gap: 10, alignItems: "flex-start", margin: "8px 0", flexWrap: "nowrap" }}>
                <input type="checkbox" checked={!!checks[k]} onChange={(e) => setChecks({ ...checks, [k]: e.target.checked })} disabled={!!result} />
                <span>{label}</span>
              </label>
            ))}
          </fieldset>
          <div className="row">
            <button
              className="btn primary"
              disabled={!!result || text.trim().length < 40}
              onClick={async () => {
                const r = await api.restitution(mod.id, text, Object.fromEntries(items.map(([k]) => [k, !!checks[k]])));
                setResult(r);
                say(r.complete ? "Restitution enregistrée. Prochaine étape pour « refait seul » : réussir une révision sans aide." : "Enregistrée. Le critère manquant deviendra ta prochaine révision.", { mood: r.complete ? "proof" : "hint" });
              }}
            >
              Enregistrer
            </button>
            <span className="dim" style={{ fontSize: 13 }}>
              {Math.round((Date.now() - started) / 60000)} min écoulées
            </span>
          </div>
          {result && <p className={`notice ${result.complete ? "ok" : ""}`}>{result.complete ? "Restitution enregistrée (auto-évaluée complète)." : "Restitution enregistrée comme incomplète."}</p>}
        </div>
      )}
    </>
  );
}
