import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import Icon from "../components/Icons";
import { useChouette, type AnswerMode, type Intent } from "../lib/chouette";
import { lockScroll } from "../motion/motion";
import AnswerCard from "./AnswerCard";
import Avatar from "./Avatar";

const MODES: { id: AnswerMode; label: string; help: string }[] = [
  { id: "direct", label: "Réponse", help: "Réponse complète : réponse, pourquoi, exemple, piège." },
  { id: "pas_a_pas", label: "Pas à pas", help: "Explication en étapes numérotées jusqu'à la réponse." },
  { id: "indice", label: "Indice", help: "Un seul indice précis, sans la réponse finale." },
];
const INTENTS: { id: Intent; label: string; placeholder: string }[] = [
  { id: "ask", label: "Question", placeholder: "Ta question…" },
  { id: "restate", label: "Redis", placeholder: "Redis-le avec tes mots, en une ou deux phrases…" },
  { id: "variant", label: "Variante", placeholder: "Ta réponse (un nombre)…" },
];

const SUGGEST: Record<string, string[]> = {
  section: ["Explique-moi cette section simplement.", "Donne-moi un exemple chiffré.", "Quel est le piège classique ici ?"],
  cell: ["Donne-moi la solution de cette cellule.", "Pourquoi mon check échoue-t-il ?", "Explique-moi la consigne."],
  review: ["Rappelle-moi l'idée clé.", "Donne-moi un exemple pour me rafraîchir la mémoire."],
  video: ["Résume ce passage en trois points.", "Quelle est l'idée à retenir de cet extrait ?"],
  diagram: ["Quels nœuds et quelles arêtes faut-il dessiner ?", "Où vont les gradients sur ce schéma ?"],
  paper: ["Que montre vraiment cet article ?", "Quelle est la limite principale ?"],
  today: ["Par où commencer ?", "C'est quoi un gradient, en une minute ?", "Quelle différence entre IA, ML et deep learning ?"],
};
const ROTATING = ["Demande à la chouette…", "Pourquoi tanh plutôt que ReLU ?", "Explique-moi la rétropropagation", "Donne-moi un exemple chiffré", "Quel est le piège ici ?"];

function useViewport() {
  const [v, setV] = useState({ w: window.innerWidth, h: window.innerHeight });
  useEffect(() => {
    const on = () => setV({ w: window.innerWidth, h: window.innerHeight });
    window.addEventListener("resize", on);
    return () => window.removeEventListener("resize", on);
  }, []);
  return v;
}

