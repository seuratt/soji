-- Spec ESPECIFICACAO_SUPABASE_APP_FUNDADORES_2026-11-19 DEC-18 / B6 / C1.
-- All app data is read and written by the server only (Prisma over the Postgres connection). The public Data API (anon /
-- authenticated keys) must see nothing: RLS on every table with no policies, and no table privileges for those roles.
DO $$
DECLARE t record;
BEGIN
  FOR t IN SELECT tablename FROM pg_tables WHERE schemaname = 'public' LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t.tablename);
    EXECUTE format('REVOKE ALL ON TABLE public.%I FROM anon, authenticated', t.tablename);
  END LOOP;
END $$;

-- Tables created later by migrations get no API privileges either (each new table must still enable RLS in its migration).
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM anon, authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON SEQUENCES FROM anon, authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON FUNCTIONS FROM anon, authenticated;

-- C1: private bucket for app CV files. Objects are AES-256-GCM ciphertext (APP_DATA_KEY), so the type is octet-stream.
-- 6 MB: the 5 MB upload limit (MAX_UPLOAD_BYTES) plus encryption overhead. No storage policies: only the service role reaches it.
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('cv-files', 'cv-files', false, 6291456, ARRAY['application/octet-stream'])
ON CONFLICT (id) DO UPDATE SET public = false, file_size_limit = EXCLUDED.file_size_limit, allowed_mime_types = EXCLUDED.allowed_mime_types;
