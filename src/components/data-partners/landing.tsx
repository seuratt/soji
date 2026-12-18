import "server-only";
import { existsSync } from "node:fs";
import path from "node:path";
import { routing } from "@/i18n/routing";
import { LOCALE_NAMES, type Locale } from "@/i18n/config";
import { localizedPath } from "@/lib/seo";
import { COUNTRY_CODES } from "@/lib/cv/countries";
import { DP_INTL, dpCopy, formatRange } from "@/lib/data-partners/copy";
import { CODEBASE_COUNTRIES, DEFUNCT_COUNTRIES, ENTERPRISE_NOW, RANGES, type Program } from "@/lib/data-partners/programs";
import { FOUNDER_LINKEDIN } from "@/lib/site-entity";
import { DirectLink, DpReveal, Icon, LeadForm, LoopPic, PickProgram } from "./dp-client";
import "./dp.css";

/**
 * Pictures Pedro generates from micro1-empresas/PROMPTS_IMAGENS_DATA_PARTNERS.md and drops in public/data-partners/.
 * Until a file exists the slot shows a quiet gradient (plus its file name and size outside production).
 */
/** The one press piece the page cites (verified 2026-12-17): its headline stays in English in every language. */
const PRESS = {
  url: "https://www.technologyreview.com/2026/10/13/1145755/ai-labs-buying-data-from-dead-startups-to-train-models/",
  title: "AI labs are buying data from dead startups to train their models",
} as const;

const PICS = {
  hero: { file: "hero.webp", w: 1600, h: 1000, loop: "hero-loop.webp" },
  heroMobile: { file: "hero-mobile.webp", w: 1080, h: 1350, loop: "hero-mobile-loop.webp" },
  defunct: { file: "card-defunct-still.webp", w: 1200, h: 900, loop: "card-defunct.webp" },
  enterprise: { file: "card-enterprise-still.webp", w: 1200, h: 900, loop: "card-enterprise.webp" },
  video: { file: "card-video-still.webp", w: 1200, h: 900, loop: "card-video.webp" },
  trust: { file: "trust-still.webp", w: 1200, h: 900, loop: "trust.webp" },
  how: { file: "how-it-works-still.webp", w: 2400, h: 600, loop: "how-it-works.webp" },
} as const;
type PicKey = keyof typeof PICS;
const has = (k: PicKey) => existsSync(path.join(process.cwd(), "public", "data-partners", PICS[k].file));

/** Each picture is a light still that LoopPic swaps for its animated WebP loop on the client. */
function Pic({ k, alt, eager, className }: { k: PicKey; alt: string; eager?: boolean; className?: string }) {
  const p = PICS[k];
  if (has(k)) {
    // The hero has its own portrait crop on phones.
    const m = k === "hero" && has("heroMobile") ? PICS.heroMobile : null;
    return (
      <div className={`pic pic-${k} ${className ?? ""}`}>
        <LoopPic still={p} loop={p.loop} mobile={m ? { still: m, loop: m.loop } : undefined} alt={alt} eager={eager} />
      </div>
    );
  }
  return (
    <div className={`pic ph pic-${k} ${className ?? ""}`} role="img" aria-label={alt}>
      {process.env.NODE_ENV !== "production" && (
        <span className="phl">
          {p.file} · {p.w}×{p.h}
        </span>
      )}
    </div>
  );
}

