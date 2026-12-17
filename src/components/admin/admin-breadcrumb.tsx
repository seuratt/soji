"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Fragment } from "react";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";

const LABELS: Record<string, string> = {
  admin: "Dashboard",
  app: "SOJI App",
  jobs: "Jobs",
  blog: "Blog",
  newsletter: "Newsletter",
  applications: "Applications",
  emails: "Emails",
  analytics: "Analytics",
  experiments: "Experiments",
  partners: "Data partners",
  cv: "CV Review",
  new: "New",
  edit: "Edit",
};

export function AdminBreadcrumb() {
  const pathname = usePathname();
  const parts = pathname.split("/").filter(Boolean);
  // Hide opaque ids (cuid) from the trail
  const crumbs = parts
    .map((part, i) => ({ part, href: "/" + parts.slice(0, i + 1).join("/") }))
    .filter(({ part }) => LABELS[part]);

  return (
    <Breadcrumb>
      <BreadcrumbList>
        {crumbs.map((c, i) => {
          const last = i === crumbs.length - 1;
          return (
            <Fragment key={c.href}>
              {i > 0 && <BreadcrumbSeparator className="hidden sm:block" />}
              <BreadcrumbItem className={last ? undefined : "hidden sm:block"}>
                {last ? (
                  <BreadcrumbPage>{LABELS[c.part]}</BreadcrumbPage>
                ) : (
                  <BreadcrumbLink asChild>
                    <Link href={c.href}>{LABELS[c.part]}</Link>
                  </BreadcrumbLink>
                )}
              </BreadcrumbItem>
            </Fragment>
          );
        })}
      </BreadcrumbList>
    </Breadcrumb>
  );
}
