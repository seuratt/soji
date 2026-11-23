import { createHash, randomUUID } from "node:crypto";
import type { Prisma } from "@/generated/prisma-supabase";
import { appDb, lockAppAccount, usingAppPostgres } from "@/lib/app/db";
import { CV_BUCKET, drainDataCleanup, enqueueCleanup } from "@/lib/app/data-cleanup";
import { openCv, sealCv } from "@/lib/app/secret-box";
import { sdb } from "@/lib/supabase-db";
import { supabaseAdmin } from "@/lib/supabase/admin";

export const MAX_CV_BYTES = 5 * 1024 * 1024;
const VERSION = 1;
export const cvHash = (bytes: Uint8Array) => createHash("sha256").update(bytes).digest("hex");

export async function putCv(accountId: string, bytes: Uint8Array, fileType: string, fileName: string, imported?: { id: string; createdAt: Date }) {
  if (!bytes.length || bytes.length > MAX_CV_BYTES || !["pdf", "docx"].includes(fileType)) throw new Error("Invalid CV file");
  const fields = { fileName: fileName.slice(0, 191), fileType, fileSize: bytes.length };
  if (!usingAppPostgres()) {
    if (imported) throw new Error("CV import requires local PostgreSQL");
    const data = { ...fields, fileData: Buffer.from(bytes) };
    return appDb().proCvFile.upsert({
      where: { accountId },
      create: { accountId, ...data },
      update: { ...data, createdAt: new Date() },
    });
  }

  if (!/^[a-zA-Z0-9_-]+$/.test(accountId)) throw new Error("Invalid CV owner");
  const path = `${accountId}/${randomUUID()}.bin`;
  const boxed = sealCv(bytes, path);
  const sha256 = cvHash(bytes);
  const bucket = supabaseAdmin().storage.from(CV_BUCKET);
  const db = sdb();
  // Recover an upload whose process dies before the transaction can publish its metadata.
  const stage = await enqueueCleanup(db, "cv", path, new Date(Date.now() + 60 * 60_000));
  const result = await db.$transaction(async (tx) => {
    const [account] = await lockAppAccount(tx, accountId);
    if (!account || account.deletedAt) throw new Error("CV owner unavailable");
    const previous = await tx.proCvFile.findUnique({ where: { accountId } });
    if (previous?.storagePath && imported) {
      await tx.appDataCleanup.delete({ where: { id: stage.id } });
      return { file: previous };
    }
    if (imported && previous?.fileData && cvHash(previous.fileData) !== sha256) {
      throw new Error("Existing local CV differs from the source");
    }
    const { error } = await bucket.upload(path, boxed, { contentType: "application/octet-stream", upsert: false });
    if (error) throw new Error("CV upload failed");
    const data = { ...fields, storagePath: path, sha256, encVersion: VERSION, fileData: null };
    const file = await tx.proCvFile.upsert({
      where: { accountId },
      create: { accountId, ...data, ...imported },
      update: { ...data, createdAt: imported?.createdAt ?? new Date() },
    });
    const obsolete = previous?.storagePath && await enqueueCleanup(tx, "cv", previous.storagePath);
    await tx.appDataCleanup.delete({ where: { id: stage.id } });
    return { file, obsolete };
  }, { maxWait: 10_000, timeout: 30_000 });
  if (result.obsolete) await drainDataCleanup([result.obsolete.id]).catch(() => {});
  return result.file;
}

export async function getCv(accountId: string, fileId?: string) {
  if (usingAppPostgres()) {
    return sdb().$transaction(async (tx) => {
      const [owner] = await lockAppAccount(tx, accountId);
      if (!owner || owner.deletedAt) return null;
      return readCv(accountId, await tx.proCvFile.findUnique({ where: { accountId } }), fileId);
    }, { maxWait: 10_000, timeout: 20_000 });
  }
  return readCv(accountId, await appDb().proCvFile.findUnique({ where: { accountId } }), fileId);
}

async function readCv(
  accountId: string,
  row: import("@/generated/prisma-supabase").ProCvFile | import("@prisma/client").ProCvFile | null,
  fileId?: string,
) {
  if (!row || (fileId && row.id !== fileId)) return null;
  const { id, fileName, fileType, fileSize } = row;
  if (!("storagePath" in row) || !row.storagePath) {
    return row.fileData ? { id, fileName, fileType, fileSize, fileData: Buffer.from(row.fileData) } : null;
  }
  const path = row.storagePath;
  if (row.encVersion !== VERSION || !path.startsWith(`${accountId}/`) ||
      !/^[a-f0-9-]{36}\.bin$/.test(path.slice(accountId.length + 1))) throw new Error("Invalid CV storage metadata");
  const { data, error } = await supabaseAdmin().storage.from(CV_BUCKET).download(path);
  if (error || !data || data.size !== fileSize + 29) throw new Error("Stored CV unavailable");
  const fileData = openCv(Buffer.from(await data.arrayBuffer()), path);
  if (fileData.length !== fileSize || cvHash(fileData) !== row.sha256) throw new Error("Stored CV failed integrity check");
  return { id, fileName, fileType, fileSize, fileData };
}

/** Called in the account-deletion transaction while holding the owner row lock. */
export async function deleteCv(tx: Prisma.TransactionClient, accountId: string) {
  const row = await tx.proCvFile.findUnique({ where: { accountId }, select: { storagePath: true } });
  const cleanup = row?.storagePath ? await enqueueCleanup(tx, "cv", row.storagePath) : null;
  await tx.proCvFile.deleteMany({ where: { accountId } });
  return cleanup?.id;
}
