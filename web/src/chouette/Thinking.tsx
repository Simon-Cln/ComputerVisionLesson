import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import type { TutorStep } from "../api";

/* Trace de la réponse : les étapes que le serveur exécute réellement (événements « step » du flux).
   Une seule ligne : l'étape en cours remplace la précédente, puis la ligne se fige en résumé. Un clic déplie le détail. */
const LABEL: Record<string, string> = {
  lire_contexte: "lit la page ouverte",
  chercher_corrige: "cherche un corrigé vérifié",
  chercher_dans_le_cours: "cherche dans le cours",
  generer: "rédige la réponse",
};
const fmtMs = (ms?: number) =>
  ms === undefined ? "" : ms < 0.1 ? "< 0,1 ms" : ms < 1000 ? `${ms < 10 ? ms.toFixed(1).replace(".", ",") : Math.round(ms)} ms` : `${(ms / 1000).toFixed(1).replace(".", ",")} s`;

export default function TraceLine({ steps, done }: { steps: TutorStep[]; done: boolean }) {
  const [open, setOpen] = useState(false);
  if (!steps.length) return <span className="trace-line is-live">prépare sa réponse</span>;
  const current = steps.find((s) => s.status === "running") ?? steps[steps.length - 1];
  const total = steps.reduce((a, s) => a + (s.ms ?? 0), 0);
  const failed = steps.some((s) => s.status === "error");
  const label = done || failed ? `${steps.length} étapes · ${fmtMs(total)}` : LABEL[current.tool] ?? current.tool;
  return (
    <>
      <button type="button" className={`trace-line ${done || failed ? "" : "is-live"}`} onClick={() => setOpen((o) => !o)} aria-expanded={open}>
        <AnimatePresence mode="wait" initial={false}>
          <motion.span key={label} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.22 }}>
            {label}
          </motion.span>
        </AnimatePresence>
        <span className={`trace-caret ${open ? "open" : ""}`} aria-hidden="true">
          ↓
        </span>
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.ol className="trace-detail" initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.35, ease: [0.19, 1, 0.22, 1] }}>
            {steps.map((s) => (
              <li key={s.id}>
                <code>
                  {s.tool}({s.arg ? `"${s.arg.length > 48 ? s.arg.slice(0, 48) + "…" : s.arg}"` : ""})
                </code>
                <span>{s.result ?? (s.status === "running" ? "en cours" : "")}</span>
                <em>{s.status === "error" ? "échec" : fmtMs(s.ms)}</em>
              </li>
            ))}
          </motion.ol>
        )}
      </AnimatePresence>
    </>
  );
}
