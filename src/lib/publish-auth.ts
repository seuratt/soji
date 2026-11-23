import { timingSafeEqual } from "crypto";

export function isAuthorizedPublishRequest(req: Request): boolean {
  const expected = process.env.PUBLISH_API_KEY;
  if (!expected) return false;

  const header = req.headers.get("authorization") ?? "";
  const provided = header.startsWith("Bearer ") ? header.slice(7) : "";
  if (!provided) return false;

  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;

  return timingSafeEqual(a, b);
}
