# SOJI

The Next.js application serves public discovery pages, candidate tools and administration. The primary Prisma schema targets MySQL. The generated Supabase schema contains only the models selected for PostgreSQL. Read `scripts/gen-supabase-schema.py` before changing a relation.

```mermaid
flowchart LR
  Visitor --> Jobs
  Candidate --> Workspace
  Operator --> Admin
  Jobs & Workspace & Admin --> Services
  Services --> MySQL
  Services --> Supabase
  Services --> Providers
```

A job can be browsed anonymously. Candidate actions depend on session and access checks. Keep CV text, message content and provider responses out of diagnostics. Use synthetic records for tests.

[ADR 001](docs/decisions/001-delivery.md) · [Runbook](docs/deployment/README.md)
