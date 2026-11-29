import { useEffect, useState } from "react";
import { useChouette } from "../lib/chouette";

/** Sélectionner un passage du cours fait apparaître une pastille « Demander à la chouette ». */
export default function SelectionAsk() {
  const { ask } = useChouette();
  const [sel, setSel] = useState<{ text: string; x: number; y: number } | null>(null);

  useEffect(() => {
    const update = () => {
      const s = window.getSelection();
      const text = s?.toString().trim() ?? "";
      if (!s || s.rangeCount === 0 || text.length < 3 || text.length > 600) return setSel(null);
      const node = s.anchorNode instanceof Element ? s.anchorNode : s.anchorNode?.parentElement;
      if (!node?.closest("main .prose, main .lesson-prose, main .lesson-body") || node.closest("textarea, input, .cm-editor, .dock")) return setSel(null);
      const r = s.getRangeAt(0).getBoundingClientRect();
      setSel({ text, x: r.left + r.width / 2, y: r.top });
    };
    const onUp = () => window.setTimeout(update, 10);
    const onDown = (e: MouseEvent) => {
      if (!(e.target as HTMLElement).closest(".sel-ask")) setSel(null);
    };
    const onScroll = () => setSel(null);
    document.addEventListener("mouseup", onUp);
    document.addEventListener("keyup", onUp);
    document.addEventListener("mousedown", onDown);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      document.removeEventListener("mouseup", onUp);
      document.removeEventListener("keyup", onUp);
      document.removeEventListener("mousedown", onDown);
    };
  }, []);

  if (!sel) return null;
  const go = (q: string, mode?: "direct" | "pas_a_pas") => {
    void ask(q, { quote: sel.text, mode, anchor: { path: window.location.pathname, text: sel.text } });
    window.getSelection()?.removeAllRanges();
    setSel(null);
  };
  return (
    <div className="sel-ask" style={{ left: sel.x, top: sel.y }} role="toolbar" aria-label="Demander à la chouette">
      <button onClick={() => go("Explique-moi ce passage simplement.")}>Expliquer</button>
      <button onClick={() => go("Donne-moi un exemple concret de ce passage.")}>Exemple</button>
      <button onClick={() => go("Détaille ce passage étape par étape.", "pas_a_pas")}>Pas à pas</button>
    </div>
  );
}
