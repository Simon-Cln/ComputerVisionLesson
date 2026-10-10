// Scènes signatures des thèmes : dessin technique au trait, animé (inspiration : tracés de podiumautomation.com
// et lignes topographiques d'abatable.com). Chaque scène illustre VRAIMENT le mécanisme du thème.
// Canvas 2D, mis en pause hors écran, image fixe si prefers-reduced-motion.
import { useEffect, useRef } from "react";
import { reducedMotion } from "../motion/motion";

type Draw = (ctx: CanvasRenderingContext2D, w: number, h: number, t: number, ink: string, accent: string) => void;

const TAU = Math.PI * 2;
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
function rand(seed: number) {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
}

/* ---------- marching squares : courbes de niveau d'une fonction f(x, y) ---------- */
function contours(ctx: CanvasRenderingContext2D, w: number, h: number, f: (x: number, y: number) => number, levels: number[], step = 14) {
  const nx = Math.ceil(w / step) + 1;
  const ny = Math.ceil(h / step) + 1;
  const v: number[] = new Array(nx * ny);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) v[j * nx + i] = f(i * step, j * step);
  for (const L of levels) {
    ctx.beginPath();
    for (let j = 0; j < ny - 1; j++)
      for (let i = 0; i < nx - 1; i++) {
        const a = v[j * nx + i], b = v[j * nx + i + 1], c = v[(j + 1) * nx + i + 1], d = v[(j + 1) * nx + i];
        const idx = (a > L ? 8 : 0) | (b > L ? 4 : 0) | (c > L ? 2 : 0) | (d > L ? 1 : 0);
        if (idx === 0 || idx === 15) continue;
        const x = i * step, y = j * step;
        const pt = (p: number, q: number, x1: number, y1: number, x2: number, y2: number) => {
          const k = (L - p) / (q - p || 1e-9);
          return [lerp(x1, x2, k), lerp(y1, y2, k)];
        };
        const top = pt(a, b, x, y, x + step, y), right = pt(b, c, x + step, y, x + step, y + step);
        const bottom = pt(d, c, x, y + step, x + step, y + step), left = pt(a, d, x, y, x, y + step);
        const segs: number[][][] = {
          1: [[left, bottom]], 2: [[bottom, right]], 3: [[left, right]], 4: [[top, right]], 5: [[left, top], [bottom, right]],
          6: [[top, bottom]], 7: [[left, top]], 8: [[left, top]], 9: [[top, bottom]], 10: [[left, bottom], [top, right]],
          11: [[top, right]], 12: [[left, right]], 13: [[bottom, right]], 14: [[left, bottom]],
        }[idx] as number[][][];
        for (const [p, q] of segs) {
          ctx.moveTo(p[0], p[1]);
          ctx.lineTo(q[0], q[1]);
        }
      }
    ctx.stroke();
  }
}

/* ---------- 1. fondations : descente de gradient sur un paysage de perte ---------- */
const lossField = (w: number, h: number) => (x: number, y: number) => {
  const u = (x / w - 0.62) * 3, v = (y / h - 0.55) * 3;
  return u * u * 0.9 + v * v * 1.6 + 0.35 * Math.sin(u * 2.4) * Math.cos(v * 2.1) + 0.25 * u * v;
};
const fondations: Draw = (ctx, w, h, t, ink, accent) => {
  const f = lossField(w, h);
  ctx.lineWidth = 1;
  ctx.strokeStyle = ink + "40";
  contours(ctx, w, h, f, Array.from({ length: 14 }, (_, k) => 0.05 + k * k * 0.06), 12);
  const starts = [[0.06, 0.12], [0.1, 0.9], [0.95, 0.08], [0.98, 0.95], [0.4, 0.05], [0.25, 0.6]];
  const cycle = 9;
  const phase = (t / cycle) % 1;
  starts.forEach(([sx, sy], n) => {
    let x = sx * w, y = sy * h;
    const steps = Math.floor(phase * 90);
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (let k = 0; k < steps; k++) {
      const e = 0.5;
      const gx = (f(x + e, y) - f(x - e, y)) / (2 * e), gy = (f(x, y + e) - f(x, y - e)) / (2 * e);
      x -= gx * w * w * 0.0016;
      y -= gy * h * h * 0.0016;
      ctx.lineTo(x, y);
    }
    ctx.strokeStyle = n % 2 ? accent : ink;
    ctx.lineWidth = 1.6;
    ctx.setLineDash([4, 4]);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = n % 2 ? accent : ink;
    ctx.beginPath();
    ctx.arc(x, y, 4, 0, TAU);
    ctx.fill();
  });
};

