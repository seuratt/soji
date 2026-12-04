import { describe, expect, it } from "vitest";
import { allCaptionTotal, applyJobsQuery, defaultJobsView, foldSearch, isAiJob, isRemoteJob, jobsFilterCount, jobsOriginFor, jobsOriginsFor, jobsViews, parseJobsQuery, remoteAvailable, remoteChainStep, REMOTE_AUTO_MIN, REMOTE_AUTO_PAGES, type RemoteChain, remoteCaptionTotal, remoteImpossible, remotePaging, writeJobsQuery, type JobsQuery, type JobsQueryRow } from "./jobs-query";

const PRO = { scored: true, forYou: true };
const PRO_NO_PROFILE = { scored: true, forYou: false };
const FREE = { scored: false, forYou: false };
const sp = (s: string) => new URLSearchParams(s);

describe("jobsViews (APP-516)", () => {
  it("paid with picks: Para ti first; without profile: Todas first; free: Todas · IA · Remotas · Guardadas", () => {
    expect(jobsViews(PRO)).toEqual(["foryou", "all", "ai", "remote", "saved", "prepared"]);
    expect(jobsViews(PRO_NO_PROFILE)).toEqual(["all", "ai", "remote", "saved", "prepared"]);
    expect(jobsViews(FREE)).toEqual(["all", "ai", "remote", "saved"]);
    expect(defaultJobsView(PRO)).toBe("foryou");
    expect(defaultJobsView(FREE)).toBe("all");
  });
});

describe("parseJobsQuery (APP-516)", () => {
  it("empty URL = default view, no search, no filters", () => {
    expect(parseJobsQuery(sp(""), PRO)).toEqual({ view: "foryou", q: "", can: false, fresh: false, origin: null });
  });

  it("reads view, q and f", () => {
    expect(parseJobsQuery(sp("view=saved&q=%20QA%20%20Mercor%20&f=can,new,tech"), PRO)).toEqual({ view: "saved", q: "QA Mercor", can: true, fresh: true, origin: "tech" });
  });

  it("a view the plan does not have falls back to the default", () => {
    expect(parseJobsQuery(sp("view=prepared"), FREE).view).toBe("all");
    expect(parseJobsQuery(sp("view=foryou"), PRO_NO_PROFILE).view).toBe("all");
    expect(parseJobsQuery(sp("view=nope"), PRO).view).toBe("foryou");
  });

  it("free plan never gets 'can' (needs eligibility)", () => {
    expect(parseJobsQuery(sp("f=can,new"), FREE)).toMatchObject({ can: false, fresh: true });
  });

  it("origin is one choice: both or none = every origin; unknown filters are dropped", () => {
    expect(parseJobsQuery(sp("f=soji"), PRO).origin).toBe("soji");
    expect(parseJobsQuery(sp("f=soji,tech"), PRO).origin).toBeNull();
    expect(parseJobsQuery(sp("f=evil,%3Cscript%3E"), PRO)).toMatchObject({ can: false, fresh: false, origin: null });
  });

  it("caps the search at 80 characters", () => {
    expect(parseJobsQuery(sp(`q=${"a".repeat(200)}`), PRO).q).toHaveLength(80);
  });
});

describe("writeJobsQuery (APP-516)", () => {
  const q = (over: Partial<JobsQuery>): JobsQuery => ({ view: "foryou", q: "", can: false, fresh: false, origin: null, ...over });

  it("defaults leave a clean URL and other params stay (job, v2ready)", () => {
    expect(writeJobsQuery("v2ready=jobs&job=abc", q({}), PRO)).toBe("v2ready=jobs&job=abc");
    expect(writeJobsQuery("view=all&q=x&f=new", q({}), PRO)).toBe("");
  });

  it("writes view, q and f with readable commas, and round-trips", () => {
    const query = q({ view: "all", q: "qa lead", can: true, fresh: true, origin: "tech" });
    const out = writeJobsQuery("", query, PRO);
    expect(out).toBe("view=all&q=qa+lead&f=can,new,tech");
    expect(parseJobsQuery(sp(out), PRO)).toEqual(query);
  });

  it("free: 'can' is never written; 'all' is the default and not written", () => {
    expect(writeJobsQuery("", q({ view: "all", can: true }), FREE)).toBe("");
  });

  it("counts filters, not the search", () => {
    expect(jobsFilterCount(q({ q: "x" }), PRO)).toBe(0);
    expect(jobsFilterCount(q({ can: true, fresh: true, origin: "soji" }), PRO)).toBe(3);
    expect(jobsFilterCount(q({ can: true }), FREE)).toBe(0);
  });
});

