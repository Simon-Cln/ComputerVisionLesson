import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { api } from "../api";
import Icon from "../components/Icons";
import { ElbowArrow } from "../components/LineArt";
import Markdown from "../components/Markdown";
import { useLoad } from "../lib/data";
import { useChouette, useTutorContext } from "../lib/chouette";
import { useReveals } from "../motion/motion";

function slug(text: string) {
  return text.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
}

export default function LessonPage() {
  const { lessonId = "" } = useParams();
  const { data: lesson, error } = useLoad(`lesson:${lessonId}`, () => api.lesson(lessonId));
  const { data: cur } = useLoad("curriculum", api.curriculum);
  const trackTitle = cur?.tracks.find((t) => t.id === lesson?.track)?.title;
  const { ask, setChatOpen } = useChouette();
  const root = useRef<HTMLDivElement>(null);
  const [read, setRead] = useState(false);
  useTutorContext({ kind: "section", ref: `lesson/${lessonId}`, label: lesson?.title ?? "Leçon" });
  useReveals(root, [!!lesson]);

  const headings = useMemo(() => {
    if (!lesson) return [];
    return [...lesson.body.matchAll(/^##\s+(.+)$/gm)].map((m) => ({ title: m[1], id: slug(m[1]) }));
  }, [lesson]);

  useEffect(() => {
    if (!root.current) return;
    root.current.querySelectorAll<HTMLHeadingElement>(".lesson-prose h2").forEach((h) => {
      h.id = slug(h.textContent ?? "section");
      h.dataset.reveal = "lines";
    });
  }, [lesson]);

  if (error) return <div className="page"><h1>Leçon introuvable</h1><Link to="/parcours">Retour au parcours</Link></div>;
  if (!lesson) return <div className="page"><p className="dim">Ouverture de la leçon…</p></div>;

  const nav = lesson.nav;
  const prereqs = lesson.prereqs ?? [];

  const markRead = async () => {
    await api.predict(`lesson/${lesson.id}`, "J’ai terminé cette leçon et reformulé son idée centrale.", []);
    setRead(true);
  };

  return (
    <article ref={root} className="lesson-experience">
      <header className="lesson-hero">
        <div className="lesson-hero-grid">
          <div>
            <Link className="lesson-back" to={`/parcours#${lesson.track}`}>← {trackTitle ?? "Parcours"}</Link>
            <span className="eyebrow">{lesson.chapter} · {lesson.minutes} min · mis à jour {lesson.updated ?? "2026"}</span>
            <h1>{lesson.question || lesson.title}</h1>
          </div>
          <div className="lesson-deck">
            <p>{lesson.deck}</p>
            <button onClick={() => { setChatOpen(true); void ask(`Avant de lire, aide-moi à formuler une intuition sur : ${lesson.question}`); }}>
              <Icon name="sparkle" size={17} /> Activer la chouette sur cette question
            </button>
          </div>
        </div>
      </header>

      <div className="lesson-shell">
        <aside className="lesson-toc">
          <span className="eyebrow">Dans cette leçon</span>
          <ol>{headings.map((h, i) => <li key={h.id}><a href={`#${h.id}`}><span>{String(i + 1).padStart(2, "0")}</span>{h.title}</a></li>)}</ol>
          <button onClick={() => { setChatOpen(true); void ask("Teste ma compréhension de cette leçon avec une question de transfert, sans donner la réponse."); }}>
            Me tester avec la chouette
          </button>
        </aside>

        <main className="lesson-prose">
          {nav && (
            <section className="lesson-path" aria-label="Où se situe cette leçon">
              <div className="lp-where">
                <span className="eyebrow">Tu es ici</span>
                <p className="lp-pos">
                  <strong>Leçon {nav.chapter.index} sur {nav.chapter.lessons.length}</strong> · {nav.chapter.title}
                </p>
                {nav.chapter.why && <p className="lp-why">{nav.chapter.why}</p>}
                <ol className="lp-steps">
                  {nav.chapter.lessons.map((l, i) => (
                    <li key={l.id} className={l.id === lesson.id ? "is-here" : i < nav.chapter.index - 1 ? "is-before" : ""}>
                      {l.href && l.id !== lesson.id ? <Link to={l.href} viewTransition>{l.title}</Link> : <span>{l.title}</span>}
                    </li>
                  ))}
                </ol>
              </div>
              {prereqs.length > 0 && (
                <div className="lp-prereqs">
                  <span className="eyebrow">Il suffit de savoir</span>
                  <ul>
                    {prereqs.map((p) => (
                      <li key={p.id}>
                        <span className="lp-need">{p.why}</span>
                        {p.href ? <Link to={p.href} viewTransition>{p.title}</Link> : <span>{p.title}</span>}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </section>
          )}

          <Markdown source={lesson.body} />

          {lesson.sources && lesson.sources.length > 0 && (
            <section className="lesson-sources" aria-labelledby="sources-title">
              <span className="eyebrow">Traçabilité</span>
              <h2 id="sources-title">Sources pour aller à l’original</h2>
              <ol>{lesson.sources.map((s) => <li key={s.url}><a href={s.url} target="_blank" rel="noreferrer"><strong>{s.title}</strong><span>{s.date ?? "source primaire"} ↗</span></a></li>)}</ol>
            </section>
          )}

          <footer className="lesson-finish">
            <span className="eyebrow">Fin de la leçon</span>
            <h2>Une lecture n’est utile que si tu peux la reconstruire.</h2>
            <p>Ferme les yeux, redis l’idée centrale en une phrase, puis marque la leçon comme lue.</p>
            <button className={read ? "done" : ""} onClick={() => void markRead()} disabled={read}>
              {read ? "✓ Leçon enregistrée" : "J’ai reformulé — marquer comme lue"}
            </button>
          </footer>

          {nav?.next?.href && (
            <nav className="lesson-next" aria-label="Leçon suivante">
              <span className="eyebrow">Et ensuite</span>
              {lesson.next_hook && <p className="ln-hook">{lesson.next_hook}</p>}
              <Link className="ln-card" to={nav.next.href} viewTransition>
                <span className="ln-k">Leçon suivante{nav.next.chapter !== nav.chapter.title ? ` · nouveau chapitre : ${nav.next.chapter}` : ""}</span>
                <strong>{nav.next.title}</strong>
                <ElbowArrow />
              </Link>
              {nav.prev?.href && (
                <Link className="ln-prev" to={nav.prev.href} viewTransition>
                  ← Précédente : {nav.prev.title}
                </Link>
              )}
            </nav>
          )}
        </main>
      </div>
    </article>
  );
}
