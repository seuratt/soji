"use client";

import { useEffect } from "react";

/**
 * Sets the visitor mark the bot gate asks for before a filtered Worldwide/Tech list (lib/bot-gate.ts), so people who open a
 * list and then pick filters never see the check page. Renders nothing.
 */
export function VisitorMark({ token }: { token: string }) {
  useEffect(() => {
    if (!token || document.cookie.includes(`soji_v=${token}`)) return;
    document.cookie = `soji_v=${token};path=/;max-age=172800;samesite=lax${location.protocol === "https:" ? ";secure" : ""}`;
  }, [token]);
  return null;
}
