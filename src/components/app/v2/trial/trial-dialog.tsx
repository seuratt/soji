"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Sparkles } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/app/v2/ui/dialog";
import { Button } from "@/components/app/v2/ui/button";
import { toast } from "@/components/app/v2/ui/toast";
import { startTrial } from "@/app/actions/app-billing";

/** Copy of the trial dialog (JOBS_COPY[l].v2.panel.trial). Honest: what Pro shows, no card, cancel any time (R8). */
export type TrialCopy = { title: string; body: string; cta: string; later: string; started: string; error: string };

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
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  t: TrialCopy;
  /** The plan page's messages for `startTrial` errors (BILLING_COPY.errors). */
  errors: Record<string, string>;
}) {
  const router = useRouter();
  const [pending, start] = React.useTransition();
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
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
            data-v2-autofocus
            loading={pending}
            onClick={() =>
              start(async () => {
                const r = await startTrial();
                if (r.ok) {
                  toast.success(t.started);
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
};

type UpgradeApi = { open: () => void; trialAvailable: boolean };
const UpgradeContext = React.createContext<UpgradeApi | null>(null);

/**
 * Mounted once by the v2 shell for free and read-only plans (`config` null on paid plans). Every upsell calls
 * `useUpgrade().open()`: the shared trial dialog when the free week is available, else the plan page.
 */
export function UpgradeProvider({ config, children }: { config: UpgradeConfig | null; children: React.ReactNode }) {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const api = React.useMemo<UpgradeApi>(
    () => ({
      trialAvailable: !!config?.trialAvailable,
      open: () => {
        if (!config) return;
        if (config.trialAvailable) setOpen(true);
        else router.push(config.billingHref);
      },
    }),
    [config, router],
  );
  return (
    <UpgradeContext.Provider value={api}>
      {children}
      {config?.trialAvailable && <TrialDialog open={open} onOpenChange={setOpen} t={config.t} errors={config.errors} />}
    </UpgradeContext.Provider>
  );
}

/** The upsell entry point; outside the provider (kit, tests) it does nothing. */
export function useUpgrade(): UpgradeApi {
  return React.useContext(UpgradeContext) ?? { open: () => {}, trialAvailable: false };
}
