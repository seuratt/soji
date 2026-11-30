import { TECH_WAVE2, TECH_WAVE2_NAMES } from "./tech-wave2";
/**
 * Public job boards of remote-friendly companies. Every slug answered HTTP 200 with at least one open role when probed on
 * 2026-10-30 (slugs are the ones in the board URL: boards.greenhouse.io/<slug>, jobs.lever.co/<slug>, jobs.ashbyhq.com/<slug>,
 * apply.workable.com/<slug>). Add a company only after checking its board API answers 200 with roles.
 * One request per second per host means a Greenhouse pass takes about as many seconds as there are Greenhouse boards.
 */
export const GREENHOUSE_BOARDS = [
  "gitlab", "mozilla", "wikimedia", "dropbox", "coinbase", "twilio", "instacart", "reddit", "samsara", "customerio",
  "storyblok", "launchdarkly", "netlify", "circleci", "planetscale", "calendly", "lattice", "stripe", "datadog", "anthropic",
  "fivetran", "mixpanel", "pagerduty", "discord", "airtable", "databricks", "figma", "airbnb", "pinterest", "lyft", "robinhood",
  "brex", "okta", "elastic", "mongodb", "duolingo", "toast", "carta", "affirm", "chime", "flexport", "faire", "typeform",
  "contentful", "remote", "upwork", "wrike", "ghost", "bitwarden", "proton", "canonical", "grafanalabs", "yugabyte", "neo4j",
  "sigmacomputing", "labelbox", "snorkelai", "stabilityai", "descript", "wise", "monzo", "n26", "bitpanda", "getyourguide",
  "trivago", "hellofresh", "adyen", "wolt", "feedzai", "swordhealth", "jumia", "gocardless", "truelayer", "cleo", "deliveroo",
  "block", "twitch", "roblox", "epicgames", "riotgames", "scopely", "glossier", "peloton", "calm", "oscar", "ginkgobioworks",
  "nextdoor", "tripadvisor", "salesloft", "zoominfo", "klaviyo", "braze", "attentive", "postscript", "yotpo", "taboola",
  "fastly", "newrelic", "honeycomb", "sumologic", "tailscale", "cloudflare", "vercel", "mattermost", "rocketchat", "jetbrains",
  "eclipse", "mozillafoundation", "nuro", "waymo",
] as const;

export const LEVER_BOARDS = [
  "spotify", "aircall", "neon", "palantir", "rover", "lucidworks", "gopuff", "jumpcloud", "tala", "zeta", "zoox", "matchgroup",
  "binance", "bounteous", "anchorage", "jobandtalent",
] as const;

export const ASHBY_BOARDS = [
  "ashby", "notion", "linear", "ramp", "openai", "zapier", "supabase", "posthog", "replit", "cohere", "perplexity",
  "elevenlabs", "hex", "watershed", "1password", "resend", "cursor", "sanity", "synthesia", "oyster", "runway", "clerk",
  "vanta", "plaid", "harvey", "decagon", "sierra", "abridge", "character", "ideogram", "pika", "suno", "lovable", "railway",
  "render", "baseten", "fireworks", "anyscale", "langchain", "llamaindex", "pinecone", "weaviate", "mintlify", "speakeasy",
  "readme", "gitbook", "infisical", "temporal", "inngest", "doppler", "zed", "warp", "attio", "lemlist", "tldraw", "webflow",
  "hackerone", "snyk", "phrase", "deepl", "ledger", "pleo", "lunar", "qonto", "alan", "doctolib", "backmarket", "nubank",
  "thinkific", "paddle", "ghost", "substack", "shield", "fullstory", "amplitude", "unify", "orbit", "crisp",
] as const;

export const WORKABLE_BOARDS = [
  "1komma5",
] as const;

/** Display names for boards whose slug is not a good name. Others fall back to the slug. */
const NAMES: Record<string, string> = {
  openai: "OpenAI", posthog: "PostHog", elevenlabs: "ElevenLabs", "1password": "1Password", ashby: "Ashby", notion: "Notion",
  linear: "Linear", ramp: "Ramp", zapier: "Zapier", supabase: "Supabase", replit: "Replit", cohere: "Cohere", perplexity: "Perplexity",
  hex: "Hex", watershed: "Watershed", resend: "Resend", cursor: "Cursor", sanity: "Sanity", synthesia: "Synthesia", oyster: "Oyster",
  runway: "Runway", clerk: "Clerk", spotify: "Spotify", aircall: "Aircall", neon: "Neon",
};
const WAVE2 = new Set([...TECH_WAVE2.lever, ...TECH_WAVE2.ashby]);
/** "hire-hangar" → "Hire Hangar", only for wave-2 boards without a known name (older boards keep their slug as before). */
const pretty = (slug: string) => slug.replace(/[-_.]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()).trim();
export const companyName = (board: string) => NAMES[board] ?? TECH_WAVE2_NAMES[board] ?? (WAVE2.has(board) ? pretty(board) : board);
