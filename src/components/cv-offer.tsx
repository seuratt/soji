"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { Check, X } from "lucide-react";
import { markCvOffer } from "@/app/actions/cv-review";
import { track } from "@/lib/track";
import { CampaignNote, CampaignPrice, type CampaignView } from "@/components/cv-campaign";

export type OfferLabels = {
  /** Campaign SOJICV: the price shows the struck base, the price with the code and the condition. */
  campaign?: CampaignView;
  title: string;
  lead: string;
  bullets: string[];
  delivery: string;
  price: string;
  priceNote: string;
  priceFor: string;
  soon: string;
  soonBadge: string;
  cta: string;
  thanks: string;
  noPromise: string;
  bar: string;
  peekLead: string;
  peekMore: string;
  recip: string;
  barCta: string;
  barDismiss: string;
  /** Set when payments are on: the button goes to checkout and the honest extras below may show. Each one only exists when its condition is true on the server. */
  checkoutHref?: string;
  strike?: string;
  deadline?: string;
  scarcity?: string;
  proof?: string;
  refund?: string;
  oneTime?: string;
};

const BUTTON = "inline-flex items-center justify-center rounded-full bg-accent-button px-5 py-3 text-sm font-semibold text-white transition-colors hover:opacity-90 disabled:opacity-60";

/** Offer for CV Rebuild. Honest "coming soon" state: shows the planned price and charges nothing. */
export function OfferCard({ token, labels, placement, id, tier = 1, position }: { token: string; labels: OfferLabels; placement: "card" | "side"; id?: string; tier?: 1 | 2; position?: number }) {
  const ref = useRef<HTMLElement>(null);
  const [done, setDone] = useState(false);
  const [, start] = useTransition();

  // Counts a view only when the card has been on screen for a second.
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const io = new IntersectionObserver(
      ([e]) => {
        clearTimeout(timer);
        if (e.isIntersecting && e.intersectionRatio >= 0.5) {
          timer = setTimeout(() => {
            track("cv_offer_view", { placement, tier: "planned", level: tier });
            void markCvOffer(token, "view");
            io.disconnect();
          }, 1000);
        }
      },
      { threshold: [0.5] },
    );
    io.observe(el);
    return () => {
      clearTimeout(timer);
      io.disconnect();
    };
  }, [token, placement, tier]);

  const paid = !!labels.checkoutHref;
  const click = () => {
    track("tier_click", { tier, position: position ?? 0, paid_enabled: paid });
    track("cv_offer_click", { placement, tier: paid ? "paid" : "planned", paid_enabled: paid, level: tier });
    track("cv_unlock_cta_click", { tier: paid ? "paid" : "planned" }); // keeps the Phase 1 gate metric
    if (!paid) setDone(true);
    start(() => void markCvOffer(token, "click"));
  };

  return (
    <section ref={ref} id={id} aria-labelledby={`offer-title-${placement}-${tier}`} className="flex flex-col rounded-2xl border border-surface-border bg-surface p-6">
      <div className="flex items-center justify-between gap-3">
        <h2 id={`offer-title-${placement}-${tier}`} className="font-display text-xl font-semibold text-text">
          {labels.title}
        </h2>
        {!paid && <span className="rounded-full border border-line px-2.5 py-1 text-xs font-semibold text-text-muted">{labels.soonBadge}</span>}
      </div>
      {labels.lead && <p className="mt-2 text-sm text-text-muted">{labels.lead}</p>}
      {labels.recip && <p className="mt-1 text-xs text-text-muted">{labels.recip}</p>}
      <ul className="mt-4 space-y-2 text-sm text-text">
        {labels.bullets.map((b) => (
          <li key={b} className="flex items-start gap-2">
            <Check className="mt-0.5 size-4 shrink-0 text-accent-strong" aria-hidden />
            <span>{b}</span>
          </li>
        ))}
      </ul>
      {labels.delivery && <p className="mt-3 text-xs text-text-muted">{labels.delivery}</p>}
      <p className="mt-auto flex flex-wrap items-baseline gap-x-2 pt-5">
        {labels.campaign ? <CampaignPrice view={labels.campaign} /> : <span className="font-display text-3xl font-semibold text-text">{labels.price}</span>}
        {!labels.campaign && labels.strike && <s className="text-sm text-text-muted">{labels.strike}</s>}
        <span className="text-sm text-text-muted">{labels.priceNote}</span>
      </p>
      <p className="mt-1 text-xs text-text-muted">{labels.priceFor}</p>
      {labels.campaign && <CampaignNote labels={labels.campaign.labels} />}
      {labels.oneTime && <p className="mt-1 text-xs text-text-muted">{labels.oneTime}</p>}
      {labels.deadline && <p className="mt-1 text-xs font-medium text-text">{labels.deadline}</p>}
      {labels.scarcity && <p className="mt-1 text-xs font-medium text-text">{labels.scarcity}</p>}
      {!paid && <p className="mt-3 text-sm text-text-muted">{labels.soon}</p>}
      {done ? (
        <p role="status" className="mt-4 text-sm font-medium text-text">
          {labels.thanks}
        </p>
      ) : paid ? (
        <a href={labels.checkoutHref} onClick={click} className={`mt-4 w-full ${BUTTON}`}>
          {labels.cta}
        </a>
      ) : (
        <button type="button" onClick={click} className={`mt-4 w-full ${BUTTON}`}>
          {labels.cta}
        </button>
      )}
      {paid && labels.refund && <p className="mt-3 text-xs text-text-muted">{labels.refund}</p>}
      {labels.proof && <p className="mt-2 text-xs text-text-muted">{labels.proof}</p>}
      {labels.noPromise && <p className="mt-4 text-xs leading-relaxed text-text-muted">{labels.noPromise}</p>}
    </section>
  );
}

