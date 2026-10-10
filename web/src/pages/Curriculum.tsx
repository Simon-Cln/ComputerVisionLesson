import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { api, type Chapter } from "../api";
import Icon, { TRACK_ICON } from "../components/Icons";
import { useLoad } from "../lib/data";
import { useTutorContext } from "../lib/chouette";
import { useReveals } from "../motion/motion";

function ChapterRow({ ch, index, trackIndex }: { ch: Chapter; index: number; trackIndex: number }) {
  const [open, setOpen] = useState(ch.available > 0);
  const total = ch.lessons.length;
  return (
    <li className={`chapter ${open ? "open" : ""} ${ch.available ? "live" : ""}`}>
      <button className="chapter-head" onClick={() => setOpen(!open)} aria-expanded={open}>
        <span className="ch-n">
          {trackIndex + 1}.{index}
        </span>
        <span className="ch-main">
          <span className="ch-title">{ch.title}</span>
          <span className="ch-why">{ch.why}</span>
        </span>
        <span className="ch-meta">
          {ch.available ? (
            <span className="chip on">
              {ch.done}/{ch.available} lues
            </span>
          ) : (
            <span className="chip">en préparation</span>
          )}
          <span className="ch-count">{total} leçons</span>
          <span className="ch-chev" aria-hidden="true">
            ↓
          </span>
        </span>
      </button>
      <div className="chapter-body">
        <ol className="lesson-rows">
          {ch.lessons.map((l, k) => {
            const inner = (
              <>
                <span className="lr-n">{String(k + 1).padStart(2, "0")}</span>
                <span className="lr-main">
                  <span className="lr-title">{l.title}</span>
                  <span className="lr-learn">{l.learn}</span>
                </span>
                <span className="lr-state">
                  {l.available ? (
                    l.done ? (
                      <span className="chip ok">✓ lue</span>
                    ) : (
                      <span className="chip on">{l.minutes ? `${l.minutes} min` : "ouvrir"} →</span>
                    )
                  ) : (
                    <span className="chip">bientôt</span>
                  )}
                </span>
              </>
            );
            return (
              <li key={l.id}>
                {l.available && l.href ? (
                  <Link to={l.href} className="lesson-row live" viewTransition>
                    {inner}
                  </Link>
                ) : (
                  <div className="lesson-row soon">{inner}</div>
                )}
              </li>
            );
          })}
        </ol>
        {ch.modules.map((m) => (
          <div className="ch-module" key={m.id}>
            <span>
              <Icon name="notebook" size={15} /> Ce chapitre a son TD et sa restitution : {m.progress.checks_passed}/{m.progress.checks_total} exercices validés.
            </span>
            <Link className="arrow-link" to={`/parcours/${m.id}`} viewTransition>
              <span>Vue d'ensemble du chapitre</span> →
            </Link>
          </div>
        ))}
      </div>
    </li>
  );
}

