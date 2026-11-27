import * as React from "react";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { Button } from "./button";
import { Illustration, type IllustrationName } from "./illustration";

/** An action of the empty state: a button (`onClick`) or a link (`href`). */
export type EmptyAction = { label: React.ReactNode; icon?: React.ReactNode } & ({ onClick: () => void; href?: never } | { href: string; onClick?: never });

/**
 * Empty state (PLANO_REDESIGN_UX_UI.md §4.9, APP-509): illustration + heading + one sentence + at most one primary
 * action and an optional quiet one. The types allow only one primary (`primary`); `secondary` is always ghost or link.
 * Use it inside a `List` or `Panel` or straight on the page.
 */
export function EmptyState({
  illustration,
  title,
  body,
  primary,
  secondary,
  headingLevel = 2,
  className,
}: {
  illustration?: IllustrationName;
  title: React.ReactNode;
  body?: React.ReactNode;
  primary?: EmptyAction;
  secondary?: EmptyAction & { variant?: "ghost" | "link" };
  headingLevel?: 1 | 2 | 3;
  className?: string;
}) {
  const H = `h${headingLevel}` as "h1" | "h2" | "h3";
  return (
    <div className={cn("v2-empty", className)} data-slot="v2-empty-state">
      {illustration && <Illustration name={illustration} className="v2-empty-ill" />}
      <H className="v2-heading v2-empty-title">{title}</H>
      {body != null && <p className="v2-empty-body">{body}</p>}
      {(primary || secondary) && (
        <div className="v2-empty-actions">
          {primary && <EmptyActionButton action={primary} variant="primary" />}
          {secondary && <EmptyActionButton action={secondary} variant={secondary.variant ?? "ghost"} />}
        </div>
      )}
    </div>
  );
}

function EmptyActionButton({ action, variant }: { action: EmptyAction; variant: "primary" | "ghost" | "link" }) {
  if (action.href != null) {
    return (
      <Button asChild variant={variant}>
        <Link href={action.href}>
          {action.icon}
          {action.label}
        </Link>
      </Button>
    );
  }
  return (
    <Button variant={variant} onClick={action.onClick}>
      {action.icon}
      {action.label}
    </Button>
  );
}
