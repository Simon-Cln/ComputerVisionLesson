// Contexte partagé de Chouette : ce que Simon regarde (pour le tuteur), humeur de l'avatar, messages ponctuels
// et conversation. Humeur et messages ponctuels viennent d'ÉVÉNEMENTS RÉELS (check, prédiction, révision), jamais du LLM.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { api, tutorStream, type TutorMeta, type TutorStep, type Variant } from "../api";

export type Mood = "idle" | "listening" | "thinking" | "question" | "hint" | "proof" | "sad" | "offline";
export type AvatarMode = "3d" | "image" | "hidden";
export type AnswerMode = "direct" | "pas_a_pas" | "indice";

export interface TutorContext {
  kind: "section" | "cell" | "review" | "paper" | "today" | "video" | "diagram";
  ref: string;
  label: string;
}

export interface Speech {
  id: number;
  text: string;
  actions?: { label: string; run: () => void }[];
}

/** Ce que la barre de saisie fait quand on valide : poser une question, redire la réponse, ou répondre à une variante. */
export type Intent = "ask" | "restate" | "variant";
/** D'où vient une question posée sur un passage sélectionné : pour y revenir d'un clic. */
export interface Anchor {
  path: string;
  text: string;
}

export interface ChatMessage {
  id: number;
  role: "user" | "tutor" | "offline" | "verdict" | "variant";
  text: string;
  /** question à l'origine de la réponse (pour « Redis-le », « Variante », « Retenir ») */
  question?: string;
  quote?: string;
  meta?: TutorMeta;
  /** trace des étapes exécutées par le serveur pour cette réponse */
  steps?: TutorStep[];
  contextLabel?: string;
  contextRef?: string;
  done?: boolean;
  anchor?: Anchor;
  /** dates de révision, une fois la question retenue */
  saved?: string[];
  /** verdict d'une reformulation ou d'une variante (rôle « verdict ») */
  verdict?: { kind: "juste" | "presque" | "a_revoir"; title: string; lines: string[] };
  /** énoncé d'une variante calculée par le serveur (rôle « variant ») */
  variant?: Variant;
  /** étiquette du geste à l'origine d'un message de Simon */
  via?: "redis" | "variante";
}

interface ChouetteCtx {
  context: TutorContext;
  setContext: (c: TutorContext) => void;
  mood: Mood;
  setMood: (m: Mood) => void;
  pulse: (m: Mood, ms?: number) => void;
  speech: Speech | null;
  say: (text: string, opts?: { mood?: Mood; ms?: number; actions?: Speech["actions"] }) => void;
  hush: () => void;
  chatOpen: boolean;
  setChatOpen: (o: boolean) => void;
  mode: AvatarMode;
  setMode: (m: AvatarMode) => void;
  small: boolean;
  setSmall: (s: boolean) => void;
  log: string[];
  // conversation
  messages: ChatMessage[];
  busy: boolean;
  online: boolean | null;
  model: string;
  answerMode: AnswerMode;
  setAnswerMode: (m: AnswerMode) => void;
  ask: (question: string, opts?: { mode?: AnswerMode; quote?: string; context?: TutorContext; anchor?: Anchor }) => Promise<void>;
  clear: () => void;
  // une barre, trois gestes
  intent: Intent;
  setIntent: (i: Intent) => void;
  /** dernière réponse terminée du tuteur : c'est elle qu'on redit, qu'on rejoue, qu'on retient */
  lastAnswer: ChatMessage | null;
  submit: (text: string) => Promise<void>;
  retain: (id: number) => Promise<void>;
}

const Ctx = createContext<ChouetteCtx | null>(null);

function stored<T extends string>(key: string, fallback: T): T {
  try {
    return (localStorage.getItem(key) as T) || fallback;
  } catch {
    return fallback;
  }
}
function store(key: string, v: string) {
  try {
    localStorage.setItem(key, v);
  } catch {
    /* stockage indisponible */
  }
}

let sessionPromise: Promise<string> | null = null;
const getSession = () =>
  (sessionPromise ??= fetch("/api/tutor/session")
    .then((r) => r.json())
    .then((d) => d.session_id as string)
    .catch(() => String(Date.now())));

/** Le modèle écrit parfois \( … \) et \[ … \] : on normalise vers $…$ / $$…$$ (remark-math). */
export function normalizeMath(s: string): string {
  return s
    .replace(/\\\[([\s\S]*?)\\\]/g, (_, m) => `$$${m}$$`)
    .replace(/\\\(([\s\S]*?)\\\)/g, (_, m) => `$${m.trim()}$`);
}

