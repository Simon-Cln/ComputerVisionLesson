// Icônes au trait (24×24, stroke 1.8), cohérentes avec la direction « Steel ».
import type { ReactNode } from "react";

const P: Record<string, ReactNode> = {
  cours: <path d="M4 5.5h6.5A2.5 2.5 0 0 1 13 8v11a2 2 0 0 0-2-2H4zM20 5.5h-4.5A2.5 2.5 0 0 0 13 8v11a2 2 0 0 1 2-2h5z" />,
  schema: (
    <>
      <rect x="3" y="4" width="7" height="5" rx="1.2" />
      <rect x="14" y="15" width="7" height="5" rx="1.2" />
      <path d="M6.5 9v3.5a2 2 0 0 0 2 2H14M17.5 15v-3" />
      <circle cx="17.5" cy="9" r="2.5" />
    </>
  ),
  notebook: (
    <>
      <rect x="3" y="4" width="18" height="16" rx="1.5" />
      <path d="M3 8.5h18M7 13l2.2 2L7 17M12 17h4" />
    </>
  ),
  video: (
    <>
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <path d="M10 9.2v5.6l4.8-2.8z" fill="currentColor" stroke="none" />
    </>
  ),
  transfert: <path d="M4 17c3-6 7-9 15-10M19 7l-1 4.5M19 7l-4.5-.8M4 17h3" />,
  predict: <path d="M4 20l1.5-4.5L16 5l3 3L8.5 18.5zM13.5 7.5l3 3" />,
  check: <path d="M4.5 12.5 9.5 17.5 19.5 6.5" />,
  proof: (
    <>
      <path d="M12 3l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.4 6.8 19.1l1-5.8L3.5 9.2l5.9-.9z" />
    </>
  ),
  chat: <path d="M4 5h16v11H9l-5 4z" />,
  clock: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.5V12l3 2" />
    </>
  ),
  target: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <circle cx="12" cy="12" r="4.5" />
      <circle cx="12" cy="12" r="1" fill="currentColor" />
    </>
  ),
  brain: <path d="M9 4.5a3 3 0 0 0-3 3 3 3 0 0 0-2 5 3 3 0 0 0 2 4.5 3 3 0 0 0 3 2.5h1V4.5zM15 4.5a3 3 0 0 1 3 3 3 3 0 0 1 2 5 3 3 0 0 1-2 4.5 3 3 0 0 1-3 2.5h-1V4.5z" />,
  eye: (
    <>
      <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" />
      <circle cx="12" cy="12" r="3" />
    </>
  ),
  layers: <path d="M12 4 3 9l9 5 9-5zM3 14l9 5 9-5" />,
  sparkle: <path d="M12 3c.8 4.5 2 5.7 6.5 6.5-4.5.8-5.7 2-6.5 6.5-.8-4.5-2-5.7-6.5-6.5C10 8.7 11.2 7.5 12 3zM18.5 15c.3 1.8.8 2.3 2.5 2.5-1.7.3-2.2.8-2.5 2.5-.3-1.7-.8-2.2-2.5-2.5 1.7-.2 2.2-.7 2.5-2.5z" />,
  link: <path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" />,
  joystick: (
    <>
      <circle cx="12" cy="6.5" r="2.5" />
      <path d="M12 9v6M5 15h14v4H5z" />
    </>
  ),
  globe: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M3.5 12h17M12 3.5c2.5 2.6 3.5 5.4 3.5 8.5s-1 5.9-3.5 8.5c-2.5-2.6-3.5-5.4-3.5-8.5s1-5.9 3.5-8.5z" />
    </>
  ),
  robot: (
    <>
      <rect x="5" y="8" width="14" height="10" rx="2.5" />
      <path d="M12 4.5V8M9 12.5h.01M15 12.5h.01M9.5 15.5h5M3 12v3M21 12v3" />
      <circle cx="12" cy="4" r="1" />
    </>
  ),
  arrow: <path d="M4 12h15M14 7l5 5-5 5" />,
  book: <path d="M5 4.5h11a3 3 0 0 1 3 3v12H8a3 3 0 0 1-3-3zM5 16.5a3 3 0 0 1 3-3h11" />,
};

export default function Icon({ name, size = 20, className, style }: { name: string; size?: number; className?: string; style?: React.CSSProperties }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className} style={style}>
      {P[name] ?? P.sparkle}
    </svg>
  );
}

export const TRACK_ICON: Record<string, string> = {
  fondations: "brain",
  vision: "eye",
  representations: "layers",
  generatif: "sparkle",
  multimodal: "link",
  rl: "joystick",
  "world-models": "globe",
  "physical-ai": "robot",
};

export const KIND_LABEL: Record<string, string> = {
  cours: "Cours",
  schema: "Schéma",
  notebook: "TD · notebook",
  transfert: "Transfert",
  video: "Vidéo",
};