/* ---------- 2. vision : un noyau de convolution balaie l'image ---------- */
const vision: Draw = (ctx, w, h, t, ink, accent) => {
  const cell = Math.max(10, Math.min(w / 46, h / 18));
  const cols = Math.floor((w * 0.44) / cell), rows = Math.floor((h * 0.78) / cell);
  const ox = w * 0.06, oy = (h - rows * cell) / 2;
  const img = (i: number, j: number) => {
    const cx = cols * 0.5, cy = rows * 0.5;
    const d = Math.hypot(i - cx, (j - cy) * 1.1);
    return d < rows * 0.34 ? 0.85 : d < rows * 0.42 ? 0.45 : 0.08 + 0.05 * ((i * 7 + j * 3) % 3);
  };
  const total = (cols - 2) * (rows - 2);
  const pos = Math.floor(((t * 22) % (total + 40)));
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < cols; i++) {
      ctx.fillStyle = ink + Math.round(img(i, j) * 200).toString(16).padStart(2, "0");
      ctx.fillRect(ox + i * cell + 1, oy + j * cell + 1, cell - 2, cell - 2);
    }
  const ox2 = w * 0.54;
  for (let k = 0; k < Math.min(pos, total); k++) {
    const i = (k % (cols - 2)) + 1, j = Math.floor(k / (cols - 2)) + 1;
    const gx = img(i + 1, j) - img(i - 1, j), gy = img(i, j + 1) - img(i, j - 1);
    const e = Math.min(1, Math.hypot(gx, gy) * 1.6);
    ctx.fillStyle = e > 0.15 ? accent + Math.round(40 + e * 215).toString(16).padStart(2, "0") : ink + "14";
    ctx.fillRect(ox2 + i * cell + 1, oy + j * cell + 1, cell - 2, cell - 2);
  }
  ctx.strokeStyle = ink + "30";
  ctx.strokeRect(ox2, oy, cols * cell, rows * cell);
  if (pos < total) {
    const i = (pos % (cols - 2)) + 1, j = Math.floor(pos / (cols - 2)) + 1;
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2;
    ctx.strokeRect(ox + (i - 1) * cell, oy + (j - 1) * cell, cell * 3, cell * 3);
    ctx.lineWidth = 1;
    ctx.setLineDash([3, 4]);
    ctx.beginPath();
    ctx.moveTo(ox + (i + 2) * cell, oy + (j + 0.5) * cell);
    ctx.lineTo(ox2 + (i + 0.5) * cell, oy + (j + 0.5) * cell);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = accent;
    ctx.strokeRect(ox2 + i * cell, oy + j * cell, cell, cell);
  }
};

