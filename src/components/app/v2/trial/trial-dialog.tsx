"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Sparkles } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/app/v2/ui/dialog";
import { Button } from "@/components/app/v2/ui/button";
import { toast } from "@/components/app/v2/ui/toast";
import { startTrial, startTrialOnFirstAction } from "@/app/actions/app-billing";
import { useNavigate } from "@/components/app/v2/hooks/use-navigate";

/** Copy of the trial dialog (JOBS_COPY[l].v2.panel.trial). Honest: what Pro shows, no card, cancel any time (R8). */
export type TrialCopy = { title: string; body: string; cta: string; later: string; started: string; error: string; waitlisted: string };

/**
 * "7 dias de Pro, grátis" (APP-517, shared from APP-523): one dialog for every upsell in the v2 App (job panel, Hoje,
 * ⌘K). The primary starts the free week with the existing `startTrial` action (no card) and refreshes the page, which
 * then renders as Pro. Never opened on paid plans; with the free week already used the caller goes to the plan page.
 */
export function TrialDialog({
  open,
  onOpenChange,
  t,
  errors,
  returnFocus,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  t: TrialCopy;
  /** The plan page's messages for `startTrial` errors (BILLING_COPY.errors). */
  errors: Record<string, string>;
  /** Where focus goes on close when the opener is gone (⌘K: the top-bar search button, APP-523 QA M2). */
  returnFocus?: () => HTMLElement | null;
}) {
  const router = useRouter();
  const [pending, start] = React.useTransition();
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="v2-aura v2-aura--top"
        onCloseAutoFocus={(e) => {
          const el = returnFocus?.();
          if (el && el.isConnected) {
            e.preventDefault();
            el.focus({ preventScroll: true });
          }
        }}
      >
        <DialogHeader hideClose>
          <span className="mx-auto mb-3 grid size-12 place-items-center rounded-full bg-v2-brand-soft text-v2-brand-text" aria-hidden>
            <Sparkles className="size-5" />
          </span>
          <DialogTitle className="text-center">{t.title}</DialogTitle>
          <DialogDescription className="text-center">{t.body}</DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-2">
          <Button
            size="lg"
            block
            className="v2-aura-cta"
            data-v2-autofocus
            loading={pending}
            onClick={() =>
              start(async () => {
                const r = await startTrial();
                if (r.ok) {
                  toast.success(t.started);
                  onOpenChange(false);
                  router.refresh();
                } else if (r.error === "full") {
                  // The action put the account on the waiting list (founder seats taken): say so (APP-523 QA M5).
                  toast.success(t.waitlisted);
                  onOpenChange(false);
                  router.refresh();
                } else {
                  toast.error(errors[r.error] ?? t.error);
                  router.refresh();
                }
              })
            }
          >
            {t.cta}
          </Button>
          <Button variant="ghost" block onClick={() => onOpenChange(false)}>
            {t.later}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export type UpgradeConfig = {
  /** Free plan that never used the 7 free days: the dialog starts them. Otherwise `open()` goes to the plan page. */
  trialAvailable: boolean;
  billingHref: string;
  t: TrialCopy;
  errors: Record<string, string>;
  /** "Your 7 free days started. Ends {date}." for the quiet confirmation of an automatic start. */
  startedAuto: string;
  /** BCP 47 tag the end date is written in. */
  dateLocale: string;
};

type UpgradeApi = {
  /** `returnFocus`: where focus goes when the dialog closes and the opener is gone (⌘K closes itself first). */
  open: (opts?: { returnFocus?: () => HTMLElement | null }) => void;
  /**
   * A real Pro-gated action (not a page view): for a free account with the free week unused the week starts now, the
   * clock running from this first action, and `onStarted` continues what the click was for. When it cannot start (seats
   * full, not verified, paused) the dialog opens as before; with the week used it goes to the plan page.
   */
  gate: (opts?: { returnFocus?: () => HTMLElement | null; onStarted?: () => void }) => void;
  trialAvailable: boolean;
};
const UpgradeContext = React.createContext<UpgradeApi | null>(null);

/**
 * Mounted once by the v2 shell for free and read-only plans (`config` null on paid plans). Every upsell calls
 * `useUpgrade().open()`: the shared trial dialog when the free week is available, else the plan page.
 */
export function UpgradeProvider({ config, children }: { config: UpgradeConfig | null; children: React.ReactNode }) {
  const nav = useNavigate();
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const back = React.useRef<(() => HTMLElement | null) | undefined>(undefined);
  const gating = React.useRef(false);
  const api = React.useMemo<UpgradeApi>(
    () => ({
      trialAvailable: !!config?.trialAvailable,
      open: (opts) => {
        if (!config) return;
        back.current = opts?.returnFocus;
        if (config.trialAvailable) setOpen(true);
        else {
          nav.push(config.billingHref);
        }
      },
      gate: (opts) => {
        if (!config) return;
        back.current = opts?.returnFocus;
        if (!config.trialAvailable) {
          nav.push(config.billingHref);
          return;
        }
        if (gating.current) return;
        gating.current = true;
        void (async () => {
          try {
            const r = await startTrialOnFirstAction();
            if (r.status === "started" || r.status === "running") {
              if (r.status === "started") {
                let date = r.endsAt.slice(0, 10);
                try {
                  date = new Intl.DateTimeFormat(config.dateLocale, { day: "numeric", month: "long" }).format(new Date(r.endsAt));
                } catch {
                  /* unknown locale tag: ISO date */
                }
                toast.success(config.startedAuto.replace("{date}", date));
              }
              opts?.onStarted?.();
              router.refresh();
            } else if (r.status === "used") {
              nav.push(config.billingHref);
              router.refresh();
            } else {
              // Seats full or not startable (e-mail not verified, intake paused): today's dialog, unchanged.
              setOpen(true);
            }
          } catch {
            setOpen(true);
          } finally {
            gating.current = false;
          }
        })();
      },
    }),
    [config, nav, router],
  );
  return (
    <UpgradeContext.Provider value={api}>
      {children}
      {config?.trialAvailable && <TrialDialog open={open} onOpenChange={setOpen} t={config.t} errors={config.errors} returnFocus={() => back.current?.() ?? null} />}
    </UpgradeContext.Provider>
  );
}

/** The upsell entry point; outside the provider (kit, tests) it does nothing. */
export function useUpgrade(): UpgradeApi {
  return React.useContext(UpgradeContext) ?? { open: () => {}, gate: () => {}, trialAvailable: false };
}
