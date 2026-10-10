import { Link, useParams } from "react-router-dom";
import { api } from "../api";
import Icon, { KIND_LABEL } from "../components/Icons";
import Markdown from "../components/Markdown";
import { hms } from "../components/VideoClip";
import { useLoad } from "../lib/data";
import { useTutorContext } from "../lib/chouette";
import Avatar from "../chouette/Avatar";

export default function ModuleHub() {
  const { moduleId = "m01-backprop" } = useParams();
  const { data: mod, error } = useLoad(`module:${moduleId}`, () => api.module(moduleId), { cached: true });
  const { data: cur } = useLoad("curriculum", api.curriculum);
  const { data: preds } = useLoad(`preds:${moduleId}`, () => api.predictions(`${moduleId}/`));
  const { data: nbs } = useLoad("nbs", api.notebooks);
  const { data: videos } = useLoad("videos", api.videos, { cached: true });
  const { data: papers } = useLoad("papers", api.papers, { cached: true });
  const { data: concepts } = useLoad("concepts", api.concepts, { cached: true });
  useTutorContext(mod ? { kind: "section", ref: `${mod.id}/${mod.sections[0]?.id}`, label: `Leçon · ${mod.title}` } : null);

  if (error) return <div className="page notice err">Leçon introuvable : {error.message}</div>;
  if (!mod) return <div className="page dim">Chargement…</div>;
  const track = cur?.tracks.find((t) => t.lessons.some((l) => l.module === mod.id));
  const chapter = track?.chapters.find((c) => c.modules.some((m) => m.id === mod.id));
  const lesson = { progress: chapter?.modules.find((m) => m.id === mod.id)?.progress };
  const read = new Set((preds ?? []).map((p) => p.context_ref));
  const next = mod.sections.find((s) => !read.has(`${mod.id}/${s.id}`)) ?? mod.sections[0];
  const modNbs = (nbs ?? []).filter((n) => n.module === mod.id);
  const modVideos = (videos ?? []).filter((v) => mod.videos.includes(v.id));
  const modPapers = (papers ?? []).filter((p) => mod.papers.includes(p.id));
  const modConcepts = (concepts?.nodes ?? []).filter((n) => n.module === mod.id);
  const color = track?.color ?? "blue";
  const totalMin = mod.sections.reduce((s, x) => s + (x.minutes ?? 0), 0);

  return (
    <>
      <section className={`band t-${color}`}>
        <div className="inner hub-hero">
          <div>
            <div className="breadcrumb">
              <Link to="/parcours">Parcours</Link> <span>/</span> <Link to={`/parcours#${track?.id ?? ""}`}>{track?.title}</Link>
            </div>
            <h1 className="display" style={{ marginTop: 18 }}>
              {mod.title}
            </h1>
            <p className="lead" style={{ marginTop: 18, maxWidth: 680 }}>
              {mod.pitch}
            </p>
            <div className="row" style={{ marginTop: 26 }}>
              <Link className="btn primary" to={`/parcours/${mod.id}/${next.id}`}>
                {read.size ? "Continuer la leçon" : "Commencer la leçon"} →
              </Link>
              {modNbs[0] && (
                <Link className="btn" to={`/notebooks/${modNbs[0].id}`}>
                  Ouvrir le TD
                </Link>
              )}
            </div>
            <div className="hub-meta">
              <span>
                <Icon name="clock" size={15} /> ~{mod.estimated_hours} h au total
              </span>
              <span>
                <Icon name="cours" size={15} /> {mod.sections.length} sections · {totalMin} min de lecture
              </span>
              <span>
                <Icon name="notebook" size={15} /> {Object.keys(mod.checks).length} exercices à coder
              </span>
              {lesson?.progress && (
                <span>
                  <Icon name="proof" size={15} /> {lesson.progress.done}/{lesson.progress.total} étapes prouvées
                </span>
              )}
            </div>
          </div>
          <div className="hub-ocelle">
            <div className="bubble-static">
              <span className="eyebrow">Pour commencer</span>
              <br />
              {mod.entry_question}
            </div>
            <Avatar mood="question" size={260} />
          </div>
        </div>
      </section>

      <div className="page">
        {/* -------------------------------------------- de quoi ça parle */}
        <div className="hub-intro">
          <div>
            <span className="eyebrow">De quoi parle cette leçon ?</span>
            <div className="prose hub-overview">
              <Markdown source={mod.overview ?? mod.intro} />
            </div>
          </div>
          <aside className="side-card">
            <span className="eyebrow">À la fin, tu sauras</span>
            <ul className="outcomes">
              {mod.outcomes?.map((o) => (
                <li key={o}>
                  <Icon name="check" size={16} style={{ color: "var(--ok)", flex: "none", marginTop: 3 }} />
                  {o}
                </li>
              ))}
            </ul>
            {mod.level && (
              <p className="dim" style={{ fontSize: 13, margin: "14px 0 0" }}>
                Niveau : {mod.level}
              </p>
            )}
            <p className="dim" style={{ fontSize: 13, margin: "6px 0 0" }}>
              Prérequis : {mod.prerequisites.join(" · ")}
            </p>
          </aside>
        </div>

        {/* -------------------------------------------- déroulé */}
        {mod.you_will && (
          <section className="section">
            <h2 className="h2">
              Comment se déroule la leçon
              <br />
              <span className="trail">Cinq étapes, du « pourquoi » jusqu'à la physique.</span>
            </h2>
            <ol className="path">
              {mod.you_will.map((s, i) => (
                <li key={s.title} className={`path-step k-${s.kind}`}>
                  <span className="path-n">{i + 1}</span>
                  <span className="chip">
                    <Icon name={s.kind} size={13} /> {KIND_LABEL[s.kind] ?? s.kind}
                  </span>
                  <h3>{s.title}</h3>
                  <p>{s.text}</p>
                </li>
              ))}
            </ol>
          </section>
        )}

        {/* -------------------------------------------- sections */}
        <section className="section">
          <div className="section-head">
            <h2 className="h2">
              Le cours
              <br />
              <span className="trail">Six sections courtes. Chacune commence par une question.</span>
            </h2>
          </div>
          <ol className="section-list">
            {mod.sections.map((s, i) => {
              const done = read.has(`${mod.id}/${s.id}`);
              return (
                <li key={s.id}>
                  <Link to={`/parcours/${mod.id}/${s.id}`} className={done ? "done" : ""}>
                    <span className="sl-n">{String(i + 1).padStart(2, "0")}</span>
                    <span>
                      <span className="sl-t">{s.title}</span>
                      <span className="sl-s">{s.summary}</span>
                    </span>
                    <span className="sl-m">{s.minutes} min</span>
                    <span className={`chip ${done ? "ok" : ""}`}>{done ? "✓ lue" : "à lire"}</span>
                  </Link>
                </li>
              );
            })}
            <li>
              <Link to={`/parcours/${mod.id}/restitution`} className={lesson?.progress?.restitution ? "done" : ""}>
                <span className="sl-n">✎</span>
                <span>
                  <span className="sl-t">Restitution sans aide</span>
                  <span className="sl-s">À la fin : réécrire l'essentiel de mémoire, sans relire. C'est là qu'on voit ce qui est vraiment acquis.</span>
                </span>
                <span className="sl-m">10 min</span>
                <span className={`chip ${lesson?.progress?.restitution ? "ok" : "warn"}`}>{lesson?.progress?.restitution ? "✓ faite" : "à la fin"}</span>
              </Link>
            </li>
          </ol>
        </section>

        {/* -------------------------------------------- TD */}
        <section className="section">
          <h2 className="h2">
            Les TD
            <br />
            <span className="trail">Tu codes toi-même. Un test vérifie chaque étape pour de vrai.</span>
          </h2>
          <div className="td-grid">
            {modNbs.map((n) => (
              <div className="window" key={n.id}>
                <div className="window-bar">
                  <span className="dot" style={{ background: n.unlocked ? "var(--grad-fill)" : undefined }} />
                  <span className="dot" />
                  <span className="dot" />
                  <span className="label">notebook</span>
                </div>
                <div style={{ padding: 20 }}>
                  <h3 className="h3">{n.title}</h3>
                  <p className="dim" style={{ fontSize: 13.5, margin: "6px 0 16px" }}>
                    ~{n.minutes} min · Python réel sur ta machine {n.unlocked ? "" : `· se débloque quand ta passe arrière fonctionne`}
                  </p>
                  {n.unlocked ? (
                    <Link className="btn primary small" to={`/notebooks/${n.id}`}>
                      Ouvrir
                    </Link>
                  ) : (
                    <span className="chip">🔒 verrouillé</span>
                  )}
                </div>
              </div>
            ))}
            <ol className="ex-list">
              {Object.entries(mod.checks).map(([id, c], i) => (
                <li key={id}>
                  <Link to={`/notebooks/${c.notebook}#${c.cells[0]}`}>
                    <span className="sl-n">{i + 1}</span>
                    <span>{c.label?.replace(/^Notebook \d+ — /, "") ?? id}</span>
                    <span className={`chip ${c.kind === "transfer" ? "gr" : "sig"}`}>{c.kind === "transfer" ? "transfert" : "test auto"}</span>
                  </Link>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* -------------------------------------------- ressources */}
        <section className="section">
          <h2 className="h2">
            Pour aller plus loin
            <br />
            <span className="trail">Facultatif, mais choisi avec soin.</span>
          </h2>
          <div className="res-grid">
            <Link to={`/schemas?id=${mod.id}-graphe&title=${encodeURIComponent("Graphe de calcul — de mémoire")}&context=${mod.id}`} className="res-card band round t-green">
              <Icon name="schema" size={22} />
              <h3>Atelier schéma</h3>
              <p>Redessine de mémoire le graphe de calcul, avec les gradients sur chaque arête.</p>
              <span className="arrow-link">
                <span>Ouvrir l'atelier</span> →
              </span>
            </Link>
            {modVideos.slice(0, 2).map((v) => (
              <Link key={v.id} to={`/parcours/${v.section}`} className="res-card video-res">
                <img src={`https://i.ytimg.com/vi/${v.youtube_id}/mqdefault.jpg`} alt="" loading="lazy" />
                <div>
                  <span className="eyebrow">
                    <Icon name="video" size={13} /> {v.creator} · {hms(v.start_s)}
                  </span>
                  <p style={{ margin: "6px 0 0", fontSize: 14 }}>{v.why}</p>
                </div>
              </Link>
            ))}
            {modPapers.slice(0, 1).map((p) => (
              <Link key={p.id} to={`/bibliotheque?tab=articles#${p.id}`} className="res-card band round t-purple">
                <Icon name="book" size={22} />
                <h3>{p.title}</h3>
                <p>
                  {p.authors[0]} et al. · {String(p.date).slice(0, 4)} · {p.reading}
                </p>
              </Link>
            ))}
          </div>
          {modConcepts.length > 0 && (
            <div className="row" style={{ gap: 6, marginTop: 24 }}>
              <span className="eyebrow" style={{ marginRight: 8 }}>
                Notions travaillées
              </span>
              {modConcepts.map((c) => (
                <Link key={c.id} to={`/carte?focus=${c.id}`} className={`state-pill state-${c.mastery}`} style={{ textDecoration: "none" }}>
                  {c.title}
                </Link>
              ))}
            </div>
          )}
        </section>
      </div>
    </>
  );
}
