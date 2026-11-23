import { appDb } from "@/lib/app/db";
import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { getAppAdminActor } from "@/lib/admin/app-access";
import { recordAppAdminAudit } from "@/lib/admin/app-audit";
import { prisma } from "@/lib/prisma";
import { REMOVED_PREFIX } from "@/lib/pro/waitlist";

export const dynamic = "force-dynamic";

const cell = (v: unknown) => {
  const s = v === null || v === undefined ? "" : String(v);
  // a leading = + - @ is neutralised so a spreadsheet never runs it as a formula
  return `"${s.replace(/"/g, '""').replace(/^([=+\-@])/, "'$1")}"`;
};

/** SOJI Pro founder list as CSV (admin only). People who removed themselves are left out. */
export async function GET() {
  const session = await auth();
  const actor = await getAppAdminActor(session?.user);
  if (!actor?.capabilities.has("pilot:admin") || !actor.capabilities.has("accounts:manage")) {
    return new NextResponse(null, { status: 404 });
  }
  const rows = await appDb().proWaitlist.findMany({ where: { NOT: { email: { startsWith: REMOVED_PREFIX } } }, orderBy: { createdAt: "asc" } });
  await recordAppAdminAudit(prisma, { actor, capability: "pilot:admin" }, {
    targetId: "founder-list", targetType: "FOUNDER_LIST", action: "EXPORT", reason: "FOUNDER_CSV",
  });
  const head = ["email", "locale", "source", "signed_up_at", "confirmed_at", "group", "seat", "mail_error"];
  const lines = rows.map((r) => [r.email, r.locale, r.source, r.createdAt.toISOString(), r.confirmedAt?.toISOString() ?? "", r.wave ?? "", r.seat ?? "", r.mailError ?? ""].map(cell).join(","));
  return new NextResponse([head.join(","), ...lines].join("\n"), {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="soji-pro-list-${new Date().toISOString().slice(0, 10)}.csv"`, "Cache-Control": "no-store" },
  });
}
