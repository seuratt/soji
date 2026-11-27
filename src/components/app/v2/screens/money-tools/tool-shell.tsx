"use client";

import * as React from "react";
import { PageHeader, type PageHeaderProps } from "@/components/app/v2/ui/page-header";
import { EmptyState } from "@/components/app/v2/ui/empty-state";
import { useUpgrade } from "@/components/app/v2/trial/trial-dialog";

/**
 * A Dinheiro tool page in v2 (APP-532 part B): the page header with "← Dinheiro" and, for a paid tool on the free plan,
 * one empty state with the single upsell (R4, APP-523) instead of the content.
 */
export function ToolPage({
  header,
  locked,
  children,
}: {
  header: PageHeaderProps;
  locked?: { title: string; body: string; trial: string; plan: string } | null;
  children?: React.ReactNode;
}) {
  return (
    <>
      <PageHeader {...header} />
      {locked ? <ToolLocked {...locked} /> : children}
    </>
  );
}

function ToolLocked({ title, body, trial, plan }: { title: string; body: string; trial: string; plan: string }) {
  const upgrade = useUpgrade();
  return <EmptyState illustration="money" title={title} body={body} primary={{ label: upgrade.trialAvailable ? trial : plan, onClick: () => upgrade.open() }} />;
}