/**
 * Compact pointer to the two packs ("From €9 · roles included"). It never picks a pack for the person (spec 18.10 D-35):
 * the link goes to the two cards, not to a checkout.
 */
export function TierPeek({ token, text, more, id, title }: { token: string; text: string; more: string; id: string; title: string }) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const io = new IntersectionObserver(
      ([e]) => {
        clearTimeout(timer);
        if (e.isIntersecting) {
          timer = setTimeout(() => {
            const depth = Math.round(((el.getBoundingClientRect().top + window.scrollY) / window.innerHeight) * 10) / 10;
            track("cv_offer_peek_view", { depth_vh: depth, id });
            void markCvOffer(token, "view");
            io.disconnect();
          }, 1000);
        }
      },
      { threshold: [0.6] },
    );
    io.observe(el);
    return () => {
      clearTimeout(timer);
      io.disconnect();
    };
  }, [token, id]);
  return (
    <aside ref={ref} id={id} aria-label={title} className="rounded-2xl border border-accent/30 bg-accent-soft p-4">
      <p className="font-semibold text-text">{text}</p>
      <a href="#cv-tiers" onClick={() => track("cv_offer_see_more", { id })} className={`mt-3 ${BUTTON}`}>
        {more}
      </a>
    </aside>
  );
}

/** Compact offer inside the reading flow, right after the proof (teaser). Not a modal: it covers nothing. */
export function OfferPeek({ token, labels, id }: { token: string; labels: OfferLabels; id: string }) {
  const ref = useRef<HTMLElement>(null);
  const [done, setDone] = useState(false);
  const [, start] = useTransition();

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const io = new IntersectionObserver(
      ([e]) => {
        clearTimeout(timer);
        if (e.isIntersecting) {
          timer = setTimeout(() => {
            // depth from the top of the page, in screens, so "not too early" can be checked with data
            const depth = Math.round(((el.getBoundingClientRect().top + window.scrollY) / window.innerHeight) * 10) / 10;
            track("cv_offer_peek_view", { depth_vh: depth });
            track("cv_offer_view", { placement: "peek", tier: labels.checkoutHref ? "paid" : "planned" });
            void markCvOffer(token, "view");
            io.disconnect();
          }, 1000);
        }
      },
      { threshold: [0.6] },
    );
    io.observe(el);
    return () => {
      clearTimeout(timer);
      io.disconnect();
    };
  }, [token, labels.checkoutHref]);

  return (
    <aside ref={ref} id={id} aria-label={labels.title} className="rounded-2xl border border-accent/30 bg-accent-soft p-4">
      <p className="text-sm font-medium text-text">{labels.peekLead}</p>
      <p className="mt-1 flex flex-wrap items-baseline gap-x-2">
        <span className="font-semibold text-text">{labels.title}</span>
        {labels.campaign ? <CampaignPrice view={labels.campaign} size="md" /> : <span className="font-display text-lg font-semibold text-text">{labels.price}</span>}
        <span className="text-xs text-text-muted">{labels.priceNote}</span>
      </p>
      {done ? (
        <p role="status" className="mt-3 text-sm font-medium text-text">
          {labels.thanks}
        </p>
      ) : (
        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1">
          {(() => {
            const paid = !!labels.checkoutHref;
            const onClick = () => {
              track("cv_offer_peek_click");
              track("cv_offer_click", { placement: "peek", tier: paid ? "paid" : "planned", paid_enabled: paid });
              track("cv_unlock_cta_click", { tier: paid ? "paid" : "planned" });
              if (!paid) setDone(true);
              start(() => void markCvOffer(token, "click"));
            };
            return paid ? (
              <a href={labels.checkoutHref} onClick={onClick} className={BUTTON}>
                {labels.cta}
              </a>
            ) : (
              <button type="button" onClick={onClick} className={BUTTON}>
                {labels.cta}
              </button>
            );
          })()}
          <a
            href="#cv-offer-inline"
            onClick={() => track("cv_offer_see_more")}
            className="inline-flex min-h-11 items-center text-sm font-medium text-accent-strong underline"
          >
            {labels.peekMore}
          </a>
        </div>
      )}
    </aside>
  );
}

