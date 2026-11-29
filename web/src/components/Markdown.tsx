import { lazy, memo, Suspense, type ReactNode } from "react";
import ReactMarkdown, { type Components } from "react-markdown";
import rehypeKatex from "rehype-katex";
import remarkDirective from "remark-directive";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import { visit } from "unist-util-visit";
import { Link } from "react-router-dom";
import VideoClip from "./VideoClip";
import CheckLink from "./CheckLink";

const CompGraph = lazy(() => import("../viz/CompGraph"));
const FdError = lazy(() => import("../viz/FdError"));
const LessonDiagram = lazy(() => import("./LessonDiagram"));

/* Directives -> éléments HTML annotés (data-directive), rendus par `components.div`. */
function remarkSaccade() {
  return (tree: unknown) => {
    visit(tree as never, (node: { type: string; name?: string; attributes?: Record<string, string>; data?: Record<string, unknown> }) => {
      if (node.type === "containerDirective" || node.type === "leafDirective" || node.type === "textDirective") {
        const data = node.data || (node.data = {});
        data.hName = "div";
        data.hProperties = { "data-directive": node.name, ...Object.fromEntries(Object.entries(node.attributes || {}).map(([k, v]) => [`data-${k}`, v])) };
      }
    });
  };
}

export interface RenderOptions {
  showLevels: Record<string, boolean>;
  conceptTitles: Record<string, string>;
}

function attrs(props: Record<string, unknown>) {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(props)) if (k.startsWith("data-")) out[k.slice(5)] = String(v);
  return out;
}

export function linkify(md: string, titles: Record<string, string>): string {
  return md.replace(/\[\[([a-z0-9-]+)\]\]/g, (_, id: string) => `[${titles[id] ?? id}](/carte?focus=${id})`);
}

function MarkdownImpl({ source, options }: { source: string; options?: RenderOptions }) {
  const showLevels = options?.showLevels ?? { rigueur: true, implementation: true };
  const components: Components = {
    a: ({ href, children }) =>
      href?.startsWith("/") ? (
        <Link to={href}>{children}</Link>
      ) : (
        <a href={href} target="_blank" rel="noreferrer noopener">
          {children}
        </a>
      ),
    div: (props) => {
      const { children, node: _node, ...rest } = props as { children?: ReactNode; node?: unknown } & Record<string, unknown>;
      const a = attrs(rest);
      switch (a.directive) {
        case "level":
          if (!showLevels[a.name ?? ""]) return null;
          return (
            <section className="block block-level" aria-label={`Niveau ${a.name}`}>
              <span className="level-tag">niveau · {a.name === "implementation" ? "implémentation" : a.name}</span>
              {children}
            </section>
          );
        case "pitfalls":
          return (
            <aside className="block block-pitfalls" aria-label="Erreurs fréquentes">
              <span className="block-title">Erreurs fréquentes</span>
              {children}
            </aside>
          );
        case "practice":
          return (
            <aside className="block block-practice" aria-label="Pratique actuelle">
              <span className="block-title">Pratique actuelle · affirmations datées et sourcées</span>
              {children}
            </aside>
          );
        case "viz":
          return (
            <Suspense fallback={<div className="viz muted">Chargement de la visualisation…</div>}>
              {a.name === "compgraph" ? <CompGraph preset={a.preset} /> : a.name === "fd-error" ? <FdError /> : <div className="viz">viz inconnue : {a.name}</div>}
            </Suspense>
          );
        case "context":
          return (
            <aside className="block block-context" aria-label="Pourquoi cette leçon">
              <span className="block-title">Pourquoi cette leçon</span>
              {children}
            </aside>
          );
        case "terms":
          return (
            <aside className="block block-terms" aria-label="Les mots de la leçon">
              <span className="block-title">Les mots de la leçon</span>
              {children}
            </aside>
          );
        case "diagram":
          return (
            <Suspense fallback={<div className="viz muted">Chargement du schéma…</div>}>
              <LessonDiagram id={a.id ?? ""} />
            </Suspense>
          );
        case "video":
          return <VideoClip id={a.id ?? ""} />;
        case "check":
          return <CheckLink id={a.id ?? ""} />;
        default:
          return <div {...(rest as object)}>{children}</div>;
      }
    },
  };
  const src = options ? linkify(source, options.conceptTitles) : source;
  return (
    <ReactMarkdown remarkPlugins={[remarkGfm, remarkMath, remarkDirective, remarkSaccade]} rehypePlugins={[rehypeKatex]} components={components}>
      {src}
    </ReactMarkdown>
  );
}

/** Mémoïsé : un changement d'état ailleurs (humeur de Chouette, bulle…) ne doit pas recréer les composants
 *  du Markdown, sinon les visualisations interactives embarquées sont démontées et perdent leur état. */
const Markdown = memo(
  MarkdownImpl,
  (a, b) => a.source === b.source && JSON.stringify(a.options ?? null) === JSON.stringify(b.options ?? null),
);
export default Markdown;

/** Sépare une section en : avant la prédiction / question / après (masqué tant que la prédiction n'est pas écrite). */
export function splitPredict(body: string): { before: string; question: string | null; after: string } {
  const m = body.match(/^:::predict[^\n]*\n([\s\S]*?)\n:::\s*$/m);
  if (!m || m.index === undefined) return { before: body, question: null, after: "" };
  return { before: body.slice(0, m.index), question: m[1].trim(), after: body.slice(m.index + m[0].length) };
}
