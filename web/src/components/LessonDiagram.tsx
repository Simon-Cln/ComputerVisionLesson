import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api";
import { ElbowArrow } from "./LineArt";

(window as unknown as { EXCALIDRAW_ASSET_PATH: string }).EXCALIDRAW_ASSET_PATH = "/excalidraw/";

type Scene = { elements?: unknown[]; files?: Record<string, unknown>; saccade?: { title?: string; caption?: string } };

/** Schéma de référence d'une leçon (content/diagrams) : rendu en SVG statique pour la lecture, ouvrable dans l'atelier pour le redessiner. */
export default function LessonDiagram({ id }: { id: string }) {
  const host = useRef<HTMLDivElement>(null);
  const [scene, setScene] = useState<Scene | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const data = (await api.lessonDiagram(id)) as Scene;
        const lib = await import("@excalidraw/excalidraw");
        const elements = lib.restoreElements((data.elements ?? []) as never, null);
        const svg = await lib.exportToSvg({
          elements,
          appState: { exportBackground: false, viewBackgroundColor: "transparent", exportWithDarkMode: false } as never,
          files: (data.files ?? {}) as never,
          exportPadding: 12,
        });
        svg.removeAttribute("width");
        svg.removeAttribute("height");
        svg.setAttribute("role", "img");
        svg.setAttribute("aria-label", data.saccade?.title ?? "Schéma de la leçon");
        if (!alive || !host.current) return;
        host.current.replaceChildren(svg);
        setScene(data);
      } catch {
        if (alive) setFailed(true);
      }
    })();
    return () => {
      alive = false;
    };
  }, [id]);

  if (failed) return <div className="notice err">Schéma introuvable : {id}</div>;
  const title = scene?.saccade?.title ?? "Schéma";
  return (
    <figure className="lesson-diagram">
      <figcaption className="ld-head">
        <span className="ld-kicker">Schéma</span>
        <strong>{title}</strong>
      </figcaption>
      <div className="ld-canvas">
        {!scene && <span className="dim">Chargement du schéma…</span>}
        <div className="ld-svg" ref={host} />
      </div>
      <div className="ld-foot">
        {scene?.saccade?.caption && <p>{scene.saccade.caption}</p>}
        <Link className="btn-secondary" to={`/schemas?id=${id}-de-memoire&title=${encodeURIComponent(`${title} — de mémoire`)}`} viewTransition>
          <span>Le redessiner de mémoire</span>
          <ElbowArrow />
        </Link>
      </div>
    </figure>
  );
}
