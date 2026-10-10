import { arc } from "d3-shape";
import { scaleLinear } from "d3-scale";
import { useStepper } from "./shared";

/* Redis : Chouette compare ta phrase aux idées clés de la réponse et montre ce qui manque.
   Exemple réel de question ; la couverture est calculée à partir de la liste ci-dessous. */
const IDEAS = [
  { text: "une seule passe arrière suffit", ok: true },
  { text: "règle de la chaîne, nœud par nœud", ok: true },
  { text: "réutilise les valeurs du forward", ok: false },
  { text: "coût du même ordre qu'un forward", ok: true },
];
const SAID = "« On remonte une fois le graphe en appliquant la règle de la chaîne, ça coûte à peu près une passe avant. »";

export default function RestateGauge() {
  const { ref, step } = useStepper(IDEAS.length + 1, 700, 5);
  const shown = IDEAS.slice(0, step);
  const covered = shown.filter((i) => i.ok).length / IDEAS.length;
  const angle = scaleLinear().domain([0, 1]).range([-Math.PI * 0.75, Math.PI * 0.75]);
  const track = arc()({ innerRadius: 62, outerRadius: 74, startAngle: angle(0), endAngle: angle(1) }) ?? "";
  const fill = arc().cornerRadius(6)({ innerRadius: 62, outerRadius: 74, startAngle: angle(0), endAngle: angle(covered) }) ?? "";
  const ticks = IDEAS.map((_, i) => angle((i + 1) / IDEAS.length));
  return (
    <div className="viz-card" ref={ref}>
      <p className="viz-quote">{SAID}</p>
      <div className="viz-row">
        <svg viewBox="-90 -84 180 150" className="gauge" aria-hidden="true">
          <path d={track} className="g-track" />
          <path d={fill} className="g-fill" />
          {ticks.map((a, i) => (
            <line key={i} x1={Math.sin(a) * 58} y1={-Math.cos(a) * 58} x2={Math.sin(a) * 78} y2={-Math.cos(a) * 78} className="g-tick" />
          ))}
          <text y="2" textAnchor="middle" className="g-num">
            {Math.round(covered * 100)} %
          </text>
          <text y="22" textAnchor="middle" className="g-sub">
            des idées clés
          </text>
        </svg>
        <ul className="viz-ideas">
          {IDEAS.map((i, k) => (
            <li key={i.text} className={k < step ? (i.ok ? "ok" : "miss") : ""}>
              <span>{k < step ? (i.ok ? "✓" : "manque") : "·"}</span>
              {i.text}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
