// Client de l'API locale (127.0.0.1). Aucune donnée n'est fabriquée côté navigateur.

export type MasteryState = "unseen" | "seen" | "helped" | "solo" | "transferred" | "review";

export interface Section {
  id: string;
  title: string;
  concepts: string[];
  minutes?: number;
  summary?: string;
  body: string;
}
export interface CheckSpec {
  exercise: string;
  concepts: string[];
  notebook: string;
  cells: string[];
  kind: "main" | "transfer";
  label?: string;
  unlocks?: string;
}
export interface Module {
  id: string;
  title: string;
  day: number;
  goal: string;
  entry_question?: string;
  estimated_hours: number;
  prerequisites: string[];
  learned?: string;
  intro: string;
  pitch?: string;
  overview?: string;
  you_will?: { kind: "cours" | "schema" | "notebook" | "transfert" | "video"; title: string; text: string }[];
  outcomes?: string[];
  level?: string;
  sections: Section[];
  notebooks: { id: string; title: string; template: string; minutes?: number; locked_until?: string }[];
  checks: Record<string, CheckSpec>;
  restitution: { prompt: string; checklist: Record<string, string> };
  papers: string[];
  videos: string[];
}
export interface Video {
  id: string;
  youtube_id: string;
  title: string;
  creator: string;
  url: string;
  start_s: number;
  end_s: number | null;
  duration_s?: number;
  why: string;
  question_before: string;
  question_after: string;
  section: string;
  text_alternative: string;
  chapters_verified_on?: string;
}
export interface Paper {
  id: string;
  title: string;
  authors: string[];
  date: string;
  venue: string;
  url: string;
  verified_on: string;
  role: string;
  concepts: string[];
  repro_cost: string;
  reading?: string;
  claims: { text: string; status: "authors" | "independent" | "my_repro" | "open"; evidence?: string }[];
  body: string;
}
export interface GraphNode {
  id: string;
  title: string;
  kind: string;
  week: number | null;
  summary: string;
  status?: string;
  module?: string;
  mastery?: MasteryState;
  next_review?: string | null;
}
export interface Output {
  type: "stream" | "display" | "error";
  name?: string;
  text?: string;
  data?: Record<string, unknown>;
  ename?: string;
  evalue?: string;
  traceback?: string[];
}
export interface CheckPayload {
  check_id: string;
  passed: boolean;
  summary: string;
  details: string[];
  metrics: Record<string, unknown>;
  error_tags: string[];
}
export interface Cell {
  id: string;
  cell_type: "code" | "markdown";
  kind: "provided" | "todo" | "prediction" | "restitution" | "check";
  source: string;
  template: string;
  outputs: Output[];
  execution_count: number | null;
}
export interface NotebookDoc {
  id: string;
  spec: { id: string; title: string; template: string; module: string; minutes?: number };
  path: string;
  cells: Cell[];
  versions: { id: number; path: string; created_at: string; reason: string; sha256: string }[];
}
export interface MasteryChange {
  concept_id: string;
  from: MasteryState;
  to: MasteryState;
  reason: string;
}
export interface RunRecord {
  attempt_id: number | null;
  changes: MasteryChange[];
  reviews: { concept_id: string; exercise_id: string; due_on: string }[];
  notes: string[];
  unlocks?: string | null;
  snapshot?: { path: string; sha256: string };
  check: CheckPayload;
  help_level: number;
}
export interface RunResult {
  run_id: number;
  status: "ok" | "error" | "timeout" | "killed";
  outputs: Output[];
  duration_ms: number;
  execution_count: number | null;
  records: RunRecord[];
  skipped_predictions?: { cell_id: string }[];
}
export interface Prediction {
  id: number;
  context_ref: string;
  text: string;
  created_at: string;
  revealed_at: string | null;
}
export interface DueReview {
  id: number;
  concept_id: string;
  exercise_id: string;
  due_on: string;
  kind: string;
  exercise: { id: string; kind: "numeric" | "open"; prompt: string; rubric?: string[] };
}
export interface Health {
  kernel: { alive: boolean; busy: boolean; python: string; python_exists: boolean; fallback: string };
  tutor: { available: boolean; model: string; url: string };
}