function Sprite() {
  return (
    <svg width="0" height="0" style={{ position: "absolute" }} aria-hidden="true">
      <symbol id="dp-check" viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5" /></symbol>
      <symbol id="dp-arrow" viewBox="0 0 24 24"><path d="M5 12h14M13 6l6 6-6 6" /></symbol>
      <symbol id="dp-plus" viewBox="0 0 24 24"><path d="M12 5v14M5 12h14" /></symbol>
      <symbol id="dp-info" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" /><path d="M12 11v5M12 8h.01" /></symbol>
      <symbol id="dp-chat" viewBox="0 0 24 24"><path d="M5 5h14v10H9l-4 4z" /></symbol>
      <symbol id="dp-doc" viewBox="0 0 24 24"><path d="M7 3.5h7l4 4v13H7z" /><path d="M14 3.5v4h4" /></symbol>
      <symbol id="dp-board" viewBox="0 0 24 24"><rect x="4" y="4" width="16" height="16" rx="2" /><path d="M9.5 4v16M14.5 4v10" /></symbol>
      <symbol id="dp-db" viewBox="0 0 24 24"><ellipse cx="12" cy="6" rx="7" ry="2.5" /><path d="M5 6v12c0 1.4 3.1 2.5 7 2.5s7-1.1 7-2.5V6M5 12c0 1.4 3.1 2.5 7 2.5s7-1.1 7-2.5" /></symbol>
      <symbol id="dp-list" viewBox="0 0 24 24"><path d="M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01" /></symbol>
      <symbol id="dp-code" viewBox="0 0 24 24"><path d="M8.5 7L3.5 12l5 5M15.5 7l5 5-5 5M13.5 4.5l-3 15" /></symbol>
      <symbol id="dp-cad" viewBox="0 0 24 24"><path d="M12 3.5l7.5 4.25v8.5L12 20.5l-7.5-4.25v-8.5z" /><path d="M4.5 7.75L12 12l7.5-4.25M12 12v8.5" /></symbol>
      <symbol id="dp-video" viewBox="0 0 24 24"><rect x="3" y="6" width="13" height="12" rx="2" /><path d="M16 10.5l5-3v9l-5-3z" /></symbol>
      <symbol id="dp-talk" viewBox="0 0 24 24"><path d="M4 6h16M4 12h10M4 18h7" /></symbol>
      <symbol id="dp-scale" viewBox="0 0 24 24"><path d="M12 4v16M5 8h14M7 8l-3 6a3 3 0 0 0 6 0zM17 8l-3 6a3 3 0 0 0 6 0z" /></symbol>
      <symbol id="dp-clock" viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.5" /><path d="M12 7.5V12l3 2" /></symbol>
      <symbol id="dp-alert" viewBox="0 0 24 24"><path d="M12 4l9 16H3z" /><path d="M12 10v4M12 17h.01" /></symbol>
    </svg>
  );
}

function Head({ eyebrow, title, serif, sub, center }: { eyebrow: string; title: string; serif: string; sub?: string; center?: boolean }) {
  return (
    <div className={`head in${center ? " c" : ""}`}>
      <span className="eyebrow">
        <i aria-hidden="true" />
        {eyebrow}
      </span>
      <h2 className="big">
        {title} <span className="ser">{serif}</span>
      </h2>
      {sub && <p className="sub">{sub}</p>}
    </div>
  );
}

export type LandingProps = { locale: string; src: string | null; refSlug: string | null; turnstileKey: string | null };

