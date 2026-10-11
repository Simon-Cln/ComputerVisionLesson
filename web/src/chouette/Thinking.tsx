import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import type { TutorStep } from "../api";
import Avatar from "./Avatar";

/* Trace de la réponse : les étapes que le serveur exécute réellement (événements « step » du flux),
   affichées au fil de l'eau comme des appels d'outils. Rien n'est simulé : durées et résultats viennent du serveur. */
const LABEL: Record<string, string> = {
  lire_contexte: "Lire la page ouverte",
  chercher_corrige: "Chercher un corrigé vérifié",
  chercher_dans_le_cours: "Chercher dans le cours",
  generer: "Rédiger la réponse",
};
const fmtMs = (ms?: number) => (ms === undefined ? "" : ms < 0.1 ? "< 0,1 ms" : ms < 1000 ? `${ms < 10 ? ms.toFixed(1) : Math.round(ms)} ms` : `${(ms / 1000).toFixed(1).replace(".", ",")} s`);

export default function Trace({ steps, done }: { steps: TutorStep[]; done: boolean }) {
  const [open, setOpen] = useState(true);
  useEffect(() => {
    if (done) setOpen(false); // la réponse est là : la trace se replie, un clic la rouvre
  }, [done]);
  const running = steps.find((s) => s.status === "running");
  const total = steps.reduce((a, s) => a + (s.ms ?? 0), 0);
  const title = done ? `${steps.length} étapes · ${fmtMs(total)}` : running ? `${LABEL[running.tool] ?? running.tool}…` : "Chouette prépare sa réponse…";

  return (
    <div className={`trace ${done ? "is-done" : "is-live"}`}>
      <button type="button" className="trace-head" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
        <span className="trace-orb" aria-hidden="true">
          {!done && (
            <svg viewBox="0 0 40 40" className="trace-ring">
              <circle cx="20" cy="20" r="18" pathLength={100} />
            </svg>
          )}
          <Avatar mood={done ? "idle" : "thinking"} size={26} />
        </span>
        <span className={`trace-title ${done ? "" : "shimmer"}`}>{title}</span>
        <span className={`trace-chevron ${open ? "open" : ""}`} aria-hidden="true">
          ›
        </span>
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.ol
            className="trace-list"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.35, ease: [0.19, 1, 0.22, 1] }}
          >
            {steps.map((s) => (
              <motion.li key={s.id} className={`trace-row is-${s.status}`} initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.3 }}>
                <span className="trace-mark" aria-hidden="true" />
                <span className="trace-body">
                  <span className="trace-call">
                    <strong>{LABEL[s.tool] ?? s.tool}</strong>
                    <code>
                      {s.tool}({s.arg ? `"${s.arg.length > 44 ? s.arg.slice(0, 44) + "…" : s.arg}"` : ""})
                    </code>
                  </span>
                  {s.result && <span className="trace-result">{s.result}</span>}
                </span>
                <span className="trace-ms">{s.status === "running" ? "en cours" : s.status === "error" ? "échec" : fmtMs(s.ms)}</span>
              </motion.li>
            ))}
          </motion.ol>
        )}
      </AnimatePresence>
    </div>
  );
}

/** Squelette de réponse, le temps que les premiers mots arrivent. */
export function AnswerSkeleton() {
  return (
    <div className="ans-skeleton" aria-hidden="true">
      {[78, 92, 64].map((w, k) => (
        <span key={k} style={{ width: `${w}%`, animationDelay: `${k * 120}ms` }} />
      ))}
    </div>
  );
}