/* ---------- 3. représentations : l'attention entre tokens ---------- */
const WORDS = ["la", "chouette", "voit", "une", "souris", "grise"];
const representations: Draw = (ctx, w, h, t, ink, accent) => {
  const n = WORDS.length;
  const gap = w / (n + 1);
  const yTop = h * 0.26, yBot = h * 0.76;
  const q = Math.floor(t / 1.6) % n;
  const r = rand(q * 31 + 7);
  const weights = WORDS.map((_, k) => (k === q ? 0.2 : r() ** 2) + (Math.abs(k - q) === 1 ? 0.3 : 0));
  const sum = weights.reduce((a, b) => a + b, 0);
  const k01 = Math.min(1, (t % 1.6) / 0.5);
  // taille de police : chaque mot doit tenir dans sa colonne
  const longest = Math.max(...WORDS.map((x) => x.length));
  const fs = Math.max(8, Math.min(15, (gap - 22) / (longest * 0.62)));
  ctx.font = `500 ${fs}px "Geist Mono Variable", monospace`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  WORDS.forEach((_, k) => {
    const x = gap * (k + 1);
    const a = weights[k] / sum;
    ctx.beginPath();
    ctx.moveTo(gap * (q + 1), yTop + 16);
    ctx.bezierCurveTo(gap * (q + 1), lerp(yTop, yBot, 0.5), x, lerp(yTop, yBot, 0.5), x, yBot - 16);
    ctx.strokeStyle = accent + Math.round(Math.min(1, a * 3) * 230 * k01 + 20).toString(16).padStart(2, "0");
    ctx.lineWidth = 0.6 + a * 10 * k01;
    ctx.stroke();
  });
  WORDS.forEach((wd, k) => {
    const x = gap * (k + 1);
    for (const [y, active] of [[yTop, k === q], [yBot, false]] as [number, boolean][]) {
      const tw = Math.min(gap - 4, ctx.measureText(wd).width + fs * 1.2);
      ctx.fillStyle = active ? ink : "#ffffffcc";
      ctx.strokeStyle = ink + "60";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(x - tw / 2, y - 13, tw, 26, 8);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = active ? "#fff" : ink;
      ctx.fillText(wd, x, y + 1);
    }
  });
};

/* ---------- 4. génératif : du bruit à la forme (débruitage) ---------- */
function owlShape(k: number, n: number): [number, number] {
  const a = (k / n) * TAU;
  if (k % 5 === 0) return [0.5 + 0.08 * Math.cos(a * 3) - 0.11, 0.42 + 0.08 * Math.sin(a * 3)];
  if (k % 5 === 1) return [0.5 + 0.08 * Math.cos(a * 3) + 0.11, 0.42 + 0.08 * Math.sin(a * 3)];
  return [0.5 + 0.3 * Math.cos(a) * (0.85 + 0.15 * Math.sin(a * 2)), 0.52 + 0.4 * Math.sin(a)];
}
const generatif: Draw = (ctx, w, h, t, ink, accent) => {
  const n = 420;
  const r = rand(11);
  const cyc = (t % 8) / 8;
  const k = cyc < 0.45 ? 1 - cyc / 0.45 : cyc < 0.7 ? 0 : (cyc - 0.7) / 0.3; // 1 = bruit, 0 = forme
  const s = Math.min(w, h * 1.4);
  for (let i = 0; i < n; i++) {
    const [fx, fy] = owlShape(i, n);
    const nx = r(), ny = r();
    const ease = k * k * (3 - 2 * k);
    const x = (w - s) / 2 + lerp(fx, nx, ease) * s;
    const y = lerp(fy, ny, ease) * h;
    ctx.fillStyle = i % 5 < 2 ? accent : ink + "c0";
    ctx.beginPath();
    ctx.arc(x, y, 1.6 + (1 - ease) * 0.8, 0, TAU);
    ctx.fill();
  }
  ctx.fillStyle = ink + "90";
  ctx.font = `500 11px "Geist Mono Variable", monospace`;
  ctx.textAlign = "left";
  ctx.fillText(`débruitage · t = ${Math.round(k * 1000)} / 1000`, 30, h - 22);
};

