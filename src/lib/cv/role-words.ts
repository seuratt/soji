/**
 * Pedro 16/12: the CV reader must tell a job title from a company name for every kind of work (nurse, driver, lawyer,
 * chef, engineer…), in pt, en, es and the usual fr/de/it words. Pure word lists, safe in the browser (the CV wizard reads
 * CVs on the client too). Matching is on folded text (lower case, no accents).
 */
import { fold } from "./rules";

/** Whole words that name a job. */
const TITLE_WORDS = [
  // en
  "manager", "engineer", "developer", "designer", "analyst", "assistant", "associate", "nurse", "technician", "driver", "operator", "teacher", "tutor",
  "lecturer", "professor", "consultant", "specialist", "expert", "lead", "head", "director", "coordinator", "officer", "intern", "trainee", "apprentice",
  "founder", "co-founder", "cofounder", "owner", "accountant", "bookkeeper", "chef", "cook", "baker", "waiter", "waitress", "bartender", "barista",
  "cashier", "clerk", "salesperson", "representative", "agent", "administrator", "architect", "auditor", "lawyer", "attorney", "solicitor",
  "paralegal", "counsel", "doctor", "physician", "surgeon", "dentist", "pharmacist", "therapist", "psychologist", "caregiver", "carer", "midwife",
  "paramedic", "electrician", "plumber", "carpenter", "mechanic", "welder", "fitter", "labourer", "laborer", "worker", "picker", "packer", "courier",
  "receptionist", "secretary", "writer", "editor", "journalist", "translator", "interpreter", "linguist", "reviewer", "annotator", "tester",
  "scientist", "researcher", "programmer", "marketer", "recruiter", "supervisor", "foreman", "chief", "president", "vp", "ceo", "cto", "cfo", "coo",
  "cmo", "cpo", "executive", "partner", "freelancer", "contractor", "instructor", "coach", "trainer", "photographer", "artist", "illustrator",
  "animator", "producer", "strategist", "planner", "buyer", "merchandiser", "controller", "treasurer", "economist", "statistician", "surveyor",
  "inspector", "guard", "cleaner", "housekeeper", "nanny", "volunteer", "steward", "stewardess", "pilot", "farmer", "gardener", "stylist",
  "hairdresser", "barber", "beautician", "musician", "dispatcher", "scheduler", "estimator", "draftsman", "draughtsman", "advisor", "adviser",
  "officer", "teller", "underwriter", "actuary", "broker", "agent", "copywriter", "moderator", "evaluator", "rater", "transcriber",
  // pt / es / fr / de / it (whole words)
  "chefe", "jefe", "socio", "caixa", "presidente", "colaborador", "freelancer", "estafeta", "repartidor", "repositor", "reponedor", "lojista",
  "barbeiro", "piloto", "jurista", "economista", "fisioterapeuta", "eletricista", "electricista", "esteticista", "rececionista", "recepcionista",
  "carretillero", "fontanero", "albanil", "peon", "mozo", "camarero", "camarera", "chofer", "stagiaire", "vendeur", "vendeuse", "praktikant",
  "mitarbeiter", "leiter", "berater", "entwickler", "ingenieur", "tirocinante", "sviluppatore", "responsabile",
];

/** Word beginnings that name a job (any ending: enfermeiro/enfermeira/enfermero, técnico/técnica…). */
const TITLE_STEMS = [
  "gestor", "gerente", "diretor", "director", "directeur", "engenheir", "ingenier", "ingenieur", "desenvolvedor", "desarrollador", "developpeur",
  "programador", "designer", "disenador", "analista", "assistent", "asistent", "auxiliar", "enfermeir", "enfermer", "infirmier", "infermier",
  "tecnic", "motorist", "condutor", "conductor", "operador", "operari", "operateur", "professor", "profesor", "formador", "explicador", "educador",
  "maestr", "consultor", "especialista", "coordenador", "coordinador", "responsavel", "responsable", "estagiari", "becari", "practicas", "fundador",
  "proprietari", "propietari", "contabilist", "contable", "cozinheir", "cociner", "pasteleir", "panader", "empregad", "dependient", "cajer",
  "vendedor", "comercial", "representante", "agente", "administrativ", "administrador", "arquitet", "arquitect", "auditor", "advogad", "abogad",
  "solicitador", "medic", "farmaceutic", "psicolog", "cuidador", "canalizador", "carpinteir", "carpinter", "mecanic", "soldador", "serralheir",
  "pedreir", "trabalhador", "trabajador", "secretari", "redator", "redactor", "escritor", "jornalist", "periodist", "tradutor", "traductor",
  "interprete", "revisor", "investigador", "cientist", "supervisor", "encarregad", "encargad", "executiv", "ejecutiv", "instrutor", "instructor",
  "treinador", "entrenador", "fotograf", "ilustrador", "produtor", "productor", "comprador", "controlador", "inspetor", "inspector", "vigilant",
  "agricultor", "jardineir", "jardiner", "cabeleireir", "peluquer", "musico", "bombeir", "bomber", "policia", "militar", "soldad", "limpiador",
  "chargee", "charge de", "ingenieur", "embalador", "empacador", "carteir", "rececionist", "teleoperador", "atendente", "promotor", "lider",
];

