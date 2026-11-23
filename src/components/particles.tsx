"use client";

import { useEffect, useRef } from "react";

const AREA_PER_PARTICLE = 9000;
const MAX_PARTICLES = 260;

type Star = {
  x: number;
  y: number;
  size: number;
  depth: number;
  wanderSpeed: number;
  wanderPhase: number;
  wanderAmp: number;
};

export function Particles() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const motionPreference = window.matchMedia("(prefers-reduced-motion: reduce)");
    let raf: number | null = null;
    let disposed = false;

    let width = 0;
    let height = 0;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    let stars: Star[] = [];

    function layout() {
      width = window.innerWidth;
      height = window.innerHeight;
      canvas!.width = width * dpr;
      canvas!.height = height * dpr;
      canvas!.style.width = `${width}px`;
      canvas!.style.height = `${height}px`;
      ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);

      const count = Math.min(MAX_PARTICLES, Math.round((width * height) / AREA_PER_PARTICLE));
      stars = Array.from({ length: count }, () => {
        const depth = Math.random();
        return {
          x: Math.random() * width,
          y: Math.random() * height,
          size: 0.4 + depth * 1.2,
          depth,
          wanderSpeed: 0.18 + Math.random() * 0.32,
          wanderPhase: Math.random() * Math.PI * 2,
          wanderAmp: 14 + Math.random() * 26,
        };
      });
      syncMotion();
    }

    // Painting is separate from scheduling: a reduced-motion render must never start a loop.
    function draw(time: number) {
      if (!ctx) return;
      const t = time * 0.001;
      ctx.clearRect(0, 0, width, height);
      for (const s of stars) {
        const x = s.x + Math.sin(t * s.wanderSpeed + s.wanderPhase) * s.wanderAmp;
        const y = s.y + Math.cos(t * s.wanderSpeed * 0.8 + s.wanderPhase) * s.wanderAmp;
        ctx.beginPath();
        ctx.arc(x, y, s.size, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(255,255,255,${0.2 + s.depth * 0.5})`;
        ctx.fill();
      }
    }

    function schedule() {
      if (raf === null && !disposed && !document.hidden && !motionPreference.matches) {
        raf = requestAnimationFrame(tick);
      }
    }

    function tick(time: number) {
      raf = null;
      if (disposed || document.hidden || motionPreference.matches) return;
      draw(time);
      schedule();
    }

    function syncMotion() {
      if (raf !== null) cancelAnimationFrame(raf);
      raf = null;
      if (disposed || document.hidden) return;
      draw(motionPreference.matches ? 0 : performance.now());
      schedule();
    }

    layout();
    window.addEventListener("resize", layout);
    document.addEventListener("visibilitychange", syncMotion);
    motionPreference.addEventListener("change", syncMotion);

    return () => {
      disposed = true;
      window.removeEventListener("resize", layout);
      document.removeEventListener("visibilitychange", syncMotion);
      motionPreference.removeEventListener("change", syncMotion);
      if (raf !== null) cancelAnimationFrame(raf);
      raf = null;
    };
  }, []);

  return (
    <div className="particle-field" aria-hidden>
      <div className="particle-glow particle-glow--a" />
      <div className="particle-glow particle-glow--b" />
      <canvas ref={canvasRef} className="absolute inset-0" />
    </div>
  );
}
