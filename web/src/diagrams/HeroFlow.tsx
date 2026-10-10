import { useEffect, useMemo } from "react";
import { Handle, Position, ReactFlow, useNodesState, type Edge, type Node, type NodeProps } from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { fmt, PulseEdge, useAutoFit, useStepper } from "./shared";

/* Le neurone du module 1 (micrograd) : o = tanh(x1·w1 + x2·w2 + b).
   Valeurs et gradients calculés ici, pas écrits à la main. */
type Op = { id: string; op?: "×" | "+" | "tanh"; in?: string[]; v?: number };
const GRAPH: Op[] = [
  { id: "x1", v: 2.0 },
  { id: "w1", v: -3.0 },
  { id: "x2", v: 0.0 },
  { id: "w2", v: 1.0 },
  { id: "b", v: 6.8813735870195432 },
  { id: "x1w1", op: "×", in: ["x1", "w1"] },
  { id: "x2w2", op: "×", in: ["x2", "w2"] },
  { id: "s", op: "+", in: ["x1w1", "x2w2"] },
  { id: "n", op: "+", in: ["s", "b"] },
  { id: "o", op: "tanh", in: ["n"] },
];

function evaluate() {
  const val: Record<string, number> = {};
  for (const g of GRAPH) {
    if (!g.op) val[g.id] = g.v!;
    else if (g.op === "×") val[g.id] = val[g.in![0]] * val[g.in![1]];
    else if (g.op === "+") val[g.id] = val[g.in![0]] + val[g.in![1]];
    else val[g.id] = Math.tanh(val[g.in![0]]);
  }
  const grad: Record<string, number> = Object.fromEntries(GRAPH.map((g) => [g.id, 0]));
  grad.o = 1;
  for (const g of [...GRAPH].reverse()) {
    if (!g.op) continue;
    const [a, b] = g.in!;
    if (g.op === "+") {
      grad[a] += grad[g.id];
      grad[b] += grad[g.id];
    } else if (g.op === "×") {
      grad[a] += val[b] * grad[g.id];
      grad[b] += val[a] * grad[g.id];
    } else grad[a] += (1 - val[g.id] ** 2) * grad[g.id];
  }
  return { val, grad };
}

const FWD: Record<string, number> = { x1: 0, w1: 0, x2: 0, w2: 0, b: 0, x1w1: 1, x2w2: 1, s: 2, n: 3, o: 4 };
const BWD: Record<string, number> = { o: 5, n: 6, s: 7, b: 7, x1w1: 8, x2w2: 8, x1: 9, w1: 9, x2: 9, w2: 9 };
const POS: Record<string, [number, number]> = {
  x1: [0, 0], w1: [0, 78], x2: [0, 196], w2: [0, 274],
  x1w1: [190, 34], x2w2: [190, 232], s: [370, 132], b: [370, 300], n: [550, 210], o: [730, 210],
};
const STEPS = 10;

type NodeData = { label: string; sym?: string; v: number; g: number; showV: boolean; showG: boolean; active: "fwd" | "bwd" | null };

function ValueNode({ data }: NodeProps<Node<NodeData>>) {
  return (
    <div className={`rf-node ${data.sym ? "is-op" : "is-leaf"} ${data.active ? `is-${data.active}` : ""}`}>
      <Handle type="target" position={Position.Left} />
      <div className="rf-node-head">
        {data.sym && <span className="rf-sym">{data.sym}</span>}
        <span className="rf-label">{data.label}</span>
      </div>
      <div className="rf-node-vals">
        <span className={`rf-v ${data.showV ? "on" : ""}`}>{fmt(data.v)}</span>
        <span className={`rf-g ${data.showG ? "on" : ""}`}>∂ {fmt(data.g)}</span>
      </div>
      <Handle type="source" position={Position.Right} />
    </div>
  );
}
const nodeTypes = { value: ValueNode };
const edgeTypes = { pulse: PulseEdge };

export default function HeroFlow() {
  const fit = useAutoFit(0.08);
  const { ref, step } = useStepper(STEPS, 900, 4);
  const { val, grad } = useMemo(evaluate, []);
  const phase = step <= 4 ? "Passe avant : chaque nœud calcule sa valeur" : "Rétropropagation : les gradients remontent";

  const dataFor = (id: string): NodeData => {
    const g = GRAPH.find((x) => x.id === id)!;
    return {
      label: g.id === "o" ? "o = tanh(n)" : g.id,
      sym: g.op,
      v: val[g.id],
      g: grad[g.id],
      showV: step >= FWD[g.id],
      showG: step >= BWD[g.id],
      active: step === FWD[g.id] && step > 0 ? "fwd" : step === BWD[g.id] ? "bwd" : null,
    };
  };
  // état géré par React Flow : on ne met à jour que les données, les dimensions mesurées sont conservées
  const [nodes, setNodes, onNodesChange] = useNodesState<Node<NodeData>>(
    GRAPH.map((g) => ({ id: g.id, type: "value", position: { x: POS[g.id][0], y: POS[g.id][1] }, data: dataFor(g.id), draggable: false, selectable: false })),
  );
  useEffect(() => {
    setNodes((nds) => nds.map((n) => ({ ...n, data: dataFor(n.id) })));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step]);

  const edges: Edge[] = GRAPH.flatMap((g) =>
    (g.in ?? []).map((src) => {
      const mode = step === FWD[g.id] ? "fwd" : step === BWD[src] ? "bwd" : step > FWD[g.id] ? "done" : "idle";
      return { id: `${src}-${g.id}`, source: src, target: g.id, type: "pulse", data: { mode } };
    }),
  );

  return (
    <div className="flow-card" ref={ref}>
      <div className="flow-legend">
        <span className="label-style-1">{phase}</span>
        <span className="flow-keys">
          <i className="k-v" /> valeur <i className="k-g" /> gradient ∂o/∂·
        </span>
      </div>
      <div className="flow-canvas hero-canvas" ref={fit.box}>
        <ReactFlow
          nodes={nodes}
          onNodesChange={onNodesChange}
          edges={edges}
          nodeTypes={nodeTypes}
          edgeTypes={edgeTypes}
          fitView
          onInit={fit.onInit}
          fitViewOptions={{ padding: 0.08 }}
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
      <p className="flow-caption">Le neurone du module 1, calculé en direct : o = tanh(x1·w1 + x2·w2 + b) = {fmt(val.o)}.</p>
    </div>
  );
}
