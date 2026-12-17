import { describe, expect, it } from "vitest";
import { parseCvStructure } from "./structure";
import * as P from "./__fixtures__/professions";

/** Pedro 16/12: the CV reader must work for every kind of job, not only design. Rules only (no AI). */
const roles = (t: string) => parseCvStructure(t).experience.map((r) => ({ title: r.title, company: r.company, start: r.start, end: r.end }));

describe("parseCvStructure · many professions and layouts", () => {
  it("nurse (PT): title | company, city over a numeric date line", () => {
    const s = parseCvStructure(P.NURSE_PT);
    expect(s.headline).toBe("Enfermeira de Cuidados Intensivos");
    expect(roles(P.NURSE_PT)).toEqual([
      { title: "Enfermeira Especialista", company: "Hospital de São João", start: "03/2019", end: "Atual" },
      { title: "Enfermeira", company: "Centro Hospitalar do Porto", start: "09/2016", end: "02/2019" },
    ]);
    expect(s.education.map((e) => e.degree)).toEqual(["Licenciatura em Enfermagem", "Pós-Graduação em Enfermagem de Cuidados Intensivos"]);
    expect(s.skills).toEqual(["Suporte Avançado de Vida", "Ventilação mecânica", "Gestão de medicação", "Triagem de Manchester"]);
    expect(s.summary).toMatch(/^Enfermeira com 8 anos.*recém-chegados\.$/);
  });

  it("accountant (ES): 'Title en Company' with the dates on the line, 'Actualidad'", () => {
    expect(roles(P.ACCOUNTANT_ES)).toEqual([
      { title: "Contable Senior", company: "Grupo Ferrovia Ejemplo S.A.", start: "Ene 2018", end: "Actualidad" },
      { title: "Asistente Contable", company: "Auditores Ejemplo", start: "Jun 2014", end: "Dic 2017" },
    ]);
    const s = parseCvStructure(P.ACCOUNTANT_ES);
    expect(s.contact.links).toContain("linkedin.com/in/carlos-ruiz-ejemplo");
    expect(s.education).toHaveLength(2);
  });

  it("truck driver (PT): dates first, 'Company - Title', no bullets, 'Habilitações'", () => {
    expect(roles(P.DRIVER_PT)).toEqual([
      { title: "Motorista de pesados de mercadorias", company: "Transportes Lusitânia Exemplo, Lda.", start: "2015", end: "2023" },
      { title: "Motorista de ligeiros", company: "Distribuidora Norte Exemplo", start: "2010", end: "2015" },
    ]);
    expect(parseCvStructure(P.DRIVER_PT).education[0]?.degree).toMatch(/12\.º ano/);
  });

  it("software engineer (EN): company on the line after the dates, skills with category prefixes", () => {
    expect(roles(P.ENGINEER_EN)).toEqual([
      { title: "Senior Software Engineer", company: "Paymentsco Example", start: "Jan 2020", end: "Present" },
      { title: "Software Engineer", company: "Infosys Example Limited", start: "Jul 2016", end: "Dec 2019" },
    ]);
    const s = parseCvStructure(P.ENGINEER_EN);
    expect(s.skills).toEqual(["Go", "Java", "Python", "Kubernetes", "AWS", "PostgreSQL", "Kafka"]);
    expect(s.experience[0].bullets).toHaveLength(2);
  });

  it("teacher (PT): 'School (setembro de 2015 – presente)' with the title on the next line", () => {
    expect(roles(P.TEACHER_PT)).toEqual([
      { title: "Professora de Matemática", company: "Agrupamento de Escolas de Cascais", start: "setembro de 2015", end: "presente" },
      { title: "Professora Contratada", company: "Colégio Exemplo", start: "2012", end: "2015" },
    ]);
    expect(parseCvStructure(P.TEACHER_PT).skills).toEqual(["Planificação de aulas", "Avaliação", "Google Classroom", "Gestão de sala de aula"]);
  });

  it("annotator (EN): 'Title — Specialty — Company', wrapped headline, clean summary, wrapped skills", () => {
    const s = parseCvStructure(P.ANNOTATOR_EN);
    expect(s.headline).toBe("Data Annotation Specialist · Linguist · Quality Reviewer — Multilingual NLP, Evaluation & Guideline Writing");
    expect(roles(P.ANNOTATOR_EN)).toEqual([
      { title: "Data Annotation Specialist — Linguistics", company: "Scale Example", start: "March 2023", end: "Present" },
      { title: "Quality Reviewer, Team Lead", company: "Lingua Example Ltd", start: "June 2021", end: "February 2023" },
    ]);
    expect(s.summary).toBe("Linguist and annotation specialist with five years labelling and reviewing language data for machine learning teams.");
    expect(s.skills).toContain("Audio Transcription");
    expect(s.skills).toContain("Text Classification");
    expect(s.skills).not.toContain("Audio");
    expect(s.skills.some((x) => x.includes(":"))).toBe(false);
    expect(s.contact.links).toEqual(["sam-okafor.framer.website", "linkedin.com/in/sam-okafor-example"]);
    expect(s.languages).toHaveLength(3);
  });

  it("lawyer (PT): 'Title, Company (year - year)' on one line", () => {
    expect(roles(P.LAWYER_PT)).toEqual([
      { title: "Advogada Associada Sénior", company: "Sociedade de Advogados Exemplo", start: "2018", end: "2024" },
      { title: "Advogada Estagiária", company: "Firma Exemplo & Associados", start: "2015", end: "2018" },
    ]);
    expect(parseCvStructure(P.LAWYER_PT).education).toHaveLength(2);
  });

  it("chef (EN): 'Company | City' over 'Title, dates'", () => {
    expect(roles(P.CHEF_EN)).toEqual([
      { title: "Head Chef", company: "Trattoria Example", start: "2019", end: "present" },
      { title: "Sous Chef", company: "Ristorante Esempio", start: "2013", end: "2019" },
    ]);
  });

  it("warehouse operator (ES): 'Title - Company - dates' and 'Funciones:' lines kept as bullets", () => {
    const s = parseCvStructure(P.WAREHOUSE_ES);
    expect(roles(P.WAREHOUSE_ES)).toEqual([
      { title: "Operario de almacén", company: "Logística Ejemplo S.L.", start: "2019", end: "actualidad" },
      { title: "Mozo de almacén", company: "Supermercados Ejemplo", start: "2016", end: "2019" },
    ]);
    expect(s.experience[0].bullets[0]).toMatch(/preparación de pedidos/);
  });

  it("junior marketer (EN): 'Title at Company' and an internship", () => {
    expect(roles(P.MARKETER_EN)).toEqual([
      { title: "Marketing Coordinator", company: "Brightside Example Inc.", start: "Sep 2023", end: "Present" },
      { title: "Marketing Intern", company: "Northwind Example", start: "Jun 2022", end: "Aug 2022" },
    ]);
  });
});

describe("Europass-style header", () => {
  it("never takes the personal-data block as the summary", () => {
    const cv = [
      "Lia Costa",
      "Nationality: Brazilian, Portuguese Phone number: (+351) 910000000 (Mobile) Email address:",
      "Address: Rua Exemplo, Nº 1, 2º Esq., 1000-000, Lisboa, Portugal (Home)",
      "Date of birth: 01/01/1995 Gender: Female",
      "WORK EXPERIENCE",
      "Front-end developer",
      "Acme Lda [ 01/2022 – Current ]",
      "• Built pages in HTML5 and CSS",
    ].join("\n");
    const s = parseCvStructure(cv);
    expect(s.summary).toBe("");
  });

  it("still reads an unheaded summary paragraph", () => {
    const cv = ["Lia Costa", "Front-end developer", "I build accessible web pages for small teams and care about clean, fast interfaces that people enjoy.", "Phone: +351 910 000 000", "EXPERIENCE", "Developer", "Acme 2022 - 2024", "• Built pages"].join("\n");
    expect(parseCvStructure(cv).summary).toContain("accessible web pages");
  });
});
