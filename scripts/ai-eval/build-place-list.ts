/**
 * APP-556 round 6 · place names for the AI fact checks (a place is never an organisation): a curated list of PT
 * municipalities, ES provinces and big towns, BR state capitals and EU/world cities, plus the city part of every job
 * location in our LOCAL job database. Written to data/places/places.json (shipped). Nothing is downloaded.
 *   npx tsx scripts/ai-eval/build-place-list.ts
 */
import { writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import prismaPkg from "@prisma/client";

const here = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(here, "../../.env"), quiet: true });

const CURATED = [
  // Portugal: districts, autonomous regions, and municipalities
  "Aveiro", "Beja", "Braga", "Bragança", "Castelo Branco", "Coimbra", "Évora", "Faro", "Guarda", "Leiria", "Lisboa", "Portalegre", "Porto", "Santarém", "Setúbal", "Viana do Castelo", "Vila Real", "Viseu",
  "Funchal", "Ponta Delgada", "Angra do Heroísmo", "Horta", "Madeira", "Açores", "Algarve", "Alentejo", "Minho", "Trás-os-Montes", "Ribatejo", "Beira",
  "Cascais", "Sintra", "Oeiras", "Amadora", "Odivelas", "Loures", "Almada", "Seixal", "Barreiro", "Moita", "Montijo", "Palmela", "Sesimbra", "Mafra", "Vila Franca de Xira", "Alcochete",
  "Vila Nova de Gaia", "Matosinhos", "Maia", "Gondomar", "Valongo", "Paredes", "Penafiel", "Amarante", "Póvoa de Varzim", "Vila do Conde", "Espinho", "Santa Maria da Feira", "Ovar", "Ílhavo", "Águeda", "Oliveira de Azeméis", "São João da Madeira",
  "Guimarães", "Barcelos", "Famalicão", "Vila Nova de Famalicão", "Fafe", "Esposende", "Ponte de Lima", "Chaves", "Lamego", "Peso da Régua", "Covilhã", "Fundão", "Seia", "Figueira da Foz", "Cantanhede", "Pombal", "Marinha Grande", "Caldas da Rainha", "Óbidos", "Peniche", "Alcobaça", "Nazaré", "Torres Vedras", "Torres Novas", "Tomar", "Abrantes", "Entroncamento", "Ourém", "Fátima", "Rio Maior",
  "Portimão", "Lagos", "Albufeira", "Loulé", "Olhão", "Tavira", "Silves", "Lagoa", "Vila Real de Santo António", "Sines", "Grândola", "Elvas", "Estremoz", "Montemor-o-Novo", "Vendas Novas",
  // Spain: provinces, capitals, big towns
  "Álava", "Albacete", "Alicante", "Almería", "Asturias", "Ávila", "Badajoz", "Barcelona", "Burgos", "Cáceres", "Cádiz", "Cantabria", "Castellón", "Ciudad Real", "Córdoba", "Cuenca", "Girona", "Granada", "Guadalajara", "Gipuzkoa", "Huelva", "Huesca", "Jaén", "La Rioja", "Las Palmas", "León", "Lleida", "Lugo", "Madrid", "Málaga", "Murcia", "Navarra", "Ourense", "Palencia", "Pontevedra", "Salamanca", "Santa Cruz de Tenerife", "Segovia", "Sevilla", "Soria", "Tarragona", "Teruel", "Toledo", "Valencia", "Valladolid", "Bizkaia", "Zamora", "Zaragoza",
  "Bilbao", "San Sebastián", "Donostia", "Vitoria", "Pamplona", "Santander", "Oviedo", "Gijón", "A Coruña", "Santiago de Compostela", "Vigo", "Logroño", "Palma", "Ibiza", "Tenerife", "Gran Canaria", "Marbella", "Elche", "Cartagena", "Jerez", "Algeciras", "Hospitalet", "Badalona", "Sabadell", "Terrassa", "Móstoles", "Alcalá de Henares", "Getafe", "Leganés", "Fuenlabrada",
  // Brazil: state capitals and big cities
  "Rio Branco", "Maceió", "Macapá", "Manaus", "Salvador", "Fortaleza", "Brasília", "Vitória", "Goiânia", "São Luís", "Cuiabá", "Campo Grande", "Belo Horizonte", "Belém", "João Pessoa", "Curitiba", "Recife", "Teresina", "Rio de Janeiro", "Natal", "Porto Alegre", "Porto Velho", "Boa Vista", "Florianópolis", "São Paulo", "Aracaju", "Palmas",
  "Campinas", "Santos", "Guarulhos", "Niterói", "Ribeirão Preto", "Uberlândia", "Joinville", "Londrina", "Sorocaba",
  // Lusophone Africa, Latin America
  "Luanda", "Benguela", "Maputo", "Beira", "Praia", "Mindelo", "Bissau", "São Tomé", "Díli", "Ciudad de México", "Guadalajara", "Monterrey", "Bogotá", "Medellín", "Cali", "Lima", "Santiago", "Buenos Aires", "Córdoba", "Rosario", "Montevideo", "Asunción", "La Paz", "Quito", "Guayaquil", "Caracas",
];

async function main() {
  const names = new Set(CURATED);
  if (/@(localhost|127\.0\.0\.1)[:/]/.test(process.env.DATABASE_URL ?? "")) {
    const p = new prismaPkg.PrismaClient();
    const locs = [...(await p.job.findMany({ select: { location: true } })), ...(await p.techJob.findMany({ select: { location: true } }))];
    for (const { location } of locs) {
      for (const part of String(location ?? "").split(/[;,/|()·-]+/)) {
        const t = part.trim();
        // City-looking parts only: 1–4 capitalised words, no digits, not "Remote"/"Worldwide".
        if (/^\p{Lu}[\p{L}'.]*(?:\s+(?:de|da|do|del|la|el|of|am|upon)?\s*\p{Lu}[\p{L}'.]*){0,3}$/u.test(t) && !/remote|worldwide|anywhere|hybrid|europe|emea|americas|apac|latam|global/i.test(t)) names.add(t);
      }
    }
    await p.$disconnect();
  } else console.warn("No local DATABASE_URL: curated places only.");
  const list = [...names].sort();
  writeFileSync(path.join(here, "../../data/places/places.json"), JSON.stringify({ source: "curated + local job DB locations", names: list }));
  console.log(`${list.length} places written to data/places/places.json`);
}
void main();
