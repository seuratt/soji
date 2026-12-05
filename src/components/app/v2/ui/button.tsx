"use client";

import * as React from "react";
import { Slot, Tooltip as TooltipPrimitive } from "radix-ui";
import { cn } from "@/lib/utils";
import { tokenMs } from "../hooks/flip";

/**
 * Button v2 (PLANO_REDESIGN_UX_UI.md §4.5, APP-504). Styles live in app-v2.css (`.v2-btn*`): hover, pressed, focus,
 * disabled and loading for every variant. Not the shadcn Button (`src/components/ui/button.tsx`), which v1 and the admin keep.
 *
 * - Disabled never uses opacity. With `disabledReason` the button stays focusable (`aria-disabled`) so the reason is read
 *   (`aria-describedby`) and can show as a tooltip; clicks are blocked in JS. Without a reason it is natively `disabled`.
 * - `loading` keeps the width, hides the label, shows a spinner, sets `aria-busy` and blocks clicks (no double submit).
 * - `variant="icon"` requires `aria-label` (enforced by the types).
 * - `feedback` (motion spec M12): "success" draws a check over the label, "error" shakes the button with a danger ring.
 *   Visual only — say the outcome in words too (toast, inline message). `onFeedbackEnd` fires when it finishes; use
 *   `useButtonFeedback()` to get a value that clears itself. With `asChild` success is ignored (clears at once); the error shake still plays.
 */
export type ButtonVariant = "primary" | "secondary" | "ghost" | "link" | "danger" | "icon";
export type ButtonSize = "sm" | "md" | "lg";
/** Forces one state for the kit and the screenshot bank. Never use in screens. */
export type ForcedState = "hover" | "press" | "focus";
export type ButtonFeedback = "success" | "error";

/** Animation names that end a feedback run (normal and reduced-motion paths). */
const FEEDBACK_END = new Set(["v2-btn-hold", "v2-btn-ring"]);

/**
 * Feedback state for one button: `success()` / `error()` start it, the button clears it on its own when the
 * animation ends. Spread `bind` on the Button.
 * `success(then)`: runs `then` once the check has been seen (when the feedback ends, or after `--v2-dur-success` and a
 * margin if the animation never reports its end), e.g. closing the dialog the button lives in. `cancel()` drops a
 * pending `then` and the feedback: call it when the person closes that dialog by hand during the check, so a later
 * reopening is never closed by the old schedule.
 */
export function useButtonFeedback() {
  const [feedback, setFeedback] = React.useState<ButtonFeedback | null>(null);
  const after = React.useRef<(() => void) | null>(null);
  const timer = React.useRef(0);
  const runAfter = React.useCallback(() => {
    window.clearTimeout(timer.current);
    const fn = after.current;
    after.current = null;
    fn?.();
  }, []);
  const clear = React.useCallback(() => {
    setFeedback(null);
    runAfter();
  }, [runAfter]);
  const success = React.useCallback(
    (then?: () => void) => {
      runAfter(); // a pending "then" from an earlier success runs now
      setFeedback("success");
      if (!then) return;
      after.current = then;
      const root = document.querySelector(".soji-app") ?? document.documentElement;
      timer.current = window.setTimeout(clear, tokenMs(getComputedStyle(root).getPropertyValue("--v2-dur-success"), 900) * 1.5);
    },
    [clear, runAfter],
  );
  const cancel = React.useCallback(() => {
    window.clearTimeout(timer.current);
    after.current = null;
    setFeedback(null);
  }, []);
  React.useEffect(() => () => window.clearTimeout(timer.current), []);
  return {
    feedback,
    success,
    cancel,
    error: React.useCallback(() => setFeedback("error"), []),
    clear,
    bind: { feedback, onFeedbackEnd: clear },
  };
}

type Base = Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, "aria-label"> & {
  size?: ButtonSize;
  block?: boolean;
  loading?: boolean;
  /**
   * With `loading`: show a spinner AND this text instead of the label (a long wait, e.g. "A preparar…"), so the button
   * keeps saying what is happening. Without it, loading keeps the label's width and shows the spinner alone (short
   * waits). Ignored with `asChild`.
   */
  loadingLabel?: React.ReactNode;
  /** Why the button is disabled. Shown below the button (default) or in a tooltip. Implies disabled. */
  disabledReason?: string;
  reasonPlacement?: "below" | "tooltip";
  asChild?: boolean;
  force?: ForcedState;
  feedback?: ButtonFeedback | null;
  onFeedbackEnd?: () => void;
};
type TextButtonProps = Base & { variant?: Exclude<ButtonVariant, "icon">; "aria-label"?: string };
type IconButtonProps = Base & { variant: "icon"; "aria-label": string };
export type ButtonProps = TextButtonProps | IconButtonProps;

