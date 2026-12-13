"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Check, CreditCard, LifeBuoy, Receipt, Sparkles } from "lucide-react";
import { PageHeader } from "@/components/app/v2/ui/page-header";
import { Section } from "@/components/app/v2/ui/section";
import { List } from "@/components/app/v2/ui/list";
import { Panel } from "@/components/app/v2/ui/panel";
import { Row, RowIcon } from "@/components/app/v2/ui/row";
import { Chip } from "@/components/app/v2/ui/chip";
import { Button } from "@/components/app/v2/ui/button";
import { Field, Input } from "@/components/app/v2/ui/field";
import { toast } from "@/components/app/v2/ui/toast";
import { buyPass, joinWaitlist, openPortal, startCheckout, startTrial } from "@/app/actions/app-billing";
import { PriceTag } from "@/components/app/v2/ui/price-tag";
import { pauseSubscription, resumeSubscription } from "@/app/actions/app-pause";
import type { OndaCCopy } from "@/lib/app/copy-onda-c";
import type { OndaBBilling } from "@/lib/pro/onda-b-billing";
import { joinWaitlistFromApp, linkWaitlistEmail } from "@/app/actions/app-founder";
import { buyPack, startPlus } from "@/app/actions/app-plus";
import type { BillingView } from "@/lib/app/billing-v2";
import type { BillingV2Copy } from "@/lib/app/copy-billing-v2";
import type { BILLING_COPY } from "@/lib/app/copy-billing";
import type { FOUNDER_COPY } from "@/lib/app/copy-founder";
import type { PLUS_COPY } from "@/lib/app/copy-plus";
import { useNavigate } from "@/components/app/v2/hooks/use-navigate";

type V1 = (typeof BILLING_COPY)[keyof typeof BILLING_COPY];
type Founder = (typeof FOUNDER_COPY)[keyof typeof FOUNDER_COPY];
type Plus = (typeof PLUS_COPY)["en"];

export type BillingScreenProps = {
  c: BillingV2Copy;
  /** v1 copy: error messages of the shared server actions. */
  v1: V1;
  view: BillingView;
  /** The offer's features (Academy and AI review lines only when they exist). */
  features: string[];
  /** "19 €/mês ou 190 €/ano" for the person's price group. */
  planPrice: string;
  /** Where to go after starting the trial. */
  next: string;
  helpHref: string;
  trialAi: boolean;
  justPaid: boolean;
  /** /pro v3: the person picked the yearly plan on /pro, so it is listed first. */
  preferYear?: boolean;
  /** Monthly / yearly prices from Stripe when the subscribe section shows. */
  prices: { month: string | null; year: string | null } | null;
  invoice: { date: string; amount: string; kind: keyof BillingV2Copy["invoice"]["kinds"] } | null;
  founder: { c: Founder; text: string | null; urgent: boolean; invite: boolean; link: boolean; bonus?: string | null } | null;
  /** APP-555 r3: invite days added to the next renewal. */
  inviteNote?: { title: string; body: string } | null;
  extras: {
    c: Plus;
    plus: boolean;
    plusPrice: string | null;
    isPlus: boolean;
    packs: { id: string; name: string; body: string; price: string | null; unit?: string | null }[];
    credits: { label: string; n: number }[];
  } | null;
  /** Onda C: pause 1–3 months instead of cancelling (active subscription), or the running pause with "Resume now". */
  pause?: { c: OndaCCopy["pause"]; until: string | null } | null;
  /** Onda B: the 4 plans with the old price struck through, the refund guarantee, the pass state (null = the old offer). */
  ondaB?: OndaBBilling | null;
};

/**
 * Plano v2 (APP-531, PLANO_REDESIGN_UX_UI.md §5.1, DS v2: Panel + List + rows). One frame per block, never nested.
 * The plan block says in one sentence what the person has, until when and what happens next (`billingView`), with at
 * most one action. Nothing that is not on sale is a disabled button: "Em breve" is a Chip; with billing off the page says
 * so in one line. Cancelling lives in the Stripe portal ("Gerir pagamento e faturas"): there is no local cancel action.
 */