/** Nombre saisi par Simon : accepte la virgule, le signe moins typographique et les fractions simples. */
export function parseNumber(s: string): number | null {
  const t = s.replace(",", ".").replace("−", "-").replace(/\s/g, "");
  const frac = t.match(/^(-?\d+(?:\.\d+)?)\/(-?\d+(?:\.\d+)?)$/);
  if (frac) return Number(frac[1]) / Number(frac[2]);
  const n = Number(t);
  return Number.isFinite(n) && t !== "" ? n : null;
}

export function ChouetteProvider({ children }: { children: ReactNode }) {
  const [context, setContext] = useState<TutorContext>({ kind: "today", ref: "home", label: "Accueil" });
  const [mood, setMood] = useState<Mood>("idle");
  const [speech, setSpeech] = useState<Speech | null>(null);
  const [chatOpen, setChatOpenState] = useState(false);
  const [mode, setModeState] = useState<AvatarMode>(() => stored<AvatarMode>("chouette.avatar", "3d"));
  const [small, setSmallState] = useState(() => stored<string>("chouette.small", "0") === "1");
  const [log, setLog] = useState<string[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [busy, setBusy] = useState(false);
  const [online, setOnline] = useState<boolean | null>(null);
  const [model, setModel] = useState("");
  const [answerMode, setAnswerModeState] = useState<AnswerMode>(() => stored<AnswerMode>("chouette.mode", "direct"));
  const [intent, setIntentState] = useState<Intent>("ask");
  const messagesRef = useRef<ChatMessage[]>([]);
  messagesRef.current = messages;
  const moodTimer = useRef<number | undefined>(undefined);
  const speechTimer = useRef<number | undefined>(undefined);
  const seq = useRef(0);
  const msgSeq = useRef(0);
  const ctxRef = useRef(context);
  ctxRef.current = context;

  useEffect(() => {
    api
      .health()
      .then((h) => {
        setOnline(h.tutor.available);
        setModel(h.tutor.model);
      })
      .catch(() => setOnline(false));
  }, []);

  const pulse = useCallback((m: Mood, ms = 1800) => {
    window.clearTimeout(moodTimer.current);
    setMood(m);
    moodTimer.current = window.setTimeout(() => setMood("idle"), ms);
  }, []);

  const say = useCallback(
    (text: string, opts: { mood?: Mood; ms?: number; actions?: Speech["actions"] } = {}) => {
      window.clearTimeout(speechTimer.current);
      seq.current += 1;
      setSpeech({ id: seq.current, text, actions: opts.actions });
      setLog((l) => [...l.slice(-30), text]);
      if (opts.mood) pulse(opts.mood, Math.min(opts.ms ?? 6000, 4000));
      speechTimer.current = window.setTimeout(() => setSpeech(null), opts.ms ?? 6500);
    },
    [pulse],
  );
  const hush = useCallback(() => {
    window.clearTimeout(speechTimer.current);
    setSpeech(null);
  }, []);
  const setChatOpen = useCallback((o: boolean) => {
    setChatOpenState(o);
    if (o) setSpeech(null);
  }, []);
  const setMode = useCallback((m: AvatarMode) => {
    setModeState(m);
    store("chouette.avatar", m);
  }, []);
  const setSmall = useCallback((s: boolean) => {
    setSmallState(s);
    store("chouette.small", s ? "1" : "0");
  }, []);
  const setAnswerMode = useCallback((m: AnswerMode) => {
    setAnswerModeState(m);
    store("chouette.mode", m);
  }, []);

  const busyRef = useRef(false);
  const ask = useCallback(
    async (question: string, opts: { mode?: AnswerMode; quote?: string; context?: TutorContext; anchor?: Anchor } = {}) => {
      const q = question.trim();
      if (!q || busyRef.current) return;
      busyRef.current = true;
      setBusy(true);
      setChatOpen(true);
      setMood("thinking");
      const ctx = opts.context ?? ctxRef.current;
      const m = opts.mode ?? answerMode;
      const message = opts.quote ? `${q}\n\n> ${opts.quote}` : q;
      const userId = ++msgSeq.current;
      const tutorId = ++msgSeq.current;
      setMessages((ms) => [
        ...ms,
        { id: userId, role: "user", text: q, quote: opts.quote, contextLabel: ctx.label, anchor: opts.anchor },
        { id: tutorId, role: "tutor", text: "", question: message, contextLabel: ctx.label, contextRef: ctx.ref },
      ]);
      const patch = (fn: (msg: ChatMessage) => ChatMessage) => setMessages((ms) => ms.map((x) => (x.id === tutorId ? fn(x) : x)));
      // Le modèle envoie le texte par à-coups : on le libère à débit régulier, une fois par image, pour une lecture fluide.
      let pending = "";
      let raf = 0;
      let finished = false;
      const drained = new Promise<void>((resolve) => {
        const tick = () => {
          if (pending) {
            const n = Math.max(2, Math.ceil(pending.length / 10));
            const piece = pending.slice(0, n);
            pending = pending.slice(n);
            patch((x) => ({ ...x, text: x.text + piece }));
          }
          if (finished && !pending) return resolve();
          raf = requestAnimationFrame(tick);
        };
        raf = requestAnimationFrame(tick);
        // onglet en arrière-plan : requestAnimationFrame est suspendu, on vide par minuterie
        const fallback = window.setInterval(() => {
          if (document.visibilityState === "hidden" && pending) {
            const rest = pending; // copie : la mise à jour React s'exécute plus tard
            pending = "";
            patch((x) => ({ ...x, text: x.text + rest }));
          }
          if (finished && !pending) {
            window.clearInterval(fallback);
            cancelAnimationFrame(raf);
            resolve();
          }
        }, 120);
      });
      try {
        for await (const ev of tutorStream({ session_id: await getSession(), context_kind: ctx.kind, context_ref: ctx.ref, message, mode: m })) {
          if (ev.type === "meta") patch((x) => ({ ...x, meta: ev }));
          else if (ev.type === "step") patch((x) => ({ ...x, steps: [...(x.steps ?? []).filter((s) => s.id !== ev.id), ev] }));
          else if (ev.type === "text") pending += ev.text;
          else if (ev.type === "offline") {
            finished = true;
            pending = "";
            setOnline(false);
            setMessages((ms) => ms.map((x) => (x.id === tutorId ? { id: tutorId, role: "offline", text: ev.text, done: true } : x)));
            setMood("offline");
            return;
          }
        }
        finished = true;
        await drained;
        setOnline(true);
        patch((x) => ({ ...x, done: true }));
        pulse("proof", 1800);
      } catch (e) {
        setMessages((ms) => ms.map((x) => (x.id === tutorId ? { id: tutorId, role: "offline", text: `Erreur : ${(e as Error).message}`, done: true } : x)));
        setMood("offline");
      } finally {
        finished = true;
        busyRef.current = false;
        setBusy(false);
      }
    },
    [answerMode, pulse, setChatOpen],
  );
  const clear = useCallback(() => {
    setMessages([]);
    setIntentState("ask");
  }, []);

  const lastAnswer = useMemo(() => [...messages].reverse().find((x) => x.role === "tutor" && x.done && x.text) ?? null, [messages]);
  const push = useCallback((msg: Omit<ChatMessage, "id">) => {
    const id = ++msgSeq.current;
    setMessages((ms) => [...ms, { ...msg, id }]);
    return id;
  }, []);

  const retain = useCallback(
    async (id: number, extra: { restatement?: string; restate_verdict?: string } = {}) => {
      const msg = messagesRef.current.find((x) => x.id === id);
      if (!msg || msg.saved) return;
      const r = await api.addCard({
        question: msg.question ?? "",
        answer: msg.text,
        context_ref: msg.contextRef,
        source: msg.meta?.source === "verified" ? "verified" : "generated",
        ...extra,
      });
      setMessages((ms) => ms.map((x) => (x.id === id ? { ...x, saved: r.due } : x)));
    },
    [],
  );

  const variantRef = useRef<Variant | null>(null);
  const setIntent = useCallback(
    (i: Intent) => {
      setIntentState(i);
      const target = messagesRef.current.filter((x) => x.role === "tutor" && x.done && x.text).pop();
      if (i !== "variant" || !target || busyRef.current) return;
      // une variante : même mécanisme, autres valeurs ; la réponse attendue est calculée par le serveur
      busyRef.current = true;
      setBusy(true);
      api
        .variant(target.question ?? "", target.text, target.contextRef)
        .then((v) => {
          variantRef.current = v;
          push({ role: "variant", text: v.question, variant: v, done: true });
        })
        .catch((e) => {
          push({ role: "offline", text: (e as Error).message, done: true });
          setIntentState("ask");
        })
        .finally(() => {
          busyRef.current = false;
          setBusy(false);
        });
    },
    [push],
  );

  const submit = useCallback(
    async (text: string) => {
      const t = text.trim();
      if (!t || busyRef.current) return;
      const target = messagesRef.current.filter((x) => x.role === "tutor" && x.done && x.text).pop();
      if (intent === "ask" || !target) return ask(t);

      if (intent === "restate") {
        push({ role: "user", text: t, via: "redis", done: true });
        busyRef.current = true;
        setBusy(true);
        try {
          const v = await api.restate(target.question ?? "", target.text, t, target.contextRef);
          const kind = v.verdict === "juste" ? "juste" : v.verdict === "presque" ? "presque" : "a_revoir";
          push({
            role: "verdict",
            text: "",
            done: true,
            verdict: {
              kind,
              title: kind === "juste" ? "Juste" : kind === "presque" ? "Presque" : "À revoir",
              lines: [v.bravo, v.manque ? `Il manque : ${v.manque}` : ""].filter(Boolean),
            },
          });
          await retain(target.id, { restatement: t, restate_verdict: v.verdict });
          pulse(kind === "juste" ? "proof" : "hint", 2400);
        } catch (e) {
          push({ role: "offline", text: (e as Error).message, done: true });
        } finally {
          busyRef.current = false;
          setBusy(false);
          setIntentState("ask");
        }
        return;
      }

      // variante : un nombre, comparé à la valeur calculée par le serveur
      const v = variantRef.current;
      if (!v) return;
      push({ role: "user", text: t, via: "variante", done: true });
      const n = parseNumber(t);
      const ok = n !== null && Math.abs(n - v.expected) <= 1e-6 * Math.max(1, Math.abs(v.expected));
      push({
        role: "verdict",
        text: "",
        done: true,
        verdict: { kind: ok ? "juste" : "a_revoir", title: ok ? "Juste" : "Pas encore", lines: [`Réponse : ${v.answer}`, v.method || v.expr].filter(Boolean) },
      });
      if (ok) pulse("proof", 2400);
      variantRef.current = null;
      setIntentState("ask");
    },
    [ask, intent, push, pulse, retain],
  );

  useEffect(
    () => () => {
      window.clearTimeout(moodTimer.current);
      window.clearTimeout(speechTimer.current);
    },
    [],
  );

  const value = useMemo(
    () => ({
      context, setContext, mood, setMood, pulse, speech, say, hush, chatOpen, setChatOpen, mode, setMode, small, setSmall, log,
      messages, busy, online, model, answerMode, setAnswerMode, ask, clear, intent, setIntent, lastAnswer, submit, retain,
    }),
    [context, mood, pulse, speech, say, hush, chatOpen, setChatOpen, mode, setMode, small, setSmall, log, messages, busy, online, model, answerMode, setAnswerMode, ask, clear, intent, setIntent, lastAnswer, submit, retain],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useChouette(): ChouetteCtx {
  const c = useContext(Ctx);
  if (!c) throw new Error("ChouetteProvider manquant");
  return c;
}

/** Déclare le contexte courant de l'écran (pour le tuteur). */
export function useTutorContext(c: TutorContext | null) {
  const { setContext } = useChouette();
  const key = c ? `${c.kind}|${c.ref}|${c.label}` : "";
  useEffect(() => {
    if (c) setContext(c);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
}

/** Jeu d'images de la mascotte (rendus Blender/Cycles), une image par expression. */
export const AVATAR_SET = "owl";
const MOOD_IMAGE: Record<Mood | "blink" | "happy", string> = {
  idle: "idle",
  listening: "listening",
  thinking: "thinking",
  question: "question",
  hint: "listening",
  proof: "happy",
  happy: "happy",
  sad: "sad",
  offline: "sad",
  blink: "blink",
};
export function avatarSrc(mood: Mood | "blink" | "happy", size: 480 | 960 = 480): string {
  return `/avatar/${AVATAR_SET}/${MOOD_IMAGE[mood]}-${size}.webp`;
}
export const AVATAR_MOODS = ["idle", "blink", "happy", "question", "thinking", "sad", "listening"] as const;
