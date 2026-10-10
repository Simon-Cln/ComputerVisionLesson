import { useEffect, useMemo, useRef, useState } from "react";
import { Navigate, NavLink, Route, Routes, useLocation, useNavigate, useParams } from "react-router-dom";
import { api } from "./api";
import CommandBar from "./chouette/CommandBar";
import ErrorBoundary from "./components/ErrorBoundary";
import SelectionAsk from "./chouette/SelectionAsk";
import { useLoad } from "./lib/data";
import { useChouette } from "./lib/chouette";
import { onScroll, scrollToTop, startSmoothScroll } from "./motion/motion";
import Curriculum from "./pages/Curriculum";
import Diagrams from "./pages/Diagrams";
import Home from "./pages/Home";
import Learn from "./pages/Learn";
import { Library, Notebooks } from "./pages/Library";
import MapPage from "./pages/MapPage";
import Mastery from "./pages/Mastery";
import ModuleHub from "./pages/ModuleHub";
import Notebook from "./pages/Notebook";
import LessonPage from "./pages/LessonPage";
import Brand from "./components/Brand";
import SiteFooter from "./components/SiteFooter";

const NAV = [
  { to: "/", key: "a", label: "Accueil", end: true },
  { to: "/parcours", key: "p", label: "Parcours" },
  { to: "/notebooks", key: "n", label: "Notebooks" },
  { to: "/schemas", key: "s", label: "Schémas" },
  { to: "/bibliotheque", key: "b", label: "Bibliothèque" },
  { to: "/carte", key: "c", label: "Carte" },
  { to: "/progression", key: "r", label: "Progression" },
];

