import { useEffect, useState } from "react";
import Avatar from "./Avatar";

/* Indicateur de réflexion : la chouette cherche du regard, un anneau orbite autour d'elle,
   et les étapes affichées sont celles que fait réellement le serveur (contexte → corrigés → rédaction). */
const STEPS = ["Je regarde la page que tu lis…", "Je cherche dans tes corrigés vérifiés…", "Je rédige la réponse…"];

export default function Thinking({ verified }: { verified?: boolean }) {
  const [i, setI] = useState(0);
  useEffect(() => {
    const t = window.setInterval(() => setI((x) => Math.min(x + 1, STEPS.length - 1)), 1400);
    return () => window.clearInterval(t);
  }, []);
  const label = verified && i === STEPS.length - 1 ? "Je relis le corrigé…" : STEPS[i];
  return (
    <div className="thinking" role="status" aria-live="polite">
      <span className="thinking-orb" aria-hidden="true">
        <svg viewBox="0 0 64 64" className="thinking-ring">
          <circle cx="32" cy="32" r="29" className="tr-track" />
          <circle cx="32" cy="32" r="29" className="tr-arc" pathLength={100} />
        </svg>
        <Avatar mood="thinking" size={40} />
      </span>
      <span className="thinking-text">
        <span key={label} className="shimmer">
          {label}
        </span>
        <span className="thinking-steps" aria-hidden="true">
          {STEPS.map((_, k) => (
            <i key={k} className={k < i ? "done" : k === i ? "now" : ""} />
          ))}
        </span>
      </span>
    </div>
  );
}

/** Squelette des quatre cartes, le temps que les premiers mots arrivent. */
export function AnswerSkeleton() {
  return (
    <div className="ans-skeleton" aria-hidden="true">
      {[78, 92, 64].map((w, k) => (
        <span key={k} style={{ width: `${w}%`, animationDelay: `${k * 120}ms` }} />
      ))}
    </div>
  );
}
