/**
 * CVs of many professions, languages and layouts, written the way PDF text extraction returns them (wrapped lines,
 * dates on the role line, on their own line or first, company before or after the title, no bullets, category prefixes
 * in skills). All people, companies and contacts are invented. Used by structure-generic.test.ts and cv-deduce.test.ts.
 */

/** PT · nurse · "Title | Company, City" over a date line, numeric dates, "Atual". */
export const NURSE_PT = `Ana Martins
Enfermeira de Cuidados Intensivos
ana.martins@exemplo.pt | +351 912 345 678 | Porto
PERFIL
Enfermeira com 8 anos de experiência em cuidados intensivos e urgência, habituada a coordenar
turnos e a formar colegas recém-chegados.
EXPERIÊNCIA PROFISSIONAL
Enfermeira Especialista | Hospital de São João, Porto
03/2019 – Atual
• Prestação de cuidados a doentes críticos numa unidade de cuidados intensivos de 20 camas.
• Coordenação de turnos com equipas de 12 enfermeiros e formação de novos colegas.
Enfermeira
Centro Hospitalar do Porto
09/2016 – 02/2019
• Cuidados de enfermagem em serviço de urgência geral com cerca de 300 admissões por dia.
FORMAÇÃO ACADÉMICA
Licenciatura em Enfermagem – Escola Superior de Enfermagem do Porto, 2016
Pós-Graduação em Enfermagem de Cuidados Intensivos, 2020
COMPETÊNCIAS
Suporte Avançado de Vida, Ventilação mecânica, Gestão de medicação, Triagem de Manchester
LÍNGUAS
Português: Nativo
Inglês: B2
`;

/** ES · accountant · "Title en Company" with the dates on the same line, "Actualidad". */
export const ACCOUNTANT_ES = `Carlos Ruiz Gómez
Contable Senior
Madrid, España · carlos.ruiz@correo.es · linkedin.com/in/carlos-ruiz-ejemplo
RESUMEN PROFESIONAL
Contable con más de diez años en cierres contables, impuestos y auditoría para grupos empresariales
y despachos de consultoría.
EXPERIENCIA LABORAL
Contable Senior en Grupo Ferrovia Ejemplo S.A.          Ene 2018 – Actualidad
- Cierre contable mensual y anual de cuatro sociedades del grupo con informes para dirección.
- Preparación de impuestos (IVA, Sociedades) y coordinación con los auditores externos.
Asistente Contable en Auditores Ejemplo                  Jun 2014 – Dic 2017
- Conciliaciones bancarias y gestión de proveedores para treinta clientes de la cartera.
FORMACIÓN
Grado en Administración y Dirección de Empresas, Universidad Complutense de Madrid (2010 – 2014)
Máster en Contabilidad y Auditoría, Universidad de Ejemplo, 2015
HABILIDADES
SAP FI, Excel avanzado, NIIF, Contabilidad de costes
IDIOMAS
Español (nativo), Inglés (C1)
`;

/** PT · truck driver · dates first, "Company - Title", no bullets, "Habilitações", 12.º ano. */
export const DRIVER_PT = `João Silva
Motorista de Pesados
Telefone: 913 222 111
Experiência
2015 - 2023  Transportes Lusitânia Exemplo, Lda. - Motorista de pesados de mercadorias
2010 - 2015  Distribuidora Norte Exemplo - Motorista de ligeiros
Habilitações
12.º ano - Escola Secundária de Braga
Carta de condução C+E, CAM, ADR
`;

/** EN · software engineer · date on the title line, company on the next line, skills with category prefixes. */
export const ENGINEER_EN = `Priya Sharma
Senior Software Engineer
priya@example.com | github.com/priya-example | Bangalore, India
SUMMARY
Backend engineer with 9 years building payments infrastructure and the teams that run it.
EXPERIENCE
Senior Software Engineer                                   Jan 2020 – Present
Paymentsco Example, Bangalore
• Led the migration of the settlement service to Go, cutting latency by 40% for 2 million merchants.
• Mentored four engineers and ran the on-call rotation for the payouts team.
Software Engineer                                          Jul 2016 – Dec 2019
Infosys Example Limited, Pune
• Built REST APIs in Java and Spring Boot for a retail banking client.
PROJECTS
Open-source rate limiter — github.com/priya-example/limiter
EDUCATION
B.Tech in Computer Science, Example Institute of Technology, 2016
SKILLS
Languages: Go, Java, Python
Infrastructure: Kubernetes, AWS, PostgreSQL, Kafka
`;

/** PT · teacher · "School (month de year – presente)" then the title on the next line. */
export const TEACHER_PT = `Marta Costa
Professora de Matemática do 3.º ciclo e secundário
EXPERIÊNCIA
Agrupamento de Escolas de Cascais (setembro de 2015 – presente)
Professora de Matemática
- Lecionação a turmas do 7.º ao 12.º ano, com resultados de exame acima da média nacional.
Colégio Exemplo (2012 – 2015)
Professora Contratada
- Preparação de alunos para os exames nacionais de Matemática A.
FORMAÇÃO
Mestrado em Ensino da Matemática – Universidade de Lisboa (2012)
COMPETÊNCIAS
Planificação de aulas; Avaliação; Google Classroom; Gestão de sala de aula
`;

