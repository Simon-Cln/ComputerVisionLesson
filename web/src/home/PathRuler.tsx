import { useState } from "react";
import { Link } from "react-router-dom";
import type { Track } from "../api";

const SHORT: Record<string, string> = {
  fondations: "Fondations", vision: "Vision", representations: "Représ.", generatif: "Génératif",
  multimodal: "Lang.", rl: "RL", "world-models": "Monde", "physical-ai": "Robot",
};

/** Tout le programme en une ligne : un trait par leçon, groupés par thème. Jaune = lue. Survol = titre, clic = ouvrir. */
export default function PathRuler({ tracks }: { tracks: Track[] }) {
  const lessons = tracks.flatMap((t) => t.lessons);
  const read = lessons.filter((l) => l.done).length;
  const next = lessons.find((l) => l.available && !l.done);
  const [hover, setHover] = useState<{ id: string; title: string; track: string } | null>(null);
  const shown = hover ?? (next ? { id: next.id, title: next.title, track: "prochaine leçon" } : null);
  return (
    <div className="ruler">
      <p className="ruler-count">
        <strong>{read}</strong>
        <span>/ {lessons.length} leçons lues</span>
      </p>
      <div className="ruler-tracks" onMouseLeave={() => setHover(null)}>
        {tracks.map((t) => (
          <div key={t.id} className="ruler-track" style={{ flexGrow: t.lessons.length }}>
            <span className="ruler-name" title={t.title}>{SHORT[t.id] ?? t.title}</span>
            <div className="ruler-ticks">
              {t.lessons.map((l) => (
                <Link
                  key={l.id}
                  to={l.href ?? `/parcours#${t.id}`}
                  viewTransition
                  className={`ruler-tick ${l.done ? "done" : ""} ${next?.id === l.id ? "next" : ""}`}
                  aria-label={`${l.title}${l.done ? " (lue)" : ""}`}
                  onMouseEnter={() => setHover({ id: l.id, title: l.title, track: t.title })}
                  onFocus={() => setHover({ id: l.id, title: l.title, track: t.title })}
                  onBlur={() => setHover(null)}
                />
              ))}
            </div>
            <span className="ruler-n">{t.lessons.length}</span>
          </div>
        ))}
      </div>
      <p className="ruler-caption" aria-live="polite">
        {shown ? (
          <>
            <span>{shown.track}</span>
            {shown.title}
          </>
        ) : (
          " "
        )}
      </p>
    </div>
  );
}
