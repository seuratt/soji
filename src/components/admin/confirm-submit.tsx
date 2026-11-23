"use client";

import { Button } from "@/components/ui/button";

/** Submit button that asks first (destructive or money actions in the admin). */
export function ConfirmSubmit({ message, children, variant = "outline", disabled }: { message: string; children: React.ReactNode; variant?: "outline" | "destructive" | "default"; disabled?: boolean }) {
  return (
    <Button type="submit" size="sm" variant={variant} disabled={disabled} onClick={(e) => { if (!window.confirm(message)) e.preventDefault(); }}>
      {children}
    </Button>
  );
}