export interface Lesson {
  id: string;
  title: string;
  /** « ce que tu vas comprendre » */
  learn: string;
  summary: string;
  chapter?: string;
  module?: string;
  section?: string;
  href: string | null;
  minutes?: number | null;
  done: boolean;
  available: boolean;
}
export interface LessonDoc {
  id: string;
  title: string;
  question: string;
  deck: string;
  track: string;
  chapter: string;
  minutes: number;
  level?: string;
  updated?: string;
  sources?: { title: string; url: string; date?: string }[];
  body: string;
  prereqs?: (LessonRef & { why: string })[];
  nav?: LessonNav | null;
  next_hook?: string;
}
export interface LessonRef {
  id: string;
  title: string;
  href: string | null;
  chapter: string;
}
export interface LessonNav {
  track: { id: string; title: string };
  chapter: { id: string; title: string; why: string; index: number; lessons: LessonRef[] };
  prev: LessonRef | null;
  next: LessonRef | null;
}
/** Une référence de contenu est soit un chemin complet (« /lecons/v7-1 »), soit une section de module (« m01-backprop/s2 »). */
export const contentHref = (ref: string) => (ref.startsWith("/") ? ref : `/parcours/${ref}`);
export interface ModuleProgress {
  done: number;
  total: number;
  sections_read: number;
  checks_passed: number;
  checks_total: number;
  restitution: boolean;
}
export interface Chapter {
  id: string;
  title: string;
  why: string;
  lessons: Lesson[];
  available: number;
  done: number;
  modules: { id: string; progress: ModuleProgress }[];
}
export interface Track {
  id: string;
  title: string;
  tagline: string;
  question?: string;
  build?: string;
  color: "blue" | "green" | "purple" | "orange" | "yellow" | "red";
  chapters: Chapter[];
  /** toutes les leçons du thème, à plat (recherche, accueil) */
  lessons: Lesson[];
}
export interface Home {
  resume: { kind: string; href: string; label: string } | null;
  due_reviews: number;
  mastery: Record<MasteryState, number>;
  checks_passed: number;
  concepts_total: number;
}
export interface DiagramMeta {
  id: string;
  title: string;
  context?: string | null;
  updated_at: number;
}
export interface DiagramPlan {
  title: string;
  nodes: { id: string; label: string; detail?: string; group?: number }[];
  edges: { from: string; to: string; label?: string }[];
  source: "generated";
}

export class ApiError extends Error {
  constructor(
    public status: number,
    public detail: unknown,
  ) {
    super(typeof detail === "string" ? detail : ((detail as { message?: string })?.message ?? `HTTP ${status}`));
  }
}

