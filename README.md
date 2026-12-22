# SOJI · Hiring and Pro

[Architecture](ARCHITECTURE.md) · [Contributing](CONTRIBUTING.md) · [Release](docs/deployment/README.md) · [Security](SECURITY.md) · [Changelog](CHANGELOG.md)

SOJI combines a multilingual job board with a candidate workspace. The public site handles discovery. SOJI Pro helps candidates assess a role, prepare an application and follow up. Avi guides the search. Keep the distinction between a prepared draft and a submitted application when reading product metrics.

## Find the right entry point

| Task | Start here |
| --- | --- |
| Public listing, content or SEO | [Public routes](src/app/%28site%29) and [sitemaps](src/app/sitemaps) |
| Candidate journey | [App routes](src/app/%28app%29) and [app design system](APP_DESIGN_SYSTEM.md) |
| Support and internal operations | [Support](src/app/%28support%29), [admin](src/app/admin) and [admin design system](ADMIN_DESIGN_SYSTEM.md) |
| Shared UI and behaviour | [Components](src/components), [hooks](src/hooks) and [library](src/lib) |
| Translation | [Messages](src/messages) and [internationalisation](src/i18n) for DE, EN, ES, FR, HI, IT and PT |
| Server integration | [API routes](src/app/api), [actions](src/app/actions) and [MCP](src/app/mcp) |
| Data access | [Primary Prisma schema](prisma/schema.prisma) and [Supabase schema](prisma/supabase/schema.prisma) |

## Working locally

Use an isolated development database. The install step generates both Prisma clients. Check the target of each database connection before running migrations or seed scripts.

1. Copy `.env.example` to `.env` and supply development values for the database, authentication and any integration you need. Keep local credentials out of Git.
2. Run `npm ci` with the committed lockfile.
3. For a fresh local MySQL database, run `npx prisma migrate dev` and then `npm run db:seed`. See [seed data](prisma/seed.ts). These steps do not initialise a hosted Supabase project.
4. Run `npm run dev` and open [the site](http://localhost:3000) or [admin](http://localhost:3000/admin) with the local admin account.

## Before opening a change

- Run `npm run lint`, `npm test` (Vitest), `npm run check:claims` and `npm run build` (Next.js with webpack).
- When changing a candidate flow, test signed-out and signed-in entry points, an empty state and a failed request. Check a second locale for text overflow.
- For schema work, review [the Supabase transition checklist](docs/CHECKLIST_TRANSICAO_SUPABASE_2026-11-23.md) before regenerating the secondary schema with `npm run db:supabase:schema`. Review the generated diff separately.

## Delivery and product references

[Hostinger deployment guide](DEPLOY.md) · [Academy design system](ACADEMY_DESIGN_SYSTEM.md) · [Public case study](https://pedroserra.tech/en/work/soji/)

The deployment guide covers the hosting setup. Check the current environment and service configuration before applying any infrastructure changes.
