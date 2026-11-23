import type { CvStructure } from "@/lib/cv/structure";
import type { PdfTemplate } from "@/lib/cv/pdf";

const T: Record<PdfTemplate, { page: string; name: string; head: string; body: string; sub: string }> = {
  classic: { page: "p-6 text-[11px] leading-[1.45]", name: "text-[18px] font-semibold text-[#2f5fe0]", head: "mt-3 border-b border-[#2f5fe0] pb-0.5 text-[10px] font-semibold uppercase tracking-wide text-[#2f5fe0]", body: "mt-1", sub: "font-semibold" },
  compact: { page: "p-4 text-[9.5px] leading-[1.35]", name: "text-[16px] font-semibold text-[#1f2937]", head: "mt-2 border-b border-[#b8bdc7] pb-0.5 text-[9px] font-semibold uppercase tracking-wide text-[#1f2937]", body: "mt-0.5", sub: "font-semibold" },
  modern: { page: "p-8 text-[11px] leading-[1.55]", name: "text-[22px] font-semibold text-[#1f2937]", head: "mt-4 border-b-2 border-[#b8bdc7] pb-0.5 text-[10px] font-semibold uppercase tracking-widest text-[#1f2937]", body: "mt-1.5", sub: "font-semibold" },
};

/** The CV as a page, in the look of the chosen layout. A preview of the same text the PDF carries; the PDF is built by the server. */
export function CvHtmlPreview({ doc, template, contact, order, maxBullets = 4 }: { doc: CvStructure; template: PdfTemplate; contact?: string; order?: string[]; maxBullets?: number }) {
  const t = T[template];
  const reach = [doc.contact?.email, doc.contact?.phone, doc.contact?.location].filter(Boolean).join(" | ") || contact;
  return (
    <div className={`aspect-[1/1.41] w-full overflow-hidden rounded-md bg-white font-sans text-neutral-900 shadow-md ${t.page}`} aria-hidden>
      {doc.name && <p className={t.name}>{doc.name}</p>}
      {reach && <p className="text-neutral-500">{reach}</p>}
      {doc.headline && <p className="mt-1 font-semibold">{doc.headline}</p>}
      {sectionOrder(order).map((k) => (
        <SectionView key={k} k={k} doc={doc} t={t} maxBullets={maxBullets} />
      ))}
    </div>
  );
}

const DEFAULT = ["summary", "experience", "education", "skills", "languages"];
const sectionOrder = (order?: string[]) => [...(order ?? []).filter((k, i, a) => DEFAULT.includes(k) && a.indexOf(k) === i), ...DEFAULT.filter((k) => !(order ?? []).includes(k))];

function SectionView({ k, doc, t, maxBullets }: { k: string; doc: CvStructure; t: (typeof T)[PdfTemplate]; maxBullets: number }) {
  if (k === "summary" && doc.summary) return (<><p className={t.head}>Summary</p><p className={`${t.body} line-clamp-4`}>{doc.summary}</p></>);
  if (k === "experience" && doc.experience.length > 0)
    return (
      <>
        <p className={t.head}>Experience</p>
        {doc.experience.slice(0, 4).map((r, i) => (
          <div key={i} className={t.body}>
            <p className="flex justify-between gap-2"><span className={t.sub}>{[r.title, r.company].filter(Boolean).join(", ")}</span><span className="shrink-0 text-neutral-500">{[r.start, r.end].filter(Boolean).join(" - ")}</span></p>
            <ul className="ml-3 list-disc">{r.bullets.slice(0, maxBullets).map((b, j) => <li key={j} className="line-clamp-2">{b}</li>)}</ul>
          </div>
        ))}
      </>
    );
  if (k === "education" && doc.education.length > 0) return (<><p className={t.head}>Education</p>{doc.education.slice(0, 2).map((e, i) => <p key={i} className={t.body}>{[e.degree, e.institution, e.year].filter(Boolean).join(", ")}</p>)}</>);
  if (k === "skills" && doc.skills.length > 0) return (<><p className={t.head}>Skills</p><p className={`${t.body} line-clamp-2`}>{doc.skills.join(", ")}</p></>);
  if (k === "languages" && doc.languages.length > 0) return (<><p className={t.head}>Languages</p><p className={`${t.body} line-clamp-2`}>{doc.languages.join(", ")}</p></>);
  return null;
}
