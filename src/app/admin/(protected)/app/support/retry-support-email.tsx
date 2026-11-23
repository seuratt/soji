"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { retrySupportReplyEmail } from "@/app/admin/support-actions";
import { Button } from "@/components/ui/button";

export function RetrySupportEmail({ ticketId, eventId }: { ticketId: string; eventId: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState(false);

  return (
    <>
      <Button type="button" size="sm" variant="outline" disabled={pending} onClick={() => startTransition(async () => {
        setError(false);
        try {
          setError(!(await retrySupportReplyEmail(ticketId, eventId)));
        } catch {
          setError(true);
        }
        router.refresh();
      })}>{pending ? "A enviar…" : "Tentar enviar email"}</Button>
      {error && <p role="alert" className="text-xs text-destructive">O envio ainda não foi confirmado.</p>}
    </>
  );
}
