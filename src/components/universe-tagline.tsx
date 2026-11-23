"use client";

import { useEffect, useRef } from "react";

const PARTICLE_COUNT = 900;

type Particle = {
  x: number;
  y: number;
  size: number;
  depth: number;
  wanderSpeed: number;
  wanderPhase: number;
  wanderAmp: number;
};

export function UniverseTagline({ text }: { text: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let width = 0;
    let height = 0;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    let particles: Particle[] = [];

    function layout() {
      const rect = canvas!.parentElement!.getBoundingClientRect();
      width = rect.width;
      height = rect.height;
      canvas!.width = width * dpr;
      canvas!.height = height * dpr;
      canvas!.style.width = `${width}px`;
      canvas!.style.height = `${height}px`;
      ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);

      const clusterCx = width * 0.72;
      const clusterCy = height * 0.5;
      const spreadX = width * 0.46;
      const spreadY = height * 0.62;

      function softRandom() {
        return (Math.random() + Math.random() + Math.random()) / 3;
      }

      particles = Array.from({ length: PARTICLE_COUNT }, () => {
        const angle = Math.random() * Math.PI * 2;
        const radius = softRandom();
        const depth = Math.random();

        return {
          x: clusterCx + Math.cos(angle) * radius * spreadX,
          y: clusterCy + Math.sin(angle) * radius * spreadY,
          size: 0.4 + depth * 1.3,
          depth,
          wanderSpeed: 0.08 + Math.random() * 0.18,
          wanderPhase: Math.random() * Math.PI * 2,
          wanderAmp: 3 + Math.random() * 8,
        };
      });
    }

    layout();
    window.addEventListener("resize", layout);

    let raf = 0;
    let isVisible = false;

    function draw(time: number) {
      if (!ctx) return;
      const t = time * 0.001;
      ctx.clearRect(0, 0, width, height);
      for (const p of particles) {
        const x = p.x + Math.sin(t * p.wanderSpeed + p.wanderPhase) * p.wanderAmp;
        const y = p.y + Math.cos(t * p.wanderSpeed * 0.8 + p.wanderPhase) * p.wanderAmp;
        ctx.beginPath();
        ctx.arc(x, y, p.size, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(255,255,255,${0.15 + p.depth * 0.55})`;
        ctx.fill();
      }
      if (isVisible && !document.hidden) raf = requestAnimationFrame(draw);
    }

    function start() {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(draw);
    }

    if (reduceMotion) {
      draw(0);
    } else {
      const observer = new IntersectionObserver(
        ([entry]) => {
          isVisible = entry.isIntersecting;
          if (isVisible && !document.hidden) start();
          else cancelAnimationFrame(raf);
        },
        { threshold: 0 },
      );
      observer.observe(canvas);

      const handleVisibility = () => {
        if (document.hidden) cancelAnimationFrame(raf);
        else if (isVisible) start();
      };
      document.addEventListener("visibilitychange", handleVisibility);

      return () => {
        window.removeEventListener("resize", layout);
        document.removeEventListener("visibilitychange", handleVisibility);
        observer.disconnect();
        cancelAnimationFrame(raf);
      };
    }

    return () => {
      window.removeEventListener("resize", layout);
      cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <div className="relative h-[420px] overflow-hidden sm:h-[520px]">
      <canvas ref={canvasRef} className="absolute inset-0" />
      <div className="absolute inset-0 flex items-center px-8 sm:px-14">
        <p className="font-display max-w-sm text-2xl font-semibold leading-snug text-text sm:max-w-md sm:text-4xl">
          {text}
        </p>
      </div>
    </div>
  );
}