export function BillingScreen(p: BillingScreenProps) {
  const router = useRouter();
  const nav = useNavigate();
  const { c, v1, view } = p;
  const [pending, start] = React.useTransition();

  const run = <T,>(work: () => Promise<T>) => start(async () => void (await work()));

  const onTrial = () =>
    run(async () => {
      const r = await startTrial();
      if (r.ok) {
        toast.success(c.started);
        nav.push(p.next);
        router.refresh();
      } else {
        toast.error(v1.errors[r.error]);
        router.refresh();
      }
    });
  const onWaitlist = () =>
    run(async () => {
      const r = await joinWaitlist();
      if (r.ok) toast.success(c.waitlisted);
      else toast.error(v1.errors.full);
      router.refresh();
    });
  const onPortal = () =>
    run(async () => {
      const r = await openPortal();
      if (r.ok) window.location.assign(r.url);
      else toast.error(v1.pay.errors[r.error]);
    });
  const onCheckout = (interval: "month" | "year" | "quarter") =>
    run(async () => {
      const r = await startCheckout(interval);
      if (r.ok) window.location.assign(r.url);
      else toast.error(v1.pay.errors[r.error]);
    });

  const monthRow = p.prices?.month ? <Row title={c.pay.month} meta={v1.pay.perMonth.replace("{price}", p.prices.month)} actionLabel={c.pay.cta} onClick={() => onCheckout("month")} /> : null;

  return (
    <>
      <PageHeader title={c.title} description={c.sub} menu={[{ label: c.help, icon: <LifeBuoy />, href: p.helpHref }]} />

      {p.justPaid && <PaidRefresher text={v1.pay.thanks} />}

      <Panel aria-labelledby="bl-plan-title" data-bl-plan="" className={view.kind === "offer" || view.kind === "trial" ? "v2-aura" : undefined}>
        <div className="flex flex-wrap items-center gap-2">
          <span className="v2-meta">{c.planLabel}</span>
          <Chip tone={view.chip.tone}>{view.chip.label}</Chip>
        </div>
        <h2 id="bl-plan-title" className="v2-heading mt-2">
          {view.title}
        </h2>
        {view.sentence && <p className="v2-body mt-1">{view.sentence}</p>}
        {view.kind === "offer" && (
          <>
            <ul className="mt-3 grid gap-1.5">
              {p.features.map((f) => (
                <li key={f} className="v2-body flex items-start gap-2">
                  <Check aria-hidden className="mt-0.5 size-4 shrink-0 text-v2-brand-text" />
                  {f}
                </li>
              ))}
            </ul>
            <p className="v2-label mt-3">{c.offer.price.replace("{price}", p.planPrice)}</p>
          </>
        )}
        {view.kind === "trial" && p.trialAi && <p className="v2-meta mt-1">{c.trial.ai}</p>}
        {view.note && <p className="v2-meta mt-1">{view.note}</p>}
        {view.action && (
          <div className="mt-4">
            {view.action === "trial" && (
              <Button variant="primary" size="lg" className="v2-aura-cta" loading={pending} onClick={onTrial}>
                {c.offer.cta}
              </Button>
            )}
            {view.action === "waitlist" && (
              <Button variant="primary" loading={pending} onClick={onWaitlist}>
                {c.full.cta}
              </Button>
            )}
            {view.action === "manage" && (
              <Button variant="secondary" loading={pending} onClick={onPortal}>
                <CreditCard aria-hidden />
                {c.manage}
              </Button>
            )}
          </div>
        )}
        {view.billingOff && <p className="v2-meta mt-3">{c.billingOff}</p>}
        {view.help && (
          <div className="mt-3">
            <Button variant="link" asChild>
              <a href={p.helpHref}>{c.help}</a>
            </Button>
          </div>
        )}
      </Panel>

      {p.pause && <PausePanel p={p.pause} />}

      {p.ondaB && <OndaBPlans b={p.ondaB} onCheckout={onCheckout} pending={pending} run={run} errors={v1.pay.errors} />}

      {!p.ondaB && view.subscribe && p.prices && (p.prices.month || p.prices.year) && (
        <Section title={c.pay.title}>
          <List>
            {p.preferYear ? null : monthRow}
            {p.prices.year && (
              <Row
                title={c.pay.year}
                meta={[v1.pay.perYear.replace("{price}", p.prices.year)]}
                trailing={<Chip tone="brand" size="sm">{c.pay.yearNote}</Chip>}
                actionLabel={c.pay.cta}
                onClick={() => onCheckout("year")}
              />
            )}
            {p.preferYear ? monthRow : null}
          </List>
          <p className="v2-caption mt-2">{c.pay.secure}</p>
        </Section>
      )}

      {p.founder && <FounderSection f={p.founder} title={c.founder.title} />}
      {p.inviteNote && (
        <Section title={p.inviteNote.title}>
          <Panel>
            <p className="v2-body">{p.inviteNote.body}</p>
          </Panel>
        </Section>
      )}

      {p.invoice && (
        <Section title={c.invoice.title}>
          <List>
            <Row leading={<RowIcon icon={<Receipt />} />} title={p.invoice.date} meta={c.invoice.kinds[p.invoice.kind]} trailing={<span className="v2-label tabular-nums">{p.invoice.amount}</span>} />
          </List>
        </Section>
      )}

      {p.extras && <ExtrasSection x={p.extras} c={c} />}
    </>
  );
}

