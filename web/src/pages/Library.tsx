import { Link, useSearchParams } from "react-router-dom";
import { api, contentHref } from "../api";
import Markdown from "../components/Markdown";
import VideoClip from "../components/VideoClip";
import { useLoad } from "../lib/data";
import { useTutorContext } from "../lib/chouette";

const CLAIM: Record<string, { label: string; cls: string }> = {
  authors: { label: "Affirmation des auteurs", cls: "" },
  independent: { label: "Vérifié ailleurs", cls: "sig" },
  my_repro: { label: "Ma reproduction", cls: "ok" },
  open: { label: "Question ouverte", cls: "warn" },
};

export function Library() {
  const [params, setParams] = useSearchParams();
  const tab = params.get("tab") === "articles" ? "articles" : "videos";
  useTutorContext({ kind: "paper", ref: `bibliotheque:${tab}`, label: tab === "articles" ? "Articles" : "Vidéos" });
  return (
    <div className="page">
      <span className="eyebrow">Bibliothèque</span>
      <h1 className="display" style={{ fontSize: 44, marginTop: 10 }}>
        Vidéos et articles
      </h1>
      <p className="lead" style={{ marginTop: 12, maxWidth: 760 }}>
        Des extraits choisis pour une raison précise, des articles lus de façon critique.
        <span className="trail"> Chaque référence est vérifiée et datée ; chaque affirmation porte son statut.</span>
      </p>
      <div className="tabs" role="tablist" style={{ marginTop: 32 }}>
        <button role="tab" aria-selected={tab === "videos"} onClick={() => setParams({ tab: "videos" })}>
          Vidéos
        </button>
        <button role="tab" aria-selected={tab === "articles"} onClick={() => setParams({ tab: "articles" })}>
          Articles
        </button>
      </div>
      {tab === "videos" ? <Videos /> : <Papers />}
    </div>
  );
}

function Videos() {
  const { data } = useLoad("videos", api.videos, { cached: true });
  return (
    <div className="video-grid">
      {data?.map((v) => (
        <div key={v.id}>
          <VideoClip id={v.id} compact />
          <p className="dim" style={{ fontSize: 12.5, marginTop: 8 }}>
            Utilisé dans : <Link to={contentHref(v.section)}>{v.section}</Link>
          </p>
        </div>
      ))}
    </div>
  );
}

function Papers() {
  const { data } = useLoad("papers", api.papers, { cached: true });
  return (
    <div>
      {data?.map((p) => (
        <article key={p.id} id={p.id} className="paper">
          <div className="meta">
            <span className={`chip ${p.role === "central" ? "on" : ""}`}>{p.role}</span>
            <p style={{ marginTop: 14 }}>
              {p.venue}
              <br />
              {String(p.date)}
            </p>
            <p>
              <a href={p.url} target="_blank" rel="noreferrer noopener">
                Source primaire ↗
              </a>
            </p>
            <p className="dim">Référence vérifiée le {p.verified_on}</p>
          </div>
          <div>
            <h3>{p.title}</h3>
            <p className="dim" style={{ margin: "6px 0 14px" }}>
              {p.authors.join(", ")}
            </p>
            {p.reading && (
              <p>
                <strong style={{ fontWeight: 500 }}>Que lire :</strong> {p.reading}
              </p>
            )}
            <p className="dim">Coût de reproduction : {p.repro_cost}</p>
            <ul className="claims">
              {p.claims.map((c, i) => (
                <li key={i}>
                  <span>
                    <span className={`chip ${CLAIM[c.status].cls}`}>{CLAIM[c.status].label}</span>
                  </span>
                  <span>
                    {c.text}
                    {c.evidence && (
                      <span className="dim" style={{ display: "block", fontSize: 13, marginTop: 4 }}>
                        {c.evidence}
                      </span>
                    )}
                  </span>
                </li>
              ))}
            </ul>
            <details>
              <summary className="eyebrow" style={{ cursor: "pointer" }}>
                Fiche critique
              </summary>
              <div className="prose" style={{ fontSize: 15.5, marginTop: 10 }}>
                <Markdown source={p.body} />
              </div>
            </details>
          </div>
        </article>
      ))}
    </div>
  );
}

export function Notebooks() {
  const { data } = useLoad("nbs", api.notebooks);
  useTutorContext({ kind: "today", ref: "notebooks", label: "Notebooks" });
  return (
    <div className="page">
      <span className="eyebrow">Notebooks</span>
      <h1 className="display" style={{ fontSize: 44, marginTop: 10 }}>
        Exercices exécutables
      </h1>
      <p className="lead" style={{ marginTop: 12, maxWidth: 760 }}>
        Du vrai Python, dans un noyau isolé sur ta machine.
        <span className="trail"> Rien n'est simulé : chaque résultat affiché vient d'une exécution réelle. Repli possible dans JupyterLab.</span>
      </p>
      <div className="video-grid" style={{ marginTop: 36 }}>
        {data?.map((n) => (
          <div className="window" key={n.id}>
            <div className="window-bar">
              <span className="dot" />
              <span className="dot" />
              <span className="dot" />
              <span className="label">{n.module}</span>
            </div>
            <div style={{ padding: 22 }}>
              <h2 className="h3">{n.title}</h2>
              <p className="dim" style={{ fontSize: 13.5, margin: "8px 0 18px" }}>
                ~{n.minutes} min {n.unlocked ? "" : `· débloqué quand ${n.locked_until} est vert`}
              </p>
              {n.unlocked ? (
                <Link className="btn primary" to={`/notebooks/${n.id}`}>
                  Ouvrir
                </Link>
              ) : (
                <span className="chip">🔒 verrouillé</span>
              )}
            </div>
          </div>
        ))}
      </div>
      <p className="dim" style={{ fontSize: 13, marginTop: 28 }}>
        Repli sans la plateforme : <code>cd kernel && uv run jupyter lab ../workspace/notebooks</code>
      </p>
    </div>
  );
}
