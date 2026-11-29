import { useNavigate } from "react-router-dom";
import Markdown from "../components/Markdown";
import { normalizeMath, useChouette, type Anchor, type ChatMessage } from "../lib/chouette";
import TraceLine from "./Thinking";

/** Sections imposées au modèle en mode « réponse directe » ; les autres modes restent en un seul bloc. */
export function splitSections(text: string): { title: string | null; body: string }[] {
  const parts = text.split(/^###\s+(.+)$/m);
  const out: { title: string | null; body: string }[] = [];
  if (parts[0].trim()) out.push({ title: null, body: parts[0] });
  for (let i = 1; i < parts.length; i += 2) out.push({ title: parts[i].trim(), body: parts[i + 1] ?? "" });
  return out;
}

/** Revenir au passage d'où vient la question : la page, puis le texte, surligné un instant. */
export function useGoToAnchor() {
  const nav = useNavigate();
  const { setChatOpen } = useChouette();
  return (a: Anchor) => {
    setChatOpen(false);
    if (window.location.pathname !== a.path) nav(a.path);
    const needle = a.text.replace(/\s+/g, " ").trim().slice(0, 60);
    let tries = 0;
    const find = () => {
      const walker = document.createTreeWalker(document.querySelector("main") ?? document.body, NodeFilter.SHOW_TEXT);
      for (let n = walker.nextNode(); n; n = walker.nextNode()) {
        const i = (n.textContent ?? "").replace(/\s+/g, " ").indexOf(needle.slice(0, 24));
        if (i < 0 || !n.parentElement) continue;
        n.parentElement.scrollIntoView({ block: "center", behavior: "smooth" });
        n.parentElement.classList.add("anchor-flash");
        window.setTimeout(() => n.parentElement?.classList.remove("anchor-flash"), 2600);
        return;
      }
      if (++tries < 12) window.setTimeout(find, 150); // la page se charge encore
    };
    window.setTimeout(find, 350);
  };
}

/** Un message du fil, rendu comme un document : étiquette dans la marge, texte à droite, filets entre les parties. */
export default function AnswerCard({ msg }: { msg: ChatMessage; compact?: boolean }) {
  const { retain, setIntent, busy } = useChouette();
  const goTo = useGoToAnchor();

  if (msg.role === "user")
    return (
      <div className="doc-row doc-user">
        <span className="doc-tag">{msg.via === "redis" ? "Tu redis" : msg.via === "variante" ? "Ta réponse" : "Toi"}</span>
        <div>
          {msg.quote && (
            <button type="button" className="doc-quote" onClick={() => msg.anchor && goTo(msg.anchor)} disabled={!msg.anchor} title={msg.anchor ? "Revenir à ce passage" : undefined}>
              {msg.quote}
              {msg.anchor && <span>revenir au passage ↗</span>}
            </button>
          )}
          <p className="doc-question">{msg.text}</p>
        </div>
      </div>
    );

  if (msg.role === "offline")
    return (
      <div className="doc-row doc-note">
        <span className="doc-tag">Hors ligne</span>
        <p>{msg.text}</p>
      </div>
    );

  if (msg.role === "verdict" && msg.verdict)
    return (
      <div className={`doc-row doc-verdict is-${msg.verdict.kind}`}>
        <span className="doc-tag">Verdict</span>
        <div>
          <p className="doc-verdict-title">{msg.verdict.title}</p>
          {msg.verdict.lines.map((l) => (
            <p key={l}>{l}</p>
          ))}
        </div>
      </div>
    );

  if (msg.role === "variant")
    return (
      <div className="doc-row">
        <span className="doc-tag">Variante</span>
        <div>
          <div className="prose chat-prose">
            <Markdown source={normalizeMath(msg.text)} />
          </div>
          <p className="doc-hint">Même mécanisme, autres valeurs. Réponds par un nombre dans la barre ; la valeur attendue est calculée par le serveur.</p>
        </div>
      </div>
    );

  const sections = splitSections(normalizeMath(msg.text));
  const verified = msg.meta?.source === "verified";
  return (
    <article className={`doc ${msg.done ? "done" : "streaming"}`}>
      <div className="doc-row doc-meta">
        <span className="doc-tag">La chouette</span>
        <div className="doc-meta-line">
          {msg.meta && <span>{verified ? `corrigé vérifié · ${msg.meta.solution?.title}` : "générée · non vérifiée"}</span>}
          {msg.meta && <span>{msg.meta.level_name}</span>}
          <TraceLine steps={msg.steps ?? []} done={!!msg.done} />
        </div>
      </div>
      {!msg.text && (
        <div className="doc-row">
          <span className="doc-tag" />
          <div className="doc-skeleton" aria-hidden="true">
            <span />
            <span />
            <span />
          </div>
        </div>
      )}
      {sections.map((s, i) => (
        <section key={i} className="doc-row doc-sec">
          <span className="doc-tag">{s.title ?? ""}</span>
          <div className="prose chat-prose">
            <Markdown source={s.body} />
          </div>
        </section>
      ))}
      {msg.done && (
        <div className="doc-row doc-actions">
          <span className="doc-tag" />
          <div>
            <button type="button" onClick={() => setIntent("restate")} disabled={busy}>
              Redis-le
            </button>
            <button type="button" onClick={() => setIntent("variant")} disabled={busy}>
              Variante
            </button>
            <button type="button" onClick={() => void retain(msg.id)} disabled={!!msg.saved}>
              {msg.saved ? "En révision" : "Retenir"}
            </button>
            <button type="button" onClick={() => void navigator.clipboard?.writeText(msg.text)}>
              Copier
            </button>
            {msg.saved && (
              <span className="doc-saved">révisions : {msg.saved.map((d) => new Date(d).toLocaleDateString("fr-FR", { day: "numeric", month: "short" })).join(", ")}</span>
            )}
          </div>
        </div>
      )}
    </article>
  );
}
