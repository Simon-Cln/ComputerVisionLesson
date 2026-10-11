import { useRef, useState } from "react";
import { backward, DEFAULTS, fmt, forward, type NeuronInputs } from "./neuron";

type Key = keyof NeuronInputs;

/** Un nombre que l'on fait glisser (ou que l'on règle aux flèches) : tout le reste se recalcule. */
function Scrub({ name, value, onChange }: { name: Key; value: number; onChange: (v: number) => void }) {
  const start = useRef<{ x: number; v: number } | null>(null);
  const clamp = (v: number) => Math.max(-9.99, Math.min(9.99, Math.round(v * 100) / 100));
  return (
    <span className="eq-var">
      <span className="eq-name">{name}</span>
      <span
        className="eq-num"
        role="slider"
        tabIndex={0}
        aria-label={`${name}, glisser ou utiliser les flèches`}
        aria-valuenow={Number(value.toFixed(2))}
        aria-valuemin={-9.99}
        aria-valuemax={9.99}
        onPointerDown={(e) => {
          start.current = { x: e.clientX, v: value };
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => start.current && onChange(clamp(start.current.v + (e.clientX - start.current.x) * 0.02))}
        onPointerUp={() => (start.current = null)}
        onKeyDown={(e) => {
          const d = e.key === "ArrowRight" || e.key === "ArrowUp" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowDown" ? -1 : 0;
          if (!d) return;
          e.preventDefault();
          onChange(clamp(value + d * (e.shiftKey ? 1 : 0.1)));
        }}
      >
        {fmt(value)}
      </span>
    </span>
  );
}

/** Header : l'équation du neurone, jouable. Les gradients sont recalculés par rétropropagation à chaque geste. */
export default function NeuronEquation() {
  const [p, setP] = useState<NeuronInputs>(DEFAULTS);
  const { n, o } = forward(p);
  const g = backward(p);
  const set = (k: Key) => (v: number) => setP((q) => ({ ...q, [k]: v }));
  const moved = (Object.keys(DEFAULTS) as Key[]).some((k) => Math.abs(p[k] - DEFAULTS[k]) > 1e-9);
  return (
    <div className="eq">
      <p className="eq-line" aria-live="polite">
        <span className="eq-op">o = tanh(</span>
        <Scrub name="x1" value={p.x1} onChange={set("x1")} />
        <span className="eq-op">×</span>
        <Scrub name="w1" value={p.w1} onChange={set("w1")} />
        <span className="eq-op">+</span>
        <Scrub name="x2" value={p.x2} onChange={set("x2")} />
        <span className="eq-op">×</span>
        <Scrub name="w2" value={p.w2} onChange={set("w2")} />
        <span className="eq-op">+</span>
        <Scrub name="b" value={p.b} onChange={set("b")} />
        <span className="eq-op">)</span>
        <span className="eq-op">=</span>
        <span className="eq-out" data-testid="eq-out">
          {fmt(o, 3)}
        </span>
      </p>
      <dl className="eq-grads">
        <div>
          <dt>n (avant tanh)</dt>
          <dd>{fmt(n, 3)}</dd>
        </div>
        {(["x1", "w1", "x2", "w2", "b"] as Key[]).map((k) => (
          <div key={k}>
            <dt>∂o/∂{k}</dt>
            <dd>{fmt(g[k], 3)}</dd>
          </div>
        ))}
      </dl>
      <p className="eq-hint">
        Fais glisser un nombre, ou utilise les flèches. Les gradients sont recalculés par rétropropagation, comme dans le module 1.
        {moved && (
          <button type="button" onClick={() => setP(DEFAULTS)}>
            Revenir aux valeurs du cours
          </button>
        )}
      </p>
    </div>
  );
}