describe("applyJobsQuery (APP-516)", () => {
  const now = new Date("2026-11-26T12:00:00Z");
  const row = (slug: string, over: Partial<JobsQueryRow> = {}): JobsQueryRow => ({
    slug,
    title: `Role ${slug}`,
    company: "Mercor",
    createdAt: "2026-11-25T12:00:00Z",
    source: "soji",
    status: null,
    matched: false,
    score: null,
    elig: { status: "ok" },
    ...over,
  });
  const jobs = [
    row("a", { matched: true, score: 90 }),
    row("b", { status: "SAVED", createdAt: "2026-10-01T00:00:00Z", elig: { status: "no" } }),
    row("c", { source: "tech", company: "Supabase", title: "Avaliação de código" }),
    row("d", { matched: true, score: 80, elig: { status: "no" } }),
  ];
  const base: JobsQuery = { view: "all", q: "", can: false, fresh: false, origin: null };

  it("views: for you = picks without 'no'; saved = SAVED; prepared = has a preparation", () => {
    expect(applyJobsQuery(jobs, { ...base, view: "foryou" }, { now, prepared: {} }).rows.map((j) => j.slug)).toEqual(["a"]);
    expect(applyJobsQuery(jobs, { ...base, view: "saved" }, { now, prepared: {} }).rows.map((j) => j.slug)).toEqual(["b"]);
    expect(applyJobsQuery(jobs, { ...base, view: "prepared" }, { now, prepared: { c: "READY" } }).rows.map((j) => j.slug)).toEqual(["c"]);
  });

  it("search folds accents and case, on title and company", () => {
    expect(applyJobsQuery(jobs, { ...base, q: "AVALIACAO" }, { now, prepared: {} }).rows.map((j) => j.slug)).toEqual(["c"]);
    expect(applyJobsQuery(jobs, { ...base, q: "supa" }, { now, prepared: {} }).rows.map((j) => j.slug)).toEqual(["c"]);
    expect(foldSearch("Ação")).toBe("acao");
  });

  it("filters: can hides 'no'; new = last 7 days; origin", () => {
    expect(applyJobsQuery(jobs, { ...base, can: true }, { now, prepared: {} }).rows.map((j) => j.slug)).toEqual(["a", "c"]);
    expect(applyJobsQuery(jobs, { ...base, fresh: true }, { now, prepared: {} }).rows.map((j) => j.slug)).toEqual(["a", "c", "d"]);
    expect(applyJobsQuery(jobs, { ...base, origin: "tech" }, { now, prepared: {} }).rows.map((j) => j.slug)).toEqual(["c"]);
  });

  it("inView tells the view's empty state apart from 'no results'", () => {
    const r = applyJobsQuery(jobs, { ...base, view: "saved", q: "zzz" }, { now, prepared: {} });
    expect(r.inView).toHaveLength(1);
    expect(r.rows).toHaveLength(0);
  });
});

