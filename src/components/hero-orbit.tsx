"use client";

import { useEffect, useRef, useState } from "react";
import { Link } from "@/i18n/navigation";

const RING_BANDS = 5;
const MAX_PARTICLE_COUNT = 420;
const MIN_PARTICLE_COUNT = 150;
const AREA_PER_PARTICLE = 2200;

type Particle = {
  scatterX: number;
  scatterY: number;
  size: number;
  ringAngle: number;
  ringRadiusX: number;
  ringRadiusY: number;
  ringJitter: number;
};

function ease(t: number) {
  return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
}

function clamp01(n: number) {
  return Math.max(0, Math.min(1, n));
}

/** Where each scroll word leads on a phone, in the order of `orbitWords` (find roles, compare pay, read guides, apply). */
const WORD_LINKS = ["/jobs", "/pay-index", "/blog", "/jobs"];

const HERO_FADE_END = 0.1;
const FORM_END = 0.14;
const WORDS_END = 0.88;

export function HeroOrbit({
  eyebrow,
  title,
  subtitle,
  searchAction,
  searchPlaceholder,
  searchButton,
  stats,
  statsNote,
  shortcuts = [],
  words,
  exitTitle,
}: {
  eyebrow: string;
  title: string;
  subtitle: string;
  searchAction: string;
  searchPlaceholder: string;
  searchButton: string;
  stats: { value: string; label: string }[];
  /** One line under the figures (Onda 2: "Updated DD/MM HH:MM" of the daily summary). */
  statsNote?: string;
  /** Links to the biggest fields, under the search box. */
  shortcuts?: { href: string; label: string }[];
  words: string[];
  exitTitle: string;
}) {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const progressRef = useRef(0);
  const [heroStyle, setHeroStyle] = useState({ opacity: 1, y: 0, scale: 1, pointer: true });
  const [wordState, setWordState] = useState({ current: 0, next: 0, mix: 0, visible: false });

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrapper = wrapperRef.current;
    if (!canvas || !wrapper) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // On a phone the hero is a plain screen (no sticky scroll, no particles): see the stacked layout below.
    if (window.matchMedia("(max-width: 639px)").matches) return;

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let width = 0;
    let height = 0;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    let particles: Particle[] = [];
    let cx = 0;
    let cy = 0;

    function layout() {
      width = window.innerWidth;
      height = canvas!.parentElement?.clientHeight || window.innerHeight;
      canvas!.width = width * dpr;
      canvas!.height = height * dpr;
      canvas!.style.width = `${width}px`;
      canvas!.style.height = `${height}px`;
      ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);

      cx = width / 2;
      cy = height * 0.5;
      const baseR = Math.min(width, height) * 0.24;

      const particleCount = Math.max(
        MIN_PARTICLE_COUNT,
        Math.min(MAX_PARTICLE_COUNT, Math.round((width * height) / AREA_PER_PARTICLE)),
      );

      particles = Array.from({ length: particleCount }, (_, i) => {
        const band = i % RING_BANDS;
        const withinBand = Math.floor(i / RING_BANDS);
        const perBand = Math.ceil(particleCount / RING_BANDS);
        const angle = (withinBand / perBand) * Math.PI * 2 + band * 0.35;

        return {
          scatterX: Math.random() * width,
          scatterY: Math.random() * height,
          size: 0.5 + Math.random() * 1.2,
          ringAngle: angle + (Math.random() - 0.5) * 0.12,
          ringRadiusX: baseR + band * 15 + (Math.random() - 0.5) * 6,
          ringRadiusY: (baseR + band * 15) * 0.34,
          ringJitter: Math.random() * Math.PI * 2,
        };
      });
    }

    layout();
    window.addEventListener("resize", layout);

    function onScroll() {
      const rect = wrapper!.getBoundingClientRect();
      const total = wrapper!.offsetHeight - height;
      const scrolled = -rect.top;
      const p = total > 0 ? clamp01(scrolled / total) : 0;
      progressRef.current = p;

      const heroProgress = ease(clamp01(p / HERO_FADE_END));
      setHeroStyle({
        opacity: 1 - heroProgress,
        y: -heroProgress * 40,
        scale: 1 - heroProgress * 0.06,
        pointer: heroProgress < 0.4,
      });

      const wordsVisible = p > FORM_END * 0.7 && p < WORDS_END + 0.04;
      if (wordsVisible && words.length > 0) {
        const local = clamp01((p - FORM_END) / (WORDS_END - FORM_END));
        const seg = 1 / words.length;
        const raw = local / seg;
        const current = Math.min(words.length - 1, Math.floor(raw));
        const frac = raw - current;
        const next = Math.min(words.length - 1, current + 1);
        const mix = frac > 0.82 ? (frac - 0.82) / 0.18 : 0;
        setWordState({ current, next, mix, visible: true });
      } else {
        setWordState((s) => ({ ...s, visible: false }));
      }
    }
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();

    let raf = 0;
    let rotation = 0;

    function draw(time: number) {
      if (!ctx) return;
      const t = time * 0.001;
      const p = progressRef.current;

      const formProgress = ease(clamp01(p / FORM_END));
      const exitLocal = clamp01((p - WORDS_END) / (1 - WORDS_END));
      const fadeOutOld = 1 - ease(clamp01((p - WORDS_END) / 0.1));
      const revealFade = exitLocal <= 0 ? 0 : 1 - ease(clamp01((exitLocal - 0.6) / 0.35));
      const combinedFade = Math.max(fadeOutOld, revealFade);

      rotation += 0.0011;

      ctx.clearRect(0, 0, width, height);

      let exitFontPx = 0;
      if (exitLocal > 0) {
        const exitScale = 7 - ease(exitLocal) * 6.5;
        exitFontPx = Math.min(width, height) * 0.16 * exitScale;

        const maxTextWidth = width * 0.86;
        ctx.font = `700 ${exitFontPx}px Inter, Arial, sans-serif`;
        const measuredWidth = ctx.measureText(exitTitle).width;
        if (measuredWidth > maxTextWidth) {
          exitFontPx *= maxTextWidth / measuredWidth;
        }
      }

      for (const particle of particles) {
        const wobbleX = Math.sin(t * 0.2 + particle.ringJitter) * 8;
        const wobbleY = Math.cos(t * 0.16 + particle.ringJitter) * 8;
        const idleX = particle.scatterX + wobbleX;
        const idleY = particle.scatterY + wobbleY;

        const angle = particle.ringAngle + rotation;
        const jitterX = Math.sin(t * 0.6 + particle.ringJitter) * 2.5;
        const jitterY = Math.cos(t * 0.6 + particle.ringJitter) * 2.5;
        const ringX = cx + Math.cos(angle) * particle.ringRadiusX + jitterX;
        const ringY = cy + Math.sin(angle) * particle.ringRadiusY + jitterY;

        const x = idleX + (ringX - idleX) * formProgress;
        const y = idleY + (ringY - idleY) * formProgress;

        const ringDepth = Math.sin(angle) * 0.5 + 0.5;
        const alpha =
          (0.2 + ringDepth * 0.6) * formProgress * combinedFade + 0.15 * (1 - formProgress);
        const size = particle.size * (0.7 + ringDepth * 0.6);

        ctx.beginPath();
        ctx.arc(x, y, size, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(255,255,255,${Math.max(0, alpha)})`;
        ctx.fill();
      }

      if (exitLocal > 0) {
        ctx.save();
        ctx.globalCompositeOperation = "destination-in";
        ctx.font = `700 ${exitFontPx}px Inter, Arial, sans-serif`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillStyle = "#fff";
        ctx.fillText(exitTitle, cx, cy);
        ctx.restore();

        const backdropOpacity =
          ease(clamp01(exitLocal / 0.35)) * (1 - ease(clamp01((exitLocal - 0.82) / 0.18)));
        ctx.save();
        ctx.globalCompositeOperation = "destination-over";
        ctx.fillStyle = `rgba(8, 9, 15, ${backdropOpacity})`;
        ctx.fillRect(0, 0, width, height);
        ctx.restore();

        const whiteAlpha = ease(clamp01((exitLocal - 0.55) / 0.3));
        if (whiteAlpha > 0.01) {
          ctx.font = `700 ${exitFontPx}px Inter, Arial, sans-serif`;
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillStyle = `rgba(255, 255, 255, ${whiteAlpha})`;
          ctx.fillText(exitTitle, cx, cy);
        }
      }

      if (isVisible && !document.hidden) raf = requestAnimationFrame(draw);
    }

    let isVisible = true;
    function start() {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(draw);
    }

    if (reduceMotion) {
      draw(0);
    } else {
      raf = requestAnimationFrame(draw);
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        isVisible = entry.isIntersecting;
        if (isVisible && !document.hidden) start();
        else cancelAnimationFrame(raf);
      },
      { threshold: 0 },
    );
    if (wrapper) observer.observe(wrapper);

    function handleVisibility() {
      if (document.hidden) cancelAnimationFrame(raf);
      else if (isVisible) start();
    }
    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      window.removeEventListener("resize", layout);
      window.removeEventListener("scroll", onScroll);
      document.removeEventListener("visibilitychange", handleVisibility);
      observer.disconnect();
      cancelAnimationFrame(raf);
    };
  }, [words.length, exitTitle]);

  return (
    <div ref={wrapperRef} className="relative sm:h-[340svh]">
      <div className="sm:sticky sm:top-0 sm:h-svh sm:overflow-hidden">
        <canvas ref={canvasRef} className="absolute inset-0 hidden sm:block" />

        <div
          className="relative flex items-center justify-center px-5 py-16 sm:absolute sm:inset-0 sm:px-6 sm:py-0"
          style={{
            opacity: heroStyle.opacity,
            transform: `translateY(${heroStyle.y}px) scale(${heroStyle.scale})`,
            pointerEvents: heroStyle.pointer ? "auto" : "none",
          }}
        >
          <div className="mx-auto max-w-3xl text-center">
            <span className="inline-flex items-center rounded-full border border-line px-3 py-1 text-xs font-medium tracking-wide text-text-muted">
              {eyebrow}
            </span>
            <h1 className="font-display mt-6 text-4xl font-semibold leading-[1.08] text-text sm:text-6xl">
              {title}
            </h1>
            <p className="mx-auto mt-5 max-w-xl text-base leading-relaxed text-text-muted sm:text-lg">
              {subtitle}
            </p>

            <form
              action={searchAction}
              className="mx-auto mt-9 flex max-w-xl flex-col gap-2.5 sm:flex-row"
            >
              <input
                type="text"
                name="q"
                placeholder={searchPlaceholder}
                className="w-full rounded-full border border-line bg-white/[0.03] px-5 py-3.5 text-sm text-text placeholder:text-text-muted focus:border-accent/60 focus:outline-none"
              />
              <button
                type="submit"
                className="shrink-0 rounded-full bg-accent-button px-6 py-3.5 text-sm font-semibold text-white transition-colors hover:opacity-90"
              >
                {searchButton}
              </button>
            </form>

            {shortcuts.length > 0 && (
              <div className="mx-auto mt-4 flex max-w-xl flex-wrap justify-center gap-2">
                {shortcuts.map((s) => (
                  <Link
                    key={s.href}
                    href={s.href}
                    className="rounded-full border border-line px-3 py-1.5 text-xs font-medium text-text-muted transition-colors hover:border-accent/60 hover:text-text"
                  >
                    {s.label}
                  </Link>
                ))}
              </div>
            )}

            <div className={`mx-auto mt-12 grid gap-4 border-t border-line pt-8 ${stats.length === 4 ? "max-w-2xl grid-cols-2 sm:grid-cols-4" : "max-w-lg grid-cols-3"}`}>
              {stats.map((s) => (
                <div key={s.label}>
                  <div className="font-display text-xl font-semibold text-text sm:text-2xl">
                    {s.value}
                  </div>
                  <div className="mt-1 text-xs text-text-muted">{s.label}</div>
                </div>
              ))}
            </div>
            {statsNote && <p className="mt-4 text-xs text-text-muted">{statsNote}</p>}

            {words.length > 0 && (
              <div className="mx-auto mt-10 grid max-w-lg grid-cols-2 gap-3 sm:hidden">
                {words.map((w, i) => (
                  <Link
                    key={w}
                    href={WORD_LINKS[i] ?? "/jobs"}
                    className="rounded-2xl border border-line bg-white/[0.03] px-4 py-4 text-sm font-medium text-text"
                  >
                    {w} →
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>

        {wordState.visible && (
          <div className="absolute inset-0 px-6">
            <span
              className="absolute inset-0 flex items-center justify-center whitespace-nowrap text-xl font-medium text-text sm:text-3xl"
              style={{ opacity: 1 - wordState.mix }}
            >
              {words[wordState.current]}
            </span>
            <span
              className="absolute inset-0 flex items-center justify-center whitespace-nowrap text-xl font-medium text-text sm:text-3xl"
              style={{ opacity: wordState.mix }}
            >
              {words[wordState.next]}
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
