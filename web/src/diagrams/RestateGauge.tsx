import { scaleLinear } from "d3-scale";
import { motion } from "motion/react";
import { Label, Line, Sheet } from "./kit";

/* Redis : ta phrase est comparée aux idées clés de la réponse. Exemple réel ; la couverture est calculée. */
const IDEAS = [
  { text: "une seule passe arrière suffit", ok: true },
  { text: "règle de la chaîne, nœud par nœud", ok: true },
  { text: "réutilise les valeurs du forward", ok: false },
  { text: "coût du même ordre qu'un forward", ok: true },
];
const SAID = "« On remonte une fois le graphe avec la règle de la chaîne, ça coûte à peu près une passe avant. »";

export default function RestateGauge() {
  const covered = IDEAS.filter((i) => i.ok).length / IDEAS.length;
  const x = scaleLinear().domain([0, 1]).range([20, 540]);
  return (
    <figure className="dg-fig">
      <p className="dg-quote">{SAID}</p>
      <Sheet w={560} h={176} label={`Couverture des idées clés : ${Math.round(covered * 100)} %`}>
        {IDEAS.map((idea, k) => {
          const y = 22 + k * 28;
          return (
            <g key={idea.text}>
              <Line d={`M20 ${y - 9}h12v12h-12z`} i={k} dim={!idea.ok} />
              {idea.ok && <Line d={`M23 ${y - 3}l3 3l5 -6`} i={k + 3} />}
              <Label x={44} y={y + 1} i={k} cls={idea.ok ? "dg-val" : "dg-val miss"}>{idea.text}</Label>
              {!idea.ok && <Label x={540} y={y + 1} i={k + 2} anchor="end" cls="dg-cap">manque</Label>}
            </g>
          );
        })}
        {/* règle graduée */}
        <Line d={`M${x(0)} 148H${x(1)}`} i={5} dim />
        {[0, 0.25, 0.5, 0.75, 1].map((t, k) => <Line key={t} d={`M${x(t)} 143v10`} i={6 + k} dim />)}
        <motion.path d={`M${x(0)} 148H${x(covered)}`} className="dg-strong" variants={{ hidden: { pathLength: 0 }, visible: { pathLength: 1, transition: { delay: 0.9, duration: 1.1, ease: [0.19, 1, 0.22, 1] } } }} />
        <Label x={x(covered)} y={134} i={9} anchor="middle" cls="dg-num">{Math.round(covered * 100)} %</Label>
        <Label x={x(0)} y={170} i={9} cls="dg-cap">idées clés retrouvées</Label>
      </Sheet>
    </figure>
  );
}
