"use client";

import { CvEditor } from "./cv-editor";
import { ProfileScreen, type ProfileScreenProps } from "./v2/screens/profile/profile-screen";
import type { CvEditorSlot } from "./v2/screens/profile/cv-list";

/**
 * Temporary bridge (APP-530 → APP-532): Perfil v2 with the v1 CV editor (`cv-editor.tsx`, a step-by-step modal with a
 * live preview). The v2 library guard forbids v1 imports inside `v2/`, so the editor is injected here. The v2 list asks
 * "Sair sem guardar?" with the v2 AlertDialog (`onDiscardRequest`) instead of window.confirm. Rebuilding the editor
 * with v2 components is left to APP-532.
 */
const renderCvEditor: CvEditorSlot = ({ v, c, pending, onClose, onSave, onDiscardRequest, initial, onDraft }) => (
  <CvEditor key={v.id} v={v} c={c} pending={pending} onClose={onClose} onSave={onSave} onDiscardRequest={onDiscardRequest} initial={initial} onDraft={onDraft} />
);

export function ProfileV2Bridge(p: Omit<ProfileScreenProps, "renderCvEditor">) {
  return <ProfileScreen {...p} renderCvEditor={renderCvEditor} />;
}
