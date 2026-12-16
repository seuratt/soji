import { readFile } from "node:fs/promises";
import path from "node:path";
import { ImageResponse } from "next/og";
import { requireApp } from "@/lib/app/gate";
import { currentAccess } from "@/lib/app/entitlements-server";
import { appLocale, appPath } from "@/lib/app/copy";
import { appDb } from "@/lib/app/db";
import { appSettingsCached, gameSwitchOn, gameView } from "@/lib/app/gamification/service";
import { friendView } from "@/lib/app/avi/social-server";
import { isShareKind } from "@/lib/app/avi/social";
import { AVI_SOCIAL_COPY, fillS } from "@/lib/app/copy-avi-social";

export const dynamic = "force-dynamic";

let mascot: Promise<string | null> | null = null;
const mascotData = () =>
  (mascot ??= readFile(path.join(process.cwd(), "public/app/mascot/celebrar-320.png"))
    .then((b) => `data:image/png;base64,${b.toString("base64")}`)
    .catch(() => null));

/**
 * Avi fase 6 · the share card (1080×1350). Numbers are always the signed-in person's own, read here (never from the
 * query): no company, role, name or e-mail is ever drawn. Behind `avi_social` and the game switch.
 */
export async function GET(req: Request, { params }: { params: Promise<{ locale: string }> }) {
  await requireApp();
  const { account } = await currentAccess();
  if (!account) return new Response(null, { status: 401 });
  const s = await appSettingsCached();
  if (!(s.aviSocial || process.env.NODE_ENV === "development") || !(await gameSwitchOn(account, s))) return new Response(null, { status: 404 });
  const kind = new URL(req.url).searchParams.get("kind");
  if (!isShareKind(kind)) return new Response(null, { status: 400 });
  const l = appLocale((await params).locale);
  const c = AVI_SOCIAL_COPY[l].share;
  const game = await gameView(account.id, account.email, account.timezone, appPath(l)).catch(() => null);
  let n = 0;
  if (kind === "apply") n = game?.week.done ?? 0;
  else if (kind === "lesson") n = await appDb().proGameEvent.count({ where: { accountId: account.id, kind: "lesson_done" } });
  else {
    const f = await friendView(account);
    n = f.state === "paired" ? f.days : 0;
  }
  const streak = game?.streak.days ?? 0;
  const img = await mascotData();
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: "90px 84px", background: "linear-gradient(160deg, #4f46e5 0%, #3730a3 60%, #1e1b4b 100%)", color: "#fff", fontFamily: "sans-serif" }}>
        <div style={{ fontSize: 34, color: "#c7d2fe", letterSpacing: 2 }}>SOJI</div>
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 30 }}>
          {/* eslint-disable-next-line @next/next/no-img-element -- satori draws plain img only */}
          {img && <img src={img} width={320} height={320} alt="" />}
          <div style={{ fontSize: 68, fontWeight: 700, lineHeight: 1.1, textAlign: "center" }}>{c[kind].title}</div>
          <div style={{ fontSize: 46, color: "#ffd27a", textAlign: "center" }}>{fillS(c[kind].line, { n })}</div>
          {streak > 1 && <div style={{ fontSize: 40, color: "#e0e7ff" }}>{fillS(c.streak, { n: streak })}</div>}
        </div>
        <div style={{ fontSize: 32, color: "#c7d2fe" }}>{c.foot}</div>
      </div>
    ),
    { width: 1080, height: 1350, headers: { "cache-control": "private, no-store" } },
  );
}
