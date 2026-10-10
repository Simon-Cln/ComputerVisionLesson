import { useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Background, Controls, ReactFlow, type Edge, type Node } from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import dagre from "@dagrejs/dagre";
import { api, type GraphNode } from "../api";
import { useLoad } from "../lib/data";

const STATE_LABEL: Record<string, string> = {
  unseen: "non vu",
  seen: "vu",
  helped: "aidé",
  solo: "refait seul",
  transferred: "transféré",
  review: "à revoir",
};
const EDGE_LABEL: Record<string, string> = {
  prerequisite: "prérequis de",
  used_by: "utilisé par",
  generalizes_to: "se généralise en",
  contrasts_with: "s'oppose à",
  shown_in: "montré dans",
  implemented_in: "implémenté dans",
};

function layout(nodes: GraphNode[], edges: { source: string; target: string }[]) {
  const g = new dagre.graphlib.Graph();
  g.setGraph({ rankdir: "LR", nodesep: 26, ranksep: 70 });
  g.setDefaultEdgeLabel(() => ({}));
  nodes.forEach((n) => g.setNode(n.id, { width: 190, height: 58 }));
  edges.forEach((e) => g.setEdge(e.source, e.target));
  dagre.layout(g);
  return Object.fromEntries(nodes.map((n) => [n.id, g.node(n.id)]));
}

export default function MapPage() {
  const { data } = useLoad("concepts-live", api.concepts);
  const [params, setParams] = useSearchParams();
  const [view, setView] = useState<"graph" | "list">("graph");
  const focus = params.get("focus");
  const sel = data?.nodes.find((n) => n.id === focus) ?? null;

  const { nodes, edges } = useMemo((): { nodes: Node[]; edges: Edge[] } => {
    if (!data) return { nodes: [] as Node[], edges: [] as Edge[] };
    const pos = layout(data.nodes, data.edges);
    const prereqOfFocus = new Set<string>();
    if (focus) {
      const stack = [focus];
      while (stack.length) {
        const cur = stack.pop()!;
        for (const e of data.edges) if (e.target === cur && e.type === "prerequisite" && !prereqOfFocus.has(e.source)) {
          prereqOfFocus.add(e.source);
          stack.push(e.source);
        }
      }
    }
    return {
      nodes: data.nodes.map((n) => ({
        id: n.id,
        position: { x: pos[n.id].x - 95, y: pos[n.id].y - 29 },
        data: {
          label: (
            <div style={{ textAlign: "left" }}>
              <div style={{ fontSize: 11, color: "var(--ink-2)" }}>
                {n.kind === "paper" ? "article" : n.kind} {n.status === "planned" ? "· à venir" : ""}
              </div>
              <div style={{ fontSize: 12.5, fontWeight: 600, lineHeight: 1.2 }}>{n.title}</div>
              {n.kind !== "paper" && (
                <span className={`state-pill state-${n.mastery}`} style={{ fontSize: 10, padding: "0 6px" }}>
                  {STATE_LABEL[n.mastery ?? "unseen"]}
                </span>
              )}
            </div>
          ),
        },
        style: {
          width: 190,
          borderRadius: 8,
          border: `1.5px ${n.status === "planned" ? "dashed" : "solid"} ${n.id === focus ? "var(--signal)" : prereqOfFocus.has(n.id) ? "var(--ochre)" : "var(--rule)"}`,
          background: n.kind === "paper" ? "var(--surface-2)" : "var(--surface)",
          color: "var(--ink)",
          opacity: n.status === "planned" ? 0.7 : 1,
          padding: 6,
        },
      })),
      edges: data.edges.map((e, i) => ({
        id: `e${i}`,
        source: e.source,
        target: e.target,
        label: EDGE_LABEL[e.type] ?? e.type,
        labelStyle: { fontSize: 10, fill: "var(--ink-2)" },
        labelBgStyle: { fill: "var(--paper)" },
        style: { stroke: e.type === "prerequisite" ? "var(--ink-2)" : "var(--rule)", strokeDasharray: e.type === "prerequisite" ? undefined : "4 3" },
      })),
    };
  }, [data, focus]);

  if (!data) return <div className="page muted">Chargement…</div>;
  return (
    <div className="page">
      <div className="row" style={{ justifyContent: "space-between" }}>
        <div>
          <span className="eyebrow">Carte des connaissances</span>
          <h1>Concepts, dépendances, articles</h1>
        </div>
        <div className="row" role="group" aria-label="Vue">
          <button className={`btn small ${view === "graph" ? "primary" : ""}`} onClick={() => setView("graph")} aria-pressed={view === "graph"}>
            Graphe
          </button>
          <button className={`btn small ${view === "list" ? "primary" : ""}`} onClick={() => setView("list")} aria-pressed={view === "list"}>
            Liste (accessible)
          </button>
        </div>
      </div>
      <p className="muted" style={{ fontSize: 13 }}>
        Contour plein = disponible · tirets = à venir · l'état de maîtrise est porté par le texte <em>et</em> le motif. Sélectionne un concept : ses prérequis
        sont surlignés en ocre.
      </p>
      {view === "graph" ? (
        <div style={{ height: 520, border: "1px solid var(--rule)", borderRadius: 8, background: "var(--paper)" }}>
          <ReactFlow colorMode="system" nodes={nodes} edges={edges} fitView onNodeClick={(_, n) => setParams({ focus: n.id })} nodesDraggable={false} proOptions={{ hideAttribution: false }}>
            <Background color="var(--rule)" gap={24} />
            <Controls showInteractive={false} />
          </ReactFlow>
        </div>
      ) : (
        <table className="data">
          <thead>
            <tr>
              <th>Concept</th>
              <th>Type</th>
              <th>Semaine</th>
              <th>Maîtrise</th>
              <th>Liens</th>
            </tr>
          </thead>
          <tbody>
            {data.nodes.map((n) => (
              <tr key={n.id}>
                <td>
                  <button className="btn small" onClick={() => setParams({ focus: n.id })}>
                    {n.title}
                  </button>
                </td>
                <td>{n.kind}{n.status === "planned" ? " (à venir)" : ""}</td>
                <td>{n.week ?? "—"}</td>
                <td>{n.kind === "paper" ? "—" : STATE_LABEL[n.mastery ?? "unseen"]}</td>
                <td style={{ fontSize: 13 }}>
                  {data.edges.filter((e) => e.source === n.id).map((e) => `${EDGE_LABEL[e.type] ?? e.type} ${data.nodes.find((x) => x.id === e.target)?.title ?? e.target}`).join(" · ")}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {sel && (
        <section className="card" style={{ marginTop: 16 }} aria-live="polite">
          <span className="eyebrow">{sel.kind}</span>
          <h2 style={{ margin: "2px 0 6px", fontSize: 18 }}>{sel.title}</h2>
          <p style={{ margin: 0 }}>{sel.summary}</p>
          {sel.kind !== "paper" && (
            <p className="muted" style={{ fontSize: 13 }}>
              Maîtrise : <span className={`state-pill state-${sel.mastery}`}>{STATE_LABEL[sel.mastery ?? "unseen"]}</span>
              {sel.next_review ? ` · prochaine révision ${sel.next_review}` : ""}
            </p>
          )}
          <div className="row">
            {sel.module && <Link className="btn small" to={`/parcours/${sel.module}`}>Cours →</Link>}
            {sel.kind === "paper" && <Link className="btn small" to={`/bibliotheque?tab=articles#${sel.id.replace("paper:", "")}`}>Fiche →</Link>}
            <Link className="btn small" to="/progression">Preuves →</Link>
          </div>
        </section>
      )}
    </div>
  );
}
