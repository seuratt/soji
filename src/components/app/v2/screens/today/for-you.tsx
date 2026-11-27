"use client";

import * as React from "react";
import Link from "next/link";
import { Section } from "@/components/app/v2/ui/section";
import { List } from "@/components/app/v2/ui/list";
import { Button } from "@/components/app/v2/ui/button";
import { JobRow } from "@/components/app/v2/screens/jobs/job-row";
import type { JOBS_COPY } from "@/lib/app/copy-jobs";
import type { TodayData } from "./today-screen";

type JobsCopy = (typeof JOBS_COPY)["en"];

/**
 * Vagas para ti on Hoje (APP-522): the first 4 picks as v2 job rows, without the compare checkbox and without the
 * score (R3.1). A row goes to Vagas with that job's panel open (`/jobs?job=slug`): one panel, one place, and Back
 * returns here. Empty: when the picks arrive, plus a link to every job.
 */
export function ForYou({ data, c, locale }: { data: NonNullable<TodayData["forYou"]>; c: JobsCopy; locale: string }) {
  const jobHref = (slug: string) => `${data.allHref}?job=${encodeURIComponent(slug).replace(/%3A/gi, ":")}`;
  return (
    <Section
      title={data.title}
      action={
        data.total > 0 ? (
          <Button asChild variant="link" size="sm">
            <Link href={data.allHref}>{data.seeAll}</Link>
          </Button>
        ) : undefined
      }
    >
      {data.jobs.length ? (
        <List className="v2-stagger">
          {data.jobs.map((job) => (
            <JobRow key={job.slug} job={job} c={c} locale={locale} now={data.now} href={jobHref(job.slug)} />
          ))}
        </List>
      ) : (
        <p className="v2-body text-v2-fg-2">
          {data.empty}{" "}
          <Button asChild variant="link" size="sm">
            <Link href={data.emptyHref}>{data.emptyLink}</Link>
          </Button>
        </p>
      )}
    </Section>
  );
}
