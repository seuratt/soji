import type { AppLocale } from "./copy";
import type { CompanySize, Education, Equipment, Experience, Goal, Notice, Schedule, Searching, Sector, Seniority, Situation, SituationTip, StartWhen, WorkType } from "./profile-wizard";
import type { PayPeriod } from "./wizard-pay";
import type { SectionId, StepId } from "./wizard-graph";
import type { EligibilityReasonCode } from "@/lib/jobs/job-eligibility";
import type { Relocate, RelocateWhen, TzRange, VisaNeed, WorkplaceKind } from "./wizard-where";

/**
 * Profile wizard copy (APP-544). Honest (R8): the result is a real count; no promise of jobs, income or e-mails; the
 * trial lines repeat the plan facts (7 days, no card, ends by itself). Every question says what the answer is used for.
 */
type W = {
  /** "Secção {n} de {total} · {name}" (progress bar value). */
  sectionOf: string;
  /** "{section} · passo {n} de {total} · {time}". */
  stepLine: string;
  minutes: { lessThanOne: string; one: string; many: string };
  sections: Record<SectionId, string>;
  stepTitles: Record<StepId, string>;
  fromCv: string;
  goals: { title: string; body: string; label: string };
  goalMain: { title: string; body: string; label: string };
  workTypes: { title: string; body: string; label: string; options: Record<WorkType, string>; meta: Record<WorkType, string> };
  workTypeMain: { title: string; body: string; label: string };
  roles: { title: string; body: string; label: string; hint: string; add: string; remove: string; max: string; engine: string; none: string; fieldLabel: string };
  sectors: { title: string; body: string; seek: string; avoid: string; options: Record<Sector, string>; conflict: string; avoidToggle: string; avoidHide: string };
  /** APP-546 B · section 3 "Onde e como". */
  where: {
    workplace: { title: string; body: string; label: string; options: Record<WorkplaceKind, string>; meta: Record<WorkplaceKind, string> };
    remote: { title: string; body: string; scopeLabel: string; worldwide: string; regions: Record<"EU" | "EEA" | "SCHENGEN", string>; countriesLabel: string; tzLabel: string; tz: Record<TzRange, string> };
    cities: { title: string; body: string; cityLabel: string; countryLabel: string; add: string; max: string; none: string; distanceLabel: string; distance: Record<"0" | "10" | "25" | "50" | "100", string>; byName: string };
    nationality: { title: string; body: string; label: string; none: string };
    workAuth: { title: string; body: string; label: string; regions: Record<"EU" | "EEA" | "SCHENGEN", string>; euNote: string; none: string };
    move: { title: string; body: string; relocateLabel: string; relocate: Record<Relocate, string>; countriesLabel: string; whenLabel: string; when: Record<RelocateWhen, string>; visaLabel: string; visa: Record<VisaNeed, string>; visaMeta: Record<VisaNeed, string> };
    remoteAbroad: { title: string; body: string; label: string; yes: string; no: string; yesMeta: string; noMeta: string };
    remove: string;
    countryPlaceholder: string;
  };
  /** Why a role sits at the end or carries a hint (Vagas rows and the job panel). */
  reasons: Record<EligibilityReasonCode, string>;
  workplaceShort: Record<WorkplaceKind, string>;
  goal: { title: string; body: string; label: string; options: Record<Goal, string> };
  cv: { title: string; body: string; review: string; reviewBody: string };
  work: { title: string; body: string; skipNote: string };
  langs: { title: string; body: string };
  /** Screens that hold several questions (QA merge, 27/11). */
  merged: {
    langsTitle: string;
    langsBody: string;
    workAuthTitle: string;
    workAuthBody: string;
    seniorityTitle: string;
    seniorityBody: string;
    situationTitle: string;
    situationBody: string;
    availTitle: string;
    availBody: string;
    moveRemoteTitle: string;
    moveRemoteBody: string;
    mainLabel: string;
    skillsMore: string;
  };
  country: { title: string; body: string };
  avail: { title: string; body: string; startLabel: string; start: Record<StartWhen, string>; noticeLabel: string; notice: Record<Notice, string>; schedulesLabel: string; schedules: Record<Schedule, string>; schedulesMeta: string };
  /** APP-546 C · section 4 "Experiência" and 5 "Condições". */
  seniority: { title: string; body: string; label: string; options: Record<Seniority, string>; yearsLabel: string };
  skills: { title: string; body: string; label: string; add: string; remove: string; max: string; none: string; suggestions: string };
  /** APP-550 · detailed profile. */
  /** APP-551 round 4: `typedEn` / `typedNone` say how a profession left as free text is searched. */
  profession: { label: string; hint: string; none: string; searching: string; typedEn: string; typedNone: string };
  areas: { title: string; body: string; label: string; add: string; remove: string; max: string; none: string; level: string; levels: Record<"basic" | "mid" | "adv", string> };
  skillsSearchHint: string;
  skillsFree: string;
  education: { title: string; body: string; label: string; options: Record<Education, string> };
  situation: { title: string; body: string; label: string; options: Record<Situation, string>; searchingLabel: string; searching: Record<Searching, string> };
  pay: { title: string; body: string; kind: Record<WorkType, string>; amountLabel: string; periodLabel: string; currencyLabel: string; period: Record<PayPeriod, string>; undisclosed: string; invalid: string; hint: string };
  company: { title: string; body: string; label: string; options: Record<CompanySize, string>; meta: Record<CompanySize, string> };
  access: { title: string; body: string; label: string; yes: string; yesMeta: string; no: string; noMeta: string };
  rate: { title: string; body: string };
  exp: { title: string; body: string; label: string; options: Record<Experience, string> };
  equip: { title: string; body: string; label: string; options: Record<Equipment, string>; none: string };
  result: {
    title: string;
    countOne: string;
    countMany: string;
    countNone: string;
    noRoles: string;
    failed: string;
    retry: string;
    loading: string;
    /** "{first}" = firstOne / firstMany ("Aqui tens as {n} primeiras"), from the number of jobs shown. */
    bodyPaid: string;
    firstOne: string;
    firstMany: string;
    bodyFree: string;
    seeAll: string;
    pickWork: string;
    trial: string;
    trialMeta: string;
    pro: string;
    proMeta: string;
    /** End-of-wizard Pro area (free plan only). */
    proCard: { eyebrow: string; title: string; titleTrial: string; bodyFound: string; body: string; cta: string; ctaTrial: string; noteTrial: string; later: string; badge: string };
    locked: string;
    kindsTitle: string;
    kindLine: string;
    elsewhere: string;
    /** V9 QA M6: which sources the count includes. */
    origins: string;
    originsWorld: string;
    alertsLabel: string;
    alerts: Record<"DAILY" | "WEEKLY" | "OFF", string>;
    alertsSaved: string;
    alertsError: string;
  };
  continue: string;
  skip: string;
  finish: string;
  error: string;
  /** Perfil › O que procuras rows and Hoje lines (APP-544: where the answers show). */
  summary: { searchGroup: string; seniority: string; education: string; situation: string; searching: string; skills: string; pay: string; undisclosed: string; notice: string; schedules: string; schedulesNone: string; companySizes: string; inclusive: string; goal: string; start: string; experience: string; equipment: string; none: string; review: string; equipNone: string; goals: string; main: string; workTypes: string; titles: string; sectorsSeek: string; sectorsAvoid: string; workplaces: string; remoteScope: string; tz: string; cities: string; nationalities: string; workCountries: string; move: string; visa: string; remoteAbroad: string; yes: string; no: string; profession: string; areas: string };
  today: Record<Goal | "now", string>;
  /** Hoje line for "abroad" with the relocation timeframe. */
  abroadWhen: Record<RelocateWhen, string>;
  applyTask: string;
  applyTaskMeta: string;
  applyTaskCta: string;
  hints: Record<Equipment | Schedule, string> & { years: string; degree: string; startNow: string; hours: string; levelSenior: string; levelJunior: string; inclusive: string; pay: string };
  /** Hoje tip from the situation and the time searching (APP-546 C). */
  tips: Record<SituationTip, string>;
};