/**
 * Bottom bar (mobile). Shown only after the proof block has been on screen for a second, and only while neither the peek nor the
 * full offer is visible, so there is never more than one primary offer button on screen. Dismissed for the whole visit.
 */
export function OfferBar({ labels, seenId, hideIds, href }: { labels: OfferLabels; seenId: string; hideIds: string[]; href?: string }) {
  const [show, setShow] = useState(false);

  useEffect(() => {
    try {
      if (window.sessionStorage.getItem("soji-cv-offer-bar-dismissed")) return;
    } catch {
      /* storage unavailable: still show */
    }
    const seenEl = document.getElementById(seenId);
    const hideEls = hideIds.map((i) => document.getElementById(i)).filter((x): x is HTMLElement => !!x);
    if (!seenEl) return;
    const state = { seen: false, hidden: new Set<string>() };
    const update = () => setShow(state.seen && state.hidden.size === 0);
    let timer: ReturnType<typeof setTimeout> | undefined;
    const seenIo = new IntersectionObserver(([e]) => {
      if (state.seen) return;
      clearTimeout(timer);
      if (e.isIntersecting) {
        timer = setTimeout(() => {
          state.seen = true;
          update();
        }, 1000);
      }
    });
    const hideIo = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (e.isIntersecting) state.hidden.add(e.target.id);
        else state.hidden.delete(e.target.id);
      }
      update();
    });
    seenIo.observe(seenEl);
    hideEls.forEach((el) => hideIo.observe(el));
    return () => {
      clearTimeout(timer);
      seenIo.disconnect();
      hideIo.disconnect();
    };
  }, [seenId, hideIds]);

  if (!show) return null;
  const dismiss = () => {
    setShow(false);
    track("cv_offer_bar_dismiss");
    try {
      window.sessionStorage.setItem("soji-cv-offer-bar-dismissed", "1");
    } catch {
      /* ignore */
    }
  };
  return (
    <aside
      role="region"
      aria-label={labels.title}
      className="fixed inset-x-0 z-30 border-t border-surface-border bg-paper-soft/95 px-4 py-2 backdrop-blur-md lg:hidden"
      style={{ bottom: "var(--cookie-banner-h, 0px)", paddingBottom: "max(0.5rem, env(safe-area-inset-bottom))" }}
    >
      <div className="mx-auto flex max-w-3xl items-center justify-between gap-3">
        <p className="text-sm font-semibold text-text">{labels.bar}</p>
        <div className="flex items-center gap-1">
          <a
            href={href ?? labels.checkoutHref ?? "#cv-offer-inline"}
            onClick={() => track("cv_offer_click", { placement: "bar", tier: labels.checkoutHref ? "paid" : "planned", paid_enabled: !!labels.checkoutHref })}
            className={`${BUTTON} !py-2.5`}
          >
            {labels.barCta}
          </a>
          <button type="button" onClick={dismiss} aria-label={labels.barDismiss} className="flex size-11 items-center justify-center rounded-full text-text-muted hover:text-text">
            <X className="size-4" aria-hidden />
          </button>
        </div>
      </div>
    </aside>
  );
}

/** Counts a view once the element has been half on screen for a second. */
function useOfferView(token: string, extra: Record<string, unknown>) {
  const ref = useRef<HTMLElement>(null);
  const key = JSON.stringify(extra);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const io = new IntersectionObserver(
      ([e]) => {
        clearTimeout(timer);
        if (e.isIntersecting) {
          timer = setTimeout(() => {
            track("cv_offer_view", JSON.parse(key));
            void markCvOffer(token, "view");
            io.disconnect();
          }, 1000);
        }
      },
      { threshold: [0.5] },
    );
    io.observe(el);
    return () => {
      clearTimeout(timer);
      io.disconnect();
    };
  }, [token, key]);
  return ref;
}