/* ---------- 5. multimodal : images ↔ légendes ---------- */
const PAIRS = ["un chat endormi", "une montagne", "un vélo rouge", "une chouette", "un café"];
const multimodal: Draw = (ctx, w, h, t, ink, accent) => {
  const n = PAIRS.length;
  const hl = Math.floor(t / 1.4) % n;
  const perm = [2, 0, 4, 1, 3];
  const row = (k: number) => (h / (n + 1)) * (k + 1);
  const xl = w * 0.2, xr = w * 0.74;
  for (let i = 0; i < n; i++) {
    const j = perm[i];
    ctx.beginPath();
    ctx.moveTo(xl + 34, row(i));
    ctx.bezierCurveTo(w * 0.47, row(i), w * 0.47, row(j), xr - 10, row(j));
    ctx.strokeStyle = i === hl ? accent : ink + "26";
    ctx.lineWidth = i === hl ? 2.4 : 1;
    ctx.stroke();
  }
  ctx.font = `500 ${Math.max(11, Math.min(15, w / 55))}px "Geist Variable", sans-serif`;
  ctx.textBaseline = "middle";
  for (let i = 0; i < n; i++) {
    const y = row(i);
    ctx.strokeStyle = i === hl ? accent : ink + "70";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.roundRect(xl - 30, y - 22, 60, 44, 8);
    ctx.stroke();
    // pictogramme au trait
    ctx.beginPath();
    if (i % 3 === 0) ctx.arc(xl, y + 2, 9, 0, TAU);
    else if (i % 3 === 1) {
      ctx.moveTo(xl - 16, y + 12);
      ctx.lineTo(xl - 2, y - 8);
      ctx.lineTo(xl + 16, y + 12);
    } else ctx.rect(xl - 10, y - 8, 20, 16);
    ctx.stroke();
    const j = perm.indexOf(i);
    ctx.fillStyle = j === hl ? accent : ink;
    ctx.textAlign = "left";
    ctx.fillText(PAIRS[i], xr, row(i));
  }
};

/* ---------- 6. RL : un agent apprend un chemin dans une grille ---------- */
const GRID = ["..........", ".##....#..", "...#.#.#..", ".#...#....", "...#...##.", ".#..#.....", "..........",];
const rl: Draw = (ctx, w, h, t, ink, accent) => {
  const R = GRID.length, C = GRID[0].length;
  const cell = Math.min((w * 0.86) / C, (h * 0.84) / R);
  const ox = (w - C * cell) / 2, oy = (h - R * cell) / 2;
  const goal = [9, 0];
  const dist: number[][] = GRID.map((r) => [...r].map(() => Infinity));
  const queue = [goal];
  dist[goal[1]][goal[0]] = 0;
  while (queue.length) {
    const [x, y] = queue.shift()!;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= C || ny >= R || GRID[ny][nx] === "#" || dist[ny][nx] <= dist[y][x] + 1) continue;
      dist[ny][nx] = dist[y][x] + 1;
      queue.push([nx, ny]);
    }
  }
  const learn = Math.min(1, ((t % 10) / 10) * 1.6);
  for (let y = 0; y < R; y++)
    for (let x = 0; x < C; x++) {
      const px = ox + x * cell, py = oy + y * cell;
      if (GRID[y][x] === "#") {
        ctx.fillStyle = ink + "cc";
        ctx.fillRect(px + 2, py + 2, cell - 4, cell - 4);
        continue;
      }
      const v = Math.exp(-dist[y][x] / 6) * learn;
      ctx.fillStyle = accent + Math.round(v * 150).toString(16).padStart(2, "0");
      ctx.fillRect(px + 2, py + 2, cell - 4, cell - 4);
      ctx.strokeStyle = ink + "18";
      ctx.strokeRect(px + 2, py + 2, cell - 4, cell - 4);
    }
  // chemin glouton sur la valeur, depuis le départ
  let cur = [0, 6];
  const path = [cur];
  for (let k = 0; k < 40 && dist[cur[1]][cur[0]] > 0; k++) {
    const opts = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => [cur[0] + dx, cur[1] + dy]).filter(([x, y]) => x >= 0 && y >= 0 && x < C && y < R && GRID[y][x] !== "#");
    cur = opts.reduce((a, b) => (dist[b[1]][b[0]] < dist[a[1]][a[0]] ? b : a));
    path.push(cur);
  }
  const shown = learn >= 1 ? Math.floor(((t % 10) - 6.25) * 6) : 0;
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  path.slice(0, Math.max(1, shown)).forEach(([x, y], k) => {
    const px = ox + (x + 0.5) * cell, py = oy + (y + 0.5) * cell;
    if (k) ctx.lineTo(px, py);
    else ctx.moveTo(px, py);
  });
  ctx.stroke();
  const last = path[Math.min(path.length - 1, Math.max(0, shown - 1))];
  ctx.fillStyle = ink;
  ctx.beginPath();
  ctx.arc(ox + (last[0] + 0.5) * cell, oy + (last[1] + 0.5) * cell, cell * 0.22, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = accent;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(ox + (goal[0] + 0.5) * cell, oy + (goal[1] + 0.5) * cell, cell * 0.28, 0, TAU);
  ctx.stroke();
};