async function req<T>(method: string, url: string, body?: unknown): Promise<T> {
  const r = await fetch(url, {
    method,
    headers: body !== undefined ? { "Content-Type": "application/json" } : undefined,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  if (!r.ok) {
    let detail: unknown = r.statusText;
    try {
      detail = (await r.json()).detail;
    } catch {
      /* corps non JSON */
    }
    throw new ApiError(r.status, detail);
  }
  return r.json() as Promise<T>;
}

export const api = {
  health: () => req<Health>("GET", "/api/health"),
  modules: () => req<Pick<Module, "id" | "title" | "day" | "goal" | "estimated_hours">[]>("GET", "/api/modules"),
  module: (id: string) => req<Module>("GET", `/api/modules/${id}`),
  lesson: (id: string) => req<LessonDoc>("GET", `/api/lessons/${id}`),
  concepts: () => req<{ nodes: GraphNode[]; edges: { source: string; target: string; type: string }[] }>("GET", "/api/concepts"),
  videos: () => req<Video[]>("GET", "/api/videos"),
  papers: () => req<Paper[]>("GET", "/api/papers"),
  predictions: (prefix: string) => req<Prediction[]>("GET", `/api/predictions?prefix=${encodeURIComponent(prefix)}`),
  predict: (context_ref: string, text: string, concepts: string[]) =>
    req<{ prediction: Prediction; already_frozen: boolean; changes: MasteryChange[] }>("POST", "/api/predictions", {
      context_ref,
      text,
      concepts,
    }),
  notebooks: () =>
    req<{ id: string; title: string; module: string; unlocked: boolean; locked_until?: string; minutes?: number }[]>(
      "GET",
      "/api/notebooks",
    ),
  notebook: (id: string) => req<NotebookDoc>("GET", `/api/notebooks/${id}`),
  saveCell: (nb: string, cell: string, source: string) =>
    req<{ saved: boolean }>("PUT", `/api/notebooks/${nb}/cells/${encodeURIComponent(cell)}`, { source }),
  runCell: (nb: string, cell: string, source: string) =>
    req<RunResult>("POST", `/api/notebooks/${nb}/cells/${encodeURIComponent(cell)}/run`, { source }),
  restartKernel: () => req<{ alive: boolean }>("POST", "/api/kernel/restart"),
  mastery: () =>
    req<{
      concepts: {
        concept_id: string;
        title: string;
        state: MasteryState;
        evidence_attempt_id: number | null;
        updated_at: string | null;
        next_review: string | null;
        recurring_errors: Record<string, number>;
      }[];
      events: { id: number; concept_id: string; from_state: string; to_state: string; reason: string; at: string; attempt_id: number | null }[];
      upcoming_reviews: { id: number; concept_id: string; exercise_id: string; due_on: string; kind: string }[];
      attempts: {
        id: number;
        exercise_id: string;
        concept_ids: string[];
        kind: string;
        ended_at: string;
        result: string;
        help_level_max: number;
        error_tags: string[];
      }[];
    }>("GET", "/api/mastery"),
  reviewsDue: () => req<DueReview[]>("GET", "/api/reviews/due"),
  answerReview: (id: number, answer: string, rubric_checked?: boolean[]) =>
    req<{ passed: boolean; self_assessed: boolean; evidence: Record<string, unknown>; changes: MasteryChange[]; notes: string[] }>(
      "POST",
      `/api/reviews/${id}/answer`,
      { answer, rubric_checked },
    ),
  restitution: (module_id: string, text: string, checklist: Record<string, boolean>) =>
    req<{ attempt_id: number; complete: boolean }>("POST", "/api/restitutions", { module_id, text, checklist }),
  curriculum: () => req<{ title: string; tracks: Track[] }>("GET", "/api/curriculum"),
  home: () => req<Home>("GET", "/api/home"),
  diagrams: () => req<DiagramMeta[]>("GET", "/api/diagrams"),
  diagram: (id: string) => req<Record<string, unknown>>("GET", `/api/diagrams/${id}`),
  lessonDiagram: (id: string) => req<Record<string, unknown>>("GET", `/api/lesson-diagrams/${id}`),
  saveDiagram: (id: string, scene: unknown) => req<{ saved: boolean }>("PUT", `/api/diagrams/${id}`, scene),
  generateDiagram: (prompt: string, context = "") => req<DiagramPlan>("POST", "/api/diagrams/generate", { prompt, context }),
  exportAll: () => req<unknown>("GET", "/api/export"),
  restate: (question: string, answer: string, restatement: string, context_ref = "") =>
    req<{ verdict: "juste" | "presque" | "à revoir"; manque: string; bravo: string }>("POST", "/api/tutor/restate", {
      question,
      answer,
      restatement,
      context_ref,
    }),
  variant: (question: string, answer: string, context_ref = "") => req<Variant>("POST", "/api/tutor/variant", { question, answer, context_ref }),
  addCard: (card: { question: string; answer: string; context_ref?: string; concepts?: string[]; source: string; restatement?: string; restate_verdict?: string }) =>
    req<{ id: number; due: string[] }>("POST", "/api/cards", card),
  cards: () =>
    req<(QaCard & { restatement?: string | null; restate_verdict?: string | null; reviews: { id: number; due_on: string; done_at: string | null; result: string | null }[] })[]>(
      "GET",
      "/api/cards",
    ),
  tutorLast: () => req<{ question: string; answer: string; at: string; context_ref: string | null; mode: string } | null>("GET", "/api/tutor/last"),
  cardsDue: () => req<QaCard[]>("GET", "/api/cards/due"),
  answerCard: (reviewId: number, result: "ok" | "again", answer = "") => req<{ ok: boolean }>("POST", `/api/cards/review/${reviewId}`, { result, answer }),
};

export interface TutorMeta {
  type: "meta";
  mode: "direct" | "pas_a_pas" | "indice";
  level: number;
  level_name: string;
  role: string;
  source: "verified" | "generated";
  solution: { id: string; title: string; verified_by: string; verified_on: string } | null;
}

/** Étape réellement exécutée par le serveur (lecture du contexte, recherches, génération), avec sa durée mesurée. */
export interface TutorStep {
  type: "step";
  id: string;
  tool: string;
  arg: string;
  status: "running" | "done" | "error";
  ms?: number;
  result?: string;
}

export type TutorEvent = TutorMeta | TutorStep | { type: "text"; text: string } | { type: "offline"; text: string } | { type: "done" };

export interface Variant {
  question: string;
  expected: number;
  answer: string;
  method: string;
  expr: string;
  source: "computed";
}

export interface QaCard {
  id: number;
  question: string;
  answer: string;
  context_ref: string;
  source: "verified" | "generated" | "course";
  created_at: string;
  review_id?: number;
  due_on?: string;
}

export async function* tutorStream(body: {
  session_id: string;
  context_kind: string;
  context_ref: string;
  message: string;
  mode: string;
}): AsyncGenerator<TutorEvent> {
  const r = await fetch("/api/tutor/message", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!r.ok || !r.body) throw new ApiError(r.status, "tuteur indisponible");
  const reader = r.body.getReader();
  const dec = new TextDecoder();
  let buf = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buf += dec.decode(value, { stream: true });
    let i;
    while ((i = buf.indexOf("\n")) >= 0) {
      const line = buf.slice(0, i).trim();
      buf = buf.slice(i + 1);
      if (line) yield JSON.parse(line) as TutorEvent;
    }
  }
}
