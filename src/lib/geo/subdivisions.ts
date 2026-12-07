/**
 * First-level subdivisions (states, provinces, Länder, cantons…) as job boards write them, per country
 * (AUDITORIA_LOCALIZACAO_WORLDWIDE_2026-12-05 §6 P0.2). Codes are the short forms used after a city ("Charlotte, NC",
 * "Böblingen, BW", "Gurugram, HR"); names are lower case without accents, punctuation as spaces.
 *
 * A code here is never a country on its own: "NC" after a city is North Carolina, not New Caledonia. The parser weighs
 * the readings (parse-location.ts), so a code shared with an ISO country ("NL" Netherlands vs Newfoundland) is decided by
 * the rest of the text, the postal code, the city or the source's own country code.
 */

const split = (s: string) => s.trim().split(/\s+/);

/** Codes per country. */
export const SUBDIVISION_CODES: Record<string, string[]> = {
  US: split(`AL AK AZ AR CA CO CT DE FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA
    RI SC SD TN TX UT VT VA WA WV WI WY DC`),
  // PR, GU, VI, MP and AS have their own ISO codes and stay their own countries ("San Juan, PR" → PR).
  CA: split("AB BC MB NB NL NS NT NU ON PE QC SK YT"),
  AU: split("NSW VIC QLD WA SA TAS NT ACT"),
  DE: split("BW BY BE BB HB HH HE MV NI NW RP SL SN ST SH TH NDS NRW"),
  CH: split("ZH BE LU UR SZ OW NW GL ZG FR SO BS BL SH AR AI SG GR AG TG TI VD VS NE GE JU"),
  NL: split("DR FL FR GE GR LI NB NH OV UT ZE ZH"),
  // Communities, plus the Málaga province code job boards write after the town ("Málaga, MA"; QA B round 12).
  ES: split("AN AR AS IB CN CB CL CM CT EX GA MD MC NC PV RI VC CE ML MA"),
  IN: split("AP AR AS BR CG CT GA GJ HR HP JH JK KA KL MP MH MN ML MZ NL OD OR PB RJ SK TN TG TS TR UP UK UT WB DL PY CH"),
  BR: split("AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO"),
  MX: split("AGS BC BCS CAM CHIS CHIH CDMX COAH COL DGO GTO GRO HGO JAL MEX MICH MOR NAY NL OAX PUE QRO QROO SLP SIN SON TAB TAMPS TLAX VER YUC ZAC"),
  // Province codes. Left out: those that are also country codes and rarely written for the province (AG BR BT CL CZ IS KR
  // RO SA SR TR VC), so "KR - SP OFFICE" or a list of country codes never reads as Italy. MT and MN stay (Matera, Mantova;
  // QA B round 12): a known town must back them against Malta, Mongolia, Montana and Minnesota.
  IT: split(`MI RM TO NA FI BO GE VE PD BG BS VR VI TV MO PR RE PI LU LI SI AR PG AN PE BA LE TA FG CA SS PA CT ME RC CS
    UD TS PN GO TN BZ AO NO VA CO LC SO MB PV CR LO AL AT CN BI VB SV IM SP FE RA FC RN PU MC FM AP TE CH AQ RI LT FR VT
    GR MS PT PO AV BL BN CB CE EN MN MT NU OR PC PZ RG SU TP VV`),
  AR: split("CABA BSAS"),
};

