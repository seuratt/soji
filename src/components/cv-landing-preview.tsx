import type { CvStructure } from "@/lib/cv/structure";

/** Readable document excerpt for the landing. It never clamps text or changes the editor's A4 preview. */
export function CvLandingPreview({ doc }: { doc: CvStructure }) {
  return (
    <div lang="en" className="rounded-xl bg-white p-6 font-sans text-sm leading-relaxed text-neutral-800 shadow-sm sm:p-10">
      <p className="text-2xl font-semibold tracking-tight text-[#2f5fe0]">{doc.name}</p>
      <p className="mt-1 text-xs text-neutral-600">{doc.contact.email}</p>
      <p className="mt-4 font-semibold">{doc.headline}</p>
      <h3 className="mt-6 border-b border-[#2f5fe0]/40 pb-1 text-xs font-semibold uppercase tracking-wide text-[#2f5fe0]">Summary</h3>
      <p className="mt-2">{doc.summary}</p>
      <h3 className="mt-6 border-b border-[#2f5fe0]/40 pb-1 text-xs font-semibold uppercase tracking-wide text-[#2f5fe0]">Experience</h3>
      {doc.experience.map((role, i) => <div key={i} className="mt-3">
        <div className="flex flex-wrap justify-between gap-x-4 gap-y-1"><p className="font-semibold">{role.title} · {role.company}</p><p className="text-xs text-neutral-600">{role.start}–{role.end}</p></div>
        <ul className="mt-2 list-disc space-y-2 pl-5">{role.bullets.map((bullet, j) => <li key={j}>{bullet}</li>)}</ul>
      </div>)}
      <h3 className="mt-6 border-b border-[#2f5fe0]/40 pb-1 text-xs font-semibold uppercase tracking-wide text-[#2f5fe0]">Skills</h3>
      <p className="mt-2">{doc.skills.join(" · ")}</p>
    </div>
  );
}
