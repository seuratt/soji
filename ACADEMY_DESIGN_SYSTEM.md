# Academy design system (`/academy` study pages)

Applies to the study area only: `/academy/m/*`, `/academy/me`, `/academy/exam`. The sales page, sign-in pages and `/verify` keep the site header.
Uses the public site tokens (`bg-paper`, `bg-surface`, `border-line`, `text-text`, `text-text-muted`, `accent`, `accent-button`, `accent-soft`, `success`, `warning`, `danger`). Added 2026-11-06: `success` and `warning` (they did not exist in the public theme).

## Shell
- `SiteChrome` (`src/components/chrome-gate.tsx`) hides the site header, announcement bar, footer and popups on study paths.
- `AcademyTopBar` + `AccountMenu`: brand "SOJI Academy", "My path", account (name, e-mail, plan pill, terms, back to SOJI, log out). Signed-out visitors get "Log in" and "Create account".

## Components (`src/components/academy/`)
| Component | Use |
|---|---|
| `StepStepper` | The three steps of a module as a numbered path with ticks (links, not tabs) |
| `SegmentedProgress` / `ProgressBar` | Module progress (one segment per step) / linear progress with real counts |
| `ReadingProgress` | Thin bar under the top bar: scroll progress of the text |
| `ContinueBar` + `StepDone` | Sticky bottom bar: "Step n of 3", Back, and the one primary action (48 px, accent-button, arrow) |
| `CourseOutline` + `OutlineSheet` | Modules and steps with ticks and locks: fixed column from 1024 px, bottom sheet below |
| `Quiz` | One question per screen, "n of N", progress bar; a retry brings back only the missed questions |

## Rules
- One primary action per screen, always visible. Never colour alone: ticks and words go with colour.
- Touch targets 44 px or more; `prefers-reduced-motion` respected; no horizontal scroll at 390 px.
- Progress is always real (done / total), never decorative.

## Phase 2/3 (done 2026-11-07)
| Piece | Behaviour |
|---|---|
| `StepEnhancements` | Focus moves to the `h1` on step open; ← / → move between steps (→ only if the step is done or the reader is a guest; ignored in inputs and dialogs); scroll position of unfinished read/example steps is remembered in this browser (`localStorage`, key `acad_scroll:<slug>/<n>`) |
| `CompletionNotice` | Landing page after a step shows "Step done" (4 s); after the last step of a module shows "Module complete" until dismissed. Driven by `?done=step` / `?done=module&from=<slug>`, removed from the address on show. Only for signed-in readers finishing a step for the first time |
| Time left | "My path" shows "About n min left": each module's minutes scaled by steps still to do, rounded up to 5 |

Checked: desktop notice, focus, ← key, scroll restore; mobile outline sheet opens/closes (Escape), no horizontal overflow at 375 px; tsc, eslint, 417 tests.

## Still open
Contrast measurement with a tool, quiz intro shortening on mobile, real-device test of the sheet (touch), screen reader pass.
