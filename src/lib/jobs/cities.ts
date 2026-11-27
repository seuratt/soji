/**
 * APP-546 B · A small static list of cities with coordinates, for the wizard's hybrid / on-site answers ("Lisboa, até
 * 25 km") and for comparing them with the offices a posting names (APP-547 `facts.locations`). No geocoding service:
 * a city outside this list still works by name (same city), only the distance check needs coordinates.
 */
export type City = { id: string; name: string; country: string; lat: number; lng: number; aliases?: string[] };

const c = (id: string, name: string, country: string, lat: number, lng: number, aliases?: string[]): City => ({ id, name, country, lat, lng, aliases });

export const CITIES: readonly City[] = [
  c("lisboa", "Lisboa", "PT", 38.7223, -9.1393, ["Lisbon", "Lisboa"]),
  c("porto", "Porto", "PT", 41.1579, -8.6291, ["Oporto"]),
  c("braga", "Braga", "PT", 41.5454, -8.4265),
  c("coimbra", "Coimbra", "PT", 40.2033, -8.4103),
  c("aveiro", "Aveiro", "PT", 40.6405, -8.6538),
  c("faro", "Faro", "PT", 37.0194, -7.9322),
  c("madrid", "Madrid", "ES", 40.4168, -3.7038),
  c("barcelona", "Barcelona", "ES", 41.3874, 2.1686),
  c("valencia", "Valencia", "ES", 39.4699, -0.3763, ["València"]),
  c("sevilla", "Sevilla", "ES", 37.3891, -5.9845, ["Seville"]),
  c("malaga", "Málaga", "ES", 36.7213, -4.4214, ["Malaga"]),
  c("bilbao", "Bilbao", "ES", 43.263, -2.935),
  c("paris", "Paris", "FR", 48.8566, 2.3522),
  c("lyon", "Lyon", "FR", 45.764, 4.8357),
  c("marseille", "Marseille", "FR", 43.2965, 5.3698, ["Marselha"]),
  c("toulouse", "Toulouse", "FR", 43.6047, 1.4442),
  c("bordeaux", "Bordeaux", "FR", 44.8378, -0.5792),
  c("lille", "Lille", "FR", 50.6292, 3.0573),
  c("nice", "Nice", "FR", 43.7102, 7.262),
  c("berlin", "Berlin", "DE", 52.52, 13.405, ["Berlim"]),
  c("munich", "Munich", "DE", 48.1351, 11.582, ["München", "Munique"]),
  c("hamburg", "Hamburg", "DE", 53.5511, 9.9937, ["Hamburgo"]),
  c("frankfurt", "Frankfurt", "DE", 50.1109, 8.6821, ["Frankfurt am Main", "Francoforte"]),
  c("cologne", "Cologne", "DE", 50.9375, 6.9603, ["Köln", "Colónia"]),
  c("stuttgart", "Stuttgart", "DE", 48.7758, 9.1829),
  c("dusseldorf", "Düsseldorf", "DE", 51.2277, 6.7735, ["Dusseldorf"]),
  c("rome", "Roma", "IT", 41.9028, 12.4964, ["Rome"]),
  c("milan", "Milano", "IT", 45.4642, 9.19, ["Milan", "Milão"]),
  c("turin", "Torino", "IT", 45.0703, 7.6869, ["Turin", "Turim"]),
  c("naples", "Napoli", "IT", 40.8518, 14.2681, ["Naples", "Nápoles"]),
  c("bologna", "Bologna", "IT", 44.4949, 11.3426, ["Bolonha"]),
  c("florence", "Firenze", "IT", 43.7696, 11.2558, ["Florence", "Florença"]),
  c("amsterdam", "Amsterdam", "NL", 52.3676, 4.9041, ["Amesterdão"]),
  c("rotterdam", "Rotterdam", "NL", 51.9244, 4.4777, ["Roterdão"]),
  c("utrecht", "Utrecht", "NL", 52.0907, 5.1214),
  c("the-hague", "Den Haag", "NL", 52.0705, 4.3007, ["The Hague", "Haia"]),
  c("eindhoven", "Eindhoven", "NL", 51.4416, 5.4697),
  c("brussels", "Bruxelles", "BE", 50.8503, 4.3517, ["Brussels", "Bruxelas", "Brussel"]),
  c("antwerp", "Antwerpen", "BE", 51.2194, 4.4025, ["Antwerp", "Antuérpia"]),
  c("ghent", "Gent", "BE", 51.0543, 3.7174, ["Ghent", "Gante"]),
  c("dublin", "Dublin", "IE", 53.3498, -6.2603),
  c("cork", "Cork", "IE", 51.8985, -8.4756),
  c("london", "London", "GB", 51.5072, -0.1276, ["Londres"]),
  c("manchester", "Manchester", "GB", 53.4808, -2.2426),
  c("edinburgh", "Edinburgh", "GB", 55.9533, -3.1883, ["Edimburgo"]),
  c("birmingham", "Birmingham", "GB", 52.4862, -1.8904),
  c("bristol", "Bristol", "GB", 51.4545, -2.5879),
  c("glasgow", "Glasgow", "GB", 55.8642, -4.2518),
  c("zurich", "Zürich", "CH", 47.3769, 8.5417, ["Zurich", "Zurique"]),
  c("geneva", "Genève", "CH", 46.2044, 6.1432, ["Geneva", "Genebra"]),
  c("basel", "Basel", "CH", 47.5596, 7.5886, ["Basileia"]),
  c("vienna", "Wien", "AT", 48.2082, 16.3738, ["Vienna", "Viena"]),
  c("warsaw", "Warszawa", "PL", 52.2297, 21.0122, ["Warsaw", "Varsóvia"]),
  c("krakow", "Kraków", "PL", 50.0647, 19.945, ["Krakow", "Cracóvia"]),
  c("wroclaw", "Wrocław", "PL", 51.1079, 17.0385, ["Wroclaw"]),
  c("prague", "Praha", "CZ", 50.0755, 14.4378, ["Prague", "Praga"]),
  c("stockholm", "Stockholm", "SE", 59.3293, 18.0686, ["Estocolmo"]),
  c("gothenburg", "Göteborg", "SE", 57.7089, 11.9746, ["Gothenburg"]),
  c("copenhagen", "København", "DK", 55.6761, 12.5683, ["Copenhagen", "Copenhaga"]),
  c("oslo", "Oslo", "NO", 59.9139, 10.7522),
  c("helsinki", "Helsinki", "FI", 60.1699, 24.9384, ["Helsínquia"]),
  c("athens", "Athína", "GR", 37.9838, 23.7275, ["Athens", "Atenas"]),
  c("bucharest", "București", "RO", 44.4268, 26.1025, ["Bucharest", "Bucareste"]),
  c("budapest", "Budapest", "HU", 47.4979, 19.0402, ["Budapeste"]),
  c("luxembourg", "Luxembourg", "LU", 49.6116, 6.1319, ["Luxemburgo"]),
  c("tallinn", "Tallinn", "EE", 59.437, 24.7536),
  c("new-york", "New York", "US", 40.7128, -74.006, ["NYC", "Nova Iorque", "Nueva York"]),
  c("san-francisco", "San Francisco", "US", 37.7749, -122.4194, ["SF"]),
  c("los-angeles", "Los Angeles", "US", 34.0522, -118.2437, ["LA"]),
  c("seattle", "Seattle", "US", 47.6062, -122.3321),
  c("austin", "Austin", "US", 30.2672, -97.7431),
  c("boston", "Boston", "US", 42.3601, -71.0589),
  c("chicago", "Chicago", "US", 41.8781, -87.6298),
  c("miami", "Miami", "US", 25.7617, -80.1918),
  c("denver", "Denver", "US", 39.7392, -104.9903),
  c("washington", "Washington, D.C.", "US", 38.9072, -77.0369, ["Washington DC", "Washington"]),
  c("toronto", "Toronto", "CA", 43.6532, -79.3832),
  c("vancouver", "Vancouver", "CA", 49.2827, -123.1207),
  c("montreal", "Montréal", "CA", 45.5019, -73.5674, ["Montreal"]),
  c("sao-paulo", "São Paulo", "BR", -23.5505, -46.6333, ["Sao Paulo"]),
  c("rio", "Rio de Janeiro", "BR", -22.9068, -43.1729),
  c("belo-horizonte", "Belo Horizonte", "BR", -19.9167, -43.9345),
  c("curitiba", "Curitiba", "BR", -25.4284, -49.2733),
  c("mexico-city", "Ciudad de México", "MX", 19.4326, -99.1332, ["Mexico City", "Cidade do México", "CDMX"]),
  c("buenos-aires", "Buenos Aires", "AR", -34.6037, -58.3816),
  c("dubai", "Dubai", "AE", 25.2048, 55.2708),
  c("singapore", "Singapore", "SG", 1.3521, 103.8198, ["Singapura"]),
  c("bangalore", "Bengaluru", "IN", 12.9716, 77.5946, ["Bangalore"]),
  c("mumbai", "Mumbai", "IN", 19.076, 72.8777),
  c("sydney", "Sydney", "AU", -33.8688, 151.2093),
  c("melbourne", "Melbourne", "AU", -37.8136, 144.9631),
  c("tokyo", "Tokyo", "JP", 35.6762, 139.6503, ["Tóquio"]),
  c("cape-town", "Cape Town", "ZA", -33.9249, 18.4241, ["Cidade do Cabo"]),
];

const norm = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

/** A city by its name or alias (accents and case ignored), optionally within a country. */
export function findCity(name: string | null | undefined, country?: string | null): City | null {
  if (!name) return null;
  const n = norm(name);
  if (!n) return null;
  return CITIES.find((x) => (!country || x.country === country.toUpperCase()) && [x.name, ...(x.aliases ?? [])].some((a) => norm(a) === n)) ?? null;
}

export const cityById = (id: string): City | null => CITIES.find((x) => x.id === id) ?? null;

/** Great-circle distance in km. */
export function distanceKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const R = 6371;
  const rad = (d: number) => (d * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

export const sameCityName = (a: string, b: string) => norm(a) === norm(b);
