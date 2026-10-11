import { useEffect, useRef, useState } from "react";
import Icon from "../components/Icons";
import { useChouette, type AnswerMode } from "../lib/chouette";
import AnswerCard from "./AnswerCard";
import Avatar from "./Avatar";

const MODES: { id: AnswerMode; label: string; help: string }[] = [
  { id: "direct", label: "Réponse", help: "Réponse complète : réponse, pourquoi, exemple, piège." },
  { id: "pas_a_pas", label: "Pas à pas", help: "Explication en étapes numérotées jusqu'à la réponse." },
  { id: "indice", label: "Indice", help: "Un seul indice précis, sans la réponse finale." },
];

const KIND_ICON: Record<string, string> = { section: "cours", cell: "notebook", review: "clock", paper: "book", today: "sparkle", video: "video", diagram: "schema" };

const SUGGEST: Record<string, string[]> = {
  section: ["Explique-moi cette section simplement.", "Donne-moi un exemple chiffré.", "Quel est le piège classique ici ?"],
  cell: ["Donne-moi la solution de cette cellule.", "Pourquoi mon check échoue-t-il ?", "Explique-moi la consigne."],
  review: ["Rappelle-moi l'idée clé.", "Donne-moi un exemple pour me rafraîchir la mémoire."],
  video: ["Résume ce passage en trois points.", "Quelle est l'idée à retenir de cet extrait ?"],
  diagram: ["Quels nœuds et quelles arêtes faut-il dessiner ?", "Où vont les gradients sur ce schéma ?"],
  paper: ["Que montre vraiment cet article ?", "Quelle est la limite principale ?"],
  today: ["Par où commencer ?", "C'est quoi un gradient, en une minute ?", "Quelle différence entre IA, ML et deep learning ?"],
};

