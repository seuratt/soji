import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

type Translation = { title: string; summary: string; description: string };

// ---------------------------------------------------------------------------
// Bucket B: generic "Evaluator" roles — same template, domain phrase swapped.
// ---------------------------------------------------------------------------

const evaluatorRoles: { slug: string; titleEs: string; domainEs: string }[] = [
  {
    slug: "mercor-bi-dashboards-performance-reporting-evaluator",
    titleEs: "Evaluador de Paneles de BI y Reportes de Rendimiento",
    domainEs: "paneles de BI / reportes de rendimiento",
  },
  {
    slug: "mercor-cybersecurity-it-grc-evaluator",
    titleEs: "Evaluador de Ciberseguridad e IT GRC",
    domainEs: "ciberseguridad / IT GRC",
  },
  {
    slug: "mercor-data-analysis-quantitative-readouts-evaluator",
    titleEs: "Evaluador de Análisis de Datos y Reportes Cuantitativos",
    domainEs: "análisis de datos / reportes cuantitativos",
  },
  {
    slug: "mercor-data-quality-crm-operations-evaluator",
    titleEs: "Evaluador de Calidad de Datos y Operaciones de CRM",
    domainEs: "calidad de datos / operaciones de CRM",
  },
  {
    slug: "mercor-document-deck-production-qa-evaluator",
    titleEs: "Evaluador de QA de Documentos y Presentaciones",
    domainEs: "control de calidad de documentos y presentaciones",
  },
  {
    slug: "mercor-education-school-evaluator",
    titleEs: "Evaluador de Educación y Gestión Escolar",
    domainEs: "educación / gestión escolar",
  },
  {
    slug: "mercor-fp-and-a-corporate-finance-evaluator",
    titleEs: "Evaluador de FP&A y Finanzas Corporativas",
    domainEs: "FP&A / finanzas corporativas",
  },
  {
    slug: "mercor-finance-operations-audit-support-evaluator",
    titleEs: "Evaluador de Operaciones Financieras y Apoyo a Auditoría",
    domainEs: "operaciones financieras / apoyo a auditoría",
  },
  {
    slug: "mercor-general-business-strategy-management-evaluator",
    titleEs: "Evaluador de Estrategia Empresarial y Gestión",
    domainEs: "estrategia empresarial / gestión",
  },
  {
    slug: "mercor-general-finance-accounting-evaluator",
    titleEs: "Evaluador de Finanzas y Contabilidad",
    domainEs: "finanzas / contabilidad",
  },
  {
    slug: "mercor-healthcare-operations-evaluator",
    titleEs: "Evaluador de Operaciones de Salud",
    domainEs: "operaciones de salud",
  },
  {
    slug: "mercor-investment-analysis-valuation-credit-evaluator",
    titleEs: "Evaluador de Análisis de Inversión, Valoración y Crédito",
    domainEs: "análisis de inversión / valoración / crédito",
  },
  {
    slug: "mercor-market-research-competitive-intelligence-evaluator",
    titleEs: "Evaluador de Investigación de Mercado e Inteligencia Competitiva",
    domainEs: "investigación de mercado / inteligencia competitiva",
  },
  {
    slug: "mercor-operations-inventory-capacity-planning-evaluator",
    titleEs: "Evaluador de Operaciones, Inventario y Planificación de Capacidad",
    domainEs: "operaciones / inventario / planificación de capacidad",
  },
  {
    slug: "mercor-people-ops-recruiting-evaluator",
    titleEs: "Evaluador de People Ops y Reclutamiento",
    domainEs: "people ops / reclutamiento",
  },
  {
    slug: "mercor-personal-finance-consumer-planning-evaluator",
    titleEs: "Evaluador de Finanzas Personales y Planificación del Consumidor",
    domainEs: "finanzas personales / planificación del consumidor",
  },
  {
    slug: "mercor-process-improvement-sops-evaluator",
    titleEs: "Evaluador de Mejora de Procesos y SOPs",
    domainEs: "mejora de procesos / SOPs",
  },
  {
    slug: "mercor-product-launch-experiment-readiness-evaluator",
    titleEs: "Evaluador de Lanzamiento de Producto y Preparación de Experimentos",
    domainEs: "lanzamiento de producto / preparación de experimentos",
  },
  {
    slug: "mercor-product-management-roadmap-prd-evaluator",
    titleEs: "Evaluador de Gestión de Producto, Roadmap y PRDs",
    domainEs: "gestión de producto / roadmap / PRDs",
  },
  {
    slug: "mercor-program-management-implementation-planning-evaluator",
    titleEs: "Evaluador de Gestión de Programas y Planificación de Implementación",
    domainEs: "gestión de programas / planificación de implementación",
  },
  {
    slug: "mercor-public-health-communications-evaluator",
    titleEs: "Evaluador de Comunicación en Salud Pública",
    domainEs: "comunicación en salud pública",
  },
  {
    slug: "mercor-spreadsheet-qa-workbook-maintenance-evaluator",
    titleEs: "Evaluador de QA de Hojas de Cálculo y Mantenimiento de Libros",
    domainEs: "QA de hojas de cálculo / mantenimiento de libros",
  },
  {
    slug: "mercor-user-customer-research-feedback-synthesis-evaluator",
    titleEs: "Evaluador de Investigación de Usuarios/Clientes y Síntesis de Feedback",
    domainEs: "investigación de usuarios/clientes y síntesis de feedback",
  },
];