export type PlanLabels = {
  campaign?: CampaignView;
  title: string;
  /** Price, big and in the same place on every card (€0 · €9 · €15). */
  price: string;
  priceFor?: string;
  /** "Coming soon · waiting list open", or nothing when the plan can be bought. */
  status?: string;
  delivery: string;
  /** "Everything in CV Rebuild, plus:" above the extra items. */
  base?: string;
  items: string[];
  /** Items this plan adds over the previous one, marked with +. */
  plus?: string[];
  note?: string;
  /** Why this plan is recommended, from the person's own data ("because 11 SOJI roles already match you"). */
  why?: string;
  recommendedLabel?: string;
  checkoutHref?: string;
  cta?: string;
  notify?: string;
  notifyDone?: string;
  /** Free: what the person already has, no button. */
  ownLabel?: string;
};

/**
 * One plan in the comparison. Fixed rows on desktop (title, price, status, benefits, note, action) so prices and buttons line
 * up across the three cards. The recommended plan is lighter, slightly larger and has the filled button; nothing is pre-selected.
 */
export function PlanCard({ token, tier, labels, recommended, position, className = "" }: { token: string; tier: 0 | 1 | 2; labels: PlanLabels; recommended: boolean; position: number; className?: string }) {
  const ref = useOfferView(token, { placement: "plans", level: tier, recommended });
  const [done, setDone] = useState(false);
  const [, start] = useTransition();
  const click = (paid: boolean) => {
    track("tier_click", { tier, position, paid_enabled: paid, recommended });
    track("cv_offer_click", { placement: "plans", tier: paid ? "paid" : "planned", paid_enabled: paid, level: tier, recommended });
    track("plan_select", { plan: tier === 0 ? "free" : tier === 1 ? "rebuild" : "market_match", recommended });
    if (!paid) setDone(true);
    start(() => void markCvOffer(token, "click", tier === 0 ? undefined : tier, recommended ? "plans_recommended" : "plans"));
  };
  return (
    <section
      ref={ref}
      aria-labelledby={`plan-${tier}`}
      className={`flex flex-col rounded-3xl p-6 lg:row-span-6 lg:grid lg:grid-rows-subgrid lg:gap-0 ${recommended ? "bg-accent-soft ring-2 ring-accent-strong/60 lg:-my-3 lg:py-9" : "bg-surface"} ${className}`}
    >
      <div>
        {recommended && labels.recommendedLabel && (
          <p className="mb-2 inline-flex rounded-full bg-accent-button px-3 py-1 text-[13px] font-semibold text-white">{labels.recommendedLabel}</p>
        )}
        <h3 id={`plan-${tier}`} className="font-display text-xl font-semibold text-text">{labels.title}</h3>
        {recommended && labels.why && <p className="mt-1 text-[13px] text-text-muted">{labels.why}</p>}
      </div>
      <div className="mt-3">
        {labels.campaign ? <CampaignPrice view={labels.campaign} /> : <p className="font-display text-4xl font-semibold text-text">{labels.price}</p>}
        {labels.campaign && <CampaignNote labels={labels.campaign.labels} />}
        {labels.priceFor && <p className="mt-0.5 text-[13px] text-text-muted">{labels.priceFor}</p>}
      </div>
      <p className="mt-2 text-[13px] font-medium text-text">
        {labels.status ? <span className="text-accent-strong">{labels.status}</span> : null}
        {labels.status ? <span className="text-text-muted"> · </span> : null}
        <span className="text-text-muted">{labels.delivery}</span>
      </p>
      <div className="mt-4">
        {labels.base && <p className="mb-2 text-[15px] text-text-muted">{labels.base}</p>}
        <ul className="space-y-2.5 text-base text-text">
          {labels.items.map((b) => (
            <li key={b} className="flex items-start gap-2">
              <Check className="mt-1 size-4 shrink-0 text-accent-strong" aria-hidden />
              <span>{b}</span>
            </li>
          ))}
          {labels.plus?.map((b) => (
            <li key={b} className="flex items-start gap-2 font-medium">
              <span aria-hidden className="mt-px w-4 shrink-0 text-center font-semibold text-accent-strong">+</span>
              <span>{b}</span>
            </li>
          ))}
        </ul>
      </div>
      <p className="mt-4 text-[13px] text-text-muted">{labels.note}</p>
      <div className="mt-5 self-end">
        {labels.ownLabel ? (
          <p className="inline-flex w-full items-center justify-center rounded-full bg-white/[0.06] px-5 py-3 text-base font-medium text-text-muted">{labels.ownLabel}</p>
        ) : labels.checkoutHref && labels.cta ? (
          <a href={labels.checkoutHref} onClick={() => click(true)} className={`w-full ${BUTTON} !text-base`}>
            {labels.cta}
          </a>
        ) : !labels.notify ? null : done ? (
          <p role="status" className="text-base font-medium text-text">{labels.notifyDone}</p>
        ) : (
          <button
            type="button"
            onClick={() => click(false)}
            className={
              recommended
                ? "inline-flex w-full items-center justify-center rounded-full bg-accent-button px-5 py-3 text-base font-semibold text-white hover:opacity-90"
                : "inline-flex w-full items-center justify-center rounded-full border border-accent-strong px-5 py-3 text-base font-semibold text-accent-strong hover:bg-accent-soft"
            }
          >
            {labels.notify}
          </button>
        )}
      </div>
    </section>
  );
}