export default function CommandBar() {
  const { context, mood, speech, hush, chatOpen, setChatOpen, messages, busy, online, model, answerMode, setAnswerMode, ask, clear, mode } = useChouette();
  const [input, setInput] = useState("");
  const field = useRef<HTMLTextAreaElement>(null);
  const log = useRef<HTMLDivElement>(null);
  const lastLen = useRef(0);
  const [hint, setHint] = useState(0);
  useEffect(() => {
    if (chatOpen) return;
    const t = window.setInterval(() => setHint((h) => h + 1), 3800);
    return () => window.clearInterval(t);
  }, [chatOpen]);
  const ROTATING = ["Demande à Chouette…", "Pourquoi tanh plutôt que ReLU ?", "Explique-moi la rétropropagation", "Donne-moi un exemple chiffré", "Quel est le piège ici ?"];

  useEffect(() => {
    if (chatOpen) window.setTimeout(() => field.current?.focus(), 60);
  }, [chatOpen]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && chatOpen) setChatOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [chatOpen, setChatOpen]);
  // une bulle ne doit jamais gêner : elle s'efface au défilement ou au premier clic ailleurs
  useEffect(() => {
    if (!speech) return;
    const off = (e: Event) => {
      if (e.type === "pointerdown" && (e.target as HTMLElement).closest(".dock")) return;
      hush();
    };
    const t = window.setTimeout(() => {
      window.addEventListener("scroll", off, { passive: true });
      window.addEventListener("pointerdown", off, true);
    }, 400);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener("scroll", off);
      window.removeEventListener("pointerdown", off, true);
    };
  }, [speech, hush]);
  // défilement : suit la réponse en cours d'écriture, sans arracher la lecture si Simon remonte
  useEffect(() => {
    const el = log.current;
    if (!el) return;
    const near = el.scrollHeight - el.scrollTop - el.clientHeight < 160;
    const grew = messages.length !== lastLen.current;
    lastLen.current = messages.length;
    if (near || grew) el.scrollTo({ top: el.scrollHeight, behavior: grew ? "smooth" : "auto" });
  }, [messages, chatOpen]);

  const send = (text?: string) => {
    const t = (text ?? input).trim();
    if (!t || busy) return;
    setInput("");
    void ask(t);
  };
  const cur = MODES.find((m) => m.id === answerMode) ?? MODES[0];
  const showOwl = mode !== "hidden";

  return (
    <div className={`dock ${chatOpen ? "open" : ""} ${busy ? "busy" : ""} ${messages.length ? "has-answer" : ""}`} role="complementary" aria-label="Chouette, ton tuteur">
      {speech && !chatOpen && (
        <div className="dock-speech" key={speech.id} role="status">
          {showOwl && <Avatar mood={mood} size={104} className="dock-speech-owl" />}
          <div className="dock-speech-bubble">
            <p>{speech.text}</p>
            <div className="row" style={{ gap: 6 }}>
              {speech.actions?.map((a) => (
                <button
                  key={a.label}
                  className="chip-btn"
                  onClick={() => {
                    a.run();
                    hush();
                  }}
                >
                  {a.label}
                </button>
              ))}
              <button className="chip-btn" onClick={() => setChatOpen(true)}>
                Répondre
              </button>
              <button className="chip-btn ghost" onClick={hush} aria-label="Fermer">
                ✕
              </button>
            </div>
          </div>
        </div>
      )}

      {chatOpen && (
        <div className="dock-panel" data-lenis-prevent>
          <header className="dock-head">
            {showOwl && <Avatar mood={mood} size={56} track={false} />}
            <div style={{ flex: 1, minWidth: 0 }}>
              <div className="row" style={{ gap: 8 }}>
                <strong>Chouette</strong>
                {online === false ? <span className="status bad"><i />hors ligne</span> : <span className="status ok"><i />{busy ? "réfléchit" : "en ligne"}</span>}
              </div>
              <span className="dock-ctx">
                <Icon name={KIND_ICON[context.kind] ?? "sparkle"} size={13} /> Je vois : {context.label}
              </span>
            </div>
            {messages.length > 0 && (
              <button className="chip-btn ghost" onClick={clear} title="Nouvelle conversation">
                Effacer
              </button>
            )}
            <button className="chip-btn ghost" onClick={() => setChatOpen(false)} aria-label="Fermer (Échap)">
              Échap
            </button>
          </header>

          <div className="dock-log" ref={log} aria-live="polite">
            {messages.length === 0 && (
              <div className="dock-empty">
                <p className="dock-hello">
                  Pose ta question, je te réponds directement.
                  <span> Ensuite, redis-le avec tes mots ou fais une variante : c'est ce qui fait retenir.</span>
                </p>
                <div className="dock-suggest">
                  {(SUGGEST[context.kind] ?? SUGGEST.today).map((s) => (
                    <button key={s} onClick={() => send(s)}>
                      {s}
                      <Icon name="arrow" size={14} />
                    </button>
                  ))}
                </div>
              </div>
            )}
            {messages.map((m) =>
              m.role === "user" ? (
                <div key={m.id} className="msg-user">
                  {m.quote && <blockquote>{m.quote}</blockquote>}
                  {m.text}
                </div>
              ) : m.role === "offline" ? (
                <div key={m.id} className="msg-offline">
                  {m.text}
                </div>
              ) : (
                <AnswerCard key={m.id} msg={m} />
              ),
            )}
          </div>
        </div>
      )}

      <form
        className="dock-bar"
        onSubmit={(e) => {
          e.preventDefault();
          send();
        }}
        onClick={() => !chatOpen && setChatOpen(true)}
      >
        {showOwl && (
          <span className="dock-owl">
            <Avatar mood={busy ? "thinking" : mood} size={40} track={false} />
          </span>
        )}
        {chatOpen && (
          <div className="dock-modes" role="radiogroup" aria-label="Type de réponse" title={cur.help} style={{ ["--mi" as string]: MODES.findIndex((m) => m.id === answerMode) }}>
            <span className="dock-modes-thumb" aria-hidden="true" />
            {MODES.map((m) => (
              <button type="button" key={m.id} role="radio" aria-checked={answerMode === m.id} onClick={() => setAnswerMode(m.id)}>
                {m.label}
              </button>
            ))}
          </div>
        )}
        <label htmlFor="chouette-in" className="sr-only">
          Question à Chouette
        </label>
        <textarea
          id="chouette-in"
          ref={field}
          rows={1}
          value={input}
          onFocus={() => setChatOpen(true)}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              send();
            }
          }}
          placeholder={chatOpen ? `Ta question sur « ${context.label} »…` : ROTATING[hint % ROTATING.length]}
        />
        {chatOpen ? (
          <button className="dock-send" type="submit" disabled={busy || !input.trim()} aria-label="Envoyer">
            <Icon name="arrow" size={18} />
          </button>
        ) : (
          <span className="kchip">⌘J</span>
        )}
      </form>
      {chatOpen && model && <p className="dock-foot">Modèle local {model} · rien ne quitte ta machine · les réponses « générées » peuvent contenir des erreurs</p>}
    </div>
  );
}