/** Full names per country (lower case, no accents). Several spellings each. */
export const SUBDIVISION_NAMES: Record<string, string[]> = {
  US: [
    "alabama", "alaska", "arizona", "arkansas", "california", "colorado", "connecticut", "delaware", "florida", "hawaii", "idaho",
    "illinois", "indiana", "iowa", "kansas", "kentucky", "louisiana", "maine", "maryland", "massachusetts", "michigan", "minnesota",
    "mississippi", "missouri", "montana", "nebraska", "nevada", "new hampshire", "new jersey", "new mexico", "new york", "north carolina",
    "north dakota", "ohio", "oklahoma", "oregon", "pennsylvania", "rhode island", "south carolina", "south dakota", "tennessee", "texas",
    "utah", "vermont", "virginia", "washington", "west virginia", "wisconsin", "wyoming", "district of columbia", "puerto rico",
  ],
  CA: [
    "alberta", "british columbia", "manitoba", "new brunswick", "newfoundland", "newfoundland and labrador", "nova scotia",
    "northwest territories", "nunavut", "ontario", "prince edward island", "quebec", "saskatchewan", "yukon",
  ],
  AU: ["new south wales", "queensland", "western australia", "south australia", "tasmania", "northern territory", "australian capital territory"],
  DE: [
    "baden wurttemberg", "baden wuerttemberg", "bayern", "bavaria", "brandenburg", "hessen", "hesse", "mecklenburg vorpommern",
    "niedersachsen", "lower saxony", "nordrhein westfalen", "north rhine westphalia", "rheinland pfalz", "rhineland palatinate", "saarland",
    "sachsen", "saxony", "sachsen anhalt", "saxony anhalt", "schleswig holstein", "thuringen", "thueringen", "thuringia",
  ],
  CH: [
    "aargau", "appenzell", "basel stadt", "basel landschaft", "bern", "fribourg", "geneve", "glarus", "graubunden", "jura",
    "luzern", "neuchatel", "nidwalden", "obwalden", "schaffhausen", "schwyz", "solothurn", "st gallen", "sankt gallen", "thurgau", "ticino",
    "uri", "valais", "wallis", "vaud", "zug", "zurich",
  ],
  NL: [
    "noord holland", "north holland", "zuid holland", "south holland", "noord brabant", "north brabant", "gelderland", "overijssel",
    "groningen", "friesland", "fryslan", "drenthe", "flevoland", "zeeland",
  ],
  ES: [
    "andalucia", "andalusia", "aragon", "asturias", "illes balears", "islas baleares", "balearic islands", "canarias", "canary islands",
    "cantabria", "castilla y leon", "castilla la mancha", "cataluna", "catalunya", "catalonia", "comunidad valenciana", "comunitat valenciana",
    "valencian community", "extremadura", "galicia", "comunidad de madrid", "community of madrid", "region de murcia", "murcia", "navarra",
    "pais vasco", "euskadi", "basque country", "la rioja",
  ],
  IN: [
    "andhra pradesh", "assam", "bihar", "chhattisgarh", "goa", "gujarat", "haryana", "himachal pradesh", "jharkhand", "karnataka", "kerala",
    "madhya pradesh", "maharashtra", "odisha", "orissa", "rajasthan", "tamil nadu", "telangana", "uttar pradesh", "uttarakhand",
    "west bengal", "jammu and kashmir", "national capital territory of delhi", "delhi ncr", "nct",
  ],
  BR: [
    "acre", "alagoas", "amapa", "amazonas", "bahia", "ceara", "distrito federal", "espirito santo", "goias", "maranhao", "mato grosso",
    "mato grosso do sul", "minas gerais", "paraiba", "parana", "pernambuco", "piaui", "rio grande do norte", "rio grande do sul",
    "rondonia", "roraima", "santa catarina", "sergipe", "tocantins",
  ],
  MX: [
    "aguascalientes", "baja california", "baja california sur", "campeche", "chiapas", "chihuahua", "coahuila", 
    "guanajuato", "guerrero", "jalisco", "estado de mexico", "michoacan", "morelos", "nayarit", "nuevo leon", "oaxaca", "puebla",
    "queretaro", "quintana roo", "san luis potosi", "sinaloa", "tabasco", "tamaulipas", "tlaxcala", "veracruz", "yucatan",
    "zacatecas", "ciudad de mexico",
  ],
  IT: [
    "lombardia", "lombardy", "lazio", "piemonte", "piedmont", "veneto", "emilia romagna", "toscana", "tuscany", "campania", "sicilia",
    "sicily", "puglia", "apulia", "calabria", "sardegna", "sardinia", "liguria", "marche", "abruzzo", "friuli venezia giulia",
    "trentino alto adige", "umbria", "basilicata", "molise", "valle d aosta",
  ],
  FR: [
    "ile de france", "auvergne rhone alpes", "provence alpes cote d azur", "occitanie", "nouvelle aquitaine", "hauts de france", "grand est",
    "bretagne", "brittany", "normandie", "normandy", "pays de la loire", "centre val de loire", "bourgogne franche comte", "corse",
  ],
  GB: ["greater london", "west midlands", "greater manchester", "west yorkshire", "south yorkshire", "merseyside", "east midlands", "east anglia"],
  AT: ["wien", "niederosterreich", "lower austria", "oberosterreich", "upper austria", "steiermark", "styria", "tirol", "tyrol", "karnten", "carinthia", "vorarlberg", "burgenland"],
  BE: ["flanders", "vlaanderen", "wallonia", "wallonie", "brussels capital region", "antwerpen", "oost vlaanderen", "west vlaanderen", "vlaams brabant", "brabant wallon", "hainaut", "liege", "namur", "luxembourg province"],
  PL: ["mazowieckie", "masovian", "malopolskie", "lesser poland", "slaskie", "silesian", "wielkopolskie", "greater poland", "dolnoslaskie", "lower silesian", "pomorskie", "pomeranian", "lodzkie", "zachodniopomorskie", "kujawsko pomorskie", "lubelskie", "podkarpackie", "warminsko mazurskie", "podlaskie", "swietokrzyskie", "opolskie", "lubuskie"],
  IE: ["county dublin", "co dublin", "county cork", "co cork", "county galway", "co galway", "county limerick", "co limerick", "county kildare", "co kildare", "county mayo", "co mayo", "county meath", "co meath", "county wicklow", "co wicklow", "county clare", "co clare", "county kerry", "co kerry", "county waterford", "co waterford", "county louth", "co louth", "county tipperary", "co tipperary", "county donegal", "co donegal", "county westmeath", "co westmeath", "county wexford", "co wexford", "county kilkenny", "co kilkenny", "county sligo", "co sligo"],
  CN: ["guangdong", "jiangsu", "zhejiang", "shandong", "sichuan", "hubei", "fujian", "henan", "hunan", "anhui", "liaoning", "shaanxi"],
  PH: ["metro manila", "cebu province", "calabarzon"],
  AR: ["provincia de buenos aires", "cordoba province", "santa fe province", "mendoza province", "la rioja"],
  ZA: ["gauteng", "western cape", "kwazulu natal", "eastern cape"],
  JP: ["kanagawa", "osaka prefecture", "aichi", "hokkaido", "fukuoka prefecture"],
  NZ: ["auckland region", "waikato", "wellington region"],
  SE: ["stockholms lan", "vastra gotalands lan", "skane lan", "skane"],
  PT: ["distrito de lisboa", "distrito do porto", "area metropolitana de lisboa"],
  RO: ["ilfov", "judetul cluj"],
  GR: ["αττικη", "attica", "attiki", "central macedonia", "crete"],
  CL: ["region metropolitana de santiago", "region metropolitana", "santiago metropolitan region", "metropolitan region of santiago"],
};