describe("applyJobsQuery · wizard eligibility (APP-546 B)", () => {
  const row = (slug: string, fit: JobsQueryRow["fit"]): JobsQueryRow => ({
    slug, title: `Role ${slug}`, company: "Mercor", createdAt: "2026-11-25T12:00:00Z", source: "tech", status: null, matched: true, score: 80, elig: { status: "ok" }, fit,
  });
  const jobs = [row("ok", null), row("note", { eligible: true, reasons: [{ blocking: false }] }), row("out", { eligible: false, reasons: [{ blocking: true }] })];
  const q: JobsQuery = { view: "all", q: "", can: false, fresh: false, origin: null };
  it("keeps ruled-out roles in Todas and hides them with 'Só as que posso' (notes stay)", () => {
    expect(applyJobsQuery(jobs, q, { now: new Date("2026-11-26T12:00:00Z"), prepared: {} }).rows.map((r) => r.slug)).toContain("out");
    expect(applyJobsQuery(jobs, { ...q, can: true }, { now: new Date("2026-11-26T12:00:00Z"), prepared: {} }).rows.map((r) => r.slug)).toEqual(["ok", "note"]);
  });
});

describe("Vagas IA and Remotas (04/12)", () => {
  const now = new Date("2026-12-04T12:00:00Z");
  const opts = { now, prepared: {} };
  const facets = (modes: string[], areas: string[] = []) => ({ modes, areas });
  const row = (slug: string, over: Partial<JobsQueryRow> = {}): JobsQueryRow => ({
    slug, title: `Role ${slug}`, company: "Acme", createdAt: "2026-12-03T12:00:00Z", source: "soji", status: null, matched: false, score: null, elig: null, ...over,
  });
  const jobs = [
    row("soji-remote", { facets: facets(["remote"], ["ai_training"]) }),
    row("soji-onsite", { facets: facets(["onsite"]) }),
    row("tech-ml", { source: "tech", facets: facets(["remote"], ["ml_ai"]) }),
    row("tech-rater", { source: "tech", facets: facets(["remote"], ["ai_training"]) }),
    row("world-hybrid", { source: "world", facets: facets(["hybrid"]) }),
    row("world-rater", { source: "world", facets: facets(["onsite"], ["ai_training"]) }),
    row("no-facets", { source: "tech", remote: true }),
  ];
  const base: JobsQuery = { view: "all", q: "", can: false, fresh: false, origin: null };
  const slugs = (q: JobsQuery) => applyJobsQuery(jobs, q, opts).rows.map((j) => j.slug);

  it("IA = every SOJI board role + AI-training roles of the other origins (never AI engineering)", () => {
    expect(slugs({ ...base, view: "ai" })).toEqual(["soji-remote", "soji-onsite", "tech-rater", "world-rater"]);
    expect(isAiJob({ source: "tech", facets: facets(["remote"], ["ml_ai"]) })).toBe(false);
    expect(isAiJob({ source: "soji" })).toBe(true);
  });

  it("Remotas = the remote work mode facet, across origins; no facets → the row's remote flag (never Worldwide)", () => {
    expect(slugs({ ...base, view: "remote" })).toEqual(["soji-remote", "tech-ml", "tech-rater", "no-facets"]);
    expect(isRemoteJob({ source: "world", remote: true })).toBe(false);
    expect(isRemoteJob({ source: "soji", remote: false })).toBe(false);
  });

  it("search and filters apply inside the new views; the origin narrows Remotas", () => {
    expect(slugs({ ...base, view: "remote", origin: "tech" })).toEqual(["tech-ml", "tech-rater", "no-facets"]);
    expect(slugs({ ...base, view: "ai", q: "rater" })).toEqual(["tech-rater", "world-rater"]);
  });

  it("view and origin never contradict: IA drops any origin, Remotas drops Pelo mundo", () => {
    expect(jobsOriginFor("ai", "tech")).toBeNull();
    expect(jobsOriginFor("remote", "world")).toBeNull();
    expect(jobsOriginFor("remote", "soji")).toBe("soji");
    expect(jobsOriginFor("all", "world")).toBe("world");
    expect(jobsOriginsFor("ai")).toEqual([]);
    expect(jobsOriginsFor("remote")).toEqual(["soji", "tech"]);
    expect(jobsOriginsFor("all")).toEqual(["soji", "tech", "world"]);
    // A contradictory state that reaches applyJobsQuery (not from parse) is read as the view allows.
    expect(slugs({ ...base, view: "ai", origin: "tech" })).toEqual(slugs({ ...base, view: "ai" }));
  });

  it("parse: view=ai and view=remote on every plan; the contradictory origin is dropped", () => {
    expect(parseJobsQuery(sp("view=ai"), FREE).view).toBe("ai");
    expect(parseJobsQuery(sp("view=remote"), PRO).view).toBe("remote");
    expect(parseJobsQuery(sp("view=ai&f=tech,new"), PRO)).toEqual({ view: "ai", q: "", can: false, fresh: true, origin: null });
    expect(parseJobsQuery(sp("view=remote&f=world"), PRO).origin).toBeNull();
    expect(parseJobsQuery(sp("view=remote&f=soji"), PRO).origin).toBe("soji");
    // Old links keep working; unknown views fall back to the default.
    expect(parseJobsQuery(sp("view=AI"), PRO).view).toBe("foryou");
    expect(parseJobsQuery(sp("view=remotes"), FREE).view).toBe("all");
  });

  it("write: the new views are written and round-trip; a dropped origin is never written back", () => {
    expect(writeJobsQuery("", { ...base, view: "ai" }, PRO)).toBe("view=ai");
    expect(writeJobsQuery("job=x", { ...base, view: "remote", origin: "soji" }, FREE)).toBe("job=x&view=remote&f=soji");
    // Switching from Todas + Tech & Startups to IA: the origin leaves the URL.
    expect(writeJobsQuery("view=all&f=tech", { ...base, view: "ai", origin: "tech" }, PRO)).toBe("view=ai");
    expect(writeJobsQuery("", { ...base, view: "remote", origin: "world", fresh: true }, PRO)).toBe("view=remote&f=new");
    expect(jobsFilterCount({ ...base, view: "ai", origin: "tech" }, PRO)).toBe(0);
    const q: JobsQuery = { view: "remote", q: "design", can: true, fresh: true, origin: "tech" };
    expect(parseJobsQuery(sp(writeJobsQuery("", q, PRO)), PRO)).toEqual(q);
  });
});

