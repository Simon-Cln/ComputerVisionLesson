/* Dessins techniques au trait (jaune #ffec88 sur gris foncé), à la manière des illustrations Podium.
   Tout est en SVG pur : net à toutes les tailles, animé en CSS (.la-*), figé si prefers-reduced-motion. */

const FRAME = (
  <>
    {/* cadre : moitié haute pleine, moitié basse en pointillés, deux bornes rondes */}
    <path d="M6 54V2h178v52" className="la-stroke" />
    <path d="M5 62v48h181V62" className="la-stroke la-dashed" />
    <circle cx="5" cy="57" r="3" className="la-stroke" />
    <circle cx="185" cy="57" r="3" className="la-stroke" />
  </>
);

/** Demande : une question entre, une réponse structurée sort (quatre lignes = Réponse / Pourquoi / Exemple / Piège). */
export function AskArt() {
  return (
    <svg viewBox="0 0 190 112" className="lineart" aria-hidden="true">
      {FRAME}
      <path d="M8 57h40" className="la-stroke la-flow" />
      <path d="M48 44h34a6 6 0 0 1 6 6v14a6 6 0 0 1-6 6H62l-8 7v-7h-6a6 6 0 0 1-6-6V50a6 6 0 0 1 6-6z" className="la-stroke" />
      <path d="M54 54h22M54 60h14" className="la-stroke" />
      <path d="M88 57h18" className="la-stroke la-flow" />
      <g className="la-cascade">
        <path d="M110 40h40" className="la-stroke" />
        <path d="M110 51h52" className="la-stroke" />
        <path d="M110 62h34" className="la-stroke" />
        <path d="M110 73h46" className="la-stroke" />
      </g>
      <path d="M166 57h16" className="la-stroke la-flow" />
    </svg>
  );
}

/** Redis : ta phrase est comparée à la réponse ; l'onde se cale progressivement sur la référence. */
export function RestateArt() {
  return (
    <svg viewBox="0 0 190 112" className="lineart" aria-hidden="true">
      {FRAME}
      <path d="M8 57h56" className="la-stroke" />
      <path d="M126 57h56" className="la-stroke" />
      <path d="M64 57c4-14 8-14 12 0s8 14 12 0 8-14 12 0 8 14 12 0 8-14 14 0" className="la-stroke la-faint" />
      <path d="M64 57c4-9 8-16 12-2s8 10 12-3 8-12 12 1 8 14 12-1 8-9 14 2" className="la-stroke la-wave" />
    </svg>
  );
}

/** Rejoue : trois rappels espacés (J+1, J+3, J+7) sur une ligne de temps. */
export function ReplayArt() {
  return (
    <svg viewBox="0 0 190 112" className="lineart" aria-hidden="true">
      {FRAME}
      <path d="M8 57h174" className="la-stroke" />
      {[
        [40, "J+1"],
        [82, "J+3"],
        [150, "J+7"],
      ].map(([x, t], i) => (
        <g key={t} className="la-tick" style={{ animationDelay: `${i * 0.45}s` }}>
          <circle cx={x as number} cy="57" r="6" className="la-stroke la-fill" />
          <text x={x as number} y="40" className="la-text" textAnchor="middle">
            {t}
          </text>
        </g>
      ))}
      <path d="M40 72q21 16 42 0M82 72q34 22 68 0" className="la-stroke la-dashed" />
    </svg>
  );
}

/** Héros : un graphe de calcul ; la passe avant circule en continu, la passe arrière revient en pointillés. */
export function HeroGraph() {
  const nodes: [number, number, string][] = [
    [40, 70, "x"],
    [40, 170, "w"],
    [150, 120, "×"],
    [150, 230, "b"],
    [260, 175, "+"],
    [370, 175, "tanh"],
    [480, 175, "L"],
  ];
  const fwd = "M46 72L144 117M46 168L144 123M156 122L254 172M156 228L254 178M266 175H362M380 175H472";
  return (
    <svg viewBox="0 0 520 300" className="lineart lineart-hero" aria-hidden="true">
      <path d="M10 140V12h500v128" className="la-stroke" />
      <path d="M10 160v128h500V160" className="la-stroke la-dashed" />
      <path d={fwd} className="la-stroke" />
      <path d={fwd} className="la-stroke la-pulse" />
      <path d="M472 196H380M362 196H270M252 196L160 141M252 199L160 248" className="la-stroke la-back" />
      {nodes.map(([x, y, t]) => (
        <g key={t}>
          <circle cx={x} cy={y} r={t === "tanh" ? 10 : 7} className="la-stroke la-node" />
          <text x={x} y={y - 18} className="la-text" textAnchor="middle">
            {t}
          </text>
        </g>
      ))}
      <text x="24" y="34" className="la-text la-label">
        passe avant →
      </text>
      <text x="496" y="270" className="la-text la-label" textAnchor="end">
        ← gradients
      </text>
    </svg>
  );
}

/** Glyphes pleins et géométriques, façon pictos Podium (un par outil). */
export function Glyph({ name }: { name: "notebook" | "schema" | "video" | "map" }) {
  const d: Record<string, string> = {
    notebook: "M5 4h16a6 6 0 0 1 6 6v18h-5V10a1 1 0 0 0-1-1H10v19H5z",
    schema: "M4 4h9v9H4zM19 19h9v9h-9zM13 7h7a4 4 0 0 1 4 4v8h-4v-8h-7z",
    video: "M5 5h22v5H10v12h17v5H5zM15 12l9 4-9 4z",
    map: "M4 16a12 12 0 1 1 24 0h-5a7 7 0 1 0-14 0zM14 16h4v12h-4z",
  };
  return (
    <svg width="32" height="32" viewBox="0 0 32 32" aria-hidden="true">
      <path d={d[name]} fill="currentColor" />
    </svg>
  );
}

/** La flèche coudée des boutons secondaires Podium. */
export function ElbowArrow({ size = 22 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M15 10L20 15L15 20" stroke="currentColor" strokeWidth="1.25" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M4 4V11V14C4 14.5523 4.44772 15 5 15H8H20" stroke="currentColor" strokeWidth="1.25" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