function evaluatorEs({ domainEs }: { domainEs: string }): Omit<Translation, "title"> {
  return {
    summary: `Evalúa productos de trabajo generados por IA en ${domainEs} en cuanto a precisión, rigor y calidad — 100% remoto, horario flexible.`,
    description: `Mercor está contratando Evaluadores expertos en ${domainEs} para revisar y evaluar productos de trabajo generados por IA (documentos, hojas de cálculo y presentaciones) en cuanto a precisión, rigor y calidad técnica. Aplicarás tu experiencia especializada para calificar resultados, en un régimen remoto y por horas.

## Qué harás

- Evaluar artefactos generados por IA frente a rúbricas de calidad específicas del dominio
- Identificar errores factuales, estéticos y de presentación
- Dar feedback escrito claro y estructurado

## Qué buscamos

- 5+ años de experiencia profesional relevante en ${domainEs}
- Inglés fluido (nativo o profesional)
- Alta competencia en Microsoft Office y Google Workspace, especialmente Slides
- Título avanzado (Maestría o superior) es un plus

## Pago y logística

Rol como contratista independiente, pagado por hora, con pagos semanales vía Stripe o Wise. 100% remoto, horario propio. No disponible para candidatos H1-B o STEM OPT.`,
  };
}

const evaluatorTranslations = evaluatorRoles.map((r) => ({
  slug: r.slug,
  es: { title: r.titleEs, ...evaluatorEs(r) },
}));

// ---------------------------------------------------------------------------
// Bucket A + C: unique roles.
// ---------------------------------------------------------------------------

