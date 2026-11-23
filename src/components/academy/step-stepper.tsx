import { Check } from "lucide-react";
import { Link } from "@/i18n/navigation";

export type StepperItem = { order: number; label: string; href: string; done: boolean; current: boolean };

/** The three steps of a module as a numbered path with ticks: it reads as an order to follow, and the learner can still jump back. */
export function StepStepper({ items, ariaLabel }: { items: StepperItem[]; ariaLabel: string }) {
  return (
    <ol className="flex items-center" aria-label={ariaLabel}>
      {items.map((s, i) => (
        <li key={s.order} className="flex flex-1 items-center last:flex-none">
          <Link href={s.href} aria-current={s.current ? "step" : undefined} className="group flex min-h-11 items-center gap-2 rounded-full pr-2 focus-visible:outline-2 focus-visible:outline-accent">
            <span aria-hidden className={`grid size-8 shrink-0 place-items-center rounded-full border text-sm font-semibold transition-colors ${s.done ? "border-success bg-success text-paper" : s.current ? "border-accent bg-accent-button text-white" : "border-line text-text-muted group-hover:border-accent/50"}`}>
              {s.done ? <Check className="size-4" strokeWidth={3} /> : s.order}
            </span>
            <span className={`text-sm ${s.current ? "font-semibold text-text" : "text-text-muted group-hover:text-text"}`}>
              {s.label}
              <span className="sr-only">{s.done ? " ✓" : ""}</span>
            </span>
          </Link>
          {i < items.length - 1 && <span aria-hidden className={`mx-1 h-px flex-1 ${s.done ? "bg-success/60" : "bg-line"}`} />}
        </li>
      ))}
    </ol>
  );
}