/** EN · "Title — Specialty — Company Month Year – Present", a wrapped headline, links without https. */
export const ANNOTATOR_EN = `Sam Okafor
Data Annotation Specialist · Linguist · Quality Reviewer — Multilingual NLP, Evaluation & Guideline
Writing
sam.okafor@example.com | Portfolio: sam-okafor.framer.website | LinkedIn: linkedin.com/in/sam-okafor-example
Linguist and annotation specialist with five years labelling and reviewing language data for machine learning teams.
CORE STRENGTHS
• Guideline Writing — drafts and maintains annotation guidelines for multilingual projects
used by teams of 40 annotators.
• Quality Review — audits batches and gives structured feedback to lift agreement scores.
PROFESSIONAL EXPERIENCE
Data Annotation Specialist — Linguistics — Scale Example March 2023 – Present
• Labelled and reviewed text and audio data in English and Yoruba for model training projects.
• Wrote edge-case guidance that reduced reviewer disagreement by 25% on a 3-month project.
Quality Reviewer, Team Lead — Lingua Example Ltd June 2021 – February 2023
• Led a team of 8 reviewers checking translation quality for e-commerce listings.
EDUCATION
BA in Linguistics — University of Lagos Example 2017 – 2021
SKILLS
Annotation: Text Classification, Named Entity Recognition, Sentiment Labelling, Audio
Transcription, Guideline Writing
Tools: Label Studio, Prodigy, Google Sheets
LANGUAGES
English: Native
Yoruba: Native
French: B1
`;

/** PT · lawyer · "Title, Company (year-year)" on one line, "Habilitações Académicas", Mestrado. */
export const LAWYER_PT = `Inês Ferreira
Advogada
inesferreira@exemplo.pt
Experiência Profissional
Advogada Associada Sénior, Sociedade de Advogados Exemplo (2018 - 2024)
• Assessoria em fusões e aquisições e contratos comerciais para clientes do setor energético.
Advogada Estagiária, Firma Exemplo & Associados (2015 - 2018)
• Redação de peças processuais e acompanhamento de diligências em tribunal.
Habilitações Académicas
Mestrado em Direito Empresarial, Universidade Católica Portuguesa, 2015
Licenciatura em Direito, Universidade de Coimbra, 2013
Competências
Direito societário; Contratos; Contencioso; Negociação
Línguas
Português (nativo); Inglês (C1); Francês (B2)
`;

/** EN · chef · "Company | City" over "Title, dates" and an "Employment History" header. */
export const CHEF_EN = `Luca Bianchi
Head Chef
luca.bianchi@example.com · +44 7700 900123 · London
PROFILE
Head chef with twelve years in Italian and modern European kitchens, from trattorias to a Michelin-listed restaurant.
EMPLOYMENT HISTORY
Trattoria Example | London
Head Chef, 2019 – present
• Run a brigade of 14 and a seasonal menu for 180 covers a night.
• Cut food waste by 30% with a new ordering and prep system.
Ristorante Esempio | Milan
Sous Chef, 2013 – 2019
• Managed the pastry and pasta sections and trained new commis chefs.
EDUCATION
Diploma in Culinary Arts, Istituto Alberghiero Esempio, 2012
SKILLS
Menu development, Food cost control, HACCP, Team leadership, Pasta making
`;

/** ES · warehouse operator · plain lines, "Operario de almacén" with "Funciones:", no bullets, ESO. */
export const WAREHOUSE_ES = `Miguel Ángel Torres
Operario de Almacén
Valencia · 600 123 456
EXPERIENCIA
Operario de almacén - Logística Ejemplo S.L. - 2019 - actualidad
Funciones: preparación de pedidos con radiofrecuencia, carga y descarga de camiones y control de stock.
Mozo de almacén - Supermercados Ejemplo - 2016 - 2019
Funciones: reposición de producto y recepción de mercancía en el turno de noche.
FORMACIÓN
Graduado en ESO - IES Ejemplo, 2015
Carné de carretillero
`;

/** EN · junior marketing, one role plus an internship, "Work Experience" header. */
export const MARKETER_EN = `Emily Chen
Marketing Coordinator
emily.chen@example.com
WORK EXPERIENCE
Marketing Coordinator at Brightside Example Inc.        Sep 2023 - Present
- Plan and publish the weekly newsletter for 25,000 subscribers and report on open rates.
Marketing Intern at Northwind Example                    Jun 2022 - Aug 2022
- Supported two product launches with social media content and competitor research.
EDUCATION
Bachelor of Arts in Communication, State University Example, 2023
SKILLS
Social media, Email marketing, Canva, Google Analytics, Copywriting
`;
