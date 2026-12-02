import { describe, expect, it } from "vitest";
import { findPII, findPIIIn, redactPII, redactPIIIn } from "./pii";
import { redact, redactForAgent } from "./redact";
import { FIXTURES } from "../../../scripts/ai-eval/fixtures";

/**
 * APP-556 round 2 (R2-B1) · ordinary CV text must come out BYTE-IDENTICAL: QA's false positives, AI-training employers,
 * tool names with dots, dates, numbers and amounts, place names that contain street words.
 */
export const NORMAL_LINES = [
  // QA round 2 false positives
  "Customer support at Booking.com", "Amazon.com seller support", "Monday.com boards for the team", "Contractor at Mercor.com",
  "Freelancer on Upwork.com", "Gigs on Fiverr.com", "AI trainer at Outlier.ai", "Data rater at Scale.ai", "Character.ai content reviewer",
  "Remote.co listing", "Shopify.dev apps", "Real-time chat with Socket.io", "ASP.NET Core APIs", "Node.js, Vue.js and Next.js",
  "01.2019 - 03.2021", "2019 2020 2021", "Budget of 120.000.000 MZN", "Worked @Google on Search", "Plaza Hotel 2018",
  "Calle 13 Productions", "Abbey Road Studios 2019", "Rua do Ouro branch, 2019",
  // AI training and remote employers
  "Mercor · AI tutor (2024-01 – Present)", "Outlier, Remotasks, DataAnnotation.tech", "Appen and TELUS International rater",
  "Alignerr, Toloka, Clickworker", "Turing.com developer", "Invisible Technologies operator",
  // Tools and tech
  "Python, SQL, Power BI, Excel", "Google Sheets, Slack, Zoom, Notion, Jira", "C++, C#, .NET 8, F#", "React.js / TypeScript",
  "Microsoft PL-300 certified", "ISO 9001-2015 audits", "AWS S3, EC2 and Lambda", "Label Studio and CVAT", "GitHub: version control and CI",
  "Instagram-based campaigns for 3 brands", "X-ray technician", "Mobile developer 2019 - 2022",
  // Dates
  "2019 - 2024", "2016-2018", "from 2024-01 until now", "12.03.2021 to 30.06.2023", "Jan 2020 – Dec 2022", "03/2018 - 07/2019",
  "2018, 2019, 2021", "Desde 2015", "Actualidad", "Atual",
  // Numbers and amounts
  "Rated 3,000 model answers", "Served 150 covers a night", "Drove 20% more sign-ups", "Managed a 250 000 000 EUR portfolio",
  "Raised 1.200.000 € in funding", "+30% retention", "Top 5% of raters", "Handled 60 contacts per day", "Score 4.8/5",
  "Revenue up 12.5% YoY", "Team of 12", "2,500 tickets a month", "Processou 900 000 pedidos",
  // Places and street words in names
  "St. James Hospital, 3 years", "Hospital de Santa Maria, Lisboa", "Avenida Hotel Group 2017", "Street food stall 2019, 20000 meals",
  "Universidad de Salamanca, 2017", "Escola Superior de Enfermagem de Coimbra", "Hotel Praça do Comércio",
  "Road safety campaign 2020", "Universidade do Porto (2014-2018)", "Calle Mayor Café, Madrid",
  // Spanish / Portuguese ordinary sentences
  "Atendimento a clientes por telefone e email", "Responsável pelo apoio por telefone", "Atención telefónica a 80 clientes al día",
  "Phone support for 40 customers a day", "WhatsApp Business for orders", "Contact centre agent 2019-2021",
  "Look at data point of view", "Worked at Outlook team", "e.g. Python", "English C1, Español nativo",
];