export function buttonClasses({ variant = "primary", size = "md", block = false }: { variant?: ButtonVariant; size?: ButtonSize; block?: boolean }) {
  return cn("v2-btn", `v2-btn--${variant}`, size !== "md" && `v2-btn--${size}`, block && "v2-btn--block");
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = "primary", size = "md", block, loading, loadingLabel, disabled, disabledReason, reasonPlacement = "below", asChild, force, feedback, onFeedbackEnd, className, onClick, onAnimationEnd, children, type, ...rest },
  ref,
) {
  const reasonId = React.useId();
  const off = Boolean(disabled || disabledReason);
  const soft = Boolean(disabledReason); // focusable, aria-disabled
  const Comp: React.ElementType = asChild ? Slot.Root : "button";
  const labelled = Boolean(loading && loadingLabel != null && !asChild);

  // Capture phase: runs before any onClick, including a child's own handler when `asChild` (Slot calls the child's first).
  const blockWhenOff = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (off || loading) {
      e.preventDefault();
      e.stopPropagation();
    }
  };

  const handleAnimationEnd = (e: React.AnimationEvent<HTMLButtonElement>) => {
    onAnimationEnd?.(e);
    if (feedback && FEEDBACK_END.has(e.animationName)) onFeedbackEnd?.();
  };
  const showCheck = feedback === "success" && !loading && !asChild;
  // With `asChild` the child owns its content, so there is no check to draw over a hidden label: success is a no-op
  // (never `data-feedback="success"`, which would leave the label transparent for good) and clears at once. The error
  // shake needs no label change, so it still plays.
  const asChildSuccess = asChild && feedback === "success";
  React.useEffect(() => {
    if (asChildSuccess) onFeedbackEnd?.();
  }, [asChildSuccess, onFeedbackEnd]);

  const describedBy = [rest["aria-describedby"], soft ? reasonId : null].filter(Boolean).join(" ") || undefined;

  const button = (
    <Comp
      ref={ref}
      type={asChild ? undefined : (type ?? "button")}
      className={cn(buttonClasses({ variant, size, block }), className)}
      data-slot="v2-button"
      data-variant={variant}
      data-force={force}
      data-feedback={feedback && !loading && !asChildSuccess ? feedback : undefined}
      data-loading={loading ? "" : undefined}
      data-loading-label={labelled ? "" : undefined}
      aria-busy={loading || undefined}
      disabled={!asChild && off && !soft ? true : undefined}
      aria-disabled={soft || (asChild && off) ? true : undefined}
      tabIndex={asChild && off && !soft ? -1 : undefined}
      {...rest}
      aria-describedby={describedBy}
      onClickCapture={blockWhenOff}
      onClick={onClick}
      onAnimationEnd={handleAnimationEnd}
    >
      {asChild ? (
        children
      ) : (
        <>
          {labelled ? (
            <>
              <span className="v2-btn-spinner" aria-hidden="true" />
              <span>{loadingLabel}</span>
            </>
          ) : (
            children
          )}
          {showCheck ? (
            <span className="v2-btn-check" aria-hidden="true">
              <svg viewBox="0 0 24 24">
                <path d="M5 12.5l4.5 4.5L19 7.5" />
              </svg>
            </span>
          ) : null}
        </>
      )}
    </Comp>
  );

  if (!soft) return button;

  if (reasonPlacement === "tooltip") {
    // The tooltip only exists while open, so the description screen readers get is a hidden copy that is always there.
    return (
      <>
        <TooltipPrimitive.Provider delayDuration={200}>
          <TooltipPrimitive.Root>
            <TooltipPrimitive.Trigger asChild>{button}</TooltipPrimitive.Trigger>
            <TooltipPrimitive.Portal>
              <TooltipPrimitive.Content className="v2-tooltip" sideOffset={6} aria-hidden>
                {disabledReason}
              </TooltipPrimitive.Content>
            </TooltipPrimitive.Portal>
          </TooltipPrimitive.Root>
        </TooltipPrimitive.Provider>
        <span id={reasonId} className="sr-only">
          {disabledReason}
        </span>
      </>
    );
  }

  return (
    <span className={cn("v2-btn-wrap", block && "v2-btn-wrap--block")}>
      {button}
      <span id={reasonId} className="v2-btn-reason">
        {disabledReason}
      </span>
    </span>
  );
});