/** L'onglet du bas se déploie en feuille : trois tailles (repos, ouvert, conversation), animées par un ressort. */
export default function CommandBar() {
  const { context, mood, speech, hush, chatOpen, setChatOpen, messages, busy, online, model, answerMode, setAnswerMode, clear, mode, intent, setIntent, lastAnswer, submit } = useChouette();
  const [input, setInput] = useState("");
  const [hint, setHint] = useState(0);
  const field = useRef<HTMLTextAreaElement>(null);
  const log = useRef<HTMLDivElement>(null);
  const lastLen = useRef(0);
  const vp = useViewport();
  const reduced = useReducedMotion();
  const showOwl = mode !== "hidden";
  const talking = messages.length > 0;

  // trois tailles ; la barre mesure 56 px et reste le bas de la feuille
  const size = !chatOpen
    ? { width: Math.min(560, vp.w - 28), height: 56 }
    : talking
      ? { width: Math.min(1040, vp.w - 28), height: Math.min(900, Math.round(vp.h * 0.86)) }
      : { width: Math.min(760, vp.w - 28), height: Math.min(430, Math.round(vp.h * 0.7)) };

  useEffect(() => {
    if (chatOpen) window.setTimeout(() => field.current?.focus(), 80);
    lockScroll(chatOpen);
    if (chatOpen) document.documentElement.style.setProperty("--sheet-origin", `${window.scrollY + window.innerHeight / 2}px`);
    document.documentElement.classList.toggle("sheet-open", chatOpen);
    return () => {
      if (chatOpen) {
        lockScroll(false);
        document.documentElement.classList.remove("sheet-open");
      }
    };
  }, [chatOpen]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && chatOpen) setChatOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [chatOpen, setChatOpen]);
  useEffect(() => {
    if (chatOpen) return;
    const t = window.setInterval(() => setHint((h) => h + 1), 3800);
    return () => window.clearInterval(t);
  }, [chatOpen]);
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
  useLayoutEffect(() => {
    const el = log.current;
    if (!el) return;
    const near = el.scrollHeight - el.scrollTop - el.clientHeight < 180;
    const grew = messages.length !== lastLen.current;
    lastLen.current = messages.length;
    if (near || grew) el.scrollTo({ top: el.scrollHeight, behavior: grew ? "smooth" : "auto" });
  }, [messages, chatOpen]);
  useEffect(() => {
    if (intent !== "ask") field.current?.focus();
  }, [intent]);

  const send = (text?: string) => {
    const t = (text ?? input).trim();
    if (!t || busy) return;
    setInput("");
    void submit(t);
  };
  const cur = INTENTS.find((i) => i.id === intent) ?? INTENTS[0];
  const spring = reduced ? { duration: 0 } : { type: "spring" as const, stiffness: 240, damping: 30, mass: 0.9 };

  return (
    <>
      <AnimatePresence>
        {chatOpen && <motion.div className="sheet-veil" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.35 }} onClick={() => setChatOpen(false)} />}
      </AnimatePresence>

      <div className={`dock ${chatOpen ? "open" : ""} ${busy ? "busy" : ""} ${talking ? "has-answer" : ""}`} role="complementary" aria-label="La chouette, ton tuteur">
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

        <motion.div className="sheet" initial={false} animate={size} transition={spring}>
          {chatOpen && (
            <>
              <i className="px-corner tl" />
              <i className="px-corner tr" />
              <i className="px-corner bl" />
              <i className="px-corner br" />
            </>
          )}

          <AnimatePresence initial={false}>
            {chatOpen && (
              <motion.div key="body" className="sheet-body" initial={{ opacity: 0 }} animate={{ opacity: 1, transition: { delay: 0.16, duration: 0.3 } }} exit={{ opacity: 0, transition: { duration: 0.1 } }}>
                <header className="sheet-head">
                  <strong>La chouette</strong>
                  <span className="sheet-ctx">voit : {context.label}</span>
                  <span className="sheet-status">{online === false ? "hors ligne" : busy ? "réfléchit" : "en ligne"}</span>
                  <span className="sheet-spacer" />
                  <div className="sheet-modes" role="radiogroup" aria-label="Type de réponse">
                    {MODES.map((m) => (
                      <button type="button" key={m.id} role="radio" aria-checked={answerMode === m.id} title={m.help} onClick={() => setAnswerMode(m.id)}>
                        {m.label}
                      </button>
                    ))}
                  </div>
                  {talking && (
                    <button type="button" className="sheet-link" onClick={clear}>
                      Effacer
                    </button>
                  )}
                  <button type="button" className="sheet-link" onClick={() => setChatOpen(false)} aria-label="Fermer (Échap)">
                    Échap
                  </button>
                </header>

                <div className="sheet-log" ref={log} aria-live="polite" data-lenis-prevent>
                  {!talking && (
                    <div className="sheet-empty">
                      <p className="sheet-hello">Pose ta question, je te réponds directement.</p>
                      <p className="sheet-sub">Ensuite, redis-le avec tes mots ou rejoue une variante : c'est ce qui fait retenir.</p>
                      <ul className="sheet-suggest">
                        {(SUGGEST[context.kind] ?? SUGGEST.today).map((s, i) => (
                          <motion.li key={s} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.22 + i * 0.06 }}>
                            <button type="button" onClick={() => send(s)}>
                              <span>{s}</span>
                              <Icon name="arrow" size={14} />
                            </button>
                          </motion.li>
                        ))}
                      </ul>
                    </div>
                  )}
                  <div className="doc-thread">
                    {messages.map((m) => (
                      <motion.div key={m.id} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35, ease: [0.19, 1, 0.22, 1] }}>
                        <AnswerCard msg={m} />
                      </motion.div>
                    ))}
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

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
                <Avatar mood={busy ? "thinking" : mood} size={36} track={false} />
              </span>
            )}
            {chatOpen && lastAnswer && (
              <div className="bar-intents" role="tablist" aria-label="Geste">
                {INTENTS.map((i) => (
                  <button type="button" key={i.id} role="tab" aria-selected={intent === i.id} disabled={busy} onClick={() => setIntent(i.id)}>
                    {i.label}
                    {intent === i.id && <motion.span layoutId="intent-underline" className="bar-intent-line" transition={spring} />}
                  </button>
                ))}
              </div>
            )}
            <label htmlFor="chouette-in" className="sr-only">
              Question à la chouette
            </label>
            <textarea
              id="chouette-in"
              ref={field}
              rows={1}
              value={input}
              inputMode={intent === "variant" ? "decimal" : "text"}
              onFocus={() => setChatOpen(true)}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  send();
                }
              }}
              placeholder={!chatOpen ? ROTATING[hint % ROTATING.length] : intent === "ask" ? `Ta question sur « ${context.label} »…` : cur.placeholder}
            />
            {chatOpen ? (
              <button className="dock-send" type="submit" disabled={busy || !input.trim()} aria-label="Envoyer">
                <Icon name="arrow" size={18} />
              </button>
            ) : (
              <span className="kchip">⌘J</span>
            )}
          </form>
        </motion.div>
        {chatOpen && model && <p className="dock-foot">Modèle local {model} · rien ne quitte ta machine · les réponses « générées » peuvent contenir des erreurs</p>}
      </div>
    </>
  );
}
