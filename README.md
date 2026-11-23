# SOJI

Job board for remote AI training, RLHF, and model evaluation roles (Mercor, Micro1, and others). Next.js App Router, Prisma/MySQL, next-intl (EN/PT/ES), NextAuth.

## Local development

Requires a local MySQL server (e.g. `brew install mysql && brew services start mysql`).

```bash
npm install
cp .env.example .env   # then fill in DATABASE_URL, AUTH_SECRET, ADMIN_EMAIL, ADMIN_PASSWORD
npx prisma migrate dev
npm run db:seed
npm run dev
```

- Site: http://localhost:3000
- Admin: http://localhost:3000/admin (sign in with `ADMIN_EMAIL`/`ADMIN_PASSWORD` from `.env`)

## Structure

- `src/app/(site)/[locale]/*` — public site (home, jobs, blog, about, legal), localized
- `src/app/admin/*` — internal job management panel (NextAuth-protected, not localized)
- `prisma/schema.prisma` — Job / JobTranslation / Article / ArticleTranslation / User
- `src/messages/{en,pt,es}.json` — UI copy per locale
- `prisma/seed.ts` — admin user + placeholder jobs/articles

## Deploying

See [DEPLOY.md](./DEPLOY.md) for Hostinger Business Web Hosting instructions.
