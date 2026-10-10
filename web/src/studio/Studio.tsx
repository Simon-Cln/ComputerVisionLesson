// Mode Studio : un bloc de la page (vidéo, schéma, notebook) s'ouvre en plein écran, depuis sa position
// (transition clip-path, fond sombre, coins pixel façon abatable.com). Le bloc reste le même élément React :
// son état (lecture vidéo, dessin Excalidraw, cellules) est conservé. Échap pour sortir.
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { lockScroll, reducedMotion } from "../motion/motion";

export function useStudio() {
  const [on, setOn] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const from = useRef<DOMRect | null>(null);

  const clip = (r: DOMRect) =>
    `inset(${Math.max(0, r.top)}px ${Math.max(0, window.innerWidth - r.right)}px ${Math.max(0, window.innerHeight - r.bottom)}px ${Math.max(0, r.left)}px round 16px)`;

  const open = useCallback(() => {
    if (!ref.current) return;
    from.current = ref.current.getBoundingClientRect();
    setOn(true);
    lockScroll(true);
  }, []);

  const close = useCallback(() => {
    const el = ref.current;
    const done = () => {
      setOn(false);
      lockScroll(false);
    };
    if (!el || !from.current || reducedMotion()) return done();
    const anim = el.animate([{ clipPath: "inset(0 0 0 0 round 0px)" }, { clipPath: clip(from.current) }], { duration: 420, easing: "cubic-bezier(0.7, 0, 0.84, 0)" });
    anim.onfinish = done;
  }, []);

  // ouverture : on anime APRÈS le passage en position fixe
  useEffect(() => {
    const el = ref.current;
    if (!on || !el || !from.current || reducedMotion()) return;
    el.animate([{ clipPath: clip(from.current) }, { clipPath: "inset(0 0 0 0 round 0px)" }], { duration: 640, easing: "cubic-bezier(0.19, 1, 0.22, 1)" });
  }, [on]);

  useEffect(() => {
    if (!on) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !(e.target as HTMLElement).closest(".dock")) {
        e.stopPropagation();
        close();
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [on, close]);

  useEffect(() => () => lockScroll(false), []);
  return { on, ref, open, close };
}

/** Barre supérieure + coins pixel, affichés seulement en mode Studio. */
export function StudioChrome({ on, title, kind, onClose, actions }: { on: boolean; title: string; kind: string; onClose: () => void; actions?: ReactNode }) {
  if (!on) return null;
  return (
    <>
      <div className="studio-bar">
        <span className="studio-kind">{kind}</span>
        <span className="studio-title">{title}</span>
        <span style={{ flex: 1 }} />
        {actions}
        <button className="studio-close" onClick={onClose}>
          Quitter <span className="kchip">Échap</span>
        </button>
      </div>
      <span className="studio-corner tl" />
      <span className="studio-corner tr" />
      <span className="studio-corner bl" />
      <span className="studio-corner br" />
    </>
  );
}
