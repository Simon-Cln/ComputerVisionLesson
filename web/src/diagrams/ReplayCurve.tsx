import { useMemo } from "react";
import { scaleLinear } from "d3-scale";
import { curveLinear, line } from "d3-shape";
import { motion } from "motion/react";
import { Label, Line, Sheet } from "./kit";

/* Rejoue : modèle illustratif d'oubli exponentiel R(t) = exp(-(t - dernière révision) / S) ;
   chaque révision remet R à 1 et double la stabilité S. Révisions aux jours prévus : J+1, J+3, J+7. */
const REVIEWS = [1, 3, 7];
const S0 = 1.2, DAYS = 14;

function retention(withReviews: boolean) {
  const pts: [number, number][] = [];
  let last = 0, S = S0;
  for (let i = 0; i <= DAYS * 20; i++) {
    const t = i / 20;
    if (withReviews && REVIEWS.some((r) => Math.abs(t - r) < 1e-9)) {
      pts.push([t, Math.exp(-(t - last) / S)]);
      last = t;
      S *= 2;
    }
    pts.push([t, Math.exp(-(t - last) / S)]);
  }
  return pts;
}

export default function ReplayCurve() {
  const W = 560, H = 230, m = { l: 38, r: 10, t: 22, b: 30 };
  const x = scaleLinear().domain([0, DAYS]).range([m.l, W - m.r]);
  const y = scaleLinear().domain([0, 1]).range([H - m.b, m.t]);
  const path = line<[number, number]>().x((d) => x(d[0])).y((d) => y(d[1])).curve(curveLinear);
  const withR = useMemo(() => retention(true), []);
  const without = useMemo(() => retention(false), []);
  const final = withR[withR.length - 1][1];
  return (
    <figure className="dg-fig">
      <Sheet w={W} h={H} label="Courbes d'oubli avec et sans révisions à J+1, J+3 et J+7">
        <Line d={`M${m.l} ${m.t}V${H - m.b}H${W - m.r}`} i={0} dim />
        {[0.5, 1].map((v, k) => (
          <g key={v}>
            <Line d={`M${m.l - 4} ${y(v)}h4`} i={1 + k} dim />
            <Label x={m.l - 8} y={y(v) + 3} i={1 + k} anchor="end" cls="dg-cap">{v * 100} %</Label>
          </g>
        ))}
        {[0, ...REVIEWS, DAYS].map((d, k) => (
          <g key={d}>
            <Line d={`M${x(d)} ${H - m.b}v4`} i={2 + k} dim />
            <Label x={x(d)} y={H - 10} i={2 + k} anchor="middle" cls="dg-cap">{d === 0 ? "J" : `J+${d}`}</Label>
          </g>
        ))}
        {REVIEWS.map((r, k) => <Line key={r} d={`M${x(r)} ${y(1)}V${H - m.b}`} i={5 + k} dashed dim />)}
        <Line d={path(without) ?? ""} i={6} dashed dim />
        <motion.path d={path(withR) ?? ""} className="dg-strong" variants={{ hidden: { pathLength: 0 }, visible: { pathLength: 1, transition: { delay: 0.8, duration: 2.4, ease: "easeInOut" } } }} />
        <Label x={x(9)} y={y(0.07)} i={8} cls="dg-cap">sans révision</Label>
        <Label x={x(DAYS)} y={y(final) - 30} i={14} anchor="end" cls="dg-num">{Math.round(final * 100)} % à J+14</Label>
      </Sheet>
      <figcaption>
        <span>modèle illustratif : oubli exponentiel</span>
        <span>stabilité doublée à chaque révision</span>
      </figcaption>
    </figure>
  );
}
