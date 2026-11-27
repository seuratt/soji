"use client";

import * as React from "react";
import { GraduationCap } from "lucide-react";
import { Section } from "@/components/app/v2/ui/section";
import { List } from "@/components/app/v2/ui/list";
import { Row, RowIcon } from "@/components/app/v2/ui/row";
import type { TodayData } from "./today-screen";

/** Academy on Hoje (APP-522): one row with the module of the next step ("Módulo 3 de 6 · 12 min"), only with access. */
export function AcademyRow({ academy }: { academy: NonNullable<TodayData["academy"]> }) {
  return (
    <Section title={academy.title}>
      <List>
        <Row leading={<RowIcon icon={<GraduationCap />} />} title={academy.module} meta={academy.meta} href={academy.href} chevron />
      </List>
    </Section>
  );
}