/** After Checkout the webhook may arrive a few seconds later: refresh a few times until the plan changes. */
function PaidRefresher({ text }: { text: string }) {
  const router = useRouter();
  React.useEffect(() => {
    let n = 0;
    const t = window.setInterval(() => {
      router.refresh();
      if (++n >= 6) window.clearInterval(t);
    }, 4000);
    return () => window.clearInterval(t);
  }, [router]);
  return (
    <p className="v2-body" role="status">
      {text}
    </p>
  );
}

function FounderSection({ f, title }: { f: NonNullable<BillingScreenProps["founder"]>; title: string }) {
  const [pending, start] = React.useTransition();
  const [sent, setSent] = React.useState(false);
  const [linkOpen, setLinkOpen] = React.useState(false);
  const [linkSent, setLinkSent] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const c = f.c;
  return (
    <Section title={title}>
      <Panel>
        {f.text && <p className={f.urgent ? "v2-label" : "v2-body"}>{f.text}</p>}
        {f.bonus && <p className="v2-body mt-2">{f.bonus}</p>}
        {f.invite &&
          (sent ? (
            <p className="v2-body mt-2" role="status">
              {c.inviteSent}
            </p>
          ) : (
            <div className="mt-3 grid gap-1.5">
              <div>
                <Button
                  variant="secondary"
                  loading={pending}
                  onClick={() =>
                    start(async () => {
                      const r = await joinWaitlistFromApp();
                      if (r.ok) setSent(true);
                      else toast.error(r.error === "rate" ? c.rate : r.error === "launched" ? c.launched : c.error);
                    })
                  }
                >
                  {c.inviteCta}
                </Button>
              </div>
              <p className="v2-caption">{c.inviteConsent}</p>
            </div>
          ))}
        {f.link && (
          <div className="mt-3">
            {linkSent ? (
              <p className="v2-body" role="status">
                {c.linkSent}
              </p>
            ) : !linkOpen ? (
              <Button variant="link" aria-expanded={false} onClick={() => setLinkOpen(true)}>
                {c.linkQ}
              </Button>
            ) : (
              <form
                className="grid max-w-sm gap-2"
                action={(fd) =>
                  start(async () => {
                    setError(null);
                    const r = await linkWaitlistEmail(fd);
                    if (r.ok) setLinkSent(true);
                    else setError(r.error === "rate" ? c.rate : c.error);
                  })
                }
              >
                <Field label={c.linkLabel} error={error ?? undefined} required>
                  <Input name="email" type="email" autoComplete="email" required maxLength={191} autoFocus />
                </Field>
                <div>
                  <Button type="submit" variant="secondary" loading={pending}>
                    {c.linkCta}
                  </Button>
                </div>
              </form>
            )}
          </div>
        )}
      </Panel>
    </Section>
  );
}

function ExtrasSection({ x, c }: { x: NonNullable<BillingScreenProps["extras"]>; c: BillingV2Copy }) {
  const router = useRouter();
  const [pending, start] = React.useTransition();
  const go = (work: () => Promise<{ ok: true; url?: string } | { ok: false; error: string }>) =>
    start(async () => {
      const r = await work();
      if (!r.ok) return void toast.error((x.c.errors as Record<string, string>)[r.error] ?? x.c.errors.closed);
      if (r.url) window.location.href = r.url;
      else router.refresh();
    });
  const rows: React.ReactNode[] = [];
  if (x.plus) {
    rows.push(
      <Row
        key="plus"
        leading={<RowIcon icon={<Sparkles />} tone="brand" />}
        title={x.c.plusName}
        meta={x.c.plusBody}
        trailing={
          x.isPlus ? (
            <Chip tone="ok" size="sm">{c.extras.you}</Chip>
          ) : x.plusPrice ? (
            <Button variant="secondary" size="sm" loading={pending} onClick={() => go(startPlus)}>
              {`${x.c.plusCta} · ${x.plusPrice} ${x.c.perMonth}`}
            </Button>
          ) : (
            <Chip size="sm">{c.extras.soon}</Chip>
          )
        }
      />,
    );
  }
  for (const pk of x.packs) {
    rows.push(
      <Row
        key={pk.id}
        title={pk.name}
        meta={pk.unit ? [pk.body, pk.unit] : pk.body}
        trailing={
          pk.price ? (
            <Button variant="secondary" size="sm" loading={pending} onClick={() => go(() => buyPack(pk.id))}>
              {`${x.c.buy} · ${pk.price}`}
            </Button>
          ) : (
            <Chip size="sm">{c.extras.soon}</Chip>
          )
        }
      />,
    );
  }
  return (
    <>
      {rows.length > 0 && (
        <Section title={c.extras.title}>
          <List>{rows}</List>
        </Section>
      )}
      {x.credits.length > 0 && (
        <Section title={c.extras.balance}>
          <Panel>
            <dl className="grid gap-1.5">
              {x.credits.map((k) => (
                <div key={k.label} className="flex justify-between gap-3">
                  <dt className="v2-body">{k.label}</dt>
                  <dd className="v2-label tabular-nums">{k.n}</dd>
                </div>
              ))}
            </dl>
          </Panel>
        </Section>
      )}
    </>
  );
}

