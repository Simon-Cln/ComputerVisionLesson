import { useEffect } from "react";
import { Handle, Position, ReactFlow, useNodesState, type Edge, type Node, type NodeProps } from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { PulseEdge, useAutoFit, useStepper } from "./shared";

/* Ce que fait vraiment Chouette quand tu poses une question (cf. server/saccade/{retrieval,tutor}.py). */
type D = { title: string; sub?: string; kind: "in" | "src" | "core" | "out"; on: boolean };

function StepNode({ data }: NodeProps<Node<D>>) {
  return (
    <div className={`rf-step rf-step-${data.kind} ${data.on ? "on" : ""}`}>
      <Handle type="target" position={Position.Left} />
      <strong>{data.title}</strong>
      {data.sub && <span>{data.sub}</span>}
      <Handle type="source" position={Position.Right} />
    </div>
  );
}

const N: { id: string; x: number; y: number; d: Omit<D, "on">; at: number }[] = [
  { id: "q", x: 0, y: 118, at: 0, d: { kind: "in", title: "Ta question", sub: "« pourquoi tanh ? »" } },
  { id: "ctx", x: 190, y: 40, at: 1, d: { kind: "src", title: "La page que tu lis", sub: "section, cellule, vidéo" } },
  { id: "sol", x: 190, y: 196, at: 1, d: { kind: "src", title: "Corrigés vérifiés", sub: "recherche BM25" } },
  { id: "llm", x: 390, y: 118, at: 2, d: { kind: "core", title: "Chouette", sub: "qwen2.5 · en local" } },
  { id: "r", x: 590, y: 10, at: 3, d: { kind: "out", title: "Réponse" } },
  { id: "w", x: 590, y: 82, at: 3, d: { kind: "out", title: "Pourquoi" } },
  { id: "e", x: 590, y: 154, at: 3, d: { kind: "out", title: "Exemple" } },
  { id: "p", x: 590, y: 226, at: 3, d: { kind: "out", title: "Piège" } },
];
const E: [string, string][] = [["q", "ctx"], ["q", "sol"], ["ctx", "llm"], ["sol", "llm"], ["llm", "r"], ["llm", "w"], ["llm", "e"], ["llm", "p"]];
const at = Object.fromEntries(N.map((n) => [n.id, n.at]));
const types = { step: StepNode };
const edgeTypes = { pulse: PulseEdge };

export default function AskFlow() {
  const fit = useAutoFit(0.06);
  const { ref, step } = useStepper(4, 1000, 3);
  const [nodes, setNodes, onNodesChange] = useNodesState<Node<D>>(
    N.map((n) => ({ id: n.id, type: "step", position: { x: n.x, y: n.y }, data: { ...n.d, on: false }, draggable: false })),
  );
  useEffect(() => {
    setNodes((nds) => nds.map((n) => ({ ...n, data: { ...n.data, on: step >= at[n.id] } })));
  }, [step, setNodes]);
  const edges: Edge[] = E.map(([s, t]) => ({
    id: `${s}-${t}`,
    source: s,
    target: t,
    type: "pulse",
    data: { mode: step === at[t] ? "fwd" : step > at[t] ? "done" : "idle" },
  }));
  return (
    <div className="flow-card compact" ref={ref}>
      <div className="flow-canvas ask-canvas" ref={fit.box}>
        <ReactFlow
          nodes={nodes}
          onNodesChange={onNodesChange}
          edges={edges}
          nodeTypes={types}
          edgeTypes={edgeTypes}
          fitView
          onInit={fit.onInit}
          fitViewOptions={{ padding: 0.06 }}
          nodesDraggable={false}
          nodesConnectable={false}
          elementsSelectable={false}
          panOnDrag={false}
          zoomOnScroll={false}
          zoomOnPinch={false}
          zoomOnDoubleClick={false}
          preventScrolling={false}
          proOptions={{ hideAttribution: true }}
        />
      </div>
      <div className={`flow-badge ${step >= 3 ? "on" : ""}`}>
        <i /> corrigé trouvé : « vérifiée » · sinon : « générée »
      </div>
    </div>
  );
}
