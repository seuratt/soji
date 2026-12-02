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

/**
 * Round 3 · a second corpus in the spirit of the QA's own 57 lines (AI training, nursing, driving, hospitality, tech,
 * finance; PT/EN/ES), plus the shapes the general phone rule must leave alone (amounts, measures, versions, IPs, IDs).
 */
export const QA_LINES = [
  "Outlier.ai and DataAnnotation.tech contributor", "Toloka.ai annotator since 2021", "Mercor.com expert reviewer", "Booking.com Customer Service, Amsterdam",
  "Socket.io and ASP.NET Core 8", "Node.js 20 LTS", "15.03.2022 - 30.09.2023", "01/2019 – 12/2021", "Managed €1,250,000.00 in yearly spend",
  "Carteira de R$ 12.500.000,00", "Budget 250 000 000 EUR", "Drove 450 000 km without incidents", "NMC PIN 12A3456E", "Rua Augusta e Avenida da Liberdade",
  "Calle Mayor y Plaza de España", "Paseo de la Castellana", "Worked @Google Cloud partners", "IPv4 10.0.0.0/16", "Subnet 192.168.100.200/24",
  "Enfermeira no serviço de urgência, 2017 - 2023", "Triagem de 120 doentes por turno", "Glicemia alvo 70-180 mg/dL", "Técnica de farmácia, Hospital CUF Descobertas",
  "Motorista de pesados, carta C+E", "Conduzi 1 200 000 km em 10 anos", "Camarero en Hotel NH Collection, 2016-2019", "Atendí a 2 500 000 clientes al año",
  "Receção do Pestana Palace, turnos de 8 h", "Chef de partie, 120 covers", "Release v3.1.4 shipped to 1 200 000 users", "Version 2.10.15 of the SDK",
  "Python 3.11, Django 4.2, PostgreSQL 15", "Kubernetes 1.29 clusters on GKE", "Reduced latency from 1200 ms to 300 ms", "Processed 123 456 789 events per day",
  "Revenue 3 500 000 000 USD", "Invoice #2023000123 reconciled", "ISBN 978-0-306-40615-7 (co-author)", "Order 2023-0001-4567 tracked end to end",
  "Fatura n.º 2023/000456", "Contabilista certificada, 2015–2020", "SAF-T exports for 45 clients", "Gestor de 35 contas, 2 400 000 € de volume",
  "Mobile apps with React Native", "Contact centre team, 2019-2021", "Phone support in PT/EN/ES", "WhatsApp Business catalog setup",
  "Trained 2019 2020 2021 cohorts", "Q1 2023 – Q4 2024", "From 2010 to 2015, then 2016 to 2020", "Coordenadas 38.7223, -9.1393 (projeto GIS)",
  "Precision 0.987, recall 0.945", "Rated 12 345 prompts", "Score 98.5% on QA audits", "Kept a 4.95/5 rating over 3 000 rides", "Delivered 60 000 parcels, 99.2% on time", "Lote 2023-11-04-0007 auditado",
  // Round 4 · the QA's risk lines (false positives in round 3, and the 18 that already passed).
  "2018.09 - 2020.06", "Budget 2 000 000 - 3 500 000", "Portfolio worth 125 500 000.", "SIRET 123 456 789 00012", "EAN 4006381333931",
  "03.2019 - 05.2021", "2019.01 – 2021.12", "Raised 12 500 000 in seed funding", "ISO 9001:2015 and ISO 27001", "1 200 000", "1.234.567.890 events",
  "120 000 000 requests/day", "Batch IDs 2023-0001 to 2023-0450", "Lot 0001234567", "1999 - 2003 - 2007 - 2011", "Tel Aviv office", "Contact centre (EMEA)",
  "Mobile developer (iOS 17, Android 14)", "Cell biology lab", "1 500 orders/day", "from 2 300 to 400", "Orçamento anual de 1 250 000 €", "Valor da carteira: 45 000 000",
];

describe("PII redaction (APP-556 B2, round 2: redact, never reject; conservative)", () => {
  it(`${NORMAL_LINES.length} + ${QA_LINES.length} ordinary CV lines come out byte-identical (mandatory, R3-M3)`, () => {
    expect(NORMAL_LINES.length).toBeGreaterThanOrEqual(80);
    expect(QA_LINES.length).toBeGreaterThanOrEqual(57);
    for (const l of [...NORMAL_LINES, ...QA_LINES]) {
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
    // R3-B1 · phones without "+" or the PT shape (the QA's table), labels included.
    ["(11) 98765-4321", "98765"], ["06 12 34 56 78", "34 56"], ["612 34 56 78", "34 56"], ["(415) 555-0132", "0132"], ["07700 900123", "900123"],
    ["Contact: 0612345678", "0612345678"], ["Cel: (11) 98765-4321", "98765"], ["Mobile: 0612 345 678", "345"], ["tlf. 612 345 678", "345"],
    ["1234 5678 9012", "5678"], ["12345678Z", "12345678"],
    // Round 4 · phones inside sentences, followed by an ordinary word.
    ["Contactar 06 12 34 56 78 depois das 18h", "34 56"], ["Ring me on 07700 900123 anytime", "900123"], ["Call me at 612 34 56 78 tomorrow", "34 56"],
    ["WhatsApp (21) 99876-5432", "99876"], ["tel. 21 123 4567", "4567"], ["Fixo: 213 456 789", "456"], ["(+55) 11 98765 4321", "98765"], ["+1 (415) 555 0132", "0132"],
    ["Maria Silva\n(11) 98765-4321 | Rio de Janeiro", "98765"], ["Liga para 912 345 678 a qualquer hora", "345"],
    // R3-I3 · handles written in a sentence.
    ["my handle is joaosilva on linkedin", "joaosilva"], ["find me on LinkedIn as joao-silva-123", "joao-silva-123"], ["LinkedIn /in/joaosilva", "joaosilva"],
    ["my insta is joao.silva", "joao.silva"], ["o meu insta é joao.silva", "joao.silva"], ["mi instagram es joao_silva", "joao_silva"], ["on LinkedIn joao.silva", "joao.silva"],
    // R3-M1 / M2 · wrapped e-mail, WhatsApp group link, ID labels in any case.
    ["joao.silva@gm\nail.com", "joao.silva"], ["chat.whatsapp.com/AbCdEf12345", "AbCdEf"], ["Passport: P1234567", "P1234567"], ["nif 123456789", "123456789"],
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

  it("R3-B1: the CV Review path (redactForAgent) is at least as safe as a0da58d on the QA's phone table", () => {
    for (const p of ["(11) 98765-4321", "06 12 34 56 78", "612 34 56 78", "(415) 555-0132", "07700 900123", "Contact: 0612345678", "+44 7700 900123", "+33 6 12 34 56 78"]) {
      expect(redactForAgent(`Ana Lopes\n${p}\nMarketing`), p).toContain("[PHONE]");
    }
  });

  it("R3-M4: counts what it removed", async () => {
    const { redactPIIWithKinds } = await import("./pii");
    expect(redactPIIWithKinds("ana@x.pt, 612 34 56 78, Booking.com").kinds).toEqual(["email", "phone"]);
  });
});
