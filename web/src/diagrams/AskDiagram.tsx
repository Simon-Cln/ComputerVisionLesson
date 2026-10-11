import { box, Label, Line, Pulse, Sheet, wire } from "./kit";

/* Ce que fait le serveur quand tu poses une question (cf. server/saccade/{retrieval,tutor}.py). */
const W = 132, H = 34;
const N: { id: string; x: number; y: number; t: string; w?: number }[] = [
  { id: "q", x: 70, y: 110, t: "ta question" },
  { id: "ctx", x: 250, y: 58, t: "la page ouverte" },
  { id: "sol", x: 250, y: 162, t: "corrigés vérifiés" },
  { id: "llm", x: 430, y: 110, t: "chouette · local" },
  { id: "r", x: 590, y: 32, t: "réponse", w: 96 },
  { id: "w", x: 590, y: 84, t: "pourquoi", w: 96 },
  { id: "e", x: 590, y: 136, t: "exemple", w: 96 },
  { id: "p", x: 590, y: 188, t: "piège", w: 96 },
];
const E: [string, string, number][] = [["q", "ctx", 1], ["q", "sol", 1], ["ctx", "llm", 2], ["sol", "llm", 2], ["llm", "r", 3], ["llm", "w", 3], ["llm", "e", 3], ["llm", "p", 3]];
const by = Object.fromEntries(N.map((n) => [n.id, n]));
const LOOP = 5;

export default function AskDiagram() {
  const wires = E.map(([a, b, k]) => ({ id: `${a}-${b}`, k, d: wire(by[a].x + (by[a].w ?? W) / 2, by[a].y, by[b].x - (by[b].w ?? W) / 2, by[b].y) }));
  return (
    <figure className="dg-fig">
      <Sheet w={650} h={222} label="Question, puis lecture de la page et recherche de corrigés, puis réponse en quatre parties">
        {wires.map((w, i) => <Line key={w.id} d={w.d} i={5 + i} dim />)}
        {wires.map((w) => <Pulse key={`p${w.id}`} d={w.d} loop={LOOP} a={(0.3 + (w.k - 1) * 0.9) / LOOP} b={(0.3 + w.k * 0.9) / LOOP} />)}
        {N.map((n, i) => (
          <g key={n.id}>
            <Line d={box(n.x, n.y, n.w ?? W, H)} i={i} />
            <Label x={n.x} y={n.y + 4} i={i} anchor="middle" cls="dg-val">{n.t}</Label>
          </g>
        ))}
      </Sheet>
      <figcaption>
        <span>corrigé trouvé → « vérifiée »</span>
        <span>sinon → « générée »</span>
      </figcaption>
    </figure>
  );
}