function Palette({ onClose }: { onClose: () => void }) {
  const nav = useNavigate();
  const { data: cur } = useLoad("curriculum", api.curriculum);
  const { data: mod } = useLoad("module:m01-backprop", () => api.module("m01-backprop"), { cached: true });
  const { data: concepts } = useLoad("concepts", api.concepts, { cached: true });
  const [q, setQ] = useState("");
  const [i, setI] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => input.current?.focus(), []);
  const items = useMemo(() => {
    const all = [
      ...NAV.map((n) => ({ label: n.label, hint: "espace", to: n.to })),
      ...(cur?.tracks ?? []).flatMap((t) => t.lessons.map((l) => ({ label: l.title, hint: l.available ? t.title : "bientôt", to: l.href ?? `/parcours#${t.id}` }))),
      ...(mod?.sections ?? []).map((s, k) => ({ label: `${k + 1}. ${s.title}`, hint: "section", to: `/parcours/${mod!.id}/${s.id}` })),
      ...Object.entries(mod?.checks ?? {}).map(([id, c]) => ({ label: c.label ?? id, hint: "exercice", to: `/notebooks/${c.notebook}#${c.cells[0]}` })),
      ...(concepts?.nodes ?? []).map((n) => ({ label: n.title, hint: n.kind === "paper" ? "article" : "notion", to: `/carte?focus=${n.id}` })),
    ];
    const norm = (x: string) => x.toLowerCase().normalize("NFD").replace(/\p{Diacritic}/gu, "");
    return all.filter((x) => norm(x.label).includes(norm(q))).slice(0, 14);
  }, [q, cur, mod, concepts]);
  const go = (to: string) => {
    nav(to);
    onClose();
  };
  return (
    <div className="palette-backdrop" onMouseDown={onClose}>
      <div className="palette" role="dialog" aria-modal="true" aria-label="Rechercher" onMouseDown={(e) => e.stopPropagation()}>
        <input
          ref={input}
          type="text"
          value={q}
          placeholder="Rechercher une leçon, une section, un exercice, une notion…"
          aria-label="Rechercher"
          onChange={(e) => {
            setQ(e.target.value);
            setI(0);
          }}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") setI((x) => Math.min(items.length - 1, x + 1));
            if (e.key === "ArrowUp") setI((x) => Math.max(0, x - 1));
            if (e.key === "Enter" && items[i]) go(items[i].to);
            if (e.key === "Escape") onClose();
          }}
        />
        <ul role="listbox">
          {items.map((x, k) => (
            <li key={x.to + x.label} role="option" aria-selected={k === i} onMouseEnter={() => setI(k)} onClick={() => go(x.to)}>
              <span style={{ flex: 1 }}>{x.label}</span>
              <span className="chip">{x.hint}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

function LegacyLearn() {
  const { moduleId, sectionId } = useParams();
  return <Navigate to={`/parcours/${moduleId}${sectionId ? `/${sectionId}` : ""}`} replace />;
}

function SiteNav({ onSearch }: { onSearch: () => void }) {
  const { chatOpen, setChatOpen } = useChouette();
  const [compact, setCompact] = useState(false);
  const bar = useRef<HTMLSpanElement>(null);
  useEffect(
    () =>
      onScroll((y, p) => {
        setCompact(y > 90);
        if (bar.current) bar.current.style.transform = `scaleX(${p})`;
      }),
    [],
  );
  return (
    <header className={`nav-pill ${compact ? "compact" : ""}`}>
      <div className="np-inner">
        <NavLink to="/" className="np-brand" aria-label="Chouette, accueil" viewTransition>
          <Brand compact />
        </NavLink>
        <nav className="np-links" aria-label="Navigation principale">
          {NAV.map((n) => (
            <NavLink key={n.to} to={n.to} end={n.end} viewTransition className={({ isActive }) => (isActive ? "active" : "")} title={`${n.label} (g puis ${n.key})`}>
              {n.label}
            </NavLink>
          ))}
        </nav>
        <div className="np-actions">
          <button className="np-search" onClick={onSearch} aria-label="Rechercher (⌘K)">
            Rechercher <span className="kchip">⌘K</span>
          </button>
          <button className="np-cta" onClick={() => setChatOpen(!chatOpen)}>
            Parler à Chouette <span className="kchip">⌘J</span>
          </button>
        </div>
        <span className="np-progress" ref={bar} aria-hidden="true" />
      </div>
    </header>
  );
}

export default function App() {
  const nav = useNavigate();
  const { pathname } = useLocation();
  const { chatOpen, setChatOpen } = useChouette();
  const [palette, setPalette] = useState(false);

  useEffect(() => startSmoothScroll(), []);
  useEffect(() => {
    if (!window.location.hash) scrollToTop(true);
  }, [pathname]);

  useEffect(() => {
    let g = 0;
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPalette((p) => !p);
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "j") {
        e.preventDefault();
        setChatOpen(!chatOpen);
        return;
      }
      const t = e.target as HTMLElement;
      if (t.closest("input, textarea, select, [contenteditable], .cm-editor, .excalidraw") || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === "g") {
        g = Date.now();
        return;
      }
      if (Date.now() - g < 1200) {
        const item = NAV.find((n) => n.key === e.key);
        if (item) nav(item.to);
        g = 0;
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [nav, chatOpen, setChatOpen]);

  return (
    <>
      <a className="skip" href="#main">
        Aller au contenu
      </a>
      <SiteNav onSearch={() => setPalette(true)} />
      <main id="main" tabIndex={-1}>
        <ErrorBoundary resetKey={pathname}>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/parcours" element={<Curriculum />} />
          <Route path="/parcours/:moduleId" element={<ModuleHub />} />
          <Route path="/parcours/:moduleId/:sectionId" element={<Learn />} />
          <Route path="/lecons/:lessonId" element={<LessonPage />} />
          <Route path="/notebooks" element={<Notebooks />} />
          <Route path="/notebooks/:notebookId" element={<Notebook />} />
          <Route path="/schemas" element={<Diagrams />} />
          <Route path="/bibliotheque" element={<Library />} />
          <Route path="/carte" element={<MapPage />} />
          <Route path="/progression" element={<Mastery />} />
          <Route path="/learn/:moduleId/:sectionId" element={<LegacyLearn />} />
          <Route path="/learn/:moduleId" element={<LegacyLearn />} />
          <Route path="/map" element={<Navigate to="/carte" replace />} />
          <Route path="/mastery" element={<Navigate to="/progression" replace />} />
          <Route path="/videos" element={<Navigate to="/bibliotheque" replace />} />
          <Route path="/papers" element={<Navigate to="/bibliotheque?tab=articles" replace />} />
          <Route path="*" element={<div className="page"><h1 className="h2">Page introuvable</h1><p className="dim">Utilise ⌘K pour naviguer.</p></div>} />
        </Routes>
        </ErrorBoundary>
      </main>
      <SiteFooter />
      <CommandBar />
      <SelectionAsk />
      {palette && <Palette onClose={() => setPalette(false)} />}
    </>
  );
}