describe("Remotas › world store pages (04/12)", () => {
  const q = (over: Partial<JobsQuery> = {}): JobsQuery => ({ view: "remote", q: "", can: false, fresh: false, origin: null, ...over });

  it("button in Remotas; loads by itself with a search, 'Novas' or a panel filter; off elsewhere or with one origin", () => {
    expect(remotePaging(q(), 0)).toBe("button");
    expect(remotePaging(q({ q: "designer" }), 0)).toBe("auto");
    expect(remotePaging(q({ q: "   " }), 0)).toBe("button");
    expect(remotePaging(q({ fresh: true }), 0)).toBe("auto");
    expect(remotePaging(q(), 2)).toBe("auto");
    expect(remotePaging(q({ origin: "tech" }), 0)).toBe("off");
    expect(remotePaging(q({ origin: "soji" }), 1)).toBe("off");
    // "Pelo mundo" is dropped in Remotas, so it pages like no origin.
    expect(remotePaging(q({ origin: "world" }), 0)).toBe("button");
    expect(remotePaging(q({ view: "all" }), 0)).toBe("off");
    expect(remotePaging(q({ view: "ai" }), 3)).toBe("off");
  });

  it("filters no remote role can match end the pages without a read", () => {
    expect(remoteImpossible(undefined)).toBe(false);
    expect(remoteImpossible({ city: null, modes: [] })).toBe(false);
    expect(remoteImpossible({ city: null, modes: ["remote", "hybrid"] })).toBe(false);
    expect(remoteImpossible({ city: null, modes: ["hybrid", "onsite"] })).toBe(true);
    expect(remoteImpossible({ city: "Lisboa", modes: [] })).toBe(true);
  });

  it("caption total: the snapshot + SOJI's remote roles only for the unfiltered list; never with 'Só as que posso'", () => {
    expect(remoteCaptionTotal({ paging: "button", can: false, total: 303_000, sojiShown: 12 })).toBe(303_012);
    expect(remoteCaptionTotal({ paging: "button", can: false, total: null, sojiShown: 12 })).toBeNull();
    // The snapshot knows nothing of eligibility: count the rows shown instead.
    expect(remoteCaptionTotal({ paging: "button", can: true, total: 303_000, sojiShown: 12 })).toBeNull();
    expect(remoteCaptionTotal({ paging: "auto", can: false, total: 303_000, sojiShown: 12 })).toBeNull();
    expect(remoteCaptionTotal({ paging: "off", can: false, total: 303_000, sojiShown: 12 })).toBeNull();
  });
});

