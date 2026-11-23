import { StatusPill, type Tone } from "@/components/admin/status-pill";
import { invitationKinds, invitationStates, type InvitationState } from "@/lib/app/invitation-status";

const tones: Record<InvitationState, Tone> = {
  ACCEPTED: "success", EXPIRED: "neutral", PENDING: "info", SENT: "info", UNKNOWN: "warning", FAILED: "danger",
};
const contrast: Partial<Record<Tone, string>> = {
  neutral: "text-neutral-700 dark:text-neutral-300", info: "text-blue-800 dark:text-blue-300",
  success: "text-green-800 dark:text-green-300", warning: "text-amber-900 dark:text-amber-300",
  danger: "text-red-800 dark:text-red-300",
};
const date = new Intl.DateTimeFormat("pt-PT", { dateStyle: "short", timeStyle: "short", timeZone: "Europe/Lisbon" });

export function InvitationPill({ state }: { state: InvitationState }) {
  const tone = tones[state];
  return <StatusPill tone={tone} className={contrast[tone]}>{invitationStates[state]}</StatusPill>;
}

export function InvitationTimestamp({ value }: { value: Date | null }) {
  return value ? <time dateTime={value.toISOString()}>{date.format(value)}</time> : <span>—</span>;
}

export function invitationKindLabel(kind: string) {
  return Object.hasOwn(invitationKinds, kind) ? invitationKinds[kind as keyof typeof invitationKinds] : "Por confirmar";
}
