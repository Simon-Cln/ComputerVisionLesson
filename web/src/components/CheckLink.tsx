import { Link } from "react-router-dom";
import { api } from "../api";
import { useLoad } from "../lib/data";

/** Renvoi du cours vers l'exercice exécutable correspondant, avec son état RÉEL (dernier check en base). */
export default function CheckLink({ id }: { id: string }) {
  const { data: mod } = useLoad("module:m01-backprop", () => api.module("m01-backprop"), { cached: true });
  const { data: mastery } = useLoad(`mastery:${id}`, api.mastery);
  const spec = mod?.checks?.[id];
  if (!spec) return null;
  const attempts = mastery?.attempts.filter((a) => a.exercise_id === spec.exercise) ?? [];
  const passed = attempts.some((a) => a.result === "pass");
  return (
    <div className="block window" style={{ display: "flex", flexDirection: "column" }}>
      <div className="window-bar">
        <span className="dot" />
        <span className="dot" />
        <span className="dot" />
        <span className="label">notebook · à toi de coder</span>
      </div>
      <div className="row" style={{ justifyContent: "space-between", padding: "16px 18px" }}>
      <div>
        <div>
          <span style={{ fontSize: 17 }}>{spec.label ?? id}</span>
        </div>
        <div className="dim" style={{ fontSize: 13 }}>
          {passed ? "check vert enregistré" : attempts.length ? `${attempts.length} tentative(s), pas encore vert` : "pas encore tenté"}
        </div>
      </div>
      <Link className={`btn ${passed ? "" : "primary"}`} to={`/notebooks/${spec.notebook}#${spec.cells[0]}`}>
        {passed ? "✓ Revoir" : "Ouvrir la cellule"} →
      </Link>
      </div>
    </div>
  );
}
