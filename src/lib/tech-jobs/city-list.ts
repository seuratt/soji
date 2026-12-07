/** Tech & Startups hub cities: plain data, no database imports, so the request proxy can use it too (bot gate, 2026-12-07). */
export type City = {
  slug: string;
  name: string;
  /** ISO-2 country; a role whose countries are known and do not include it is another place with the same name. */
  country: string;
  /** Spellings found in location lines; matched as whole words. */
  match: string[];
  /** Places that contain the name but are elsewhere ("London, Ontario", "Porto Alegre"). */
  not?: RegExp;
  /** Name in other languages when it differs. */
  names?: Partial<Record<string, string>>;
};

export const CITIES: City[] = [
  { slug: "san-francisco", name: "San Francisco", country: "US", match: ["San Francisco", "SF Bay Area"], names: { hi: "सैन फ़्रांसिस्को" } },
  { slug: "new-york", name: "New York", country: "US", match: ["New York", "NYC", "Manhattan", "Brooklyn"], names: { pt: "Nova Iorque", es: "Nueva York", it: "New York", hi: "न्यूयॉर्क" } },
  { slug: "london", name: "London", country: "GB", match: ["London"], not: /\b(Ontario|New London|London,? (ON|KY|OH|CT))\b/i, names: { pt: "Londres", es: "Londres", fr: "Londres", it: "Londra", hi: "लंदन" } },
  { slug: "boston", name: "Boston", country: "US", match: ["Boston"], names: { hi: "बॉस्टन" } },
  { slug: "chicago", name: "Chicago", country: "US", match: ["Chicago"], names: { hi: "शिकागो" } },
  { slug: "seattle", name: "Seattle", country: "US", match: ["Seattle"], names: { hi: "सिएटल" } },
  { slug: "austin", name: "Austin", country: "US", match: ["Austin"], names: { hi: "ऑस्टिन" } },
  { slug: "los-angeles", name: "Los Angeles", country: "US", match: ["Los Angeles"], names: { hi: "लॉस एंजेलिस" } },
  { slug: "singapore", name: "Singapore", country: "SG", match: ["Singapore"], names: { pt: "Singapura", es: "Singapur", fr: "Singapour", de: "Singapur", it: "Singapore", hi: "सिंगापुर" } },
  { slug: "paris", name: "Paris", country: "FR", match: ["Paris"], not: /\bParis,? (TX|TN|KY|IL|ON|Texas|Tennessee)\b/i, names: { es: "París", it: "Parigi", hi: "पेरिस" } },
  { slug: "toronto", name: "Toronto", country: "CA", match: ["Toronto"], names: { hi: "टोरंटो" } },
  { slug: "atlanta", name: "Atlanta", country: "US", match: ["Atlanta"], names: { hi: "अटलांटा" } },
  { slug: "bangalore", name: "Bangalore", country: "IN", match: ["Bangalore", "Bengaluru"], names: { pt: "Bangalore", hi: "बेंगलुरु" } },
  { slug: "denver", name: "Denver", country: "US", match: ["Denver"], names: { hi: "डेनवर" } },
  { slug: "berlin", name: "Berlin", country: "DE", match: ["Berlin"], not: /\b(New Berlin|Berlin,? (NH|CT|MD|NJ|WI|PA))\b/i, names: { pt: "Berlim", es: "Berlín", it: "Berlino", hi: "बर्लिन" } },
  { slug: "tokyo", name: "Tokyo", country: "JP", match: ["Tokyo"], names: { pt: "Tóquio", es: "Tokio", de: "Tokio", hi: "टोक्यो" } },
  { slug: "barcelona", name: "Barcelona", country: "ES", match: ["Barcelona"], names: { fr: "Barcelone", it: "Barcellona", hi: "बार्सिलोना" } },
  { slug: "vancouver", name: "Vancouver", country: "CA", match: ["Vancouver"], not: /\bVancouver,? (WA|Washington)\b/i, names: { hi: "वैंकूवर" } },
  { slug: "sydney", name: "Sydney", country: "AU", match: ["Sydney"], names: { pt: "Sydney", es: "Sídney", hi: "सिडनी" } },
  { slug: "munich", name: "Munich", country: "DE", match: ["Munich", "München", "Muenchen"], names: { pt: "Munique", es: "Múnich", de: "München", it: "Monaco di Baviera", hi: "म्यूनिख" } },
  { slug: "madrid", name: "Madrid", country: "ES", match: ["Madrid"], names: { hi: "मैड्रिड" } },
  { slug: "sao-paulo", name: "São Paulo", country: "BR", match: ["São Paulo", "Sao Paulo"], names: { es: "São Paulo", hi: "साओ पाउलो" } },
  { slug: "warsaw", name: "Warsaw", country: "PL", match: ["Warsaw", "Warszawa"], names: { pt: "Varsóvia", es: "Varsovia", fr: "Varsovie", de: "Warschau", it: "Varsavia", hi: "वारसॉ" } },
  { slug: "miami", name: "Miami", country: "US", match: ["Miami"], names: { hi: "मियामी" } },
  { slug: "dublin", name: "Dublin", country: "IE", match: ["Dublin"], not: /\bDublin,? (CA|OH|California|Ohio)\b/i, names: { pt: "Dublin", es: "Dublín", fr: "Dublin", it: "Dublino", hi: "डबलिन" } },
  { slug: "pune", name: "Pune", country: "IN", match: ["Pune"], names: { hi: "पुणे" } },
  { slug: "mexico-city", name: "Mexico City", country: "MX", match: ["Mexico City", "Ciudad de México", "CDMX"], names: { pt: "Cidade do México", es: "Ciudad de México", fr: "Mexico", de: "Mexiko-Stadt", it: "Città del Messico", hi: "मेक्सिको सिटी" } },
  { slug: "hyderabad", name: "Hyderabad", country: "IN", match: ["Hyderabad"], names: { hi: "हैदराबाद" } },
  { slug: "stockholm", name: "Stockholm", country: "SE", match: ["Stockholm"], names: { pt: "Estocolmo", es: "Estocolmo", it: "Stoccolma", hi: "स्टॉकहोम" } },
  { slug: "melbourne", name: "Melbourne", country: "AU", match: ["Melbourne"], not: /\bMelbourne,? (FL|Florida)\b/i, names: { hi: "मेलबर्न" } },
  { slug: "montreal", name: "Montreal", country: "CA", match: ["Montreal", "Montréal"], names: { pt: "Montreal", es: "Montreal", fr: "Montréal", hi: "मॉन्ट्रियल" } },
  { slug: "amsterdam", name: "Amsterdam", country: "NL", match: ["Amsterdam"], names: { pt: "Amesterdão", es: "Ámsterdam", hi: "एम्स्टर्डम" } },
  { slug: "seoul", name: "Seoul", country: "KR", match: ["Seoul"], names: { pt: "Seul", es: "Seúl", fr: "Séoul", it: "Seul", hi: "सियोल" } },
  { slug: "bogota", name: "Bogotá", country: "CO", match: ["Bogotá", "Bogota"], names: { hi: "बोगोटा" } },
  { slug: "prague", name: "Prague", country: "CZ", match: ["Prague", "Praha"], names: { pt: "Praga", es: "Praga", de: "Prag", it: "Praga", hi: "प्राग" } },
  { slug: "zurich", name: "Zurich", country: "CH", match: ["Zurich", "Zürich"], names: { pt: "Zurique", es: "Zúrich", fr: "Zurich", de: "Zürich", it: "Zurigo", hi: "ज़्यूरिख" } },
  { slug: "lisbon", name: "Lisbon", country: "PT", match: ["Lisbon", "Lisboa"], names: { pt: "Lisboa", es: "Lisboa", fr: "Lisbonne", de: "Lissabon", it: "Lisbona", hi: "लिस्बन" } },
  { slug: "dubai", name: "Dubai", country: "AE", match: ["Dubai"], names: { es: "Dubái", fr: "Dubaï", hi: "दुबई" } },
  { slug: "tel-aviv", name: "Tel Aviv", country: "IL", match: ["Tel Aviv", "Tel-Aviv"], names: { hi: "तेल अवीव" } },
  { slug: "porto", name: "Porto", country: "PT", match: ["Porto", "Oporto"], not: /\bPorto Alegre\b/i, names: { es: "Oporto", hi: "पोर्टो" } },
];