export const WIZARD_V2_COPY: Record<AppLocale, W> = {
  en: {
    sectionOf: "Section {n} of {total} · {name}",
    stepLine: "{section} · step {n} of {total} · {time}",
    minutes: { lessThanOne: "under 1 min left", one: "about 1 min left", many: "about {n} min left" },
    sections: { cv: "Your CV", search: "What you are looking for", where: "Where and how", experience: "Experience", conditions: "Conditions", result: "Your jobs" },
    stepTitles: { cv: "Your CV", goals: "Your goals", workTypes: "Kinds of work", roles: "Roles", sectors: "Sectors", languages: "Languages and country", workplace: "Workplace", remote: "Remote work", cities: "Cities", workAuth: "Where you can work", move: "Moving and visas", seniority: "Level and education", skills: "Skills", situation: "Your situation", pay: "Minimum pay", availability: "Hours and schedules", equipment: "Equipment", company: "Company", access: "Accessibility", result: "Your jobs" },
    fromCv: "From your CV",
    goals: { title: "What do you want from work right now?", body: "Pick all that apply. Today puts the main one first.", label: "Your goals" },
    goalMain: { title: "Which one matters most?", body: "We show this one first on Today. You can change it in Profile.", label: "Main goal" },
    workTypes: { title: "What kinds of work are you open to?", body: "Pick all that apply. Jobs for you only show these kinds.", label: "Kinds of work", options: { fulltime: "Full-time job", parttime: "Part-time job", contract: "Freelance or contract", hourly: "Hourly projects and AI training" }, meta: { fulltime: "An employment contract, monthly or yearly salary", parttime: "Fewer hours, a set schedule", contract: "Projects or fixed-term contracts, you invoice", hourly: "Flexible tasks paid by the hour (Outlier, Mercor, TELUS…)" } },
    workTypeMain: { title: "Which kind comes first?", body: "Jobs of this kind go to the top of your list.", label: "Main kind of work" },
    roles: { title: "Which roles are you looking for?", body: "Up to 5. Pick from the suggestions or type a job title.", label: "Roles", hint: "Suggestions come from the roles we match on; any other title helps order your jobs.", add: "Add", remove: "Remove {x}", max: "You already have 5 roles. Remove one to add another.", engine: "Matched", none: "No roles yet", fieldLabel: "Your professional field" },
    sectors: { title: "Sectors to look for or avoid?", body: "Optional. Jobs in sectors you avoid go to the end of your list; nothing is hidden.", seek: "Sectors I like", avoid: "Sectors to avoid", options: { ai: "AI", tech: "Technology", fintech: "Finance and fintech", health: "Health", education: "Education", ecommerce: "E-commerce and retail", media: "Media and marketing", gaming: "Gaming", travel: "Travel and hospitality", public: "Public sector", nonprofit: "Non-profit", crypto: "Crypto", gambling: "Gambling" }, conflict: "Already in the sectors you like.", avoidToggle: "Any sectors you want to avoid?", avoidHide: "Hide sectors to avoid" },
    where: {
      workplace: { title: "How do you want to work?", body: "Pick all that apply. Roles of other kinds go to the end of your list, with the reason.", label: "Workplace", options: { REMOTE: "Remote", HYBRID: "Hybrid", ONSITE: "On-site" }, meta: { REMOTE: "From home or anywhere", HYBRID: "Some days at the office", ONSITE: "Every day at the office" } },
      remote: { title: "Which remote roles are you after?", body: "Roles open only to other regions go after the others. Nothing is hidden.", scopeLabel: "Roles open to", worldwide: "Anywhere in the world", regions: { EU: "The EU", EEA: "The EEA (EU + Iceland, Liechtenstein, Norway)", SCHENGEN: "The Schengen area" }, countriesLabel: "Or specific countries", tzLabel: "How far can the company's time zone be?", tz: { same: "My time zone (±1 h)", h3: "Up to 3 hours away", h6: "Up to 6 hours away", any: "Any time zone" } },
      cities: { title: "Which cities for hybrid or on-site work?", body: "Up to 5, in any country. Offices away from them get a note.", cityLabel: "City", countryLabel: "Country", add: "Add city", max: "You already have 5 cities. Remove one to add another.", none: "No cities yet", distanceLabel: "How far from these cities?", distance: { "0": "Only the city itself", "10": "Up to 10 km", "25": "Up to 25 km", "50": "Up to 50 km", "100": "Up to 100 km" }, byName: "We compare by name: distance only works for the cities we suggest." },
      nationality: { title: "What is your nationality?", body: "Pick all that apply. A citizen can always work in their own country.", label: "Nationalities", none: "No nationality yet" },
      workAuth: { title: "Where can you already work?", body: "Countries or regions where you have the right to work (citizenship, residence permit, visa). Roles elsewhere go to the end unless you would move.", label: "Countries and regions", regions: { EU: "The whole EU", EEA: "The whole EEA", SCHENGEN: "The Schengen area" }, euNote: "As an EU citizen you can work anywhere in the EU, so we added it. Remove it if it does not apply.", none: "Nothing added yet" },
      move: { title: "Would you move for a job?", body: "Some roles need a specific work visa; some companies help with it and others don't.", relocateLabel: "Would you relocate?", relocate: { no: "No", countries: "Yes, to some countries", any: "Yes, anywhere" }, countriesLabel: "Countries you would move to", whenLabel: "When could you move?", when: { now: "Right away", m3: "Within 3 months", m6: "Within 6 months", y1: "Within a year" }, visaLabel: "Do you need a work visa sponsored by the company?", visa: { sponsor: "Yes, the company must sponsor it", self: "No, I have one or handle it myself" }, visaMeta: { sponsor: "Roles that say they do not sponsor go to the end; unstated sponsorship gets a note.", self: "Sponsorship does not change your list." } },
      remoteAbroad: { title: "Work remotely for companies abroad?", body: "Many companies hire people in other countries as contractors or through an employer of record (Deel, Remote…).", label: "Remote work for companies abroad", yes: "Yes, as a contractor or through an EOR", no: "No, only as a local employee", yesMeta: "Remote roles limited to other countries get a note instead of going to the end.", noMeta: "Remote roles limited to countries where you cannot work go to the end." },
      remove: "Remove {x}",
      countryPlaceholder: "Search a country",
    },
    reasons: { workplace: "A workplace you did not pick", remote_region: "Remote only for {countries}, where you did not say you can work", office_country: "Office in {countries}, where you did not say you can work", no_sponsorship: "Does not sponsor work visas ({countries})", sponsorship_unknown: "Visa sponsorship not stated", remote_scope: "Remote only for {countries}", far_city: "In {cities}, away from the cities you chose", timezone: "Asks for overlap with {zones} ({hours} h from your time zone)" },
    workplaceShort: { REMOTE: "Remote", HYBRID: "Hybrid", ONSITE: "On-site" },
    goal: { title: "What do you want from remote work?", body: "We use it to set what Today shows you first.", label: "Your goal", options: { extra: "Extra income on the side", stable: "A stable job", first: "A first job or internship", grow: "Grow in my field", switch: "Move into a new field", return: "Get back to work", abroad: "Work in or for another country", explore: "Just exploring for now" } },
    cv: { title: "Start with your CV", body: "PDF or Word, up to 5 MB. We read it to fill in your profile; you check it before anything is saved.", review: "Check what we read", reviewBody: "Save it to your profile or skip. You can change everything later in Profile." },
    work: { title: "What kind of work?", body: "Up to 5 kinds and your field. This is what matching looks at first.", skipNote: "Without a kind of work we cannot pick jobs for you." },
    langs: { title: "Which languages do you work in?", body: "Many roles need a language at a set level. We only show you the ones you can do." },
    merged: {
      langsTitle: "Which languages do you work in, and where do you live?",
      langsBody: "Many roles need a language at a set level, and some only accept some countries. We tell you before you apply.",
      workAuthTitle: "Your nationality and where you can already work",
      workAuthBody: "A citizen can always work in their own country. Add other countries or regions where you have the right to work (residence permit, visa). Roles elsewhere go to the end unless you would move.",
      seniorityTitle: "Your level, experience and education",
      seniorityBody: "We compare them with each role and tell you when a role asks for more (a senior title, more years, a required degree).",
      situationTitle: "Your situation and when you can start",
      situationBody: "Today adapts its tips to it, and roles that need someone right away get a note.",
      availTitle: "Hours and schedules",
      availBody: "Hours a week help rank roles; roles that need more hours, weekends or nights get a note.",
      moveRemoteTitle: "Working for companies in those countries may need a visa or a contractor setup",
      moveRemoteBody: "You picked remote work for countries where you did not say you can work. Tell us if you would move there, whether you need a visa, and whether you would work as a contractor or through an employer of record.",
      mainLabel: "Which one comes first?",
      skillsMore: "{n} more skills stay in your Profile.",
    },
    country: { title: "Where do you live?", body: "Some roles only accept some countries. We use it to tell you before you apply." },
    avail: { title: "How much time do you have?", body: "Hours a week help rank roles; when you want to start shapes Today.", startLabel: "When do you want to start?", start: { now: "Now", weeks2: "In 2 weeks", month: "Within a month", later: "No rush" }, noticeLabel: "Notice period at your current job", notice: { none: "None", w2: "2 weeks", m1: "1 month", m2: "2 months", m3p: "3 months or more" }, schedulesLabel: "Which schedules are fine for you?", schedules: { weekends: "Weekends", nights: "Nights" }, schedulesMeta: "Roles that require a schedule you did not tick get a note." },
    rate: { title: "What is your minimum rate?", body: "Roles below it go to the end of your list. Leave it empty if you are not sure." },
    exp: { title: "How much work experience do you have?", body: "We compare it with what each job asks and tell you when a role asks for more.", label: "Experience", options: { lt1: "Less than 1 year", y1_3: "1 to 3 years", y3_5: "3 to 5 years", y5p: "More than 5 years" } },
    equip: { title: "What do you have to work with?", body: "Some roles need a headset or a webcam. We warn you on those jobs. Pick all that apply.", label: "Equipment", options: { laptop: "A laptop or computer", internet: "Stable internet", headset: "A headset with a microphone", webcam: "A webcam" }, none: "None of these" },
    seniority: { title: "What is your level?", body: "We compare it with each role's title and tell you when a role is far from it.", label: "Level", options: { intern: "Intern or trainee", junior: "Junior", mid: "Mid-level", senior: "Senior", lead: "Lead or manager", director: "Director or above" }, yearsLabel: "Years of experience in your field" },
    skills: { title: "What are your main skills?", body: "Up to 50. Search the European skills list or type your own. They help order your jobs.", label: "Skills", add: "Add", remove: "Remove {x}", max: "You already have 50 skills. Remove one to add another.", none: "No skills yet", suggestions: "Suggested from your profession, areas and CV" },
    profession: { label: "Your profession", hint: "Search the European list of professions or type your own title (e.g. Product Designer).", none: "No profession found. You can keep what you typed.", searching: "Searching…", typedEn: "We use “{x}” to search roles in English.", typedNone: "We search by the words you typed; pick a suggestion to see more roles." },
    areas: { title: "Other areas you master", body: "Up to 5, with a level. They open roles in other functions where you also fit (e.g. Product management, Team leadership, Front-end development).", label: "Area", add: "Add area", remove: "Remove {x}", max: "You already have 5 areas. Remove one to add another.", none: "No areas yet", level: "Level in {x}", levels: { basic: "Basic", mid: "Intermediate", adv: "Advanced" } },
    skillsSearchHint: "Type at least 2 letters to search the European skills list.",
    skillsFree: "Not on the list? Add it as you wrote it.",
    education: { title: "What is your highest education?", body: "When a role requires a degree above yours, we tell you on that role.", label: "Education", options: { secondary: "Secondary school", vocational: "Vocational or technical", bachelor: "Bachelor's degree", master: "Master's degree", phd: "PhD" } },
    situation: { title: "What is your situation right now?", body: "Today adapts its tips to it.", label: "Situation", options: { employed: "Working, looking for something else", unemployed: "Not working right now", student: "Studying", returning: "Getting back after a break" }, searchingLabel: "How long have you been looking?", searching: { new: "Just started", m1_3: "1 to 3 months", m3_6: "3 to 6 months", m6p: "More than 6 months" } },
    pay: { title: "What is the minimum you would accept?", body: "One per kind of work, in the format you think in. Roles that state a salary below it go after the others, with a note. Nothing is hidden.", kind: { fulltime: "Full-time job (gross)", parttime: "Part-time job", contract: "Freelance or contract", hourly: "Hourly projects" }, amountLabel: "Amount", periodLabel: "Per", currencyLabel: "Currency", period: { YEAR: "year", MONTH: "month", DAY: "day", HOUR: "hour" }, undisclosed: "Prefer not to say", invalid: "Write a positive amount, without decimals.", hint: "We only compare when the role states a salary in the same currency." },
    company: { title: "What kind of company do you prefer?", body: "Pick all that apply. Companies of that kind come first among your fits.", label: "Company", options: { startup: "Startup", scaleup: "Scale-up", established: "Established company or platform" }, meta: { startup: "Small team, early stage", scaleup: "Growing fast", established: "Large platforms and companies" } },
    access: { title: "Do you want us to point out inclusive employers?", body: "Optional. Only you see this answer and we never share it with companies.", label: "Accessibility", yes: "Yes, show it on the roles", yesMeta: "A note on roles that mention accommodations or inclusion.", no: "No, thanks", noMeta: "Nothing changes in your list." },
    result: {
      title: "Your jobs",
      countOne: "1 open job fits your profile",
      countMany: "{n} open jobs fit your profile",
      countNone: "No open job fits your profile right now",
      noRoles: "Pick at least one role so we can find jobs for you.",
      failed: "We could not count your jobs just now.",
      retry: "Try again",
      loading: "Looking for jobs that fit…",
      bodyPaid: "Counted now from the open jobs on SOJI. {first}",
      firstOne: "Here is the first one.",
      firstMany: "Here are the first {n}.",
      bodyFree: "Counted now from the open jobs on SOJI. With Pro you see why each one fits you and whether you can apply.",
      seeAll: "See jobs",
      pickWork: "Choose roles",
      trial: "7 days of Pro, free",
      trialMeta: "See why each job fits you and prepare CV and message with AI. No card. It ends by itself after 7 days.",
      pro: "See SOJI Pro",
      proMeta: "Why each job fits you and CV and message with AI.",
      proCard: { eyebrow: "SOJI Pro", title: "Apply better with SOJI Pro", titleTrial: "Try SOJI Pro free for 7 days", bodyFound: "We found {n} jobs for you. With Pro you see why each one fits and prepare a CV and message for it with AI.", body: "With Pro you see why each job fits you and prepare a CV and message for it with AI.", cta: "See SOJI Pro", ctaTrial: "Start 7 days free", noteTrial: "No card. It ends by itself after 7 days, and your data stays.", later: "See the jobs first", badge: "Pro" },
      locked: "Fit and eligibility with Pro",
      kindsTitle: "By kind of work",
      kindLine: "{kind}: {n}",
      elsewhere: "+{n} where you would need another country or visa",
      origins: "Counts AI and Tech & Startups roles.",
      originsWorld: "Counts AI, Tech & Startups and worldwide roles (hybrid and on-site: {n}).",
      alertsLabel: "E-mail alerts with new jobs that fit you",
      alerts: { DAILY: "Every day", WEEKLY: "Once a week", OFF: "Off" },
      alertsSaved: "Alerts saved.",
      alertsError: "Could not save the alerts.",
    },
    continue: "Continue",
    skip: "Skip",
    finish: "See my jobs",
    error: "Could not save. Try again.",
    summary: { searchGroup: "Goals and roles", seniority: "Level", education: "Education", situation: "Situation", searching: "Looking for", skills: "Skills", pay: "Minimum pay", undisclosed: "Prefer not to say", notice: "Notice period", schedules: "Schedules", schedulesNone: "None of these", companySizes: "Company", inclusive: "Inclusive employers", goal: "Goal", start: "Start", experience: "Experience", equipment: "Equipment", none: "Not answered", review: "Review answers", equipNone: "None of these", goals: "Goals", main: "main", workTypes: "Kinds of work", titles: "Roles", sectorsSeek: "Sectors I like", sectorsAvoid: "Sectors to avoid", workplaces: "Workplace", remoteScope: "Remote roles open to", tz: "Time zone", cities: "Cities", nationalities: "Nationalities", workCountries: "Can work in", move: "Would move", visa: "Work visa", remoteAbroad: "Remote for companies abroad", yes: "Yes", no: "No", profession: "Profession", areas: "Other areas" },
    today: { extra: "Goal: extra income. A few good roles a week are enough.", stable: "Goal: a stable job. Keep several applications going.", first: "Goal: a first job. Look at roles that say no experience needed.", grow: "Goal: grow in your field. Favour roles a step above your current one.", switch: "Goal: a new field. Look at roles that train you.", return: "Goal: getting back to work. Start with flexible roles and a fresh CV.", abroad: "Goal: work in or for another country. Check visa notes on each role.", explore: "Exploring: save the roles you like to compare them later.", now: "You want to start now: apply to the open jobs that fit you this week." },
    abroadWhen: { now: "You can move right away: roles abroad that fit you show first.", m3: "You could move within 3 months: check the visa notes on each role.", m6: "You could move within 6 months: save roles abroad to compare them.", y1: "You could move within a year: keep an eye on roles abroad." },
    applyTask: "Apply to {n} jobs this week",
    applyTaskMeta: "You said you want to start now · {done} of {n} this week",
    applyTaskCta: "See jobs",
    hints: { inclusive: "This company mentions accommodations or inclusion.", pay: "The stated salary (up to {asks}) is below your minimum ({have}).", degree: "This job requires a {asks}; you said {have}.", startNow: "This job asks to start immediately; you said you start later.", hours: "This job asks for at least {asks} hours a week; you said {have}.", levelSenior: "This looks like a senior role; you said {have}.", levelJunior: "This looks like a junior role or internship; you said {have}.", weekends: "This job asks for weekend work; you did not tick it.", nights: "This job asks for night shifts; you did not tick it.", laptop: "This job asks for your own computer; you did not tick it in your set-up.", internet: "This job asks for stable internet; you did not tick it in your set-up.", headset: "This job asks for a headset or microphone; you did not tick it in your set-up.", webcam: "This job asks for a webcam; you did not tick it in your set-up.", years: "This job asks for {asks}+ years of experience; you said {have}." },
    tips: { longSearch: "Looking for more than 6 months: a CV check and a few tailored applications a week usually help more than many generic ones.", student: "Studying: look for internships and roles that say no experience needed.", returning: "Getting back to work: flexible roles and an updated CV are a good start.", employed: "You are working: alerts keep you posted without searching every day.", unemployed: "Not working right now: a steady rhythm of applications every week helps." },
  },
  pt: {
    sectionOf: "Secção {n} de {total} · {name}",
    stepLine: "{section} · passo {n} de {total} · {time}",
    minutes: { lessThanOne: "falta menos de 1 min", one: "falta cerca de 1 min", many: "faltam cerca de {n} min" },
    sections: { cv: "O teu CV", search: "O que procuras", where: "Onde e como", experience: "Experiência", conditions: "Condições", result: "As tuas vagas" },
    stepTitles: { cv: "O teu CV", goals: "Os teus objetivos", workTypes: "Tipos de trabalho", roles: "Funções", sectors: "Setores", languages: "Línguas e país", workplace: "Modalidade", remote: "Trabalho remoto", cities: "Cidades", workAuth: "Onde podes trabalhar", move: "Mudança e vistos", seniority: "Nível e formação", skills: "Competências", situation: "A tua situação", pay: "Remuneração mínima", availability: "Horas e horários", equipment: "Equipamento", company: "Empresa", access: "Acessibilidade", result: "As tuas vagas" },
    fromCv: "Do teu CV",
    goals: { title: "O que queres do trabalho neste momento?", body: "Escolhe todos os que se aplicam. O Hoje mostra primeiro o principal.", label: "Os teus objetivos" },
    goalMain: { title: "Qual é o mais importante?", body: "É o que o Hoje te mostra primeiro. Podes mudar no Perfil.", label: "Objetivo principal" },
    workTypes: { title: "Que tipos de trabalho aceitas?", body: "Escolhe todos os que se aplicam. As vagas para ti só mostram estes tipos.", label: "Tipos de trabalho", options: { fulltime: "Emprego a tempo inteiro", parttime: "Part-time", contract: "Freelance ou contrato", hourly: "Projetos à hora e AI training" }, meta: { fulltime: "Contrato de trabalho, salário mensal ou anual", parttime: "Menos horas, horário definido", contract: "Projetos ou contratos a prazo, passas fatura", hourly: "Tarefas flexíveis pagas à hora (Outlier, Mercor, TELUS…)" } },
    workTypeMain: { title: "Qual vem primeiro?", body: "As vagas deste tipo ficam no topo da tua lista.", label: "Tipo principal" },
    roles: { title: "Que funções procuras?", body: "Até 5. Escolhe das sugestões ou escreve um cargo.", label: "Funções", hint: "As sugestões são as funções que usamos no matching; outros cargos ajudam a ordenar as vagas.", add: "Adicionar", remove: "Tirar {x}", max: "Já tens 5 funções. Tira uma para acrescentar outra.", engine: "Matching", none: "Ainda sem funções", fieldLabel: "A tua área profissional" },
    sectors: { title: "Setores a procurar ou a evitar?", body: "Opcional. As vagas de setores a evitar vão para o fim da lista; nada fica escondido.", seek: "Setores de que gosto", avoid: "Setores a evitar", options: { ai: "IA", tech: "Tecnologia", fintech: "Finanças e fintech", health: "Saúde", education: "Educação", ecommerce: "E-commerce e retalho", media: "Media e marketing", gaming: "Jogos", travel: "Viagens e hotelaria", public: "Setor público", nonprofit: "Sem fins lucrativos", crypto: "Cripto", gambling: "Apostas" }, conflict: "Já está nos setores de que gostas.", avoidToggle: "Há setores que queres evitar?", avoidHide: "Esconder setores a evitar" },
    where: {
      workplace: { title: "Como queres trabalhar?", body: "Escolhe todas as que se aplicam. As vagas de outras modalidades vão para o fim da lista, com o motivo.", label: "Modalidade", options: { REMOTE: "Remoto", HYBRID: "Híbrido", ONSITE: "Presencial" }, meta: { REMOTE: "De casa ou de qualquer lado", HYBRID: "Alguns dias no escritório", ONSITE: "Todos os dias no escritório" } },
      remote: { title: "Que vagas remotas procuras?", body: "As vagas abertas só a outras regiões ficam depois das outras. Nada fica escondido.", scopeLabel: "Vagas abertas a", worldwide: "Qualquer país do mundo", regions: { EU: "A União Europeia", EEA: "O EEE (UE + Islândia, Liechtenstein, Noruega)", SCHENGEN: "O espaço Schengen" }, countriesLabel: "Ou países concretos", tzLabel: "Até que fuso horário da empresa?", tz: { same: "O meu fuso (±1 h)", h3: "Até 3 horas de diferença", h6: "Até 6 horas de diferença", any: "Qualquer fuso" } },
      cities: { title: "Em que cidades, para híbrido ou presencial?", body: "Até 5, em qualquer país. Os escritórios longe delas ficam com uma nota.", cityLabel: "Cidade", countryLabel: "País", add: "Adicionar cidade", max: "Já tens 5 cidades. Tira uma para acrescentar outra.", none: "Ainda sem cidades", distanceLabel: "A que distância destas cidades?", distance: { "0": "Só a própria cidade", "10": "Até 10 km", "25": "Até 25 km", "50": "Até 50 km", "100": "Até 100 km" }, byName: "Comparamos pelo nome: a distância só funciona nas cidades que sugerimos." },
      nationality: { title: "Qual é a tua nacionalidade?", body: "Escolhe todas as que tens. Quem é cidadão pode sempre trabalhar no próprio país.", label: "Nacionalidades", none: "Ainda sem nacionalidade" },
      workAuth: { title: "Onde já podes trabalhar?", body: "Países ou regiões onde tens direito a trabalhar (cidadania, autorização de residência, visto). As vagas noutros sítios vão para o fim, a não ser que te mudes.", label: "Países e regiões", regions: { EU: "Toda a UE", EEA: "Todo o EEE", SCHENGEN: "O espaço Schengen" }, euNote: "Como cidadão de um país da UE podes trabalhar em toda a UE, por isso acrescentámos. Tira se não se aplicar.", none: "Ainda nada acrescentado" },
      move: { title: "Mudavas de país por um trabalho?", body: "Há vagas que precisam de um visto de trabalho específico; algumas empresas ajudam com ele, outras não.", relocateLabel: "Mudavas de país?", relocate: { no: "Não", countries: "Sim, para alguns países", any: "Sim, para qualquer país" }, countriesLabel: "Países para onde te mudavas", whenLabel: "Quando te podias mudar?", when: { now: "Já", m3: "Nos próximos 3 meses", m6: "Nos próximos 6 meses", y1: "No próximo ano" }, visaLabel: "Precisas que a empresa trate do visto de trabalho?", visa: { sponsor: "Sim, a empresa tem de patrocinar o visto", self: "Não, já tenho ou trato eu" }, visaMeta: { sponsor: "As vagas que dizem não dar patrocínio vão para o fim; as que não dizem ficam com uma nota.", self: "O patrocínio não muda a tua lista." } },
      remoteAbroad: { title: "Trabalhar remotamente para empresas de outros países?", body: "Muitas empresas contratam pessoas noutros países como contractors ou através de uma empresa EOR (Deel, Remote…).", label: "Remoto para empresas de outros países", yes: "Sim, como contractor ou através de EOR", no: "Não, só como trabalhador local", yesMeta: "As vagas remotas limitadas a outros países ficam com uma nota em vez de irem para o fim.", noMeta: "As vagas remotas limitadas a países onde não podes trabalhar vão para o fim." },
      remove: "Tirar {x}",
      countryPlaceholder: "Procurar um país",
    },
    reasons: { workplace: "Uma modalidade que não escolheste", remote_region: "Remota só para {countries}, onde não indicaste que podes trabalhar", office_country: "Escritório em {countries}, onde não indicaste que podes trabalhar", no_sponsorship: "Não patrocina vistos de trabalho ({countries})", sponsorship_unknown: "Patrocínio de visto não indicado", remote_scope: "Remota só para {countries}", far_city: "Fica em {cities}, longe das cidades que escolheste", timezone: "Pede sobreposição com {zones} ({hours} h do teu fuso)" },
    workplaceShort: { REMOTE: "Remoto", HYBRID: "Híbrido", ONSITE: "Presencial" },
    goal: { title: "O que queres do trabalho remoto?", body: "Usamos isto para decidir o que o Hoje te mostra primeiro.", label: "O teu objetivo", options: { extra: "Um rendimento extra", stable: "Um emprego estável", first: "Primeiro emprego ou estágio", grow: "Crescer na minha área", switch: "Mudar de área", return: "Voltar ao trabalho", abroad: "Trabalhar de/para outro país", explore: "Só estou a explorar" } },
    cv: { title: "Começa pelo teu CV", body: "PDF ou Word, até 5 MB. Lemos o CV para preencher o teu perfil; confirmas antes de guardarmos.", review: "Confirma o que lemos", reviewBody: "Guarda no perfil ou salta. Podes mudar tudo depois em Perfil." },
    work: { title: "Que tipo de trabalho procuras?", body: "Até 5 tipos e a tua área. É o primeiro critério das vagas para ti.", skipNote: "Sem tipo de trabalho não conseguimos escolher vagas para ti." },
    langs: { title: "Em que línguas trabalhas?", body: "Muitas vagas pedem uma língua num certo nível. Só te mostramos as que consegues fazer." },
    merged: {
      langsTitle: "Em que línguas trabalhas e onde vives?",
      langsBody: "Muitas vagas pedem uma língua num certo nível e algumas só aceitam alguns países. Avisamos-te antes de te candidatares.",
      workAuthTitle: "A tua nacionalidade e onde já podes trabalhar",
      workAuthBody: "Quem é cidadão pode sempre trabalhar no próprio país. Junta outros países ou regiões onde tens direito a trabalhar (autorização de residência, visto). As vagas noutros sítios vão para o fim, a não ser que te mudes.",
      seniorityTitle: "O teu nível, experiência e formação",
      seniorityBody: "Comparamos com cada vaga e avisamos quando pede mais (um título sénior, mais anos, um grau obrigatório).",
      situationTitle: "A tua situação e quando podes começar",
      situationBody: "O Hoje adapta as dicas a isto, e as vagas que precisam de alguém já ficam com uma nota.",
      availTitle: "Horas e horários",
      availBody: "As horas por semana ajudam a ordenar as vagas; as que pedem mais horas, fins de semana ou noites ficam com uma nota.",
      moveRemoteTitle: "Para trabalhar para empresas destes países pode ser preciso visto ou trabalhar como contractor",
      moveRemoteBody: "Escolheste trabalho remoto para países onde não indicaste que podes trabalhar. Diz-nos se te mudavas, se precisas de visto e se trabalhavas como contractor ou através de uma empresa EOR.",
      mainLabel: "Qual vem primeiro?",
      skillsMore: "Mais {n} competências ficam no teu Perfil.",
    },
    country: { title: "Onde vives?", body: "Algumas vagas só aceitam alguns países. Usamos isto para te avisar antes de te candidatares." },
    avail: { title: "Quanto tempo tens?", body: "As horas por semana ajudam a ordenar as vagas; quando queres começar decide o que o Hoje te mostra.", startLabel: "Quando queres começar?", start: { now: "Já", weeks2: "Daqui a 2 semanas", month: "Dentro de um mês", later: "Sem pressa" }, noticeLabel: "Aviso prévio no emprego atual", notice: { none: "Nenhum", w2: "2 semanas", m1: "1 mês", m2: "2 meses", m3p: "3 meses ou mais" }, schedulesLabel: "Que horários aceitas?", schedules: { weekends: "Fins de semana", nights: "Noites" }, schedulesMeta: "As vagas que exigem um horário que não marcaste ficam com uma nota." },
    rate: { title: "Qual é a tua tarifa mínima?", body: "As vagas abaixo dela vão para o fim da tua lista. Deixa vazio se não tiveres a certeza." },
    exp: { title: "Quanta experiência de trabalho tens?", body: "Comparamos com o que cada vaga pede e avisamos-te quando uma pede mais.", label: "Experiência", options: { lt1: "Menos de 1 ano", y1_3: "1 a 3 anos", y3_5: "3 a 5 anos", y5p: "Mais de 5 anos" } },
    equip: { title: "Com que equipamento trabalhas?", body: "Algumas vagas pedem auscultadores ou webcam. Avisamos-te nessas vagas. Escolhe tudo o que tens.", label: "Equipamento", options: { laptop: "Portátil ou computador", internet: "Internet estável", headset: "Auscultadores com microfone", webcam: "Webcam" }, none: "Não tenho nenhum destes" },
    seniority: { title: "Qual é o teu nível?", body: "Comparamos com o título de cada vaga e avisamos quando uma vaga está longe dele.", label: "Nível", options: { intern: "Estágio", junior: "Júnior", mid: "Intermédio", senior: "Sénior", lead: "Líder ou gestor", director: "Diretor ou acima" }, yearsLabel: "Anos de experiência na tua área" },
    skills: { title: "Quais são as tuas principais competências?", body: "Até 50. Pesquisa na lista europeia de competências ou escreve as tuas. Ajudam a ordenar as vagas.", label: "Competências", add: "Adicionar", remove: "Remover {x}", max: "Já tens 50 competências. Remove uma para adicionar outra.", none: "Ainda sem competências", suggestions: "Sugestões da tua profissão, áreas e CV" },
    profession: { label: "A tua profissão", hint: "Pesquisa na lista europeia de profissões ou escreve o teu título (ex.: Product Designer).", none: "Nenhuma profissão encontrada. Podes ficar com o que escreveste.", searching: "A procurar…", typedEn: "Usamos «{x}» para procurar vagas em inglês.", typedNone: "Vamos procurar pelas palavras que escreveste; escolhe uma sugestão para veres mais vagas." },
    areas: { title: "Outras áreas que dominas", body: "Até 5, com o nível. Abrem vagas de outras funções onde também encaixas (ex.: Gestão de produto, Liderança de equipas, Desenvolvimento front-end).", label: "Área", add: "Adicionar área", remove: "Remover {x}", max: "Já tens 5 áreas. Remove uma para adicionar outra.", none: "Ainda sem áreas", level: "Nível em {x}", levels: { basic: "Básico", mid: "Intermédio", adv: "Avançado" } },
    skillsSearchHint: "Escreve pelo menos 2 letras para pesquisar na lista europeia de competências.",
    skillsFree: "Não está na lista? Adiciona como escreveste.",
    education: { title: "Qual é a tua formação mais alta?", body: "Quando uma vaga exige um grau acima do teu, avisamos nessa vaga.", label: "Formação", options: { secondary: "Ensino secundário", vocational: "Curso profissional ou técnico", bachelor: "Licenciatura", master: "Mestrado", phd: "Doutoramento" } },
    situation: { title: "Qual é a tua situação neste momento?", body: "O Hoje adapta as dicas a isto.", label: "Situação", options: { employed: "A trabalhar, à procura de outra coisa", unemployed: "Sem trabalho neste momento", student: "A estudar", returning: "A voltar depois de uma pausa" }, searchingLabel: "Há quanto tempo procuras?", searching: { new: "Comecei agora", m1_3: "1 a 3 meses", m3_6: "3 a 6 meses", m6p: "Mais de 6 meses" } },
    pay: { title: "Qual é o mínimo que aceitas?", body: "Um por tipo de trabalho, no formato em que pensas. As vagas com salário indicado abaixo dele ficam depois das outras, com uma nota. Nada fica escondido.", kind: { fulltime: "Emprego a tempo inteiro (bruto)", parttime: "Part-time", contract: "Freelance ou contrato", hourly: "Projetos à hora" }, amountLabel: "Valor", periodLabel: "Por", currencyLabel: "Moeda", period: { YEAR: "ano", MONTH: "mês", DAY: "dia", HOUR: "hora" }, undisclosed: "Prefiro não dizer", invalid: "Escreve um valor positivo, sem casas decimais.", hint: "Só comparamos quando a vaga indica o salário na mesma moeda." },
    company: { title: "Que tipo de empresa preferes?", body: "Escolhe todos os que se aplicam. As empresas desse tipo aparecem primeiro entre as vagas que te servem.", label: "Empresa", options: { startup: "Startup", scaleup: "Scale-up", established: "Empresa ou plataforma estabelecida" }, meta: { startup: "Equipa pequena, fase inicial", scaleup: "A crescer depressa", established: "Plataformas e empresas grandes" } },
    access: { title: "Queres que assinalemos empresas inclusivas?", body: "Opcional. Só tu vês esta resposta e nunca a partilhamos com empresas.", label: "Acessibilidade", yes: "Sim, mostra nas vagas", yesMeta: "Uma nota nas vagas que falam de adaptações ou inclusão.", no: "Não, deixa estar", noMeta: "Nada muda na tua lista." },
    result: {
      title: "As tuas vagas",
      countOne: "1 vaga aberta encaixa no teu perfil",
      countMany: "{n} vagas abertas encaixam no teu perfil",
      countNone: "Nenhuma vaga aberta encaixa no teu perfil neste momento",
      noRoles: "Escolhe pelo menos uma função para encontrarmos vagas para ti.",
      failed: "Não conseguimos contar as tuas vagas agora.",
      retry: "Tentar outra vez",
      loading: "A procurar vagas que encaixam…",
      bodyPaid: "Contadas agora nas vagas abertas da SOJI. {first}",
      firstOne: "Aqui tens a primeira.",
      firstMany: "Aqui tens as {n} primeiras.",
      bodyFree: "Contadas agora nas vagas abertas da SOJI. Com o Pro vês porque cada uma te serve e se te podes candidatar.",
      seeAll: "Ver vagas",
      pickWork: "Escolher funções",
      trial: "7 dias de Pro, grátis",
      trialMeta: "Vê porque cada vaga te serve e prepara CV e mensagem com IA. Sem cartão. Acaba sozinho ao fim de 7 dias.",
      pro: "Ver o SOJI Pro",
      proMeta: "Porque cada vaga te serve e CV e mensagem com IA.",
      proCard: { eyebrow: "SOJI Pro", title: "Candidata-te melhor com o SOJI Pro", titleTrial: "Experimenta o SOJI Pro 7 dias grátis", bodyFound: "Encontrámos {n} vagas para ti. Com o Pro vês porque cada uma te serve e preparas CV e mensagem para ela com IA.", body: "Com o Pro vês porque cada vaga te serve e preparas CV e mensagem para ela com IA.", cta: "Ver o SOJI Pro", ctaTrial: "Começar 7 dias grátis", noteTrial: "Sem cartão. Acaba sozinho ao fim de 7 dias e os teus dados ficam guardados.", later: "Ver as vagas primeiro", badge: "Pro" },
      locked: "Compatibilidade e elegibilidade com o Pro",
      kindsTitle: "Por tipo de trabalho",
      kindLine: "{kind}: {n}",
      elsewhere: "+{n} onde precisarias de outro país ou visto",
      origins: "Conta vagas de IA e Tech & Startups.",
      originsWorld: "Inclui vagas de IA, Tech & Startups e pelo mundo (híbridas e presenciais: {n}).",
      alertsLabel: "Alertas por e-mail com vagas novas que te servem",
      alerts: { DAILY: "Todos os dias", WEEKLY: "Uma vez por semana", OFF: "Desligados" },
      alertsSaved: "Alertas guardados.",
      alertsError: "Não foi possível guardar os alertas.",
    },
    continue: "Continuar",
    skip: "Saltar",
    finish: "Ver as minhas vagas",
    error: "Não foi possível guardar. Tenta outra vez.",
    summary: { searchGroup: "Objetivos e funções", seniority: "Nível", education: "Formação", situation: "Situação", searching: "À procura há", skills: "Competências", pay: "Remuneração mínima", undisclosed: "Prefiro não dizer", notice: "Aviso prévio", schedules: "Horários", schedulesNone: "Nenhum destes", companySizes: "Empresa", inclusive: "Empresas inclusivas", goal: "Objetivo", start: "Começar", experience: "Experiência", equipment: "Equipamento", none: "Sem resposta", review: "Rever respostas", equipNone: "Nenhum destes", goals: "Objetivos", main: "principal", workTypes: "Tipos de trabalho", titles: "Funções", sectorsSeek: "Setores de que gosto", sectorsAvoid: "Setores a evitar", workplaces: "Modalidade", remoteScope: "Vagas remotas abertas a", tz: "Fuso horário", cities: "Cidades", nationalities: "Nacionalidades", workCountries: "Podes trabalhar em", move: "Mudavas de país", visa: "Visto de trabalho", remoteAbroad: "Remoto para empresas de fora", yes: "Sim", no: "Não", profession: "Profissão", areas: "Outras áreas" },
    today: { extra: "Objetivo: rendimento extra. Algumas boas vagas por semana chegam.", stable: "Objetivo: um emprego estável. Mantém várias candidaturas a andar.", first: "Objetivo: primeiro emprego. Procura vagas que digam que não é preciso experiência.", grow: "Objetivo: crescer na tua área. Dá prioridade a vagas um passo acima da tua função.", switch: "Objetivo: área nova. Procura vagas que te dão formação.", return: "Objetivo: voltar ao trabalho. Começa por vagas flexíveis e um CV atualizado.", abroad: "Objetivo: trabalhar de/para outro país. Vê as notas de visto em cada vaga.", explore: "A explorar: guarda as vagas de que gostas para as comparar depois.", now: "Queres começar já: candidata-te esta semana às vagas abertas que te servem." },
    abroadWhen: { now: "Podes mudar-te já: as vagas noutros países que te servem aparecem primeiro.", m3: "Podias mudar-te nos próximos 3 meses: vê as notas de visto em cada vaga.", m6: "Podias mudar-te nos próximos 6 meses: guarda vagas noutros países para as comparar.", y1: "Podias mudar-te no próximo ano: vai acompanhando as vagas noutros países." },
    applyTask: "Candidata-te a {n} vagas esta semana",
    applyTaskMeta: "Disseste que queres começar já · {done} de {n} esta semana",
    applyTaskCta: "Ver vagas",
    hints: { inclusive: "Esta empresa fala de adaptações ou inclusão.", pay: "O salário indicado (até {asks}) fica abaixo do teu mínimo ({have}).", degree: "Esta vaga exige {asks}; disseste {have}.", startNow: "Esta vaga pede início imediato; disseste que começas mais tarde.", hours: "Esta vaga pede pelo menos {asks} horas por semana; disseste {have}.", levelSenior: "Parece uma vaga sénior; disseste {have}.", levelJunior: "Parece uma vaga júnior ou de estágio; disseste {have}.", weekends: "Esta vaga pede trabalho ao fim de semana; não o marcaste.", nights: "Esta vaga pede turnos da noite; não os marcaste.", laptop: "Esta vaga pede computador próprio; não o marcaste na configuração.", internet: "Esta vaga pede internet estável; não a marcaste na configuração.", headset: "Esta vaga pede auscultadores ou microfone; não os marcaste na configuração.", webcam: "Esta vaga pede webcam; não a marcaste na configuração.", years: "Esta vaga pede {asks}+ anos de experiência; disseste {have}." },
    tips: { longSearch: "À procura há mais de 6 meses: um CV check e poucas candidaturas bem adaptadas por semana costumam ajudar mais do que muitas genéricas.", student: "A estudar: procura estágios e vagas que digam que não é preciso experiência.", returning: "A voltar ao trabalho: vagas flexíveis e um CV atualizado são um bom começo.", employed: "Estás a trabalhar: os alertas avisam-te sem teres de procurar todos os dias.", unemployed: "Sem trabalho neste momento: um ritmo certo de candidaturas todas as semanas ajuda." },
  },
  es: {
    sectionOf: "Sección {n} de {total} · {name}",
    stepLine: "{section} · paso {n} de {total} · {time}",
    minutes: { lessThanOne: "falta menos de 1 min", one: "falta 1 min aprox.", many: "faltan {n} min aprox." },
    sections: { cv: "Tu CV", search: "Qué buscas", where: "Dónde y cómo", experience: "Experiencia", conditions: "Condiciones", result: "Tus vacantes" },
    stepTitles: { cv: "Tu CV", goals: "Tus objetivos", workTypes: "Tipos de trabajo", roles: "Puestos", sectors: "Sectores", languages: "Idiomas y país", workplace: "Modalidad", remote: "Trabajo remoto", cities: "Ciudades", workAuth: "Dónde puedes trabajar", move: "Mudanza y visados", seniority: "Nivel y formación", skills: "Competencias", situation: "Tu situación", pay: "Remuneración mínima", availability: "Horas y horarios", equipment: "Equipo", company: "Empresa", access: "Accesibilidad", result: "Tus vacantes" },
    fromCv: "De tu CV",
    goals: { title: "¿Qué quieres del trabajo ahora mismo?", body: "Elige todos los que apliquen. Hoy muestra primero el principal.", label: "Tus objetivos" },
    goalMain: { title: "¿Cuál es el más importante?", body: "Es lo que Hoy te muestra primero. Puedes cambiarlo en Perfil.", label: "Objetivo principal" },
    workTypes: { title: "¿Qué tipos de trabajo aceptas?", body: "Elige todos los que apliquen. Las vacantes para ti solo muestran estos tipos.", label: "Tipos de trabajo", options: { fulltime: "Empleo a tiempo completo", parttime: "Media jornada", contract: "Freelance o contrato", hourly: "Proyectos por hora y AI training" }, meta: { fulltime: "Contrato laboral, salario mensual o anual", parttime: "Menos horas, horario fijo", contract: "Proyectos o contratos temporales, facturas tú", hourly: "Tareas flexibles pagadas por hora (Outlier, Mercor, TELUS…)" } },
    workTypeMain: { title: "¿Cuál va primero?", body: "Las vacantes de este tipo van al principio de tu lista.", label: "Tipo principal" },
    roles: { title: "¿Qué puestos buscas?", body: "Hasta 5. Elige de las sugerencias o escribe un puesto.", label: "Puestos", hint: "Las sugerencias son los puestos que usamos para el matching; otros puestos ayudan a ordenar las vacantes.", add: "Añadir", remove: "Quitar {x}", max: "Ya tienes 5 puestos. Quita uno para añadir otro.", engine: "Matching", none: "Aún sin puestos", fieldLabel: "Tu área profesional" },
    sectors: { title: "¿Sectores a buscar o a evitar?", body: "Opcional. Las vacantes de sectores a evitar van al final de la lista; nada se oculta.", seek: "Sectores que me gustan", avoid: "Sectores a evitar", options: { ai: "IA", tech: "Tecnología", fintech: "Finanzas y fintech", health: "Salud", education: "Educación", ecommerce: "E-commerce y retail", media: "Medios y marketing", gaming: "Videojuegos", travel: "Viajes y hostelería", public: "Sector público", nonprofit: "Sin ánimo de lucro", crypto: "Cripto", gambling: "Apuestas" }, conflict: "Ya está en los sectores que te gustan.", avoidToggle: "¿Hay sectores que quieras evitar?", avoidHide: "Ocultar sectores a evitar" },
    where: {
      workplace: { title: "¿Cómo quieres trabajar?", body: "Elige todas las que apliquen. Las vacantes de otras modalidades van al final de la lista, con el motivo.", label: "Modalidad", options: { REMOTE: "Remoto", HYBRID: "Híbrido", ONSITE: "Presencial" }, meta: { REMOTE: "Desde casa o desde cualquier sitio", HYBRID: "Algunos días en la oficina", ONSITE: "Todos los días en la oficina" } },
      remote: { title: "¿Qué vacantes remotas buscas?", body: "Las vacantes abiertas solo a otras regiones van después de las demás. Nada se oculta.", scopeLabel: "Vacantes abiertas a", worldwide: "Cualquier país del mundo", regions: { EU: "La Unión Europea", EEA: "El EEE (UE + Islandia, Liechtenstein, Noruega)", SCHENGEN: "El espacio Schengen" }, countriesLabel: "O países concretos", tzLabel: "¿Hasta qué huso horario de la empresa?", tz: { same: "Mi huso (±1 h)", h3: "Hasta 3 horas de diferencia", h6: "Hasta 6 horas de diferencia", any: "Cualquier huso" } },
      cities: { title: "¿En qué ciudades, para híbrido o presencial?", body: "Hasta 5, en cualquier país. Las oficinas lejos de ellas llevan una nota.", cityLabel: "Ciudad", countryLabel: "País", add: "Añadir ciudad", max: "Ya tienes 5 ciudades. Quita una para añadir otra.", none: "Aún sin ciudades", distanceLabel: "¿A qué distancia de estas ciudades?", distance: { "0": "Solo la propia ciudad", "10": "Hasta 10 km", "25": "Hasta 25 km", "50": "Hasta 50 km", "100": "Hasta 100 km" }, byName: "Comparamos por nombre: la distancia solo funciona en las ciudades que sugerimos." },
      nationality: { title: "¿Cuál es tu nacionalidad?", body: "Elige todas las que tengas. Un ciudadano siempre puede trabajar en su propio país.", label: "Nacionalidades", none: "Aún sin nacionalidad" },
      workAuth: { title: "¿Dónde ya puedes trabajar?", body: "Países o regiones donde tienes derecho a trabajar (ciudadanía, permiso de residencia, visado). Las vacantes en otros sitios van al final, salvo que te mudes.", label: "Países y regiones", regions: { EU: "Toda la UE", EEA: "Todo el EEE", SCHENGEN: "El espacio Schengen" }, euNote: "Como ciudadano de un país de la UE puedes trabajar en toda la UE, así que lo añadimos. Quítalo si no aplica.", none: "Aún nada añadido" },
      move: { title: "¿Te mudarías de país por un trabajo?", body: "Hay vacantes que necesitan un visado de trabajo específico; algunas empresas ayudan con él y otras no.", relocateLabel: "¿Te mudarías?", relocate: { no: "No", countries: "Sí, a algunos países", any: "Sí, a cualquier país" }, countriesLabel: "Países a los que te mudarías", whenLabel: "¿Cuándo podrías mudarte?", when: { now: "Ya", m3: "En los próximos 3 meses", m6: "En los próximos 6 meses", y1: "En el próximo año" }, visaLabel: "¿Necesitas que la empresa patrocine el visado de trabajo?", visa: { sponsor: "Sí, la empresa tiene que patrocinarlo", self: "No, ya lo tengo o lo gestiono yo" }, visaMeta: { sponsor: "Las vacantes que dicen no patrocinar van al final; las que no lo dicen llevan una nota.", self: "El patrocinio no cambia tu lista." } },
      remoteAbroad: { title: "¿Trabajar en remoto para empresas de otros países?", body: "Muchas empresas contratan a personas en otros países como contractors o mediante una empresa EOR (Deel, Remote…).", label: "Remoto para empresas de otros países", yes: "Sí, como contractor o mediante EOR", no: "No, solo como empleado local", yesMeta: "Las vacantes remotas limitadas a otros países llevan una nota en vez de ir al final.", noMeta: "Las vacantes remotas limitadas a países donde no puedes trabajar van al final." },
      remove: "Quitar {x}",
      countryPlaceholder: "Buscar un país",
    },
    reasons: { workplace: "Una modalidad que no elegiste", remote_region: "Remota solo para {countries}, donde no indicaste que puedes trabajar", office_country: "Oficina en {countries}, donde no indicaste que puedes trabajar", no_sponsorship: "No patrocina visados de trabajo ({countries})", sponsorship_unknown: "Patrocinio de visado no indicado", remote_scope: "Remota solo para {countries}", far_city: "En {cities}, lejos de las ciudades que elegiste", timezone: "Pide solapamiento con {zones} ({hours} h de tu huso)" },
    workplaceShort: { REMOTE: "Remoto", HYBRID: "Híbrido", ONSITE: "Presencial" },
    goal: { title: "¿Qué quieres del trabajo remoto?", body: "Lo usamos para decidir qué te muestra Hoy primero.", label: "Tu objetivo", options: { extra: "Un ingreso extra", stable: "Un empleo estable", first: "Primer empleo o prácticas", grow: "Crecer en mi área", switch: "Cambiar de área", return: "Volver a trabajar", abroad: "Trabajar en/para otro país", explore: "Solo estoy explorando" } },
    cv: { title: "Empieza por tu CV", body: "PDF o Word, hasta 5 MB. Leemos tu CV para rellenar tu perfil; lo confirmas antes de guardarlo.", review: "Revisa lo que leímos", reviewBody: "Guárdalo en tu perfil o sáltalo. Puedes cambiarlo todo después en Perfil." },
    work: { title: "¿Qué tipo de trabajo buscas?", body: "Hasta 5 tipos y tu área. Es el primer criterio de las vacantes para ti.", skipNote: "Sin tipo de trabajo no podemos elegir vacantes para ti." },
    langs: { title: "¿En qué idiomas trabajas?", body: "Muchas vacantes piden un idioma a cierto nivel. Solo te mostramos las que puedes hacer." },
    merged: {
      langsTitle: "¿En qué idiomas trabajas y dónde vives?",
      langsBody: "Muchas vacantes piden un idioma a cierto nivel y algunas solo aceptan algunos países. Te avisamos antes de postularte.",
      workAuthTitle: "Tu nacionalidad y dónde ya puedes trabajar",
      workAuthBody: "Un ciudadano siempre puede trabajar en su propio país. Añade otros países o regiones donde tienes derecho a trabajar (permiso de residencia, visado). Las vacantes en otros sitios van al final, salvo que te mudes.",
      seniorityTitle: "Tu nivel, experiencia y formación",
      seniorityBody: "Lo comparamos con cada vacante y te avisamos cuando pide más (un título sénior, más años, un título obligatorio).",
      situationTitle: "Tu situación y cuándo puedes empezar",
      situationBody: "Hoy adapta sus consejos a esto, y las vacantes que necesitan a alguien ya llevan una nota.",
      availTitle: "Horas y horarios",
      availBody: "Las horas por semana ayudan a ordenar las vacantes; las que piden más horas, fines de semana o noches llevan una nota.",
      moveRemoteTitle: "Para trabajar para empresas de estos países puede hacer falta un visado o trabajar como contractor",
      moveRemoteBody: "Elegiste trabajo en remoto para países donde no indicaste que puedes trabajar. Dinos si te mudarías, si necesitas visado y si trabajarías como contractor o mediante una empresa EOR.",
      mainLabel: "¿Cuál va primero?",
      skillsMore: "{n} competencias más se quedan en tu Perfil.",
    },
    country: { title: "¿Dónde vives?", body: "Algunas vacantes solo aceptan algunos países. Lo usamos para avisarte antes de postularte." },
    avail: { title: "¿Cuánto tiempo tienes?", body: "Las horas por semana ayudan a ordenar las vacantes; cuándo quieres empezar decide qué te muestra Hoy.", startLabel: "¿Cuándo quieres empezar?", start: { now: "Ya", weeks2: "En 2 semanas", month: "Dentro de un mes", later: "Sin prisa" }, noticeLabel: "Preaviso en tu empleo actual", notice: { none: "Ninguno", w2: "2 semanas", m1: "1 mes", m2: "2 meses", m3p: "3 meses o más" }, schedulesLabel: "¿Qué horarios aceptas?", schedules: { weekends: "Fines de semana", nights: "Noches" }, schedulesMeta: "Las vacantes que exigen un horario que no marcaste llevan una nota." },
    rate: { title: "¿Cuál es tu tarifa mínima?", body: "Las vacantes por debajo van al final de tu lista. Déjalo vacío si no estás seguro." },
    exp: { title: "¿Cuánta experiencia laboral tienes?", body: "La comparamos con lo que pide cada vacante y te avisamos cuando una pide más.", label: "Experiencia", options: { lt1: "Menos de 1 año", y1_3: "De 1 a 3 años", y3_5: "De 3 a 5 años", y5p: "Más de 5 años" } },
    equip: { title: "¿Con qué equipo trabajas?", body: "Algunas vacantes piden auriculares o webcam. Te avisamos en esas vacantes. Elige todo lo que tienes.", label: "Equipo", options: { laptop: "Portátil u ordenador", internet: "Internet estable", headset: "Auriculares con micrófono", webcam: "Webcam" }, none: "No tengo ninguno de estos" },
    seniority: { title: "¿Cuál es tu nivel?", body: "Lo comparamos con el título de cada vacante y te avisamos cuando una vacante está lejos de él.", label: "Nivel", options: { intern: "Prácticas", junior: "Júnior", mid: "Intermedio", senior: "Sénior", lead: "Líder o mánager", director: "Director o superior" }, yearsLabel: "Años de experiencia en tu área" },
    skills: { title: "¿Cuáles son tus principales competencias?", body: "Hasta 50. Busca en la lista europea de competencias o escribe las tuyas. Ayudan a ordenar las vacantes.", label: "Competencias", add: "Añadir", remove: "Quitar {x}", max: "Ya tienes 50 competencias. Quita una para añadir otra.", none: "Aún sin competencias", suggestions: "Sugerencias de tu profesión, áreas y CV" },
    profession: { label: "Tu profesión", hint: "Busca en la lista europea de profesiones o escribe tu puesto (ej.: Product Designer).", none: "No se encontró ninguna profesión. Puedes quedarte con lo que escribiste.", searching: "Buscando…", typedEn: "Usamos «{x}» para buscar vacantes en inglés.", typedNone: "Buscaremos por las palabras que escribiste; elige una sugerencia para ver más vacantes." },
    areas: { title: "Otras áreas que dominas", body: "Hasta 5, con el nivel. Abren vacantes de otras funciones donde también encajas (ej.: Gestión de producto, Liderazgo de equipos, Desarrollo front-end).", label: "Área", add: "Añadir área", remove: "Quitar {x}", max: "Ya tienes 5 áreas. Quita una para añadir otra.", none: "Aún sin áreas", level: "Nivel en {x}", levels: { basic: "Básico", mid: "Intermedio", adv: "Avanzado" } },
    skillsSearchHint: "Escribe al menos 2 letras para buscar en la lista europea de competencias.",
    skillsFree: "¿No está en la lista? Añádela como la escribiste.",
    education: { title: "¿Cuál es tu formación más alta?", body: "Cuando una vacante exige un título por encima del tuyo, te avisamos en esa vacante.", label: "Formación", options: { secondary: "Bachillerato", vocational: "Formación profesional", bachelor: "Grado universitario", master: "Máster", phd: "Doctorado" } },
    situation: { title: "¿Cuál es tu situación ahora?", body: "Hoy adapta sus consejos a esto.", label: "Situación", options: { employed: "Trabajando, buscando otra cosa", unemployed: "Sin trabajo ahora mismo", student: "Estudiando", returning: "Volviendo después de una pausa" }, searchingLabel: "¿Cuánto tiempo llevas buscando?", searching: { new: "Acabo de empezar", m1_3: "1 a 3 meses", m3_6: "3 a 6 meses", m6p: "Más de 6 meses" } },
    pay: { title: "¿Cuál es el mínimo que aceptas?", body: "Uno por tipo de trabajo, en el formato en que piensas. Las vacantes con un salario indicado por debajo quedan después de las demás, con una nota. Nada queda oculto.", kind: { fulltime: "Empleo a tiempo completo (bruto)", parttime: "Media jornada", contract: "Freelance o contrato", hourly: "Proyectos por horas" }, amountLabel: "Importe", periodLabel: "Por", currencyLabel: "Moneda", period: { YEAR: "año", MONTH: "mes", DAY: "día", HOUR: "hora" }, undisclosed: "Prefiero no decirlo", invalid: "Escribe un importe positivo, sin decimales.", hint: "Solo comparamos cuando la vacante indica el salario en la misma moneda." },
    company: { title: "¿Qué tipo de empresa prefieres?", body: "Elige todos los que apliquen. Las empresas de ese tipo aparecen primero entre las vacantes que te sirven.", label: "Empresa", options: { startup: "Startup", scaleup: "Scale-up", established: "Empresa o plataforma consolidada" }, meta: { startup: "Equipo pequeño, fase inicial", scaleup: "Creciendo rápido", established: "Plataformas y empresas grandes" } },
    access: { title: "¿Quieres que señalemos empresas inclusivas?", body: "Opcional. Solo tú ves esta respuesta y nunca la compartimos con empresas.", label: "Accesibilidad", yes: "Sí, muéstralo en las vacantes", yesMeta: "Una nota en las vacantes que hablan de adaptaciones o inclusión.", no: "No, gracias", noMeta: "Nada cambia en tu lista." },
    result: {
      title: "Tus vacantes",
      countOne: "1 vacante abierta encaja con tu perfil",
      countMany: "{n} vacantes abiertas encajan con tu perfil",
      countNone: "Ninguna vacante abierta encaja con tu perfil ahora mismo",
      noRoles: "Elige al menos un puesto para encontrar vacantes para ti.",
      failed: "No hemos podido contar tus ofertas ahora.",
      retry: "Intentar de nuevo",
      loading: "Buscando vacantes que encajan…",
      bodyPaid: "Contadas ahora en las vacantes abiertas de SOJI. {first}",
      firstOne: "Aquí tienes la primera.",
      firstMany: "Aquí tienes las {n} primeras.",
      bodyFree: "Contadas ahora en las vacantes abiertas de SOJI. Con Pro ves por qué te sirve cada una y si puedes postularte.",
      seeAll: "Ver vacantes",
      pickWork: "Elegir puestos",
      trial: "7 días de Pro, gratis",
      trialMeta: "Mira por qué te sirve cada vacante y prepara CV y mensaje con IA. Sin tarjeta. Termina solo a los 7 días.",
      pro: "Ver SOJI Pro",
      proMeta: "Por qué te sirve cada vacante y CV y mensaje con IA.",
      proCard: { eyebrow: "SOJI Pro", title: "Postúlate mejor con SOJI Pro", titleTrial: "Prueba SOJI Pro 7 días gratis", bodyFound: "Encontramos {n} vacantes para ti. Con Pro ves por qué te sirve cada una y preparas CV y mensaje para ella con IA.", body: "Con Pro ves por qué te sirve cada vacante y preparas CV y mensaje para ella con IA.", cta: "Ver SOJI Pro", ctaTrial: "Empezar 7 días gratis", noteTrial: "Sin tarjeta. Termina solo a los 7 días y tus datos se guardan.", later: "Ver las vacantes primero", badge: "Pro" },
      locked: "Compatibilidad y elegibilidad con Pro",
      kindsTitle: "Por tipo de trabajo",
      kindLine: "{kind}: {n}",
      elsewhere: "+{n} donde necesitarías otro país o visado",
      origins: "Cuenta empleos de IA y Tech & Startups.",
      originsWorld: "Incluye empleos de IA, Tech & Startups y por el mundo (híbridos y presenciales: {n}).",
      alertsLabel: "Alertas por e-mail con vacantes nuevas que te sirven",
      alerts: { DAILY: "Cada día", WEEKLY: "Una vez por semana", OFF: "Desactivadas" },
      alertsSaved: "Alertas guardadas.",
      alertsError: "No se pudieron guardar las alertas.",
    },
    continue: "Continuar",
    skip: "Saltar",
    finish: "Ver mis ofertas",
    error: "No se pudo guardar. Inténtalo de nuevo.",
    summary: { searchGroup: "Objetivos y puestos", seniority: "Nivel", education: "Formación", situation: "Situación", searching: "Buscando desde hace", skills: "Competencias", pay: "Remuneración mínima", undisclosed: "Prefiero no decirlo", notice: "Preaviso", schedules: "Horarios", schedulesNone: "Ninguno de estos", companySizes: "Empresa", inclusive: "Empresas inclusivas", goal: "Objetivo", start: "Empezar", experience: "Experiencia", equipment: "Equipo", none: "Sin respuesta", review: "Revisar respuestas", equipNone: "Ninguno de estos", goals: "Objetivos", main: "principal", workTypes: "Tipos de trabajo", titles: "Puestos", sectorsSeek: "Sectores que me gustan", sectorsAvoid: "Sectores a evitar", workplaces: "Modalidad", remoteScope: "Vacantes remotas abiertas a", tz: "Huso horario", cities: "Ciudades", nationalities: "Nacionalidades", workCountries: "Puedes trabajar en", move: "Te mudarías", visa: "Visado de trabajo", remoteAbroad: "Remoto para empresas de fuera", yes: "Sí", no: "No", profession: "Profesión", areas: "Otras áreas" },
    today: { extra: "Objetivo: ingreso extra. Unas pocas buenas vacantes por semana bastan.", stable: "Objetivo: un empleo estable. Mantén varias candidaturas en marcha.", first: "Objetivo: primer empleo. Busca vacantes que digan que no hace falta experiencia.", grow: "Objetivo: crecer en tu área. Prioriza vacantes un paso por encima de tu puesto.", switch: "Objetivo: área nueva. Busca vacantes que te formen.", return: "Objetivo: volver a trabajar. Empieza por vacantes flexibles y un CV actualizado.", abroad: "Objetivo: trabajar en/para otro país. Mira las notas de visado en cada vacante.", explore: "Explorando: guarda las vacantes que te gusten para compararlas después.", now: "Quieres empezar ya: postúlate esta semana a las vacantes abiertas que te sirven." },
    abroadWhen: { now: "Puedes mudarte ya: las vacantes en otros países que te sirven salen primero.", m3: "Podrías mudarte en 3 meses: mira las notas de visado en cada vacante.", m6: "Podrías mudarte en 6 meses: guarda vacantes en otros países para compararlas.", y1: "Podrías mudarte en un año: sigue las vacantes en otros países." },
    applyTask: "Postúlate a {n} vacantes esta semana",
    applyTaskMeta: "Dijiste que quieres empezar ya · {done} de {n} esta semana",
    applyTaskCta: "Ver vacantes",
    hints: { inclusive: "Esta empresa habla de adaptaciones o inclusión.", pay: "El salario indicado (hasta {asks}) queda por debajo de tu mínimo ({have}).", degree: "Esta vacante exige {asks}; dijiste {have}.", startNow: "Esta vacante pide incorporación inmediata; dijiste que empiezas más tarde.", hours: "Esta vacante pide al menos {asks} horas por semana; dijiste {have}.", levelSenior: "Parece una vacante sénior; dijiste {have}.", levelJunior: "Parece una vacante júnior o de prácticas; dijiste {have}.", weekends: "Esta vacante pide trabajar el fin de semana; no lo marcaste.", nights: "Esta vacante pide turnos de noche; no los marcaste.", laptop: "Esta vacante pide ordenador propio; no lo marcaste en la configuración.", internet: "Esta vacante pide internet estable; no lo marcaste en la configuración.", headset: "Esta vacante pide auriculares o micrófono; no los marcaste en la configuración.", webcam: "Esta vacante pide webcam; no la marcaste en la configuración.", years: "Esta vacante pide {asks}+ años de experiencia; dijiste {have}." },
    tips: { longSearch: "Buscando desde hace más de 6 meses: un CV check y pocas candidaturas bien adaptadas por semana suelen ayudar más que muchas genéricas.", student: "Estudiando: busca prácticas y vacantes que digan que no hace falta experiencia.", returning: "Volviendo a trabajar: vacantes flexibles y un CV actualizado son un buen comienzo.", employed: "Estás trabajando: las alertas te avisan sin buscar cada día.", unemployed: "Sin trabajo ahora mismo: un ritmo constante de candidaturas cada semana ayuda." },
  },
};
