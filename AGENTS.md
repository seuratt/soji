<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# SOJI App UI: the v2 library is mandatory
Any change, new feature or improvement in the SOJI App (`/[locale]/app`) uses **only** the v2 library: components in `src/components/app/v2/ui`, hooks in `src/components/app/v2/hooks`, tokens `--v2-*` in `src/app/(app)/app-v2.css`, formats in `src/lib/app/format.ts`. Read **`docs/design-system/SOJI_APP_UI.md`** first (catalogue, when to use what, screen patterns, delivery checklist) and look at `/app/kit?ui=v2` in `npm run dev`.
- No shadcn `@/components/ui/*`, v1 App components, literal colours, native `<select>`, `window.confirm`, `CardShell` or `LockedPreview` in App screens: `src/lib/app/v2-library-guard.test.ts` fails on them.
- Nothing fits? Add a component to the library (doc §8): `v2/ui/` + kit demo + doc section + tests, reviewed by the Lead Designer.
- Before delivering: `npm test` and `node scripts/ux/shots.mjs` (see the doc checklist §11).


# SOJI App (subscription, `/[locale]/app`)
Work on the SOJI App is tracked as tickets. Before touching anything under `src/app/(app)`, `src/lib/app` or `src/components/app`, read
`/Users/pedroserra/Documents/Projects/Candidaturas em Bulk/Estrategia Social/soji-app/README.md` (protocol), then `HANDOFF.md` and the ticket you pick.
Spec: `Candidaturas em Bulk/Estrategia Social/ESPECIFICACAO_SOJI_APP_SUBSCRICAO_2026-11-10.md`. Design: `docs/design-system/SOJI_APP_UI.md` (v2 library, mandatory); `APP_DESIGN_SYSTEM.md` is the short overview of the same v2 system (v1 removed in APP-539).
Log every session in the ticket's "Registo de trabalho" and update BOARD.md + HANDOFF.md.
