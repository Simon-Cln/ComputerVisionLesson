import { useMemo } from "react";
import { motion, useReducedMotion } from "motion/react";
import { box, fmt, Label, Line, Pulse, Sheet, wire } from "./kit";

/* Le neurone du module 1 : o = tanh(x1·w1 + x2·w2 + b). Valeurs et gradients calculés ici. */
type Op = { id: string; op?: "×" | "+" | "tanh"; in?: string[]; v?: number };
const GRAPH: Op[] = [
  { id: "x1", v: 2 }, { id: "w1", v: -3 }, { id: "x2", v: 0 }, { id: "w2", v: 1 }, { id: "b", v: 6.8813735870195432 },
  { id: "x1w1", op: "×", in: ["x1", "w1"] }, { id: "x2w2", op: "×", in: ["x2", "w2"] },
  { id: "s", op: "+", in: ["x1w1", "x2w2"] }, { id: "n", op: "+", in: ["s", "b"] }, { id: "o", op: "tanh", in: ["n"] },
];
function evaluate() {
  const val: Record<string, number> = {};
  for (const g of GRAPH) val[g.id] = !g.op ? g.v! : g.op === "×" ? val[g.in![0]] * val[g.in![1]] : g.op === "+" ? val[g.in![0]] + val[g.in![1]] : Math.tanh(val[g.in![0]]);
  const grad: Record<string, number> = Object.fromEntries(GRAPH.map((g) => [g.id, 0]));
  grad.o = 1;
  for (const g of [...GRAPH].reverse()) {
    if (!g.op) continue;
    const [a, b] = g.in!;
    if (g.op === "+") { grad[a] += grad[g.id]; grad[b] += grad[g.id]; }
    else if (g.op === "×") { grad[a] += val[b] * grad[g.id]; grad[b] += val[a] * grad[g.id]; }
    else grad[a] += (1 - val[g.id] ** 2) * grad[g.id];
  }
  return { val, grad };
}

const W = 72, H = 34;
const POS: Record<string, [number, number]> = {
  x1: [56, 44], w1: [56, 104], x2: [56, 196], w2: [56, 256],
  x1w1: [236, 74], x2w2: [236, 226], s: [416, 150], b: [416, 286], n: [576, 218], o: [724, 218],
};
const DEPTH: Record<string, number> = { x1w1: 1, x2w2: 1, s: 2, n: 3, o: 4 };   // étape de la passe avant
const LOOP = 8;
const win = (k: number, back = false) => {
  const start = (back ? 4.2 : 0.4) + (k - 1) * 0.8;
  return [start / LOOP, (start + 0.8) / LOOP] as const;
};

export default function HeroGraph() {
  const { val, grad } = useMemo(evaluate, []);
  const reduced = useReducedMotion();
  const wires = GRAPH.flatMap((g) => (g.in ?? []).map((src) => ({ id: `${src}-${g.id}`, d: wire(POS[src][0] + W / 2, POS[src][1], POS[g.id][0] - W / 2, POS[g.id][1]), k: DEPTH[g.id] })));
  return (
    <figure className="dg-fig">
      <Sheet w={780} h={330} label="Graphe de calcul d'un neurone : passe avant puis rétropropagation">
        {wires.map((w, i) => <Line key={w.id} d={w.d} i={6 + i} dim />)}
        {wires.map((w) => <Pulse key={`f${w.id}`} d={w.d} loop={LOOP} a={win(w.k)[0]} b={win(w.k)[1]} />)}
        {wires.map((w) => <Pulse key={`b${w.id}`} d={w.d} loop={LOOP} a={win(5 - w.k, true)[0]} b={win(5 - w.k, true)[1]} reverse />)}
        {GRAPH.map((g, i) => {
          const [x, y] = POS[g.id];
          const back = 5 - (DEPTH[g.id] ?? 0);                 // moment où le gradient arrive à ce nœud
          const t = Math.min(0.95, (4.2 + (back - 1) * 0.8) / LOOP);
          return (
            <g key={g.id}>
              <Line d={box(x, y, W, H)} i={i} />
              <Label x={x - W / 2} y={y - H / 2 - 6} i={i} cls="dg-cap">{g.op ? `${g.op}  ${g.id === "o" ? "o" : g.id}` : g.id}</Label>
              <Label x={x} y={y + 4} i={i} anchor="middle" cls="dg-val">{fmt(val[g.id])}</Label>
              <motion.text
                x={x + W / 2} y={y + H / 2 + 13} textAnchor="end" className="dg-grad"
                initial={{ opacity: reduced ? 1 : 0 }}
                animate={reduced ? undefined : { opacity: [0, 0, 1, 1, 0] }}
                transition={reduced ? undefined : { duration: LOOP, repeat: Infinity, times: [0, t, Math.min(0.96, t + 0.03), 0.97, 1], delay: 1.4 }}
              >
                ∂ {fmt(grad[g.id])}
              </motion.text>
            </g>
          );
        })}
      </Sheet>
      <figcaption>
        <span>o = tanh(x1·w1 + x2·w2 + b) = {fmt(val.o)}</span>
        <span>→ valeurs · ← gradients ∂o/∂·</span>
      </figcaption>
    </figure>
  );
}