/**
 * Side card on desktop (designer doc R-04): the one contextual action. With payments on it goes to checkout; until then it says
 * the packs are coming and lets the person ask to be told, with no price on the button. It sits in the top part of the page only,
 * so it is gone by the time the plans are on screen.
 */
export function SideCta({ token, title, body, cta, href, notify, notifyDone }: { token: string; title: string; body: string; cta?: string; href?: string; notify?: string; notifyDone?: string }) {
  const ref = useOfferView(token, { placement: "side" });
  const [done, setDone] = useState(false);
  const [, start] = useTransition();
  return (
    <aside ref={ref} aria-label={title} className="rounded-3xl bg-surface p-5">
      <p className="font-display text-lg font-semibold text-text">{title}</p>
      <p className="mt-1 text-[15px] text-text-muted">{body}</p>
      {href && cta ? (
        <a href={href} onClick={() => track("cv_offer_click", { placement: "side", tier: "paid", paid_enabled: true, level: 1 })} className={`mt-4 w-full ${BUTTON}`}>
          {cta}
        </a>
      ) : done ? (
        <p role="status" className="mt-4 text-[15px] font-medium text-text">{notifyDone}</p>
      ) : (
        <button
          type="button"
          onClick={() => {
            track("cv_offer_click", { placement: "side", tier: "planned", paid_enabled: false });
            setDone(true);
            start(() => void markCvOffer(token, "click"));
          }}
          className="mt-4 inline-flex w-full items-center justify-center rounded-full border border-accent-strong px-5 py-3 text-base font-semibold text-accent-strong hover:bg-accent-soft"
        >
          {notify}
        </button>
      )}
    </aside>
  );
}

/** Scrolls to an in-page anchor smoothly (instant when the person asked for reduced motion) and keeps the hash in the URL. */
export function smoothTo(e: React.MouseEvent<HTMLAnchorElement>, hash: string) {
  if (!hash.startsWith("#")) return;
  const el = document.getElementById(hash.slice(1));
  if (!el) return;
  e.preventDefault();
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  el.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
  window.history.replaceState(null, "", hash);
}

/** Particles drifting around the unlock button: fixed pseudo-random spots, sizes and speeds (same on server and browser). */
const PARTICLES = Array.from({ length: 22 }, (_, i) => {
  const r = (n: number) => ((Math.sin(i * 12.9898 + n * 78.233) * 43758.5453) % 1 + 1) % 1;
  const along = (4 + r(1) * 92).toFixed(1);
  const px = (n: number) => n.toFixed(1);
  // 16 around the four sides, 6 behind the glass so the blur has something to blur
  const edge = i < 16 ? i % 4 : 4;
  return {
    left: edge === 0 || edge === 2 ? `${along}%` : edge === 1 ? `calc(100% + ${px(2 + r(2) * 10)}px)` : edge === 3 ? `${px(-4 - r(2) * 10)}px` : `${px(10 + r(2) * 80)}%`,
    top: edge === 0 ? `${px(-6 - r(3) * 10)}px` : edge === 2 ? `calc(100% + ${px(4 + r(3) * 10)}px)` : `${px(15 + r(3) * 70)}%`,
    size: `${edge === 4 ? 6 + Math.round(r(4) * 6) : 2 + Math.round(r(4) * 3)}px`,
    dx: `${Math.round((r(5) - 0.5) * (edge === 4 ? 60 : 24))}px`,
    dy: `${Math.round((r(6) - 0.5) * 20)}px`,
    dur: `${(5 + r(7) * 5).toFixed(1)}s`,
    delay: `${(-r(8) * 6).toFixed(1)}s`,
    op: (edge === 4 ? 0.7 : 0.35 + r(9) * 0.5).toFixed(2),
  };
});

