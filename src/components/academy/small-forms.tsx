"use client";

import { useState, useTransition } from "react";
import { deleteAccount, resendVerification } from "@/app/actions/academy-auth";
import { setShowFullName } from "@/app/actions/academy-learn";
import type { LearnCopy } from "@/lib/academy/copy-learn";

export function ResendVerification({ c }: { c: LearnCopy["dash"] }) {
  const [pending, start] = useTransition();
  const [sent, setSent] = useState(false);
  return (
    <button type="button" disabled={pending || sent} onClick={() => start(async () => { await resendVerification(); setSent(true); })} className="min-h-11 text-sm font-semibold text-accent-strong underline disabled:opacity-60">{sent ? "✓" : c.verifyResend}</button>
  );
}

export function ShowNameToggle({ c, initial }: { c: LearnCopy["dash"]; initial: boolean }) {
  const [on, setOn] = useState(initial);
  const [pending, start] = useTransition();
  return (
    <label className="flex items-start gap-3 text-sm text-text">
      <input type="checkbox" checked={on} disabled={pending} onChange={(e) => { const v = e.target.checked; setOn(v); start(() => setShowFullName(v)); }} className="mt-1 size-5 shrink-0" />
      {c.showName}
    </label>
  );
}

export function DeleteAccount({ c }: { c: LearnCopy["dash"] }) {
  const [pending, start] = useTransition();
  return (
    <button type="button" disabled={pending} onClick={() => { if (window.confirm(c.deleteConfirm)) start(() => deleteAccount()); }} className="min-h-11 text-sm text-text-muted underline hover:text-text">{c.delete}</button>
  );
}
