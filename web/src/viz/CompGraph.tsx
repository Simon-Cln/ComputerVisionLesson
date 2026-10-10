import { useMemo, useState } from "react";
import { PRESETS, backwardSteps, forward, numericGrad } from "./graphEngine";

const W = 150;
const H = 54;
const fmt = (x: number) => (Number.isInteger(x) ? String(x) : x.toFixed(3));

/** Graphe de calcul interactif : forward en sarcelle, backward pas à pas en vermillon. */
export default function CompGraph({ preset = "basic" }: { preset?: string }) {
  const p = PRESETS[preset] ?? PRESETS.basic;
  const [leaves, setLeaves] = useState<Record<string, number>>(p.leaves);
  const [step, setStep] = useState(0);
  const [accumulate, setAccumulate] = useState(true);
  const values = useMemo(() => forward(p, leaves), [p, leaves]);
  const steps = useMemo(() => backwardSteps(p, values, accumulate), [p, values, accumulate]);
  const final = steps[steps.length - 1];
  const showGrads = step > 0;
  const state = showGrads ? steps[step - 1] : null;
  const active = new Set((state?.contributions ?? []).map((c) => `${c.from}:${c.edge}`));
  const byId = Object.fromEntries(p.nodes.map((n) => [n.id, n]));
  const done = step === steps.length;

  const caption = (() => {
    if (step === 0) return "Forward : chaque nœud calcule sa valeur (sarcelle). Aucun gradient encore. Avance avec « Pas suivant ».";
    if (!state || state.node === null) return `Graine : ∂${p.output}/∂${p.output} = 1. On va parcourir le graphe à l'envers.`;
    const n = byId[state.node];
    const parts = state.contributions.map(
      (c) => `∂${p.output}/∂${c.to} ${accumulate ? "+=" : "="} ${fmt(c.upstream)} × ${fmt(c.local)} = ${fmt(c.value)}`,
    );
    return `${n.label} : gradient amont ${fmt(c0(state))}, dérivée locale ${n.op === "+" ? "1 (l'addition distribue)" : "= l'autre entrée (la multiplication échange)"} ⇒ ${parts.join(" ; ")}`;
  })();

  function c0(s: typeof state) {
    return s?.contributions[0]?.upstream ?? 0;
  }

  return (
    <figure className="viz" aria-label={`Graphe de calcul interactif : ${p.title}`}>
      <div className="row" style={{ justifyContent: "space-between" }}>
        <strong className="mono">{p.title}</strong>
        <span className="muted" style={{ fontSize: 12 }}>
          calcul exact (float64) · <span style={{ color: "var(--signal)" }}>valeur</span> ·{" "}
          <span style={{ color: "var(--grad)" }}>gradient</span>
        </span>
      </div>
      <svg viewBox="0 0 780 260" width="100%" role="img" aria-describedby={`cap-${p.id}`}>
        <defs>
          <marker id={`ar-${p.id}`} viewBox="0 0 10 10" refX="10" refY="5" markerWidth="7" markerHeight="7" orient="auto">
            <path d="M0,0L10,5L0,10z" fill="var(--ink-2)" fillOpacity={0.55} />
          </marker>
          <marker id={`ag-${p.id}`} viewBox="0 0 10 10" refX="10" refY="5" markerWidth="7" markerHeight="7" orient="auto">
            <path d="M0,0L10,5L0,10z" fill="var(--grad)" />
          </marker>
        </defs>
        {p.nodes.flatMap((n) =>
          n.inputs.map((inp, k) => {
            const a = byId[inp];
            const on = active.has(`${n.id}:${k}`);
            const bend = n.inputs[0] === n.inputs[1] ? (k === 0 ? -16 : 16) : 0;
            const x1 = a.x + W, y1 = a.y + H / 2, x2 = n.x, y2 = n.y + H / 2;
            const mx = (x1 + x2) / 2, my = (y1 + y2) / 2 + bend;
            return on ? (
              <path key={`${n.id}-${k}`} d={`M${x2},${y2} Q${mx},${my} ${x1},${y1}`} fill="none" stroke="var(--grad)" strokeWidth={2.5} markerEnd={`url(#ag-${p.id})`} />
            ) : (
              <path key={`${n.id}-${k}`} d={`M${x1},${y1} Q${mx},${my} ${x2},${y2}`} fill="none" stroke="var(--ink-2)" strokeOpacity={0.55} strokeWidth={1.5} markerEnd={`url(#ar-${p.id})`} />
            );
          }),
        )}
        {p.nodes.map((n) => {
          const g = state?.grads[n.id];
          const isActive = state?.node === n.id;
          return (
            <g key={n.id} transform={`translate(${n.x},${n.y})`}>
              <rect width={W} height={H} rx={7} fill="var(--surface)" stroke={isActive ? "var(--grad)" : "var(--ink)"} strokeWidth={isActive ? 2 : 1} />
              <text x={10} y={17} fontSize={12} fill="var(--ink)">{n.label}</text>
              <text x={10} y={33} fontSize={12} fill="var(--signal)">data {fmt(values[n.id])}</text>
              <text x={10} y={48} fontSize={12} fill="var(--grad)" opacity={showGrads ? 1 : 0.35}>
                grad {showGrads && g !== undefined ? fmt(g) : "·"}
              </text>
            </g>
          );
        })}
      </svg>
      <p id={`cap-${p.id}`} className="caption" aria-live="polite">
        {caption}
      </p>
      {done && (
        <p className="caption">
          Vérification numérique (différence centrée) :{" "}
          {Object.keys(p.leaves).map((l) => {
            const num = numericGrad(p, leaves, l);
            const ok = Math.abs(num - final.grads[l]) < 1e-4 * Math.max(1, Math.abs(num));
            return (
              <span key={l} className={`badge ${ok ? "ok" : "todo"}`} style={{ marginRight: 6 }}>
                ∂{p.output}/∂{l} : {fmt(final.grads[l])} vs {fmt(num)} {ok ? "✓" : "✗"}
              </span>
            );
          })}
        </p>
      )}
      <div className="controls">
        <button className="btn small" onClick={() => setStep(Math.max(0, step - 1))} disabled={step === 0} aria-label="Pas précédent">
          ← Pas précédent
        </button>
        <button className="btn small grad" onClick={() => setStep(Math.min(steps.length, step + 1))} disabled={done} aria-label="Pas suivant">
          Pas suivant →
        </button>
        <button className="btn small" onClick={() => setStep(0)}>
          Recommencer
        </button>
        <span className="muted" style={{ fontSize: 12 }}>
          étape {step}/{steps.length}
        </span>
        {Object.keys(p.leaves).map((l) => (
          <label key={l}>
            <span className="mono">{l}</span>
            <input
              type="number"
              step="0.5"
              value={leaves[l]}
              onChange={(e) => {
                const v = Number(e.target.value);
                if (Number.isFinite(v)) setLeaves({ ...leaves, [l]: v });
              }}
            />
          </label>
        ))}
        {p.id === "fanout" && (
          <label>
            <input type="checkbox" checked={!accumulate} onChange={(e) => setAccumulate(!e.target.checked)} />
            simuler le bug « = » au lieu de « += »
          </label>
        )}
      </div>
    </figure>
  );
}
