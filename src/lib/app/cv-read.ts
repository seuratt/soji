import "server-only";
import { deduceFromDraft } from "./cv-deduce";
import { escoIndex } from "./esco";
import { resolveOccupation } from "./esco-search";
import type { ProfileDraft } from "./profile";

/**
 * Pedro 16/12 ("Só regras + ESCO"): profession (linked to ESCO when it exists there), level, years and schooling, read
 * from the CV for any kind of work. A CV in any of the three ESCO languages is looked up in each; a failed lookup only
 * leaves the profession as free text. Shared by the profile import and the public CV-first wizard.
 */
export function withDeduced(draft: ProfileDraft): ProfileDraft {
  try {
    const ix = escoIndex();
    const lookup = (title: string) => {
      for (const l of ["pt", "es", "en"]) {
        const h = resolveOccupation(ix, title, l);
        if (h) return { id: h.id, label: h.label };
      }
      return null;
    };
    return { ...draft, deduced: deduceFromDraft(draft, lookup) };
  } catch (e) {
    console.error("[app] cv deduce failed", e instanceof Error ? e.message : e);
    return draft;
  }
}
