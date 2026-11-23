/**
 * Client-side guard for CV uploads (QA B-01). The server action body limit is 6 MB; a bigger file never reaches the action and the
 * page crashed. Check the size first, and turn any thrown error (413, network) into a normal error code.
 */
export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

export function fileTooLarge(fd: FormData): boolean {
  const f = fd.get("file");
  return f instanceof File && f.size > MAX_UPLOAD_BYTES;
}

export async function callUpload<T>(fn: () => Promise<T>): Promise<T | { ok: false; error: "file_too_large" | "file_unreadable" }> {
  try {
    return await fn();
  } catch (e) {
    const msg = e instanceof Error ? e.message : "";
    return { ok: false, error: /exceeded|413|too large/i.test(msg) ? "file_too_large" : "file_unreadable" };
  }
}
