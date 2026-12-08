// Writes the Spanish pages into dist/ after `astro build` (Mario, 4 Dec 2026). For each route in
// src/data/es/index.mjs it reads the English page Astro just built and swaps every visible string
// through the Spanish dictionaries, so the Spanish page always has the English page's markup,
// photos, prices and fixes. Nothing else changes. See DESIGN-DEBT.md entry 177.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { tokenize, TEXT_ATTRS, norm } from './html.mjs';
import { ES_ROUTES, ES_META, dictFor, esTwin } from '../../src/data/es/index.mjs';
import business from '../../src/data/business.json' with { type: 'json' };

const site = business.siteUrl;
const dict = dictFor();
const file = (p) => 'dist' + (p === '/' ? '' : p) + '/index.html';
const esc = (s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
let missingTotal = 0;

// The header nav is short on room (centred between the logo and the buttons, DESIGN-DEBT.md
// entry 26), so a few links take a shorter Spanish label there than in the footer and menu panel.
const NAV_SHORT = { 'Takeout': 'Para llevar', 'Private Events': 'Eventos', 'Our Story': 'Historia', 'Game Day': 'Partidos', 'Tonight': 'Hoy' };
let inNav = false, inHeader = false;
function swapText(raw) {
  const k = norm(raw.replace(/&nbsp;/g, ' '));
  if (inNav && k in NAV_SHORT) return raw.replace(k, NAV_SHORT[k]);
  if (!k || !(k in dict)) { if (k && /[A-Za-z]{2}/.test(k)) missingTotal++; return raw; }
  const lead = raw.match(/^\s*/)[0], trail = raw.match(/\s*$/)[0];
  return lead + dict[k] + trail;
}

// JSON-LD: the page's own url becomes the Spanish one. Whole URLs only (the url itself, or the
// url plus a fragment or query), so a longer URL that merely starts with it is left alone: on
// the homepage, whose url is the bare host, that is the image and the restaurant's @id. The
// English breadcrumb is dropped; crumbTag() writes the Spanish one. DESIGN-DEBT.md entry 184.
function swapLd(tag, enPath, esPath) {
  if (/"@type":"BreadcrumbList"/.test(tag)) return '';
  const own = (site + enPath).replace(/[.*+?^${}()|[\]\\\/]/g, '\\$&');
  return tag.replace(new RegExp(own + (enPath === '/' ? '(?=")' : '(?=["#?])'), 'g'), site + esPath);
}

// A Spanish page's breadcrumb name, by its English path. The trail starts at the Spanish
// homepage, and that page itself hangs off the English one.
const ES_CRUMB = { '/': 'Español', '/menu': 'Menú', '/contact': 'Contacto', '/private-parties': 'Fiestas privadas', '/happy-hour': 'Happy Hour' };
function crumbTag(enPath, esPath) {
  if (!(enPath in ES_CRUMB)) { console.warn(`es: no breadcrumb name for ${enPath}, add it to ES_CRUMB`); return ''; }
  const trail = enPath === '/'
    ? [['Home', '/'], [ES_CRUMB['/'], esPath]]
    : [['Inicio', ES_ROUTES['/']], [ES_CRUMB[enPath], esPath]];
  const ld = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    inLanguage: 'es',
    itemListElement: trail.map(([name, href], i) => ({ '@type': 'ListItem', position: i + 1, name, item: site + href })),
  };
  return `<script type="application/ld+json">${JSON.stringify(ld)}</script>`;
}

function swapTag(tag, enPath, esPath) {
  if (/^<nav\b/i.test(tag) && inHeader) inNav = true;
  if (/^<\/nav/i.test(tag)) inNav = false;
  if (/^<header\b/i.test(tag)) inHeader = true;
  if (/^<\/header/i.test(tag)) inHeader = false;
  if (/^<(script|style|!--)/i.test(tag)) {
    if (/application\/ld\+json/.test(tag)) return swapLd(tag, enPath, esPath);
    return tag;
  }
  if (/^<html\b/i.test(tag)) return tag.replace(/lang="en"/, 'lang="es"');
  if (/data-lang-toggle/.test(tag)) {
    return tag.replace(/href="[^"]*"/, `href="${enPath}"`).replace(/hreflang="es"/, 'hreflang="en"').replace(/lang="es"/, 'lang="en"')
      .replace(/aria-label="[^"]*"/, 'aria-label="View this page in English"');
  }
  if (/^<link\b[^>]*rel="canonical"/.test(tag)) return tag.replace(/href="[^"]*"/, `href="${site}${esPath}"`);
  if (/^<meta\b[^>]*property="og:url"/.test(tag)) return tag.replace(/content="[^"]*"/, `content="${site}${esPath}"`);
  if (/^<meta\b[^>]*property="og:locale"/.test(tag)) return tag.replace(/content="[^"]*"/, 'content="es_US"');
  if (/^<meta\b[^>]*(name="description"|property="og:description"|name="twitter:description")/.test(tag) && ES_META[enPath]) return tag.replace(/content="[^"]*"/, `content="${esc(ES_META[enPath])}"`);
  if (/^<meta\b[^>]*(property="og:title"|name="twitter:title")/.test(tag)) return tag.replace(/content="([^"]*)"/, (m, v) => `content="${dict[norm(v)] ?? v}"`);
  let t = tag;
  // internal links to a page with a Spanish twin go to the twin
  t = t.replace(/\shref="(\/[^"#?]*)([#?][^"]*)?"/, (m, p, rest = '') => {
    const tw = esTwin(p);
    return tw ? ` href="${tw}${rest}"` : m;
  });
  // The menu buttons keep their English labels: tweaks.css and the menu script select on them.
  if (/aria-label="(Open|Close) menu"/.test(t)) return t;
  for (const a of TEXT_ATTRS) {
    t = t.replace(new RegExp('(\\s' + a + '=")([^"]*)(")'), (m, pre, v, post) => {
      const k = norm(v);
      return k in dict ? pre + dict[k] + post : m;
    });
  }
  return t;
}

for (const [enPath, esPath] of Object.entries(ES_ROUTES)) {
  const html = readFileSync(file(enPath), 'utf8');
  const out = tokenize(html).map((tok) => (tok.t === 'text' ? swapText(tok.v) : swapTag(tok.v, enPath, esPath))).join('')
    .replace('</head>', () => crumbTag(enPath, esPath) + '</head>');
  mkdirSync('dist' + esPath, { recursive: true });
  writeFileSync(file(esPath), out);
}
console.log(`es: ${Object.keys(ES_ROUTES).length} Spanish pages written` + (missingTotal ? `, ${missingTotal} strings still in English (node scripts/es/extract.mjs lists them)` : ''));
