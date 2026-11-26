# SOJI App v2 (redesign)

Code of the UX/UI redesign. Only v2 tokens (`src/app/(app)/app-v2.css`), never literal colours, sizes or durations.
Reference (mandatory for every App screen): `docs/design-system/SOJI_APP_UI.md`.
Shown only when `uiVersion()` returns "v2" (switch `app_v2`). Plan and rules:
`Candidaturas em Bulk/Estrategia Social/soji-app/PLANO_REDESIGN_UX_UI.md`.

- `ui/` primitives (APP-501 to APP-510)
- `hooks/` hooks (undo, URL layers, count-up, delayed flag, focus return)
- `kit/` demos for `/app/kit` (may force states)
- `screens/`, `shell/`, `capture/` screens (checked by `src/lib/app/v2-library-guard.test.ts`)
- `ui-version-context.tsx` `useUiVersion()`