/* ---------- 7. world models : un monde qui change et une trajectoire prédite ---------- */
const worldModels: Draw = (ctx, w, h, t, ink, accent) => {
  const f = (x: number, y: number) => {
    const u = x / w * 4, v = y / h * 3;
    return Math.sin(u * 1.3 + t * 0.25) * Math.cos(v * 1.7 - t * 0.18) + 0.6 * Math.sin((u + v) * 0.9 + t * 0.12);
  };
  ctx.strokeStyle = ink + "38";
  ctx.lineWidth = 1;
  contours(ctx, w, h, f, [-1.2, -0.8, -0.4, 0, 0.4, 0.8, 1.2], 14);
  // trajectoire réelle (trait plein) puis prédite (pointillés vermillon, façon abatable)
  const traj = (s: number): [number, number] => [w * (0.08 + 0.84 * s), h * (0.55 + 0.25 * Math.sin(s * 5 + 0.6) * Math.cos(s * 2))];
  const now = ((t * 0.06) % 0.7) + 0.05;
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let s = 0; s <= now; s += 0.01) {
    const [x, y] = traj(s);
    if (s) ctx.lineTo(x, y);
    else ctx.moveTo(x, y);
  }
  ctx.stroke();
  ctx.fillStyle = accent;
  for (let s = now; s < now + 0.25; s += 0.018) {
    const [x, y] = traj(s);
    const spread = (s - now) * 60;
    ctx.globalAlpha = 1 - (s - now) * 3;
    ctx.beginPath();
    ctx.arc(x, y + Math.sin(s * 40) * spread * 0.3, 2.6, 0, TAU);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  const [x, y] = traj(now);
  ctx.fillStyle = ink;
  ctx.beginPath();
  ctx.arc(x, y, 6, 0, TAU);
  ctx.fill();
};

