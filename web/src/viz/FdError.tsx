import { useMemo, useState } from "react";

// Courbe d'erreur des différences finies, CALCULÉE en float64 dans le navigateur (nombres JS = IEEE 754 double).
const FUNCS = {
  cubic: { label: "x³ − 2x, x = 1,3", f: (x: number) => x ** 3 - 2 * x, df: (x: number) => 3 * x ** 2 - 2, x: 1.3 },
  exp: { label: "exp(x), x = 0,5", f: Math.exp, df: Math.exp, x: 0.5 },
  sin: { label: "sin(x), x = 2", f: Math.sin, df: Math.cos, x: 2 },
};
type Key = keyof typeof FUNCS;

export default function FdError() {
  const [k, setK] = useState<Key>("cubic");
  const { f, df, x } = FUNCS[k];
  const data = useMemo(() => {
    const hs = Array.from({ length: 15 }, (_, i) => 10 ** -(i + 1));
    return hs.map((h) => ({
      h,
      fwd: Math.abs((f(x + h) - f(x)) / h - df(x)) + 1e-18,
      cen: Math.abs((f(x + h) - f(x - h)) / (2 * h) - df(x)) + 1e-18,
    }));
  }, [f, df, x]);

  const W = 640, H = 260, L = 56, B = 34, T = 10, R = 12;
  const lx = (h: number) => L + ((-Math.log10(h) - 1) / 14) * (W - L - R);
  const ly = (e: number) => T + ((-Math.log10(e) - 0) / 18) * (H - T - B) * 1;
  const clampY = (e: number) => Math.min(H - B, Math.max(T, ly(Math.max(e, 1e-18))));
  const path = (key: "fwd" | "cen") => data.map((d, i) => `${i ? "L" : "M"}${lx(d.h)},${clampY(d[key])}`).join("");
  const best = (key: "fwd" | "cen") => data.reduce((a, b) => (b[key] < a[key] ? b : a));

  return (
    <figure className="viz" aria-label="Erreur des différences finies selon h">
      <div className="row" style={{ justifyContent: "space-between" }}>
        <strong>Erreur |estimation − f′(x)| selon h (échelles log)</strong>
        <select value={k} onChange={(e) => setK(e.target.value as Key)} style={{ width: "auto" }} aria-label="Fonction">
          {Object.entries(FUNCS).map(([key, v]) => (
            <option key={key} value={key}>
              {v.label}
            </option>
          ))}
        </select>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label="Deux courbes en U : différence avant et centrée">
        {[0, 3, 6, 9, 12, 15, 18].map((p) => (
          <g key={p}>
            <line x1={L} x2={W - R} y1={ly(10 ** -p)} y2={ly(10 ** -p)} stroke="var(--rule)" strokeWidth={0.6} />
            <text x={L - 6} y={ly(10 ** -p) + 4} fontSize={10} textAnchor="end" fill="var(--ink-2)">
              1e-{p}
            </text>
          </g>
        ))}
        {[1, 3, 5, 7, 9, 11, 13, 15].map((p) => (
          <text key={p} x={lx(10 ** -p)} y={H - B + 16} fontSize={10} textAnchor="middle" fill="var(--ink-2)">
            1e-{p}
          </text>
        ))}
        <text x={(W + L) / 2} y={H - 4} fontSize={11} textAnchor="middle" fill="var(--ink-2)">
          h (de gauche à droite : de plus en plus petit)
        </text>
        <path d={path("fwd")} fill="none" stroke="var(--ochre)" strokeWidth={2} />
        <path d={path("cen")} fill="none" stroke="var(--signal)" strokeWidth={2} strokeDasharray="6 3" />
        {data.map((d) => (
          <g key={d.h}>
            <circle cx={lx(d.h)} cy={clampY(d.fwd)} r={2.5} fill="var(--ochre)" />
            <rect x={lx(d.h) - 2.5} y={clampY(d.cen) - 2.5} width={5} height={5} fill="var(--signal)" />
          </g>
        ))}
      </svg>
      <p className="caption">
        <span style={{ color: "var(--ochre)" }}>● avant</span> : meilleur h ≈ {best("fwd").h.toExponential(0)} (erreur{" "}
        {best("fwd").fwd.toExponential(1)}) · <span style={{ color: "var(--signal)" }}>■ centrée (tirets)</span> : meilleur h ≈{" "}
        {best("cen").h.toExponential(0)} (erreur {best("cen").cen.toExponential(1)}). Compare avec ta prédiction, puis explique la
        branche de gauche <em>et</em> celle de droite.
      </p>
    </figure>
  );
}