describe("PII redaction (APP-556 B2, round 2: redact, never reject; conservative)", () => {
  it(`${NORMAL_LINES.length} ordinary CV lines come out byte-identical`, () => {
    expect(NORMAL_LINES.length).toBeGreaterThanOrEqual(60);
    for (const l of NORMAL_LINES) {
      expect(redactPII(l), l).toBe(l);
      expect(redact(l), `redact: ${l}`).toBe(l);
      expect(redactForAgent(l), `redactForAgent: ${l}`).toBe(l);
      expect(findPII(l), l).toBeNull();
    }
    for (const f of FIXTURES) expect(findPIIIn(f.cv), f.id).toBeNull();
  });

  const LEAKS: [string, string][] = [
    ["Liga-me 912345678", "912345678"], ["912 345 678", "912"], ["912.345.678", "912"], ["+351 912 345 678", "912"], ["(+351) 912-345-678", "912"],
    ["00351912345678", "912345678"], ["+44 20 7946 0958", "7946"], ["tel 21-123-4567", "123"], ["Telemóvel: 213 456 789", "456"], ["whatsapp 966 111 222", "111"],
    ["ana@example.com", "@"], ["joao at gmail dot com", "gmail"], ["joao (at) gmail (dot) com", "gmail"], ["maria arroba sapo ponto pt", "sapo"],
    ["j.silva [at] mail [dot] es", "mail"], ["joao @ gmail . com", "gmail"], ["joao@gmail", "joao"], ["joao.silva at outlook", "outlook"], ["joao＠gmail．com", "joao"],
    ["linkedin.com/in/joao-silva", "joao"], ["github.com/joaosilva", "joaosilva"], ["https://x.y/z", "x.y"], ["www.ana.pt", "ana"], ["joaosilva.dev/portfolio", "joaosilva"],
    ["wa.me/351912345678", "wa.me"], ["t.me/joaosilva", "joaosilva"], ["linkedin: joao-silva", "joao-silva"], ["linkedin: joao-silva-123", "joao"],
    ["in/joao-silva", "joao"], ["github: joaosilva", "joaosilva"], ["Skype: joao.silva", "joao.silva"], ["instagram @ana_costa", "ana_costa"],
    ["Rua das Flores 12, 1000-123 Lisboa", "Flores"], ["4000-123 Porto", "4000"], ["Calle Mayor 5, 28013 Madrid", "28013"], ["NIF: 123 456 789", "456"], ["CPF 123.456.789-09", "456"],
  ];
  it("leaks: the QA's samples are removed (and tagged in redact/redactForAgent)", () => {
    for (const [s, secret] of LEAKS) {
      expect(findPII(s), s).not.toBeNull();
      expect(redactPII(s), s).not.toContain(secret);
      expect(redactForAgent(s), s).not.toContain(secret);
    }
  });

  it("removes quietly inside a sentence and keeps the rest", () => {
    expect(redactPII("Contact: ana@example.com or +351 912 345 678.")).toBe("Contact: or.");
    expect(redactPII("Support at Booking.com, linkedin: joao-silva")).toBe("Support at Booking.com, linkedin:".replace(", linkedin:", ","));
    expect(redact("Mail ana@example.com, see https://x.pt")).toBe("Mail [EMAIL], see [URL]");
  });

  it("the account's name (full, or first + last; accents ignored) is removed only when given", () => {
    expect(findPII("Sou a Ana Maria Costa, enfermeira.", { names: ["Ana Maria Costa"] })).toBe("name");
    expect(redactPII("Ana Costa here", { names: ["Ana Maria Costa"] })).toBe("here");
    expect(redactPII("Sou a Ana María Costa", { names: ["Ana Maria Costa"] })).toBe("Sou a");
    expect(findPII("Worked with Ana on reports", { names: ["Ana Maria Costa"] })).toBeNull();
    expect(findPII("Ana Costa here")).toBeNull();
  });

  it("works on whole payloads, shape kept", () => {
    expect(redactPIIIn({ a: "2019", b: ["x", { c: "call 912345678" }] })).toEqual({ a: "2019", b: ["x", { c: "call" }] });
    expect(findPIIIn({ a: "Booking.com", b: ["Scale.ai"] })).toBeNull();
  });
});
