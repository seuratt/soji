"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";

const VH_PER_EXTRA_SLIDE = 80;
const STICKY_TOP_PX = 80;

export function HowItWorksCarousel({
  slides,
}: {
  slides: { title: string; body: string; visual: React.ReactNode }[];
}) {
  const tp = useTranslations("pagination");
  const wrapperRef = useRef<HTMLDivElement>(null);
  const stickyRef = useRef<HTMLDivElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  const metricsRef = useRef({ maxTranslate: 0, scrollableDistance: 1, wrapperTop: 0 });

  useLayoutEffect(() => {
    let raf = 0;

    function update() {
      const track = trackRef.current;
      if (!track) return;
      const { maxTranslate, scrollableDistance, wrapperTop } = metricsRef.current;
      const progress = Math.min(
        1,
        Math.max(0, (window.scrollY - wrapperTop) / scrollableDistance),
      );
      track.style.transform = `translateX(-${progress * maxTranslate}px)`;
      const nextIndex = Math.round(progress * (slides.length - 1));
      setIndex((prev) => (prev === nextIndex ? prev : nextIndex));
    }

    function measure() {
      const wrapper = wrapperRef.current;
      const sticky = stickyRef.current;
      const box = boxRef.current;
      const track = trackRef.current;
      if (!wrapper || !sticky || !box || !track) return;
      const scrollableDistance = Math.max(
        1,
        window.innerHeight * ((VH_PER_EXTRA_SLIDE / 100) * (slides.length - 1)),
      );
      wrapper.style.height = `${STICKY_TOP_PX + sticky.offsetHeight + scrollableDistance}px`;
      metricsRef.current = {
        maxTranslate: Math.max(0, track.scrollWidth - box.clientWidth),
        scrollableDistance,
        wrapperTop: wrapper.getBoundingClientRect().top + window.scrollY,
      };
      update();
    }

    function onScroll() {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(update);
    }

    measure();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", measure);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", measure);
      cancelAnimationFrame(raf);
    };
  }, [slides.length]);

  function goTo(i: number) {
    const clamped = Math.max(0, Math.min(slides.length - 1, i));
    const { scrollableDistance, wrapperTop } = metricsRef.current;
    const targetProgress = slides.length > 1 ? clamped / (slides.length - 1) : 0;
    window.scrollTo({ top: wrapperTop + targetProgress * scrollableDistance, behavior: "smooth" });
  }

  return (
    <div ref={wrapperRef} className="relative">
      <div
        ref={stickyRef}
        className="sticky flex flex-col justify-center"
        style={{ top: STICKY_TOP_PX, height: `calc(100svh - ${STICKY_TOP_PX}px)` }}
      >
        <div
          ref={boxRef}
          className="overflow-hidden"
          style={{
            maskImage: "linear-gradient(to right, black 0%, black 92%, transparent 100%)",
            WebkitMaskImage: "linear-gradient(to right, black 0%, black 92%, transparent 100%)",
          }}
        >
          <div ref={trackRef} className="flex gap-10 pb-2 will-change-transform">
            {slides.map((slide, i) => (
              <div key={i} className="w-[92%] shrink-0 sm:w-[90%]">
                <div className="grid gap-8 py-2 sm:grid-cols-2 sm:items-center sm:gap-12 sm:py-6">
                  <div className="order-2 sm:order-1">{slide.visual}</div>
                  <div className="order-1 sm:order-2">
                    <span className="font-display text-2xl font-semibold leading-tight text-text sm:text-3xl">
                      {slide.title}
                    </span>
                    <p className="mt-3 text-sm leading-relaxed text-text-muted sm:text-base">
                      {slide.body}
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-6 flex items-center justify-between">
          <div className="flex gap-1.5">
            {slides.map((_, i) => (
              <button
                key={i}
                type="button"
                aria-label={`Go to slide ${i + 1}`}
                onClick={() => goTo(i)}
                className={cn(
                  "h-1.5 rounded-full transition-all",
                  i === index ? "w-6 bg-accent" : "w-1.5 bg-white/15",
                )}
              />
            ))}
          </div>

          <div className="flex items-center gap-3">
            <span className="text-xs text-text-muted">
              {index + 1} / {slides.length}
            </span>
            <button
              type="button"
              aria-label={tp("previous")}
              onClick={() => goTo(index - 1)}
              disabled={index === 0}
              className="flex h-9 w-9 items-center justify-center rounded-full border border-surface-border text-text transition-colors hover:bg-surface-hover disabled:opacity-30"
            >
              <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
                <path d="M9 2L3 7l6 5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
            <button
              type="button"
              aria-label={tp("next")}
              onClick={() => goTo(index + 1)}
              disabled={index === slides.length - 1}
              className="flex h-9 w-9 items-center justify-center rounded-full border border-surface-border text-text transition-colors hover:bg-surface-hover disabled:opacity-30"
            >
              <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
                <path d="M5 2l6 5-6 5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
