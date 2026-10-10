import type { Mood } from "../lib/chouette";

/**
 * Chouette, dessinée au trait (esprit dessin technique Podium) : un vecteur net à toutes les tailles,
 * qui suit la couleur du contexte. Seuls les yeux changent selon l'humeur ; un clignement lent la rend vivante.
 */
type Eyes = { kind: "open"; dx: number; dy: number; r: number } | { kind: "closed" } | { kind: "sleepy" };

const EYES: Record<Mood, Eyes> = {
  idle: { kind: "open", dx: 0, dy: 0, r: 5 },
  listening: { kind: "open", dx: 0, dy: 1, r: 6.5 },
  thinking: { kind: "open", dx: 3.5, dy: -4, r: 4.5 },
  question: { kind: "open", dx: -2, dy: -1, r: 5.5 },
  hint: { kind: "open", dx: 2, dy: 0, r: 5 },
  proof: { kind: "closed" },
  sad: { kind: "sleepy" },
  offline: { kind: "sleepy" },
};

function Eye({ cx, e, big }: { cx: number; e: Eyes; big?: boolean }) {
  if (e.kind === "closed") return <path d={`M${cx - 11} 60 Q${cx} 48 ${cx + 11} 60`} className="ow-line" />;
  return (
    <g className="ow-eye" style={{ transformOrigin: `${cx}px 58px` }}>
      <circle cx={cx} cy={58} r={14} className="ow-iris" />
      {e.kind === "open" ? (
        <circle cx={cx + e.dx} cy={58 + e.dy} r={big ? e.r + 1.5 : e.r} className="ow-pupil" />
      ) : (
        <>
          <circle cx={cx} cy={62} r={4.5} className="ow-pupil" />
          <path d={`M${cx - 14} 56 H${cx + 14}`} className="ow-line" />
        </>
      )}
    </g>
  );
}

export default function Avatar({
  mood,
  size = 168,
  className = "",
}: {
  mood: Mood;
  size?: number;
  track?: boolean;
  hd?: boolean;
  className?: string;
}) {
  const e = EYES[mood] ?? EYES.idle;
  return (
    <div className={`owl owl-line mood-${mood} ${className}`} style={{ width: size, height: size }} aria-hidden="true">
      <svg viewBox="0 0 120 120" width="100%" height="100%">
        {/* corps + aigrettes */}
        <path d="M24 18 L42 31 H78 L96 18 V80 Q96 104 72 104 H48 Q24 104 24 80 Z" className="ow-body" />
        {/* disque facial */}
        <path d="M60 40 C40 36 28 48 30 62 C32 76 46 78 60 70 C74 78 88 76 90 62 C92 48 80 36 60 40 Z" className="ow-disc" />
        <Eye cx={46} e={e} big={mood === "question"} />
        <Eye cx={74} e={e} />
        {/* bec */}
        <path d="M60 66 L55.5 73 H64.5 Z" className="ow-beak" />
        {/* plastron : chevrons en pointillés */}
        <path d="M48 84 L54 88 L60 84 L66 88 L72 84" className="ow-dash" />
        <path d="M51 92 L56 95 L60 92 L64 95 L69 92" className="ow-dash" />
        {/* pattes */}
        <path d="M50 104 V110 M46 110 H54 M70 104 V110 M66 110 H74" className="ow-line" />
        {mood === "hint" && <path d="M104 6 V18 M98 12 H110" className="ow-spark" />}
        {mood === "question" && <path d="M100 12 Q100 5 106 6 Q112 8 107 15 Q104 18 104 21 M104 26 V27" className="ow-spark" />}
      </svg>
    </div>
  );
}
