// Accueil = cockpit, mis en page comme un site éditorial (Podium) : héros, cartes empilées, différence, outils.
import { lazy, Suspense, useRef, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { api } from "../api";
import Icon, { TRACK_ICON } from "../components/Icons";
import { ElbowArrow, Glyph } from "../components/LineArt";

const HeroFlow = lazy(() => import("../diagrams/HeroGraph"));
const AskFlow = lazy(() => import("../diagrams/AskDiagram"));
const RestateGauge = lazy(() => import("../diagrams/RestateGauge"));
const ReplayCurve = lazy(() => import("../diagrams/ReplayCurve"));
const Lazy = ({ children }: { children: ReactNode }) => <Suspense fallback={<div className="flow-placeholder" />}>{children}</Suspense>;
import Avatar from "../chouette/Avatar";
import { useLoad } from "../lib/data";
import { useChouette, useTutorContext } from "../lib/chouette";
import { useReveals } from "../motion/motion";

function greeting(): string {
  const h = new Date().getHours();
  return h < 5 ? "Bonne nuit" : h < 12 ? "Bonjour" : h < 18 ? "Bon après-midi" : "Bonsoir";
}

/** Bouton secondaire Podium : texte + flèche coudée, soulignement qui glisse au survol. */
export function SecondaryLink({ to, children, onClick, dark = true }: { to?: string; children: ReactNode; onClick?: () => void; dark?: boolean }) {
  const inner = (
    <>
      <span>{children}</span>
      <ElbowArrow />
    </>
  );
  const cls = `btn-secondary ${dark ? "on-dark" : ""}`;
  return to ? (
    <Link to={to} className={cls} viewTransition>
      {inner}
    </Link>
  ) : (
    <button type="button" className={cls} onClick={onClick}>
      {inner}
    </button>
  );
}

export default function Home() {
  const { data: home } = useLoad("home", api.home);
  const { data: cur } = useLoad("curriculum", api.curriculum);
  const { data: cards } = useLoad("cards-due", api.cardsDue);
  const { data: reviews } = useLoad("reviews-due", api.reviewsDue);
  const { data: nbs } = useLoad("nbs", api.notebooks);
  const { data: diagrams } = useLoad("diagrams", api.diagrams);
  const { data: videos } = useLoad("videos", api.videos, { cached: true });
  const { setChatOpen, ask } = useChouette();
  const root = useRef<HTMLDivElement>(null);
  useTutorContext({ kind: "today", ref: "home", label: "Accueil" });
  useReveals(root, [!!cur]);

  const due = (cards?.length ?? 0) + (reviews?.length ?? 0);
  const allLessons = cur?.tracks.flatMap((t) => t.lessons) ?? [];
  const first = allLessons.find((l) => l.available && !l.done);
  const resume = home?.resume ?? (first?.href ? { href: first.href, label: first.title, kind: "section" } : null);
  const read = allLessons.filter((l) => l.done).length;

  const STACK = [
    {
      title: "Demande",
      label: "Une réponse, tout de suite",
      text: "Pose ta question depuis n’importe quelle page. Chouette voit le passage que tu lis et répond en quatre temps : la réponse, le pourquoi, un exemple, le piège. Un badge indique si la réponse vient d’un corrigé vérifié ou si elle est générée.",
      cta: "Poser une question",
      art: <Lazy><AskFlow /></Lazy>,
      run: () => setChatOpen(true),
    },
    {
      title: "Redis",
      label: "Avec tes mots, en 30 secondes",
      text: "Reformule en une phrase. Chouette compare avec la réponse et te montre le morceau qui manque. C’est ce qui fait passer de « j’ai lu » à « j’ai compris ».",
      cta: "Essayer sur un exemple",
      art: <Lazy><RestateGauge /></Lazy>,
      run: () => void ask("C'est quoi un gradient, en une minute ?"),
    },
    {
      title: "Rejoue",
      label: "Variante, puis J+1 · J+3 · J+7",
      text: "Une variante avec d’autres valeurs, dont la réponse est calculée par le serveur et non devinée par le modèle. Puis la question revient toute seule à J+1, J+3 et J+7.",
      cta: due ? `${due} révision${due > 1 ? "s" : ""} aujourd’hui` : "Voir mes révisions",
      art: <Lazy><ReplayCurve /></Lazy>,
      to: "/progression",
    },
  ];

  return (
    <div ref={root} className="home5">
      {/* ================================================= héros */}
      <header className="hx-hero">
        <div className="hx-wrap hx-grid">
          <h1 className="hx-h1" data-reveal="lines">
            Ne lis pas l’IA.
            <br />
            Construis-la.
          </h1>
          <div className="hx-sub" data-reveal="block">
            <p className="subtitle-2">
              {greeting()} Simon. {allLessons.length || 146} leçons, du gradient au robot : l’intuition, les maths, le code et une expérience à chaque étape. Tout tourne sur ta machine.
            </p>
            {resume && (
              <Link to={resume.href} className="hx-resume" viewTransition>
                <span className="label-style-1">Reprendre</span>
                <strong>{resume.label}</strong>
                <ElbowArrow />
              </Link>
            )}
          </div>
        </div>

        <div className="hx-band">
          <div className="hx-wrap hx-band-grid">
            <div>
              <h2 className="label-style-1">
                Ton atelier personnel
                <br />
                vision · IA · robotique
              </h2>
              <ul className="hx-list" data-reveal="children">
                <li>
                  <span className="label-style-1">{cur?.tracks.length ?? 8} thèmes, {allLessons.length || 146} leçons</span>
                </li>
                <li>
                  <span className="label-style-1">Réponses à la demande, sourcées</span>
                </li>
                <li>
                  <span className="label-style-1">Code exécuté sur ta machine</span>
                </li>
                <li>
                  <span className="label-style-1">{read ? `${read} leçons lues · ` : ""}{home?.checks_passed ?? 0} exercices validés</span>
                </li>
              </ul>
            </div>
            <div className="hx-art">
              <Lazy>
                <HeroFlow />
              </Lazy>
            </div>
          </div>
        </div>
      </header>

      {/* ================================================= cartes empilées : la méthode */}
      <section className="hx-stack" aria-label="La méthode">
        {STACK.map((s, i) => (
          <article key={s.title} className={`stack-card tone-${i}`} style={{ ["--i" as string]: i }}>
            <div className="hx-wrap">
              <div className="sc-top">
                <div>
                  <h2 className="h-section">{s.title}</h2>
                  <p className="label-style-1 sc-label">{s.label}</p>
                </div>
                <div className="sc-art">{s.art}</div>
              </div>
              <hr className="hairline" />
              <div className="sc-bottom">
                <p className="subtitle-2">{s.text}</p>
                <div className="sc-cta">
                  <SecondaryLink to={s.to} onClick={s.run}>
                    {s.cta}
                  </SecondaryLink>
                </div>
              </div>
            </div>
          </article>
        ))}
      </section>

      {/* ================================================= la différence */}
      <section className="hx-diff">
        <div className="hx-wrap">
          <div className="marquee-bar">
            <h2 className="label-style-1">Du premier gradient au robot qui agit</h2>
            <div className="marquee" aria-hidden="true">
              <div className="marquee-track">
                {[0, 1].map((k) => (
                  <span key={k}>
                    {(cur?.tracks ?? []).map((t) => (
                      <span key={t.id} className="mq-item">
                        <Icon name={TRACK_ICON[t.id]} size={18} /> {t.title}
                      </span>
                    ))}
                  </span>
                ))}
              </div>
            </div>
          </div>
          <hr className="hairline dark" />

          <div className="diff-grid">
            <h2 className="h-display" data-reveal="lines">
              Comprendre,
              <br />
              c’est reconstruire.
            </h2>
            <div className="diff-tile tile-owl" data-reveal="block">
              <Avatar mood="listening" size={260} />
              <span className="label-style-1">Chouette t’écoute · ⌘J</span>
            </div>
            <div className="diff-tile tile-code" data-reveal="block">
              <code>
                <span className="c-dim"># ton code, ton noyau</span>
                <br />
                check_backward(Value)
                <br />
                <span className="c-ok">✓ 70/70 gradients conformes</span>
              </code>
            </div>
          </div>

          <hr className="hairline dark line-draw" data-reveal="block" />
          <div className="diff-foot">
            <span className="category-label">
              <i aria-hidden="true" /> <span className="label-style-1">La différence Chouette</span>
            </span>
            <p className="subtitle-1" data-reveal="lines">
              Chaque notion se termine par un geste : un calcul à refaire, un schéma à redessiner de mémoire, une cellule de code que ton noyau exécute vraiment.
            </p>
          </div>
        </div>
      </section>

      {/* ================================================= les thèmes : une liste éditoriale */}
      <section className="hx-themes">
        <div className="hx-wrap">
          <div className="themes-head">
            <span className="category-label">
              <i aria-hidden="true" /> <span className="label-style-1">Le programme</span>
            </span>
            <Link className="btn-secondary" to="/parcours" viewTransition>
              <span>Tout le parcours</span>
              <ElbowArrow />
            </Link>
          </div>
          <ol className="theme-rows" data-reveal="children">
            {cur?.tracks.map((t, i) => {
              const av = t.lessons.filter((l) => l.available).length;
              return (
                <li key={t.id}>
                  <Link to={`/parcours#${t.id}`} viewTransition>
                    <span className="tr-n">{String(i + 1).padStart(2, "0")}</span>
                    <span className="tr-title">{t.title}</span>
                    <span className="tr-q">{t.question}</span>
                    <span className="tr-meta label-style-1">
                      {t.chapters.length} ch. · {t.lessons.length} leçons{av ? ` · ${av} prêtes` : ""}
                    </span>
                    <ElbowArrow />
                  </Link>
                </li>
              );
            })}
          </ol>
        </div>
      </section>

      {/* ================================================= les outils : colonnes à pictos */}
      <section className="hx-tabs">
        <div className="hx-wrap tabs-grid" data-reveal="children">
          {[
            { g: "notebook" as const, to: "/notebooks", h: "Coder dans ton noyau", n: `${nbs?.length ?? "…"} TD`, p: "Du vrai Python, exécuté en local. Les checks vérifient ce que fait ton code." },
            { g: "schema" as const, to: "/schemas", h: "Redessiner de mémoire", n: `${diagrams?.length ?? 0} schémas`, p: "Excalidraw en plein écran : le test de compréhension le plus honnête." },
            { g: "video" as const, to: "/bibliotheque", h: "Regarder le bon passage", n: `${videos?.length ?? 0} extraits`, p: "Seulement l’extrait utile, avec une question avant et une après." },
            { g: "map" as const, to: "/carte", h: "Voir les liens", n: `${home?.concepts_total ?? 0} notions`, p: "Toutes les notions reliées, colorées selon ce que tu maîtrises." },
          ].map((t, i) => (
            <Link key={t.to} to={t.to} className="tab-col" viewTransition>
              <Glyph name={t.g} />
              <div className="tab-space" />
              <h3 className="h-tab">{t.h}</h3>
              <div className={`tab-line ${i === 1 ? "is-star" : i === 2 ? "is-rotate" : ""}`}>
                <svg viewBox="0 0 48 48" aria-hidden="true">
                  <circle cx="24" cy="24" r="16" className="tl-fill" />
                  <circle cx="24" cy="24" r="15.5" className="tl-ring" />
                  <path d="M13 13L35 35" className="tl-ray" />
                  <path d="M13 35L35 13" className="tl-ray tl-ray-2" />
                </svg>
              </div>
              <span className="label-style-1">{t.n}</span>
              <p className="subtitle-2">{t.p}</p>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