/**
 * The glass call-to-action shared by the landing and the result page: round, translucent and blurred, particles drifting around
 * it, an emoji that nudges now and then and changes on hover/focus. A link (`href`) or a button (`onClick`).
 */
export function GlassCta({ label, sub, emoji, emojiHover, href, onClick, buttonRef, disabled }: { label: string; sub?: string; emoji: string; emojiHover: string; href?: string; onClick?: (e: React.MouseEvent<HTMLAnchorElement | HTMLButtonElement>) => void; buttonRef?: React.Ref<HTMLButtonElement>; disabled?: boolean }) {
  const cls =
    "cv-glass group relative inline-flex min-h-14 max-w-full items-center gap-3 rounded-full py-2.5 pl-3 pr-6 text-left text-text transition-[box-shadow,transform] duration-300 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent-strong disabled:opacity-60 motion-safe:hover:-translate-y-0.5";
  const inner = (
    <>
      <span aria-hidden className="relative flex size-11 shrink-0 items-center justify-center rounded-full bg-accent-button/80 text-xl">
        <span className="cv-lock transition-opacity duration-200 group-hover:opacity-0 group-focus-visible:opacity-0">{emoji}</span>
        <span className="absolute -rotate-12 opacity-0 transition-all duration-200 group-hover:rotate-0 group-hover:opacity-100 group-focus-visible:rotate-0 group-focus-visible:opacity-100">{emojiHover}</span>
      </span>
      <span className="min-w-0">
        <span className="block text-base font-semibold leading-snug">{label}</span>
        {sub && <span className="block text-[13px] text-text-muted">{sub}</span>}
      </span>
    </>
  );
  return (
    <span className="relative inline-flex max-w-full">
      <span aria-hidden className="pointer-events-none absolute inset-0">
        {PARTICLES.map((p, i) => (
          <span
            key={i}
            className="cv-particle"
            style={{ left: p.left, top: p.top, width: p.size, height: p.size, opacity: p.op, animationDuration: p.dur, animationDelay: p.delay, ["--dx" as string]: p.dx, ["--dy" as string]: p.dy }}
          />
        ))}
      </span>
      {href ? (
        <a href={href} onClick={onClick} className={cls}>
          {inner}
        </a>
      ) : (
        <button ref={buttonRef} type="button" onClick={onClick} disabled={disabled} className={cls}>
          {inner}
        </button>
      )}
    </span>
  );
}

/**
 * Main call to action under the score bars: unlock the rebuilt CV (padlock opens on hover). With payments on it goes to checkout;
 * until then to the plans (never to a payment that does not exist). Beside it, a quiet way to just read the problems.
 */
export function UnlockCta({ token, label, sub, href, secondary, secondaryHref }: { token: string; label: string; sub?: string; href: string; secondary: string; secondaryHref: string }) {
  const [, start] = useTransition();
  return (
    // Nothing clips the glow and the particles on larger screens (there is room around the button). Only on phones, where the
    // button nearly fills the width, the sides are clipped at the screen edge so the page never scrolls sideways.
    <div className="mt-10 flex flex-col items-start gap-4 py-4 max-sm:-mx-4 max-sm:overflow-x-clip max-sm:px-4 sm:flex-row sm:items-center sm:gap-6">
      <GlassCta
        label={label}
        sub={sub}
        emoji="🔒"
        emojiHover="🔓"
        href={href}
        onClick={(e) => {
          track("cv_unlock_cta_click", { placement: "under_score" });
          start(() => void markCvOffer(token, "click"));
          smoothTo(e as React.MouseEvent<HTMLAnchorElement>, href);
        }}
      />
      <a
        href={secondaryHref}
        onClick={(e) => {
          track("cv_only_problems_click");
          smoothTo(e, secondaryHref);
        }}
        className="inline-flex min-h-11 items-center text-[15px] font-medium text-text-muted underline-offset-4 hover:text-text hover:underline"
      >
        {secondary} ↓
      </a>
    </div>
  );
}