/* ---------- 8. physical AI : un bras robot à deux segments atteint une cible ---------- */
const physicalAi: Draw = (ctx, w, h, t, ink, accent) => {
  const base: [number, number] = [w * 0.5, h * 0.88];
  const L1 = Math.min(w, h * 1.6) * 0.27, L2 = L1 * 0.85;
  const target: [number, number] = [w * 0.5 + Math.cos(t * 0.6) * L1 * 1.05, h * 0.42 + Math.sin(t * 1.1) * h * 0.16];
  const dx = target[0] - base[0], dy = target[1] - base[1];
  const d = Math.min(L1 + L2 - 1, Math.hypot(dx, dy));
  const a2 = Math.acos((d * d - L1 * L1 - L2 * L2) / (2 * L1 * L2));
  const a1 = Math.atan2(dy, dx) - Math.atan2(L2 * Math.sin(a2), L1 + L2 * Math.cos(a2));
  const j1: [number, number] = [base[0] + L1 * Math.cos(a1), base[1] + L1 * Math.sin(a1)];
  const tip: [number, number] = [j1[0] + L2 * Math.cos(a1 + a2), j1[1] + L2 * Math.sin(a1 + a2)];
  // portée
  ctx.strokeStyle = ink + "22";
  ctx.setLineDash([2, 6]);
  ctx.beginPath();
  ctx.arc(base[0], base[1], L1 + L2, Math.PI, TAU);
  ctx.stroke();
  ctx.setLineDash([]);
  // trace de la cible
  ctx.strokeStyle = accent + "55";
  ctx.beginPath();
  for (let k = 0; k < 60; k++) {
    const s = t - k * 0.05;
    const px = w * 0.5 + Math.cos(s * 0.6) * L1 * 1.05, py = h * 0.42 + Math.sin(s * 1.1) * h * 0.16;
    if (k) ctx.lineTo(px, py);
    else ctx.moveTo(px, py);
  }
  ctx.stroke();
  // segments en double trait (dessin technique)
  for (const [p, q, wd] of [[base, j1, 16], [j1, tip, 12]] as [[number, number], [number, number], number][]) {
    const ang = Math.atan2(q[1] - p[1], q[0] - p[0]);
    const nx = Math.sin(ang) * wd / 2, ny = -Math.cos(ang) * wd / 2;
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(p[0] + nx, p[1] + ny);
    ctx.lineTo(q[0] + nx, q[1] + ny);
    ctx.moveTo(p[0] - nx, p[1] - ny);
    ctx.lineTo(q[0] - nx, q[1] - ny);
    ctx.stroke();
  }
  for (const [p, r] of [[base, 14], [j1, 10], [tip, 6]] as [[number, number], number][]) {
    ctx.fillStyle = "#fff";
    ctx.strokeStyle = ink;
    ctx.beginPath();
    ctx.arc(p[0], p[1], r, 0, TAU);
    ctx.fill();
    ctx.stroke();
  }
  ctx.fillStyle = ink;
  ctx.fillRect(base[0] - 40, base[1] + 12, 80, 4);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(target[0], target[1], 9, 0, TAU);
  ctx.moveTo(target[0] - 15, target[1]);
  ctx.lineTo(target[0] + 15, target[1]);
  ctx.moveTo(target[0], target[1] - 15);
  ctx.lineTo(target[0], target[1] + 15);
  ctx.stroke();
};

export const SCENES: Record<string, Draw> = {
  fondations,
  vision,
  representations,
  generatif,
  multimodal,
  rl,
  "world-models": worldModels,
  "physical-ai": physicalAi,
};

export default function ThemeScene({ id, ink, accent = "#e0662a", className = "", still = false }: { id: string; ink: string; accent?: string; className?: string; still?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = ref.current;
    const draw = SCENES[id];
    if (!cv || !draw) return;
    const ctx = cv.getContext("2d");
    if (!ctx) return;
    const css = getComputedStyle(cv);
    const resolve = (c: string) => (c.startsWith("var(") ? css.getPropertyValue(c.slice(4, -1)).trim() || "#21201c" : c);
    const inkC = resolve(ink), accentC = resolve(accent);
    let raf = 0, visible = false, w = 0, h = 0;
    const t0 = performance.now() - Math.random() * 4000;
    const size = () => {
      const r = cv.getBoundingClientRect();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      w = r.width;
      h = r.height;
      cv.width = Math.round(w * dpr);
      cv.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    const frame = (now: number) => {
      ctx.clearRect(0, 0, w, h);
      draw(ctx, w, h, (now - t0) / 1000, inkC, accentC);
      if (visible && !still && !reducedMotion()) raf = requestAnimationFrame(frame);
    };
    size();
    frame(t0 + 6500);
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      cancelAnimationFrame(raf);
      if (visible) raf = requestAnimationFrame(frame);
    });
    io.observe(cv);
    const ro = new ResizeObserver(() => {
      size();
      frame(performance.now());
    });
    ro.observe(cv);
    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      ro.disconnect();
    };
  }, [id, ink, accent, still]);
  return <canvas ref={ref} className={`theme-scene ${className}`} aria-hidden="true" />;
}
