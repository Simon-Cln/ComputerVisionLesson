import type { CheckPayload, Output } from "../api";
import Markdown from "./Markdown";

const CHECK_MIME = "application/vnd.saccade.check+json";

// Supprime les codes ANSI des tracebacks IPython.
const stripAnsi = (s: string) => s.replace(/\u001b\[[0-9;]*m/g, "");

export function CheckResultView({ c }: { c: CheckPayload }) {
  return (
    <div className={`check-out ${c.passed ? "pass" : "fail"}`} role="status">
      <strong>
        {c.passed ? "✓" : "✗"} {c.check_id}
      </strong>{" "}
      — {c.summary}
      {c.details.length > 0 && (
        <ul>
          {c.details.slice(0, 10).map((d, i) => (
            <li key={i}>{d}</li>
          ))}
        </ul>
      )}
      {c.error_tags.length > 0 && (
        <div style={{ marginTop: 4 }}>
          {c.error_tags.map((t) => (
            <span key={t} className="badge todo" style={{ marginRight: 4 }}>
              {t}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

export default function Outputs({ outputs }: { outputs: Output[] }) {
  if (!outputs.length) return null;
  return (
    <div className="nb-out" aria-label="Sorties de la cellule">
      {outputs.map((o, i) => {
        if (o.type === "stream") return <pre key={i} className={o.name === "stderr" ? "err" : ""}>{o.text}</pre>;
        if (o.type === "error")
          return (
            <pre key={i} className="err">
              {o.traceback?.length ? stripAnsi(o.traceback.join("\n")) : `${o.ename}: ${o.evalue}`}
            </pre>
          );
        const d = o.data ?? {};
        if (d[CHECK_MIME]) return <CheckResultView key={i} c={d[CHECK_MIME] as CheckPayload} />;
        if (typeof d["image/png"] === "string") return <img key={i} alt="figure produite par la cellule" src={`data:image/png;base64,${d["image/png"]}`} />;
        if (typeof d["image/svg+xml"] === "string")
          return <div key={i} style={{ overflowX: "auto", background: "#fff", borderRadius: 4 }} dangerouslySetInnerHTML={{ __html: d["image/svg+xml"] as string }} />;
        if (typeof d["text/markdown"] === "string") return <div key={i} className="prose" style={{ fontSize: 14 }}><Markdown source={d["text/markdown"] as string} /></div>;
        if (typeof d["text/plain"] === "string") return <pre key={i}>{d["text/plain"] as string}</pre>;
        return null;
      })}
    </div>
  );
}