const uniqueTranslations: { slug: string; es: Translation }[] = [
  {
    slug: "mercor-accounting-expert",
    es: {
      title: "Especialista en Contabilidad",
      summary:
        "Diseña criterios de evaluación y califica trabajo contable generado por IA — conciliaciones, cierre de cuentas, memos técnicos — 100% remoto.",
      description: `Mercor colabora con una organización de investigación en IA líder para incorporar contadores experimentados a un proyecto que evalúa el desempeño de sistemas de IA en trabajo contable real. En lugar de producir entregables, definirás qué es un trabajo de excelencia.

## Qué harás

- Diseñar criterios de evaluación precisos para entregables contables reales (conciliaciones, cierre de cuentas, estados financieros y notas, papeles de trabajo, memos técnicos)
- Calificar muestras de trabajo generadas por IA y por humanos frente a esos criterios, con justificaciones escritas detalladas
- Aplicar juicio consistente y basado en evidencia para que las calificaciones sean reproducibles y defendibles
- Incorporar feedback estructurado de revisores senior e iterar rápidamente

## Qué buscamos

- 5+ años de experiencia profesional en contabilidad, idealmente en auditoría, assurance o advisory en una firma líder, o en un puesto contable senior en una empresa cotizada
- Certificación CPA o equivalente fuertemente preferida
- Dominio profundo de US GAAP, cierre mensual, conciliaciones, preparación de estados financieros y papeles de trabajo de auditoría
- Comunicación escrita excepcional
- Experiencia previa con entrenamiento o evaluación de IA es un plus

## Pago y logística

Rol como contratista independiente, pagado semanalmente vía Stripe o Wise. 100% remoto, horario propio. No disponible para candidatos H1-B o STEM OPT.`,
    },
  },
  {
    slug: "mercor-accounting-specialist-uk",
    es: {
      title: "Especialista en Contabilidad (Reino Unido)",
      summary:
        "Especialistas en reconocimiento de ingresos (ASC 606) con sede en Reino Unido, para construir y evaluar escenarios contables para un laboratorio de IA líder — hasta 40h/semana.",
      description: `Mercor está reclutando Especialistas en Contabilidad con sede en Reino Unido, con experiencia en reconocimiento de ingresos (ASC 606), para un proyecto de investigación con un laboratorio de IA líder.

## Qué harás

- Crear, revisar y evaluar escenarios contables de alta calidad relacionados con reconocimiento de ingresos, contabilidad técnica, auditoría y reportes financieros
- Analizar contratos con clientes, obligaciones de desempeño, asignación del precio de la transacción y momento del reconocimiento de ingresos
- Aplicar juicio contable técnico y explicar claramente las conclusiones
- Contribuir con datos de entrenamiento de alta calidad para sistemas de IA, hasta 40 horas por semana

## Qué buscamos

- Experiencia en una firma de contabilidad, auditoría o advisory líder (Big Four, mid-tier o equivalente)
- Experiencia práctica con ASC 606, revisión de contratos y evaluación de políticas de ingresos
- Con sede en el Reino Unido, con derecho a trabajar en el país

## Pago y logística

Rol como contratista independiente, pagado semanalmente vía Stripe o Wise. 100% remoto, horario propio. No disponible para candidatos H1-B o STEM OPT.`,
    },
  },
  {
    slug: "mercor-credit-expert",
    es: {
      title: "Especialista en Crédito",
      summary:
        "Aplica tu experiencia en crédito y modelado financiero en un proyecto de investigación de IA líder — mínimo 10h/semana, 100% remoto.",
      description: `Mercor está reclutando Especialistas en Crédito con sede en EE. UU./Reino Unido/Canadá/Europa/Australia para un proyecto de investigación con un laboratorio de IA líder.

## Qué harás

Aplicar tu experiencia en crédito en una o más de estas áreas: modelado de crédito y financiero, análisis de calificación crediticia, análisis de flujo de caja y liquidez, análisis de covenants, análisis de liquidación y recuperación, o crédito estructurado y titulización. Las contribuciones exitosas aumentan la probabilidad de ser seleccionado para proyectos futuros.

## Qué buscamos

- Al menos 2 años de experiencia en una firma líder (hedge fund de crédito, crédito privado, leveraged finance, restructuring advisory, o fondo de deuda distressed)
- Disponibilidad de al menos 10 horas por semana
- Con sede en EE. UU., Reino Unido, Canadá, Europa o Australia

## Pago y logística

Rol como contratista independiente, pagado semanalmente vía Stripe o Wise. 100% remoto, horario propio. No disponible para candidatos H1-B o STEM OPT.`,
    },
  },
  {
    slug: "mercor-design-expert",
    es: {
      title: "Especialista en Diseño",
      summary:
        "Diseña criterios de evaluación y califica trabajo de diseño generado por IA — sistemas de marca, campañas, layouts — $80–$150/h, 100% remoto.",
      description: `Mercor colabora con una organización de investigación en IA líder para incorporar diseñadores experimentados a un proyecto que evalúa el desempeño de sistemas de IA en trabajo de diseño real. En lugar de producir entregables, definirás qué es un trabajo de excelencia.

## Qué harás

- Diseñar criterios de evaluación precisos para entregables de diseño reales (sistemas de identidad de marca, visuales de campaña, presentaciones y layouts, conceptos de packaging, activos digitales y sociales)
- Calificar muestras de trabajo generadas por IA y por humanos frente a esos criterios, con justificaciones escritas detalladas
- Aplicar juicio consistente y basado en evidencia
- Incorporar feedback estructurado de revisores senior e iterar rápidamente

## Qué buscamos

- 5+ años de experiencia profesional en diseño gráfico, de marca o visual
- Experiencia en un estudio de diseño o agencia creativa de primer nivel, o rol de diseño senior en una marca de consumo o tecnología líder
- Dominio profundo de tipografía, layout, color, composición y sistemas de marca
- Comunicación escrita excepcional

## Pago y logística

$80–$150 por hora. Rol como contratista independiente, pagado semanalmente vía Stripe o Wise. 100% remoto. No disponible para candidatos H1-B o STEM OPT.`,
    },
  },
  {
    slug: "mercor-investment-banking-expert",
    es: {
      title: "Especialista en Banca de Inversión",
      summary:
        "Aplica tu experiencia en modelado financiero y transacciones en un proyecto de investigación de IA líder — $100–$130/h, mínimo 10h/semana.",
      description: `Mercor está reclutando Especialistas en Banca de Inversión para un proyecto de investigación con un laboratorio de IA líder.

## Qué harás

Aplicar tu experiencia en banca de inversión en una o más de estas áreas: modelado financiero, pitch decks, memos y resúmenes de análisis de inversión, o análisis de empresas/industria. Este es un compromiso mínimo de cuatro semanas, con potencial de extensión.

## Qué buscamos

- Al menos 2 años de experiencia en una firma de banca de inversión líder
- Disponibilidad de al menos 10 horas por semana
- Con sede en EE. UU., Reino Unido, Canadá, Europa o Australia

## Pago y logística

$100–$130 por hora, con potencial de aumento para los mejores desempeños. Rol como contratista independiente, pagado semanalmente vía Stripe o Wise. 100% remoto. No disponible para candidatos H1-B o STEM OPT.`,
    },
  },
  {
    slug: "mercor-investment-banking-ma-specialist-uk",
    es: {
      title: "Especialista en M&A / Banca de Inversión (Reino Unido)",
      summary:
        "Especialistas en M&A con sede en Reino Unido para construir escenarios bancarios para un laboratorio de IA líder — hasta 40h/semana, 100% remoto.",
      description: `Mercor está reclutando Especialistas en M&A / Banca de Inversión con sede en Reino Unido para un proyecto de investigación con un laboratorio de IA líder.

## Qué harás

- Crear, revisar y evaluar escenarios bancarios y de M&A de alta calidad
- Aplicar experiencia en modelado financiero, valoración, análisis de empresas/industria, due diligence y ejecución de transacciones
- Traducir información financiera compleja en recomendaciones claras
- Contribuir con datos de entrenamiento de alta calidad para sistemas de IA, hasta 40 horas por semana

## Qué buscamos

- Experiencia en un banco de inversión global líder con una fuerte práctica de M&A
- Experiencia práctica en transacciones de M&A: modelado financiero, due diligence, pitch books, ejecución de deals
- Con sede en el Reino Unido, con derecho a trabajar en el país

## Pago y logística

Rol como contratista independiente, pagado semanalmente vía Stripe o Wise. 100% remoto, horario propio. No disponible para candidatos H1-B o STEM OPT.`,
    },
  },
  {
    slug: "mercor-legal-expert",
    es: {
      title: "Especialista Legal (Derecho Laboral)",
      summary:
        "Evalúa razonamiento legal generado por IA en casos de derecho laboral — $100–$150/h, 6–15h/semana, 100% remoto.",
      description: `Mercor colabora con un laboratorio de IA líder para entrenar modelos frontier con datos de razonamiento legal de alta calidad. Estamos contratando Especialistas Legales para evaluar respuestas de modelos en escenarios realistas de derecho laboral.

## Qué harás

- Evaluar dos respuestas generadas por IA a la misma consulta en cuanto a corrección, precisión y disposición para el cliente
- Dar feedback escrito que el equipo de investigación usa para mejorar el comportamiento del modelo
- Participar en sesiones de onboarding y calibración de especialidad

## Qué buscamos

- 2+ años de experiencia profesional en derecho laboral/empleo (firma de abogados, in-house, agencia gubernamental o sindicato)
- J.D. (EE. UU.) o LL.B./LL.M. de una facultad de derecho acreditada, licenciado para ejercer en EE. UU.
- Sólidas habilidades de investigación legal, redacción y análisis de jurisprudencia

## Pago y logística

$100–$150/hora, 6–15 horas por semana, 100% remoto, horario propio. Pagado semanalmente vía Stripe o Wise. No disponible para candidatos H1-B o STEM OPT.`,
    },
  },
  {
    slug: "mercor-ml-nlp-expert-us",
    es: {
      title: "Especialista en Machine Learning y NLP (EE. UU.)",
      summary:
        "Crea tareas de ML/NLP y evalúa resultados de modelos frontier, ~20h/semana, rol part-time W-2 asignado a un laboratorio de IA líder.",
      description: `Únete al equipo GenAI de un laboratorio de IA líder como experto ground-truth en machine learning y NLP. Este es un rol part-time W-2 vía Cincinnatus LLC, asignado a la fuerza de trabajo extendida del cliente.

## Qué harás

- Diseñar problemas reales y desafiantes de ML/NLP dirigidos a brechas específicas de capacidad en un modelo de IA frontier
- Construir los problemas en un entorno de desarrollo agentic usando Python
- Evaluar el desempeño del modelo objetivo y clasificar los modos de fallo
- Colaborar con otros expertos para mantener las evaluaciones consistentes

## Qué buscamos

- Experiencia profunda y práctica en ML y/o NLP (industria, investigación, o background de maestría/doctorado)
- Competencia práctica en Python
- Dominio de métodos modernos de ML/NLP, incluyendo transformers y LLMs
- Disponibilidad de aproximadamente 20 horas por semana
- Con sede en Estados Unidos

## Pago y logística

Empleo part-time W-2 vía Cincinnatus LLC, pagado por nómina estándar. 100% remoto dentro de EE. UU.`,
    },
  },
  {
    slug: "mercor-management-consulting-expert",
    es: {
      title: "Especialista en Consultoría de Gestión",
      summary:
        "Transforma experiencia real de consultoría en escenarios de entrenamiento para IA frontier — $100/h, 15–20h/semana, 100% asíncrono.",
      description: `Los laboratorios de IA frontier necesitan expertos de dominio capaces de enseñar a los modelos a pensar como un consultor de estrategia de primer nivel. Este proyecto construye un benchmark de escenarios reales de consultoría usados para entrenar y evaluar el razonamiento de IA en problemas de negocio ambiguos y de alto riesgo.

## Qué harás

- Transformar tu experiencia real de consultoría en casos de negocio complejos y realistas, con una "respuesta correcta" clara
- Mostrar cómo el problem-solving estructurado (MECE, análisis basado en hipótesis, valoración, market sizing) se aplica a escenarios reales y complejos
- Escribir entregables de nivel consultor (recomendaciones, resúmenes ejecutivos, lógica de slides)
- Calificar respuestas generadas por IA frente a rúbricas objetivas, señalando razonamiento débil o afirmaciones sin soporte

## Qué buscamos

- Varios años en consultoría de gestión/estrategia (MBB, Big Four advisory, boutique, o estrategia in-house)
- Sólida base en problem-solving estructurado y razonamiento cuantitativo
- Excelente inglés escrito
- Con sede en Estados Unidos o Canadá, disponible 15–20 horas por semana

## Pago y logística

$100/hora, pagado semanalmente vía Stripe o Wise. 100% remoto y asíncrono. No disponible para candidatos H1-B o STEM OPT.`,
    },
  },
  {
    slug: "mercor-marketing-expert",
    es: {
      title: "Especialista en Marketing",
      summary:
        "Diseña criterios de evaluación y califica trabajo de marketing generado por IA — briefings, campañas, posicionamiento de marca — 100% remoto.",
      description: `Mercor colabora con una organización de investigación en IA líder para incorporar profesionales de marketing experimentados a un proyecto que evalúa el desempeño de sistemas de IA en trabajo de marketing real.

## Qué harás

- Diseñar criterios de evaluación precisos para entregables de marketing reales (briefings creativos, conceptos y decks de campaña, posicionamiento y messaging de marca, copy publicitario, planes de campaña integrados)
- Calificar muestras de trabajo generadas por IA y por humanos frente a esos criterios, con justificaciones escritas detalladas
- Aplicar juicio consistente y basado en evidencia
- Incorporar feedback estructurado de revisores senior e iterar rápidamente

## Qué buscamos

- 5+ años de experiencia profesional en marketing o publicidad
- Experiencia como director creativo, account lead, o brand strategist en una agencia líder, o rol de marca senior en una empresa de consumo líder
- Dominio profundo de briefings creativos, desarrollo de campañas y posicionamiento de marca
- Comunicación escrita excepcional

## Pago y logística

Rol como contratista independiente, pagado semanalmente vía Stripe o Wise. 100% remoto, horario propio. No disponible para candidatos H1-B o STEM OPT.`,
    },
  },
  {
    slug: "mercor-real-estate-appraisal-expert",
    es: {
      title: "Especialista en Tasación Inmobiliaria — Comprensión de Documentos Visuales",
      summary:
        "Crea tareas en el dominio de tasación inmobiliaria para evaluar comprensión visual de documentos por IA — $60/h, 15–20h/semana.",
      description: `Proyecto de benchmark que evalúa modelos de IA en comprensión de documentos visuales y seguimiento de instrucciones en el dominio de Tasación Inmobiliaria.

## Qué harás

- Diseñar tareas complejas y fundamentadas basadas en flujos de trabajo reales de tasación (análisis de comparables, informes de valoración, evaluaciones del estado de la propiedad)
- Producir resultados de referencia de nivel experto, con respuestas claras y defendibles
- Definir rúbricas objetivas para una evaluación consistente
- Crear tareas que prueben interpretación de documentos y seguimiento de instrucciones sobre documentos visuales de tasación

## Qué buscamos

- Tasador Inmobiliario licenciado o certificado (Certified Residential, Certified General, o equivalente) en EE. UU. o Canadá
- Práctica activa leyendo y produciendo informes de tasación y documentos de valoración
- Con sede en Estados Unidos o Canadá, disponible 15–20 horas por semana

## Pago y logística

$60/hora, pagado semanalmente vía Stripe o Wise. 100% remoto y asíncrono. No disponible para candidatos H1-B o STEM OPT.`,
    },
  },
  {
    slug: "mercor-ux-ui-product-designer-uk",
    es: {
      title: "Product Designer UX/UI (Reino Unido)",
      summary:
        "Product designers con sede en Reino Unido, con fluidez en ingeniería web, evaluando trabajo de diseño de producto digital para un laboratorio de IA líder.",
      description: `Mercor está reclutando Product Designers UX/UI con sede en Reino Unido, con experiencia técnica en ingeniería web, para un proyecto de investigación con un laboratorio de IA líder. Este rol se enfoca en diseño de producto digital — no identidad de marca ni sitios de marketing.

## Qué harás

- Ayudar a crear, revisar y evaluar escenarios de producto UX/UI de alta calidad
- Aplicar experiencia en flujos de usuario, restricciones técnicas y handoff diseño-ingeniería
- Trabajar con escenarios de e-commerce, marketplaces, portales, flujos de reserva, onboarding y dashboards

## Qué buscamos

- Experiencia diseñando productos web complejos de extremo a extremo (UX/UI, design systems, diseño basado en componentes)
- Cómodo con restricciones de ingeniería front-end y compromisos de diseño responsive
- Con sede en el Reino Unido, con derecho a trabajar en el país

## Pago y logística

Rol como contratista independiente, pagado semanalmente vía Stripe o Wise. 100% remoto, horario propio. No disponible para candidatos H1-B o STEM OPT.`,
    },
  },
  {
    slug: "mercor-website-designer-uk",
    es: {
      title: "Website Designer (Reino Unido)",
      summary:
        "Diseñadores de website/experiencia digital con sede en Reino Unido, evaluando ejemplos de diseño de website de alta calidad para un laboratorio de IA líder.",
      description: `Mercor está reclutando Website Designers con sede en Reino Unido, con experiencia en estudios de diseño líderes, para un proyecto de investigación con un laboratorio de IA líder. Enfoque específico en diseño de website y experiencia digital — no identidad de marca ni logotipos.

## Qué harás

- Ayudar a crear, revisar y evaluar ejemplos de diseño de website y experiencias digitales de alta calidad
- Aplicar experiencia en diseño visual, UX y estándares modernos de diseño web
- Evaluar críticamente calidad, usabilidad y ejecución visual de sitios web modernos, hasta 40 horas por semana

## Qué buscamos

- Portafolio que demuestre excelencia en diseño de website, UX/UI, o plataformas interactivas/editoriales
- Experiencia en un estudio de diseño digital líder (fuerte preferencia por background al nivel de Pentagram)
- Con sede en el Reino Unido, con derecho a trabajar en el país

## Pago y logística

Rol como contratista independiente, pagado semanalmente vía Stripe o Wise. 100% remoto, horario propio. No disponible para candidatos H1-B o STEM OPT.`,
    },
  },
  {
    slug: "mercor-ai-safety-practitioner",
    es: {
      title: "Especialista en Seguridad de IA (AI Safety)",
      summary:
        "Evalúa la seguridad, calidad y alineación de modelos de IA frontier en temas complejos y sensibles — 100% remoto.",
      description: `Buscamos Especialistas en Seguridad de IA (AI Safety) experimentados para evaluar la seguridad, calidad y alineación de modelos de IA frontier en temas complejos, sensibles a nivel de políticas y ambiguos ("zonas grises").

## Qué harás

- Evaluar respuestas generadas por IA en cuanto a seguridad, precisión factual, cumplimiento de políticas y calidad general
- Revisar contenido relacionado con desinformación, persuasión política, autolesión, violencia, ciberseguridad y bioseguridad
- Aplicar y refinar rúbricas de evaluación para RLHF, SFT y benchmarking de seguridad de IA
- Identificar resultados inseguros, alucinaciones, fallos de razonamiento y violaciones de políticas

## Qué buscamos

- Licenciatura o superior en Periodismo, Comunicación, Psicología, Sociología, Políticas Públicas, Derecho, Biología, Química, Informática o área relacionada
- 5+ años de experiencia profesional en AI Safety, Trust & Safety, periodismo, políticas públicas, investigación científica o seguridad
- Excelente inglés escrito, pensamiento crítico y razonamiento analítico

## Pago y logística

Rol como contratista independiente, pagado semanalmente vía Stripe o Wise. 100% remoto, horario propio.`,
    },
  },
  {
    slug: "mercor-ai-safety-red-teamer",
    es: {
      title: "AI Safety Red Teamer",
      summary:
        "Identifica vulnerabilidades en sistemas de IA frontier mediante pruebas adversariales — 100% remoto.",
      description: `Buscamos AI Safety Red Teamers experimentados para identificar vulnerabilidades en sistemas de IA frontier mediante pruebas adversariales.

## Qué harás

- Diseñar prompts adversariales para poner a prueba los límites de modelos de IA frontier
- Identificar jailbreaks, comportamientos inseguros, alucinaciones y fallos de política
- Evaluar la robustez del modelo en dominios de desinformación, ciberseguridad, bioseguridad, fraude y contenido político
- Documentar vulnerabilidades y contribuir a reportes de benchmarking de seguridad y red-teaming

## Qué buscamos

- Licenciatura o superior en Informática, Ciberseguridad, Periodismo, Psicología, Biología, Química, Políticas Públicas o área relacionada
- 5+ años de experiencia profesional en AI Safety, AI Red Teaming, Trust & Safety, ciberseguridad o periodismo de investigación
- Fuerte razonamiento analítico, diseño de prompts y comunicación escrita

## Pago y logística

Rol como contratista independiente, pagado semanalmente vía Stripe o Wise. 100% remoto, horario propio.`,
    },
  },
  {
    slug: "mercor-b2b-sales-expert",
    es: {
      title: "Especialista en Ventas B2B",
      summary:
        "Diseña criterios de evaluación y califica trabajo de ventas B2B generado por IA — outreach, discovery, propuestas — 100% remoto.",
      description: `Mercor colabora con una organización de investigación en IA líder para incorporar profesionales de ventas B2B experimentados a un proyecto que evalúa el desempeño de sistemas de IA en trabajo de ventas real.

## Qué harás

- Diseñar criterios de evaluación precisos para entregables de ventas reales (secuencias de prospección, planes de discovery y demo, planes de cuenta, propuestas, revisiones de forecast)
- Calificar muestras de trabajo generadas por IA y por humanos frente a esos criterios, con justificaciones escritas detalladas
- Aplicar juicio consistente y basado en evidencia

## Qué buscamos

- 5+ años de experiencia profesional en ventas B2B, incluyendo roles con cuota
- Experiencia como Account Executive o SDR vendiendo a grandes empresas
- Dominio profundo de prospección outbound, discovery, gestión de deals y forecasting

## Pago y logística

Rol como contratista independiente, pagado semanalmente vía Stripe o Wise. 100% remoto, horario propio. No disponible para candidatos H1-B o STEM OPT.`,
    },
  },
  {
    slug: "mercor-cobol-programming-expert",
    es: {
      title: "Especialista en Programación COBOL",
      summary:
        "Sprint de una semana aplicando experiencia profunda en mainframe COBOL a un benchmark de migración de bases de datos — $100–$200/h.",
      description: `Una organización de investigación en IA líder está evaluando el desempeño de sistemas de IA avanzados en dominios de ingeniería especializados, y busca ingenieros con experiencia profunda y práctica en producción con COBOL. El foco es un benchmark de aproximadamente 100 tareas centradas en migración de bases de datos en COBOL.

## Qué harás

- Aplicar tu experiencia en el lenguaje para evaluar tareas técnicas frente a estándares profesionales reales
- Revisar situaciones complejas a nivel de código, incluyendo escenarios de migración de bases de datos, y proporcionar evaluaciones escritas precisas
- Completar tareas bien definidas y con plazo, con criterios de evaluación explícitos

## Qué buscamos

- 5+ años de desarrollo profesional en COBOL en mainframe IBM (z/OS); JCL, CICS, VSAM, DB2; sistemas bancarios, de seguros o gubernamentales
- Experiencia demostrada en un lenguaje suplementario (Rust, C++, Java, Kotlin/JVM o Python)
- Experiencia con backends de sistemas financieros, especialmente migración de datos/bases de datos, es un fuerte plus

## Pago y logística

$100–$200/hora, según profundidad y experiencia. Sprint de una semana (piloto de 2–3 días, seguido de aproximadamente una semana de trabajo de producción). Sin necesidad de acceso a mainframe.`,
    },
  },
  {
    slug: "mercor-data-science-expert",
    es: {
      title: "Especialista en Data Science",
      summary:
        "Diseña criterios de evaluación y califica trabajo de data science generado por IA — análisis, modelos, dashboards — 100% remoto.",
      description: `Mercor colabora con una organización de investigación en IA líder para incorporar data scientists experimentados a un proyecto que evalúa el desempeño de sistemas de IA en trabajo real de data science.

## Qué harás

- Diseñar criterios de evaluación precisos para entregables reales de data science (análisis, modelos, dashboards, resultados de experimentos, recomendaciones escritas)
- Calificar muestras de trabajo generadas por IA y por humanos frente a esos criterios, con justificaciones escritas detalladas
- Aplicar juicio consistente y basado en evidencia

## Qué buscamos

- 5+ años de experiencia profesional en data science en la industria
- Experiencia en operaciones de negocio, producto o growth data science en una empresa tecnológica líder
- Dominio profundo de diseño de experimentos, pruebas A/B, definición de métricas y análisis SQL/Python

## Pago y logística

Rol como contratista independiente, pagado semanalmente vía Stripe o Wise. 100% remoto, horario propio. No disponible para candidatos H1-B o STEM OPT.`,
    },
  },
  {
    slug: "mercor-healthcare-expert-international-physicians",
    es: {
      title: "Especialista en Salud — Médicos Internacionales",
      summary:
        "Compara y califica razonamiento clínico generado por IA sobre diagnóstico y tratamiento — 10–20h/semana, 100% remoto.",
      description: `Mercor colabora con un laboratorio de IA líder para entrenar modelos frontier con razonamiento clínico de alta calidad. Estamos contratando Especialistas en Salud para evaluar y comparar respuestas de modelos en problemas médicos desafiantes.

## Qué harás

- Comparar dos respuestas generadas por IA a la misma consulta y decidir cuál es mejor
- Leer el razonamiento de cada modelo para informar tu juicio
- Explicar por qué un resultado supera al otro, citando precisión clínica y seguridad
- Dar feedback escrito que el equipo de investigación usa para mejorar el comportamiento del modelo

## Qué buscamos

- MD, DO, o experiencia profesional equivalente
- 2+ años de práctica clínica profesional
- Cómodo aplicando guías clínicas actuales y medicina basada en evidencia
- Comunicación escrita excelente y alta atención al detalle

## Pago y logística

Carga horaria flexible, 10–20 horas por semana. Rol como contratista independiente, pagado semanalmente vía Stripe o Wise. 100% remoto.`,
    },
  },
  {
    slug: "mercor-psychiatry-expert",
    es: {
      title: "Especialista en Psiquiatría — Entrenamiento de IA",
      summary:
        "Diseña escenarios clínicos y califica resultados de IA sobre razonamiento en salud mental — $150–$350/h, ~20h/semana.",
      description: `Mercor colabora con un laboratorio de IA líder para entrenar modelos frontier con datos de razonamiento en salud de alta calidad. Estamos contratando especialistas en Psiquiatría para diseñar escenarios clínicos y evaluar respuestas de modelos frente a estándares basados en evidencia. Abierto a Attendings de Psiquiatría general de adultos, subespecialistas en Infantil y Adolescente, Adicciones, Forense, Consultation-Liaison y Geriátrica, y residentes del último año.

## Qué harás

- Diseñar prompts y escenarios clínicamente realistas (formulación diagnóstica, gestión de medicación, evaluación de riesgo, fidelidad de psicoterapia, evaluación de capacidad)
- Escribir respuestas de referencia "golden" con calidad de nivel attending
- Calificar respuestas generadas por IA frente a rúbricas estructuradas
- Participar en sesiones de onboarding y calibración de especialidad

## Qué buscamos

- Attending Physician certificado por junta, con licencia médica activa y sin restricciones, o Resident del último año/Fellow certificado
- Fuerte juicio clínico y comunicación escrita

## Pago y logística

$150–$350/hora, según nivel de seniority. ~20 horas/semana por defecto, 100% remoto y asíncrono. Pagado semanalmente vía Stripe o Wise. No disponible para candidatos H1-B o STEM OPT.`,
    },
  },
  {
    slug: "mercor-writing-expert",
    es: {
      title: "Especialista en Escritura",
      summary:
        "Aplica experiencia literaria para revisar contenido narrativo generado por IA — proyecto flexible, participación por proyecto.",
      description: `Mercor colabora con laboratorios de IA líderes para incorporar escritores creativos de gran mérito — dramaturgos, novelistas, periodistas, ensayistas y gestores de redes sociales — en proyectos avanzados de entrenamiento de IA.

## Qué harás

- Revisar y refinar contenido generado por IA en obras, novelas, cuentos, artículos, ensayos y redes sociales
- Evaluar resultados en cuanto a calidad literaria, estructura, tono y profundidad temática
- Dar feedback editorial detallado para mejorar coherencia y originalidad

## Qué buscamos

- 10+ años de experiencia en escritura creativa (dramaturgia, periodismo, ensayos, novelas, ficción corta o redes sociales)
- Un cuerpo de trabajo publicado sustancial, premios o fellowships
- Dominio excepcional del arte narrativo: estructura, voz, diálogo, personaje

## Pago y logística

Rol como contratista independiente, por proyecto y flexible. Pagado semanalmente vía Stripe o Wise, 100% remoto.`,
    },
  },
  {
    slug: "mercor-shopify-sql-expert",
    es: {
      title: "Especialista en Shopify y SQL",
      summary:
        "Revisa conversaciones de comerciantes para mejorar el asistente de IA Sidekick de Shopify — ~5–10h/semana, 100% remoto.",
      description: `Revisarás conversaciones reales de comerciantes en las que el Sidekick de Shopify respondió a una pregunta de analítica o segmentación y el comerciante quedó insatisfecho — identificar la consulta o filtro fallido, determinar cuál debería haber sido, y categorizar el error según una rúbrica detallada.

## Qué harás

- Leer conversaciones multi-turno comerciante ↔ agente, incluyendo tarjetas de tool-call y datos devueltos
- Identificar la consulta o filtro de segmento generado por el asistente, y determinar la versión correcta
- Categorizar por qué la respuesta quedó corta y escribir explicaciones concisas y objetivas

## Qué buscamos

- SQL general sólido: WHERE vs HAVING, GROUP BY, ORDER BY/LIMIT, joins, agregación
- Experiencia práctica como comerciante de Shopify fuertemente preferida
- Experiencia directa usando el asistente Sidekick de Shopify fuertemente preferida

## Pago y logística

~5–10 horas/semana. Rol como contratista independiente, pagado semanalmente vía Stripe o Wise. 100% remoto.`,
    },
  },
  {
    slug: "mercor-procurement-expert",
    es: {
      title: "Especialista en Procurement",
      summary:
        "Crea y valida tareas realistas de evaluación de proveedores y renovación de contratos para entrenamiento de IA — 100% remoto.",
      description: `Mercor está construyendo entornos simulados realistas y de alta fidelidad para evaluar y entrenar modelos de IA en flujos de trabajo reales de procurement, para una empresa de tecnología de spend-management líder.

## Qué harás

- Revisar solicitudes simuladas de admisión de nuevos proveedores, comparando precio y términos contractuales con datos de referencia realistas
- Consolidar revisiones multi-área (finanzas, legal, seguridad, IT) en una recomendación de aprobación bien fundamentada
- Crear rúbricas a nivel de cada paso y respuestas de referencia que reflejen cómo un líder de procurement experimentado juzgaría una solicitud
- Auditar entornos simulados en cuanto a realismo antes de que las tareas se abran

## Qué buscamos

- 8+ años de experiencia profesional en procurement, spend operations o gestión de proveedores
- Proveniente de funciones de procurement maduras con procesos formales de revisión de proveedores
- Comunicación escrita sólida, cómodo produciendo feedback estructurado en formato de rúbrica

## Pago y logística

Rol como contratista independiente, pagado semanalmente vía Stripe o Wise. 100% remoto, horario propio.`,
    },
  },
  {
    slug: "micro1-software-engineer",
    es: {
      title: "Ingeniero de Software",
      summary:
        "Micro1 tiene varias vacantes abiertas de Ingeniero de Software — postúlate mediante un proceso simple con entrevista por IA.",
      description: `Micro1 tiene actualmente varias vacantes abiertas de Ingeniero de Software. Como hay múltiples vacantes, postularte a todas las que califiques aumenta significativamente tus probabilidades de conseguir una posición.

## Proceso de postulación

Postúlate mediante el enlace de referido, completa una breve entrevista por IA, y espera respuesta — el mismo proceso simple usado en las demás vacantes de Micro1.

## Qué buscamos

Fundamentos sólidos de ingeniería de software; los requisitos técnicos específicos varían según la vacante y se presentan durante el proceso de postulación.

## Pago y logística

Remoto, régimen de contrato. Detalles confirmados durante el proceso de postulación.`,
    },
  },
];

async function main() {
  const all = [...uniqueTranslations, ...evaluatorTranslations];
  let updated = 0;
  let missing = 0;

  for (const item of all) {
    const job = await prisma.job.findUnique({ where: { slug: item.slug } });
    if (!job) {
      missing++;
      console.warn(`No job found for slug: ${item.slug}`);
      continue;
    }

    await prisma.jobTranslation.upsert({
      where: { jobId_locale: { jobId: job.id, locale: "es" } },
      update: { ...item.es },
      create: { jobId: job.id, locale: "es", ...item.es },
    });
    updated++;
  }

  console.log(`ES translations updated: ${updated}, missing jobs: ${missing}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
