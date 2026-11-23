import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';

// Install the fixture tools outside the repository with npm install --prefix <dir>.
// This server creates a disposable, in-memory PostgreSQL instance.
if (!process.env.PG_FIXTURE_TOOLS) throw new Error('Set PG_FIXTURE_TOOLS to the local fixture-tools directory');
const require = createRequire(resolve(process.env.PG_FIXTURE_TOOLS, 'package.json'));
const { PGlite } = require('@electric-sql/pglite');
const { citext } = require('@electric-sql/pglite/contrib/citext');
const { PGLiteSocketServer } = require('@electric-sql/pglite-socket');
const db = await PGlite.create({ extensions: { citext } });
await db.exec("CREATE SCHEMA extensions; SET search_path = public, extensions; CREATE ROLE anon; CREATE ROLE authenticated; CREATE SCHEMA storage; CREATE TABLE storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);");
const migration = 'prisma/supabase/migrations';
for (const name of (await readdir(migration, { withFileTypes: true })).filter(d => d.isDirectory()).map(x => x.name).sort()) {
  await db.exec(await readFile(migration + '/' + name + '/migration.sql', 'utf8'));
}
assert.equal((await db.query("select count(*)::int as n from information_schema.table_constraints where constraint_schema='public' and constraint_type='FOREIGN KEY' and constraint_name like '%accountId_fkey'")).rows[0].n,31);
await db.exec(`INSERT INTO "AcademyLearner"(id,email,name) VALUES('test','fixture@example.test','Fixture');
INSERT INTO "JobReport"(id,"accountId","jobRef",reason) VALUES('report','test','job','OTHER');
INSERT INTO "SubEvent"(id,"accountId",type) VALUES('history','test','ENDED');
INSERT INTO "ProWaitlist"(id,email,locale,"tokenHash","tokenAt","consentAt","accountId") VALUES('seat','fixture@example.test','en','fixture',now(),now(),'test');
DELETE FROM "AcademyLearner" WHERE id='test';`);
assert.equal((await db.query('SELECT count(*)::int AS n FROM "JobReport"')).rows[0].n,0);
assert.equal((await db.query('SELECT "accountId" FROM "ProWaitlist"')).rows[0].accountId,null);
assert.equal((await db.query('SELECT count(*)::int AS n FROM "SubEvent"')).rows[0].n,1);
await assert.rejects(db.exec(`INSERT INTO "JobReport"(id,"accountId","jobRef",reason) VALUES('bad','missing','job','OTHER')`), e => e.code === '23503');
assert.equal((await db.query("SELECT count(*)::int AS n FROM pg_tables WHERE schemaname='public' AND rowsecurity")).rows[0].n,49);
await db.exec('SET ROLE anon');
for (const table of ['AcademyModule', 'JobMirror', 'JobTranslationMirror', 'stripe_events', 'AppAuthSession', 'AppDataCleanup']) {
  await assert.rejects(db.exec(`SELECT id FROM "${table}"`), e => e.code === '42501');
}
await db.exec(`RESET ROLE;
INSERT INTO "AcademyModule"(id,slug,"order",published) VALUES('pilot','pg-fixture',1,true);
INSERT INTO "AcademyModuleTranslation"(id,"moduleId",locale,title,summary,goals) VALUES('tr','pilot','pt','Catálogo Postgres','Resumo','Objetivos');
INSERT INTO "AcademyStep"(id,"moduleId","order",kind) VALUES('step','pilot',1,'read');
INSERT INTO "AcademyStepTranslation"(id,"stepId",locale,title,body) VALUES('steptr','step','pt','Etapa','Texto de teste');
`);
const server = new PGLiteSocketServer({ db, port: 55479, host: '127.0.0.1' });
await server.start();
console.log('PostgreSQL local: migrations, FK, cascades, billing retention, RLS passed; fixture server ready');
process.on('SIGINT', async () => { await server.stop(); await db.close(); process.exit(0); });
