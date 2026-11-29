import { useState } from "react";
import { api, type DueReview, type QaCard } from "../api";
import Markdown from "../components/Markdown";
import { normalizeMath } from "../lib/chouette";
import { useLoad } from "../lib/data";
import { useChouette, useTutorContext } from "../lib/chouette";
import { changeText } from "./Learn";

const STATE_LABEL: Record<string, string> = {
  unseen: "non vu",
  seen: "vu",
  helped: "aidé",
  solo: "refait seul",
  transferred: "transféré",
  review: "à revoir",
};

export default function Mastery() {
  const { data, reload } = useLoad("mastery", api.mastery);
  const { data: due, reload: reloadDue } = useLoad("due", api.reviewsDue);
  const { data: cards, reload: reloadCards } = useLoad("cards-due", api.cardsDue);
  const [active, setActive] = useState<DueReview | null>(null);
  useTutorContext(active ? { kind: "review", ref: `review:${active.id}`, label: `Révision · ${active.concept_id}` } : { kind: "today", ref: "mastery", label: "Maîtrise" });
  if (!data) return <div className="page muted">Chargement…</div>;
  const refresh = () => {
    reload();
    reloadDue();
    reloadCards();
  };
  return (
    <div className="page">
      <span className="eyebrow">Progression</span>
      <h1>Ta progression</h1>
      <p className="notice">
        Limites assumées : un check vert prouve un <em>comportement</em> du code sur des cas testés ; la restitution est auto-évaluée. Aucun état ne
        change sans tentative enregistrée — il n'existe pas de bouton « j'ai compris ».
      </p>

      <section id="revisions" style={{ marginTop: 20 }}>
        <h2 style={{ fontSize: 18 }}>Révisions dues ({due?.length ?? 0})</h2>
        {due?.length === 0 && <p className="muted">Rien à réviser aujourd'hui.</p>}
        {due?.map((r) => (
          <ReviewCard key={r.id} r={r} active={active?.id === r.id} onOpen={() => setActive(r)} onDone={refresh} />
        ))}
      </section>

      <section id="cartes" style={{ marginTop: 24 }}>
        <h2 style={{ fontSize: 18 }}>Questions à rejouer ({cards?.length ?? 0})</h2>
        <p className="muted" style={{ fontSize: 13.5 }}>
          Les questions que tu as posées à la chouette et choisi de retenir reviennent à J+1, J+3 et J+7. Essaie de répondre de tête avant de dévoiler.
        </p>
        {cards?.length === 0 && <p className="muted">Aucune question à rejouer aujourd'hui.</p>}
        {cards?.map((c) => (
          <QaReview key={c.review_id} c={c} onDone={refresh} />
        ))}
      </section>

      <section style={{ marginTop: 24 }}>
        <h2 style={{ fontSize: 18 }}>Concepts</h2>
        <table className="data">
          <thead>
            <tr>
              <th>Concept</th>
              <th>État</th>
              <th>Preuve</th>
              <th>Erreurs récurrentes</th>
              <th>Prochaine révision</th>
            </tr>
          </thead>
          <tbody>
            {data.concepts.map((c) => (
              <tr key={c.concept_id}>
                <td>{c.title}</td>
                <td>
                  <span className={`state-pill state-${c.state}`}>{STATE_LABEL[c.state]}</span>
                </td>
                <td className="mono" style={{ fontSize: 12 }}>{c.evidence_attempt_id ? `tentative #${c.evidence_attempt_id}` : "—"}</td>
                <td>{Object.entries(c.recurring_errors).map(([t, n]) => <span key={t} className="badge todo" style={{ marginRight: 4 }}>{t} ×{n}</span>)}</td>
                <td>{c.next_review ?? "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <div className="grid-2" style={{ marginTop: 24 }}>
        <section>
          <h2 style={{ fontSize: 18 }}>Historique des transitions</h2>
          {data.events.length === 0 && <p className="muted">Aucune transition encore.</p>}
          <ul style={{ fontSize: 13, paddingLeft: 18 }}>
            {data.events.map((e) => (
              <li key={e.id}>
                {new Date(e.at).toLocaleString("fr-FR")} — <strong>{e.concept_id}</strong> : {STATE_LABEL[e.from_state]} → {STATE_LABEL[e.to_state]} <span className="muted">({e.reason})</span>
              </li>
            ))}
          </ul>
        </section>
        <section>
          <h2 style={{ fontSize: 18 }}>Tentatives</h2>
          <table className="data" style={{ fontSize: 12.5 }}>
            <tbody>
              {data.attempts.slice(0, 25).map((a) => (
                <tr key={a.id}>
                  <td className="mono">#{a.id}</td>
                  <td>{a.exercise_id}</td>
                  <td>{a.result}</td>
                  <td>aide {a.help_level_max}</td>
                  <td>{a.error_tags.join(", ")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      </div>
      <p style={{ marginTop: 20 }}>
        <button className="btn small" onClick={async () => {
          const blob = new Blob([JSON.stringify(await api.exportAll(), null, 2)], { type: "application/json" });
          const a = document.createElement("a");
          a.href = URL.createObjectURL(blob);
          a.download = `saccade-export-${new Date().toISOString().slice(0, 10)}.json`;
          a.click();
        }}>
          Exporter tout (JSON)
        </button>
      </p>
    </div>
  );
}

function ReviewCard({ r, active, onOpen, onDone }: { r: DueReview; active: boolean; onOpen: () => void; onDone: () => void }) {
  const [answer, setAnswer] = useState("");
  const [rubric, setRubric] = useState<boolean[]>(() => (r.exercise.rubric ?? []).map(() => false));
  const [result, setResult] = useState<{ passed: boolean; self_assessed: boolean; evidence: Record<string, unknown>; changes: { concept_id: string; from: string; to: string; reason: string }[]; notes: string[] } | null>(null);
  const { pulse, say } = useChouette();
  return (
    <div className="card" style={{ marginBottom: 10 }}>
      <div className="row" style={{ justifyContent: "space-between" }}>
        <span>
          <strong>{r.concept_id}</strong> · {r.kind.replace("d", "J+")} · dû le {r.due_on}
        </span>
        {!active && <button className="btn small primary" onClick={onOpen}>Commencer</button>}
      </div>
      {active && (
        <div className="stack" style={{ marginTop: 10 }}>
          <p style={{ fontFamily: "var(--font-text)", fontSize: 17, margin: 0 }}>{r.exercise.prompt}</p>
          {r.exercise.kind === "numeric" ? (
            <input type="text" inputMode="decimal" value={answer} onChange={(e) => setAnswer(e.target.value)} aria-label="Ta réponse numérique" disabled={!!result} />
          ) : (
            <>
              <textarea value={answer} onChange={(e) => setAnswer(e.target.value)} aria-label="Ta réponse" disabled={!!result} />
              <fieldset>
                <legend className="muted" style={{ fontSize: 12 }}>Auto-évaluation (après avoir écrit)</legend>
                {(r.exercise.rubric ?? []).map((item, i) => (
                  <label key={i} className="row" style={{ gap: 6, alignItems: "flex-start" }}>
                    <input type="checkbox" checked={rubric[i]} disabled={!!result} onChange={(e) => setRubric(rubric.map((v, k) => (k === i ? e.target.checked : v)))} />
                    <span>{item}</span>
                  </label>
                ))}
              </fieldset>
            </>
          )}
          {!result ? (
            <button
              className="btn primary"
              disabled={!answer.trim()}
              onClick={async () => {
                const res = await api.answerReview(r.id, answer, r.exercise.kind === "open" ? rubric : undefined);
                setResult(res);
                if (res.passed) pulse("proof");
                say(res.passed ? (res.changes.length ? `Révision réussie. Progression : ${changeText(res.changes as never)}.` : "Révision réussie.") : "Pas encore. Cette notion reviendra bientôt : c'est comme ça qu'on consolide.", { mood: res.passed ? "proof" : "sad" });
              }}
            >
              Valider (sans aide)
            </button>
          ) : (
            <div className={`notice ${result.passed ? "ok" : "err"}`}>
              {result.passed ? "Réussi" : "Pas encore"} {result.self_assessed ? "(auto-évalué)" : "(vérifié par le serveur)"}
              {"expected" in result.evidence && <> — attendu {String(result.evidence.expected)}, ta réponse {String(result.evidence.got)}</>}
              {result.changes.length > 0 && <div>Maîtrise : {changeText(result.changes as never)}</div>}
              {result.notes.map((n, i) => <div key={i}>{n}</div>)}
              <div><button className="btn small" style={{ marginTop: 6 }} onClick={onDone}>Fermer</button></div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}


/** Carte « Rejoue » : la question d'abord, la réponse au clic, puis une auto-évaluation déclarée comme telle. */
function QaReview({ c, onDone }: { c: QaCard; onDone: () => void }) {
  const [shown, setShown] = useState(false);
  const [busy, setBusy] = useState(false);
  const answer = async (result: "ok" | "again") => {
    if (!c.review_id) return;
    setBusy(true);
    await api.answerCard(c.review_id, result);
    setBusy(false);
    onDone();
  };
  return (
    <div className="qa-review">
      <div className="row" style={{ justifyContent: "space-between" }}>
        <strong>{c.question.split("\n\n>")[0]}</strong>
        <span className={`src-badge ${c.source === "verified" ? "ok" : "gen"}`}>{c.source === "verified" ? "corrigé vérifié" : "générée"}</span>
      </div>
      {shown ? (
        <>
          <div className="prose chat-prose" style={{ marginTop: 10 }}>
            <Markdown source={normalizeMath(c.answer)} />
          </div>
          <div className="row" style={{ marginTop: 10 }}>
            <button className="btn small primary" disabled={busy} onClick={() => answer("ok")}>
              Je savais
            </button>
            <button className="btn small" disabled={busy} onClick={() => answer("again")}>
              À revoir demain
            </button>
            <span className="muted" style={{ fontSize: 12 }}>
              Auto-évaluation : elle planifie la révision, elle ne compte pas comme une preuve de maîtrise.
            </span>
          </div>
        </>
      ) : (
        <button className="btn small" style={{ marginTop: 10 }} onClick={() => setShown(true)}>
          Dévoiler la réponse
        </button>
      )}
    </div>
  );
}
