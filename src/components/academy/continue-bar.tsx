import { ArrowLeft } from "lucide-react";
import { Link } from "@/i18n/navigation";

/**
 * The bar fixed at the bottom of a study step: where you are ("Step 2 of 3") on the left, the one thing to do next on the right.
 * `sticky` keeps it on screen while you read, so the next action is never 1800 px away.
 */
export function ContinueBar({ position, backHref, backLabel, children }: { position: string; backHref: string | null; backLabel: string; children: React.ReactNode }) {
  return (
    <div className="sticky bottom-0 z-30 -mx-4 mt-10 border-t border-line bg-paper/95 px-4 py-3 backdrop-blur sm:mx-0 sm:rounded-2xl sm:border">
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          {backHref ? (
            <Link href={backHref} className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-line px-4 text-sm font-medium text-text hover:border-accent/50 focus-visible:outline-2 focus-visible:outline-accent">
              <ArrowLeft className="size-4" aria-hidden />{backLabel}
            </Link>
          ) : null}
          <p className="hidden text-sm text-text-muted sm:block">{position}</p>
        </div>
        {children}
      </div>
    </div>
  );
}
