import { useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { api } from "../api";
import { useLoad } from "../lib/data";
import { useChouette } from "../lib/chouette";
import { scrollToTop } from "../motion/motion";
import { OwlMark } from "./Brand";
import { ElbowArrow } from "./LineArt";

/** Lignes topographiques (Abatable) en jaune, qui dérivent lentement derrière le pied de page. */
function Topo() {
  const lines = Array.from({ length: 14 }, (_, k) => {
    const y = 30 + k * 26;
    const a = 10 + (k % 5) * 6;
    let d = `M-40 ${y}`;
    for (let x = -40; x <= 1480; x += 120) d += ` Q${x + 60} ${y + (((x / 120 + k) % 2) ? -a : a)} ${x + 120} ${y}`;
    return d;
  });
  return (
    <svg className="ft-topo" viewBox="0 0 1440 400" preserveAspectRatio="none" aria-hidden="true">
      {lines.map((d, k) => (
        <path key={k} d={d} style={{ animationDelay: `${-k * 1.7}s` }} />
      ))}
    </svg>
  );
}

/** La chouette du pied de page : ses yeux suivent le curseur (seulement ici, et seulement quand elle est visible). */
function WatchingOwl() {
  const ref = useRef<SVGSVGElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let visible = false;
    const io = new IntersectionObserver(([e]) => (visible = e.isIntersecting));
    io.observe(el);
    const move = (e: PointerEvent) => {
      if (!visible) return;
      const r = el.getBoundingClientRect();
      const dx = e.clientX - (r.left + r.width / 2);
      const dy = e.clientY - (r.top + r.height / 2);
      const n = Math.hypot(dx, dy) || 1;
      const k = Math.min(1, n / 400) * 7;
      el.style.setProperty("--px", `${(dx / n) * k}px`);
      el.style.setProperty("--py", `${(dy / n) * k}px`);
    };
    window.addEventListener("pointermove", move, { passive: true });
    return () => {
      io.disconnect();
      window.removeEventListener("pointermove", move);
    };
  }, []);
  return (
    <svg ref={ref} className="ft-owl" viewBox="0 0 120 120" aria-hidden="true">
      <path d="M24 18 L42 31 H78 L96 18 V80 Q96 104 72 104 H48 Q24 104 24 80 Z" />
      <circle cx="46" cy="58" r="14" className="ft-iris" />
      <circle cx="74" cy="58" r="14" className="ft-iris" />
      <g className="ft-pupils">
        <circle cx="46" cy="58" r="5.5" />
        <circle cx="74" cy="58" r="5.5" />
      </g>
      <path d="M60 66 L55.5 73 H64.5 Z" />
      <path d="M48 84 L54 88 L60 84 L66 88 L72 84" className="ft-dash" />
    </svg>
  );
}

const COLS = [
  {
    h: "Apprendre",
    links: [
      ["Parcours", "/parcours"],
      ["Notebooks", "/notebooks"],
      ["Schémas", "/schemas"],
    ],
  },
  {
    h: "Explorer",
    links: [
      ["Bibliothèque", "/bibliotheque"],
      ["Carte des notions", "/carte"],
      ["Progression", "/progression"],
    ],
  },
];

export default function SiteFooter() {
  const { setChatOpen } = useChouette();
  const { data: health } = useLoad("health", api.health, { cached: true });
  const year = new Date().getFullYear();
  return (
    <footer className="site-footer">
      <Topo />
      <div className="hx-wrap ft-inner">
        <div className="ft-cta">
          <span className="category-label on-dark">
            <i aria-hidden="true" /> <span className="label-style-1">Bloqué ? Curieux ?</span>
          </span>
          <h2 className="h-display">
            Une question ?
            <br />
            <em>Demande-la.</em>
          </h2>
          <button className="ft-ask" onClick={() => setChatOpen(true)}>
            <span>Pourquoi la rétropropagation est-elle si rapide ?</span>
            <span className="kchip">⌘J</span>
          </button>
        </div>

        <hr className="hairline on-dark" />

        <div className="ft-grid">
          {COLS.map((c) => (
            <nav key={c.h} aria-label={c.h}>
              <span className="label-style-1 ft-h">{c.h}</span>
              {c.links.map(([l, to]) => (
                <Link key={to} to={to} viewTransition>
                  {l}
                </Link>
              ))}
            </nav>
          ))}
          <div>
            <span className="label-style-1 ft-h">Raccourcis</span>
            <dl className="ft-keys">
              <dt>⌘K</dt>
              <dd>rechercher partout</dd>
              <dt>⌘J</dt>
              <dd>parler à la chouette</dd>
              <dt>g p</dt>
              <dd>aller au parcours</dd>
            </dl>
          </div>
          <div>
            <span className="label-style-1 ft-h">Ta machine</span>
            <ul className="ft-status">
              <li>
                <i className={health?.tutor.available ? "on" : "off"} /> Tuteur {health?.tutor.model ?? "local"}
                {health && !health.tutor.available && " · hors ligne"}
              </li>
              <li>
                <i className={health?.kernel.alive ? "on" : "off"} /> Noyau Python {health?.kernel.alive ? "prêt" : "en veille"}
              </li>
              <li>
                <i className="on" /> 127.0.0.1 · rien ne quitte ton Mac
              </li>
            </ul>
          </div>
        </div>

        <div className="ft-word" aria-hidden="true">
          <span>VisionLab.ai</span>
          <WatchingOwl />
        </div>

        <div className="ft-bottom">
          <span className="ft-brand">
            <OwlMark size={20} /> VisionLab.ai · {year}
          </span>
          <span>Fait main pour Simon · vision → modèles du monde → robotique</span>
          <button className="btn-secondary on-dark" onClick={() => scrollToTop()}>
            <span>Remonter</span>
            <ElbowArrow />
          </button>
        </div>
      </div>
    </footer>
  );
}