/** The /data-partners page body (server). Everything visible is in the page language; the buyer is named only in one FAQ. */
export function DataPartnersLanding({ locale, src, refSlug, turnstileKey }: LandingProps) {
  const c = dpCopy(locale);
  const intl = DP_INTL[locale] ?? "en-US";
  const region = new Intl.DisplayNames([intl], { type: "region" });
  const name = (code: string) => region.of(code) ?? code;
  const countries = COUNTRY_CODES.map((code) => ({ code, name: name(code) }))
    .sort((a, b) => a.name.localeCompare(b.name, intl));
  const range = (p: Program) => formatRange(locale, RANGES[p].min, RANGES[p].max, RANGES[p].plus);
  const privacyHref = `${localizedPath(locale, "privacy")}#data-partners`;
  const self = (l: string) => localizedPath(l, "data-partners");

  // The three original programs carry a picture; the two added on 2026-12-18 have none yet and show an icon instead.
  const cards: { p: Program; pic?: PicKey; icon?: string; crit: string[]; where: React.ReactNode; per: string }[] = [
    {
      p: "defunct",
      pic: "defunct",
      crit: [c.who.defunct.c1, c.who.defunct.c2, c.who.defunct.c3],
      where: (
        <div className="chips">
          {DEFUNCT_COUNTRIES.map((x) => (
            <span key={x} className="chip">
              {name(x)}
            </span>
          ))}
        </div>
      ),
      per: c.who.perDeal,
    },
    {
      p: "enterprise",
      pic: "enterprise",
      crit: [c.who.enterprise.c1, c.who.enterprise.c2, c.who.enterprise.c3],
      where: (
        <>
          <div className="chips">
            {ENTERPRISE_NOW.map((x) => (
              <span key={x} className="chip in">
                {name(x)}
              </span>
            ))}
          </div>
          <small style={{ marginTop: 8, marginBottom: 0 }}>{c.who.usFirst}</small>
        </>
      ),
      per: c.who.perDeal,
    },
    {
      p: "video",
      pic: "video",
      crit: [c.who.video.c1, c.who.video.c2, c.who.video.c3],
      where: (
        <div className="chips">
          <span className="chip in">{c.who.any}</span>
        </div>
      ),
      per: c.who.perHour,
    },
    {
      p: "codebase",
      icon: "code",
      crit: [c.who.codebase.c1, c.who.codebase.c2, c.who.codebase.c3],
      where: (
        <div className="chips">
          {CODEBASE_COUNTRIES.map((x) => (
            <span key={x} className="chip">
              {name(x)}
            </span>
          ))}
        </div>
      ),
      per: c.who.perDeal,
    },
    {
      p: "design",
      icon: "cad",
      crit: [c.who.design.c1, c.who.design.c2, c.who.design.c3],
      where: (
        <div className="chips">
          <span className="chip in long">{c.who.globalExcept}</span>
        </div>
      ),
      per: c.who.perDeal,
    },
  ];

  return (
    <div className="dp" id="top">
      <Sprite />
      <DpReveal />
      <header className="top">
        <div className="wrap">
          <a className="brand" href="#top" aria-label="SOJI Data Partners">
            {/* eslint-disable-next-line @next/next/no-img-element -- small static wordmark */}
            <img src="/logos/soji-wordmark-white.png" alt="SOJI" width={74} height={20} />
            <span>{c.header.label}</span>
          </a>
          <nav className="jump" aria-label={c.who.eyebrow}>
            {cards.map((card) => (
              <a key={card.p} href={`#p-${card.p}`}>
                {c.who.short[card.p]}
              </a>
            ))}
          </nav>
          <a className="btn btn-p" href="#check">
            {c.header.cta}
          </a>
        </div>
      </header>

      <main>
        <section className="hero">
          <Pic k="hero" alt={c.img.hero} eager className="hero-art" />
          <span className="hero-glow" aria-hidden="true" />
          <div className="wrap">
            <div className="hero-copy">
              <h1 className="rv d1">
                {c.hero.h1a} <span className="ser">{c.hero.h1b}</span>
              </h1>
              <p className="lede rv d2">{c.hero.lede}</p>
              <div className="ctas rv d3">
                <a className="btn btn-p" href="#check">
                  {c.hero.cta} <Icon id="arrow" className="arr" />
                </a>
                <a className="btn btn-g" href="#how">
                  {c.hero.how}
                </a>
              </div>
              <p className="micro rv d4">{c.hero.micro}</p>
              <nav className="hero-jump rv d4" aria-label={c.who.eyebrow}>
                {cards.map((card) => (
                  <a key={card.p} href={`#p-${card.p}`}>
                    {c.who.short[card.p]}
                    <Icon id="arrow" className="arr" />
                  </a>
                ))}
              </nav>
            </div>
          </div>
        </section>

        <section className="s" id="who">
          <div className="wrap">
            <Head eyebrow={c.who.eyebrow} title={c.who.title} serif={c.who.serif} />
            <div className="cards">
              {cards.map((card, i) => {
                const k = c.who[card.p];
                return (
                  <article key={card.p} id={`p-${card.p}`} className={`gc in d${(i % 3) + 1}${card.pic ? "" : " gc-np"}`}>
                    {card.pic ? (
                      <Pic k={card.pic} alt={c.img[card.pic as keyof typeof c.img]} />
                    ) : (
                      <span className="gc-ico" aria-hidden="true">
                        <Icon id={card.icon ?? "doc"} />
                      </span>
                    )}
                    <div className="gt">
                      <h3>{k.title}</h3>
                      <p>{k.body}</p>
                      <ul className="crit">
                        {card.crit.map((t) => (
                          <li key={t}>
                            <Icon id="check" />
                            {t}
                          </li>
                        ))}
                      </ul>
                      <div className="ctry">
                        <small>{c.who.basedIn}</small>
                        {card.where}
                      </div>
                      <div className="val">
                        <b>{range(card.p)}</b>
                        <span>{card.per}</span>
                        <small>{c.who.range}</small>
                      </div>
                      <PickProgram program={card.p} label={c.hero.cta} />
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        <section className="s" id="how" style={{ scrollMarginTop: 40 }}>
          <div className="wrap">
            <Head eyebrow={c.how.eyebrow} title={c.how.title} serif={c.how.serif} />
            <Pic k="how" alt={c.img.how} className="in" />
            <ol className="steps">
              {([1, 2, 3, 4] as const).map((n) => (
                <li key={n} className={`in d${Math.min(3, n)}`}>
                  <span className="n">{n}</span>
                  <h3>{c.how[`s${n}t`]}</h3>
                  <p>{c.how[`s${n}b`]}</p>
                </li>
              ))}
            </ol>
            <div className="trust">
              <Pic k="trust" alt={c.img.trust} className="in" />
              <div className="in d1">
                <blockquote>
                  <span className="ser">{c.how.never}</span>
                </blockquote>
                <p>{c.how.s4b}</p>
              </div>
            </div>
          </div>
        </section>

        <section className="s">
          <div className="wrap">
            <div className="two">
              <div className="well in">
                <span className="eyebrow">
                  <i aria-hidden="true" />
                  {c.looks.eyebrow}
                </span>
                <h3 style={{ marginTop: 18, fontSize: 30, letterSpacing: "-.03em" }}>
                  {c.looks.title} <span className="ser">{c.looks.serif}</span>
                </h3>
                <p>{c.looks.body}</p>
                <div className="dtypes">
                  {(
                    [
                      ["chat", c.looks.d1],
                      ["doc", c.looks.d2],
                      ["board", c.looks.d3],
                      ["db", c.looks.d4],
                      ["list", c.looks.d5],
                      ["video", c.looks.d6],
                      ["code", c.looks.d7],
                      ["cad", c.looks.d8],
                    ] as const
                  ).map(([icon, label]) => (
                    <div key={icon}>
                      <Icon id={icon} />
                      {label}
                    </div>
                  ))}
                </div>
              </div>
              <div className="well lilac in d1">
                <span className="eyebrow" style={{ borderColor: "rgba(20,22,51,.2)", color: "#3d4170", background: "rgba(255,255,255,.35)" }}>
                  <i aria-hidden="true" style={{ background: "#4b4fd6", boxShadow: "none" }} />
                  {c.worth.eyebrow}
                </span>
                <h3 style={{ marginTop: 18, fontSize: 30, letterSpacing: "-.03em" }}>
                  {c.worth.title}
                </h3>
                <div className="figs">
                  <div className="fig">
                    <b>{range("defunct")}</b>
                    <span>{c.worth.a}</span>
                  </div>
                  <div className="fig">
                    <b>{range("codebase")}</b>
                    <span>{c.worth.c}</span>
                  </div>
                  <div className="fig">
                    <b>{range("design")}</b>
                    <span>{c.worth.d}</span>
                  </div>
                  <div className="fig">
                    <b>{range("video")}</b>
                    <span>{c.worth.b}</span>
                  </div>
                </div>
                <p className="fine">{c.worth.note}</p>
              </div>
            </div>
          </div>
        </section>

        <section className="s">
          <div className="wrap worry in">
            <q>{c.worry.q}</q>
            <p>{c.worry.a}</p>
          </div>
        </section>

        <section className="s">
          <div className="wrap">
            <Head eyebrow={c.why.eyebrow} title={c.why.title} serif={c.why.serif} />
            <div className="why">
              {(
                [
                  ["talk", c.why.w1t, c.why.w1b],
                  ["scale", c.why.w2t, c.why.w2b],
                  ["clock", c.why.w3t, c.why.w3b],
                ] as const
              ).map(([icon, t, b], i) => (
                <div key={icon} className={`in d${i + 1}`}>
                  <Icon id={icon} />
                  <h3>{t}</h3>
                  <p>{b}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="s" id="behind">
          <div className="wrap behind">
            <div className="in">
              <Head eyebrow={c.behind.eyebrow} title={c.behind.title} serif={c.behind.serif} />
              <p className="bio">{c.behind.body}</p>
              {FOUNDER_LINKEDIN && (
                <a className="li" href={FOUNDER_LINKEDIN} target="_blank" rel="me noopener">
                  {c.behind.linkedin} <Icon id="arrow" className="arr" />
                </a>
              )}
            </div>
            <div className="side in d1">
              <a className="press" href={PRESS.url} target="_blank" rel="noopener" hrefLang="en">
                <small>{c.behind.pressLabel}</small>
                <b>{PRESS.title}</b>
                <span>
                  {c.behind.pressSource} <Icon id="arrow" className="arr" />
                </span>
              </a>
              <div className="alts">
                <h3>{c.behind.altTitle}</h3>
                <p>{c.behind.alt}</p>
              </div>
            </div>
          </div>
        </section>

        <section className="s" id="faq">
          <div className="wrap faq">
            <Head eyebrow={c.faq.eyebrow} title={c.faq.title} serif={c.faq.serif} />
            <div className="in d1">
              {c.faq.items.map((f) => (
                <details key={f.q}>
                  <summary>
                    {f.q}
                    <Icon id="plus" />
                  </summary>
                  <p>{f.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        <section className="s" id="check" style={{ scrollMarginTop: 72 }}>
          <div className="wrap formsec">
            <div className="in">
              <Head eyebrow={c.form.eyebrow} title={c.form.title} serif={c.form.serif} sub={c.form.sub} />
              <ul className="crit" style={{ marginTop: 28 }}>
                {c.hero.micro.split(" · ").map((t) => (
                  <li key={t}>
                    <Icon id="check" />
                    {t.charAt(0).toLocaleUpperCase(intl) + t.slice(1)}
                  </li>
                ))}
              </ul>
            </div>
            <div className="in d1">
              <LeadForm copy={c.form} locale={locale} countries={countries} turnstileKey={turnstileKey} src={src} refSlug={refSlug} privacyHref={privacyHref} />
              <div className="direct">
                <b>{c.form.directTitle}</b>
                <DirectLink label={c.form.direct} locale={locale} />
                <small>{c.form.directNote}</small>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer>
        <div className="wrap">
          <p className="disc">{c.footer.disclosure}</p>
          <div className="row">
            <span>
              {c.footer.signed} · Avenida da República 11, 2610-047 Amadora, Portugal · {c.footer.companies}
            </span>
            <a href={privacyHref}>{c.footer.privacy}</a>
          </div>
          <nav className="langs" aria-label="Language">
            {routing.locales.map((l) => (
              <a key={l} href={self(l)} hrefLang={l} lang={l} aria-current={l === locale ? "page" : undefined}>
                {LOCALE_NAMES[l as Locale]}
              </a>
            ))}
          </nav>
        </div>
      </footer>
    </div>
  );
}
