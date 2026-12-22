# SOJI · Contributing

Use Node.js 22 and `npm ci`. Start from main on a focused branch. Include a regression test and document changes to permissions or data contracts.

Run `npm run typecheck`, `npm test`, `npm run lint:check`, `npm run check:claims` and `npm run build`. Run `npm run lint` for the complete backlog. The lint check compares file, rule, severity and source line. Remove resolved entries from `docs/lint-baseline.json` after review. Do not refresh it to accept new issues. Database integration cases require their own test environment.

[Architecture](ARCHITECTURE.md) · [Security](SECURITY.md)