export default function Curriculum() {
  const { data } = useLoad("curriculum", api.curriculum);
  const [active, setActive] = useState<string>("fondations");
  const root = useRef<HTMLDivElement>(null);
  useTutorContext({ kind: "today", ref: "parcours", label: "Le parcours" });
  useReveals(root, [!!data]);

  useEffect(() => {
    if (!data) return;
    const obs = new IntersectionObserver((es) => es.forEach((e) => e.isIntersecting && setActive(e.target.id)), { rootMargin: "-40% 0px -55% 0px" });
    data.tracks.forEach((t) => {
      const el = document.getElementById(t.id);
      if (el) obs.observe(el);
    });
    if (window.location.hash) document.getElementById(window.location.hash.slice(1))?.scrollIntoView();
    return () => obs.disconnect();
  }, [data]);

  const all = (data?.tracks ?? []).flatMap((t) => t.chapters.flatMap((c) => c.lessons));
  const nChapters = (data?.tracks ?? []).reduce((s, t) => s + t.chapters.length, 0);
  const nAvail = all.filter((l) => l.available).length;

  return (
    <div ref={root}>
      <section className="band t-blue">
        <div className="inner">
          <span className="eyebrow">Le programme</span>
          <h1 className="display" style={{ marginTop: 16 }} data-reveal="lines">
            Du gradient au robot.
          </h1>
          <p className="lead" style={{ marginTop: 18, maxWidth: 780 }} data-reveal="block">
            Tout ce qu'il faut pour comprendre l'IA qui voit et qui agit, découpé en petites leçons.
            <span className="trail"> Chaque leçon répond à une seule question, en 10 à 15 minutes. Va où tu veux : l'ordre est seulement conseillé.</span>
          </p>
          <div className="prog-stats" data-reveal="children">
            <div>
              <strong>{data?.tracks.length ?? 8}</strong>
              <span>thèmes</span>
            </div>
            <div>
              <strong>{nChapters || "…"}</strong>
              <span>chapitres</span>
            </div>
            <div>
              <strong>{all.length || "…"}</strong>
              <span>leçons</span>
            </div>
            <div>
              <strong>{nAvail}</strong>
              <span>leçons accessibles</span>
            </div>
          </div>
          <p className="dim" style={{ fontSize: 13, marginTop: 14 }}>Contenu éditorial versionné, pratique actuelle datée et liens vers les sources primaires.</p>
        </div>
      </section>

      <div className="page">
        <div className="journey">
          <nav className="journey-nav" aria-label="Thèmes du programme">
            <span className="eyebrow">Itinéraire</span>
            <ol>
              {data?.tracks.map((t, i) => {
                const ls = t.chapters.flatMap((c) => c.lessons);
                const av = ls.filter((l) => l.available).length;
                return (
                  <li key={t.id}>
                    <a href={`#${t.id}`} className={active === t.id ? "active" : ""} style={{ ["--c" as string]: `var(--band-${t.color}-ink)` }}>
                      <span className="jn-dot" />
                      <span className="jn-n">{String(i + 1).padStart(2, "0")}</span>
                      <span>{t.title}</span>
                      <span className="jn-p">{av ? `${av}/${ls.length}` : ls.length}</span>
                    </a>
                  </li>
                );
              })}
            </ol>
          </nav>

          <div className="journey-main">
            {data?.tracks.map((t, ti) => (
              <section key={t.id} id={t.id} className="theme-stage" style={{ ["--c" as string]: `var(--band-${t.color}-ink)`, ["--cb" as string]: `var(--band-${t.color})` }}>
                <div className="ts-head">
                  <div className="ts-text">
                    <span className="eyebrow">
                      <Icon name={TRACK_ICON[t.id]} size={14} /> Thème {String(ti + 1).padStart(2, "0")} · {t.title}
                    </span>
                    <h2 className="ts-question" data-reveal="lines">
                      {t.question}
                    </h2>
                    <p className="ts-tagline" data-reveal="block">
                      {t.tagline}
                      <span className="trail"> Tu construiras {t.build}.</span>
                    </p>
                  </div>
                  <div className="ts-scene curriculum-glyph" data-clip-cover aria-hidden="true">
                    <span className="curriculum-glyph-index">{String(ti + 1).padStart(2, "0")}</span>
                    <Icon name={TRACK_ICON[t.id]} size={84} />
                    <span className="curriculum-glyph-line" />
                  </div>
                </div>
                <ol className="chapters">
                  {t.chapters.map((ch, ci) => (
                    <ChapterRow key={ch.id} ch={ch} index={ci} trackIndex={ti} />
                  ))}
                </ol>
              </section>
            ))}

            <section className="theme-stage" style={{ ["--c" as string]: "var(--band-yellow-ink)", ["--cb" as string]: "var(--band-yellow)" }}>
              <div className="ts-text">
                <span className="eyebrow">
                  <Icon name="target" size={14} /> Fil rouge · transversal
                </span>
                <h2 className="ts-question">Un agent qui perçoit, prédit et agit</h2>
                <p className="ts-tagline">
                  Un petit monde en 2D où tu compares trois façons d'agir sous le même protocole.
                  <span className="trail"> Une politique réactive, une politique imitée, puis une planification avec un modèle du monde. Il grandit avec les thèmes RL, world models et Physical AI.</span>
                </p>
                <span className="chip" style={{ marginTop: 14 }}>
                  en préparation
                </span>
              </div>
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}
