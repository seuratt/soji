import { requireApp } from "@/lib/app/gate";
import { currentAccess } from "@/lib/app/entitlements-server";
import { getCv } from "@/lib/app/cv-storage";

export const dynamic = "force-dynamic";

/**
 * APP-552 · the person's own imported CV file (Perfil › Importar do CV), so "Candidatar" with "Um CV que já tens" can hand
 * it back for the listing or the e-mail. Only the signed-in owner, every plan (it is their file); never cached.
 */
export async function GET() {
  await requireApp();
  const { account } = await currentAccess();
  if (!account) return new Response(null, { status: 401 });
  const file = await getCv(account.id).catch(() => null);
  if (!file) return new Response(null, { status: 404 });
  // Older rows store the MIME type, newer ones "pdf" / "docx".
  const docx = /docx|word/i.test(file.fileType);
  const type = docx ? "application/vnd.openxmlformats-officedocument.wordprocessingml.document" : "application/pdf";
  const ext = docx ? "docx" : "pdf";
  const name = file.fileName.replace(/\.(pdf|docx)$/i, "") || "cv";
  const ascii = name.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^\w.-]+/g, "-").slice(0, 80) || "cv";
  return new Response(new Uint8Array(file.fileData), {
    headers: {
      "content-type": type,
      "content-disposition": `attachment; filename="${ascii}.${ext}"; filename*=UTF-8''${encodeURIComponent(name)}.${ext}`,
      "cache-control": "no-store",
      "x-content-type-options": "nosniff",
    },
  });
}
