import { useMemo } from "react";
import { scaleLinear } from "d3-scale";
import { curveLinear, line } from "d3-shape";
import { useStepper } from "./shared";

/* Rejoue : modèle illustratif de courbe d'oubli exponentielle R(t) = exp(-(t - t_dernière révision) / S),
   où chaque révision remet R à 1 et double la stabilité S. Révisions aux jours prévus par Chouette : J+1, J+3, J+7. */
const REVIEWS = [1, 3, 7];
const S0 = 1.2;
const DAYS = 14;

function retention(withReviews: boolean) {
  const pts: [number, number][] = [];
  let last = 0;
  let S = S0;
  for (let i = 0; i <= DAYS * 20; i++) {
    const t = i / 20;
    if (withReviews && REVIEWS.some((r) => Math.abs(t - r) < 1e-9)) {
      pts.push([t, Math.exp(-(t - last) / S)]);   // juste avant la révision
      last = t;
      S *= 2;
    }
    pts.push([t, Math.exp(-(t - last) / S)]);
  }
  return pts;
}

export default function ReplayCurve() {
  const { ref, step } = useStepper(REVIEWS.length + 2, 900, 4);
  const W = 520, H = 230, m = { l: 34, r: 12, t: 14, b: 30 };
  const x = scaleLinear().domain([0, DAYS]).range([m.l, W - m.r]);
  const y = scaleLinear().domain([0, 1]).range([H - m.b, m.t]);
  const path = line<[number, number]>().x((d) => x(d[0])).y((d) => y(d[1])).curve(curveLinear);
  const withR = useMemo(() => retention(true), []);
  const without = useMemo(() => retention(false), []);
  const upTo = step === 0 ? 0 : step > REVIEWS.length ? DAYS : REVIEWS[step - 1] + 0.999;
  const visible = withR.filter(([t]) => t <= upTo);
  const final = withR[withR.length - 1][1];
  return (
    <div className="viz-card" ref={ref}>
      <svg viewBox={`0 0 ${W} ${H}`} className="curve" aria-label="Courbes d'oubli avec et sans révision">
        {[0, 0.5, 1].map((v) => (
          <g key={v}>
            <line x1={m.l} x2={W - m.r} y1={y(v)} y2={y(v)} className="c-grid" />
            <text x={m.l - 8} y={y(v) + 4} textAnchor="end" className="c-axis">{v * 100}%</text>
          </g>
        ))}
        {[0, 1, 3, 7, 14].map((d) => (
          <text key={d} x={x(d)} y={H - 8} textAnchor="middle" className="c-axis">{d === 0 ? "J0" : `J+${d}`}</text>
        ))}
        <path d={path(without) ?? ""} className="c-without" />
        <path d={path(visible) ?? ""} className="c-with" />
        {REVIEWS.map((r, i) => (
          <g key={r} className={`c-review ${step > i ? "on" : ""}`}>
            <line x1={x(r)} x2={x(r)} y1={y(0)} y2={y(1)} />
            <circle cx={x(r)} cy={y(1)} r={5} />
          </g>
        ))}
        <text x={x(9.4)} y={y(0.08)} className="c-label dim">sans révision</text>
        {step > REVIEWS.length && (
          <text x={x(DAYS) - 4} y={y(final) - 10} textAnchor="end" className="c-label">
            {Math.round(final * 100)} % à J+14
          </text>
        )}
      </svg>
      <p className="viz-note">Modèle illustratif : oubli exponentiel, stabilité doublée à chaque révision réussie.</p>
    </div>
  );
}
