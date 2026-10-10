import { useState } from "react";
import { api, type Variant } from "../api";
import Icon from "../components/Icons";
import Markdown from "../components/Markdown";
import Thinking, { AnswerSkeleton } from "./Thinking";
import { normalizeMath, useChouette, type ChatMessage } from "../lib/chouette";

/** Sections imposées au modèle en mode « réponse directe » ; les autres modes restent en un seul bloc. */
const KINDS: Record<string, { cls: string; icon: string }> = {
  "réponse": { cls: "sec-answer", icon: "sparkle" },
  pourquoi: { cls: "sec-why", icon: "brain" },
  exemple: { cls: "sec-example", icon: "notebook" },
  "piège": { cls: "sec-trap", icon: "target" },
};

export function splitSections(text: string): { title: string | null; body: string }[] {
  const parts = text.split(/^###\s+(.+)$/m);
  const out: { title: string | null; body: string }[] = [];
  if (parts[0].trim()) out.push({ title: null, body: parts[0] });
  for (let i = 1; i < parts.length; i += 2) out.push({ title: parts[i].trim(), body: parts[i + 1] ?? "" });
  return out;
}

const close = (a: number, b: number) => Math.abs(a - b) <= 1e-6 * Math.max(1, Math.abs(b));
function parseNum(s: string): number | null {
  const t = s.replace(",", ".").replace("−", "-").replace(/\s/g, "");
  const frac = t.match(/^(-?\d+(?:\.\d+)?)\/(-?\d+(?:\.\d+)?)$/);
  if (frac) return Number(frac[1]) / Number(frac[2]);
  const n = Number(t);
  return Number.isFinite(n) && t !== "" ? n : null;
}

export default function AnswerCard({ msg, compact = false }: { msg: ChatMessage; compact?: boolean }) {
  const { say } = useChouette();
  const [panel, setPanel] = useState<"none" | "restate" | "variant">("none");
  const [restate, setRestate] = useState("");
  const [verdict, setVerdict] = useState<{ verdict: string; manque: string; bravo: string } | null>(null);
  const [variant, setVariant] = useState<Variant | null>(null);
  const [vAnswer, setVAnswer] = useState("");
  const [vResult, setVResult] = useState<boolean | null>(null);
  const [saved, setSaved] = useState<string[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const sections = splitSections(normalizeMath(msg.text));
  const verified = msg.meta?.source === "verified";
  const question = msg.question ?? "";

  async function retain(extra: { restatement?: string; restate_verdict?: string } = {}) {
    if (saved) return;
    const r = await api.addCard({ question, answer: msg.text, context_ref: msg.contextRef, source: verified ? "verified" : "generated", ...extra });
    setSaved(r.due);
  }

  async function checkRestate() {
    setBusy(true);
    setErr(null);
    try {
      const v = await api.restate(question, msg.text, restate, msg.contextRef);
      setVerdict(v);
      await retain({ restatement: restate, restate_verdict: v.verdict });
      say(v.verdict === "juste" ? "Exactement. Je te la redonne dans un jour, puis trois, puis sept." : "Presque ! Regarde le morceau qui manque, puis ça repart en révision.", {
        mood: v.verdict === "juste" ? "proof" : "hint",
        ms: 5000,
      });
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function loadVariant() {
    setPanel("variant");
    if (variant) return;
    setBusy(true);
    setErr(null);
    try {
      setVariant(await api.variant(question, msg.text, msg.contextRef));
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  function checkVariant() {
    if (!variant) return;
    const n = parseNum(vAnswer);
    const ok = n !== null && close(n, variant.expected);
    setVResult(ok);
    if (ok) say("Bravo, refait seul sur d'autres valeurs. C'est exactement ce qui fixe la notion.", { mood: "proof", ms: 4500 });
  }

  return (
    <div className={`answer ${compact ? "compact" : ""} ${msg.done ? "done" : "streaming"}`}>
      {msg.meta && (
        <div className="answer-head">
          <span className={`src-badge ${verified ? "ok" : "gen"}`} title={verified ? msg.meta.solution?.verified_by : "Réponse rédigée par le modèle local, sans corrigé de référence"}>
            <Icon name={verified ? "proof" : "sparkle"} size={13} />
            {verified ? `Corrigé vérifié · ${msg.meta.solution?.title}` : "Générée · non vérifiée"}
          </span>
          <span className="mode-tag">{msg.meta.level_name}</span>
        </div>
      )}
      {!msg.text && (
        <>
          <Thinking verified={verified} />
          <AnswerSkeleton />
        </>
      )}
      <div className="answer-secs">
        {sections.map((s, i) => {
          const k = s.title ? KINDS[s.title.toLowerCase()] : undefined;
          return (
            <section key={i} className={`ans-sec ${k?.cls ?? ""}`} style={{ animationDelay: `${Math.min(i, 3) * 90}ms` }}>
              {s.title && (
                <h4>
                  {k && <Icon name={k.icon} size={14} />} {s.title}
                </h4>
              )}
              <div className="prose chat-prose">
                <Markdown source={s.body} />
              </div>
            </section>
          );
        })}
      </div>

      {msg.done && (
        <div className="answer-actions">
          <button className={`chip-btn ${panel === "restate" ? "on" : ""}`} onClick={() => setPanel(panel === "restate" ? "none" : "restate")}>
            <Icon name="predict" size={14} /> Redis-le
          </button>
          <button className={`chip-btn ${panel === "variant" ? "on" : ""}`} onClick={loadVariant}>
            <Icon name="joystick" size={14} /> Variante
          </button>
          <button className={`chip-btn ${saved ? "on" : ""}`} onClick={() => retain()} disabled={!!saved}>
            <Icon name="clock" size={14} /> {saved ? "En révision" : "Retenir"}
          </button>
          <button className="chip-btn ghost" onClick={() => navigator.clipboard?.writeText(msg.text)} title="Copier la réponse">
            Copier
          </button>
        </div>
      )}

      {panel === "restate" && (
        <div className="answer-panel">
          <label className="ap-label" htmlFor={`rs-${msg.id}`}>
            Dis-le avec tes mots, en une ou deux phrases. C'est en le reformulant qu'on retient.
          </label>
          <textarea id={`rs-${msg.id}`} rows={2} value={restate} onChange={(e) => setRestate(e.target.value)} placeholder="Pour moi, ça veut dire que…" />
          <div className="row" style={{ justifyContent: "space-between" }}>
            <span className="dim" style={{ fontSize: 12 }}>
              Ajouté ensuite aux révisions J+1, J+3, J+7.
            </span>
            <button className="btn small primary" onClick={checkRestate} disabled={busy || restate.trim().length < 8}>
              {busy ? "Je compare…" : "Comparer"}
            </button>
          </div>
          {verdict && (
            <div className={`verdict v-${verdict.verdict === "juste" ? "ok" : verdict.verdict === "presque" ? "mid" : "bad"}`}>
              <strong>{verdict.verdict === "juste" ? "Juste" : verdict.verdict === "presque" ? "Presque" : "À revoir"}</strong>
              {verdict.bravo && <span>{verdict.bravo}</span>}
              {verdict.manque && (
                <span>
                  <em>Il manque :</em> {verdict.manque}
                </span>
              )}
            </div>
          )}
        </div>
      )}

      {panel === "variant" && (
        <div className="answer-panel">
          {busy && !variant && <span className="dim">Je prépare une variante… (la réponse est calculée par le serveur, pas devinée)</span>}
          {variant && (
            <>
              <span className="ap-label">Même mécanisme, autres valeurs :</span>
              <div className="prose chat-prose">
                <Markdown source={normalizeMath(variant.question)} />
              </div>
              <div className="row">
                <input
                  type="text"
                  value={vAnswer}
                  onChange={(e) => {
                    setVAnswer(e.target.value);
                    setVResult(null);
                  }}
                  onKeyDown={(e) => e.key === "Enter" && checkVariant()}
                  placeholder="Ta réponse (nombre)"
                  style={{ flex: 1 }}
                />
                <button className="btn small primary" onClick={checkVariant} disabled={!vAnswer.trim()}>
                  Vérifier
                </button>
              </div>
              {vResult !== null && (
                <div className={`verdict ${vResult ? "v-ok" : "v-bad"}`}>
                  <strong>{vResult ? "Juste" : "Pas encore"}</strong>
                  <span>
                    Réponse : {variant.answer} · {variant.method || variant.expr}
                  </span>
                </div>
              )}
            </>
          )}
        </div>
      )}
      {saved && <p className="answer-saved">Révisions prévues le {saved.map((d) => new Date(d).toLocaleDateString("fr-FR", { day: "numeric", month: "short" })).join(", ")}.</p>}
      {err && <p className="answer-err">{err}</p>}
    </div>
  );
}
