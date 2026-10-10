import { describe, expect, it } from "vitest";
import { PRESETS, backwardSteps, forward, numericGrad } from "./graphEngine";

describe("moteur de la visualisation", () => {
  for (const p of Object.values(PRESETS)) {
    it(`${p.id} : gradients finaux = gradient numérique`, () => {
      const v = forward(p, p.leaves);
      const last = backwardSteps(p, v, true).at(-1)!;
      for (const leaf of Object.keys(p.leaves)) {
        expect(last.grads[leaf]).toBeCloseTo(numericGrad(p, p.leaves, leaf), 5);
      }
    });
  }

  it("basic : valeurs du cours (L = -8, ∂L/∂a = 6)", () => {
    const p = PRESETS.basic;
    const v = forward(p, p.leaves);
    expect(v.L).toBe(-8);
    expect(backwardSteps(p, v).at(-1)!.grads.a).toBe(6);
  });

  it("fanout : le mode « = » donne un gradient faux, « += » le bon (2a+1)·c", () => {
    const p = PRESETS.fanout;
    const v = forward(p, p.leaves);
    const good = backwardSteps(p, v, true).at(-1)!.grads.a;
    const bad = backwardSteps(p, v, false).at(-1)!.grads.a;
    expect(good).toBe((2 * 3 + 1) * 2);
    expect(bad).not.toBe(good);
  });
});
