import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { api, contentHref } from "../api";
import { useChouette } from "../lib/chouette";
import { useLoad } from "../lib/data";
import { StudioChrome, useStudio } from "../studio/Studio";

export const hms = (s: number) => {
  const h = Math.floor(s / 3600),
    m = Math.floor((s % 3600) / 60),
    r = Math.floor(s % 60);
  return (h ? `${h}:` : "") + `${String(m).padStart(h ? 2 : 1, "0")}:${String(r).padStart(2, "0")}`;
};

/* ---------- API IFrame YouTube (chargée une seule fois, au premier clic) ---------- */
interface YTPlayer {
  playVideo(): void;
  pauseVideo(): void;
  seekTo(s: number, allow: boolean): void;
  getCurrentTime(): number;
  getPlayerState(): number;
  destroy(): void;
}
declare global {
  interface Window {
    YT?: { Player: new (el: HTMLElement, opts: Record<string, unknown>) => YTPlayer };
    onYouTubeIframeAPIReady?: () => void;
  }
}
let ytReady: Promise<void> | null = null;
function loadYT(): Promise<void> {
  if (window.YT?.Player) return Promise.resolve();
  return (ytReady ??= new Promise((resolve) => {
    window.onYouTubeIframeAPIReady = () => resolve();
    const s = document.createElement("script");
    s.src = "https://www.youtube.com/iframe_api";
    document.head.appendChild(s);
  }));
}

function store(key: string, v?: string): string {
  try {
    if (v === undefined) return localStorage.getItem(key) ?? "";
    localStorage.setItem(key, v);
  } catch {
    /* stockage indisponible */
  }
  return v ?? "";
}

