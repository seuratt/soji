-- Fixture data for src/lib/app/postgres.integration.test.ts on the local Supabase stack only.
INSERT INTO "AcademyModule" (id, slug, "order", free, minutes, published)
VALUES ('pg-fixture-module', 'pg-fixture', -1000, true, 5, true) ON CONFLICT (slug) DO NOTHING;
INSERT INTO "AcademyModuleTranslation" (id, "moduleId", locale, title, summary, goals)
VALUES ('pg-fixture-module-pt', 'pg-fixture-module', 'pt', 'Catálogo Postgres', 'Fixture', '- Fixture')
ON CONFLICT ("moduleId", locale) DO NOTHING;
