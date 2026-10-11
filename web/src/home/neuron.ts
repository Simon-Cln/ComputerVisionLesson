/* Le neurone du module 1 : o = tanh(x1·w1 + x2·w2 + b). Passe avant puis rétropropagation, à la main. */
export interface NeuronInputs {
  x1: number;
  w1: number;
  x2: number;
  w2: number;
  b: number;
}
export const DEFAULTS: NeuronInputs = { x1: 2, w1: -3, x2: 0, w2: 1, b: 6.8813735870195432 };

export function forward(p: NeuronInputs) {
  const n = p.x1 * p.w1 + p.x2 * p.w2 + p.b;
  return { n, o: Math.tanh(n) };
}

/** Gradients de o par rapport à chaque entrée, par la règle de la chaîne (do/dn = 1 − o²). */
export function backward(p: NeuronInputs): NeuronInputs & { n: number } {
  const { o } = forward(p);
  const dn = 1 - o * o;
  return { n: dn, x1: p.w1 * dn, w1: p.x1 * dn, x2: p.w2 * dn, w2: p.x2 * dn, b: dn };
}

export const fmt = (v: number, digits = 2) => (Math.abs(v) < 5 * 10 ** -(digits + 1) ? (0).toFixed(digits) : v.toFixed(digits)).replace(".", ",").replace("-", "−");
