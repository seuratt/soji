export type L = "en" | "pt" | "es";
export type Tr<T> = Record<L, T>;

/** A module as written for the course. Imported into the database as an UNPUBLISHED draft: a person reviews and publishes it in the admin editor. */
export type DraftModule = {
  slug: string;
  order: number;
  free: boolean;
  minutes: number;
  text: Tr<{ title: string; summary: string; goals: string }>;
  read: Tr<{ title: string; body: string }>;
  example: Tr<{ title: string; body: string }>;
};

export type DraftQuestion = {
  /** Module slug whose quiz it belongs to, or null for "exam only". */
  module: string | null;
  type: "single" | "multiple" | "order";
  /** Right option numbers (0-based; for "order": the right sequence of all options). */
  correct: number[];
  t: Tr<{ prompt: string; options: string[]; explanation: string; topic: string }>;
};
