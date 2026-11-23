import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatSalary(
  min: number | null,
  max: number | null,
  currency: string,
  perHour = true,
) {
  if (!min && !max) return null;
  const fmt = (n: number) =>
    new Intl.NumberFormat("en-US", {
      style: "currency",
      currency,
      maximumFractionDigits: 0,
    }).format(n);

  // Listed pay is always hourly: show the unit so a card never reads as a flat fee per job.
  const unit = perHour ? "/h" : "";
  if (min && max) return min === max ? `${fmt(min)}${unit}` : `${fmt(min)} – ${fmt(max)}${unit}`;
  if (min) return `From ${fmt(min)}${unit}`;
  if (max) return `Up to ${fmt(max)}${unit}`;
  return null;
}

export function formatDate(date: Date, locale: string) {
  const options: Intl.DateTimeFormatOptions = { year: "numeric", month: "long", day: "numeric" };
  try {
    return new Intl.DateTimeFormat(locale, options).format(date);
  } catch {
    // a request for a path that is not a language ("/wp-login") must not throw
    return new Intl.DateTimeFormat("en", options).format(date);
  }
}