/** Names that belong to more than one country: they only count half. */
export const SHARED_SUBDIVISION_NAMES: Record<string, string[]> = {
  victoria: ["AU"],
  limburg: ["NL", "BE"],
  punjab: ["IN", "PK"],
  georgia: ["US", "GE"],
};

type SubInfo = { country: string; code?: string; name?: string };

let codeIndex: Map<string, string[]> | null = null;
/** Countries that have this subdivision code ("NL" → CA, IN, MX). */
export function subdivisionCountries(code: string): string[] {
  if (!codeIndex) {
    codeIndex = new Map();
    for (const [country, list] of Object.entries(SUBDIVISION_CODES)) {
      for (const c of list) codeIndex.set(c, [...(codeIndex.get(c) ?? []), country]);
    }
  }
  return codeIndex.get(code.toUpperCase()) ?? [];
}

let nameIndex: Map<string, SubInfo[]> | null = null;
/** Subdivision readings of a lower-case name ("bavaria" → DE). */
export function subdivisionByName(name: string): SubInfo[] {
  if (!nameIndex) {
    nameIndex = new Map();
    for (const [country, list] of Object.entries(SUBDIVISION_NAMES)) {
      for (const n of list) nameIndex.set(n, [...(nameIndex.get(n) ?? []), { country, name: n }]);
    }
  }
  return nameIndex.get(name) ?? [];
}

/** Longest subdivision name in words, so the phrase scan knows how far to look. */
export const MAX_NAME_WORDS = 6;
