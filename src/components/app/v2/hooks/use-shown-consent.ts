"use client";

import * as React from "react";

/**
 * R4-M1 · a consent box tied to the VERSION of the text it shows. Ticking remembers that version; when the shown text
 * changes (the state reloads after the admin switch flipped), the box is unticked again, and `version` is what the server
 * receives (null when not ticked). The server stores the consent only if that version is still the current one.
 */
export function useShownConsent(shown: string | null | undefined): { checked: boolean; set: (v: boolean) => void; version: string | null } {
  const [ticked, setTicked] = React.useState<string | null>(null);
  const checked = !!shown && ticked === shown;
  const set = React.useCallback((v: boolean) => setTicked(v && shown ? shown : null), [shown]);
  return { checked, set, version: checked ? shown! : null };
}
