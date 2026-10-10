import { useEffect, useRef, useState } from "react";
import { BaseEdge, getBezierPath, type EdgeProps, type ReactFlowInstance } from "@xyflow/react";

/** Joue une séquence d'étapes seulement quand l'élément est visible (et fige la fin si mouvement réduit). */
export function useStepper(total: number, ms: number, pauseAtEnd = 4) {
  const ref = useRef<HTMLDivElement>(null);
  const [step, setStep] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setStep(total - 1);
      return;
    }
    let visible = false;
    let timer: number | undefined;
    const tick = () => {
      if (visible) setStep((s) => (s + 1) % (total + pauseAtEnd));
      timer = window.setTimeout(tick, ms);
    };
    const io = new IntersectionObserver(([e]) => (visible = e.isIntersecting));
    io.observe(el);
    timer = window.setTimeout(tick, ms);
    return () => {
      io.disconnect();
      window.clearTimeout(timer);
    };
  }, [total, ms, pauseAtEnd]);
  return { ref, step: Math.min(step, total - 1) };
}

/** Arête avec une particule qui circule : sens avant (valeurs) ou arrière (gradients). */
export function PulseEdge(props: EdgeProps) {
  const { sourceX, sourceY, targetX, targetY, sourcePosition, targetPosition, data } = props;
  const [path] = getBezierPath({ sourceX, sourceY, targetX, targetY, sourcePosition, targetPosition });
  const mode = (data?.mode as "idle" | "fwd" | "bwd" | "done") ?? "idle";
  const cls = `rf-edge rf-edge-${mode}`;
  return (
    <>
      <BaseEdge path={path} className={cls} />
      {(mode === "fwd" || mode === "bwd") && (
        <circle r={4} className={`rf-dot rf-dot-${mode}`}>
          <animateMotion dur="0.9s" repeatCount="indefinite" path={path} keyPoints={mode === "bwd" ? "1;0" : "0;1"} keyTimes="0;1" calcMode="linear" />
        </circle>
      )}
    </>
  );
}

export const fmt = (v: number) => (Math.abs(v) < 5e-5 ? "0" : Math.abs(v) >= 10 ? v.toFixed(1) : v.toFixed(Math.abs(v) < 1 ? 3 : 2)).replace(".", ",");

/** Recadre le graphe chaque fois que son conteneur change de taille (chargement paresseux, polices, redimensionnement). */
export function useAutoFit(padding: number) {
  const box = useRef<HTMLDivElement>(null);
  const inst = useRef<ReactFlowInstance | null>(null);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(() => inst.current?.fitView({ padding }));
    ro.observe(el);
    return () => ro.disconnect();
  }, [padding]);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const onInit = (i: ReactFlowInstance<any, any>) => {
    inst.current = i as ReactFlowInstance;
    requestAnimationFrame(() => i.fitView({ padding }));
  };
  return { box, onInit };
}
