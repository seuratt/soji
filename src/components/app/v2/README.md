# SOJI App v2 (redesign)

Code of the UX/UI redesign. Only v2 tokens (`src/app/(app)/app-v2.css`), never literal colours, sizes or durations.
Reference (mandatory for every App screen): `docs/design-system/SOJI_APP_UI.md`.
Since APP-539 this is the only App UI (the v1 screens and the `app_v2` switch are gone). Plan and rules:
`Candidaturas em Bulk/Estrategia Social/soji-app/PLANO_REDESIGN_UX_UI.md`.

- `ui/` primitives (APP-501 to APP-510)
- `hooks/` hooks (undo, URL layers, count-up, delayed flag, focus return)
- `kit/` demos for `/app/kit` (may force states)
- `screens/`, `shell/`, `capture/` screens (checked by `src/lib/app/v2-library-guard.test.ts`)