/**
 * Onda B (2026-12-13): the 7-day pass, monthly, 3 months and yearly, each with the old price struck through (the pass has
 * none), the 14-day refund and "applying stays free" said next to the prices. A running pass says until when.
 */
function OndaBPlans({ b, onCheckout, pending, run, errors }: { b: OndaBBilling; onCheckout: (i: "month" | "year" | "quarter") => void; pending: boolean; run: <T>(w: () => Promise<T>) => void; errors: Record<string, string> }) {
  const onPass = () =>
    run(async () => {
      const r = await buyPass();
      if (r.ok) window.location.assign(r.url);
      else toast.error(errors[r.error] ?? errors.stripe);
    });
  return (
    <>
      {b.rows.length > 0 && (
        <Section title={b.title}>
          <p className="v2-body mb-3">{b.lead}</p>
          <List>
            {b.rows.map((r) => (
              <Row
                key={r.plan}
                title={r.name}
                meta={[<PriceTag key="p" price={r.price} unit={r.unit} was={r.was} wasLabel={r.wasLabel ?? undefined} save={r.save} />, r.note]}
                actionLabel={r.buyable ? (r.plan === "pass" ? b.buyPass : b.subscribe) : undefined}
                onClick={r.buyable && !pending ? () => (r.plan === "pass" ? onPass() : onCheckout(r.plan)) : undefined}
                data-onda-b-plan={r.plan}
              />
            ))}
          </List>
          <p className="v2-body mt-3">{b.guarantee}</p>
          <p className="v2-caption mt-1">{b.applyFree}</p>
        </Section>
      )}
    </>
  );
}


/** Onda C · "Pausar em vez de cancelar": 1, 2 or 3 months, or the running pause with "Retomar já". */
function PausePanel({ p }: { p: { c: OndaCCopy["pause"]; until: string | null } }) {
  const router = useRouter();
  const [months, setMonths] = React.useState<1 | 2 | 3>(1);
  const [busy, setBusy] = React.useState(false);
  const c = p.c;
  const act = async (work: () => Promise<{ ok: boolean }>, done: string) => {
    setBusy(true);
    const r = await work().catch(() => ({ ok: false }));
    setBusy(false);
    if (r.ok) {
      if (done) toast.success(done);
      router.refresh();
    } else toast.error(c.error);
  };
  if (p.until) {
    return (
      <Panel data-onda-c="paused">
        <p className="v2-label">{c.paused.replace("{date}", p.until)}</p>
        <Button variant="secondary" className="mt-3" loading={busy} onClick={() => void act(resumeSubscription, c.resumeDone)}>
          {c.resume}
        </Button>
      </Panel>
    );
  }
  return (
    <Panel data-onda-c="pause">
      <p className="v2-label">{c.title}</p>
      <p className="v2-meta mt-1">{c.body}</p>
      <div className="mt-3 flex flex-wrap items-center gap-2" role="radiogroup" aria-label={c.title}>
        {([1, 2, 3] as const).map((m) => (
          <Button key={m} type="button" size="sm" variant={months === m ? "primary" : "secondary"} role="radio" aria-checked={months === m} onClick={() => setMonths(m)}>
            {c.months[m - 1]}
          </Button>
        ))}
        <Button
          type="button"
          size="sm"
          variant="secondary"
          loading={busy}
          onClick={() =>
            void act(async () => {
              const r = await pauseSubscription(months);
              if (r.ok) toast.success(c.done.replace("{date}", new Date(r.until).toLocaleDateString()));
              return { ok: r.ok };
            }, "")
          }
        >
          {c.cta}
        </Button>
      </div>
    </Panel>
  );
}