/** Company legal forms at the end of a name ("Acme, Lda.", "Grupo X S.A.", "Foo GmbH"). */
const ORG_SUFFIX = /(?:^|[\s,])(?:lda|l\.?da|s\.?a|sa|s\.?l|sl|s\.?l\.?u|slu|s\.?r\.?l|srl|s\.?p\.?a|spa|inc|ltd|llc|llp|lp|gmbh|ag|plc|bv|nv|oy|ab|as|pty|corp|corporation|limited|unipessoal|sgps|epe|e\.?p\.?e|ipss|sas|sarl|kg|co|company)\.?$/;
/** Words that start (or are) an organisation's name: places of work, public bodies, firms. */
const ORG_HEAD = new RegExp(
  `^(?:${[
    "hospital", "hospitais", "hospitales", "centro", "center", "centre", "clinica", "clinic", "universidade", "universidad", "university", "universite", "universita",
    "escola", "escuela", "school", "colegio", "college", "instituto", "institute", "agrupamento", "camara", "ayuntamiento", "municipio", "ministerio",
    "ministry", "ministere", "auditores", "abogados", "advogados", "arquitectos", "arquitetos", "consultores", "contabilistas", "asesores", "ingenieros", "engenheiros", "banco", "bank", "sociedade", "sociedad", "firma", "grupo", "group", "fundacao", "fundacion", "foundation", "associacao",
    "asociacion", "association", "supermercado", "supermercados", "supermarket", "hotel", "hoteis", "hoteles", "restaurante", "restaurant", "trattoria",
    "ristorante", "farmacia", "pharmacy", "laboratorio", "laboratory", "empresa", "companhia", "compania", "cooperativa", "junta", "governo",
    "gobierno", "government", "exercito", "ejercito", "army", "loja", "lojas", "tienda", "tiendas", "store", "fabrica", "factory", "transportes",
    "transport", "logistica", "logistics", "construcoes", "construcciones", "consultores", "consultoria", "consulting", "agencia", "agency", "studio",
    "estudio", "atelier", "cafe", "cafeteria", "pastelaria", "padaria", "creche", "lar", "residencia", "santa casa", "misericordia", "igreja", "iglesia",
  ].join("|")})\\b`,
);
const ORG_TAIL = /\b(?:auditores|arquitectos|arquitetos|engenheiros|ingenieros|contabilistas|advogados|abogados|associados|asociados|associates|partners|consultores|consulting|consultoria|labs?|studios?|technologies|tecnologias|solutions|solucoes|soluciones|services|servicos|servicios|systems|sistemas|group|grupo|holding|ventures|capital|bank|hospital|clinic|school|university|academy|academia|transportes|logistics|logistica|distribuicao|distribucion)$/;

const WORD_RE = new RegExp(`(?:^|[^\\p{L}])(?:${[...new Set(TITLE_WORDS)].join("|")})(?=$|[^\\p{L}])`, "u");
const STEM_RE = new RegExp(`(?:^|[^\\p{L}])(?:${[...new Set(TITLE_STEMS)].join("|")})`, "u");

/** True when the text names a job ("Enfermeira Especialista", "Contable Senior", "Head Chef", "Motorista de pesados"). An organisation name ("Auditores Ejemplo", "Sociedade de Advogados X") is not a title. */
export function looksLikeTitle(text: string): boolean {
  if (looksLikeOrg(text)) return false;
  const f = fold(text);
  return WORD_RE.test(f) || STEM_RE.test(f);
}

/** True when the text names an organisation (legal form, or a name that starts with Hospital, Escola, Grupo, Banco…). */
export function looksLikeOrg(text: string): boolean {
  const f = fold(text).replace(/[()]/g, " ").replace(/\s+/g, " ").trim();
  return ORG_SUFFIX.test(f) || ORG_HEAD.test(f) || ORG_TAIL.test(f);
}

/** A legal form on its own ("Lda.", "S.A.", "Inc."), split off by a comma. */
export const isLegalForm = (text: string) => ORG_SUFFIX.test(fold(text).trim()) && text.trim().split(/\s+/).length <= 2;

let countryNames: Set<string> | null = null;
/** Country names in en, pt and es (from the platform's own Intl data), folded. */
function countries(): Set<string> {
  if (countryNames) return countryNames;
  const out = new Set<string>();
  try {
    const A = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
    const names = ["en", "pt", "es"].map((l) => new Intl.DisplayNames([l], { type: "region" }));
    for (const a of A) for (const b of A) for (const n of names) {
      const v = n.of(a + b);
      if (v && v !== a + b) out.add(fold(v));
    }
  } catch {
    // Old runtimes without Intl.DisplayNames: only the work-mode words below.
  }
  for (const w of ["remote", "remoto", "hybrid", "hibrido", "on-site", "onsite", "presencial", "worldwide", "uk", "usa", "us", "eua", "emea", "europe", "europa"]) out.add(w);
  countryNames = out;
  return out;
}

/** "Portugal", "Remote", "España", "Lisbon, Portugal"… (a work place, not a company). */
export function looksLikePlace(text: string): boolean {
  const parts = fold(text).split(/[,/]/).map((p) => p.replace(/[()]/g, "").trim()).filter(Boolean);
  return parts.length > 0 && parts.every((p) => countries().has(p));
}
