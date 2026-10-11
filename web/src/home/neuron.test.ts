import { describe, expect, it } from "vitest";
import { backward, DEFAULTS, forward, type NeuronInputs } from "./neuron";

describe("neurone de l'accueil", () => {
  it("retrouve les valeurs du module 1", () => {
    const { n, o } = forward(DEFAULTS);
    expect(n).toBeCloseTo(0.8814, 4);
    expect(o).toBeCloseTo(0.7071, 4);
    const g = backward(DEFAULTS);
    expect(g.x1).toBeCloseTo(-1.5, 6);
    expect(g.w1).toBeCloseTo(1.0, 6);
    expect(g.x2).toBeCloseTo(0.5, 6);
    expect(g.w2).toBeCloseTo(0, 6);
  });

  it("gradient analytique = différences finies, en plusieurs points", () => {
    const points: NeuronInputs[] = [DEFAULTS, { x1: -1.2, w1: 0.7, x2: 2.5, w2: -0.4, b: 0.3 }, { x1: 0.1, w1: 0.2, x2: -0.3, w2: 1.5, b: -1 }];
    const h = 1e-6;
    for (const p of points) {
      const g = backward(p);
      for (const k of ["x1", "w1", "x2", "w2", "b"] as const) {
        const num = (forward({ ...p, [k]: p[k] + h }).o - forward({ ...p, [k]: p[k] - h }).o) / (2 * h);
        expect(g[k]).toBeCloseTo(num, 6);
      }
    }
  });
});
