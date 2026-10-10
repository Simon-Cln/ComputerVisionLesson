// Moteur MINIMAL de la visualisation (infrastructure d'affichage, pas l'exercice de Simon).
// Graphe fixe de quelques nœuds +/×, évalué en float64, backward pas à pas.

export type Op = "leaf" | "+" | "*";
export interface GNode {
  id: string;
  label: string;
  op: Op;
  inputs: string[]; // ordre = arêtes ; un même id peut apparaître deux fois (a*a)
  x: number;
  y: number;
}
export interface Preset {
  id: string;
  title: string;
  nodes: GNode[]; // ordre topologique (entrées avant sorties)
  leaves: Record<string, number>;
  output: string;
}

export const PRESETS: Record<string, Preset> = {
  basic: {
    id: "basic",
    title: "L = (a·b + c)·f",
    leaves: { a: 2, b: -3, c: 10, f: -2 },
    output: "L",
    nodes: [
      { id: "a", label: "a", op: "leaf", inputs: [], x: 40, y: 30 },
      { id: "b", label: "b", op: "leaf", inputs: [], x: 40, y: 110 },
      { id: "c", label: "c", op: "leaf", inputs: [], x: 230, y: 190 },
      { id: "f", label: "f", op: "leaf", inputs: [], x: 420, y: 190 },
      { id: "e", label: "e = a·b", op: "*", inputs: ["a", "b"], x: 230, y: 70 },
      { id: "d", label: "d = e + c", op: "+", inputs: ["e", "c"], x: 420, y: 90 },
      { id: "L", label: "L = d·f", op: "*", inputs: ["d", "f"], x: 610, y: 130 },
    ],
  },
  fanout: {
    id: "fanout",
    title: "L = (a·a + a)·c   — a est utilisé trois fois",
    leaves: { a: 3, c: 2 },
    output: "L",
    nodes: [
      { id: "a", label: "a", op: "leaf", inputs: [], x: 40, y: 90 },
      { id: "c", label: "c", op: "leaf", inputs: [], x: 420, y: 200 },
      { id: "e", label: "e = a·a", op: "*", inputs: ["a", "a"], x: 230, y: 40 },
      { id: "d", label: "d = e + a", op: "+", inputs: ["e", "a"], x: 420, y: 80 },
      { id: "L", label: "L = d·c", op: "*", inputs: ["d", "c"], x: 610, y: 140 },
    ],
  },
};

export function forward(p: Preset, leaves: Record<string, number>): Record<string, number> {
  const v: Record<string, number> = {};
  for (const n of p.nodes) {
    if (n.op === "leaf") v[n.id] = leaves[n.id];
    else if (n.op === "+") v[n.id] = v[n.inputs[0]] + v[n.inputs[1]];
    else v[n.id] = v[n.inputs[0]] * v[n.inputs[1]];
  }
  return v;
}

export interface Step {
  node: string | null; // nœud dont on applique la règle locale (null = graine)
  grads: Record<string, number>;
  contributions: { from: string; to: string; edge: number; upstream: number; local: number; value: number }[];
}

/** Liste des états successifs du backward. accumulate=false reproduit le bug « = au lieu de += ». */
export function backwardSteps(p: Preset, values: Record<string, number>, accumulate = true): Step[] {
  const grads: Record<string, number> = Object.fromEntries(p.nodes.map((n) => [n.id, 0]));
  grads[p.output] = 1;
  const steps: Step[] = [{ node: null, grads: { ...grads }, contributions: [] }];
  for (const n of [...p.nodes].reverse()) {
    if (n.op === "leaf") continue;
    const up = grads[n.id];
    const contributions: Step["contributions"] = [];
    n.inputs.forEach((inp, k) => {
      const local = n.op === "+" ? 1 : values[n.inputs[1 - k]];
      const value = up * local;
      contributions.push({ from: n.id, to: inp, edge: k, upstream: up, local, value });
    });
    if (accumulate) {
      for (const c of contributions) grads[c.to] += c.value;
    } else {
      for (const c of contributions) grads[c.to] = c.value; // écrase : le bug
    }
    steps.push({ node: n.id, grads: { ...grads }, contributions });
  }
  return steps;
}

/** Gradient numérique centré (pour l'étiquette « vérifié »). */
export function numericGrad(p: Preset, leaves: Record<string, number>, leaf: string, h = 1e-6): number {
  const plus = forward(p, { ...leaves, [leaf]: leaves[leaf] + h })[p.output];
  const minus = forward(p, { ...leaves, [leaf]: leaves[leaf] - h })[p.output];
  return (plus - minus) / (2 * h);
}
