import Image from "next/image";

const LOGOS: Record<string, string> = {
  mercor: "/logos/mercor.png",
  micro1: "/logos/micro1.png",
};

function logoFor(company: string) {
  const key = company.trim().toLowerCase().replace(/\s+/g, "");
  return LOGOS[key];
}

export function CompanyLogo({
  company,
  className = "h-9 w-9",
}: {
  company: string;
  className?: string;
}) {
  const src = logoFor(company);

  if (src) {
    return (
      <span
        className={`inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full border border-surface-border bg-white ${className}`}
      >
        <Image src={src} alt={company} width={36} height={36} className="h-full w-full object-cover" />
      </span>
    );
  }

  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center rounded-full border border-surface-border bg-white/5 text-xs font-semibold text-text-muted ${className}`}
    >
      {company.slice(0, 2).toUpperCase()}
    </span>
  );
}
