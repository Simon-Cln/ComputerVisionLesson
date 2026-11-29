import { Link, useLocation } from "react-router-dom";
import Avatar from "../chouette/Avatar";
import { ElbowArrow } from "../components/LineArt";

/** Graphe de calcul interrompu : la passe avant arrive, le nœud suivant n'existe pas. */
function LostGraph() {
  return (
    <svg className="lost-graph" viewBox="0 0 520 300" role="img" aria-label="Graphe de calcul interrompu : le dernier nœud est absent">
      <path d="M16 16h26M16 16v26M504 16h-26M504 16v26M16 284h26M16 284v-26M504 284h-26M504 284v-26" className="lost-bracket" />

      <path d="M104 84 C 156 84, 176 132, 204 132" className="lost-edge" />
      <path d="M104 196 C 156 196, 176 132, 204 132" className="lost-edge" />
      <path d="M262 132 H 368" className="lost-edge lost-track" />
      <path d="M262 132 H 368" className="lost-edge lost-flow" />
      <path d="M368 132 H 396" className="lost-edge lost-gap" />
      <path d="M404 156 C 368 208, 328 186, 294 156" className="lost-back" />
      <path d="M294 156 l-2 8 l9 -2" className="lost-back" />

      <g className="lost-node">
        <circle cx="78" cy="84" r="26" />
        <text x="78" y="89">w</text>
      </g>
      <g className="lost-node">
        <circle cx="78" cy="196" r="26" />
        <text x="78" y="201">x</text>
      </g>
      <g className="lost-node lost-node-op">
        <circle cx="232" cy="132" r="28" />
        <text x="232" y="138">×</text>
      </g>
      <g className="lost-node lost-missing">
        <circle cx="434" cy="132" r="36" />
        <text x="434" y="138">?</text>
      </g>

      <text x="314" y="116" className="lost-tag lost-tag-fwd">avant</text>
      <text x="352" y="228" className="lost-tag lost-tag-back">gradient</text>
      <text x="462" y="196" className="lost-tag lost-tag-miss">page</text>
    </svg>
  );
}

export default function NotFound({ onSearch }: { onSearch: () => void }) {
  const { pathname } = useLocation();
  let where = pathname;
  try {
    where = decodeURIComponent(pathname);
  } catch {
    where = pathname;
  }

  return (
    <section className="lost">
      <div className="hx-wrap lost-grid">
        <div className="lost-copy">
          <p className="lost-kicker">
            <i />
            Erreur 404
          </p>
          <h1 className="lost-title">
            <span className="lost-code">404</span>
            Hors champ.
          </h1>
          <p className="subtitle-2">Cette adresse n’existe pas dans l’atelier. Rien à lire, rien à exécuter.</p>
          <p className="lost-where">
            <span>adresse</span>
            <code>{where}</code>
          </p>
          <div className="lost-actions">
            <Link to="/" className="lost-primary" viewTransition>
              Retour à l’accueil
              <ElbowArrow />
            </Link>
            <Link to="/parcours" className="btn-secondary" viewTransition>
              <span>Ouvrir le parcours</span>
              <ElbowArrow />
            </Link>
            <button type="button" className="btn-secondary" onClick={onSearch}>
              <span>Rechercher</span>
              <ElbowArrow />
            </button>
          </div>
          <p className="lost-hint">⌘K cherche une leçon, une section ou un exercice.</p>
        </div>

        <div className="lost-stage">
          <Avatar mood="question" size={148} className="lost-owl" />
          <div className="lost-plate">
            <p className="lost-plate-label">
              <span>graphe</span>
              <span>nœud absent</span>
            </p>
            <LostGraph />
            <p className="lost-caption">La passe avant s’arrête. Le nœud suivant n’est pas dans le graphe.</p>
          </div>
        </div>
      </div>
    </section>
  );
}