/** Extrait vidéo : miniature d'abord (connexion lente respectée), puis lecture en mode Studio, bornée à l'extrait. */
export default function VideoClip({ id, compact = false }: { id: string; compact?: boolean }) {
  const { data: videos } = useLoad("videos", api.videos, { cached: true });
  const studio = useStudio();
  const { ask, setContext } = useChouette();
  const host = useRef<HTMLDivElement>(null);
  const player = useRef<YTPlayer | null>(null);
  const ready = useRef(false);
  const wantPlay = useRef(false);
  /** le lecteur, seulement quand il est prêt (avant onReady, ses méthodes n'existent pas) */
  const yt = () => (ready.current ? player.current : null);
  const [started, setStarted] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [now, setNow] = useState(0);
  const [ended, setEnded] = useState(false);
  const [notes, setNotes] = useState(() => store(`chouette.notes.${id}`));
  const v = videos?.find((x) => x.id === id);
  const start = v?.start_s ?? 0;
  const end = v ? (v.end_s ?? v.duration_s ?? start + 600) : 0;

  // création du lecteur au premier passage en Studio
  useEffect(() => {
    if (!studio.on || !v || player.current || !host.current) return;
    let alive = true;
    loadYT().then(() => {
      if (!alive || !host.current || !window.YT) return;
      // nœud créé hors de React : l'API YouTube le remplace par une iframe
      const node = document.createElement("div");
      host.current.appendChild(node);
      player.current = new window.YT.Player(node, {
        host: "https://www.youtube-nocookie.com",
        videoId: v.youtube_id,
        playerVars: { start, end, rel: 0, modestbranding: 1, playsinline: 1, controls: 0, disablekb: 1, iv_load_policy: 3 },
        events: {
          onReady: () => {
            ready.current = true;
            if (wantPlay.current) player.current?.playVideo();
          },
          onStateChange: (e: { data: number }) => {
            setPlaying(e.data === 1);
            if (e.data === 0) setEnded(true);
          },
        },
      });
    });
    return () => {
      alive = false;
    };
  }, [studio.on, v, start, end]);

  // position de lecture + arrêt net à la fin de l'extrait
  useEffect(() => {
    if (!playing) return;
    const t = window.setInterval(() => {
      const p = yt();
      if (!p) return;
      const s = p.getCurrentTime();
      setNow(s);
      if (s >= end - 0.3) {
        p.pauseVideo();
        setEnded(true);
      }
    }, 250);
    return () => window.clearInterval(t);
  }, [playing, end]);

  useEffect(() => {
    if (studio.on && v) setContext({ kind: "video", ref: v.id, label: `Vidéo · ${v.title}` });
  }, [studio.on, v, setContext]);
  useEffect(() => {
    if (!studio.on) yt()?.pauseVideo();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [studio.on]);
  useEffect(() => () => player.current?.destroy?.(), []);

  if (!videos) return null;
  if (!v) return <div className="notice err">Vidéo inconnue : {id}</div>;
  const dur = v.duration_s ?? end;
  const len = Math.max(1, end - start);
  const pct = Math.min(100, Math.max(0, ((now - start) / len) * 100));

  const play = () => {
    setStarted(true);
    setEnded(false);
    wantPlay.current = true;
    const p = yt();
    if (p) {
      if (now >= end - 0.5) p.seekTo(start, true);
      p.playVideo();
    }
  };
  const seek = (e: React.MouseEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const s = start + ((e.clientX - r.left) / r.width) * len;
    yt()?.seekTo(s, true);
    setNow(s);
    setEnded(false);
  };

  return (
    <figure className={`video-card block ${studio.on ? "is-studio" : ""}`} ref={studio.ref} style={{ margin: compact ? 0 : undefined }} aria-label={`Extrait vidéo : ${v.title}`}>
      <StudioChrome on={studio.on} kind="Vidéo · extrait" title={`${v.creator} — ${v.title}`} onClose={studio.close} />
      <div className="vs-main">
        <div className="video-stage">
          <div className="yt-host" ref={host} hidden={!studio.on} />
          {studio.on ? (
            <>
              {!started && (
                <div className="vs-overlay">
                  <span className="vs-k">Avant de regarder</span>
                  <p>{v.question_before}</p>
                  <button className="vs-play" onClick={play}>
                    ▶ Lancer l'extrait · {hms(start)} → {hms(end)}
                  </button>
                </div>
              )}
              {ended && (
                <div className="vs-overlay">
                  <span className="vs-k">Après l'extrait</span>
                  <p>{v.question_after}</p>
                  <div className="row" style={{ justifyContent: "center", gap: 8 }}>
                    <button className="vs-play" onClick={() => void ask(v.question_after, { context: { kind: "video", ref: v.id, label: `Vidéo · ${v.title}` } })}>
                      Demander la réponse à la chouette
                    </button>
                    <button className="vs-ghost" onClick={() => { yt()?.seekTo(start, true); play(); }}>
                      Revoir
                    </button>
                  </div>
                </div>
              )}
            </>
          ) : (
            <>
              <img src={`https://i.ytimg.com/vi/${v.youtube_id}/hqdefault.jpg`} alt="" loading="lazy" />
              <button className="play" onClick={studio.open} aria-label={`Ouvrir l'extrait en mode Studio, de ${hms(start)} à ${hms(end)}`}>
                <span className="play-disc">
                  <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M8 5v14l11-7z" fill="#111" />
                  </svg>
                </span>
              </button>
              <span className="when">
                {hms(start)} → {hms(end)} · {Math.max(1, Math.round(len / 60))} min · mode studio
              </span>
            </>
          )}
        </div>
        {studio.on && (
          <div className="vs-controls">
            <button className="vs-btn" onClick={() => (playing ? yt()?.pauseVideo() : play())} aria-label={playing ? "Pause" : "Lecture"}>
              {playing ? "❚❚" : "▶"}
            </button>
            <button className="vs-btn" onClick={() => yt()?.seekTo(Math.max(start, now - 10), true)} aria-label="Reculer de 10 secondes">
              −10 s
            </button>
            <div className="vs-track" onClick={seek} role="slider" aria-label="Position dans l'extrait" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(pct)}>
              <span style={{ width: `${pct}%` }} />
            </div>
            <span className="vs-time">
              {hms(Math.max(0, now - start))} / {hms(len)}
            </span>
          </div>
        )}
      </div>

      <div className="video-body vs-rail" data-lenis-prevent>
        <div className="row" style={{ justifyContent: "space-between", alignItems: "baseline" }}>
          <span className="eyebrow">{v.creator} · extrait facultatif</span>
          <a className="dim" style={{ fontSize: 12 }} href={`${v.url}&t=${start}s`} target="_blank" rel="noreferrer noopener">
            source YouTube ↗
          </a>
        </div>
        <div style={{ fontSize: 17, margin: "6px 0 8px", lineHeight: 1.3 }}>{v.title}</div>
        {dur > 0 && (
          <div className="timeline" title="Position de l'extrait dans la vidéo complète">
            <span style={{ left: `${(100 * start) / dur}%`, width: `${Math.max(1.5, (100 * len) / dur)}%` }} />
          </div>
        )}
        <p className="dim" style={{ fontSize: 13.5, margin: "10px 0 0" }}>
          {v.why}
        </p>
        <div className="qa">
          <div>
            <span className="k">Avant de regarder</span>
            {v.question_before}
          </div>
          <div>
            <span className="k">Après</span>
            {v.question_after}
          </div>
        </div>
        {studio.on && (
          <label className="vs-notes">
            <span className="k">Mes notes</span>
            <textarea value={notes} onChange={(e) => setNotes(store(`chouette.notes.${id}`, e.target.value))} placeholder="Ce que je retiens de ce passage…" />
          </label>
        )}
        <p className="dim" style={{ fontSize: 12, margin: "12px 0 0" }}>
          Alternative écrite : <Link to={contentHref(v.text_alternative)}>la section du cours</Link> couvre entièrement ce passage.
        </p>
      </div>
    </figure>
  );
}
