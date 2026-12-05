// Spanish pages (Mario, 4 Dec 2026: the core pages first). Each English route listed here gets
// a twin, built from the English page after `astro build` by scripts/es/build-es.mjs, with every
// visible string swapped through the dictionaries in this folder. An English string with no
// entry stays English, and `node scripts/es/extract.mjs` lists them. See DESIGN-DEBT.md 177.
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

export const ES_ROUTES = {
  '/': '/es',
  '/menu': '/es/menu',
  '/contact': '/es/contact',
  '/private-parties': '/es/private-parties',
  '/happy-hour': '/es/happy-hour',
};

// Meta descriptions (the <title> is translated through the dictionary like any text). Keywords
// from the Dec 4 Spanish keyword research: clients/senor-tequilas/SPANISH-KEYWORDS-2026-12-04.md
// in the workspace.
export const ES_META = {
  '/': 'Restaurante mexicano familiar en Germantown, MD, desde 2015. Tacos, birria, fajitas, margaritas y salones para fiestas de 12 a 400 personas. A 10 minutos de Gaithersburg.',
  '/menu': 'El menú de Señor Tequila’s en Germantown, MD: tacos al pastor, quesabirria, fajitas, molcajetes, mariscos, postres, margaritas y happy hour. Tortillas hechas a diario.',
  '/contact': 'Dirección, horario, teléfono y cómo llegar a Señor Tequila’s, 20021 Century Blvd, Germantown, MD. Estacionamiento gratis, junto a Topgolf.',
  '/private-parties': 'Salones para fiestas en Germantown, MD: cuatro salones y dos patios para 12 a 400 personas. Quinceañeras, bodas, cumpleaños y eventos con comida, DJ y mariachi.',
  '/happy-hour': 'Happy hour en Germantown, MD, de lunes a viernes de 3 a 6 PM: margaritas, cerveza, sangría y antojitos a precio especial en Señor Tequila’s.',
};

export const esTwin = (path) => ES_ROUTES[path.replace(/\/$/, '') || '/'];
export const enTwin = (path) => {
  const p = path.replace(/\/$/, '') || '/';
  return Object.keys(ES_ROUTES).find((k) => ES_ROUTES[k] === p);
};

let merged;
// One dictionary for every Spanish page: the same English string reads the same everywhere.
export function dictFor() {
  if (!merged) {
    const dir = dirname(fileURLToPath(import.meta.url));
    merged = {};
    for (const f of readdirSync(dir).filter((f) => f.endsWith('.json')).sort()) Object.assign(merged, JSON.parse(readFileSync(join(dir, f), 'utf8')));
  }
  return merged;
}
