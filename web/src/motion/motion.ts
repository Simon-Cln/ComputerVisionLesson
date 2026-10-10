// Socle de mouvement (inspiré du code de podiumautomation.com) : Lenis pour le défilement doux, piloté par le
// ticker GSAP (une seule horloge), ScrollTrigger + SplitText pour les révélations déclaratives.
//   data-reveal="lines"     titre révélé ligne par ligne (masque + montée)
//   data-reveal="block"     bloc qui monte en fondu
//   data-reveal="children"  enfants directs en cascade
//   data-clip-cover         image/fenêtre qui s'ouvre (clip-path) en entrant dans l'écran
//   data-takeover           section qui grandit (0.92 → 1) en recouvrant la précédente
//   data-parallax           léger décalage vertical au défilement
// Tout est désactivé si prefers-reduced-motion.
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";
import Lenis from "lenis";
import { useLayoutEffect, type DependencyList, type RefObject } from "react";

gsap.registerPlugin(ScrollTrigger, SplitText);

export const reducedMotion = (): boolean => {
  try {
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  } catch {
    return false;
  }
};

let lenis: Lenis | null = null;

export function startSmoothScroll(): () => void {
  if (lenis || reducedMotion()) return () => {};
  lenis = new Lenis({ lerp: 0.1, wheelMultiplier: 0.85, smoothWheel: true });
  lenis.on("scroll", ScrollTrigger.update);
  const tick = (time: number) => lenis?.raf(time * 1000);
  gsap.ticker.add(tick);
  gsap.ticker.lagSmoothing(0);
  document.fonts?.ready.then(() => ScrollTrigger.refresh());
  return () => {
    gsap.ticker.remove(tick);
    lenis?.destroy();
    lenis = null;
  };
}

/** Bloque le défilement de la page (mode Studio, panneau ouvert). */
export function lockScroll(locked: boolean) {
  if (locked) lenis?.stop();
  else lenis?.start();
  document.documentElement.classList.toggle("scroll-locked", locked);
}

export function scrollToTop(immediate = false) {
  if (lenis) lenis.scrollTo(0, { immediate });
  else window.scrollTo({ top: 0 });
}

export function onScroll(fn: (y: number, progress: number) => void): () => void {
  if (lenis) {
    const h = (l: Lenis) => fn(l.scroll, l.progress);
    lenis.on("scroll", h);
    return () => lenis?.off("scroll", h);
  }
  const h = () => {
    const max = document.documentElement.scrollHeight - window.innerHeight;
    fn(window.scrollY, max > 0 ? window.scrollY / max : 0);
  };
  window.addEventListener("scroll", h, { passive: true });
  return () => window.removeEventListener("scroll", h);
}

/** Câble les attributs data-reveal / data-clip-cover / data-takeover / data-parallax sous `root`. */
export function useReveals(root: RefObject<HTMLElement | null>, deps: DependencyList = []) {
  useLayoutEffect(() => {
    const el = root.current;
    if (!el || reducedMotion()) return;
    const splits: SplitText[] = [];
    // révélations à l'entrée dans l'écran : IntersectionObserver (insensible aux changements de mise en page,
    // ex. chapitres qui se déplient), les effets « scrub » restent sur ScrollTrigger.
    const pending = new Map<Element, () => void>();
    const io = new IntersectionObserver(
      (entries) =>
        entries.forEach((e) => {
          if (!e.isIntersecting) return;
          pending.get(e.target)?.();
          pending.delete(e.target);
          io.unobserve(e.target);
        }),
      { rootMargin: "0px 0px -8% 0px" },
    );
    const onEnter = (node: Element, run: () => void) => {
      pending.set(node, run);
      io.observe(node);
    };
    const ctx = gsap.context(() => {
      el.querySelectorAll<HTMLElement>('[data-reveal="lines"]').forEach((node) => {
        const split = new SplitText(node, { type: "lines", mask: "lines", linesClass: "reveal-line" });
        splits.push(split);
        gsap.set(split.lines, { yPercent: 110 });
        onEnter(node, () => gsap.to(split.lines, { yPercent: 0, duration: 0.95, stagger: 0.09, ease: "expo.out" }));
      });
      el.querySelectorAll<HTMLElement>('[data-reveal="block"]').forEach((node) => {
        gsap.set(node, { y: 28, opacity: 0 });
        onEnter(node, () => gsap.to(node, { y: 0, opacity: 1, duration: 0.8, ease: "power3.out" }));
      });
      el.querySelectorAll<HTMLElement>('[data-reveal="children"]').forEach((node) => {
        const kids = Array.from(node.children);
        gsap.set(kids, { y: 22, opacity: 0 });
        onEnter(node, () => gsap.to(kids, { y: 0, opacity: 1, duration: 0.6, stagger: 0.07, ease: "power3.out" }));
      });
      el.querySelectorAll<HTMLElement>("[data-clip-cover]").forEach((node) => {
        gsap.fromTo(
          node,
          { clipPath: "inset(7% 7% 7% 7% round 22px)" },
          {
            clipPath: "inset(0% 0% 0% 0% round 14px)",
            ease: "none",
            scrollTrigger: { trigger: node, start: "top bottom", end: "top 35%", scrub: true },
          },
        );
      });
      el.querySelectorAll<HTMLElement>("[data-takeover]").forEach((node) => {
        gsap.fromTo(
          node,
          { scale: 0.92, borderRadius: 28 },
          {
            scale: 1,
            borderRadius: 0,
            ease: "none",
            transformOrigin: "50% 0%",
            scrollTrigger: { trigger: node, start: "top bottom", end: "top 25%", scrub: true },
          },
        );
      });
      el.querySelectorAll<HTMLElement>("[data-parallax]").forEach((node) => {
        const d = Number(node.dataset.parallax || 40);
        gsap.fromTo(
          node,
          { y: d },
          { y: -d, ease: "none", scrollTrigger: { trigger: node, start: "top bottom", end: "bottom top", scrub: true } },
        );
      });
    }, el);
    // les effets « scrub » recalculent leurs positions quand la page change de hauteur
    let t: number | undefined;
    const ro = new ResizeObserver(() => {
      window.clearTimeout(t);
      t = window.setTimeout(() => ScrollTrigger.refresh(), 150);
    });
    ro.observe(el);
    return () => {
      window.clearTimeout(t);
      ro.disconnect();
      io.disconnect();
      ctx.revert();
      splits.forEach((s) => s.revert());
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}

export { gsap, ScrollTrigger };