describe("Remotas › coordinator decisions (04/12)", () => {
  it("paging needs the world store: the snapshot's remote total decides, Todas's signal until it arrives", () => {
    expect(remoteAvailable(null, true)).toBe(true);
    expect(remoteAvailable(null, false)).toBe(false);
    expect(remoteAvailable(0, true)).toBe(false); // off, unavailable or empty
    expect(remoteAvailable(303_000, false)).toBe(true); // e.g. a remote-only profile with no Worldwide scope
  });

  it("'Só as que posso': automatic pages while fewer than ~10 new rows show, at most 3 per click, then 'Continuar a procurar'", () => {
    const key = "|false|";
    const base = { key, pagesKey: key, busy: false, done: false, slow: false, can: true };
    // Simulate one click: each page shows `gains[i]` new rows after the eligibility filter.
    const run = (gains: number[], over: Partial<typeof base> = {}) => {
      let chain: RemoteChain = { key, base: 5, left: REMOTE_AUTO_PAGES };
      let visible = 5 + gains[0];
      let pages = 1;
      for (;;) {
        const step = remoteChainStep({ ...base, ...over, chain, visible });
        if (step !== "next") return { step, pages };
        chain = { ...chain, left: chain.left - 1 };
        visible += gains[pages] ?? 0;
        pages++;
      }
    };
    expect(run([0, 0, 0, 0, 0])).toEqual({ step: "stalled", pages: 1 + REMOTE_AUTO_PAGES });
    expect(run([2, 3, 6])).toEqual({ step: "idle", pages: 3 }); // 11 new rows after 3 pages
    expect(run([REMOTE_AUTO_MIN])).toEqual({ step: "idle", pages: 1 });
    expect(run([0], { can: false })).toEqual({ step: "idle", pages: 1 });
    expect(run([0], { done: true })).toEqual({ step: "idle", pages: 1 });
    expect(run([0], { slow: true })).toEqual({ step: "idle", pages: 1 }); // the busy note + "Continuar a procurar" take over
    expect(run([0], { busy: true })).toEqual({ step: "idle", pages: 1 });
    expect(run([0], { pagesKey: "q|false|" })).toEqual({ step: "idle", pages: 1 }); // another search's pages
    expect(remoteChainStep({ ...base, chain: null, visible: 0 })).toBe("idle");
  });
});

describe("Todas › remote roles counted (04/12)", () => {
  const base = { worldExact: 120_000, localTech: 80, remoteTotal: 303_000, narrowed: false, can: false };
  it("exact total = Todas's count with the loaded Tech rows swapped for every remote role (mirrors not twice)", () => {
    expect(allCaptionTotal(base)).toBe(120_000 - 80 + 303_000);
  });
  it("no exact total with a search/filters, 'Só as que posso', no snapshot or no exact Worldwide count", () => {
    expect(allCaptionTotal({ ...base, narrowed: true })).toBeNull();
    expect(allCaptionTotal({ ...base, can: true })).toBeNull();
    expect(allCaptionTotal({ ...base, remoteTotal: null })).toBeNull();
    expect(allCaptionTotal({ ...base, worldExact: null })).toBeNull();
    // "Pelo mundo" hides the Tech mirrors the snapshot's remote total includes: no exact total (QA 04/12).
    expect(allCaptionTotal({ ...base, origin: "world" })).toBeNull();
    expect(allCaptionTotal({ ...base, origin: null })).toBe(120_000 - 80 + 303_000);
    // Never below Todas's own count (an empty or stale snapshot).
    expect(allCaptionTotal({ ...base, remoteTotal: 0 })).toBe(120_000);
  });
});
