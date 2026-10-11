import type { ReactNode } from "react";
import { motion, useReducedMotion, type Variants } from "motion/react";

/* Dessin technique au trait, animé avec Motion : un seul jaune, un seul poids de trait, pas de remplissage.
   Les traits se tracent quand le schéma entre dans l'écran ; des impulsions parcourent ensuite les fils. */
export const draw: Variants = {
  hidden: { pathLength: 0, opacity: 0 },
  visible: (i: number = 0) => ({ pathLength: 1, opacity: 1, transition: { pathLength: { delay: i * 0.07, duration: 0.9, ease: [0.19, 1, 0.22, 1] }, opacity: { delay: i * 0.07, duration: 0.01 } } }),
};
export const fade: Variants = {
  hidden: { opacity: 0, y: 4 },
  visible: (i: number = 0) => ({ opacity: 1, y: 0, transition: { delay: 0.25 + i * 0.07, duration: 0.5 } }),
};

export function Sheet({ w, h, children, label }: { w: number; h: number; children: ReactNode; label: string }) {
  return (
    <motion.svg className="dg" viewBox={`0 0 ${w} ${h}`} role="img" aria-label={label} initial="hidden" whileInView="visible" viewport={{ amount: 0.35, once: true }}>
      {children}
    </motion.svg>
  );
}

export const Line = ({ d, i = 0, dashed = false, dim = false }: { d: string; i?: number; dashed?: boolean; dim?: boolean }) =>
  dashed ? (
    <motion.path d={d} className={`dg-dash ${dim ? "dim" : ""}`} variants={fade} custom={i} />
  ) : (
    <motion.path d={d} className={dim ? "dim" : ""} variants={draw} custom={i} />
  );

export const Label = ({ x, y, children, i = 0, anchor = "start", cls = "" }: { x: number; y: number; children: ReactNode; i?: number; anchor?: "start" | "middle" | "end"; cls?: string }) => (
  <motion.text x={x} y={y} textAnchor={anchor} className={cls} variants={fade} custom={i}>
    {children}
  </motion.text>
);

export const box = (cx: number, cy: number, w: number, h: number) => `M${cx - w / 2} ${cy - h / 2}h${w}v${h}h${-w}z`;
/** fil à angles droits entre le bord droit de A et le bord gauche de B */
export const wire = (x1: number, y1: number, x2: number, y2: number) => {
  const mx = Math.round((x1 + x2) / 2);
  return y1 === y2 ? `M${x1} ${y1}H${x2}` : `M${x1} ${y1}H${mx}V${y2}H${x2}`;
};

/** Impulsion qui parcourt un fil pendant la fenêtre [a, b] (fractions de la boucle), dans un sens ou dans l'autre. */
export function Pulse({ d, a, b, loop, reverse = false }: { d: string; a: number; b: number; loop: number; reverse?: boolean }) {
  const reduced = useReducedMotion();
  if (reduced) return null;
  const from = reverse ? 0.78 : 0;
  const to = reverse ? 0 : 0.78;
  return (
    <motion.path
      d={d}
      className="dg-pulse"
      initial={{ pathLength: 0.22, pathOffset: from, opacity: 0 }}
      animate={{ pathOffset: [from, from, to, to], opacity: [0, 1, 1, 0] }}
      transition={{ duration: loop, repeat: Infinity, ease: "linear", times: [0, a, b, Math.min(1, b + 0.01)], delay: 1.4 }}
    />
  );
}

export const fmt = (v: number) => (Math.abs(v) < 5e-5 ? "0" : v.toFixed(Math.abs(v) < 1 && v !== Math.round(v) ? 3 : 2)).replace(".", ",").replace("-", "−");
