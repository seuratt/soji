# 001 · Delivery boundaries

2026-12-22 · Accepted

Keep schema generation deterministic. The MySQL invitation relation points to a model outside the generated PostgreSQL subset. Filtering that relation at generation time keeps Prisma clients buildable without editing generated output. CI regenerates the file and rejects drift. No migration of invitation data is implied.
